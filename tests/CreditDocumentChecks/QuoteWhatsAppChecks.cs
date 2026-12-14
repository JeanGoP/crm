using System.Net;
using System.Text.Json;
using CrmSaas.Api.Services;
using CrmSaas.Application.DTOs;

internal static class QuoteWhatsAppChecks
{
    public static async Task Run(QuoteDto credit, QuoteDto cash)
    {
        static void Check(bool condition, string message)
        {
            if (!condition) throw new Exception(message);
        }

        const string recipient = "573000000101";
        var company = Guid.NewGuid();
        var options = new QuoteWhatsAppOptions
        {
            CompanyId = company, PhoneNumberId = "12345678", GraphVersion = "v99.0",
            AccessToken = "test-token", TestRecipient = recipient
        };
        Check(!options.CanSend(company), "WhatsApp apagado de fábrica.");
        options.Enabled = true;
        Check(options.CanSend(company) && !options.CanSend(Guid.NewGuid()) && !options.CanSend(null),
            "WhatsApp solo se habilita para la empresa configurada.");
        Check(options.AllowsRecipient(recipient) && !options.AllowsRecipient("573000000102"), "El piloto no permite otros destinatarios.");
        foreach (var number in new[] { "300 000-0101", "+57 300 000 0101", "573000000101", "0057 300 000 0101" })
            Check(QuoteWhatsAppService.NormalizeRecipient("+57", number) == recipient, "Normaliza el teléfono colombiano una sola vez.");
        Check(QuoteWhatsAppService.NormalizeRecipient("+57", "30000010") is null, "No admite teléfono colombiano incompleto.");
        Check(QuoteWhatsAppService.NormalizeRecipient("+57", "3000000101 ext 22") is null, "No elimina texto de extensiones para formar un destino distinto.");

        credit = credit with { IdentificationNumber = "CEDULA-PRIVADA", Notes = "NOTA-PRIVADA",
            QuoteDate = new DateTime(2026, 12, 14), ValidUntil = new DateTime(2026, 12, 21) };
        var json = QuoteWhatsAppService.BuildPayload(options, recipient, credit, false);
        using var text = JsonDocument.Parse(json);
        var body = text.RootElement.GetProperty("text").GetProperty("body").GetString()!;
        Check(text.RootElement.GetProperty("to").GetString() == recipient && text.RootElement.GetProperty("type").GetString() == "text",
            "Modo de prueba envía texto solo al teléfono indicado.");
        Check(body.Contains(credit.Number) && body.Contains("12 cuotas") && body.Contains("18 cuotas") && body.Contains("24 cuotas")
            && body.Contains("14/12/2026") && !body.Contains("21/12/2026")
            && !body.Contains("CEDULA-PRIVADA") && !body.Contains("NOTA-PRIVADA"), "Resumen de crédito usa plazos, vigencia del PDF y omite datos privados.");

        using var cashText = JsonDocument.Parse(QuoteWhatsAppService.BuildPayload(options, recipient, cash, true));
        var cashBody = cashText.RootElement.GetProperty("text").GetProperty("body").GetString()!;
        Check(cashBody.Contains("Contado") && !cashBody.Contains("cuotas") && !cashBody.Contains("saldo"), "Resumen de contado no menciona financiación.");

        options.TestMode = false;
        Check(!options.CanSend(company), "Producción requiere una plantilla.");
        options.TemplateName = "cotizacion_solicitada";
        Check(options.CanSend(company), "Plantilla posicional válida habilita el canal.");
        using var template = JsonDocument.Parse(QuoteWhatsAppService.BuildPayload(options, recipient, credit, false));
        var root = template.RootElement;
        var parameters = root.GetProperty("template").GetProperty("components")[0].GetProperty("parameters");
        Check(root.GetProperty("type").GetString() == "template" && parameters.GetArrayLength() == 4
            && !parameters[2].GetProperty("text").GetString()!.Contains('\n'), "Envía cuatro parámetros de texto en el orden de la plantilla.");

        using var handler = new StubHandler();
        using var client = new HttpClient(handler);
        foreach (var (http, raw, expected, code) in new (HttpStatusCode, string, string, int?)[]
        {
            (HttpStatusCode.OK, """{"messages":[{"id":"wamid.test"}]}""", "accepted", null),
            (HttpStatusCode.BadRequest, """{"error":{"code":131047,"message":"dato privado"}}""", "failed", 131047),
            (HttpStatusCode.ServiceUnavailable, """{"error":{"code":1}}""", "unconfirmed", 1),
            (HttpStatusCode.OK, """{"messages":null}""", "unconfirmed", null)
        })
        {
            handler.Code = http;
            handler.Body = raw;
            var sent = await QuoteWhatsAppWorker.SendAsync(client, options, json, CancellationToken.None);
            Check(sent.Status == expected && sent.ErrorCode == code, "Distingue aceptación de rechazo e incertidumbre.");
        }
        Check(handler.Count == 4, "No hace reintentos automáticos.");
        Console.WriteLine("OK: WhatsApp maneja empresa, destinatario, resumen contado/crédito, plantilla y respuestas simuladas de Meta.");
    }

    private sealed class StubHandler : HttpMessageHandler
    {
        public int Count { get; private set; }
        public HttpStatusCode Code { get; set; }
        public string Body { get; set; } = "";

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            if (request.Method != HttpMethod.Post
                || request.RequestUri?.AbsoluteUri != "https://graph.facebook.com/v99.0/12345678/messages"
                || request.Headers.Authorization?.Scheme != "Bearer"
                || request.Headers.Authorization?.Parameter != "test-token") throw new Exception("Solicitud incorrecta a Meta.");
            Count++;
            return Task.FromResult(new HttpResponseMessage(Code) { Content = new StringContent(Body) });
        }
    }
}
