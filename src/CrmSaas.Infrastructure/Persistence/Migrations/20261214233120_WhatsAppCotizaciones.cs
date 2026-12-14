using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CrmSaas.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class WhatsAppCotizaciones : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "QuoteWhatsAppMessages",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    QuoteId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    SenderId = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                    TestMode = table.Column<bool>(type: "bit", nullable: false),
                    Recipient = table.Column<string>(type: "nvarchar(15)", maxLength: 15, nullable: true),
                    PayloadJson = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    ExpiresUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    StartedUtc = table.Column<DateTime>(type: "datetime2", nullable: true),
                    ProviderMessageId = table.Column<string>(type: "nvarchar(256)", maxLength: 256, nullable: true),
                    ProviderErrorCode = table.Column<int>(type: "int", nullable: true),
                    EmpresaId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    FechaCreacion = table.Column<DateTime>(type: "datetime2", nullable: false),
                    FechaActualizacion = table.Column<DateTime>(type: "datetime2", nullable: true),
                    UsuarioCreacion = table.Column<string>(type: "nvarchar(180)", maxLength: 180, nullable: false),
                    UsuarioActualizacion = table.Column<string>(type: "nvarchar(180)", maxLength: 180, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_QuoteWhatsAppMessages", x => x.Id);
                    table.ForeignKey(
                        name: "FK_QuoteWhatsAppMessages_Cotizaciones_QuoteId",
                        column: x => x.QuoteId,
                        principalTable: "Cotizaciones",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_QuoteWhatsAppMessages_EmpresaId",
                table: "QuoteWhatsAppMessages",
                column: "EmpresaId");

            migrationBuilder.CreateIndex(
                name: "IX_QuoteWhatsAppMessages_EmpresaId_QuoteId",
                table: "QuoteWhatsAppMessages",
                columns: new[] { "EmpresaId", "QuoteId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_QuoteWhatsAppMessages_EmpresaId_Status_ExpiresUtc",
                table: "QuoteWhatsAppMessages",
                columns: new[] { "EmpresaId", "Status", "ExpiresUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_QuoteWhatsAppMessages_QuoteId",
                table: "QuoteWhatsAppMessages",
                column: "QuoteId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "QuoteWhatsAppMessages");
        }
    }
}
