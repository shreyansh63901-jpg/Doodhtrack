import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  formatDateDDMMMYYYY,
  formatINR,
  formatLitres,
  formatMonthLabel,
} from '@/lib/formatting';
import type { Business, Customer, Invoice } from '@/types/domain';

function pdfINR(paise: number): string {
  // jsPDF built-in Helvetica doesn't support ₹ glyph cleanly; use "Rs. " for crisp universal PDF rendering.
  const formatted = formatINR(paise).replace('₹', '').trim();
  return `Rs. ${formatted}`;
}

export function downloadInvoicePdf(invoice: Invoice, customer: Customer, business: Business): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });

  // Forest green top band (subtle, calm editorial header)
  doc.setFillColor(36, 75, 59);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 88, 'F');

  doc.setTextColor(247, 247, 242);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text(business.name, 40, 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`${business.address}  •  ${business.phone}`, 40, 62);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('MONTHLY INVOICE', doc.internal.pageSize.getWidth() - 40, 42, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(invoice.invoiceNumber, doc.internal.pageSize.getWidth() - 40, 60, { align: 'right' });

  // Customer & Invoice metadata
  doc.setTextColor(36, 43, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('BILLED TO', 40, 122);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(customer.name, 40, 140);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(115, 123, 117);
  doc.text(customer.address, 40, 155);
  doc.text(`${customer.locality}  •  ${customer.phone}`, 40, 170);

  const metaX = 360;
  doc.setTextColor(36, 43, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('BILLING SUMMARY', metaX, 122);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Billing Period: ${formatMonthLabel(invoice.billingPeriod)}`, metaX, 140);
  doc.text(`Issue Date: ${formatDateDDMMMYYYY(invoice.periodEnd)}`, metaX, 155);
  doc.text(`Due Date: ${formatDateDDMMMYYYY(invoice.dueDate)}`, metaX, 170);
  doc.text(`Status: ${invoice.status.replace('_', ' ').toUpperCase()}${invoice.locked ? ' (LOCKED)' : ''}`, metaX, 185);

  // Line items table (actual delivered quantities only)
  const tableRows = invoice.items.map((item) => [
    item.productName,
    `${item.deliveryCount} days` + (item.missedCount || item.skippedCount ? ` (${item.missedCount} missed, ${item.skippedCount} skipped)` : ''),
    formatLitres(item.deliveredQuantity),
    `${pdfINR(item.pricePerUnitPaise)} / ${item.unit}`,
    pdfINR(item.subtotalPaise),
  ]);

  autoTable(doc, {
    startY: 215,
    head: [['Product', 'Deliveries', 'Actual Qty', 'Rate', 'Amount']],
    body: tableRows.length > 0 ? tableRows : [['No delivered items in this period', '0 days', '0 L', '—', 'Rs. 0']],
    theme: 'plain',
    headStyles: {
      fillColor: [232, 239, 232],
      textColor: [36, 75, 59],
      fontStyle: 'bold',
      fontSize: 9,
      cellPadding: 8,
    },
    bodyStyles: {
      textColor: [36, 43, 39],
      fontSize: 9.5,
      cellPadding: 8,
    },
    columnStyles: {
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right', fontStyle: 'bold' },
    },
    margin: { left: 40, right: 40 },
  });

  const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 320;
  const summaryX = 330;
  const valX = doc.internal.pageSize.getWidth() - 40;
  let y = finalY + 28;

  doc.setFontSize(9.5);
  doc.setTextColor(115, 123, 117);
  doc.text('Current Month Charges', summaryX, y);
  doc.setTextColor(36, 43, 39);
  doc.text(pdfINR(invoice.currentChargesPaise), valX, y, { align: 'right' });

  y += 18;
  doc.setTextColor(115, 123, 117);
  doc.text('Previous Outstanding Balance', summaryX, y);
  doc.setTextColor(36, 43, 39);
  doc.text(pdfINR(invoice.previousBalancePaise), valX, y, { align: 'right' });

  if (invoice.adjustmentsPaise !== 0) {
    y += 18;
    doc.setTextColor(115, 123, 117);
    doc.text('Adjustments / Credits', summaryX, y);
    doc.setTextColor(36, 43, 39);
    doc.text(pdfINR(invoice.adjustmentsPaise), valX, y, { align: 'right' });
  }

  y += 18;
  doc.setTextColor(115, 123, 117);
  doc.text('Payments Applied', summaryX, y);
  doc.setTextColor(40, 122, 80);
  doc.text(`- ${pdfINR(invoice.paymentsAppliedPaise)}`, valX, y, { align: 'right' });

  y += 14;
  doc.setDrawColor(232, 234, 229);
  doc.line(summaryX, y, valX, y);

  y += 20;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(36, 75, 59);
  doc.text('Outstanding Balance', summaryX, y);
  doc.text(pdfINR(invoice.balancePaise), valX, y, { align: 'right' });

  // Honest footer note
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(150, 157, 151);
  doc.text(
    'Note: Bills are calculated strictly from actual delivered quantities. Missed and skipped deliveries are never charged.',
    40,
    doc.internal.pageSize.getHeight() - 48
  );
  doc.text(
    `Generated by DoodhTrack  •  ${business.tagline}`,
    40,
    doc.internal.pageSize.getHeight() - 34
  );

  doc.save(`${invoice.invoiceNumber}.pdf`);
}

export function downloadSummaryReportPdf(params: {
  title: string;
  subtitle: string;
  businessName: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  filename: string;
}): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  doc.setFillColor(36, 75, 59);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 68, 'F');
  doc.setTextColor(247, 247, 242);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(params.businessName, 40, 32);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`${params.title}  •  ${params.subtitle}`, 40, 50);

  autoTable(doc, {
    startY: 92,
    head: [params.headers],
    body: params.rows.map((r) => r.map(String)),
    headStyles: { fillColor: [232, 239, 232], textColor: [36, 75, 59], fontSize: 8.5 },
    bodyStyles: { textColor: [36, 43, 39], fontSize: 8.5 },
    margin: { left: 40, right: 40 },
  });

  doc.save(params.filename.endsWith('.pdf') ? params.filename : `${params.filename}.pdf`);
}
