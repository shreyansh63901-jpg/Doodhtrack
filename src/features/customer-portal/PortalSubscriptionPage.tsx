import React from 'react';
import { Link } from 'react-router-dom';
import { GitPullRequest, Info } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import { Button, Card, EmptyState, PageHeader } from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  formatDateDDMMMYYYY,
  formatDaysShort,
  formatINR,
  formatLitres,
  formatTime12h,
} from '@/lib/formatting';

export const PortalSubscriptionPage: React.FC = () => {
  const { db, currentUser } = useApp();
  const customerId = currentUser?.customerId ?? '';
  const subs = db.subscriptions
    .filter((s) => s.customerId === customerId && s.status !== 'superseded')
    .sort((a, b) => a.deliveryTime.localeCompare(b.deliveryTime));

  const productName = (id: string) => db.products.find((p) => p.id === id)?.name ?? 'Milk';

  return (
    <div className="space-y-4">
      <PageHeader
        title="My Subscriptions"
        subtitle="Your recurring doorstep milk delivery schedule."
      />

      <div className="p-3.5 rounded-control bg-sage-light/70 border border-forest/15 flex items-start gap-2.5 text-[12.5px] text-ink-secondary">
        <Info className="h-4 w-4 text-forest shrink-0 mt-0.5" />
        <span>
          To change your daily quantity, switch milk type, or pause deliveries, submit a change request. Your dairy supplier reviews and approves requests before updating your schedule.
        </span>
      </div>

      {subs.length === 0 ? (
        <EmptyState title="No active subscriptions" description="Contact your milk supplier to set up a recurring delivery plan." />
      ) : (
        <div className="space-y-3">
          {subs.map((s) => (
            <Card key={s.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-[15.5px] font-semibold text-ink">{productName(s.productId)}</p>
                  <StatusBadge status={s.status} />
                </div>
                <p className="text-[13.5px] text-ink mt-1">
                  <strong className="tabular-nums">{formatLitres(s.quantity)}</strong> · {formatTime12h(s.deliveryTime)} · {formatDaysShort(s.deliveryDays)}
                </p>
                <p className="text-[12px] text-ink-muted mt-0.5 tabular-nums">
                  {formatINR(s.pricePerUnitPaise)}/{s.unit} · Active since {formatDateDDMMMYYYY(s.effectiveFrom)} · Plan v{s.version}
                </p>
              </div>
              <Link to={`/portal/requests?sub=${s.id}`}>
                <Button variant="outline" size="sm">
                  <GitPullRequest className="h-3.5 w-3.5" /> Request change
                </Button>
              </Link>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
