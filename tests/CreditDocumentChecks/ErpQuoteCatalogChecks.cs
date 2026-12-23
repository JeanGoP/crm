using System.Net.Http.Json;
using System.Reflection;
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
using Microsoft.AspNetCore.Authorization;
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
        Check(typeof(ProductsController).GetCustomAttribute<AuthorizeAttribute>() is not null, "Productos requiere autenticación.");
        foreach (var action in new[] { "PreviewErpSync", "ApplyErpSync" })
            Check(string.IsNullOrEmpty(typeof(ProductsController).GetMethod(action)?.GetCustomAttribute<AuthorizeAttribute>()?.Roles),
                "La sincronización no exige rol de administrador.");
        Check(typeof(ProductsController).GetMethod("Import") is null && typeof(ProductsController).GetMethod("DownloadImportTemplate") is null,
            "La carga masiva por CSV y su plantilla ya no están disponibles.");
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
        var existing = new Producto { Referencia = "0001 | NEGRO - AZUL", Nombre = "Nevera con ficha", Modelo = "NEV-1",
            Categoria = "Electrodomésticos", Precio = 100, FichaTecnica = "Ficha conservada", Soat = 123 };
        var photo = new ProductoFoto { NombreArchivo = "nevera.png", Datos = [7, 8, 9], TamanoBytes = 3, EsPrincipalCotizacion = true };
        existing.Fotos.Add(photo);
        var conflictA = new Producto { Referencia = "CONF-ERP", Nombre = "Ficha A" };
        var conflictB = new Producto { Referencia = "CONF-ERP", Nombre = "Ficha B" };
        db.AddRange(new Empresa { Id = companyId, Nombre = "Empresa ficticia", Subdominio = "erp-qa",
            ErpEmpresaId = 91, ErpEmpresaNit = "123456789-1" }, advisor, existing, new EtapaNegocio { Nombre = "Cotizada" },
            new CategoriaProducto { Nombre = existing.Categoria, CotizarComoPaquete = true }, conflictA, conflictB);
        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();

        ErpQuoteArticle[] articles =
        [
            new(firstId, "0001~EXT-123", "Nevera ERP", "ELECTRO", null, 1500000,
                [new("OTRA", "Bodega de otra sede", 5), new("MT", "Montelíbano", 0)], "0001", "NEGRO-AZUL"),
            new(secondId, "0002", "TV ERP", "ELECTRO", null, 550000, [new("OTRA", "Bodega de otra sede", 1)]),
            new(secondId + 1, "CONF-ERP", "ERP ambiguo", "MOTO", null, null, []),
            new(secondId + 2, "SIN-EXISTENCIAS", "Artículo sin existencias", "ELECTRO", null, null, [])
        ];
        using var fake = new FakeErp(articles);
        using var erp = new HttpClient(fake);
        var token = new CrmErpTokenService(Options.Create(new JwtOptions { SigningKey = new string('Q', 48) }));
        var catalog = new ErpQuoteCatalog(db, tenant, new ConfigurationBuilder().Build(), new ClientFactory(erp), token, NullLogger<ErpQuoteCatalog>.Instance);
        var company = (await catalog.CompanyAsync(default))!;
        var sync = new ErpProductSync(db, tenant, catalog);
        var productsController = new ProductsController(db, new ConfigurationBuilder().Build(), tenant, catalog, sync)
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
        };
        var httpContext = productsController.ControllerContext.HttpContext;
        ClaimsPrincipal UserFrom(Guid id) => new(new ClaimsIdentity([
            new Claim(ClaimTypes.Role, "Vendedor"), new Claim("empresa_id", id.ToString())], "qa"));
        Check((await productsController.PreviewErpSync(default)).Result is ForbidResult,
            "No admite una sesión sin autenticación.");
        httpContext.User = UserFrom(Guid.NewGuid());
        Check((await productsController.PreviewErpSync(default)).Result is ForbidResult
            && (await productsController.ApplyErpSync(new(companyId), default)).Result is ForbidResult,
            "El vendedor no puede consultar ni aplicar una sincronización para otra empresa.");
        httpContext.User = UserFrom(companyId);
        Check((await catalog.SearchAsync(company, "Nevera", default)).Count == 0, "Una ficha sin sincronizar no aparece al cotizar.");
        try
        {
            await catalog.ResolveAsync(company, [(priceId, Guid.Empty)], default);
            throw new Exception("No puede cotizar directamente un artículo no sincronizado.");
        }
        catch (ErpCatalogChangedException) { }
        var preview = (await productsController.PreviewErpSync(default)).Value;
        Check(preview is { Total: 4, Linked: 0, ToLink: 1, ToCreate: 2, Conflicts: 1 } &&
            preview.CompanyId == companyId && await db.Productos.CountAsync() == 3,
            "Vista previa: un vínculo, dos fichas nuevas (incluida la que no tiene existencias) y un conflicto, sin escribir.");
        try
        {
            await sync.ApplyAsync(Guid.NewGuid(), default);
            throw new Exception("No se puede confirmar una vista previa hecha en otra empresa.");
        }
        catch (ErpCatalogChangedException) { }
        fake.Legacy = true;
        try
        {
            await sync.ApplyAsync(companyId, default);
            throw new Exception("Un ERP viejo no debe sincronizar pilas de resultados parciales.");
        }
        catch (ErpCatalogChangedException) { }
        Check(await db.Productos.CountAsync() == 3, "El error del ERP no aplica cambios parciales.");
        fake.Legacy = false;
        var outcome = (await productsController.ApplyErpSync(new(companyId), default)).Value;
        Check(outcome is { Scanned: 4, Linked: 1, Created: 2, AlreadyLinked: 0, Conflicts: 1 }, "Aplica exclusivamente cambios seguros.");
        outcome = await sync.ApplyAsync(companyId, default);
        Check(outcome is { Linked: 0, Created: 0, AlreadyLinked: 3, Conflicts: 1 }, "El segundo intento no crea duplicados.");
        db.ChangeTracker.Clear();
        var preserved = await db.Productos.AsNoTracking().Include(x => x.Fotos).SingleAsync(x => x.Id == existing.Id);
        Check(preserved.Nombre == "Nevera con ficha" && preserved.Referencia == "0001 | NEGRO - AZUL" &&
            preserved.FichaTecnica == "Ficha conservada" && preserved.Soat == 123 && preserved.Precio == 100 &&
            preserved.Fotos.Single().Id == photo.Id && preserved.Fotos.Single().Datos.SequenceEqual(new byte[] { 7, 8, 9 }),
            "Conserva identidad, referencias, ficha técnica, cargos y fotos.");
        Check(!await db.Productos.AnyAsync(x => x.Referencia == "CONF-ERP" && x.ErpArticuloId.HasValue),
            "No altera fichas con coincidencia ambigua.");
        var results = await catalog.SearchAsync(company, " Nevera ", default);
        Check(results.Single().Product.Id == existing.Id, "La búsqueda recupera la ficha local.");
        Check(await db.Productos.CountAsync() == 5, "Consultar el catálogo no materializa fichas nuevas.");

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
        var noStock = first with { ErpArticleId = (secondId + 2).ToString(), ProductPrice = 750000m, UseManualPrice = true };
        Check((await catalog.SearchAsync(company, "SIN-EXISTENCIAS", default)).Single().Article.Warehouses.Count == 0,
            "La búsqueda muestra artículos sincronizados aunque no tengan existencias.");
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
        Check(projected.DiscountedProductPrice == manualPrice && projected.FinancedAmount == manualPrice + 123m,
            "La simulación individual recalcula con el precio digitado y conserva los cargos de la ficha.");
        projected = (QuoteSimulationResultDto)((OkObjectResult)(await controller.Simulate(simulation with
        {
            ErpArticleId = noStock.ErpArticleId, ProductPrice = noStock.ProductPrice, UseManualPrice = true
        }, default)).Result!).Value!;
        Check(projected.DiscountedProductPrice == noStock.ProductPrice && projected.FinancingOptions?.Count == 2,
            "Se pueden calcular plazos para artículos sin existencias.");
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

        try
        {
            await controller.Create(dto with { Items = [first with { ProductPrice = 100 }, second] }, default);
            throw new Exception("Debe rechazar un precio de lista desactualizado.");
        }
        catch (ErpCatalogChangedException) { }
        try
        {
            await controller.Create(dto with { Items = [first with { ErpArticleId = null, ProductId = existing.Id }] }, default);
            throw new Exception("Una empresa vinculada no debe poder cotizar precios locales.");
        }
        catch (ValidationException) { }
        Check(await db.Cotizaciones.CountAsync() == 0 && await db.Productos.CountAsync() == 5, "Los rechazos no dejan cambios parciales.");
        var created = (QuoteDto)((OkObjectResult)(await controller.Create(dto with
        {
            Items = [first with { ProductPrice = manualPrice, UseManualPrice = true }, second, noStock]
        }, default)).Result!).Value!;
        Check(created.IsBundle && created.ProductId == existing.Id && created.SalesPointId == point.Id &&
            created.Items.First().InventoryWarehouseName == "Bodega de otra sede" && created.Items.First().ProductPrice == manualPrice &&
            created.Items.ElementAt(1).ProductPrice == 550000m && created.Items.Last().ProductPrice == 750000m
            && created.Items.Last().InventoryWarehouseCode is null && created.Items.Last().InventoryWarehouseName is null,
            "El vendedor cotiza sin stock; no se registra una bodega que no pueda suministrarlo.");
        db.ChangeTracker.Clear();
        var persisted = await db.Cotizaciones.Include(x => x.Items).ThenInclude(x => x.Producto).SingleAsync();
        Check(persisted.Items.All(x => x.Producto?.ErpEmpresaId == 91) && await db.Productos.CountAsync() == 5,
            "Conserva una ficha por artículo y ambos quedan disponibles para el flujo de crédito.");
        Check(persisted.PrecioProducto == 2700000.25m && persisted.Items.Single(x => x.ProductoId == existing.Id).PrecioProducto == manualPrice,
            "El precio manual se guarda en la cotización, incluido el valor global.");
        Check((await db.Productos.SingleAsync(x => x.Id == existing.Id)).Precio == 100m, "El precio del ERP no sobrescribe el histórico de la ficha local.");
        tenant.SetTenant(Guid.NewGuid());
        Check(await catalog.CompanyAsync(default) is null && await db.Productos.CountAsync() == 0, "Otra empresa no tiene acceso al vínculo ni a las fichas.");
        Console.WriteLine("OK: precios sugeridos y manuales del ERP en cotizaciones, financiación global, sin existencias y bodega de otra sede.");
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
        public bool Legacy { get; set; }

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Check(request.Method == HttpMethod.Post && request.RequestUri?.AbsolutePath == "/ERP" + ErpQuoteCatalog.Path &&
                request.Headers.Contains("X-Crm-Integration-Token"), "La consulta usa la integración interna existente.");
            using var json = JsonDocument.Parse(await request.Content!.ReadAsStringAsync(ct));
            var root = json.RootElement;
            Check(root.GetProperty("erpCompanyId").GetInt64() == 91 && root.GetProperty("companyNit").GetString() == "123456789-1"
                && !root.TryGetProperty("warehouse", out _), "La consulta está limitada a empresa, no a bodega.");
            if (!Legacy && root.GetProperty("syncAfterId").ValueKind == JsonValueKind.Number)
            {
                var cursor = root.GetProperty("syncAfterId").GetInt64();
                var page = items.Where(x => x.Id > cursor).OrderBy(x => x.Id).Take(root.GetProperty("limit").GetInt32());
                return new HttpResponseMessage { Content = JsonContent.Create(new { items = page, syncAfterId = cursor }) };
            }
            var result = root.GetProperty("articleIds") is { ValueKind: JsonValueKind.Array } ids
                ? items.Where(x => ids.EnumerateArray().Any(id => id.GetInt64() == x.Id)).ToArray()
                : root.GetProperty("query").GetString() == "SIN-EXISTENCIAS" ? [items[3]] : [items[0]];
            return new HttpResponseMessage { Content = JsonContent.Create(new { items = result }) };
        }
    }
}
