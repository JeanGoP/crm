using System.Globalization;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using CrmSaas.Application.DTOs;
using CrmSaas.Domain.Entities;
using CrmSaas.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace CrmSaas.Api.Services;

public sealed class QuoteWhatsAppOptions
{
    public bool Enabled { get; set; }
    public bool TestMode { get; set; } = true;
    public Guid CompanyId { get; set; }
    public string PhoneNumberId { get; set; } = "";
    public string AccessToken { get; set; } = "";
    public string GraphVersion { get; set; } = "";
    public string TestRecipient { get; set; } = "";
    public string TemplateName { get; set; } = "";
    public string TemplateLanguage { get; set; } = "es";

    public bool CanSend(Guid? companyId) => Enabled && CompanyId != Guid.Empty && CompanyId == companyId
        && Regex.IsMatch(PhoneNumberId, @"^[0-9]{1,32}\z")
        && Regex.IsMatch(GraphVersion, @"^v[0-9]{1,3}\.[0-9]{1,2}\z")
        && !string.IsNullOrWhiteSpace(AccessToken) && !AccessToken.Any(char.IsWhiteSpace)
        && (TestMode ? QuoteWhatsAppService.IsInternationalNumber(TestRecipient) : TemplateName.Length > 0)
        && (TemplateName.Length == 0 || (Regex.IsMatch(TemplateName, "^[a-z0-9_]{1,128}$")
            && Regex.IsMatch(TemplateLanguage, "^[a-z]{2,3}(_[A-Z]{2})?$")));

    public bool AllowsRecipient(string? recipient) => QuoteWhatsAppService.IsInternationalNumber(recipient)
        && (!TestMode || string.Equals(TestRecipient, recipient, StringComparison.Ordinal));
}

public sealed class QuoteWhatsAppService(CrmDbContext db, IOptions<QuoteWhatsAppOptions> options)
{
    private static readonly CultureInfo Colombian = CultureInfo.GetCultureInfo("es-CO");
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    public QuoteWhatsAppOptions Settings => options.Value;

    public string Queue(Guid? companyId, QuoteDto quote, string? countryCode, string? phone, bool isCash)
    {
        var settings = Settings;
        var recipient = NormalizeRecipient(countryCode, phone);
        if (!settings.CanSend(companyId) || !settings.AllowsRecipient(recipient)) return "skipped";

        db.QuoteWhatsAppMessages.Add(new QuoteWhatsAppMessage
        {
            EmpresaId = settings.CompanyId,
            QuoteId = quote.Id,
            SenderId = settings.PhoneNumberId,
            TestMode = settings.TestMode,
            Recipient = recipient,
            PayloadJson = BuildPayload(settings, recipient!, quote, isCash),
            ExpiresUtc = DateTime.UtcNow.AddMinutes(15)
        });
        return "pending";
    }

    public static bool IsInternationalNumber(string? value) =>
        value is not null && Regex.IsMatch(value, @"^[1-9][0-9]{7,14}\z");

    public static string? NormalizeRecipient(string? countryCode, string? phone)
    {
        if (string.IsNullOrWhiteSpace(phone)) return null;
        var trimmed = phone.Trim();
        if (!Regex.IsMatch(trimmed, @"^\+?[0-9][0-9\s().-]*$")) return null;
        var number = Digits(trimmed);
        if (trimmed.StartsWith("00", StringComparison.Ordinal)) number = number[2..];
        else if (!trimmed.StartsWith('+'))
        {
            var code = string.IsNullOrWhiteSpace(countryCode) ? "+57" : countryCode.Trim();
            if (!Regex.IsMatch(code, @"^\+?[1-9][0-9]{0,2}$")) return null;
            var country = Digits(code);
            if (country != "57" || number.Length != 12 || !number.StartsWith("57", StringComparison.Ordinal))
                number = country + number;
        }
        if (number.StartsWith("57", StringComparison.Ordinal) && number.Length != 12) return null;
        return IsInternationalNumber(number) ? number : null;
    }

    public static string BuildPayload(QuoteWhatsAppOptions settings, string recipient, QuoteDto quote, bool isCash)
    {
        var name = Compact(quote.CustomerFirstName, 50);
        if (name.Length == 0) name = "cliente";
        var summary = BuildSummary(quote, isCash, settings.TemplateName.Length == 0 ? 3300 : 540);
        // The quotation PDF explicitly limits validity to the issue date.
        var validity = quote.QuoteDate.ToString("dd/MM/yyyy", Colombian);
        if (settings.TemplateName.Length == 0)
            return JsonSerializer.Serialize(new
            {
                messaging_product = "whatsapp", to = recipient, type = "text",
                text = new
                {
                    preview_url = false,
                    body = $"Hola, {name}. Esta es la cotización {quote.Number} que solicitaste.\n\n{summary}\n\nVálida hasta el {validity}. Si tienes preguntas, responde a este mensaje."
                }
            }, JsonOptions);

        return JsonSerializer.Serialize(new
        {
            messaging_product = "whatsapp", to = recipient, type = "template",
            template = new
            {
                name = settings.TemplateName,
                language = new { code = settings.TemplateLanguage },
                components = new[] { new
                {
                    type = "body",
                    parameters = new[] { name, quote.Number, summary.Replace("\n", " | "), validity }
                        .Select(value => new { type = "text", text = value })
                } }
            }
        }, JsonOptions);
    }

    private static string BuildSummary(QuoteDto quote, bool isCash, int limit)
    {
        var lines = new List<string> { isCash ? "Contado" : "Crédito (cuotas estimadas)" };
        if (!isCash && quote.IsBundle)
        {
            var products = string.Join(", ", quote.Items.OrderBy(x => x.Order).Select(x => Compact(x.ProductName, 37)));
            lines.Add(products.Length > 0 ? products : Compact(quote.ProductName, 60));
            var price = Money(quote.DiscountedProductPrice + quote.Insurance + quote.AdministrativeFees);
            lines.Add($"Total {price} · inicial total {Money(quote.DownPayment)} · saldo financiado {Money(quote.FinancedAmount)}");
            lines.Add(Installments(quote.FinancingOptions, quote.TermMonths, quote.EstimatedMonthlyPayment, limit > 1000 ? 24 : 3));
        }
        else
        {
            if (!quote.IsBundle && quote.Items.Count > 1)
                lines.Add("Opciones por separado:");
            if (isCash && quote.IsBundle)
                lines.Add($"Total contado: {Money(quote.DiscountedProductPrice + quote.Insurance + quote.AdministrativeFees)}");
            foreach (var item in quote.Items.OrderBy(x => x.Order))
            {
                var name = Compact(item.ProductName, limit > 1000 ? 70 : 30);
                var price = Money(item.DiscountedProductPrice + item.Insurance + item.AdministrativeFees);
                lines.Add(isCash ? $"{name}: {price}" :
                    $"{name}: " + (limit > 1000 ? $"total {price} · " : "")
                    + $"inicial {Money(item.DownPayment)} · saldo {Money(item.FinancedAmount)} · "
                    + Installments(item.FinancingOptions, item.TermMonths, item.EstimatedMonthlyPayment,
                        limit > 1000 ? 18 : Math.Max(1, 4 - quote.Items.Count)));
            }
        }
        const string more = "Consulta al asesor por las demás condiciones y plazos.";
        var full = string.Join('\n', lines);
        if (full.Length <= limit) return full;
        while (lines.Count > 1 && string.Join('\n', lines).Length + more.Length + 1 > limit)
            lines.RemoveAt(lines.Count - 1);
        lines.Add(more);
        return string.Join('\n', lines);
    }

    private static string Installments(IReadOnlyCollection<QuoteFinancingOptionDto>? options, int term, decimal payment, int max)
    {
        var terms = options is { Count: > 0 } ? options.OrderBy(x => x.TermMonths).ToArray()
            : term > 0 ? [new QuoteFinancingOptionDto(term, payment, 0)] : [];
        var values = string.Join("; ", terms.Take(max).Select(x => $"{x.TermMonths} cuotas de {Money(x.MonthlyPayment)}"));
        return values + (terms.Length > max ? "; más plazos con tu asesor" : "");
    }

    private static string Money(decimal value) => "$" + value.ToString("N0", Colombian);
    private static string Digits(string value) => new(value.Where(char.IsAsciiDigit).ToArray());
    private static string Compact(string value, int max)
    {
        var compact = Regex.Replace(value, @"[\s\p{C}]+", " ").Trim();
        return compact.Length <= max ? compact : compact[..(max - 1)].TrimEnd() + "…";
    }
}

public sealed class QuoteWhatsAppWorker(IServiceScopeFactory scopes, IHttpClientFactory clients,
    IOptions<QuoteWhatsAppOptions> options, ILogger<QuoteWhatsAppWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(3));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try { await SendPendingAsync(stoppingToken); }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { break; }
            catch (Exception ex) { logger.LogWarning("Falló el ciclo WhatsApp de cotizaciones ({ErrorType}).", ex.GetType().Name); }
        }
    }

    private async Task SendPendingAsync(CancellationToken ct)
    {
        var settings = options.Value;
        if (!settings.CanSend(settings.CompanyId)) return;
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CrmDbContext>();
        if (!await db.Empresas.IgnoreQueryFilters().AnyAsync(x => x.Id == settings.CompanyId && x.Activa, ct)) return;
        var messages = db.QuoteWhatsAppMessages.IgnoreQueryFilters().Where(x => x.EmpresaId == settings.CompanyId);
        var now = DateTime.UtcNow;
        var interruptedBefore = now.AddMinutes(-2);
        await messages.Where(x => x.Status == "processing" && x.StartedUtc <= interruptedBefore)
            .ExecuteUpdateAsync(p => p.SetProperty(x => x.Status, "unconfirmed").SetProperty(x => x.PayloadJson, (string?)null)
                .SetProperty(x => x.Recipient, (string?)null), ct);
        await messages.Where(x => x.Status == "pending" && x.ExpiresUtc <= now)
            .ExecuteUpdateAsync(p => p.SetProperty(x => x.Status, "failed").SetProperty(x => x.PayloadJson, (string?)null)
                .SetProperty(x => x.Recipient, (string?)null), ct);

        var pending = await messages.Where(x => x.Status == "pending").AsNoTracking()
            .OrderBy(x => x.ExpiresUtc).Take(10).ToListAsync(ct);
        using var client = clients.CreateClient(nameof(QuoteWhatsAppWorker));
        foreach (var message in pending)
        {
            var started = DateTime.UtcNow;
            // The conditional update lets only one IIS process claim a quote, even during overlapping recycles.
            var row = messages.Where(x => x.Id == message.Id);
            if (await row.Where(x => x.Status == "pending" && x.ExpiresUtc > started)
                .ExecuteUpdateAsync(p => p.SetProperty(x => x.Status, "processing").SetProperty(x => x.StartedUtc, started), ct) == 0)
                continue;
            var outcome = message.SenderId == settings.PhoneNumberId && message.TestMode == settings.TestMode
                && settings.AllowsRecipient(message.Recipient) && message.PayloadJson is not null
                ? await SendAsync(client, settings, message.PayloadJson, ct)
                : ("failed", null, (int?)null);
            await row.Where(x => x.Status == "processing")
                .ExecuteUpdateAsync(p => p.SetProperty(x => x.Status, outcome.Item1)
                    .SetProperty(x => x.ProviderMessageId, outcome.Item2).SetProperty(x => x.ProviderErrorCode, outcome.Item3)
                    .SetProperty(x => x.PayloadJson, (string?)null).SetProperty(x => x.Recipient, (string?)null), ct);
            if (outcome.Item1 != "accepted")
                logger.LogWarning("WhatsApp no confirmó la cotización {QuoteId}: {Status} (código {ErrorCode}).", message.QuoteId, outcome.Item1, outcome.Item3);
        }
    }

    public static async Task<(string Status, string? MessageId, int? ErrorCode)> SendAsync(
        HttpClient client, QuoteWhatsAppOptions settings, string json, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post,
            $"https://graph.facebook.com/{settings.GraphVersion}/{settings.PhoneNumberId}/messages");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", settings.AccessToken);
        request.Content = new StringContent(json, Encoding.UTF8, "application/json");

        try
        {
            using var response = await client.SendAsync(request, ct);
            if (!response.IsSuccessStatusCode)
            {
                int? code = null;
                try
                {
                    using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync(ct));
                    if (body.RootElement.ValueKind == JsonValueKind.Object
                        && body.RootElement.TryGetProperty("error", out var error) && error.ValueKind == JsonValueKind.Object
                        && error.TryGetProperty("code", out var value) && value.ValueKind == JsonValueKind.Number && value.TryGetInt32(out var parsed))
                        code = parsed;
                }
                catch (JsonException) { /* Never store the raw provider message. */ }
                return ((int)response.StatusCode >= 500 ? "unconfirmed" : "failed", null, code);
            }
            using var result = JsonDocument.Parse(await response.Content.ReadAsStringAsync(ct));
            if (result.RootElement.ValueKind == JsonValueKind.Object
                && result.RootElement.TryGetProperty("messages", out var sent) && sent.ValueKind == JsonValueKind.Array
                && sent.GetArrayLength() > 0 && sent[0].ValueKind == JsonValueKind.Object
                && sent[0].TryGetProperty("id", out var id) && id.ValueKind == JsonValueKind.String
                && id.GetString() is { Length: <= 256 } messageId && messageId.StartsWith("wamid.", StringComparison.Ordinal))
                return ("accepted", messageId, null);
        }
        catch (Exception ex) when (ex is JsonException or HttpRequestException || (ex is OperationCanceledException && !ct.IsCancellationRequested))
        {
            // A timeout may mean Meta already accepted the message; do not resend automatically.
        }
        return ("unconfirmed", null, null);
    }
}
