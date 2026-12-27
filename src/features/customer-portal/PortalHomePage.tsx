import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, FileText, GitPullRequest } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import { Button, Card } from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  formatDateDDMMMYYYY,
  formatINR,
  formatLitres,
  formatTime12h,
  getISTGreeting,
} from '@/lib/formatting';

export const PortalHomePage: React.FC = () => {
  const { db, currentUser, todayIST } = useApp();
  const customerId = currentUser?.customerId ?? '';
  const customer = db.customers.find((c) => c.id === customerId);

  const info = useMemo(() => {
    const todayDeliveries = db.deliveryRecords
      .filter((d) => d.customerId === customerId && d.deliveryDate === todayIST)
      .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));

    const lastDelivery = db.deliveryRecords
      .filter((d) => d.customerId === customerId && (d.status === 'delivered' || d.status === 'partial'))
      .sort((a, b) => b.deliveryDate.localeCompare(a.deliveryDate))[0];

    const currentMonth = todayIST.slice(0, 7);
    const monthChargesPaise = db.deliveryRecords
      .filter(
        (d) =>
          d.customerId === customerId &&
          d.deliveryDate.startsWith(currentMonth) &&
          (d.status === 'delivered' || d.status === 'partial')
      )
      .reduce((s, d) => s + d.totalAmountPaise, 0);

    const outstandingPaise = db.invoices
      .filter((i) => i.customerId === customerId)
      .reduce((s, i) => s + Math.max(0, i.balancePaise), 0);

    const pendingRequests = db.changeRequests.filter(
      (r) => r.customerId === customerId && r.status === 'pending'
    ).length;

    const nextScheduled = todayDeliveries.find(
      (d) => d.status === 'scheduled' || d.status === 'out_for_delivery'
    );

    return { todayDeliveries, lastDelivery, monthChargesPaise, outstandingPaise, pendingRequests, nextScheduled };
  }, [db, customerId, todayIST]);

  const productName = (id: string) => db.products.find((p) => p.id === id)?.name ?? 'Milk';

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[12.5px] text-ink-muted">{formatDateDDMMMYYYY(todayIST)}</p>
        <h1 className="text-[23px] font-semibold tracking-tight text-ink mt-0.5">
          {getISTGreeting()}, {customer?.name.split(' ')[0] ?? 'Customer'}
        </h1>
      </div>

      {/* Prominent Today's Delivery Card */}
      <Card className="p-5 bg-forest text-white border-forest">
        <p className="text-[11.5px] uppercase tracking-wider text-white/75">Today’s Delivery</p>
        {info.todayDeliveries.length === 0 ? (
          <p className="text-[15px] mt-2 text-white/90">No milk delivery scheduled for today.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {info.todayDeliveries.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between gap-3 bg-white/10 rounded-control px-3.5 py-3"
              >
                <div>
                  <p className="text-[15px] font-semibold">
                    {productName(d.productId)} · {formatLitres(d.deliveredQuantity || d.expectedQuantity)}
                  </p>
                  <p className="text-[12.5px] text-white/80 flex items-center gap-1 mt-0.5">
                    <Clock className="h-3.5 w-3.5" /> Scheduled {formatTime12h(d.scheduledTime)}
                  </p>
                </div>
                <StatusBadge status={d.status} className="bg-white text-forest border-transparent" />
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Summary Grid */}
      <div className="grid grid-cols-2 gap-3">
        <Card className="p-4">
          <p className="text-[12px] text-ink-secondary">This month (so far)</p>
          <p className="text-[21px] font-semibold tabular-nums text-ink mt-1">
            {formatINR(info.monthChargesPaise)}
          </p>
          <p className="text-[11.5px] text-ink-muted mt-0.5">Actual delivered only</p>
        </Card>
        <Card className="p-4">
          <p className="text-[12px] text-ink-secondary">Outstanding balance</p>
          <p
            className={`text-[21px] font-semibold tabular-nums mt-1 ${
              info.outstandingPaise > 0 ? 'text-status-error' : 'text-status-success'
            }`}
          >
            {formatINR(info.outstandingPaise)}
          </p>
          <Link to="/portal/payments" className="text-[11.5px] text-forest font-medium mt-0.5 inline-block hover:underline">
            {info.outstandingPaise > 0 ? 'Submit UPI payment →' : 'All bills paid'}
          </Link>
        </Card>
      </div>

      {/* Quick Info */}
      <Card className="divide-y divide-surface-border">
        <div className="p-4 flex items-center justify-between">
          <div>
            <p className="text-[12px] text-ink-muted">Last delivered</p>
            <p className="text-[14px] font-medium text-ink mt-0.5">
              {info.lastDelivery
                ? `${formatDateDDMMMYYYY(info.lastDelivery.deliveryDate)} · ${formatLitres(info.lastDelivery.deliveredQuantity)} ${productName(info.lastDelivery.productId)}`
                : 'No completed deliveries yet'}
            </p>
          </div>
          <Link to="/portal/deliveries" className="text-[12.5px] font-medium text-forest hover:underline">
            History
          </Link>
        </div>

        <div className="p-4 flex items-center justify-between">
          <div>
            <p className="text-[12px] text-ink-muted">Pending change requests</p>
            <p className="text-[14px] font-medium text-ink mt-0.5">
              {info.pendingRequests === 0 ? 'No pending requests' : `${info.pendingRequests} awaiting owner approval`}
            </p>
          </div>
          <Link to="/portal/requests">
            <Button variant="secondary" size="sm">
              <GitPullRequest className="h-3.5 w-3.5" /> Request change
            </Button>
          </Link>
        </div>

        <Link to="/portal/bills" className="p-4 flex items-center justify-between hover:bg-surface-canvas/60">
          <div className="flex items-center gap-2.5">
            <FileText className="h-4 w-4 text-forest" />
            <span className="text-[14px] font-medium text-ink">View & download monthly bills</span>
          </div>
          <ArrowRight className="h-4 w-4 text-ink-muted" />
        </Link>
      </Card>
    </div>
  );
};
