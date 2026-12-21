using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CrmSaas.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class VinculoArticuloErp : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "ErpArticuloId",
                table: "Productos",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "ErpEmpresaId",
                table: "Productos",
                type: "bigint",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Productos_EmpresaId_ErpEmpresaId_ErpArticuloId",
                table: "Productos",
                columns: new[] { "EmpresaId", "ErpEmpresaId", "ErpArticuloId" },
                unique: true,
                filter: "[ErpEmpresaId] IS NOT NULL AND [ErpArticuloId] IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Productos_EmpresaId_ErpEmpresaId_ErpArticuloId",
                table: "Productos");

            migrationBuilder.DropColumn(
                name: "ErpArticuloId",
                table: "Productos");

            migrationBuilder.DropColumn(
                name: "ErpEmpresaId",
                table: "Productos");
        }
    }
}
