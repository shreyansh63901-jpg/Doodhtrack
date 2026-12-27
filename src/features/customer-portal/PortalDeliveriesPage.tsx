import React, { useMemo, useState } from 'react';
import { Flag } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import {
  Button,
  Card,
  EmptyState,
  Label,
  Modal,
  PageHeader,
  Select,
  Textarea,
} from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatDateDDMMMYYYY, formatLitres, formatTime12h } from '@/lib/formatting';
import type { DeliveryRecord } from '@/types/domain';

export const PortalDeliveriesPage: React.FC = () => {
  const { db, currentUser, submitChangeRequest } = useApp();
  const customerId = currentUser?.customerId ?? '';
  const [month, setMonth] = useState('2026-12');
  const [productFilter, setProductFilter] = useState('all');
  const [disputeTarget, setDisputeTarget] = useState<DeliveryRecord | null>(null);
  const [disputeNote, setDisputeNote] = useState('');

  const records = useMemo(
    () =>
      db.deliveryRecords
        .filter(
          (d) =>
            d.customerId === customerId &&
            (month === 'all' ? true : d.deliveryDate.startsWith(month)) &&
            (productFilter === 'all' ? true : d.productId === productFilter)
        )
        .sort((a, b) => b.deliveryDate.localeCompare(a.deliveryDate)),
    [db.deliveryRecords, customerId, month, productFilter]
  );

  const productName = (id: string) => db.products.find((p) => p.id === id)?.name ?? 'Milk';

  const handleReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!disputeTarget || !disputeNote.trim()) return;
    submitChangeRequest({
      customerId,
      subscriptionId: disputeTarget.subscriptionId,
      deliveryId: disputeTarget.id,
      changeType: 'delivery_dispute',
      requestedEffectiveDate: disputeTarget.deliveryDate,
      customerNote: `Issue reported for ${formatDateDDMMMYYYY(disputeTarget.deliveryDate)}: ${disputeNote.trim()}`,
    });
    setDisputeTarget(null);
    setDisputeNote('');
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Delivery History" subtitle="Every recorded doorstep drop with actual delivered quantities." />

      <div className="flex gap-2.5">
        <Select value={month} onChange={(e) => setMonth(e.target.value)} className="flex-1">
          <option value="2026-12">December 2026</option>
          <option value="2026-11">November 2026</option>
          <option value="all">All months</option>
        </Select>
        <Select value={productFilter} onChange={(e) => setProductFilter(e.target.value)} className="flex-1">
          <option value="all">All products</option>
          {db.products.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </Select>
      </div>

      {records.length === 0 ? (
        <EmptyState title="No deliveries found" description="Try switching the month or product filter." />
      ) : (
        <Card className="divide-y divide-surface-border">
          {records.map((d) => (
            <div key={d.id} className="p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[14px] font-medium text-ink">
                  {formatDateDDMMMYYYY(d.deliveryDate)} · {productName(d.productId)}
                </p>
                <p className="text-[12.5px] text-ink-secondary tabular-nums mt-0.5">
                  {formatTime12h(d.scheduledTime)} · Expected {formatLitres(d.expectedQuantity)} · Delivered{' '}
                  <strong className="text-ink">{formatLitres(d.deliveredQuantity)}</strong>
                </p>
                {d.missedReason && <p className="text-[11.5px] text-status-error mt-0.5">{d.missedReason}</p>}
              </div>
              <div className="flex flex-col items-end gap-1.5 shrink-0">
                <StatusBadge status={d.status} />
                {(d.status === 'delivered' || d.status === 'partial' || d.status === 'missed') && (
                  <button
                    onClick={() => setDisputeTarget(d)}
                    className="text-[11px] text-ink-muted hover:text-status-error inline-flex items-center gap-1"
                  >
                    <Flag className="h-3 w-3" /> Report issue
                  </button>
                )}
              </div>
            </div>
          ))}
        </Card>
      )}

      <Modal
        open={Boolean(disputeTarget)}
        onClose={() => setDisputeTarget(null)}
        title="Report delivery issue"
        subtitle={disputeTarget ? `${formatDateDDMMMYYYY(disputeTarget.deliveryDate)} · ${productName(disputeTarget.productId)}` : ''}
        size="sm"
      >
        <form onSubmit={handleReport} className="space-y-4">
          <div>
            <Label>Describe what happened *</Label>
            <Textarea
              placeholder="e.g. Received 1 L instead of 2 L / milk bag was missing..."
              value={disputeNote}
              onChange={(e) => setDisputeNote(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDisputeTarget(null)}>Cancel</Button>
            <Button type="submit">Submit report</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
