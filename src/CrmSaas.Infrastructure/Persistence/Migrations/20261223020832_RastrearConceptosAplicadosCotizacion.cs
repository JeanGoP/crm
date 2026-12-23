using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CrmSaas.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class RastrearConceptosAplicadosCotizacion : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "ConceptosCotizacionInicializados",
                table: "Empresas",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "CargosDetallados",
                table: "CotizacionItems",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.CreateTable(
                name: "CotizacionItemConceptos",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    CotizacionItemId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ConceptoCotizacionId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Valor = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false),
                    EmpresaId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    FechaCreacion = table.Column<DateTime>(type: "datetime2", nullable: false),
                    FechaActualizacion = table.Column<DateTime>(type: "datetime2", nullable: true),
                    UsuarioCreacion = table.Column<string>(type: "nvarchar(180)", maxLength: 180, nullable: false),
                    UsuarioActualizacion = table.Column<string>(type: "nvarchar(180)", maxLength: 180, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CotizacionItemConceptos", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CotizacionItemConceptos_ConceptosCotizacion_ConceptoCotizacionId",
                        column: x => x.ConceptoCotizacionId,
                        principalTable: "ConceptosCotizacion",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_CotizacionItemConceptos_CotizacionItems_CotizacionItemId",
                        column: x => x.CotizacionItemId,
                        principalTable: "CotizacionItems",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_CotizacionItemConceptos_ConceptoCotizacionId",
                table: "CotizacionItemConceptos",
                column: "ConceptoCotizacionId");

            migrationBuilder.CreateIndex(
                name: "IX_CotizacionItemConceptos_CotizacionItemId_ConceptoCotizacionId",
                table: "CotizacionItemConceptos",
                columns: new[] { "CotizacionItemId", "ConceptoCotizacionId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CotizacionItemConceptos_EmpresaId",
                table: "CotizacionItemConceptos",
                column: "EmpresaId");

            migrationBuilder.CreateIndex(
                name: "IX_CotizacionItemConceptos_EmpresaId_ConceptoCotizacionId",
                table: "CotizacionItemConceptos",
                columns: new[] { "EmpresaId", "ConceptoCotizacionId" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "CotizacionItemConceptos");

            migrationBuilder.DropColumn(
                name: "ConceptosCotizacionInicializados",
                table: "Empresas");

            migrationBuilder.DropColumn(
                name: "CargosDetallados",
                table: "CotizacionItems");
        }
    }
}
