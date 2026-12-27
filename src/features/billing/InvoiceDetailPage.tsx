import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Lock, MessageCircle } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import { Button, Card, EmptyState } from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  buildWhatsAppUrl,
  formatDateDDMMMYYYY,
  formatINR,
  formatLitres,
  formatMonthLabel,
} from '@/lib/formatting';
import { downloadInvoicePdf } from '@/services/pdf/invoicePdf';

export const InvoiceDetailPage: React.FC<{ portalMode?: boolean }> = ({ portalMode }) => {
  const { invoiceId = '' } = useParams();
  const { db, business, currentUser } = useApp();

  const invoice = db.invoices.find((i) => i.id === invoiceId);
  const customer = invoice ? db.customers.find((c) => c.id === invoice.customerId) : undefined;

  if (
    !invoice ||
    !customer ||
    (portalMode && currentUser?.role === 'customer' && invoice.customerId !== currentUser.customerId)
  ) {
    return (
      <EmptyState
        title="Invoice not found"
        description="This invoice could not be found or you do not have access to view it."
        action={
          <Link to={portalMode ? '/portal/bills' : '/admin/billing'}>
            <Button variant="outline" size="sm">Back to bills</Button>
          </Link>
        }
      />
    );
  }

  const allocations = db.paymentAllocations.filter((a) => a.invoiceId === invoice.id);

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <Link
        to={portalMode ? '/portal/bills' : '/admin/billing'}
        className="inline-flex items-center gap-1.5 text-[13px] text-ink-secondary hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" /> Back to {portalMode ? 'bills' : 'billing'}
      </Link>

      <Card className="overflow-hidden">
        {/* Header band */}
        <div className="p-6 bg-forest text-white flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <p className="text-[12px] text-white/75 uppercase tracking-wider">Monthly Invoice</p>
            <h1 className="text-[22px] font-semibold mt-0.5">{invoice.invoiceNumber}</h1>
            <p className="text-[13px] text-white/80 mt-1">{business.name} · {business.address}</p>
          </div>
          <div className="sm:text-right space-y-1.5">
            <StatusBadge status={invoice.status} className="bg-white/15 text-white border-white/25" />
            {invoice.locked && (
              <p className="text-[11.5px] text-white/80 flex sm:justify-end items-center gap-1">
                <Lock className="h-3 w-3" /> Locked record
              </p>
            )}
          </div>
        </div>

        {/* Meta */}
        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-5 border-b border-surface-border text-[13.5px]">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-ink-muted mb-1">Billed to</p>
            <p className="font-semibold text-ink">{customer.name}</p>
            <p className="text-ink-secondary">{customer.address}</p>
            <p className="text-ink-secondary">{customer.locality} · {customer.phone}</p>
          </div>
          <div className="sm:text-right space-y-1">
            <p className="text-[11px] uppercase tracking-wider text-ink-muted mb-1">Invoice period</p>
            <p className="font-medium text-ink">{formatMonthLabel(invoice.billingPeriod)}</p>
            <p className="text-ink-secondary">Issue date: {formatDateDDMMMYYYY(invoice.periodEnd)}</p>
            <p className="text-ink-secondary">Due date: {formatDateDDMMMYYYY(invoice.dueDate)}</p>
          </div>
        </div>

        {/* Items */}
        <div className="p-6 overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13.5px]">
            <thead>
              <tr className="border-b border-surface-border text-[11.5px] uppercase text-ink-secondary">
                <th className="py-2 pr-4">Product</th>
                <th className="py-2 px-2">Deliveries</th>
                <th className="py-2 px-2 text-right">Actual Qty</th>
                <th className="py-2 px-2 text-right">Rate</th>
                <th className="py-2 pl-4 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {invoice.items.map((item, idx) => (
                <tr key={idx}>
                  <td className="py-3 pr-4 font-medium text-ink">{item.productName}</td>
                  <td className="py-3 px-2 text-ink-secondary">
                    {item.deliveryCount} days
                    {(item.missedCount > 0 || item.skippedCount > 0) && (
                      <span className="block text-[11.5px] text-ink-muted">
                        {item.missedCount} missed · {item.skippedCount} skipped (not charged)
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-2 text-right tabular-nums">{formatLitres(item.deliveredQuantity)}</td>
                  <td className="py-3 px-2 text-right tabular-nums">{formatINR(item.pricePerUnitPaise)}/{item.unit}</td>
                  <td className="py-3 pl-4 text-right tabular-nums font-semibold">{formatINR(item.subtotalPaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Summary */}
          <div className="mt-6 pt-4 border-t border-surface-border max-w-xs ml-auto space-y-2 text-[13.5px]">
            <div className="flex justify-between text-ink-secondary">
              <span>Current charges</span>
              <span className="tabular-nums text-ink">{formatINR(invoice.currentChargesPaise)}</span>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <span>Previous balance</span>
              <span className="tabular-nums text-ink">{formatINR(invoice.previousBalancePaise)}</span>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <span>Payments applied</span>
              <span className="tabular-nums text-status-success">- {formatINR(invoice.paymentsAppliedPaise)}</span>
            </div>
            <div className="flex justify-between pt-2.5 border-t border-surface-border text-[16px] font-semibold text-forest">
              <span>Balance due</span>
              <span className="tabular-nums">{formatINR(invoice.balancePaise)}</span>
            </div>
          </div>

          {allocations.length > 0 && (
            <div className="mt-6 pt-4 border-t border-surface-border">
              <p className="text-[12px] font-medium uppercase tracking-wider text-ink-muted mb-2">
                Payment Allocations
              </p>
              <div className="space-y-1.5 text-[13px]">
                {allocations.map((a) => {
                  const p = db.payments.find((pay) => pay.id === a.paymentId);
                  return (
                    <div key={a.id} className="flex justify-between text-ink-secondary">
                      <span>
                        {p ? `${p.method.toUpperCase()} · ${formatDateDDMMMYYYY(p.paymentDate)}` : 'Payment'}{' '}
                        {p?.transactionReference ? `(${p.transactionReference})` : ''}
                      </span>
                      <span className="tabular-nums font-medium text-status-success">{formatINR(a.amountPaise)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-6 pt-5 border-t border-surface-border flex flex-wrap items-center justify-between gap-3 no-print">
            <p className="text-[11.5px] text-ink-muted max-w-sm">
              Calculated strictly from actual delivered quantities. Missed and skipped deliveries are excluded.
            </p>
            <div className="flex items-center gap-2">
              {!portalMode && (
                <a
                  href={buildWhatsAppUrl(
                    customer.whatsappNumber,
                    `Invoice ${invoice.invoiceNumber} from ${business.name}: Total ${formatINR(invoice.totalAmountPaise)}, Balance Due ${formatINR(invoice.balancePaise)}. Due ${formatDateDDMMMYYYY(invoice.dueDate)}.`
                  )}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Button variant="outline" size="sm">
                    <MessageCircle className="h-3.5 w-3.5" /> Share WhatsApp
                  </Button>
                </a>
              )}
              <Button size="sm" onClick={() => downloadInvoicePdf(invoice, customer, business)}>
                <Download className="h-3.5 w-3.5" /> Download PDF
              </Button>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
};
