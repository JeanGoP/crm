using System.Data;
using System.Text;
using System.Text.RegularExpressions;
using CrmSaas.Application.Abstractions;
using CrmSaas.Domain.Entities;
using CrmSaas.Infrastructure.Persistence;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace CrmSaas.Api.Services;

public sealed record ErpSyncIssue(string ErpCode, string Description, string Reason);
public sealed record ErpSyncPreview(Guid CompanyId, int Total, int Linked, int ToLink, int ToCreate, int Conflicts,
    IReadOnlyList<ErpSyncIssue> Issues);
public sealed record ErpSyncResult(int Scanned, int Linked, int Created, int AlreadyLinked, int Conflicts,
    IReadOnlyList<ErpSyncIssue> Issues);
public sealed record ApplyErpSync(Guid CompanyId);

public sealed partial class ErpProductSync(CrmDbContext db, ITenantContext tenant, ErpQuoteCatalog catalog)
{
    private const int MaxDisplayedIssues = 200;

    public async Task<ErpSyncPreview> PreviewAsync(CancellationToken ct)
    {
        var company = await RequireCompanyAsync(null, ct);
        var articles = await catalog.ReadSyncCatalogAsync(company, ct);
        var plan = BuildPlan(company.Id, articles, await db.Productos.AsNoTracking().ToListAsync(ct));
        return new(tenant.EmpresaId!.Value, articles.Count, plan.AlreadyLinked, plan.Link.Count, plan.Create.Count,
            plan.Issues.Count, plan.Issues.Take(MaxDisplayedIssues).ToArray());
    }

    public async Task<ErpSyncResult> ApplyAsync(Guid companyId, CancellationToken ct)
    {
        var company = await RequireCompanyAsync(companyId, ct);
        // Never write from a partial response. Re-read the catalog on apply; the preview itself persists nothing.
        var articles = await catalog.ReadSyncCatalogAsync(company, ct);
        return await db.Database.CreateExecutionStrategy().ExecuteAsync(async token =>
        {
            db.ChangeTracker.Clear();
            await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, token);
            if (await RequireCompanyAsync(companyId, token) != company)
                throw new ErpCatalogChangedException("Cambió la empresa vinculada en el ERP. Revisa la conexión antes de sincronizar.");
            var products = await db.Productos.ToListAsync(token);
            var plan = BuildPlan(company.Id, articles, products);
            string[] bundleCategories = plan.Create.Any(article => IsAppliance(article.Category))
                ? await db.CategoriasProducto.AsNoTracking().Where(x => x.Activa && x.CotizarComoPaquete)
                    .OrderBy(x => x.Nombre).Select(x => x.Nombre).ToArrayAsync(token)
                : [];
            var applianceCategory = bundleCategories.FirstOrDefault(IsAppliance) ?? "Electrodomésticos";
            foreach (var (article, product) in plan.Link)
            {
                // Keep the existing primary key, reference, photos, costs, pricing and commercial facts.
                product.ErpEmpresaId = company.Id;
                product.ErpArticuloId = article.Id;
            }
            db.Productos.AddRange(plan.Create.Select(article => NewProduct(company.Id, article, applianceCategory)));
            await db.SaveChangesAsync(token);
            await transaction.CommitAsync(token);
            return new ErpSyncResult(articles.Count, plan.Link.Count, plan.Create.Count, plan.AlreadyLinked,
                plan.Issues.Count, plan.Issues.Take(MaxDisplayedIssues).ToArray());
        }, ct);
    }

    private async Task<ErpQuoteCatalog.ErpCompany> RequireCompanyAsync(Guid? expected, CancellationToken ct)
    {
        if (expected.HasValue && (expected == Guid.Empty || expected != tenant.EmpresaId))
            throw new ErpCatalogChangedException("Cambió la empresa activa. Vuelve a revisar la vista previa.");
        return await catalog.CompanyAsync(ct) ?? throw new ValidationException("La empresa activa no tiene un ERP vinculado.");
    }

    internal static SyncPlan BuildPlan(long companyId, IReadOnlyList<ErpQuoteArticle> articles, IReadOnlyList<Producto> products)
    {
        var byReference = products.ToLookup(product => NormalizePresentation(product.Referencia));
        var byBaseReference = products.Where(product => product.Referencia.Contains('|'))
            .ToLookup(product => NormalizePresentation(product.Referencia.Split('|', 2)[0]));
        var linked = products.Where(product => product.ErpEmpresaId == companyId && product.ErpArticuloId.HasValue)
            .ToDictionary(product => product.ErpArticuloId!.Value);
        var aliases = articles.ToDictionary(article => article.Id, Aliases);
        var aliasCounts = aliases.Values.SelectMany(keys => keys).GroupBy(x => x).ToDictionary(x => x.Key, x => x.Count());
        var candidates = articles.ToDictionary(article => article.Id, article => aliases[article.Id]
            .SelectMany(key => byReference[key]).DistinctBy(product => product.Id).ToArray());
        var proposedUses = articles.Where(article => !linked.ContainsKey(article.Id) && candidates[article.Id].Length == 1)
            .Select(article => candidates[article.Id][0].Id).GroupBy(id => id).ToDictionary(x => x.Key, x => x.Count());
        var plan = new SyncPlan();
        foreach (var article in articles)
        {
            var matches = candidates[article.Id];
            if (linked.TryGetValue(article.Id, out var bound))
            {
                if (matches.Any(candidate => candidate.Id != bound.Id))
                    plan.Issues.Add(Issue(article, "Ya está vinculado a otra ficha del CRM; hay una ficha adicional con referencia coincidente."));
                else plan.AlreadyLinked++;
                continue;
            }
            if (aliases[article.Id].Any(key => aliasCounts[key] > 1))
            {
                plan.Issues.Add(Issue(article, "Más de un artículo del ERP comparte la misma referencia o presentación."));
                continue;
            }
            if (matches.Length > 1)
            {
                plan.Issues.Add(Issue(article, "Hay varias fichas del CRM que coinciden. No se eligió ninguna."));
                continue;
            }
            if (matches.Length == 1)
            {
                var candidate = matches[0];
                if (candidate.ErpArticuloId.HasValue || candidate.ErpEmpresaId.HasValue || proposedUses[candidate.Id] > 1)
                    plan.Issues.Add(Issue(article, "La ficha del CRM ya está vinculada o coincide con varios artículos del ERP."));
                else plan.Link.Add((article, candidate));
                continue;
            }
            var source = NormalizePresentation(article.SourceCode ?? article.Code);
            var hasPresentation = !string.IsNullOrWhiteSpace(article.Presentation);
            if (hasPresentation ? byReference[source].Any() : byBaseReference[source].Any())
            {
                plan.Issues.Add(Issue(article, "Hay fichas con el mismo código base pero falta identificar la presentación correcta."));
                continue;
            }
            plan.Create.Add(article);
        }
        return plan;
    }

    private static string[] Aliases(ErpQuoteArticle article)
    {
        var source = NormalizePresentation(article.SourceCode);
        var presentation = NormalizePresentation(article.Presentation);
        var alias = source.Length == 0 ? "" : presentation.Length > 0 ? $"{source}|{presentation}" : source;
        return new[] { NormalizePresentation(article.Code), alias }.Where(x => x.Length > 0).Distinct().ToArray();
    }

    internal static string NormalizePresentation(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return "";
        var text = value.Normalize(NormalizationForm.FormC).Trim().ToUpperInvariant();
        return SeparatorWhitespace().Replace(Whitespace().Replace(text, " "), "$1");
    }

    private static ErpSyncIssue Issue(ErpQuoteArticle article, string reason) =>
        new(article.Code, string.IsNullOrWhiteSpace(article.Presentation) ? article.Name : $"{article.Name} · {article.Presentation}", reason);

    private static Producto NewProduct(long companyId, ErpQuoteArticle article, string applianceCategory) => new()
    {
        ErpEmpresaId = companyId, ErpArticuloId = article.Id, Referencia = article.Code,
        Nombre = Limit(article.Name, 180), Modelo = Limit(article.Name, 180), Color = article.Presentation?.Trim(),
        Categoria = Limit(IsAppliance(article.Category) ? applianceCategory
            : string.IsNullOrWhiteSpace(article.Category) ? "General" : article.Category, 80),
        Marca = article.Brand?.Trim() ?? "", Activo = true
    };

    private static bool IsAppliance(string? category) => category is not null &&
        (category.Trim().Equals("ELECTRO", StringComparison.OrdinalIgnoreCase) || category.Contains("electrodom", StringComparison.OrdinalIgnoreCase));
    private static string Limit(string value, int max) => value.Trim().Length > max ? value.Trim()[..max] : value.Trim();

    internal sealed class SyncPlan
    {
        public int AlreadyLinked { get; set; }
        public List<(ErpQuoteArticle Article, Producto Product)> Link { get; } = [];
        public List<ErpQuoteArticle> Create { get; } = [];
        public List<ErpSyncIssue> Issues { get; } = [];
    }

    [GeneratedRegex(@"\s+")]
    private static partial Regex Whitespace();
    [GeneratedRegex(@"\s*([|\-])\s*")]
    private static partial Regex SeparatorWhitespace();
}
