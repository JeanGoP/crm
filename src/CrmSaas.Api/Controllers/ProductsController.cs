using System.Data;
using System.Globalization;
using System.Security.Claims;
using System.Text.RegularExpressions;
using CrmSaas.Api.Services;
using CrmSaas.Application.Abstractions;
using CrmSaas.Application.DTOs;
using CrmSaas.Domain.Entities;
using CrmSaas.Infrastructure.Persistence;
using FluentValidation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace CrmSaas.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/products")]
public sealed class ProductsController(CrmDbContext db, IConfiguration configuration, ITenantContext tenantContext,
    ErpQuoteCatalog erpCatalog, ErpProductSync erpSync) : ControllerBase
{
    private const string ExternalInventoryCategory = "Inventario externo";
    private const int MaxExternalInventorySyncRows = 1500;
    private const string InventorySchema = "dbo";
    private const string InventoryView = "INVENTARIOCRM";

    [HttpGet]
    public async Task<ActionResult<IReadOnlyCollection<ProductDto>>> Get(CancellationToken cancellationToken)
    {
        var query = db.Productos
            .Include(x => x.Fotos)
            .Include(x => x.PreciosPorSede).ThenInclude(x => x.PuntoVenta)
            .AsQueryable();

        var erpCompany = await erpCatalog.CompanyAsync(cancellationToken);
        var inventoryConfig = erpCompany is not null ? null : await GetCurrentUserInventoryConfigAsync(cancellationToken);
        if (inventoryConfig is not null && !string.IsNullOrWhiteSpace(inventoryConfig.DatabaseName))
        {
            if (inventoryConfig.AllowedWarehouses.Count == 0)
            {
                return Ok(Array.Empty<ProductDto>());
            }

            var externalReferences = (await ReadExternalInventoryProductsAsync(inventoryConfig, cancellationToken))
                .Select(x => x.Reference)
                .Where(x => !string.IsNullOrWhiteSpace(x))
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToArray();

            if (externalReferences.Length == 0)
            {
                return Ok(Array.Empty<ProductDto>());
            }

            query = query.Where(x => externalReferences.Contains(x.Referencia));
        }

        var products = await query
            .OrderBy(x => x.Categoria).ThenBy(x => x.Nombre)
            .ToListAsync(cancellationToken);
        return Ok(products.Select(product => ToDto(product) with
        {
            ErpArticleId = erpCompany is not null && product.ErpEmpresaId == erpCompany.Id
                ? product.ErpArticuloId?.ToString(CultureInfo.InvariantCulture) : null
        }).ToList());
    }

    [HttpGet("erp-sync/preview")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<ActionResult<ErpSyncPreview>> PreviewErpSync(CancellationToken cancellationToken)
    {
        if (!CanSynchronizeCurrentCompany()) return Forbid();
        return await erpSync.PreviewAsync(cancellationToken);
    }

    [HttpPost("erp-sync")]
    public async Task<ActionResult<ErpSyncResult>> ApplyErpSync(ApplyErpSync request, CancellationToken cancellationToken)
    {
        if (!CanSynchronizeCurrentCompany()) return Forbid();
        return await erpSync.ApplyAsync(request.CompanyId, cancellationToken);
    }

    private bool CanSynchronizeCurrentCompany() =>
        User.Identity?.IsAuthenticated == true &&
        tenantContext.EmpresaId is Guid tenantId &&
        (string.Equals(User.FindFirstValue("global_admin"), "true", StringComparison.OrdinalIgnoreCase)
            || (Guid.TryParse(User.FindFirstValue("empresa_id"), out var companyId) && companyId == tenantId));

    [HttpPost]
    [Authorize(Roles = "Administrador,Supervisor")]
    public Task<ActionResult<ProductDto>> Create(UpsertProductDto dto, CancellationToken cancellationToken) =>
        SaveProductAsync(token => CreateProductAsync(dto, token), cancellationToken);

    private async Task<ActionResult<ProductDto>> CreateProductAsync(UpsertProductDto dto, CancellationToken cancellationToken)
    {
        Validate(dto);
        var category = await ResolveCategoryAsync(dto.Category, cancellationToken);
        var product = new Producto
        {
            Nombre = dto.Name.Trim(),
            Categoria = category.Nombre,
            Marca = dto.Brand.Trim(),
            Modelo = dto.Model.Trim(),
            Linea = NormalizeOptional(dto.Line),
            Version = NormalizeOptional(dto.Version),
            Referencia = dto.Reference.Trim(),
            Descripcion = NormalizeOptional(dto.Description),
            Cilindraje = dto.EngineCc,
            Anio = dto.Year,
            Color = NormalizeOptional(dto.Color),
            Precio = dto.Price,
            Soat = dto.Soat,
            Matricula = dto.RegistrationFee,
            Impuestos = dto.Taxes,
            FichaTecnica = NormalizeOptional(dto.TechnicalSheet),
            VigenteDesde = dto.PriceValidFrom,
            Activo = dto.Active
        };
        db.Productos.Add(product);
        await ApplySalesPointPricesAsync(product, dto, category.Nombre, cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
        await db.Entry(product).Collection(x => x.PreciosPorSede).Query().Include(x => x.PuntoVenta).LoadAsync(cancellationToken);
        return Ok(ToDto(product));
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = "Administrador,Supervisor")]
    public Task<ActionResult<ProductDto>> Update(Guid id, UpsertProductDto dto, CancellationToken cancellationToken) =>
        SaveProductAsync(token => UpdateProductAsync(id, dto, token), cancellationToken);

    private async Task<ActionResult<ProductDto>> UpdateProductAsync(Guid id, UpsertProductDto dto, CancellationToken cancellationToken)
    {
        var product = await db.Productos
            .Include(x => x.Fotos)
            .Include(x => x.PreciosPorSede).ThenInclude(x => x.PuntoVenta)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw new KeyNotFoundException("Producto no encontrado.");
        var erpCompany = product.ErpArticuloId.HasValue ? await erpCatalog.CompanyAsync(cancellationToken) : null;
        var linkedToErp = erpCompany is not null && erpCompany.Id == product.ErpEmpresaId;
        Validate(dto, linkedToErp);
        var categoryName = linkedToErp && string.Equals(product.Categoria, dto.Category.Trim(), StringComparison.OrdinalIgnoreCase)
            ? product.Categoria : (await ResolveCategoryAsync(dto.Category, cancellationToken)).Nombre;
        var shouldActivateCompletedExternalProduct = product.Precio <= 0
            && dto.Price > 0
            && string.Equals(product.Categoria, ExternalInventoryCategory, StringComparison.OrdinalIgnoreCase);
        product.Nombre = dto.Name.Trim();
        product.Categoria = categoryName;
        product.Marca = dto.Brand.Trim();
        product.Modelo = dto.Model.Trim();
        product.Linea = NormalizeOptional(dto.Line);
        product.Version = NormalizeOptional(dto.Version);
        product.Referencia = dto.Reference.Trim();
        product.Descripcion = NormalizeOptional(dto.Description);
        product.Cilindraje = dto.EngineCc;
        product.Anio = dto.Year;
        product.Color = NormalizeOptional(dto.Color);
        product.Precio = dto.Price;
        product.Soat = dto.Soat;
        product.Matricula = dto.RegistrationFee;
        product.Impuestos = dto.Taxes;
        product.FichaTecnica = NormalizeOptional(dto.TechnicalSheet);
        product.VigenteDesde = dto.PriceValidFrom;
        product.Activo = dto.Active || shouldActivateCompletedExternalProduct;
        await ApplySalesPointPricesAsync(product, dto, categoryName, cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
        return Ok(ToDto(product));
    }

    // Products store the category name, not a foreign key. Keep validation and persistence in the same transaction.
    private Task<ActionResult<ProductDto>> SaveProductAsync(Func<CancellationToken, Task<ActionResult<ProductDto>>> save, CancellationToken ct) =>
        db.Database.CreateExecutionStrategy().ExecuteAsync(async token =>
        {
            db.ChangeTracker.Clear();
            await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, token);
            var result = await save(token);
            await transaction.CommitAsync(token);
            return result;
        }, ct);

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = "Administrador,Supervisor")]
    public async Task<ActionResult<ProductDto>> Delete(Guid id, CancellationToken cancellationToken)
    {
        var product = await db.Productos
            .Include(x => x.Fotos)
            .Include(x => x.PreciosPorSede).ThenInclude(x => x.PuntoVenta)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw new KeyNotFoundException("Producto no encontrado.");
        product.Activo = false;
        await db.SaveChangesAsync(cancellationToken);
        return Ok(ToDto(product));
    }

    [HttpPost("{id:guid}/photos")]
    [Authorize(Roles = "Administrador,Supervisor")]
    [RequestSizeLimit(20_000_000)]
    public async Task<ActionResult<ProductDto>> UploadPhotos(Guid id, [FromForm] List<IFormFile> files, CancellationToken cancellationToken)
    {
        var product = await db.Productos
            .Include(x => x.Fotos)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw new KeyNotFoundException("Producto no encontrado.");

        if (files.Count == 0) throw new ValidationException("Debe seleccionar al menos una foto.");
        var nextOrder = product.Fotos.Count == 0 ? 1 : product.Fotos.Max(x => x.Orden) + 1;
        var hasDefault = product.Fotos.Any(x => x.EsPrincipalCotizacion);

        foreach (var file in files)
        {
            ValidatePhoto(file);
            await using var stream = file.OpenReadStream();
            using var memory = new MemoryStream();
            await stream.CopyToAsync(memory, cancellationToken);
            var photo = new ProductoFoto
            {
                ProductoId = product.Id,
                NombreArchivo = Path.GetFileName(file.FileName),
                ContentType = file.ContentType,
                TamanoBytes = file.Length,
                Datos = memory.ToArray(),
                EsPrincipalCotizacion = !hasDefault,
                Orden = nextOrder++
            };
            hasDefault = true;
            db.ProductoFotos.Add(photo);
        }

        await db.SaveChangesAsync(cancellationToken);
        await db.Entry(product).Collection(x => x.Fotos).LoadAsync(cancellationToken);
        return Ok(ToDto(product));
    }

    [HttpPut("{id:guid}/photos/{photoId:guid}/quote-default")]
    [Authorize(Roles = "Administrador,Supervisor")]
    public async Task<ActionResult<ProductDto>> SetQuoteDefaultPhoto(Guid id, Guid photoId, CancellationToken cancellationToken)
    {
        var product = await db.Productos
            .Include(x => x.Fotos)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw new KeyNotFoundException("Producto no encontrado.");

        if (!product.Fotos.Any(x => x.Id == photoId)) throw new KeyNotFoundException("Foto no encontrada.");
        foreach (var photo in product.Fotos) photo.EsPrincipalCotizacion = photo.Id == photoId;
        await db.SaveChangesAsync(cancellationToken);
        return Ok(ToDto(product));
    }

    [HttpDelete("{id:guid}/photos/{photoId:guid}")]
    [Authorize(Roles = "Administrador,Supervisor")]
    public async Task<ActionResult<ProductDto>> DeletePhoto(Guid id, Guid photoId, CancellationToken cancellationToken)
    {
        var product = await db.Productos
            .Include(x => x.Fotos)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw new KeyNotFoundException("Producto no encontrado.");
        var photo = product.Fotos.FirstOrDefault(x => x.Id == photoId) ?? throw new KeyNotFoundException("Foto no encontrada.");
        var wasDefault = photo.EsPrincipalCotizacion;
        db.ProductoFotos.Remove(photo);
        if (wasDefault)
        {
            var next = product.Fotos.Where(x => x.Id != photoId).OrderBy(x => x.Orden).FirstOrDefault();
            if (next is not null) next.EsPrincipalCotizacion = true;
        }

        await db.SaveChangesAsync(cancellationToken);
        await db.Entry(product).Collection(x => x.Fotos).LoadAsync(cancellationToken);
        return Ok(ToDto(product));
    }

    private static ProductDto ToDto(Producto x) => new(
        x.Id,
        x.Nombre,
        x.Categoria,
        x.Marca,
        x.Modelo,
        x.Linea,
        x.Version,
        x.Referencia,
        x.Descripcion,
        x.Cilindraje,
        x.Anio,
        x.Color,
        x.Precio,
        x.Soat,
        x.Matricula,
        x.Impuestos,
        x.FichaTecnica,
        x.VigenteDesde,
        x.Activo,
        x.Fotos
            .OrderByDescending(photo => photo.EsPrincipalCotizacion)
            .ThenBy(photo => photo.Orden)
            .Select(photo => new ProductPhotoDto(
                photo.Id,
                photo.NombreArchivo,
                photo.ContentType,
                photo.TamanoBytes,
                photo.EsPrincipalCotizacion,
                $"data:{photo.ContentType};base64,{Convert.ToBase64String(photo.Datos)}"))
            .ToList(),
        x.PreciosPorSede
            .OrderBy(price => price.PuntoVenta == null ? string.Empty : price.PuntoVenta.Nombre)
            .Select(price => new ProductSalesPointPriceDto(
                price.PuntoVentaId,
                price.PuntoVenta?.Nombre,
                price.Precio,
                price.VigenteDesde,
                price.Activo))
            .ToList());

    private static void Validate(UpsertProductDto dto, bool allowZeroPrice = false)
    {
        if (string.IsNullOrWhiteSpace(dto.Name)) throw new ValidationException("El nombre del producto es obligatorio.");
        if (string.IsNullOrWhiteSpace(dto.Category)) throw new ValidationException("La categoria es obligatoria.");
        if (string.IsNullOrWhiteSpace(dto.Reference)) throw new ValidationException("La referencia es obligatoria.");
        if (dto.Price < 0 || (!allowZeroPrice && dto.Price == 0))
            throw new ValidationException(allowZeroPrice ? "El precio no puede ser negativo." : "El precio debe ser mayor a cero.");
        if (dto.Soat < 0) throw new ValidationException("El SOAT no puede ser negativo.");
        if (dto.RegistrationFee < 0) throw new ValidationException("La matricula no puede ser negativa.");
        if (dto.Taxes < 0) throw new ValidationException("Los impuestos no pueden ser negativos.");
        if (dto.SalesPointPrices is null) return;
        var duplicated = dto.SalesPointPrices
            .Where(x => x.SalesPointId != Guid.Empty)
            .GroupBy(x => x.SalesPointId)
            .FirstOrDefault(x => x.Count() > 1);
        if (duplicated is not null) throw new ValidationException("No puede repetir una sede en los precios del producto.");
        foreach (var price in dto.SalesPointPrices)
        {
            if (price.SalesPointId == Guid.Empty) throw new ValidationException("Debe seleccionar una sede valida para el precio por sede.");
            if (price.Price <= 0) throw new ValidationException("El precio por sede debe ser mayor a cero.");
        }
    }

    private async Task ApplySalesPointPricesAsync(Producto product, UpsertProductDto dto, string categoryName, CancellationToken cancellationToken)
    {
        if (!IsApplianceCategory(categoryName))
        {
            db.ProductoPreciosSede.RemoveRange(product.PreciosPorSede);
            return;
        }

        var requestedPrices = (dto.SalesPointPrices ?? [])
            .Where(x => x.Active || x.Price > 0)
            .ToList();
        if (requestedPrices.Count == 0)
        {
            db.ProductoPreciosSede.RemoveRange(product.PreciosPorSede);
            return;
        }

        var salesPointIds = requestedPrices.Select(x => x.SalesPointId).Distinct().ToArray();
        var existingSalesPointIds = await db.PuntosVenta
            .Where(x => salesPointIds.Contains(x.Id) && x.Activa)
            .Select(x => x.Id)
            .ToListAsync(cancellationToken);
        if (existingSalesPointIds.Count != salesPointIds.Length) throw new ValidationException("Una de las sedes de precio no existe o esta inactiva.");

        foreach (var current in product.PreciosPorSede.Where(x => !salesPointIds.Contains(x.PuntoVentaId)).ToList())
        {
            db.ProductoPreciosSede.Remove(current);
        }

        foreach (var price in requestedPrices)
        {
            var current = product.PreciosPorSede.FirstOrDefault(x => x.PuntoVentaId == price.SalesPointId);
            if (current is null)
            {
                current = new ProductoPrecioSede
                {
                    Producto = product,
                    ProductoId = product.Id,
                    PuntoVentaId = price.SalesPointId
                };
                product.PreciosPorSede.Add(current);
            }

            current.Precio = price.Price;
            current.VigenteDesde = price.PriceValidFrom;
            current.Activo = price.Active;
        }
    }

    private static void ValidatePhoto(IFormFile file)
    {
        if (file.Length <= 0) throw new ValidationException("La foto esta vacia.");
        if (file.Length > 5_000_000) throw new ValidationException("Cada foto debe pesar maximo 5 MB.");
        var allowed = new[] { "image/jpeg", "image/jpg", "image/png", "image/webp" };
        if (!allowed.Contains(file.ContentType, StringComparer.OrdinalIgnoreCase))
        {
            throw new ValidationException("Solo se permiten imagenes JPG, PNG o WebP.");
        }
    }

    private async Task<CategoriaProducto> ResolveCategoryAsync(string categoryName, CancellationToken cancellationToken)
    {
        var normalized = NormalizeCategory(categoryName);
        return await db.CategoriasProducto.FirstOrDefaultAsync(x => x.Nombre == normalized && x.Activa, cancellationToken)
            ?? throw new ValidationException("La categoria no existe o esta inactiva. Creela primero en Configuracion.");
    }

    private async Task<ExternalInventoryProductConfig> GetCurrentUserInventoryConfigAsync(CancellationToken cancellationToken)
    {
        if (tenantContext.EmpresaId is not Guid companyId)
        {
            return new ExternalInventoryProductConfig(null, []);
        }

        var databaseName = await db.Empresas
            .IgnoreQueryFilters()
            .Where(x => x.Id == companyId)
            .Select(x => x.BaseDatosInventarioExterno)
            .FirstOrDefaultAsync(cancellationToken);

        var userIdValue = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(userIdValue, out var userId))
        {
            return new ExternalInventoryProductConfig(NormalizeDatabaseName(databaseName), []);
        }

        var userSalesPointWarehouses = await db.Usuarios
            .Where(x => x.Id == userId && x.EmpresaId == companyId && x.PuntoVentaId.HasValue && x.PuntoVenta!.Activa)
            .Select(x => x.PuntoVenta!.BodegasInventarioExterno)
            .FirstOrDefaultAsync(cancellationToken);

        if (!string.IsNullOrWhiteSpace(userSalesPointWarehouses))
        {
            return new ExternalInventoryProductConfig(NormalizeDatabaseName(databaseName), ParseWarehouseCodes(userSalesPointWarehouses));
        }

        var warehouseValues = User.IsInRole("Supervisor")
            ? await db.UsuariosSedesSupervisadas
                .Where(x => x.UsuarioId == userId && x.EmpresaId == companyId && x.PuntoVenta != null && x.PuntoVenta.Activa)
                .Select(x => x.PuntoVenta!.BodegasInventarioExterno)
                .ToListAsync(cancellationToken)
            : User.IsInRole("Administrador")
                ? await db.PuntosVenta
                    .Where(x => x.EmpresaId == companyId && x.Activa && x.BodegasInventarioExterno != null && x.BodegasInventarioExterno != "")
                    .Select(x => x.BodegasInventarioExterno)
                    .ToListAsync(cancellationToken)
                : [];

        return new ExternalInventoryProductConfig(NormalizeDatabaseName(databaseName), ParseWarehouseCodes(warehouseValues));
    }

    private async Task<IReadOnlyCollection<ExternalInventoryProductRow>> ReadExternalInventoryProductsAsync(ExternalInventoryProductConfig inventoryConfig, CancellationToken cancellationToken)
    {
        var connectionString = configuration.GetConnectionString("ExternalInventoryConnection");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            connectionString = configuration.GetConnectionString("DefaultConnection");
        }
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException("No hay cadena de conexion configurada para el inventario externo.");
        }

        var warehouseParameters = inventoryConfig.AllowedWarehouses.Select((_, index) => $"@AllowedWarehouse{index}").ToArray();
        var rows = new List<ExternalInventoryProductRow>();
        await using var connection = new SqlConnection(connectionString);
        await connection.OpenAsync(cancellationToken);
        await using var command = connection.CreateCommand();
        command.CommandType = CommandType.Text;
        command.CommandText = $"""
            SELECT TOP (@Take)
                Codigo,
                MAX(Nombre) AS Nombre,
                Presentacion,
                SUM(ISNULL(Existencias, 0)) AS Existencias
            FROM {BuildInventoryViewName(inventoryConfig.DatabaseName)}
            WHERE Codigo IS NOT NULL
              AND LTRIM(RTRIM(Codigo)) <> ''
              AND ISNULL(Existencias, 0) > 0
              AND Bodega IN ({string.Join(", ", warehouseParameters)})
            GROUP BY Codigo, Presentacion
            ORDER BY MAX(Nombre), Codigo, Presentacion;
            """;
        command.Parameters.Add(new SqlParameter("@Take", SqlDbType.Int) { Value = MaxExternalInventorySyncRows });
        foreach (var (allowedWarehouse, index) in inventoryConfig.AllowedWarehouses.Select((value, index) => (value, index)))
        {
            command.Parameters.Add(new SqlParameter($"@AllowedWarehouse{index}", SqlDbType.VarChar, 40) { Value = allowedWarehouse });
        }

        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
        {
            var code = ReadString(reader, "Codigo");
            if (string.IsNullOrWhiteSpace(code))
            {
                continue;
            }

            var name = ReadString(reader, "Nombre");
            var presentation = ReadNullableString(reader, "Presentacion");
            rows.Add(new ExternalInventoryProductRow(
                InventoryProductReference(code, presentation),
                code,
                string.IsNullOrWhiteSpace(name) ? code : name,
                presentation,
                reader["Existencias"] == DBNull.Value ? 0 : Convert.ToInt32(reader["Existencias"])));
        }

        return rows;
    }

    private static string BuildInventoryViewName(string? databaseName)
    {
        var normalizedDatabase = NormalizeDatabaseName(databaseName);
        if (string.IsNullOrWhiteSpace(normalizedDatabase))
        {
            throw new InvalidOperationException("No hay base de datos de inventario configurada para la empresa.");
        }

        return $"[{normalizedDatabase}].[{InventorySchema}].[{InventoryView}]";
    }

    private static string? NormalizeDatabaseName(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        var name = value.Trim();
        if (name.Length > 128 || !name.All(c => char.IsLetterOrDigit(c) || c == '_'))
        {
            throw new InvalidOperationException("La base de datos de inventario configurada para la empresa no es valida.");
        }

        return name;
    }

    private static IReadOnlyCollection<string> ParseWarehouseCodes(string? value) =>
        string.IsNullOrWhiteSpace(value)
            ? Array.Empty<string>()
            : value
            .Split([',', ';', '|', '\r', '\n', '\t', ' '], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(x => x.ToUpperInvariant())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

    private static IReadOnlyCollection<string> ParseWarehouseCodes(IReadOnlyCollection<string?> values) =>
        values
            .Where(value => !string.IsNullOrWhiteSpace(value))
            .SelectMany(value => value!.Split([',', ';', '|', '\r', '\n', '\t', ' '], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            .Select(x => x.ToUpperInvariant())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

    private static string ReadString(IDataRecord reader, string name) =>
        reader[name] == DBNull.Value ? string.Empty : Convert.ToString(reader[name])?.Trim() ?? string.Empty;

    private static string? ReadNullableString(IDataRecord reader, string name)
    {
        var value = ReadString(reader, name);
        return string.IsNullOrWhiteSpace(value) ? null : value;
    }

    private static string InventoryProductReference(string code, string? presentation)
    {
        var normalizedCode = NormalizeReferencePart(code);
        var normalizedPresentation = NormalizeReferencePart(presentation);
        return string.IsNullOrWhiteSpace(normalizedPresentation)
            ? normalizedCode
            : $"{normalizedCode} | {normalizedPresentation}";
    }

    private static string NormalizeReferencePart(string? value) =>
        string.IsNullOrWhiteSpace(value) ? string.Empty : Regex.Replace(value.Trim(), @"\s+", " ");

    private static string NormalizeCategory(string category) => string.IsNullOrWhiteSpace(category) ? "General" : category.Trim();

    private static bool IsApplianceCategory(string category) =>
        NormalizeCategory(category).Contains("electrodom", StringComparison.OrdinalIgnoreCase);

    private static string? NormalizeOptional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private sealed record ExternalInventoryProductConfig(string? DatabaseName, IReadOnlyCollection<string> AllowedWarehouses);
    private sealed record ExternalInventoryProductRow(string Reference, string Code, string Name, string? Presentation, int Quantity);
}
