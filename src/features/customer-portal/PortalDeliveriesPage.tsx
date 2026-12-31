import React, { useMemo, useState } from 'react';
import { Flag } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import { useI18n } from '@/app/providers/I18nProvider';
import { MilkCardCalendar } from '@/components/shared/MilkCardCalendar';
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
  const { db, currentUser, todayIST, submitChangeRequest } = useApp();
  const { locale, tr } = useI18n();
  const customerId = currentUser?.customerId ?? '';
  const [month, setMonth] = useState(todayIST.slice(0, 7));
  const [productFilter, setProductFilter] = useState('all');
  const [disputeTarget, setDisputeTarget] = useState<DeliveryRecord | null>(null);
  const [disputeNote, setDisputeNote] = useState('');

  const allCustomerRecords = useMemo(
    () => db.deliveryRecords.filter((d) => d.customerId === customerId),
    [db.deliveryRecords, customerId]
  );

  const records = useMemo(
    () =>
      allCustomerRecords
        .filter(
          (d) =>
            (month === 'all' ? true : d.deliveryDate.startsWith(month)) &&
            (productFilter === 'all' ? true : d.productId === productFilter)
        )
        .sort((a, b) => b.deliveryDate.localeCompare(a.deliveryDate)),
    [allCustomerRecords, month, productFilter]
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
    <div className="space-y-5">
      <PageHeader
        title={tr('milkCard')}
        subtitle={
          locale === 'hi'
            ? 'हर सुबह की डिलीवरी का पूरा मासिक रिकॉर्ड।'
            : 'Every recorded morning drop with actual delivered quantities.'
        }
      />

      {/* Signature Monthly Milk Card Calendar */}
      <MilkCardCalendar
        records={
          productFilter === 'all'
            ? allCustomerRecords
            : allCustomerRecords.filter((d) => d.productId === productFilter)
        }
        products={db.products}
        initialMonth={todayIST.slice(0, 7)}
        todayKey={todayIST}
      />

      <div className="flex flex-col sm:flex-row gap-2.5">
        <Select aria-label="Filter by month" value={month} onChange={(e) => setMonth(e.target.value)} className="flex-1">
          <option value="all">{locale === 'hi' ? 'सभी महीने' : 'All months'}</option>
          <option value={todayIST.slice(0, 7)}>{todayIST.slice(0, 7)}</option>
          <option value="2026-12">December 2026</option>
          <option value="2026-11">November 2026</option>
        </Select>
        <Select aria-label="Filter by milk type" value={productFilter} onChange={(e) => setProductFilter(e.target.value)} className="flex-1">
          <option value="all">{locale === 'hi' ? 'सभी उत्पाद' : 'All products'}</option>
          {db.products.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </Select>
      </div>

      {records.length === 0 ? (
        <EmptyState
          title={locale === 'hi' ? 'कोई डिलीवरी नहीं मिली' : 'No deliveries found'}
          description={
            locale === 'hi'
              ? 'महीना या दूध का प्रकार बदलकर देखें।'
              : 'Try switching the month or product filter.'
          }
        />
      ) : (
        <Card className="divide-y divide-surface-border">
          {records.map((d) => (
            <div key={d.id} className="p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[15px] font-semibold text-ink">
                  {formatDateDDMMMYYYY(d.deliveryDate)} · {productName(d.productId)}
                </p>
                <p className="text-[13px] text-ink-secondary tabular-nums mt-0.5">
                  {formatTime12h(d.scheduledTime)} · Expected {formatLitres(d.expectedQuantity)} · Actual{' '}
                  <strong className="text-ink">{formatLitres(d.deliveredQuantity)}</strong>
                </p>
                {d.missedReason && <p className="text-[12.5px] font-medium text-status-error mt-0.5">{d.missedReason}</p>}
              </div>
              <div className="flex flex-col items-end gap-2 shrink-0">
                <StatusBadge status={d.status} />
                {(d.status === 'delivered' || d.status === 'partial' || d.status === 'missed') && (
                  <button
                    type="button"
                    onClick={() => setDisputeTarget(d)}
                    className="min-h-[36px] px-2 text-[12.5px] font-semibold text-ink-secondary hover:text-status-error inline-flex items-center gap-1"
                  >
                    <Flag className="h-3.5 w-3.5" /> {locale === 'hi' ? 'शिकायत' : 'Report issue'}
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
        title={locale === 'hi' ? 'डिलीवरी समस्या दर्ज करें' : 'Report delivery issue'}
        subtitle={disputeTarget ? `${formatDateDDMMMYYYY(disputeTarget.deliveryDate)} · ${productName(disputeTarget.productId)}` : ''}
        size="sm"
      >
        <form onSubmit={handleReport} className="space-y-4">
          <div>
            <Label htmlFor="dispute-note">{locale === 'hi' ? 'क्या हुआ बताएं *' : 'Describe what happened *'}</Label>
            <Textarea
              id="dispute-note"
              placeholder="e.g. Received 1 L instead of 2 L / milk bag was missing..."
              value={disputeNote}
              onChange={(e) => setDisputeNote(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDisputeTarget(null)}>
              {tr('cancel')}
            </Button>
            <Button type="submit">{locale === 'hi' ? 'रिपोर्ट भेजें' : 'Submit report'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
