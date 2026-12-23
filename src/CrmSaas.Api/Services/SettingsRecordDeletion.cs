using System.Data;
using CrmSaas.Domain.Common;
using CrmSaas.Infrastructure.Persistence;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace CrmSaas.Api.Services;

internal static class SettingsRecordDeletion
{
    public static async Task<IActionResult> DeleteAsync<TEntity>(CrmDbContext db, DbSet<TEntity> records, Guid id,
        string recordName, Func<TEntity, CancellationToken, Task<string?>> dependency, CancellationToken ct)
        where TEntity : AuditableTenantEntity
    {
        try
        {
            return await db.Database.CreateExecutionStrategy().ExecuteAsync<IActionResult>(async token =>
            {
                await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, token);
                var record = await records.AsNoTracking().SingleOrDefaultAsync(x => x.Id == id, token);
                if (record is null) return new NotFoundObjectResult(new { detail = $"No se encontró {recordName}." });
                if (await dependency(record, token) is { } reason)
                    return Blocked(recordName, reason);
                await records.Where(x => x.Id == id).ExecuteDeleteAsync(token);
                await transaction.CommitAsync(token);
                return new NoContentResult();
            }, ct);
        }
        catch (Exception error) when (error is SqlException { Number: 547 } ||
            error is DbUpdateException { InnerException: SqlException { Number: 547 } })
        {
            return Blocked(recordName, "hay registros asociados");
        }
    }

    private static ConflictObjectResult Blocked(string recordName, string reason) =>
        new(new { detail = $"No se puede eliminar {recordName} porque {reason}. Puedes dejarlo inactivo para conservar el historial." });
}
