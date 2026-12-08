import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import type { CommercialReports } from './types';

export type CommercialReportKind = 'summary' | 'advisors' | 'quoteStatus' | 'creditStatus' | 'products' | 'trend' | 'branches';

export const commercialReportOptions: { id: CommercialReportKind; title: string; description: string }[] = [
  { id: 'summary', title: 'Resumen comercial', description: 'Cotizaciones, conversión, decisiones de crédito y valor aprobado.' },
  { id: 'advisors', title: 'Efectividad por asesor', description: 'Actividad, devoluciones, aprobación y valor aprobado por asesor.' },
  { id: 'quoteStatus', title: 'Cotizaciones por estado', description: 'Cantidad y valor de cotizaciones vigentes, vencidas y convertidas.' },
  { id: 'creditStatus', title: 'Solicitudes por estado', description: 'Cantidad y valor de créditos en cada etapa.' },
  { id: 'products', title: 'Productos más cotizados', description: 'Los productos con mayor número y valor de cotizaciones.' },
  { id: 'trend', title: 'Tendencia diaria', description: 'Evolución diaria de cotizaciones y solicitudes creadas.' },
  { id: 'branches', title: 'Resultados por sede', description: 'Cotizaciones, solicitudes y aprobaciones por punto de venta.' }
];

const number = (value: number) => new Intl.NumberFormat('es-CO').format(value);
const currency = (value: number) => new Intl.NumberFormat('es-CO', {
  style: 'currency', currency: 'COP', maximumFractionDigits: 0
}).format(value);
const rate = (value: number) => `${new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 }).format(value)} %`;

export function createCommercialReportPdf(
  kind: CommercialReportKind, data: CommercialReports, from: string, to: string, company: string
): Blob {
  const option = commercialReportOptions.find((item) => item.id === kind);
  if (!option) throw new Error('Informe no reconocido.');
  const landscape = kind === 'advisors' || kind === 'branches';
  const doc = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;

  const drawHeader = () => {
    doc.setFillColor(21, 94, 117);
    doc.rect(0, 0, pageWidth, 9, 'F');
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text(option.title, margin, 20);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(company || 'Empresa activa', margin, 26);
    doc.text(`Periodo: ${from} al ${to}`, margin, 31);
    doc.setDrawColor(170, 185, 195);
    doc.line(margin, 35, pageWidth - margin, 35);
  };

  const drawTable = (head: string[], body: string[][], columnStyles?: Record<number, object>, startY = 40) => {
    autoTable(doc, {
      head: [head],
      body: body.length ? body : [["Sin registros en el periodo", ...head.slice(1).map(() => '')]],
      startY,
      margin: { top: 40, right: margin, bottom: 16, left: margin },
      theme: 'grid',
      showHead: 'everyPage',
      styles: { font: 'helvetica', fontSize: landscape ? 7.5 : 9, cellPadding: 2.4, overflow: 'linebreak', textColor: [20, 30, 40], lineColor: [215, 225, 232] },
      headStyles: { fillColor: [21, 94, 117], textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [244, 248, 250] },
      columnStyles
    });
  };

  if (kind === 'summary') {
    const metrics = [
      ['Cotizaciones', number(data.summary.totalQuotes)],
      ['Convertidas a solicitud', number(data.summary.quotesConvertedToCredit)],
      ['Conversión de cotización', rate(data.summary.quoteToCreditConversionRate)],
      ['Créditos aprobados', number(data.summary.approvedCredits)],
      ['Créditos rechazados', number(data.summary.rejectedCredits)],
      ['Tasa de aprobación', rate(data.summary.creditApprovalRate)],
      ['Valor aprobado', currency(data.summary.approvedCreditAmount)]
    ];
    metrics.forEach(([label, value], index) => {
      const column = index % 2;
      const row = Math.floor(index / 2);
      const x = margin + column * 91;
      const y = 42 + row * 25;
      doc.setDrawColor(210, 224, 232);
      doc.roundedRect(x, y, 85, 20, 2, 2);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text(label, x + 4, y + 7);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text(value, x + 4, y + 15);
    });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text('Las tasas se calculan sobre los registros del periodo seleccionado.', margin, 151);
  } else if (kind === 'advisors') {
    drawTable(
      ['Asesor', 'Cot.', 'A solicitud', 'Conv.', 'Solic.', 'Aprob.', 'Negados', 'Devueltos', 'Aprob.', 'Valor aprobado'],
      data.salesBySeller.map((row) => [row.seller, number(row.quotes), number(row.convertedQuotes), rate(row.quoteConversionRate),
        number(row.applications), number(row.approvedCredits), number(row.rejectedCredits), number(row.returnedCredits),
        rate(row.approvalRate), currency(row.approvedAmount)]),
      { 0: { cellWidth: 54 }, 9: { cellWidth: 30 } }
    );
  } else if (kind === 'quoteStatus') {
    drawTable(['Estado', 'Cantidad', 'Valor cotizado'],
      data.quotesByStatus.map((row) => [row.status, number(row.count), currency(row.amount)]));
  } else if (kind === 'creditStatus') {
    drawTable(['Estado', 'Solicitudes', 'Valor'],
      data.creditsByStatus.map((row) => [row.status, number(row.count), currency(row.amount)]));
  } else if (kind === 'products') {
    drawTable(['Producto', 'Marca', 'Modelo', 'Cotizaciones', 'Valor cotizado'],
      data.topQuotedProducts.map((row) => [row.productName, row.brand, row.model, number(row.quoteCount), currency(row.quotedAmount)]));
  } else if (kind === 'trend') {
    const trend = data.dailyTrend;
    if (trend.length > 1) {
      const chartX = margin + 6;
      const chartY = 48;
      const chartW = pageWidth - margin * 2 - 12;
      const chartH = 48;
      const maximum = Math.max(1, ...trend.flatMap((row) => [row.quotes, row.applications, row.approvedCredits]));
      doc.setDrawColor(185, 195, 205);
      doc.line(chartX, chartY, chartX, chartY + chartH);
      doc.line(chartX, chartY + chartH, chartX + chartW, chartY + chartH);
      const series: { label: string; values: number[]; color: [number, number, number] }[] = [
        { label: 'Cotizaciones', values: trend.map((row) => row.quotes), color: [21, 94, 117] },
        { label: 'Solicitudes', values: trend.map((row) => row.applications), color: [180, 83, 9] },
        { label: 'Aprobadas*', values: trend.map((row) => row.approvedCredits), color: [45, 60, 75] }
      ];
      series.forEach((item, index) => {
        doc.setDrawColor(...item.color);
        doc.setLineWidth(.7);
        item.values.forEach((value, position) => {
          if (position === 0) return;
          const x0 = chartX + (position - 1) * chartW / (trend.length - 1);
          const x1 = chartX + position * chartW / (trend.length - 1);
          const y0 = chartY + chartH - item.values[position - 1] / maximum * chartH;
          const y1 = chartY + chartH - value / maximum * chartH;
          doc.line(x0, y0, x1, y1);
        });
        doc.setFillColor(...item.color);
        doc.rect(chartX + index * 55, 101, 4, 2, 'F');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.text(item.label, chartX + 6 + index * 55, 103);
      });
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text('* Solicitudes creadas ese día que actualmente están aprobadas.', margin, trend.length > 1 ? 107 : 37);
    drawTable(['Fecha de creación', 'Cotizaciones', 'Solicitudes', 'Aprobadas*'],
      data.dailyTrend.map((row) => [row.day, number(row.quotes), number(row.applications), number(row.approvedCredits)]),
      undefined, trend.length > 1 ? 110 : 42);
  } else {
    drawTable(['Sede', 'Cotizaciones', 'Valor cotizado', 'Solicitudes', 'Aprobados', 'Valor aprobado'],
      data.branches.map((row) => [row.branch, number(row.quotes), currency(row.quotedAmount),
        number(row.applications), number(row.approvedCredits), currency(row.approvedAmount)]),
      { 0: { cellWidth: 58 } });
  }

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    drawHeader();
    doc.setTextColor(75, 85, 95);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(`Generado: ${new Date().toLocaleString('es-CO')}`, margin, pageHeight - 8);
    doc.text(`${page} / ${pages}`, pageWidth - margin, pageHeight - 8, { align: 'right' });
  }
  return doc.output('blob');
}
