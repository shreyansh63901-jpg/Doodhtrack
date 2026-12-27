import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Download, FileText, Lock, MessageCircle } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import {
  Button,
  Card,
  EmptyState,
  PageHeader,
  Select,
  Tabs,
} from '@/components/ui/primitives';
import { MetricCell, StatusBadge } from '@/components/ui/StatusBadge';
import {
  buildWhatsAppUrl,
  exportToCsv,
  formatDateDDMMMYYYY,
  formatINR,
  formatLitres,
  formatMonthLabel,
} from '@/lib/formatting';
import { buildMonthlyInvoicePreview } from '@/services/domain/engine';
import { downloadInvoicePdf } from '@/services/pdf/invoicePdf';

export const BillingPage: React.FC = () => {
  const { db, business, issueInvoiceForCustomer, issueAllInvoicesForMonth } = useApp();
  const [tab, setTab] = useState<'issued' | 'preview'>('issued');
  const [periodFilter, setPeriodFilter] = useState('2026-11');
  const [previewPeriod, setPreviewPeriod] = useState('2026-12');

  const customerMap = useMemo(() => new Map(db.customers.map((c) => [c.id, c])), [db.customers]);

  const issuedInvoices = useMemo(
    () =>
      db.invoices
        .filter((i) => (periodFilter === 'all' ? true : i.billingPeriod === periodFilter))
        .sort((a, b) => b.billingPeriod.localeCompare(a.billingPeriod) || a.invoiceNumber.localeCompare(b.invoiceNumber)),
    [db.invoices, periodFilter]
  );

  const previews = useMemo(() => {
    return db.customers
      .map((c) => {
        const alreadyIssued = db.invoices.some((i) => i.customerId === c.id && i.billingPeriod === previewPeriod);
        const p = buildMonthlyInvoicePreview(db, business.id, c.id, previewPeriod);
        return { customer: c, alreadyIssued, preview: p };
      })
      .filter((row) => !row.alreadyIssued && (row.preview.currentChargesPaise > 0 || row.preview.unresolvedDeliveries.length > 0));
  }, [db, business.id, previewPeriod]);

  const summary = useMemo(() => {
    const billed = issuedInvoices.reduce((s, i) => s + i.totalAmountPaise, 0);
    const collected = issuedInvoices.reduce((s, i) => s + i.paymentsAppliedPaise, 0);
    const due = issuedInvoices.reduce((s, i) => s + Math.max(0, i.balancePaise), 0);
    const overdue = issuedInvoices.filter((i) => i.status === 'overdue').length;
    return { billed, collected, due, overdue };
  }, [issuedInvoices]);

  const handleExportCsv = () => {
    exportToCsv(
      `doodhtrack-invoices-${periodFilter}.csv`,
      ['Invoice No', 'Customer', 'Period', 'Current Charges (INR)', 'Previous Balance (INR)', 'Paid (INR)', 'Balance Due (INR)', 'Status', 'Due Date'],
      issuedInvoices.map((i) => [
        i.invoiceNumber,
        customerMap.get(i.customerId)?.name ?? '',
        i.billingPeriod,
        (i.currentChargesPaise / 100).toFixed(2),
        (i.previousBalancePaise / 100).toFixed(2),
        (i.paymentsAppliedPaise / 100).toFixed(2),
        (i.balancePaise / 100).toFixed(2),
        i.status,
        i.dueDate,
      ])
    );
  };

  const totalUnresolved = previews.reduce((s, r) => s + r.preview.unresolvedDeliveries.length, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Monthly Billing"
        subtitle="Bills calculate strictly from actual delivered quantities using preserved historical rates."
        actions={
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="h-3.5 w-3.5" /> Export CSV
          </Button>
        }
      />

      <Tabs
        activeTab={tab}
        onChange={(v) => setTab(v as 'issued' | 'preview')}
        tabs={[
          { id: 'issued', label: 'Issued invoices', count: db.invoices.length },
          { id: 'preview', label: 'Preview & generate', count: previews.length },
        ]}
      />

      {tab === 'issued' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <MetricCell label="Total billed" value={formatINR(summary.billed)} />
            <MetricCell label="Collected" value={formatINR(summary.collected)} tone="forest" />
            <MetricCell label="Balance due" value={formatINR(summary.due)} tone={summary.due > 0 ? 'error' : 'default'} />
            <MetricCell label="Overdue bills" value={summary.overdue} tone={summary.overdue > 0 ? 'warning' : 'default'} />
          </div>

          <div className="flex items-center gap-3">
            <Select value={periodFilter} onChange={(e) => setPeriodFilter(e.target.value)} className="w-48">
              <option value="all">All months</option>
              <option value="2026-12">Dec 2026</option>
              <option value="2026-11">Nov 2026</option>
            </Select>
          </div>

          {issuedInvoices.length === 0 ? (
            <EmptyState
              icon={<FileText className="h-5 w-5" />}
              title="No invoices issued for this period"
              description="Switch to Preview & generate to review actual deliveries and issue locked monthly bills."
            />
          ) : (
            <Card className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13.5px]">
                <thead>
                  <tr className="border-b border-surface-border bg-surface-subtle/60 text-[11.5px] font-medium uppercase tracking-wider text-ink-secondary">
                    <th className="py-3 px-4">Invoice</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4 text-right">Paid</th>
                    <th className="py-3 px-4 text-right">Balance</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {issuedInvoices.map((inv) => {
                    const c = customerMap.get(inv.customerId);
                    return (
                      <tr key={inv.id} className="hover:bg-surface-canvas/50">
                        <td className="py-3 px-4">
                          <Link to={`/admin/billing/${inv.id}`} className="font-medium text-ink hover:text-forest inline-flex items-center gap-1.5">
                            {inv.invoiceNumber}
                            {inv.locked && <Lock className="h-3 w-3 text-ink-muted" />}
                          </Link>
                          <p className="text-[11.5px] text-ink-muted">{formatMonthLabel(inv.billingPeriod)}</p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-ink">{c?.name}</p>
                          <p className="text-[11.5px] text-ink-muted">Due {formatDateDDMMMYYYY(inv.dueDate)}</p>
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums font-medium">{formatINR(inv.totalAmountPaise)}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-status-success">{formatINR(inv.paymentsAppliedPaise)}</td>
                        <td className="py-3 px-4 text-right tabular-nums font-semibold">{formatINR(inv.balancePaise)}</td>
                        <td className="py-3 px-4"><StatusBadge status={inv.status} /></td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            {c && (
                              <Button
                                variant="outline"
                                size="icon"
                                title="Download PDF"
                                onClick={() => downloadInvoicePdf(inv, c, business)}
                              >
                                <Download className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            {c && (
                              <a
                                href={buildWhatsAppUrl(
                                  c.whatsappNumber,
                                  `Hi ${c.name}, your ${formatMonthLabel(inv.billingPeriod)} milk bill (${inv.invoiceNumber}) from ${business.name} is ${formatINR(inv.totalAmountPaise)}. Balance due: ${formatINR(inv.balancePaise)}. Due date: ${formatDateDDMMMYYYY(inv.dueDate)}.`
                                )}
                                target="_blank"
                                rel="noreferrer"
                                className="h-9 w-9 rounded-control border border-surface-border flex items-center justify-center text-ink-secondary hover:text-forest hover:bg-sage-light/60"
                                title="Share on WhatsApp"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                              </a>
                            )}
                            <Link to={`/admin/billing/${inv.id}`}>
                              <Button variant="outline" size="sm">View</Button>
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <Select value={previewPeriod} onChange={(e) => setPreviewPeriod(e.target.value)} className="w-48">
              <option value="2026-12">Dec 2026</option>
              <option value="2026-11">Nov 2026</option>
              <option value="2027-01">Jan 2027</option>
            </Select>
            <Button
              size="sm"
              onClick={() => issueAllInvoicesForMonth(previewPeriod, false)}
              disabled={previews.length === 0}
            >
              <Lock className="h-3.5 w-3.5" /> Issue resolved bills
            </Button>
          </div>

          {totalUnresolved > 0 && (
            <div className="p-3.5 rounded-card bg-status-warning-bg border border-status-warning/25 flex items-start gap-2.5 text-[13px]">
              <AlertTriangle className="h-4 w-4 text-status-warning shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-status-warning">
                  {totalUnresolved} unresolved delivery record{totalUnresolved > 1 ? 's' : ''} in {formatMonthLabel(previewPeriod)}
                </p>
                <p className="text-ink-secondary mt-0.5">
                  Scheduled or in-transit deliveries must be marked Delivered, Partial, Missed, or Skipped before issuing final locked invoices.
                </p>
              </div>
            </div>
          )}

          {previews.length === 0 ? (
            <EmptyState
              title={`All invoices for ${formatMonthLabel(previewPeriod)} are issued`}
              description="No unbilled deliveries found for this billing month."
            />
          ) : (
            <Card className="divide-y divide-surface-border">
              {previews.map(({ customer, preview }) => (
                <div key={customer.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-[14.5px] font-medium text-ink">{customer.name}</p>
                      {preview.unresolvedDeliveries.length > 0 && (
                        <StatusBadge
                          status="pending"
                          label={`${preview.unresolvedDeliveries.length} unresolved`}
                        />
                      )}
                    </div>
                    <p className="text-[12.5px] text-ink-secondary">
                      {preview.items
                        .map((i) => `${i.productName}: ${formatLitres(i.deliveredQuantity)} × ${formatINR(i.pricePerUnitPaise)}`)
                        .join(' · ')}
                    </p>
                    {preview.previousBalancePaise > 0 && (
                      <p className="text-[12px] text-status-error">
                        Includes carried-forward balance: {formatINR(preview.previousBalancePaise)}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <p className="text-[16px] font-semibold tabular-nums text-ink">
                      {formatINR(preview.totalAmountPaise)}
                    </p>
                    <Button
                      size="sm"
                      variant={preview.unresolvedDeliveries.length > 0 ? 'outline' : 'primary'}
                      onClick={() => issueInvoiceForCustomer(customer.id, previewPeriod, false)}
                    >
                      Issue & lock
                    </Button>
                  </div>
                </div>
              ))}
            </Card>
          )}
        </div>
      )}
    </div>
  );
};
