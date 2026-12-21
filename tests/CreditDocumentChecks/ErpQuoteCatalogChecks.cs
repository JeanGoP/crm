using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.Json;
using CrmSaas.Api.Controllers;
using CrmSaas.Api.Services;
using CrmSaas.Application.DTOs;
using CrmSaas.Domain.Entities;
using CrmSaas.Domain.Enums;
using CrmSaas.Infrastructure.Auth;
using CrmSaas.Infrastructure.Persistence;
using FluentValidation;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

internal static class ErpQuoteCatalogChecks
{
    public static async Task Run()
    {
        const long firstId = 9007199254740993, secondId = 9007199254740994;
        const string priceId = "9007199254740993";
        Check(ErpQuoteCatalog.ParseId(priceId) == firstId, "Conserva identificadores mayores que el entero seguro de JavaScript.");
        var unpriced = new ErpQuoteArticle(firstId, "SIN-PRECIO", "Artículo QA", null, null, null, []);
        Check(ErpQuoteCatalog.ResolvePrice(unpriced, 1345000.75m, true) == 1345000.75m,
            "Permite ingresar un precio manual para un artículo sin precio de lista.");
        foreach (var badPrice in new[] { -1m, 0m, 123.456m, 1_000_000_000_000m })
        {
            try
            {
                ErpQuoteCatalog.ResolvePrice(unpriced, badPrice, true);
                throw new Exception("El precio manual debe ser positivo, con hasta dos decimales y dentro del límite.");
            }
            catch (ValidationException) { }
        }

        var dbName = Environment.GetEnvironmentVariable("CRM_ERP_CATALOG_QA_DB");
        if (string.IsNullOrEmpty(dbName)) return;
        const string prefix = "CrmErpCatalogQa_";
        if (!dbName.StartsWith(prefix, StringComparison.Ordinal) || dbName.Length != prefix.Length + 12 ||
            !dbName[prefix.Length..].All(Uri.IsHexDigit))
            throw new ArgumentException($"Usa una base LocalDB aislada {prefix}<12 caracteres hexadecimales>.");

        var connection = new SqlConnectionStringBuilder
        {
            DataSource = @"(localdb)\MSSQLLocalDB", InitialCatalog = dbName, IntegratedSecurity = true,
            TrustServerCertificate = true, ConnectTimeout = 5
        }.ConnectionString;
        var tenant = new TestTenant();
        var companyId = tenant.EmpresaId!.Value;
        await using var db = new CrmDbContext(new DbContextOptionsBuilder<CrmDbContext>().UseSqlServer(connection).Options, tenant);
        await db.Database.MigrateAsync();
        Check(await db.Empresas.CountAsync() == 0, "Repite la prueba en una base aislada");
        var point = new PuntoVenta { Nombre = "Montelíbano QA", Codigo = "MT-QA", BodegasInventarioExterno = "MT" };
        var advisor = new Usuario { Email = "asesor@example.test", Login = "asesor", NombreCompleto = "Asesor ficticio", PuntoVenta = point };
        var existing = new Producto { Referencia = "0001", Nombre = "Nevera con ficha", Modelo = "NEV-1", Categoria = "Electrodomésticos", Precio = 100 };
        db.AddRange(new Empresa { Id = companyId, Nombre = "Empresa ficticia", Subdominio = "erp-qa",
            ErpEmpresaId = 91, ErpEmpresaNit = "123456789-1" }, advisor, existing, new EtapaNegocio { Nombre = "Cotizada" },
            new CategoriaProducto { Nombre = existing.Categoria, CotizarComoPaquete = true });
        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();

        ErpQuoteArticle[] articles =
        [
            new(firstId, "0001", "Nevera ERP", "ELECTRO", null, 1500000, [new("OTRA", "Bodega de otra sede", 5), new("MT", "Montelíbano", 0)]),
            new(secondId, "0002", "TV ERP", "ELECTRO", null, 550000, [new("OTRA", "Bodega de otra sede", 1)])
        ];
        using var erp = new HttpClient(new FakeErp(articles));
        var token = new CrmErpTokenService(Options.Create(new JwtOptions { SigningKey = new string('Q', 48) }));
        var catalog = new ErpQuoteCatalog(db, tenant, new ConfigurationBuilder().Build(), new ClientFactory(erp), token, NullLogger<ErpQuoteCatalog>.Instance);
        var company = (await catalog.CompanyAsync(default))!;
        var results = await catalog.SearchAsync(company, " Nevera ", default);
        Check(results.Single().Product.Id == existing.Id && !results.Single().IsNew, "La búsqueda conserva la ficha local.");
        Check(await db.Productos.CountAsync() == 1, "Consultar el catálogo no materializa fichas nuevas.");

        var controller = new QuotesController(db, tenant, new QuoteWhatsAppService(db, Options.Create(new QuoteWhatsAppOptions())), catalog)
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext
            {
                User = new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.Role, "Vendedor"),
                    new Claim(ClaimTypes.NameIdentifier, advisor.Id.ToString())], "qa"))
            } }
        };
        var first = new CreateQuoteItemDto(Guid.Empty, 1500000m, 0, 0, null, 0, 0, 0, 0, "otra", "Nombre no autorizado", ErpArticleId: priceId);
        var second = first with { ErpArticleId = secondId.ToString(), ProductPrice = 550000m, InventoryWarehouseCode = null };
        var dto = new CreateQuoteDto(TipoIdentificacionColombia.CedulaCiudadania, null, null, null,
            "Persona", null, "Ficticia", null, "+57", "3000000199", null, Guid.Empty, [first, second],
            0, 0, 0, 0, 0, point.Id, null, null, IsCash: true);
        var simulation = new QuoteSimulationDto(Guid.Empty, 1500000m, 0, 0, 0, 24, 0, point.Id, null, Terms: [12, 24], ErpArticleId: priceId);
        var projected = (QuoteSimulationResultDto)((OkObjectResult)(await controller.Simulate(simulation, default)).Result!).Value!;
        Check(projected.DiscountedProductPrice == 1500000m && projected.FinancingOptions?.Count == 2,
            "La simulación individual usa el precio ERP y conserva las alternativas de plazo.");
        const decimal manualPrice = 1400000.25m;
        projected = (QuoteSimulationResultDto)((OkObjectResult)(await controller.Simulate(simulation with
        {
            ProductPrice = manualPrice, UseManualPrice = true
        }, default)).Result!).Value!;
        Check(projected.DiscountedProductPrice == manualPrice && projected.FinancedAmount == manualPrice,
            "La simulación individual recalcula con el precio digitado.");
        projected = (QuoteSimulationResultDto)((OkObjectResult)(await controller.Simulate(simulation with
        {
            Items = [new(Guid.Empty, manualPrice, 0, 0, priceId, UseManualPrice: true), new(Guid.Empty, 550000m, 0, 0, second.ErpArticleId)]
        }, default)).Result!).Value!;
        Check(projected.DiscountedProductPrice == 1950000.25m, "La financiación global admite un precio de lista y otro manual.");
        try
        {
            await controller.Simulate(simulation with { ErpArticleId = second.ErpArticleId, ProductPrice = 550000m, Terms = [25] }, default);
            throw new Exception("Un electrodoméstico del ERP no admite más de 24 cuotas.");
        }
        catch (ValidationException) { }

        foreach (var invalid in new [] { first with { ProductPrice = 100 }, first with
            { ProductPrice = manualPrice, UseManualPrice = true, InventoryWarehouseCode = "MT" } })
        {
            try
            {
                await controller.Create(dto with { Items = [invalid, second] }, default);
                throw new Exception("Debe rechazar un precio desactualizado o una bodega sin existencias.");
            }
            catch (ErpCatalogChangedException) { }
        }
        try
        {
            await controller.Create(dto with { Items = [first with { ErpArticleId = null, ProductId = existing.Id }] }, default);
            throw new Exception("Una empresa vinculada no debe poder cotizar precios locales.");
        }
        catch (ValidationException) { }
        Check(await db.Cotizaciones.CountAsync() == 0 && await db.Productos.CountAsync() == 1, "Los rechazos no dejan cambios parciales.");
        var created = (QuoteDto)((OkObjectResult)(await controller.Create(dto with
        {
            Items = [first with { ProductPrice = manualPrice, UseManualPrice = true }, second]
        }, default)).Result!).Value!;
        Check(created.IsBundle && created.ProductId == existing.Id && created.SalesPointId == point.Id &&
            created.Items.First().InventoryWarehouseName == "Bodega de otra sede" && created.Items.First().ProductPrice == manualPrice &&
            created.Items.Last().ProductPrice == 550000m, "El vendedor cotiza con precio manual y de lista, sin restricción por bodega.");
        db.ChangeTracker.Clear();
        var persisted = await db.Cotizaciones.Include(x => x.Items).ThenInclude(x => x.Producto).SingleAsync();
        Check(persisted.Items.All(x => x.Producto?.ErpEmpresaId == 91) && await db.Productos.CountAsync() == 2,
            "Conserva una ficha por artículo y ambos quedan disponibles para el flujo de crédito.");
        Check(persisted.PrecioProducto == 1950000.25m && persisted.Items.Single(x => x.ProductoId == existing.Id).PrecioProducto == manualPrice,
            "El precio manual se guarda en la cotización, incluido el valor global.");
        Check((await db.Productos.SingleAsync(x => x.Id == existing.Id)).Precio == 100m, "El precio del ERP no sobrescribe el histórico de la ficha local.");
        tenant.SetTenant(Guid.NewGuid());
        Check(await catalog.CompanyAsync(default) is null && await db.Productos.CountAsync() == 0, "Otra empresa no tiene acceso al vínculo ni a las fichas.");
        Console.WriteLine("OK: precios sugeridos y manuales del ERP en cotizaciones, financiación global y bodega de otra sede.");
    }

    private static void Check(bool condition, string message)
    {
        if (!condition) throw new Exception(message);
    }

    private sealed class ClientFactory(HttpClient client) : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => client;
    }

    private sealed class FakeErp(ErpQuoteArticle[] items) : HttpMessageHandler
    {
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Check(request.Method == HttpMethod.Post && request.RequestUri?.AbsolutePath == "/ERP" + ErpQuoteCatalog.Path &&
                request.Headers.Contains("X-Crm-Integration-Token"), "La consulta usa la integración interna existente.");
            using var json = JsonDocument.Parse(await request.Content!.ReadAsStringAsync(ct));
            var root = json.RootElement;
            Check(root.GetProperty("erpCompanyId").GetInt64() == 91 && root.GetProperty("companyNit").GetString() == "123456789-1"
                && !root.TryGetProperty("warehouse", out _), "La consulta está limitada a empresa, no a bodega.");
            var result = root.GetProperty("articleIds") is { ValueKind: JsonValueKind.Array } ids
                ? items.Where(x => ids.EnumerateArray().Any(id => id.GetInt64() == x.Id)).ToArray() : [items[0]];
            return new HttpResponseMessage { Content = JsonContent.Create(new { items = result }) };
        }
    }
}
