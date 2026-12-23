using System.Globalization;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using CrmSaas.Application.Abstractions;
using CrmSaas.Domain.Entities;
using CrmSaas.Infrastructure.Persistence;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace CrmSaas.Api.Services;

public sealed record ErpQuoteWarehouse(string Code, string Name, decimal Available);
public sealed record ErpQuoteArticle(long Id, string Code, string Name, string? Category, string? Brand, decimal? Price,
    IReadOnlyCollection<ErpQuoteWarehouse> Warehouses, string? SourceCode = null, string? Presentation = null);
public sealed record ErpQuoteProduct(ErpQuoteArticle Article, Producto Product);
public sealed class ErpCatalogUnavailableException() : Exception("No se pudo consultar el catálogo del ERP. Intenta de nuevo.");
public sealed class ErpCatalogChangedException(string message) : Exception(message);

public sealed class ErpQuoteCatalog(CrmDbContext db, ITenantContext tenant, IConfiguration configuration,
    IHttpClientFactory clients, CrmErpTokenService tokens, ILogger<ErpQuoteCatalog> logger)
{
    public const string Path = "/api/v1/integrations/crm/catalog";
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public Task<ErpCompany?> CompanyAsync(CancellationToken ct)
    {
        if (tenant.EmpresaId is not Guid id) return Task.FromResult<ErpCompany?>(null);
        return db.Empresas.AsNoTracking().Where(x => x.Id == id && x.Activa && x.ErpEmpresaId.HasValue)
            .Select(x => new ErpCompany(x.ErpEmpresaId!.Value, x.ErpEmpresaNit)).SingleOrDefaultAsync(ct);
    }

    public async Task<IReadOnlyList<ErpQuoteProduct>> SearchAsync(ErpCompany company, string? query, CancellationToken ct)
    {
        var parts = query?.Split('|', 2, StringSplitOptions.TrimEntries);
        var articles = await FetchAsync(company, parts?.FirstOrDefault(), null, null, ct);
        if (parts?.Length == 2)
        {
            var filter = ErpProductSync.NormalizePresentation(parts[1]);
            articles = articles.Where(article => ErpProductSync.NormalizePresentation(article.Presentation).Contains(filter, StringComparison.Ordinal)).ToArray();
        }
        return await LoadLinkedAsync(company, articles, ct);
    }

    public async Task<IReadOnlyDictionary<long, ErpQuoteProduct>> ResolveAsync(ErpCompany? company,
        IReadOnlyCollection<(string? ErpId, Guid CrmId)> identities, CancellationToken ct)
    {
        if (company is null)
        {
            if (identities.Any(item => !string.IsNullOrEmpty(item.ErpId)))
                throw new ValidationException("Esta empresa no tiene un catálogo ERP vinculado.");
            return new Dictionary<long, ErpQuoteProduct>();
        }

        if (identities.Any(item => item.CrmId != Guid.Empty || string.IsNullOrEmpty(item.ErpId)))
            throw new ValidationException("Selecciona los artículos en el catálogo del ERP.");
        var ids = identities.Select(item => ParseId(item.ErpId)).Distinct().ToArray();
        var articles = await FetchAsync(company, null, ids, null, ct);
        if (articles.Count != ids.Length || ids.Any(id => articles.All(article => article.Id != id)))
            throw new ErpCatalogChangedException("Un artículo ya no está activo en el ERP. Selecciónalo de nuevo.");
        var products = await LoadLinkedAsync(company, articles, ct);
        if (products.Count != ids.Length)
            throw new ErpCatalogChangedException("Un artículo no está sincronizado o su ficha está inactiva. Revisa el catálogo en Productos.");
        return products.ToDictionary(product => product.Article.Id);
    }

    public async Task<IReadOnlyList<ErpQuoteArticle>> ReadSyncCatalogAsync(ErpCompany company, CancellationToken ct)
    {
        const int pageSize = 100;
        const int maxArticles = 50_000;
        using var deadline = CancellationTokenSource.CreateLinkedTokenSource(ct);
        deadline.CancelAfter(TimeSpan.FromSeconds(100));
        var all = new List<ErpQuoteArticle>();
        long last = 0;
        try
        {
            while (true)
            {
                var page = await FetchAsync(company, null, null, last, deadline.Token);
                foreach (var article in page)
                {
                    if (article.Id <= last)
                        throw new ErpCatalogChangedException("El ERP no está entregando páginas válidas. Verifica que su API esté actualizada; no se aplicaron cambios.");
                    all.Add(article);
                    last = article.Id;
                }
                if (all.Count > maxArticles)
                    throw new ErpCatalogChangedException("El catálogo supera el límite de 50.000 artículos de esta operación. No se aplicaron cambios.");
                if (page.Count < pageSize) return all;
            }
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            throw new ErpCatalogUnavailableException();
        }
    }

    public static long ParseId(string? value) => long.TryParse(value, NumberStyles.None, CultureInfo.InvariantCulture, out var id) && id > 0
        ? id : throw new ValidationException("El identificador del artículo del ERP no es válido.");

    public static decimal ResolvePrice(ErpQuoteArticle article, decimal quotedPrice, bool useManualPrice)
    {
        if (useManualPrice)
        {
            if (quotedPrice <= 0 || quotedPrice > 999_999_999_999.99m || decimal.Round(quotedPrice, 2) != quotedPrice)
                throw new ValidationException($"Ingresa un precio válido y mayor a cero para {article.Code}, con hasta dos decimales.");
            return quotedPrice;
        }
        if (article.Price is not > 0)
            throw new ErpCatalogChangedException($"El artículo {article.Code} no tiene precio en el ERP. Ingresa el precio a cotizar.");
        if (quotedPrice != article.Price.Value)
            throw new ErpCatalogChangedException($"El precio de {article.Code} cambió en el ERP. Vuelve a seleccionar el artículo para confirmar el nuevo precio.");
        return article.Price.Value;
    }

    public static ErpQuoteWarehouse? VerifyAvailability(ErpQuoteArticle article, string? warehouseCode)
    {
        var available = article.Warehouses.Where(warehouse => warehouse.Available > 0).ToArray();
        if (available.Length == 0)
            throw new ErpCatalogChangedException($"El artículo {article.Code} ya no tiene existencias disponibles en el ERP.");
        if (string.IsNullOrWhiteSpace(warehouseCode)) return null;
        return available.FirstOrDefault(warehouse => string.Equals(warehouse.Code, warehouseCode.Trim(), StringComparison.OrdinalIgnoreCase))
            ?? throw new ErpCatalogChangedException($"La bodega elegida ya no tiene existencias de {article.Code}. Selecciona otra bodega.");
    }

    private async Task<IReadOnlyList<ErpQuoteProduct>> LoadLinkedAsync(ErpCompany company, IReadOnlyList<ErpQuoteArticle> articles, CancellationToken ct)
    {
        if (articles.Count == 0) return [];
        var articleIds = articles.Select(x => x.Id).ToArray();
        var linked = await db.Productos.AsNoTracking()
            .Where(x => x.Activo && x.ErpEmpresaId == company.Id && x.ErpArticuloId.HasValue && articleIds.Contains(x.ErpArticuloId.Value))
            .ToDictionaryAsync(x => x.ErpArticuloId!.Value, ct);
        return articles.Where(article => linked.ContainsKey(article.Id)).Select(article => new ErpQuoteProduct(article, linked[article.Id])).ToArray();
    }

    private async Task<IReadOnlyList<ErpQuoteArticle>> FetchAsync(ErpCompany company, string? query, long[]? ids, long? syncAfterId, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(company.Nit)) throw new ErpCatalogUnavailableException();
        try
        {
            var (uri, host) = ErpLoopback.Resolve(configuration);
            var limit = syncAfterId.HasValue ? 100 : 50;
            var body = JsonSerializer.Serialize(new { erpCompanyId = company.Id, companyNit = company.Nit, query, articleIds = ids, syncAfterId, limit }, JsonOptions);
            using var request = new HttpRequestMessage(HttpMethod.Post, new Uri(uri, Path.TrimStart('/')));
            request.Headers.Host = host;
            request.Headers.Add("X-Crm-Integration-Token", tokens.Create("POST", Path, CrmErpTokenService.HashBody(body)));
            request.Content = new StringContent(body, Encoding.UTF8, "application/json");
            var client = clients.CreateClient(nameof(ErpQuoteCatalog));
            using var response = await client.SendAsync(request, ct);
            response.EnsureSuccessStatusCode();
            var feed = await response.Content.ReadFromJsonAsync<ErpCatalogResponse>(JsonOptions, ct);
            if (syncAfterId.HasValue && feed?.SyncAfterId != syncAfterId)
                throw new ErpCatalogChangedException("El ERP aún no admite la sincronización. Actualiza su API antes de continuar; no se aplicaron cambios.");
            if (feed?.Items is null || feed.Items.Count > limit || feed.Items.Any(x => x.Id <= 0 || string.IsNullOrWhiteSpace(x.Code)
                || string.IsNullOrWhiteSpace(x.Name) || x.Warehouses is null) || feed.Items.Select(x => x.Id).Distinct().Count() != feed.Items.Count)
                throw new JsonException("El catálogo ERP devolvió un formato inesperado.");
            return feed.Items;
        }
        catch (Exception ex) when (!ct.IsCancellationRequested && ex is HttpRequestException or TaskCanceledException or JsonException or InvalidOperationException or NotSupportedException)
        {
            logger.LogWarning("No se pudo leer el catálogo ERP. Tipo: {ErrorType}; estado HTTP: {Status}", ex.GetType().Name, (ex as HttpRequestException)?.StatusCode);
            throw new ErpCatalogUnavailableException();
        }
    }

    public sealed record ErpCompany(long Id, string? Nit);
    private sealed record ErpCatalogResponse(IReadOnlyList<ErpQuoteArticle> Items, long? SyncAfterId);
}
