using System.Reflection;
using CrmSaas.Api.Controllers;
using CrmSaas.Api.Services;
using CrmSaas.Application.DTOs;
using CrmSaas.Domain.Entities;
using CrmSaas.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

internal static class SettingsDeletionChecks
{
    public static async Task Run()
    {
        foreach (var controller in new[] { typeof(SalesPointsController), typeof(ProductCategoriesController),
            typeof(QuoteChargeConceptsController), typeof(PromotionsController) })
        {
            var method = controller.GetMethod("Delete")!;
            Check(method.GetCustomAttribute<HttpDeleteAttribute>() is not null &&
                method.GetCustomAttribute<AuthorizeAttribute>()?.Roles == "Administrador,Supervisor",
                "Eliminar debe tener los mismos permisos que editar.");
        }

        var localDb = Environment.GetEnvironmentVariable("CRM_ERP_CATALOG_QA_DB");
        const string prefix = "CrmErpCatalogQa_";
        if (string.IsNullOrEmpty(localDb)) return;
        if (!localDb.StartsWith(prefix, StringComparison.Ordinal) || localDb.Length != prefix.Length + 12 ||
            !localDb[prefix.Length..].All(Uri.IsHexDigit)) throw new ArgumentException("Se requiere una base QA local aislada.");
        var connection = new SqlConnectionStringBuilder
        {
            DataSource = @"(localdb)\MSSQLLocalDB", InitialCatalog = "CrmSettingsDeletionQa_" + localDb[prefix.Length..],
            IntegratedSecurity = true, TrustServerCertificate = true, ConnectTimeout = 5
        }.ConnectionString;
        var tenant = new TestTenant();
        var tenantId = tenant.EmpresaId!.Value;
        await using var db = new CrmDbContext(new DbContextOptionsBuilder<CrmDbContext>()
            .UseSqlServer(connection, sql => sql.EnableRetryOnFailure()).Options, tenant);
        await db.Database.MigrateAsync();
        var unused = new PuntoVenta { Nombre = "Sede sin movimientos", Codigo = "QA-LIBRE" };
        unused.Tasas.Add(new TasaPuntoVenta { Nombre = "Tasa propia" });
        var quotePoint = new PuntoVenta { Nombre = "Sede cotizada", Codigo = "QA-COT" };
        var assigned = new PuntoVenta { Nombre = "Sede con usuario", Codigo = "QA-ASIG" };
        var directCreditPoint = new PuntoVenta { Nombre = "Sede crédito directo", Codigo = "QA-SOL" };
        var categoryUsed = new CategoriaProducto { Nombre = "Usada" };
        var categoryFree = new CategoriaProducto { Nombre = "Libre" };
        var product = new Producto { Nombre = "Producto inactivo", Referencia = "QA-1", Categoria = categoryUsed.Nombre, Activo = false };
        var person = new Cliente { Nombre = "Persona ficticia" };
        var promoUsed = new Promocion { Nombre = "Aplicada a un artículo", Codigo = "QA-U", ValorDescuento = 100 };
        var promoFree = new Promocion { Nombre = "Sin movimientos", Codigo = "QA-L", ValorDescuento = 10 };
        promoFree.Sedes.Add(new PromocionPuntoVenta { PuntoVenta = quotePoint });
        var quote = new Cotizacion { Numero = "COT-QA-1", PuntoVenta = quotePoint, Cliente = person, Producto = product };
        quote.Items.Add(new CotizacionItem { Producto = product, Promocion = promoUsed, Orden = 1 });
        db.AddRange(unused, assigned, directCreditPoint, categoryUsed, categoryFree, promoFree, quote,
            new Usuario { Email = "vendedor@example.test", Login = "test", PuntoVenta = assigned, Activo = false },
            new SolicitudCredito { Numero = "SOL-QA-1", Cliente = person, Producto = product,
                FormDetailsJson = CreditFormDetails.Save(new CreditFormDetailsDto { SalesPoint = directCreditPoint.Nombre }) });
        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();

        var branches = new SalesPointsController(db);
        var categories = new ProductCategoriesController(db);
        var promos = new PromotionsController(db);
        Check(await branches.Delete(quotePoint.Id, default) is ConflictObjectResult, "No se borra una sede con una cotización.");
        Check(await branches.Delete(assigned.Id, default) is ConflictObjectResult, "Una asignación, incluso a usuario inactivo, impide borrar.");
        Check(await branches.Delete(directCreditPoint.Id, default) is ConflictObjectResult, "Conserva sedes referenciadas en solicitudes directas.");
        Check(await categories.Delete(categoryUsed.Id, default) is ConflictObjectResult, "Un producto inactivo conserva su categoría.");
        await categories.Update(categoryUsed.Id, new UpsertProductCategoryDto("Usada renombrada", null, false, true), default);
        Check(await db.Productos.AnyAsync(x => x.Id == product.Id && x.Categoria == "Usada renombrada") &&
            await categories.Delete(categoryUsed.Id, default) is ConflictObjectResult, "Renombrar conserva la relación por nombre.");
        Check(await promos.Delete(promoUsed.Id, default) is ConflictObjectResult, "Los artículos de cotización protegen la promoción.");

        tenant.SetTenant(Guid.NewGuid());
        Check(await branches.Delete(unused.Id, default) is NotFoundObjectResult &&
            await categories.Delete(categoryFree.Id, default) is NotFoundObjectResult &&
            await promos.Delete(promoFree.Id, default) is NotFoundObjectResult, "No se pueden borrar ajustes de otra empresa.");
        tenant.SetTenant(tenantId);
        Check(await branches.Delete(unused.Id, default) is NoContentResult
            && !await db.TasasPuntosVenta.AnyAsync(x => x.PuntoVentaId == unused.Id), "Una sede nueva con solo su tasa propia se puede borrar.");
        Check(await categories.Delete(categoryFree.Id, default) is NoContentResult &&
            !await db.CategoriasProducto.AnyAsync(x => x.Id == categoryFree.Id), "La categoría libre se elimina.");
        Check(await promos.Delete(promoFree.Id, default) is NoContentResult &&
            !await db.PromocionesPuntosVenta.AnyAsync(x => x.PromocionId == promoFree.Id), "La promoción no aplicada se elimina con su alcance.");
        Check(await db.Cotizaciones.CountAsync() == 1 && await db.CotizacionItems.CountAsync() == 1 &&
            await db.SolicitudesCredito.CountAsync() == 1, "Eliminar catálogos libres no toca movimientos.");
        Console.WriteLine("OK: eliminación restringida de sedes, categorías y promociones; empresa e historial protegidos.");
    }

    private static void Check(bool condition, string message)
    {
        if (!condition) throw new Exception(message);
    }
}
