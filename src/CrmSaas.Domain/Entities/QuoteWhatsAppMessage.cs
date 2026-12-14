using CrmSaas.Domain.Common;

namespace CrmSaas.Domain.Entities;

public sealed class QuoteWhatsAppMessage : AuditableTenantEntity
{
    public Guid QuoteId { get; set; }
    public string Status { get; set; } = "pending";
    public string SenderId { get; set; } = string.Empty;
    public bool TestMode { get; set; }
    public string? Recipient { get; set; }
    public string? PayloadJson { get; set; }
    public DateTime ExpiresUtc { get; set; }
    public DateTime? StartedUtc { get; set; }
    public string? ProviderMessageId { get; set; }
    public int? ProviderErrorCode { get; set; }
}
