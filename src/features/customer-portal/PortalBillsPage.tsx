import React from 'react';
import { Link } from 'react-router-dom';
import { Download, FileText } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import { Button, Card, EmptyState, PageHeader } from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatDateDDMMMYYYY, formatINR, formatMonthLabel } from '@/lib/formatting';
import { downloadInvoicePdf } from '@/services/pdf/invoicePdf';

export const PortalBillsPage: React.FC = () => {
  const { db, business, currentUser } = useApp();
  const customerId = currentUser?.customerId ?? '';
  const customer = db.customers.find((c) => c.id === customerId);
  const invoices = db.invoices
    .filter((i) => i.customerId === customerId)
    .sort((a, b) => b.billingPeriod.localeCompare(a.billingPeriod));

  return (
    <div className="space-y-4">
      <PageHeader title="Monthly Bills" subtitle="Calculated from actual delivered litres only." />

      {invoices.length === 0 ? (
        <EmptyState icon={<FileText className="h-5 w-5" />} title="No bills issued yet" description="Your monthly invoices appear here at the end of each billing cycle." />
      ) : (
        <div className="space-y-3">
          {invoices.map((inv) => (
            <Card key={inv.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Link to={`/portal/bills/${inv.id}`} className="text-[15px] font-semibold text-ink hover:text-forest">
                    {formatMonthLabel(inv.billingPeriod)}
                  </Link>
                  <StatusBadge status={inv.status} />
                </div>
                <p className="text-[12.5px] text-ink-secondary mt-0.5">
                  {inv.invoiceNumber} · Due {formatDateDDMMMYYYY(inv.dueDate)}
                </p>
                <p className="text-[12px] text-ink-muted mt-0.5 tabular-nums">
                  Total {formatINR(inv.totalAmountPaise)} · Paid {formatINR(inv.paymentsAppliedPaise)}
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <p className="text-[16px] font-semibold tabular-nums text-ink">
                  {formatINR(inv.balancePaise)}
                </p>
                {customer && (
                  <Button variant="outline" size="icon" onClick={() => downloadInvoicePdf(inv, customer, business)} title="Download PDF">
                    <Download className="h-4 w-4" />
                  </Button>
                )}
                <Link to={`/portal/bills/${inv.id}`}>
                  <Button variant="secondary" size="sm">View</Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
