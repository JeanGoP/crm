using System.Reflection;
using CrmSaas.Api.Controllers;
using CrmSaas.Api.Services;
using CrmSaas.Application.DTOs;
using CrmSaas.Domain.Entities;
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
using System.Security.Claims;

internal static class QuoteChargeDeletionChecks
{
    public static async Task Run()
    {
        Check(typeof(QuoteChargeConceptsController).GetMethod("Delete")!.GetCustomAttribute<AuthorizeAttribute>()?.Roles
            == "Administrador,Supervisor", "Debe conservar permisos de edición para eliminar conceptos.");
        var dbName = Environment.GetEnvironmentVariable("CRM_ERP_CATALOG_QA_DB");
        if (string.IsNullOrEmpty(dbName)) return;
        const string prefix = "CrmErpCatalogQa_";
        if (!dbName.StartsWith(prefix, StringComparison.Ordinal) || dbName.Length != prefix.Length + 12
            || !dbName[prefix.Length..].All(Uri.IsHexDigit))
            throw new ArgumentException("La prueba de conceptos requiere una base LocalDB aislada.");
        var connection = new SqlConnectionStringBuilder
        {
            DataSource = @"(localdb)\MSSQLLocalDB", InitialCatalog = "CrmQuoteChargeQa_" + dbName[prefix.Length..],
            IntegratedSecurity = true, TrustServerCertificate = true, ConnectTimeout = 5
        }.ConnectionString;
        var tenant = new TestTenant();
        var companyId = tenant.EmpresaId!.Value;
        await using var db = new CrmDbContext(new DbContextOptionsBuilder<CrmDbContext>().UseSqlServer(connection).Options, tenant);
        await db.Database.MigrateAsync();
        var point = new PuntoVenta { Nombre = "Sede ficticia", Codigo = "QA" };
        var advisor = new Usuario { NombreCompleto = "Vendedor ficticio", Email = "qa@example.test", Login = "qa", PuntoVenta = point };
        var product = new Producto { Nombre = "Producto ficticio", Referencia = "QA-1", Precio = 2_000_000, Soat = 35_000, Matricula = 15_000 };
        db.AddRange(new Empresa { Id = companyId, Nombre = "Organización de prueba", Subdominio = "conceptos-qa" },
            point, advisor, product, new EtapaNegocio { Nombre = "Cotizada" });
        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();

        var concepts = new QuoteChargeConceptsController(db, tenant);
        await concepts.Get(default);
        var defaults = await db.ConceptosCotizacion.AsNoTracking().ToArrayAsync();
        Check(defaults.Length == 3, "Disponibles los conceptos iniciales.");
        foreach (var starter in defaults)
            Check(await concepts.Delete(starter.Id, default) is NoContentResult, "Un valor inicial sin uso se puede eliminar.");
        await concepts.Get(default);
        Check(await db.ConceptosCotizacion.CountAsync() == 0, "No se revierten las eliminaciones al consultar de nuevo.");

        var used = new ConceptoCotizacion { Codigo = "USA", Nombre = "Cargo usado", GrupoCalculo = "Seguro" };
        var unused = new ConceptoCotizacion { Codigo = "LIBRE", Nombre = "Cargo no usado", GrupoCalculo = "Gasto" };
        var legacyBlocked = new ConceptoCotizacion { Codigo = "HIST", Nombre = "Cargo posiblemente histórico", GrupoCalculo = "Gasto" };
        var crossCompany = new ConceptoCotizacion { Codigo = "Otro", Nombre = "Otra compañía", GrupoCalculo = "Seguro", EmpresaId = Guid.NewGuid() };
        db.ConceptosCotizacion.AddRange(used, unused, legacyBlocked, crossCompany);
        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();
        try {
            await concepts.Delete(crossCompany.Id, default);
            throw new Exception("No se debe permitir eliminar un concepto de otra empresa.");
        } catch (KeyNotFoundException) { }

        using var client = new HttpClient();
        var configuration = new ConfigurationBuilder().Build();
        var token = new CrmErpTokenService(Options.Create(new JwtOptions { SigningKey = new string('Q', 48) }));
        var catalog = new ErpQuoteCatalog(db, tenant, configuration, new ClientFactory(client), token, NullLogger<ErpQuoteCatalog>.Instance);
        var quotes = new QuotesController(db, tenant, new QuoteWhatsAppService(db, Options.Create(new QuoteWhatsAppOptions())), catalog)
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext {
                User = new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.Role, "Vendedor"),
                    new Claim(ClaimTypes.NameIdentifier, advisor.Id.ToString())], "qa"))
            } }
        };
        var simulationDto = new QuoteSimulationDto(product.Id, 2_000_000m, 0, 0, 0, 12, 2, point.Id, null,
            Charges: [new QuoteItemChargeDto(used.Id, 58_000m)]);
        var preview = (QuoteSimulationResultDto)((OkObjectResult)(await quotes.Simulate(simulationDto, default)).Result!).Value!;
        Check(preview.Insurance == 58_000m && preview.AdministrativeFees == 0, "Solo se calculan los conceptos detallados, sin reponer un cargo retirado.");
        try {
            await quotes.Simulate(simulationDto with { Charges = [new QuoteItemChargeDto(crossCompany.Id, 20_000)] }, default);
            throw new Exception("No se debe permitir una cotización con un concepto de otra empresa.");
        } catch (ValidationException) { }

        var item = new CreateQuoteItemDto(product.Id, 2_000_000m, 0, 0, [], 0, 0, 12, 2,
            Charges: [new QuoteItemChargeDto(used.Id, 58_000m)]);
        var input = new CreateQuoteDto(CrmSaas.Domain.Enums.TipoIdentificacionColombia.CedulaCiudadania, null, null, null,
            "Ana", null, "Prueba", null, "+57", "3000000001", null, product.Id, [item],
            0, 0, 0, 12, 2, point.Id, null, null);
        Check((await quotes.Create(input, default)).Result is OkObjectResult, "Cotización detallada guardada.");
        var movement = await db.CotizacionItemConceptos.AsNoTracking().SingleAsync();
        Check(movement.ConceptoCotizacionId == used.Id && movement.Valor == 58_000m, "Se conserva el identificador exacto del cargo utilizado.");
        Check(await concepts.Delete(used.Id, default) is ConflictObjectResult, "Un concepto usado no puede eliminarse.");
        Check(await concepts.Delete(unused.Id, default) is NoContentResult, "Otro concepto sin uso se puede eliminar aunque la cotización sí tenga cargos.");

        var quote = await db.Cotizaciones.AsNoTracking().SingleAsync();
        db.Cotizaciones.Add(new Cotizacion
        {
            Numero = "COT-LEGADA-QA", ClienteId = quote.ClienteId, ProductoId = product.Id, PuntoVentaId = point.Id,
            FechaCotizacion = legacyBlocked.FechaCreacion.AddSeconds(1), Seguro = 10m
        });
        await db.SaveChangesAsync();
        Check(await concepts.Delete(legacyBlocked.Id, default) is ConflictObjectResult, "Un cargo histórico sin desglose no se atribuye por aproximación.");
        Console.WriteLine("OK: eliminación de conceptos sin uso, registro por artículo, protección histórica, aislamiento y defaults no regenerados.");
    }

    private static void Check(bool condition, string message)
    {
        if (!condition) throw new Exception(message);
    }

    private sealed class ClientFactory(HttpClient client) : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => client;
    }
}
