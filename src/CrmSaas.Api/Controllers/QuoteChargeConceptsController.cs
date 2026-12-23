using System.Data;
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
[Route("api/quote-charge-concepts")]
public sealed class QuoteChargeConceptsController(CrmDbContext db, ITenantContext tenant) : ControllerBase
{
    private static readonly string[] CalculationGroups = ["Seguro", "Gasto"];
    private static readonly string[] DefaultSources = ["Manual", "SoatProducto", "MatriculaProducto", "ImpuestosProducto", "ValorFijo"];

    [HttpGet]
    public async Task<ActionResult<IReadOnlyCollection<QuoteChargeConceptDto>>> Get(CancellationToken cancellationToken)
    {
        await EnsureDefaultsAsync(cancellationToken);
        var rows = await db.ConceptosCotizacion
            .OrderByDescending(x => x.Activo)
            .ThenBy(x => x.Orden)
            .ThenBy(x => x.Nombre)
            .Select(x => ToDto(x))
            .ToListAsync(cancellationToken);
        return Ok(rows);
    }

    [HttpPost]
    [Authorize(Roles = "Administrador,Supervisor")]
    public async Task<ActionResult<QuoteChargeConceptDto>> Create(UpsertQuoteChargeConceptDto dto, CancellationToken cancellationToken)
    {
        Validate(dto);
        var code = NormalizeCode(dto.Code);
        if (await db.ConceptosCotizacion.AnyAsync(x => x.Codigo == code, cancellationToken))
        {
            throw new ValidationException("Ya existe un concepto de cotizacion con ese codigo.");
        }

        var entity = new ConceptoCotizacion
        {
            Nombre = dto.Name.Trim(),
            Codigo = code,
            GrupoCalculo = NormalizeGroup(dto.CalculationGroup),
            FuenteValor = NormalizeSource(dto.DefaultValueSource),
            ValorPredeterminado = Math.Max(dto.DefaultAmount, 0),
            Orden = dto.Order <= 0 ? await NextOrderAsync(cancellationToken) : dto.Order,
            Activo = dto.Active
        };
        db.ConceptosCotizacion.Add(entity);
        await db.SaveChangesAsync(cancellationToken);
        return Ok(ToDto(entity));
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = "Administrador,Supervisor")]
    public async Task<ActionResult<QuoteChargeConceptDto>> Update(Guid id, UpsertQuoteChargeConceptDto dto, CancellationToken cancellationToken)
    {
        Validate(dto);
        var entity = await db.ConceptosCotizacion.FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw new KeyNotFoundException("Concepto de cotizacion no encontrado.");
        var code = NormalizeCode(dto.Code);
        if (await db.ConceptosCotizacion.AnyAsync(x => x.Id != id && x.Codigo == code, cancellationToken))
        {
            throw new ValidationException("Ya existe un concepto de cotizacion con ese codigo.");
        }

        entity.Nombre = dto.Name.Trim();
        entity.Codigo = code;
        entity.GrupoCalculo = NormalizeGroup(dto.CalculationGroup);
        entity.FuenteValor = NormalizeSource(dto.DefaultValueSource);
        entity.ValorPredeterminado = Math.Max(dto.DefaultAmount, 0);
        entity.Orden = dto.Order <= 0 ? entity.Orden : dto.Order;
        entity.Activo = dto.Active;
        await db.SaveChangesAsync(cancellationToken);
        return Ok(ToDto(entity));
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = "Administrador,Supervisor")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        const string usedMessage = "No se puede eliminar el concepto: está asociado a una cotización. Puedes inactivarlo desde Editar.";
        try
        {
            return await db.Database.CreateExecutionStrategy().ExecuteAsync<IActionResult>(async () =>
            {
                db.ChangeTracker.Clear();
                await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
                var entity = await db.ConceptosCotizacion.FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
                    ?? throw new KeyNotFoundException("Concepto de cotización no encontrado.");
                if (await db.CotizacionItemConceptos.AnyAsync(x => x.ConceptoCotizacionId == id, cancellationToken))
                    return Conflict(new { detail = usedMessage });

                // Quotes before detail tracking kept only aggregate charges. Group/code can be edited, so we cannot infer usage from either.
                var date = entity.FechaCreacion;
                if (await db.CotizacionItems.AnyAsync(x => !x.CargosDetallados &&
                        (x.Seguro != 0 || x.GastosAdministrativos != 0) && x.Cotizacion!.FechaCotizacion >= date, cancellationToken)
                    || await db.Cotizaciones.AnyAsync(x => !x.Items.Any() &&
                        (x.Seguro != 0 || x.GastosAdministrativos != 0) && x.FechaCotizacion >= date, cancellationToken))
                    return Conflict(new { detail = "Hay cotizaciones anteriores con cargos sin desglose que podrían usar este concepto. Para conservar el historial, puedes inactivarlo desde Editar." });

                if (tenant.EmpresaId is Guid companyId)
                {
                    var company = await db.Empresas.SingleAsync(x => x.Id == companyId, cancellationToken);
                    // Removing the last remaining concept must not cause the starter set to be recreated on the next GET.
                    company.ConceptosCotizacionInicializados = true;
                }
                db.ConceptosCotizacion.Remove(entity);
                await db.SaveChangesAsync(cancellationToken);
                await transaction.CommitAsync(cancellationToken);
                return NoContent();
            });
        }
        catch (DbUpdateException error) when (error.InnerException is SqlException { Number: 547 } sql &&
            sql.Message.Contains("FK_CotizacionItemConceptos_ConceptosCotizacion_ConceptoCotizacionId", StringComparison.Ordinal))
        {
            return Conflict(new { detail = usedMessage });
        }
    }

    private async Task EnsureDefaultsAsync(CancellationToken cancellationToken)
    {
        if (tenant.EmpresaId is not Guid companyId ||
            await db.Empresas.AnyAsync(x => x.Id == companyId && x.ConceptosCotizacionInicializados, cancellationToken)) return;

        await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            db.ChangeTracker.Clear();
            await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
            var company = await db.Empresas.SingleOrDefaultAsync(x => x.Id == companyId, cancellationToken);
            if (company is null || company.ConceptosCotizacionInicializados) return;
            if (!await db.ConceptosCotizacion.AnyAsync(cancellationToken))
                db.ConceptosCotizacion.AddRange(
                    Default("Seguro", "SEGURO", "Seguro", "SoatProducto", 1),
                    Default("Matricula", "MATRICULA", "Gasto", "MatriculaProducto", 2),
                    Default("Impuestos", "IMPUESTOS", "Gasto", "ImpuestosProducto", 3));
            company.ConceptosCotizacionInicializados = true;
            await db.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        });
    }

    private async Task<int> NextOrderAsync(CancellationToken cancellationToken)
    {
        var max = await db.ConceptosCotizacion.Select(x => (int?)x.Orden).MaxAsync(cancellationToken) ?? 0;
        return max + 1;
    }

    private static ConceptoCotizacion Default(string name, string code, string group, string source, int order) => new()
    {
        Nombre = name,
        Codigo = code,
        GrupoCalculo = group,
        FuenteValor = source,
        Orden = order,
        Activo = true
    };

    private static QuoteChargeConceptDto ToDto(ConceptoCotizacion concept) => new(
        concept.Id,
        concept.Nombre,
        concept.Codigo,
        concept.GrupoCalculo,
        concept.FuenteValor,
        concept.ValorPredeterminado,
        concept.Orden,
        concept.Activo);

    private static void Validate(UpsertQuoteChargeConceptDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Name)) throw new ValidationException("El nombre del concepto es obligatorio.");
        if (dto.Name.Length > 80) throw new ValidationException("El nombre no puede superar 80 caracteres.");
        if (string.IsNullOrWhiteSpace(dto.Code)) throw new ValidationException("El codigo del concepto es obligatorio.");
        if (dto.Code.Length > 40) throw new ValidationException("El codigo no puede superar 40 caracteres.");
        _ = NormalizeGroup(dto.CalculationGroup);
        _ = NormalizeSource(dto.DefaultValueSource);
        if (dto.DefaultAmount < 0) throw new ValidationException("El valor predeterminado no puede ser negativo.");
    }

    private static string NormalizeCode(string value) =>
        value.Trim().ToUpperInvariant().Replace(" ", "_");

    private static string NormalizeGroup(string value)
    {
        var normalized = CalculationGroups.FirstOrDefault(x => string.Equals(x, value, StringComparison.OrdinalIgnoreCase));
        return normalized ?? throw new ValidationException("El grupo debe ser Seguro o Gasto.");
    }

    private static string NormalizeSource(string value)
    {
        var normalized = DefaultSources.FirstOrDefault(x => string.Equals(x, value, StringComparison.OrdinalIgnoreCase));
        return normalized ?? throw new ValidationException("La fuente del valor no es valida.");
    }
}
