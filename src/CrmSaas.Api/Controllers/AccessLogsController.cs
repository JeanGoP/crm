using System.Security.Claims;
using CrmSaas.Application.DTOs;
using CrmSaas.Domain.Common;
using CrmSaas.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CrmSaas.Api.Controllers;

[ApiController]
[Authorize(Roles = "Administrador,Supervisor")]
[Route("api/access-logs")]
public sealed class AccessLogsController(CrmDbContext db) : ControllerBase
{
    private const string GlobalAdminEmail = "admin@demo.com";

    [HttpGet]
    public async Task<ActionResult<LoginAccessReportDto>> Get(
        [FromQuery] DateOnly? from, [FromQuery] DateOnly? to, [FromQuery] string? outcome,
        CancellationToken cancellationToken)
    {
        if (from is null || to is null || from > to || to == DateOnly.MaxValue
            || to.Value.DayNumber - from.Value.DayNumber > 30)
            return BadRequest(new { detail = "Selecciona un periodo válido de máximo 31 días." });
        if (!string.IsNullOrWhiteSpace(outcome) && outcome is not ("success" or "failed"))
            return BadRequest(new { detail = "El estado seleccionado no es válido." });

        var query = IsGlobalAdmin()
            ? db.IngresosPlataforma.IgnoreQueryFilters().AsNoTracking()
            : db.IngresosPlataforma.AsNoTracking();

        var start = from.Value.ToDateTime(TimeOnly.MinValue);
        var endExclusive = to.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);
        query = query.Where(x => x.FechaIngreso >= start && x.FechaIngreso < endExclusive);
        if (outcome == "success") query = query.Where(x => x.Exitoso);
        if (outcome == "failed") query = query.Where(x => !x.Exitoso);

        var today = ColombiaTime.Today;
        var total = await query.CountAsync(cancellationToken);
        if (total > 1000)
            return BadRequest(new { detail = "Hay más de 1.000 registros en este periodo. Reduce las fechas o filtra por estado para generar un reporte completo." });
        var successful = await query.CountAsync(x => x.Exitoso, cancellationToken);
        var failed = total - successful;
        var todayAccesses = await query.CountAsync(x => x.FechaIngreso >= today, cancellationToken);
        var lastAccessAt = await query
            .OrderByDescending(x => x.FechaIngreso)
            .Select(x => (DateTime?)x.FechaIngreso)
            .FirstOrDefaultAsync(cancellationToken);

        var items = await query
            .OrderByDescending(x => x.FechaIngreso)
            .Take(1000)
            .Select(x => new LoginAccessDto(
                x.Id,
                x.UsuarioId,
                x.Usuario != null ? x.Usuario.NombreCompleto : x.NombreUsuario,
                x.Login,
                x.Email,
                x.EmpresaId,
                db.Empresas.IgnoreQueryFilters()
                    .Where(e => e.Id == x.EmpresaId)
                    .Select(e => e.Nombre)
                    .FirstOrDefault() ?? "Empresa",
                x.FechaIngreso,
                x.Exitoso,
                x.MotivoFallo,
                x.DireccionIp,
                x.UserAgent))
            .ToListAsync(cancellationToken);

        return Ok(new LoginAccessReportDto(total, successful, failed, todayAccesses, lastAccessAt,
            items, from.Value, to.Value, outcome ?? "all"));
    }

    private bool IsGlobalAdmin() =>
        string.Equals(User.FindFirstValue(ClaimTypes.Email), GlobalAdminEmail, StringComparison.OrdinalIgnoreCase);
}
