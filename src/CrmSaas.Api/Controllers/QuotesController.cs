using CrmSaas.Api.Services;
using CrmSaas.Application.Abstractions;
using CrmSaas.Application.DTOs;
using CrmSaas.Domain.Common;
using CrmSaas.Domain.Entities;
using CrmSaas.Domain.Enums;
using CrmSaas.Infrastructure.Persistence;
using FluentValidation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using System.Text.Json;

namespace CrmSaas.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/quotes")]
public sealed class QuotesController(CrmDbContext db, ITenantContext tenantContext, QuoteWhatsAppService whatsApp, ErpQuoteCatalog erpCatalog) : ControllerBase
{
    private const string AutomaticFollowUpTitle = "Llamar al cliente mañana";

    [HttpGet("erp-catalog/status")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> ErpCatalogStatus(CancellationToken ct) =>
        Ok(new { enabled = await erpCatalog.CompanyAsync(ct) is not null });

    [HttpGet("erp-catalog")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> SearchErpCatalog([FromQuery] string? q, CancellationToken ct)
    {
        var company = await erpCatalog.CompanyAsync(ct);
        if (company is null) return NotFound(new { detail = "Esta empresa no tiene un catálogo ERP vinculado." });
        if (q?.Length > 100) return BadRequest(new { detail = "La búsqueda no puede superar 100 caracteres." });
        var results = await erpCatalog.SearchAsync(company, q, ct);
        return Ok(results.Select(match => new
        {
            id = match.Product.Id.ToString(),
            erpArticleId = match.Article.Id.ToString(System.Globalization.CultureInfo.InvariantCulture),
            name = match.Product.Nombre, category = match.Product.Categoria,
            brand = string.IsNullOrWhiteSpace(match.Product.Marca) ? match.Article.Brand : match.Product.Marca, model = match.Product.Modelo,
            line = match.Product.Linea, version = match.Product.Version, reference = match.Product.Referencia,
            description = match.Product.Descripcion, engineCc = match.Product.Cilindraje, year = match.Product.Anio,
            color = match.Product.Color ?? match.Article.Presentation, price = match.Article.Price ?? 0, soat = match.Product.Soat,
            registrationFee = match.Product.Matricula, taxes = match.Product.Impuestos, active = true,
            photos = Array.Empty<object>(), salesPointPrices = Array.Empty<object>(), erpWarehouses = match.Article.Warehouses
        }));
    }

    [HttpGet("whatsapp")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public IActionResult WhatsAppAvailability() => Ok(new
    {
        enabled = whatsApp.Settings.CanSend(tenantContext.EmpresaId),
        testMode = whatsApp.Settings.TestMode
    });

    [HttpGet("{id:guid}/whatsapp")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> WhatsAppStatus(Guid id, CancellationToken cancellationToken)
    {
        var quote = await db.Cotizaciones.AsNoTracking().Where(x => x.Id == id)
            .Select(x => new { x.UsuarioCreacion }).FirstOrDefaultAsync(cancellationToken)
            ?? throw new KeyNotFoundException("Cotizacion no encontrada.");
        if (!User.IsInRole("Administrador") && !User.IsInRole("Supervisor")
            && !string.Equals(User.FindFirstValue("global_admin"), "true", StringComparison.OrdinalIgnoreCase)
            && !string.Equals(quote.UsuarioCreacion, tenantContext.UsuarioActual, StringComparison.OrdinalIgnoreCase))
            return Forbid();
        var message = await db.QuoteWhatsAppMessages.AsNoTracking().Where(x => x.QuoteId == id)
            .Select(x => new { x.Status, x.ExpiresUtc, x.StartedUtc }).SingleOrDefaultAsync(cancellationToken);
        var status = message?.Status;
        if (message is not null && status == "pending" && message.ExpiresUtc <= DateTime.UtcNow) status = "failed";
        if (message is not null && status == "processing" && message.StartedUtc <= DateTime.UtcNow.AddMinutes(-2)) status = "unconfirmed";
        return Ok(new { status });
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyCollection<QuoteDto>>> Get(CancellationToken cancellationToken)
    {
        var canSeeAll = User.IsInRole("Administrador") || User.IsInRole("Supervisor")
            || string.Equals(User.FindFirstValue("global_admin"), "true", StringComparison.OrdinalIgnoreCase);
        var query = db.Cotizaciones.AsQueryable();
        if (!canSeeAll) query = query.Where(x => x.UsuarioCreacion == tenantContext.UsuarioActual);

        var quotes = await query
            .Include(x => x.Producto)
            .Include(x => x.PerfilRequisito)
            .Include(x => x.Items)
            .ThenInclude(x => x.Producto)
            .OrderByDescending(x => x.FechaCotizacion)
            .ToListAsync(cancellationToken);
        var quoteIds = quotes.Select(x => x.Id).ToArray();
        var applications = await db.SolicitudesCredito
            .Where(x => x.CotizacionId.HasValue && quoteIds.Contains(x.CotizacionId.Value))
            .Select(x => new { x.Id, x.CotizacionId, x.Estado, x.DocumentacionCompleta, x.FechaCreacion, x.FechaActualizacion })
            .ToListAsync(cancellationToken);
        var latestApplications = applications
            .GroupBy(x => x.CotizacionId!.Value)
            .ToDictionary(group => group.Key, group => group
                .OrderByDescending(x => x.FechaActualizacion ?? x.FechaCreacion).First());
        var dealIds = quotes.Where(x => x.NegocioId.HasValue).Select(x => x.NegocioId!.Value).ToArray();
        var activeFollowUps = await db.Actividades
            .Where(x => x.NegocioId.HasValue && dealIds.Contains(x.NegocioId.Value)
                && (x.Titulo == AutomaticFollowUpTitle || x.Titulo == "Próximo contacto de cotización")
                && (x.Estado == EstadoActividad.Pendiente || x.Estado == EstadoActividad.EnProceso))
            .Select(x => new { x.NegocioId, x.FechaProgramada })
            .ToListAsync(cancellationToken);
        var nextFollowUps = activeFollowUps.GroupBy(x => x.NegocioId!.Value)
            .ToDictionary(group => group.Key, group => group.OrderBy(x => x.FechaProgramada).First().FechaProgramada);
        var completedFollowUps = await db.Actividades
            .Where(x => x.NegocioId.HasValue && dealIds.Contains(x.NegocioId.Value)
                && x.Estado == EstadoActividad.Completada
                && (x.Titulo == AutomaticFollowUpTitle || x.Titulo == "Próximo contacto de cotización" || x.Titulo == "Seguimiento de cotización"))
            .Select(x => new { x.NegocioId, x.Descripcion, x.FechaActualizacion, x.FechaCreacion })
            .ToListAsync(cancellationToken);
        var lastOutcomes = completedFollowUps.GroupBy(x => x.NegocioId!.Value)
            .ToDictionary(group => group.Key, group => group.OrderByDescending(x => x.FechaActualizacion ?? x.FechaCreacion).First().Descripcion);
        var advisorEmails = quotes.Select(x => x.UsuarioCreacion).Distinct().ToArray();
        var advisors = await db.Usuarios.Where(x => advisorEmails.Contains(x.Email))
            .ToListAsync(cancellationToken);
        var advisorNames = BuildAdvisorNames(advisors);
        return Ok(quotes.Select(x =>
        {
            var application = latestApplications.GetValueOrDefault(x.Id);
            var followUpAt = x.NegocioId.HasValue && nextFollowUps.TryGetValue(x.NegocioId.Value, out var dueAt)
                ? dueAt : (DateTime?)null;
            var outcome = x.NegocioId.HasValue ? lastOutcomes.GetValueOrDefault(x.NegocioId.Value) : null;
            var quoteStatus = application is not null ? QuoteStatus(application.Estado)
                : outcome?.StartsWith("Resultado: No interesado.", StringComparison.Ordinal) == true ? "Desistida"
                : outcome?.StartsWith("Resultado: Interesado.", StringComparison.Ordinal) == true ? "Interesado" : "Cotizada";
            (string? Action, DateTime? At, string? Url) next = quoteStatus == "Desistida" ? (null, null, null)
                : quoteStatus == "Interesado" && application is null
                    ? ("Crear solicitud", (DateTime?)null, "/solicitudes-credito")
                    : QuoteNextAction(application?.Estado, application?.DocumentacionCompleta, followUpAt);
            return ToDto(x) with
            {
                Status = quoteStatus,
                AdvisorName = advisorNames.GetValueOrDefault(x.UsuarioCreacion.Trim(), x.UsuarioCreacion),
                CreditApplicationId = application?.Id,
                NextAction = next.Action,
                NextActionAt = next.At,
                NextActionUrl = next.Url
            };
        }).ToList());
    }

    private static Dictionary<string, string> BuildAdvisorNames(IEnumerable<Usuario> advisors) => advisors
        .Where(x => !string.IsNullOrWhiteSpace(x.Email))
        .GroupBy(x => x.Email.Trim(), StringComparer.OrdinalIgnoreCase)
        .ToDictionary(group => group.Key,
            group => group.OrderByDescending(x => x.Activo)
                .ThenByDescending(x => x.FechaActualizacion ?? x.FechaCreacion)
                .ThenBy(x => x.Id)
                .First().NombreCompleto,
            StringComparer.OrdinalIgnoreCase);

    private static (string? Action, DateTime? At, string? Url) QuoteNextAction(
        EstadoSolicitudCredito? status, bool? documentsComplete, DateTime? followUpAt) => status switch
    {
        EstadoSolicitudCredito.Rechazada or EstadoSolicitudCredito.Desistida or EstadoSolicitudCredito.Desembolsada => (null, null, null),
        EstadoSolicitudCredito.DocumentosPendientes when documentsComplete != true => ("Confirmar documentación", null, "/solicitudes-credito"),
        EstadoSolicitudCredito.DocumentosPendientes => ("Enviar a estudio", null, "/solicitudes-credito"),
        EstadoSolicitudCredito.DocumentosRecibidos => ("Iniciar estudio", null, "/solicitudes-credito"),
        EstadoSolicitudCredito.EnEstudio => ("Revisar decisión", null, "/solicitudes-credito"),
        EstadoSolicitudCredito.Aprobada => ("Completar firmas y entrega", null, "/solicitudes-credito"),
        EstadoSolicitudCredito.Borrador or EstadoSolicitudCredito.Interesado => ("Completar solicitud", null, "/solicitudes-credito"),
        _ when followUpAt.HasValue => ("Realizar seguimiento", followUpAt, "/actividades"),
        _ => ("Programar seguimiento", null, "/actividades")
    };

    private static string QuoteStatus(EstadoSolicitudCredito status) => status switch
    {
        EstadoSolicitudCredito.DocumentosPendientes => "Documentos pendientes",
        EstadoSolicitudCredito.DocumentosRecibidos => "Documentos recibidos",
        EstadoSolicitudCredito.EnEstudio => "En estudio",
        EstadoSolicitudCredito.Aprobada => "Aprobada",
        EstadoSolicitudCredito.Rechazada => "Rechazada",
        EstadoSolicitudCredito.Desembolsada => "Entregada",
        EstadoSolicitudCredito.Interesado => "Interesado",
        EstadoSolicitudCredito.Desistida => "Desistida",
        _ => "Solicitud creada"
    };

    [HttpGet("rates")]
    public async Task<ActionResult<IReadOnlyCollection<SalesPointRateDto>>> GetRates([FromQuery] Guid? salesPointId, CancellationToken cancellationToken)
    {
        var salesPoint = await GetCurrentSalesPointAsync(salesPointId, false, cancellationToken);
        if (salesPoint is null) return Ok(Array.Empty<SalesPointRateDto>());

        var rates = await db.TasasPuntosVenta
            .Where(x => x.PuntoVentaId == salesPoint.Id && x.Activa)
            .OrderBy(x => x.Nombre)
            .Select(x => new SalesPointRateDto(x.Id, x.Nombre, x.TasaFactorMensual, x.PlazoMaximoMeses, x.Activa))
            .ToListAsync(cancellationToken);
        return Ok(rates);
    }

    [HttpGet("sales-points")]
    public async Task<ActionResult<IReadOnlyCollection<QuoteSalesPointDto>>> GetSalesPoints(CancellationToken cancellationToken)
    {
        var salesPoints = await GetAllowedSalesPointsQuery()
            .Include(x => x.Tasas)
            .OrderByDescending(x => x.Codigo == "PRINCIPAL")
            .ThenBy(x => x.Nombre)
            .ToListAsync(cancellationToken);

        return Ok(salesPoints.Select(point => new QuoteSalesPointDto(
            point.Id,
            point.Nombre,
            point.Ciudad,
            point.Tasas
                .Where(rate => rate.Activa)
                .OrderBy(rate => rate.Nombre)
                .Select(rate => new SalesPointRateDto(rate.Id, rate.Nombre, rate.TasaFactorMensual, rate.PlazoMaximoMeses, rate.Activa))
                .ToList())));
    }

    [HttpPost]
    public async Task<ActionResult<QuoteDto>> Create(CreateQuoteDto dto, CancellationToken cancellationToken)
    {
        dto = dto with {
            CustomerFirstName = NormalizeCustomerName(dto.CustomerFirstName), CustomerMiddleName = NormalizeCustomerName(dto.CustomerMiddleName),
            CustomerLastName = NormalizeCustomerName(dto.CustomerLastName), CustomerSecondLastName = NormalizeCustomerName(dto.CustomerSecondLastName),
            CustomerFirstNames = NormalizeCustomerName(dto.CustomerFirstNames), CustomerLastNames = NormalizeCustomerName(dto.CustomerLastNames)
        };
        var firstName = Clean(dto.CustomerFirstName) ?? Split(dto.CustomerFirstNames).ElementAtOrDefault(0) ?? string.Empty;
        var middleName = Clean(dto.CustomerMiddleName) ?? Join(Split(dto.CustomerFirstNames).Skip(1));
        var lastName = Clean(dto.CustomerLastName) ?? Split(dto.CustomerLastNames).ElementAtOrDefault(0) ?? string.Empty;
        var secondLastName = Clean(dto.CustomerSecondLastName) ?? Join(Split(dto.CustomerLastNames).Skip(1));
        var firstNames = Join(firstName, middleName);
        var lastNames = Join(lastName, secondLastName);
        if (string.IsNullOrWhiteSpace(firstName)) throw new ValidationException("El primer nombre del cliente es obligatorio.");
        if (string.IsNullOrWhiteSpace(lastName)) throw new ValidationException("El primer apellido del cliente es obligatorio.");
        if (string.IsNullOrWhiteSpace(NormalizePhoneDigits(dto.PhoneNumber))) throw new ValidationException("El telefono del cliente es obligatorio.");

        var financialSettings = dto.IsCash ? null : await GetFinancialSettingsAsync(cancellationToken);
        var salesPoint = await GetCurrentSalesPointAsync(dto.SalesPointId, true, cancellationToken);
        var salesPointRate = dto.IsCash ? null : await ResolveSalesPointRateAsync(salesPoint, dto.SalesPointRateId, cancellationToken);
        var requestedItems = NormalizeQuoteItems(dto).Select(item => dto.IsCash ? NormalizeCashItem(item) : item).ToList();
        if (requestedItems.Count == 0) throw new ValidationException("Debe seleccionar al menos un producto para cotizar.");
        if (requestedItems.Count > 4) throw new ValidationException("Puede comparar maximo 4 productos por cotizacion.");

        var erpCompany = await erpCatalog.CompanyAsync(cancellationToken);
        var erpProducts = await erpCatalog.ResolveAsync(erpCompany, requestedItems.Select(x => (x.ErpArticleId, x.ProductId)).ToArray(), cancellationToken);
        Dictionary<Guid, Producto> products;
        if (erpCompany is null)
        {
            var ids = requestedItems.Select(x => x.ProductId).Distinct().ToArray();
            products = await LoadLocalProductsAsync(ids, cancellationToken);
        }
        else
        {
            requestedItems = requestedItems.Select(item =>
            {
                var match = erpProducts[ErpQuoteCatalog.ParseId(item.ErpArticleId)];
                var warehouse = ErpQuoteCatalog.ResolveAvailableWarehouse(match.Article, item.InventoryWarehouseCode);
                return item with { ProductId = match.Product.Id, ProductPrice = ErpQuoteCatalog.ResolvePrice(match.Article, item.ProductPrice, item.UseManualPrice),
                    InventoryWarehouseCode = warehouse?.Code, InventoryWarehouseName = warehouse?.Name,
                    InventoryPresentation = null, InventorySerialNumber = null, InventoryEngineNumber = null, InventoryChassisNumber = null };
            }).ToList();
            products = erpProducts.Values.ToDictionary(x => x.Product.Id, x => x.Product);
        }
        var categories = products.Values.Select(x => x.Categoria.Trim()).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
        var quoteCategory = categories.Count == 1 ? categories[0] : null;
        var quoteAsBundle = !string.IsNullOrWhiteSpace(quoteCategory)
            && await db.CategoriasProducto.AnyAsync(x => x.Nombre == quoteCategory && x.Activa && x.CotizarComoPaquete, cancellationToken);
        if (!quoteAsBundle && dto.BundlePayment is not null)
            throw new ValidationException("Las condiciones globales solo aplican a productos de una misma categoria configurada como paquete.");
        var globalSource = requestedItems[0];
        if (quoteAsBundle && !dto.IsCash && dto.BundlePayment is { } payment)
            globalSource = globalSource with { DownPayment = payment.DownPayment, InitialPaymentPaidToday = payment.InitialPaymentPaidToday,
                InitialPaymentSchedule = payment.InitialPaymentSchedule, TermMonths = payment.TermMonths, MonthlyInterestRate = payment.MonthlyInterestRate, Terms = payment.Terms };
        if (!dto.IsCash && quoteAsBundle)
        {
            var terms = ResolveTerms(globalSource.Terms, globalSource.TermMonths, quoteCategory!);
            globalSource = globalSource with { Terms = terms, TermMonths = terms[0] };
        }
        if (quoteAsBundle && !dto.IsCash && (globalSource.DownPayment < 0 || globalSource.InitialPaymentPaidToday < 0 || globalSource.TermMonths <= 0 || globalSource.MonthlyInterestRate < 0))
            throw new ValidationException("Revise la inicial, cuota extra y plazo del paquete.");
        if (quoteAsBundle) requestedItems = requestedItems.Select(item => NormalizeBundleItem(item, globalSource)).ToList();
        var now = ColombiaTime.Now;
        var promotions = await GetActivePromotionsAsync(now, cancellationToken);
        var chargeConcepts = dto.IsCash ? new Dictionary<Guid, string>()
            : await QuoteChargeGroupsAsync(requestedItems.Select(item => item.Charges), cancellationToken);

        var calculatedItems = requestedItems.Select((item, index) =>
        {
            var selectedTerms = dto.IsCash ? [] : ResolveTerms(item.Terms, item.TermMonths, products[item.ProductId].Categoria);
            if (!dto.IsCash) item = item with { TermMonths = selectedTerms[0], Terms = selectedTerms };
            if (item.DownPayment < 0) throw new ValidationException("La cuota inicial no puede ser negativa.");
            if (item.InitialPaymentPaidToday < 0) throw new ValidationException("El pago de inicial de hoy no puede ser negativo.");
            if (item.Insurance < 0) throw new ValidationException("El seguro no puede ser negativo.");
            if (item.AdministrativeFees < 0) throw new ValidationException("Los gastos administrativos no pueden ser negativos.");
            if (!dto.IsCash && item.TermMonths <= 0) throw new ValidationException("El plazo debe ser mayor a cero.");
            if (item.MonthlyInterestRate < 0) throw new ValidationException("La tasa mensual no puede ser negativa.");
            var product = products[item.ProductId];
            if (!dto.IsCash) ValidateQuoteTerm(item.TermMonths, product.Categoria);
            var configuredProductPrice = ResolveProductPrice(product, salesPoint);
            var productPrice = item.ProductPrice > 0 ? item.ProductPrice : configuredProductPrice;
            var (insurance, administrativeFees) = QuoteCharges(product, dto.IsCash, item.Insurance, item.AdministrativeFees, item.Charges, chargeConcepts);
            var promotion = ResolvePromotion(product, salesPoint, promotions, productPrice);
            var simulation = dto.IsCash ? CashSimulation(promotion.DiscountedProductPrice) : CalculateSimulation(promotion.DiscountedProductPrice, item.DownPayment, insurance, administrativeFees, item.TermMonths, item.MonthlyInterestRate, financialSettings, salesPoint, salesPointRate);
            var initialPlan = NormalizeInitialPaymentPlan(item, now);
            var options = dto.IsCash || quoteAsBundle ? [] : CalculateOptions(selectedTerms, promotion.DiscountedProductPrice, item.DownPayment, insurance, administrativeFees, item.MonthlyInterestRate, financialSettings, salesPoint, salesPointRate);
            return new { Source = item, Product = product, ProductPrice = productPrice, Promotion = promotion, Simulation = simulation, InitialPlan = initialPlan, Options = options, Order = index + 1 };
        }).ToList();
        var primary = calculatedItems[0];
        var product = primary.Product;
        var quoteInitialPlan = quoteAsBundle ? NormalizeInitialPaymentPlan(globalSource, now) : primary.InitialPlan;
        if (quoteAsBundle && globalSource.DownPayment > calculatedItems.Sum(x => x.Promotion.DiscountedProductPrice + x.Simulation.Insurance + x.Simulation.AdministrativeFees))
            throw new ValidationException("La inicial completa no puede superar el valor total del paquete.");
        var quoteProductPrice = quoteAsBundle ? calculatedItems.Sum(x => x.ProductPrice) : primary.ProductPrice;
        var quotePromotionDiscount = quoteAsBundle ? calculatedItems.Sum(x => x.Promotion.DiscountAmount) : primary.Promotion.DiscountAmount;
        var quotePromotion = quoteAsBundle ? null : primary.Promotion.Promotion;
        var quotePromotionName = quoteAsBundle && quotePromotionDiscount > 0 ? "Promociones aplicadas" : primary.Promotion.Promotion?.Nombre;
        var simulation = dto.IsCash ? CashSimulation(quoteAsBundle ? calculatedItems.Sum(x => x.Promotion.DiscountedProductPrice) : primary.Promotion.DiscountedProductPrice) : quoteAsBundle
            ? CalculateSimulation(
                calculatedItems.Sum(x => x.Promotion.DiscountedProductPrice),
                globalSource.DownPayment,
                calculatedItems.Sum(x => x.Simulation.Insurance),
                calculatedItems.Sum(x => x.Simulation.AdministrativeFees),
                globalSource.TermMonths,
                globalSource.MonthlyInterestRate,
                financialSettings,
                salesPoint,
                salesPointRate)
            : primary.Simulation;
        var quoteOptions = dto.IsCash ? [] : quoteAsBundle
            ? CalculateOptions(globalSource.Terms!, calculatedItems.Sum(x => x.Promotion.DiscountedProductPrice), globalSource.DownPayment,
                simulation.Insurance, simulation.AdministrativeFees, globalSource.MonthlyInterestRate, financialSettings, salesPoint, salesPointRate)
            : primary.Options;
        var initialStage = await db.EtapasNegocio
            .Where(x => x.Activa)
            .OrderBy(x => x.Orden)
            .FirstOrDefaultAsync(cancellationToken)
            ?? throw new InvalidOperationException("No hay etapas activas en el pipeline para crear la oportunidad.");

        var fullName = $"{firstNames} {lastNames}".Trim();
        var phone = FormatPhone(dto.PhoneCountryCode, dto.PhoneNumber);
        var productName = quoteAsBundle ? $"{quoteCategory} ({calculatedItems.Count} articulos)" : ProductName(product);
        var normalizedIdentification = NormalizeIdentification(dto.IdentificationNumber);
        var customerReference = CustomerReference(fullName, normalizedIdentification, dto.PhoneNumber);
        var customer = string.IsNullOrWhiteSpace(normalizedIdentification)
            ? null
            : await db.Clientes
                .Where(x => x.NumeroIdentificacion != null)
                .FirstOrDefaultAsync(x => x.NumeroIdentificacion!
                    .Replace(".", "")
                    .Replace("-", "")
                    .Replace(" ", "") == normalizedIdentification, cancellationToken);

        if (customer is null)
        {
            customer = new Cliente
            {
                Nombre = firstNames,
                Nombres = firstNames,
                Apellidos = lastNames,
                PrimerNombre = firstName,
                SegundoNombre = middleName,
                PrimerApellido = lastName,
                SegundoApellido = secondLastName,
                TipoIdentificacion = dto.IdentificationType,
                NumeroIdentificacion = normalizedIdentification ?? dto.IdentificationNumber,
                Email = string.Empty,
                IndicativoTelefono = string.IsNullOrWhiteSpace(dto.PhoneCountryCode) ? "+57" : dto.PhoneCountryCode.Trim(),
                Telefono = phone,
                Estado = EstadoCliente.Activo,
                Etiquetas = "cotizacion"
            };
            db.Clientes.Add(customer);
        }
        else
        {
            if (!string.IsNullOrWhiteSpace(firstNames))
            {
                customer.Nombre = firstNames;
                customer.Nombres = firstNames;
                customer.PrimerNombre = firstName;
                customer.SegundoNombre = middleName;
            }
            if (!string.IsNullOrWhiteSpace(lastNames))
            {
                customer.Apellidos = lastNames;
                customer.PrimerApellido = lastName;
                customer.SegundoApellido = secondLastName;
            }
            customer.TipoIdentificacion = dto.IdentificationType;
            customer.NumeroIdentificacion = normalizedIdentification ?? dto.IdentificationNumber;
            customer.IndicativoTelefono = string.IsNullOrWhiteSpace(dto.PhoneCountryCode) ? customer.IndicativoTelefono : dto.PhoneCountryCode.Trim();
            customer.Telefono = string.IsNullOrWhiteSpace(phone) ? customer.Telefono : phone;
            customer.Estado = EstadoCliente.Activo;
            customer.Etiquetas = MergeTags(customer.Etiquetas, "cotizacion");
        }

        var number = $"COT-{now:yyyyMMddHHmmss}";
        var quote = new Cotizacion
        {
            Numero = number,
            TipoIdentificacion = dto.IdentificationType,
            NumeroIdentificacion = dto.IdentificationNumber,
            NombresCliente = firstNames,
            ApellidosCliente = lastNames,
            PrimerNombreCliente = firstName,
            SegundoNombreCliente = middleName,
            PrimerApellidoCliente = lastName,
            SegundoApellidoCliente = secondLastName,
            ClienteId = customer.Id,
            ProductoId = product.Id,
            PuntoVentaId = salesPoint?.Id,
            TasaPuntoVentaId = salesPointRate?.Id,
            TasaPuntoVenta = salesPointRate,
            PerfilRequisitoId = null,
            NombreSede = salesPoint?.Nombre,
            MarcaSede = salesPoint?.MarcaPrincipal,
            ModalidadEntregaSede = salesPoint?.ModalidadEntrega,
            TasaFactorMensualSede = salesPointRate?.TasaFactorMensual ?? salesPoint?.TasaFactorMensual,
            NombreTasaSede = salesPointRate?.Nombre ?? "Tasa general",
            PlazoMaximoMesesSede = salesPointRate?.PlazoMaximoMeses ?? salesPoint?.PlazoMaximoMeses,
            VigenciaCotizacionDiasSede = salesPoint?.VigenciaCotizacionDias,
            CondicionesSede = salesPoint?.CondicionesComerciales,
            PromocionId = quotePromotion?.Id,
            Promocion = quotePromotion,
            NombrePromocion = quotePromotionName,
            DescuentoPromocion = quotePromotionDiscount,
            PrecioProducto = quoteProductPrice,
            CuotaInicial = simulation.DownPayment,
            EsPaquete = quoteAsBundle,
            AlternativasPlazoJson = quoteOptions.Count == 0 ? null : JsonSerializer.Serialize(quoteOptions),
            CuotaInicialPagadaHoy = quoteInitialPlan.PaidToday,
            PlanCuotaInicialJson = SerializeInitialPaymentPlan(quoteInitialPlan.Schedule),
            FechaInicioCreditoEstimada = dto.IsCash ? null : quoteInitialPlan.CreditStartDate,
            Seguro = simulation.Insurance,
            GastosAdministrativos = simulation.AdministrativeFees,
            PlazoMeses = simulation.TermMonths,
            TasaInteresMensual = simulation.MonthlyInterestRate,
            ValorFinanciado = simulation.FinancedAmount,
            CuotaMensualEstimada = simulation.MonthlyPayment,
            TotalPagarEstimado = simulation.TotalPayment,
            TipoCredito = simulation.CreditType,
            UsoConfiguracionFinancieraEmpresa = simulation.UsedCompanyFinancialSettings,
            FechaCotizacion = now,
            ValidaHasta = now.AddDays(salesPoint?.VigenciaCotizacionDias ?? 7),
            Observaciones = dto.Notes
        };
        foreach (var item in calculatedItems)
        {
            quote.Items.Add(new CotizacionItem
            {
                ProductoId = item.Product.Id,
                Orden = item.Order,
                PrecioProducto = item.ProductPrice,
                PromocionId = item.Promotion.Promotion?.Id,
                Promocion = item.Promotion.Promotion,
                NombrePromocion = item.Promotion.Promotion?.Nombre,
                DescuentoPromocion = item.Promotion.DiscountAmount,
                CuotaInicial = item.Simulation.DownPayment,
                AlternativasPlazoJson = item.Options.Count == 0 ? null : JsonSerializer.Serialize(item.Options),
                CuotaInicialPagadaHoy = item.InitialPlan.PaidToday,
                PlanCuotaInicialJson = SerializeInitialPaymentPlan(item.InitialPlan.Schedule),
                FechaInicioCreditoEstimada = dto.IsCash ? null : item.InitialPlan.CreditStartDate,
                Seguro = item.Simulation.Insurance,
                GastosAdministrativos = item.Simulation.AdministrativeFees,
                CargosDetallados = dto.IsCash || item.Source.Charges is not null,
                Conceptos = dto.IsCash ? [] : (item.Source.Charges ?? []).Select(charge => new CotizacionItemConcepto
                {
                    ConceptoCotizacionId = charge.ConceptId,
                    Valor = charge.Amount
                }).ToArray(),
                PlazoMeses = item.Simulation.TermMonths,
                TasaInteresMensual = item.Simulation.MonthlyInterestRate,
                ValorFinanciado = item.Simulation.FinancedAmount,
                CuotaMensualEstimada = item.Simulation.MonthlyPayment,
                TotalPagarEstimado = item.Simulation.TotalPayment,
                TipoCredito = item.Simulation.CreditType,
                UsoConfiguracionFinancieraEmpresa = item.Simulation.UsedCompanyFinancialSettings,
                CodigoBodegaInventario = Clean(item.Source.InventoryWarehouseCode),
                NombreBodegaInventario = Clean(item.Source.InventoryWarehouseName),
                PresentacionInventario = Clean(item.Source.InventoryPresentation),
                NumeroSerieInventario = Clean(item.Source.InventorySerialNumber),
                NumeroMotorInventario = Clean(item.Source.InventoryEngineNumber),
                NumeroChasisInventario = Clean(item.Source.InventoryChassisNumber)
            });
        }
        var deal = new Negocio
        {
            Titulo = calculatedItems.Count > 1 ? $"{customerReference} - Comparativo {calculatedItems.Count} productos" : $"{customerReference} - {productName}",
            ClienteId = customer.Id,
            EtapaNegocioId = initialStage.Id,
            Valor = quoteProductPrice,
            ProbabilidadCierre = initialStage.ProbabilidadPredeterminada,
            FechaEstimadaCierre = now.AddDays(15),
            Estado = EstadoNegocio.Abierto
        };
        var followUp = new Actividad
        {
            Titulo = AutomaticFollowUpTitle,
            Descripcion = $"Cotizacion {number}: contactar a {customerReference} para resolver dudas y avanzar la venta de {productName}.",
            Tipo = TipoActividad.Llamada,
            Estado = EstadoActividad.Pendiente,
            FechaProgramada = now.AddDays(1),
            RecordatorioEn = now.AddHours(20),
            ClienteId = customer.Id,
            NegocioId = deal.Id,
            UsuarioAsignadoId = Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var advisorId) ? advisorId : null
        };

        quote.Negocio = deal;
        quote.NegocioId = deal.Id;
        if (erpCompany is not null)
        {
            foreach (var match in erpProducts.Values)
                db.Productos.Attach(match.Product);
        }
        quote.Producto = product;
        foreach (var item in quote.Items) item.Producto = products[item.ProductoId];
        db.Cotizaciones.Add(quote);
        db.Negocios.Add(deal);
        db.Actividades.Add(followUp);
        var whatsAppStatus = dto.SendByWhatsApp
            ? whatsApp.Queue(tenantContext.EmpresaId, ToDto(quote), dto.PhoneCountryCode, dto.PhoneNumber, dto.IsCash)
            : null;
        try { await db.SaveChangesAsync(cancellationToken); }
        catch (DbUpdateException error) when (error.InnerException is SqlException { Number: 547 } sql
            && sql.Message.Contains("FK_CotizacionItemConceptos_ConceptosCotizacion_ConceptoCotizacionId", StringComparison.Ordinal))
        {
            return Conflict(new { detail = "Un concepto de cotización se eliminó mientras preparabas esta cotización. Actualiza la página antes de volver a cotizar." });
        }

        return Ok(ToDto(quote) with { WhatsAppStatus = whatsAppStatus });
    }

    [HttpPost("simulate")]
    public async Task<ActionResult<QuoteSimulationResultDto>> Simulate(QuoteSimulationDto dto, CancellationToken cancellationToken)
    {
        if (dto.IsCash) dto = dto with { DownPayment = 0, Insurance = 0, AdministrativeFees = 0, TermMonths = 0, MonthlyInterestRate = 0, SalesPointRateId = null };
        if (dto.Items is null && dto.ProductId == Guid.Empty && string.IsNullOrWhiteSpace(dto.ErpArticleId))
            throw new ValidationException("Debe seleccionar un producto.");
        if (dto.DownPayment < 0) throw new ValidationException("La cuota inicial no puede ser negativa.");
        if (dto.Insurance < 0) throw new ValidationException("El seguro no puede ser negativo.");
        if (dto.AdministrativeFees < 0) throw new ValidationException("Los gastos administrativos no pueden ser negativos.");
        if (!dto.IsCash && dto.Terms is null && dto.TermMonths <= 0) throw new ValidationException("El plazo debe ser mayor a cero.");

        var sources = dto.Items?.ToList() ?? [new QuoteSimulationItemDto(dto.ProductId, dto.ProductPrice, dto.Insurance, dto.AdministrativeFees, dto.ErpArticleId, dto.UseManualPrice, dto.Charges)];
        if (sources.Count == 0 || sources.Count > 4) throw new ValidationException("Seleccione entre uno y cuatro articulos.");
        var erpCompany = await erpCatalog.CompanyAsync(cancellationToken);
        var erpProducts = await erpCatalog.ResolveAsync(erpCompany, sources.Select(x => (x.ErpArticleId, x.ProductId)).ToArray(), cancellationToken);
        Dictionary<Guid, Producto> products;
        if (erpCompany is null)
        {
            var ids = sources.Select(x => x.ProductId).Distinct().ToArray();
            products = await LoadLocalProductsAsync(ids, cancellationToken);
        }
        else
        {
            sources = sources.Select(item =>
            {
                var match = erpProducts[ErpQuoteCatalog.ParseId(item.ErpArticleId)];
                return item with { ProductId = match.Product.Id, ProductPrice = ErpQuoteCatalog.ResolvePrice(match.Article, item.ProductPrice, item.UseManualPrice) };
            }).ToList();
            products = erpProducts.Values.ToDictionary(x => x.Product.Id, x => x.Product);
        }
        var selectedTerms = dto.IsCash ? [] : ResolveTerms(dto.Terms, dto.TermMonths,
            products.Values.Any(x => IsApplianceCategory(x.Categoria)) ? "Electrodomesticos" : string.Empty);
        if (!dto.IsCash) dto = dto with { TermMonths = selectedTerms[0] };
        if (dto.Items is not null)
        {
            var categories = products.Values.Select(x => x.Categoria.Trim()).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
            if (categories.Count != 1 || !await db.CategoriasProducto.AnyAsync(x => x.Nombre == categories[0] && x.Activa && x.CotizarComoPaquete, cancellationToken))
                throw new ValidationException("Los articulos deben pertenecer a una misma categoria configurada como paquete.");
        }
        var financialSettings = dto.IsCash ? null : await GetFinancialSettingsAsync(cancellationToken);
        var salesPoint = await GetCurrentSalesPointAsync(dto.SalesPointId, true, cancellationToken);
        var salesPointRate = dto.IsCash ? null : await ResolveSalesPointRateAsync(salesPoint, dto.SalesPointRateId, cancellationToken);
        var promotions = await GetActivePromotionsAsync(ColombiaTime.Now, cancellationToken);
        var chargeConcepts = dto.IsCash ? new Dictionary<Guid, string>()
            : await QuoteChargeGroupsAsync(sources.Select(item => item.Charges), cancellationToken);
        var values = sources.Select(item => {
            var product = products[item.ProductId];
            var price = item.ProductPrice > 0 ? item.ProductPrice : ResolveProductPrice(product, salesPoint);
            if (!dto.IsCash && (item.Insurance < 0 || item.AdministrativeFees < 0)) throw new ValidationException("Los cargos no pueden ser negativos.");
            var (insurance, fees) = QuoteCharges(product, dto.IsCash, item.Insurance, item.AdministrativeFees, item.Charges, chargeConcepts);
            return new { Promotion = ResolvePromotion(product, salesPoint, promotions, price), Insurance = insurance, Fees = fees };
        }).ToList();
        var discountedPrice = values.Sum(x => x.Promotion.DiscountedProductPrice);
        var discount = values.Sum(x => x.Promotion.DiscountAmount);
        var promotion = values.Count == 1 ? values[0].Promotion.Promotion : null;
        var insurance = values.Sum(x => x.Insurance);
        var administrativeFees = values.Sum(x => x.Fees);
        if (dto.Items is not null && dto.DownPayment > discountedPrice + insurance + administrativeFees)
            throw new ValidationException("La inicial completa no puede superar el valor total del paquete.");
        var simulation = dto.IsCash ? CashSimulation(discountedPrice) : CalculateSimulation(discountedPrice, dto.DownPayment, insurance, administrativeFees, dto.TermMonths, dto.MonthlyInterestRate, financialSettings, salesPoint, salesPointRate);

        return Ok(new QuoteSimulationResultDto(
            simulation.DownPayment,
            simulation.Insurance,
            simulation.AdministrativeFees,
            simulation.TermMonths,
            simulation.MonthlyInterestRate,
            salesPointRate?.Id,
            salesPointRate?.Nombre,
            promotion?.Id,
            promotion?.Nombre ?? (discount > 0 ? "Promociones aplicadas" : null),
            discount,
            discountedPrice,
            simulation.FinancedAmount,
            simulation.MonthlyPayment,
            simulation.TotalPayment,
            simulation.CreditType,
            simulation.UsedCompanyFinancialSettings,
            dto.IsCash ? [] : CalculateOptions(selectedTerms, discountedPrice, dto.DownPayment, insurance, administrativeFees, dto.MonthlyInterestRate, financialSettings, salesPoint, salesPointRate)));
    }

    [HttpGet("{id:guid}/pdf")]
    public async Task<IActionResult> Pdf(Guid id, CancellationToken cancellationToken)
    {
        var quote = await db.Cotizaciones
            .Include(x => x.Cliente)
            .Include(x => x.Producto)
            .ThenInclude(x => x!.Fotos)
            .Include(x => x.PuntoVenta)
            .Include(x => x.PerfilRequisito)
            .Include(x => x.Promocion)
            .Include(x => x.Items)
            .ThenInclude(x => x.Producto)
            .ThenInclude(x => x!.Fotos)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw new KeyNotFoundException("Cotizacion no encontrada.");
        if (!User.IsInRole("Administrador") && !User.IsInRole("Supervisor")
            && !string.Equals(User.FindFirstValue("global_admin"), "true", StringComparison.OrdinalIgnoreCase)
            && !string.Equals(quote.UsuarioCreacion, tenantContext.UsuarioActual, StringComparison.OrdinalIgnoreCase))
            return Forbid();
        var company = await db.Empresas.IgnoreQueryFilters().FirstOrDefaultAsync(x => x.Id == tenantContext.EmpresaId, cancellationToken);
        var dto = ToDto(quote);
        var categories = await db.CategoriasProducto.AsNoTracking().ToListAsync(cancellationToken);
        var (primaryLogo, secondaryLogo) = CompanyDocumentLogos.ForQuote(company,
            quote.Items.Count > 0 ? quote.Items.Select(x => x.Producto?.Categoria) : [quote.Producto?.Categoria],
            categories, quote.EsPaquete);
        var bytes = SimplePdfGenerator.Quote(
            dto,
            company?.Nombre ?? "Empresa",
            productImage: quote.Items.Count <= 1 && ResolveQuotePhoto(quote) is { } photo
                ? new QuotePdfImage(photo.Datos, photo.ContentType, photo.NombreArchivo)
                : null,
            companyLogo: ToPdfImage(primaryLogo, "logo-empresa.png"),
            secondaryCompanyLogo: ToPdfImage(secondaryLogo, "logo-electrodomesticos.png"),
            customerPhone: quote.Cliente?.Telefono,
            customerAddress: quote.Cliente?.Direccion,
            advisor: quote.UsuarioCreacion);
        Response.Headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0";
        Response.Headers["Pragma"] = "no-cache";
        Response.Headers["Expires"] = "0";
        return File(bytes, "application/pdf", $"{quote.Numero}.pdf");
    }

    [HttpPost("{id:guid}/follow-up")]
    public async Task<IActionResult> RecordFollowUp(Guid id, QuoteFollowUpDto dto, CancellationToken cancellationToken)
    {
        var allowedOutcomes = new[] { "Contactado", "Sin respuesta", "Interesado", "No interesado" };
        if (!allowedOutcomes.Contains(dto.Outcome)) throw new ValidationException("Seleccione un resultado válido del seguimiento.");
        if (dto.Notes?.Length > 1000) throw new ValidationException("La nota no puede superar 1000 caracteres.");
        var now = ColombiaTime.Now;
        if (dto.NextContactAt.HasValue && dto.NextContactAt.Value <= now)
            throw new ValidationException("El próximo contacto debe tener una fecha futura.");
        if (dto.Outcome == "No interesado" && dto.NextContactAt.HasValue)
            throw new ValidationException("Una cotización sin interés no debe programar otro contacto.");

        var quote = await db.Cotizaciones.FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw new KeyNotFoundException("Cotización no encontrada.");
        var canSeeAll = User.IsInRole("Administrador") || User.IsInRole("Supervisor")
            || string.Equals(User.FindFirstValue("global_admin"), "true", StringComparison.OrdinalIgnoreCase);
        if (!canSeeAll && !string.Equals(quote.UsuarioCreacion, tenantContext.UsuarioActual, StringComparison.OrdinalIgnoreCase))
            return Forbid();
        if (!quote.NegocioId.HasValue) throw new ValidationException("La cotización no tiene un negocio asociado.");
        if (await db.SolicitudesCredito.AnyAsync(x => x.CotizacionId == id
            && (x.Estado == EstadoSolicitudCredito.Rechazada || x.Estado == EstadoSolicitudCredito.Desistida || x.Estado == EstadoSolicitudCredito.Desembolsada), cancellationToken))
            throw new ValidationException("Esta cotización ya terminó su proceso.");
        var advisorId = await db.Usuarios.Where(x => x.Email == quote.UsuarioCreacion)
            .Select(x => (Guid?)x.Id).FirstOrDefaultAsync(cancellationToken);

        var active = await db.Actividades
            .Where(x => x.NegocioId == quote.NegocioId
                && (x.Titulo == AutomaticFollowUpTitle || x.Titulo == "Próximo contacto de cotización")
                && (x.Estado == EstadoActividad.Pendiente || x.Estado == EstadoActividad.EnProceso))
            .OrderBy(x => x.FechaProgramada)
            .FirstOrDefaultAsync(cancellationToken);
        var description = $"Resultado: {dto.Outcome}." + (string.IsNullOrWhiteSpace(dto.Notes) ? string.Empty : $" {dto.Notes.Trim()}");
        if (active is not null)
        {
            active.Estado = EstadoActividad.Completada;
            active.Descripcion = description;
        }
        else
        {
            db.Actividades.Add(new Actividad
            {
                Titulo = "Seguimiento de cotización",
                Descripcion = description,
                Tipo = TipoActividad.Llamada,
                Estado = EstadoActividad.Completada,
                FechaProgramada = now,
                ClienteId = quote.ClienteId,
                NegocioId = quote.NegocioId,
                UsuarioAsignadoId = advisorId
            });
        }
        if (dto.Outcome == "No interesado")
        {
            var deal = await db.Negocios.FirstOrDefaultAsync(x => x.Id == quote.NegocioId, cancellationToken);
            if (deal is not null) deal.Estado = EstadoNegocio.Perdido;
            var otherFollowUps = await db.Actividades
                .Where(x => x.NegocioId == quote.NegocioId && x.Id != (active == null ? Guid.Empty : active.Id)
                    && x.Titulo == "Próximo contacto de cotización"
                    && (x.Estado == EstadoActividad.Pendiente || x.Estado == EstadoActividad.EnProceso))
                .ToListAsync(cancellationToken);
            foreach (var followUp in otherFollowUps) followUp.Estado = EstadoActividad.Cancelada;
        }
        if (dto.NextContactAt.HasValue)
        {
            db.Actividades.Add(new Actividad
            {
                Titulo = "Próximo contacto de cotización",
                Descripcion = $"Seguimiento de {quote.Numero}.",
                Tipo = TipoActividad.Llamada,
                Estado = EstadoActividad.Pendiente,
                FechaProgramada = dto.NextContactAt.Value,
                RecordatorioEn = dto.NextContactAt.Value.AddHours(-2),
                ClienteId = quote.ClienteId,
                NegocioId = quote.NegocioId,
                UsuarioAsignadoId = advisorId
            });
        }
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    private static ProductoFoto? ResolveQuotePhoto(Cotizacion quote)
    {
        static IEnumerable<ProductoFoto> OrderedPhotos(Producto? product) =>
            (product?.Fotos ?? [])
                .OrderByDescending(x => x.EsPrincipalCotizacion)
                .ThenBy(x => x.Orden);

        var itemPhoto = quote.Items
            .OrderBy(x => x.Orden)
            .SelectMany(item => OrderedPhotos(item.Producto))
            .FirstOrDefault(IsPdfSupportedPhoto);

        return itemPhoto ?? OrderedPhotos(quote.Producto).FirstOrDefault(IsPdfSupportedPhoto);
    }

    private static bool IsPdfSupportedPhoto(ProductoFoto photo) =>
        IsJpeg(photo.Datos) || IsPng(photo.Datos);

    private static bool IsJpeg(byte[] data) =>
        data.Length > 4 &&
        data[0] == 0xFF &&
        data[1] == 0xD8;

    private static bool IsPng(byte[] data) =>
        data.Length > 8 &&
        data[0] == 137 &&
        data[1] == 80 &&
        data[2] == 78 &&
        data[3] == 71 &&
        data[4] == 13 &&
        data[5] == 10 &&
        data[6] == 26 &&
        data[7] == 10;

    private static QuotePdfImage? ToPdfImage(string? dataUrl, string fileName)
    {
        if (string.IsNullOrWhiteSpace(dataUrl)) return null;
        var comma = dataUrl.IndexOf(',');
        if (comma <= 0) return null;
        var header = dataUrl[..comma];
        var contentTypeEnd = header.IndexOf(';');
        if (!header.StartsWith("data:", StringComparison.OrdinalIgnoreCase) || contentTypeEnd <= 5) return null;
        var contentType = header[5..contentTypeEnd];
        try
        {
            return new QuotePdfImage(Convert.FromBase64String(dataUrl[(comma + 1)..]), contentType, fileName);
        }
        catch (FormatException)
        {
            return null;
        }
    }

    private static QuoteDto ToDto(Cotizacion x)
    {
        var productName = x.Producto is null
            ? "Producto"
            : ProductName(x.Producto);
        var termMonths = x.TipoCredito == "Contado" ? 0 : x.PlazoMeses <= 0 ? 24 : x.PlazoMeses;
        var financedAmount = x.TipoCredito == "Contado" ? 0 : x.ValorFinanciado <= 0 && x.CuotaMensualEstimada <= 0
            ? Math.Max(DiscountedPrice(x.PrecioProducto, x.DescuentoPromocion) + x.Seguro + x.GastosAdministrativos - x.CuotaInicial, 0)
            : x.ValorFinanciado;
        var totalPayment = x.TotalPagarEstimado <= 0 ? x.CuotaInicial + financedAmount : x.TotalPagarEstimado;
        return new QuoteDto(
            x.Id,
            x.Numero,
            x.TipoIdentificacion,
            x.NumeroIdentificacion,
            x.NombresCliente,
            x.ApellidosCliente,
            x.PrimerNombreCliente,
            x.SegundoNombreCliente,
            x.PrimerApellidoCliente,
            x.SegundoApellidoCliente,
            x.ClienteId,
            x.ProductoId,
            productName,
            x.Producto?.FichaTecnica,
            x.PuntoVentaId,
            x.NombreSede,
            x.MarcaSede,
            x.ModalidadEntregaSede,
            x.CondicionesSede,
            x.TasaPuntoVentaId,
            x.NombreTasaSede,
            x.PerfilRequisitoId,
            x.PerfilRequisito?.Nombre,
            x.PromocionId,
            x.NombrePromocion,
            x.DescuentoPromocion,
            DiscountedPrice(x.PrecioProducto, x.DescuentoPromocion),
            x.PrecioProducto,
            x.CuotaInicial,
            x.CuotaInicialPagadaHoy > 0 || x.PlanCuotaInicialJson is not null ? x.CuotaInicialPagadaHoy : x.CuotaInicial,
            InitialPaymentBalance(x.CuotaInicial, x.CuotaInicialPagadaHoy > 0 || x.PlanCuotaInicialJson is not null ? x.CuotaInicialPagadaHoy : x.CuotaInicial, DeserializeInitialPaymentPlan(x.PlanCuotaInicialJson)),
            x.FechaInicioCreditoEstimada,
            DeserializeInitialPaymentPlan(x.PlanCuotaInicialJson),
            x.Seguro,
            x.GastosAdministrativos,
            termMonths,
            x.TasaInteresMensual,
            financedAmount,
            x.CuotaMensualEstimada,
            totalPayment,
            x.TipoCredito,
            x.UsoConfiguracionFinancieraEmpresa,
            x.FechaCotizacion,
            x.ValidaHasta,
            x.Observaciones,
            QuoteItems(x).ToList(), x.EsPaquete,
            QuoteFinancingOptions.Read(x.AlternativasPlazoJson, x.TipoCredito, termMonths, x.CuotaMensualEstimada, totalPayment),
            CreatorEmail: x.UsuarioCreacion);
    }

    private static IReadOnlyCollection<CreateQuoteItemDto> NormalizeQuoteItems(CreateQuoteDto dto)
    {
        if (dto.Items is { Count: > 0 })
        {
            return dto.Items.Where(x => x.ProductId != Guid.Empty || !string.IsNullOrEmpty(x.ErpArticleId)).ToList();
        }

        return dto.ProductId == Guid.Empty && string.IsNullOrEmpty(dto.ErpArticleId)
            ? []
            : [new CreateQuoteItemDto(dto.ProductId, dto.ProductPrice, dto.DownPayment, dto.DownPayment, [], dto.Insurance, dto.AdministrativeFees,
                dto.TermMonths, dto.MonthlyInterestRate, ErpArticleId: dto.ErpArticleId, UseManualPrice: dto.UseManualPrice)];
    }

    private async Task<Dictionary<Guid, Producto>> LoadLocalProductsAsync(Guid[] ids, CancellationToken ct)
    {
        var products = await db.Productos.Include(x => x.PreciosPorSede).Where(x => ids.Contains(x.Id) && x.Activo).ToDictionaryAsync(x => x.Id, ct);
        if (products.Count != ids.Length) throw new KeyNotFoundException("Uno de los productos no existe o está inactivo.");
        return products;
    }

    private static CreateQuoteItemDto NormalizeCashItem(CreateQuoteItemDto item) =>
        item with { DownPayment = 0, InitialPaymentPaidToday = 0, InitialPaymentSchedule = [],
            Insurance = 0, AdministrativeFees = 0, TermMonths = 0, MonthlyInterestRate = 0, Terms = null, Charges = null };

    private async Task<Dictionary<Guid, string>> QuoteChargeGroupsAsync(
        IEnumerable<IReadOnlyCollection<QuoteItemChargeDto>?> details, CancellationToken cancellationToken)
    {
        var ids = new HashSet<Guid>();
        foreach (var charges in details)
        {
            if (charges is null) continue;
            if (charges.Count > 100 || charges.Select(x => x.ConceptId).Distinct().Count() != charges.Count
                || charges.Any(x => x.ConceptId == Guid.Empty || x.Amount <= 0m || x.Amount > 999_999_999_999.99m || decimal.Round(x.Amount, 2) != x.Amount))
                throw new ValidationException("Revisa los conceptos y valores de los cargos: no se aceptan conceptos repetidos ni valores inválidos.");
            foreach (var charge in charges) ids.Add(charge.ConceptId);
        }
        if (ids.Count == 0) return [];
        var groups = await db.ConceptosCotizacion
            .Where(x => x.Activo && ids.Contains(x.Id))
            .ToDictionaryAsync(x => x.Id, x => x.GrupoCalculo, cancellationToken);
        if (groups.Count != ids.Count)
            throw new ValidationException("Un concepto de cotización ya no está disponible. Actualiza la página y vuelve a intentarlo.");
        return groups;
    }

    private static (decimal Insurance, decimal Fees) QuoteCharges(Producto product, bool isCash,
        decimal insurance, decimal fees, IReadOnlyCollection<QuoteItemChargeDto>? details, IReadOnlyDictionary<Guid, string> groups)
    {
        if (isCash) return (0m, 0m);
        // Clients that predate the breakdown can still quote, but the historical detail is marked unknown.
        if (details is null) return (insurance > 0 ? insurance : product.Soat, fees > 0 ? fees : product.Matricula + product.Impuestos);
        decimal recordedInsurance = 0, recordedFees = 0;
        foreach (var charge in details)
        {
            if (groups[charge.ConceptId] == "Seguro") recordedInsurance += charge.Amount;
            else recordedFees += charge.Amount;
        }
        return (recordedInsurance, recordedFees);
    }

    private static CreateQuoteItemDto NormalizeBundleItem(CreateQuoteItemDto item, CreateQuoteItemDto payment) =>
        item with { DownPayment = 0, InitialPaymentPaidToday = 0, InitialPaymentSchedule = [],
            TermMonths = payment.TermMonths, MonthlyInterestRate = payment.MonthlyInterestRate, Terms = payment.Terms };

    private static CreditSimulation CashSimulation(decimal price) =>
        new(0, 0, 0, 0, 0, 0, 0, price, "Contado", false);

    private static InitialPaymentPlan NormalizeInitialPaymentPlan(CreateQuoteItemDto item, DateTime now)
    {
        var downPayment = Math.Max(item.DownPayment, 0);
        var paidToday = Math.Max(item.InitialPaymentPaidToday, 0);
        if (paidToday > downPayment)
        {
            throw new ValidationException("El pago de inicial de hoy no puede superar la cuota inicial total.");
        }

        var today = now.Date;
        var schedule = (item.InitialPaymentSchedule ?? [])
            .Where(x => x.Amount > 0)
            .OrderBy(x => x.DueDate.Date)
            .Select(x =>
            {
                if (x.DueDate.Date < today)
                {
                    throw new ValidationException("Los pagos pendientes de la inicial no pueden tener fecha vencida.");
                }

                return new QuoteInitialPaymentDto(x.DueDate.Date, x.Amount);
            })
            .ToList();
        var scheduledAmount = schedule.Sum(x => x.Amount);
        var balance = downPayment - paidToday - scheduledAmount;
        if (balance < -0.01m)
        {
            throw new ValidationException("El pago de hoy y los pagos programados no pueden superar la cuota inicial total.");
        }

        if (balance > 0.01m)
        {
            throw new ValidationException("El plan de cuota inicial debe cubrir el saldo pendiente antes de guardar la cotizacion.");
        }

        var creditStartDate = schedule.Count > 0 ? schedule.Max(x => x.DueDate.Date) : today;
        return new InitialPaymentPlan(paidToday, schedule, creditStartDate);
    }

    private static string? SerializeInitialPaymentPlan(IReadOnlyCollection<QuoteInitialPaymentDto> schedule) =>
        schedule.Count == 0 ? null : JsonSerializer.Serialize(schedule);

    private static IReadOnlyCollection<QuoteInitialPaymentDto> DeserializeInitialPaymentPlan(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return [];
        try
        {
            return JsonSerializer.Deserialize<List<QuoteInitialPaymentDto>>(value) ?? [];
        }
        catch (JsonException)
        {
            return [];
        }
    }

    private static decimal InitialPaymentBalance(decimal downPayment, decimal paidToday, IReadOnlyCollection<QuoteInitialPaymentDto> schedule) =>
        Math.Max(downPayment - paidToday - schedule.Sum(x => x.Amount), 0);

    private static IEnumerable<QuoteItemDto> QuoteItems(Cotizacion quote)
    {
        if (quote.Items.Count > 0)
        {
            return quote.Items.OrderBy(x => x.Orden).Select(x => ToItemDto(x));
        }

        return
        [
            new QuoteItemDto(
                quote.Id,
                quote.ProductoId,
                quote.Producto is null ? "Producto" : ProductName(quote.Producto),
                quote.PrecioProducto,
                quote.PromocionId,
                quote.NombrePromocion,
                quote.DescuentoPromocion,
                DiscountedPrice(quote.PrecioProducto, quote.DescuentoPromocion),
                quote.CuotaInicial,
                quote.CuotaInicialPagadaHoy > 0 || quote.PlanCuotaInicialJson is not null ? quote.CuotaInicialPagadaHoy : quote.CuotaInicial,
                InitialPaymentBalance(quote.CuotaInicial, quote.CuotaInicialPagadaHoy > 0 || quote.PlanCuotaInicialJson is not null ? quote.CuotaInicialPagadaHoy : quote.CuotaInicial, DeserializeInitialPaymentPlan(quote.PlanCuotaInicialJson)),
                quote.FechaInicioCreditoEstimada,
                DeserializeInitialPaymentPlan(quote.PlanCuotaInicialJson),
                quote.Seguro,
                quote.GastosAdministrativos,
                quote.TipoCredito == "Contado" ? 0 : quote.PlazoMeses <= 0 ? 24 : quote.PlazoMeses,
                quote.TasaInteresMensual,
                quote.ValorFinanciado,
                quote.CuotaMensualEstimada,
                quote.TotalPagarEstimado,
                quote.TipoCredito,
                quote.UsoConfiguracionFinancieraEmpresa,
                1,
                ProductCategory: quote.Producto?.Categoria,
                ProductBrand: quote.Producto?.Marca,
                ProductModel: quote.Producto?.Modelo,
                ProductLine: quote.Producto?.Linea,
                ProductVersion: quote.Producto?.Version,
                ProductColor: quote.Producto?.Color,
                ProductEngineCc: quote.Producto?.Cilindraje,
                ProductYear: quote.Producto?.Anio,
                ProductRegistrationFee: quote.Producto?.Matricula)
        ];
    }

    private static QuoteItemDto ToItemDto(CotizacionItem item)
    {
        var productName = item.Producto is null ? "Producto" : ProductName(item.Producto);
        var termMonths = item.TipoCredito == "Contado" ? 0 : item.PlazoMeses <= 0 ? 24 : item.PlazoMeses;
        var financedAmount = item.TipoCredito == "Contado" ? 0 : item.ValorFinanciado <= 0 && item.CuotaMensualEstimada <= 0
            ? Math.Max(DiscountedPrice(item.PrecioProducto, item.DescuentoPromocion) + item.Seguro + item.GastosAdministrativos - item.CuotaInicial, 0)
            : item.ValorFinanciado;
        var totalPayment = item.TotalPagarEstimado <= 0 ? item.CuotaInicial + financedAmount : item.TotalPagarEstimado;
        return new QuoteItemDto(
            item.Id,
            item.ProductoId,
            productName,
            item.PrecioProducto,
            item.PromocionId,
            item.NombrePromocion,
            item.DescuentoPromocion,
            DiscountedPrice(item.PrecioProducto, item.DescuentoPromocion),
            item.CuotaInicial,
            item.CuotaInicialPagadaHoy > 0 || item.PlanCuotaInicialJson is not null ? item.CuotaInicialPagadaHoy : item.CuotaInicial,
            InitialPaymentBalance(item.CuotaInicial, item.CuotaInicialPagadaHoy > 0 || item.PlanCuotaInicialJson is not null ? item.CuotaInicialPagadaHoy : item.CuotaInicial, DeserializeInitialPaymentPlan(item.PlanCuotaInicialJson)),
            item.FechaInicioCreditoEstimada,
            DeserializeInitialPaymentPlan(item.PlanCuotaInicialJson),
            item.Seguro,
            item.GastosAdministrativos,
            termMonths,
            item.TasaInteresMensual,
            financedAmount,
            item.CuotaMensualEstimada,
            totalPayment,
            item.TipoCredito,
            item.UsoConfiguracionFinancieraEmpresa,
            item.Orden,
            item.CodigoBodegaInventario,
            item.NombreBodegaInventario,
            item.PresentacionInventario,
            item.NumeroSerieInventario,
            item.NumeroMotorInventario,
            item.NumeroChasisInventario,
            QuoteFinancingOptions.Read(item.AlternativasPlazoJson, item.TipoCredito, termMonths, item.CuotaMensualEstimada, totalPayment),
            item.Producto?.Categoria,
            item.Producto?.Marca,
            item.Producto?.Modelo,
            item.Producto?.Linea,
            item.Producto?.Version,
            item.Producto?.Color,
            item.Producto?.Cilindraje,
            item.Producto?.Anio,
            item.Producto?.Matricula);
    }

    private async Task<ConfiguracionFinancieraEmpresa?> GetFinancialSettingsAsync(CancellationToken cancellationToken) =>
        await db.ConfiguracionesFinancierasEmpresa.FirstOrDefaultAsync(x => x.Activa, cancellationToken);

    private async Task<PuntoVenta?> GetCurrentSalesPointAsync(Guid? requestedSalesPointId, bool requireExplicitSelection, CancellationToken cancellationToken)
    {
        var isAdministrator = User.IsInRole("Administrador");
        var isSupervisor = User.IsInRole("Supervisor");
        var isGlobalAdmin = string.Equals(User.FindFirstValue("global_admin"), "true", StringComparison.OrdinalIgnoreCase);
        var allowedSalesPoints = GetAllowedSalesPointsQuery();

        if (requestedSalesPointId.HasValue)
        {
            return await allowedSalesPoints.FirstOrDefaultAsync(x => x.Id == requestedSalesPointId.Value, cancellationToken)
                ?? throw new ValidationException("La sede seleccionada no esta activa o no esta asignada al usuario.");
        }

        if (requireExplicitSelection && (isAdministrator || isSupervisor || isGlobalAdmin))
        {
            throw new ValidationException("Debe seleccionar la sede de la cotizacion.");
        }

        return await allowedSalesPoints
            .OrderByDescending(x => x.Codigo == "PRINCIPAL")
            .ThenBy(x => x.Nombre)
            .FirstOrDefaultAsync(cancellationToken);
    }

    private IQueryable<PuntoVenta> GetAllowedSalesPointsQuery()
    {
        var isAdministrator = User.IsInRole("Administrador");
        var isSupervisor = User.IsInRole("Supervisor");
        var isGlobalAdmin = string.Equals(User.FindFirstValue("global_admin"), "true", StringComparison.OrdinalIgnoreCase);
        Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var currentUserId);

        IQueryable<PuntoVenta> query = db.PuntosVenta.Where(x => x.Activa);
        if (isAdministrator || isGlobalAdmin) return query;
        if (currentUserId == Guid.Empty)
        {
            throw new ValidationException("No fue posible identificar el usuario para seleccionar la sede.");
        }

        return isSupervisor
            ? query.Where(point => db.UsuariosSedesSupervisadas
                .Any(assignment => assignment.UsuarioId == currentUserId && assignment.PuntoVentaId == point.Id))
            : query.Where(point => db.Usuarios
                .Any(currentUser => currentUser.Id == currentUserId && currentUser.Activo && currentUser.PuntoVentaId == point.Id));
    }

    private async Task<TasaPuntoVenta?> ResolveSalesPointRateAsync(PuntoVenta? salesPoint, Guid? rateId, CancellationToken cancellationToken)
    {
        if (salesPoint is null)
        {
            if (rateId.HasValue) throw new KeyNotFoundException("La sede actual no fue encontrada para aplicar la tasa.");
            return null;
        }

        if (rateId.HasValue)
        {
            return await db.TasasPuntosVenta
                .FirstOrDefaultAsync(x => x.Id == rateId.Value && x.PuntoVentaId == salesPoint.Id && x.Activa, cancellationToken)
                ?? throw new KeyNotFoundException("La tasa seleccionada no existe, esta inactiva o no pertenece a la sede actual.");
        }

        return await db.TasasPuntosVenta
            .Where(x => x.PuntoVentaId == salesPoint.Id && x.Activa)
            .OrderBy(x => x.Nombre)
            .FirstOrDefaultAsync(cancellationToken);
    }

    private async Task<IReadOnlyCollection<Promocion>> GetActivePromotionsAsync(DateTime now, CancellationToken cancellationToken) =>
        await db.Promociones
            .Include(x => x.Sedes)
            .Where(x => x.Activa && x.VigenteDesde.Date <= now.Date && x.VigenteHasta.Date >= now.Date)
            .ToListAsync(cancellationToken);

    private static PromotionApplication ResolvePromotion(Producto product, PuntoVenta? salesPoint, IReadOnlyCollection<Promocion> promotions, decimal productPrice)
    {
        var candidates = promotions
            .Where(x => AppliesToProduct(x, product) && AppliesToSalesPoint(x, salesPoint))
            .Select(x =>
            {
                var discount = PromotionDiscount(productPrice, x);
                var specificity = (x.ProductoId.HasValue ? 8 : 0)
                    + (!string.IsNullOrWhiteSpace(x.Marca) ? 4 : 0)
                    + (!string.IsNullOrWhiteSpace(x.Color) ? 2 : 0)
                    + (x.Sedes.Count > 0 || x.PuntoVentaId.HasValue ? 1 : 0);
                return new { Promotion = x, Discount = discount, Specificity = specificity };
            })
            .Where(x => x.Discount > 0)
            .OrderByDescending(x => x.Specificity)
            .ThenByDescending(x => x.Discount)
            .ThenBy(x => x.Promotion.Nombre)
            .FirstOrDefault();

        return candidates is null
            ? new PromotionApplication(null, 0, productPrice)
            : new PromotionApplication(candidates.Promotion, candidates.Discount, DiscountedPrice(productPrice, candidates.Discount));
    }

    private static decimal ResolveProductPrice(Producto product, PuntoVenta? salesPoint)
    {
        if (salesPoint is not null && IsApplianceCategory(product.Categoria))
        {
            var salesPointPrice = product.PreciosPorSede
                .Where(x => x.Activo && x.PuntoVentaId == salesPoint.Id)
                .OrderByDescending(x => x.VigenteDesde ?? DateTime.MinValue)
                .FirstOrDefault();
            if (salesPointPrice is not null) return salesPointPrice.Precio;
        }

        return product.Precio;
    }

    private static bool AppliesToProduct(Promocion promotion, Producto product)
    {
        if (promotion.ProductoId.HasValue && promotion.ProductoId.Value != product.Id) return false;
        if (!string.IsNullOrWhiteSpace(promotion.Marca) && !promotion.Marca.Trim().Equals(product.Marca?.Trim(), StringComparison.OrdinalIgnoreCase)) return false;
        if (!string.IsNullOrWhiteSpace(promotion.Color) && !promotion.Color.Trim().Equals(product.Color?.Trim(), StringComparison.OrdinalIgnoreCase)) return false;
        return true;
    }

    private static bool AppliesToSalesPoint(Promocion promotion, PuntoVenta? salesPoint) =>
        promotion.Sedes.Count > 0
            ? salesPoint is not null && promotion.Sedes.Any(x => x.PuntoVentaId == salesPoint.Id)
            : !promotion.PuntoVentaId.HasValue || (salesPoint is not null && promotion.PuntoVentaId.Value == salesPoint.Id);

    private static bool IsApplianceCategory(string category) =>
        (category ?? string.Empty).Contains("electrodom", StringComparison.OrdinalIgnoreCase);

    private static string? NormalizeCustomerName(string? value) => Clean(value)?.ToUpperInvariant();

    private static void ValidateQuoteTerm(int months, string category)
    {
        var maximum = IsApplianceCategory(category) ? 24 : 40;
        if (months < 1 || months > maximum)
            throw new ValidationException($"El plazo debe estar entre 1 y {maximum} cuotas para {category}.");
    }

    private static int[] ResolveTerms(IReadOnlyCollection<int>? terms, int legacyTerm, string category)
    {
        if (terms is { Count: 0 } || terms?.Count > 40)
            throw new ValidationException("Seleccione al menos un plazo y no mas de 40 alternativas.");
        var result = (terms ?? [legacyTerm]).Distinct().Order().ToArray();
        foreach (var term in result) ValidateQuoteTerm(term, category);
        return result;
    }

    private static IReadOnlyCollection<QuoteFinancingOptionDto> CalculateOptions(IEnumerable<int> terms, decimal price, decimal initial,
        decimal insurance, decimal fees, decimal rate, ConfiguracionFinancieraEmpresa? settings, PuntoVenta? salesPoint, TasaPuntoVenta? salesPointRate) =>
        terms.Select(term => {
            var result = CalculateSimulation(price, initial, insurance, fees, term, rate, settings, salesPoint, salesPointRate);
            return new QuoteFinancingOptionDto(result.TermMonths, result.MonthlyPayment, result.TotalPayment);
        }).ToArray();

    private static decimal PromotionDiscount(decimal productPrice, Promocion promotion)
    {
        var discount = promotion.TipoDescuento.Equals("Porcentaje", StringComparison.OrdinalIgnoreCase)
            ? productPrice * (promotion.ValorDescuento / 100)
            : promotion.ValorDescuento;
        return Math.Min(Math.Max(Math.Round(discount, 0, MidpointRounding.AwayFromZero), 0), productPrice);
    }

    private static decimal DiscountedPrice(decimal productPrice, decimal discount) => Math.Max(productPrice - Math.Max(discount, 0), 0);

    private static CreditSimulation CalculateSimulation(decimal productPrice, decimal downPayment, decimal insurance, decimal administrativeFees, int termMonths, decimal monthlyInterestRate, ConfiguracionFinancieraEmpresa? financialSettings, PuntoVenta? salesPoint, TasaPuntoVenta? salesPointRate)
    {
        var normalizedInsurance = Math.Max(insurance, 0);
        var normalizedAdministrativeFees = Math.Max(administrativeFees, 0);
        var totalToFinance = productPrice + normalizedInsurance + normalizedAdministrativeFees;
        var normalizedDownPayment = Math.Min(downPayment, totalToFinance);
        var financedAmount = Math.Max(totalToFinance - normalizedDownPayment, 0);
        // Category-specific limits are validated before simulation. Never silently change the selected term.
        ValidateQuoteTerm(termMonths, string.Empty);
        var normalizedTermMonths = termMonths;

        if (financialSettings is { UsarTablaMontelibano: true, Activa: true })
        {
            var creditType = financedAmount <= financialSettings.SalarioMinimoVigente * 2 ? "Bajo monto" : "Consumo";
            var annualRate = creditType == "Bajo monto" ? financialSettings.TasaBajoMontoEa : financialSettings.TasaConsumoEa;
            var legalMonthlyRate = AnnualEffectiveToMonthly(annualRate);
            var configuredRate = salesPointRate is not null
                ? salesPointRate.TasaFactorMensual
                : salesPoint?.TasaFactorMensual > 0 ? salesPoint.TasaFactorMensual : financialSettings.TasaFactorMensual;
            var factorMonthlyRate = configuredRate / 100;
            var paymentBase = normalizedTermMonths > 3 && factorMonthlyRate > 0
                ? Payment(financedAmount, normalizedTermMonths, factorMonthlyRate)
                : financedAmount / normalizedTermMonths;
            var configuredMonthlyPayment = RoundTo(paymentBase, financialSettings.RedondeoCuota);
            var configuredTotalPayment = normalizedDownPayment + (configuredMonthlyPayment * normalizedTermMonths);

            return new CreditSimulation(
                normalizedDownPayment,
                normalizedInsurance,
                normalizedAdministrativeFees,
                normalizedTermMonths,
                Math.Round(legalMonthlyRate * 100, 3, MidpointRounding.AwayFromZero),
                financedAmount,
                configuredMonthlyPayment,
                configuredTotalPayment,
                creditType,
                true);
        }

        var effectiveMonthlyInterestRate = salesPointRate?.TasaFactorMensual ?? monthlyInterestRate;
        var monthlyRate = effectiveMonthlyInterestRate / 100;
        var monthlyPayment = financedAmount == 0
            ? 0
            : monthlyRate == 0
                ? financedAmount / normalizedTermMonths
                : Payment(financedAmount, normalizedTermMonths, monthlyRate);
        monthlyPayment = Math.Round(monthlyPayment, 0, MidpointRounding.AwayFromZero);
        var totalPayment = normalizedDownPayment + (monthlyPayment * normalizedTermMonths);
        return new CreditSimulation(normalizedDownPayment, normalizedInsurance, normalizedAdministrativeFees, normalizedTermMonths, effectiveMonthlyInterestRate, financedAmount, monthlyPayment, totalPayment, "Manual", false);
    }

    private static decimal AnnualEffectiveToMonthly(decimal annualEffectivePercent) =>
        (decimal)Math.Pow(1 + (double)(annualEffectivePercent / 100), 1d / 12d) - 1;

    private static decimal Payment(decimal amount, int termMonths, decimal monthlyRate) =>
        amount * monthlyRate / (1 - (decimal)Math.Pow(1 + (double)monthlyRate, -termMonths));

    private static decimal RoundTo(decimal value, int multiple)
    {
        if (multiple <= 1) return Math.Round(value, 0, MidpointRounding.AwayFromZero);
        return Math.Round(value / multiple, 0, MidpointRounding.AwayFromZero) * multiple;
    }

    private sealed record CreditSimulation(
        decimal DownPayment,
        decimal Insurance,
        decimal AdministrativeFees,
        int TermMonths,
        decimal MonthlyInterestRate,
        decimal FinancedAmount,
        decimal MonthlyPayment,
        decimal TotalPayment,
        string CreditType,
        bool UsedCompanyFinancialSettings);

    private sealed record PromotionApplication(Promocion? Promotion, decimal DiscountAmount, decimal DiscountedProductPrice);
    private sealed record InitialPaymentPlan(decimal PaidToday, IReadOnlyCollection<QuoteInitialPaymentDto> Schedule, DateTime CreditStartDate);

    private static string ProductName(Producto product)
    {
        if (!string.IsNullOrWhiteSpace(product.Nombre)) return product.Nombre.Trim();
        return $"{product.Marca} {product.Modelo} {product.Referencia}".Trim();
    }

    private static string FormatPhone(string? countryCode, string? phoneNumber)
    {
        var normalizedNumber = NormalizePhoneDigits(phoneNumber);
        if (string.IsNullOrWhiteSpace(normalizedNumber)) return string.Empty;
        var normalizedCode = string.IsNullOrWhiteSpace(countryCode) ? "+57" : countryCode.Trim();
        if (!normalizedCode.StartsWith("+")) normalizedCode = "+" + normalizedCode;
        return $"{normalizedCode} {normalizedNumber}".Trim();
    }

    private static string CustomerReference(string? fullName, string? identification, string? phoneNumber)
    {
        if (!string.IsNullOrWhiteSpace(fullName)) return fullName.Trim();
        if (!string.IsNullOrWhiteSpace(identification)) return $"Documento {identification.Trim()}";
        var normalizedPhone = NormalizePhoneDigits(phoneNumber);
        if (!string.IsNullOrWhiteSpace(normalizedPhone)) return $"Telefono {normalizedPhone}";
        return "Cliente sin nombre";
    }

    private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    private static string NormalizePhoneDigits(string? value) => new((value ?? string.Empty).Where(char.IsDigit).ToArray());
    private static string? NormalizeIdentification(string? value)
    {
        var digits = new string((value ?? string.Empty).Where(char.IsDigit).ToArray());
        return string.IsNullOrWhiteSpace(digits) ? null : digits;
    }

    private static string MergeTags(string? current, string tag)
    {
        var tags = (current ?? string.Empty).Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToList();
        if (!tags.Any(x => string.Equals(x, tag, StringComparison.OrdinalIgnoreCase))) tags.Add(tag);
        return string.Join(", ", tags);
    }

    private static IReadOnlyList<string> Split(string? value) => (value ?? string.Empty).Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
    private static string Join(params string?[] values) => string.Join(" ", values.Where(value => !string.IsNullOrWhiteSpace(value)).Select(value => value!.Trim()));
    private static string? Join(IEnumerable<string> values)
    {
        var joined = string.Join(" ", values.Where(value => !string.IsNullOrWhiteSpace(value)).Select(value => value.Trim()));
        return string.IsNullOrWhiteSpace(joined) ? null : joined;
    }
}
