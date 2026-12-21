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
    IReadOnlyCollection<ErpQuoteWarehouse> Warehouses);
public sealed record ErpQuoteProduct(ErpQuoteArticle Article, Producto Product, bool IsNew, bool AmbiguousReference);
public sealed class ErpCatalogUnavailableException() : Exception("No se pudo consultar el catálogo del ERP. Reintenta antes de cotizar.");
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

    public Task<IReadOnlyList<ErpQuoteProduct>> SearchAsync(ErpCompany company, string? query, CancellationToken ct) =>
        FetchAndMatchAsync(company, query?.Trim(), null, ct);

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
        var products = await FetchAndMatchAsync(company, null, ids, ct);
        if (products.Count != ids.Length || ids.Any(id => products.All(product => product.Article.Id != id)))
            throw new ErpCatalogChangedException("Un artículo ya no está activo en el ERP. Selecciónalo de nuevo.");
        if (products.FirstOrDefault(product => product.AmbiguousReference) is { } ambiguous)
            throw new ErpCatalogChangedException($"Hay varias fichas de CRM con la referencia {ambiguous.Article.Code}. Pide a un administrador que revise las referencias duplicadas.");
        return products.ToDictionary(product => product.Article.Id);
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

    private async Task<IReadOnlyList<ErpQuoteProduct>> FetchAndMatchAsync(ErpCompany company, string? query, long[]? ids, CancellationToken ct)
    {
        var articles = await FetchAsync(company, query, ids, ct);
        if (articles.Count == 0) return [];
        var articleIds = articles.Select(x => x.Id).ToArray();
        var articleCodes = articles.Select(x => NormalizeCode(x.Code)).Distinct().ToArray();
        var existing = await db.Productos.AsNoTracking()
            .Where(x => (x.ErpEmpresaId == company.Id && x.ErpArticuloId.HasValue && articleIds.Contains(x.ErpArticuloId.Value))
                || (x.ErpArticuloId == null && articleCodes.Contains(x.Referencia.Trim().ToUpper())))
            .ToListAsync(ct);
        var linked = existing.Where(x => x.ErpArticuloId.HasValue).ToDictionary(x => x.ErpArticuloId!.Value);
        var unlinked = existing.Where(x => x.ErpArticuloId is null).ToLookup(x => NormalizeCode(x.Referencia));
        string? applianceCategory = null;
        if (articles.Any(article => IsErpAppliance(article.Category)))
        {
            var bundleCategories = await db.CategoriasProducto.AsNoTracking().Where(x => x.Activa && x.CotizarComoPaquete)
                .OrderBy(x => x.Nombre).Select(x => x.Nombre).ToArrayAsync(ct);
            applianceCategory = bundleCategories.FirstOrDefault(name => IsErpAppliance(name))
                ?? (bundleCategories.Length == 1 && !string.IsNullOrWhiteSpace(bundleCategories[0]) ? bundleCategories[0] : "Electrodomésticos");
        }
        return articles.Select(article =>
        {
            var matches = unlinked[NormalizeCode(article.Code)].ToArray();
            var activeMatches = matches.Where(product => product.Activo).Take(2).ToArray();
            var linkedProduct = linked.GetValueOrDefault(article.Id);
            var local = linkedProduct ?? (matches.Length == 1 ? matches[0] : activeMatches.Length == 1 ? activeMatches[0] : null);
            return new ErpQuoteProduct(article, local ?? new Producto
            {
                ErpEmpresaId = company.Id, ErpArticuloId = article.Id, Referencia = article.Code,
                Nombre = Limit(article.Name, 180), Modelo = Limit(article.Name, 180),
                Categoria = Limit(IsErpAppliance(article.Category) ? applianceCategory!
                    : string.IsNullOrWhiteSpace(article.Category) ? "General" : article.Category, 80),
                Marca = article.Brand?.Trim() ?? "", Activo = true
            }, local is null, local is null && matches.Length > 1);
        }).ToArray();
    }

    private async Task<IReadOnlyList<ErpQuoteArticle>> FetchAsync(ErpCompany company, string? query, long[]? ids, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(company.Nit)) throw new ErpCatalogUnavailableException();
        try
        {
            var (uri, host) = ErpLoopback.Resolve(configuration);
            var body = JsonSerializer.Serialize(new { erpCompanyId = company.Id, companyNit = company.Nit, query, articleIds = ids, limit = 50 }, JsonOptions);
            using var request = new HttpRequestMessage(HttpMethod.Post, new Uri(uri, Path.TrimStart('/')));
            request.Headers.Host = host;
            request.Headers.Add("X-Crm-Integration-Token", tokens.Create("POST", Path, CrmErpTokenService.HashBody(body)));
            request.Content = new StringContent(body, Encoding.UTF8, "application/json");
            var client = clients.CreateClient(nameof(ErpQuoteCatalog));
            using var response = await client.SendAsync(request, ct);
            response.EnsureSuccessStatusCode();
            var feed = await response.Content.ReadFromJsonAsync<ErpCatalogResponse>(JsonOptions, ct);
            if (feed?.Items is null || feed.Items.Count > 50 || feed.Items.Any(x => x.Id <= 0 || string.IsNullOrWhiteSpace(x.Code)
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

    private static string NormalizeCode(string code) => code.Trim().ToUpperInvariant();
    private static string Limit(string value, int max) => value.Trim().Length > max ? value.Trim()[..max] : value.Trim();
    private static bool IsErpAppliance(string? category) => category is not null &&
        (category.Trim().Equals("ELECTRO", StringComparison.OrdinalIgnoreCase) || category.Contains("electrodom", StringComparison.OrdinalIgnoreCase));

    public sealed record ErpCompany(long Id, string? Nit);
    private sealed record ErpCatalogResponse(IReadOnlyList<ErpQuoteArticle> Items);
}
