import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Navigation, RefreshCw, Truck } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import {
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  Modal,
  PageHeader,
  Select,
  Textarea,
} from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  addDaysToDateKey,
  buildMapsUrl,
  formatDateDDMMMYYYY,
  formatINR,
  formatLitres,
  formatTime12h,
} from '@/lib/formatting';
import type { DeliveryRecord } from '@/types/domain';

export const DeliveriesPage: React.FC = () => {
  const { db, todayIST, generateDeliveriesForDate, updateDelivery } = useApp();
  const [selectedDate, setSelectedDate] = useState(todayIST);
  const [productFilter, setProductFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [localityFilter, setLocalityFilter] = useState('all');

  // Action dialogs
  const [partialTarget, setPartialTarget] = useState<DeliveryRecord | null>(null);
  const [partialQty, setPartialQty] = useState('0.5');
  const [partialNote, setPartialNote] = useState('');

  const [missedTarget, setMissedTarget] = useState<DeliveryRecord | null>(null);
  const [missedReason, setMissedReason] = useState('');

  const customerMap = useMemo(() => new Map(db.customers.map((c) => [c.id, c])), [db.customers]);
  const productMap = useMemo(() => new Map(db.products.map((p) => [p.id, p])), [db.products]);
  const localities = useMemo(
    () => Array.from(new Set(db.customers.map((c) => c.locality))).sort(),
    [db.customers]
  );

  const list = useMemo(() => {
    return db.deliveryRecords
      .filter((d) => {
        if (d.deliveryDate !== selectedDate) return false;
        if (productFilter !== 'all' && d.productId !== productFilter) return false;
        if (statusFilter !== 'all' && d.status !== statusFilter) return false;
        if (localityFilter !== 'all') {
          const c = customerMap.get(d.customerId);
          if (c?.locality !== localityFilter) return false;
        }
        return true;
      })
      .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
  }, [db.deliveryRecords, selectedDate, productFilter, statusFilter, localityFilter, customerMap]);

  const totals = useMemo(() => {
    const expected = list.reduce((s, d) => s + d.expectedQuantity, 0);
    const delivered = list
      .filter((d) => d.status === 'delivered' || d.status === 'partial')
      .reduce((s, d) => s + d.deliveredQuantity, 0);
    return { expected, delivered };
  }, [list]);

  const handlePartialSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partialTarget) return;
    const ok = updateDelivery({
      deliveryId: partialTarget.id,
      newStatus: 'partial',
      deliveredQuantity: Number(partialQty),
      remarks: partialNote,
    });
    if (ok) {
      setPartialTarget(null);
      setPartialNote('');
    }
  };

  const handleMissedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!missedTarget || !missedReason.trim()) return;
    const ok = updateDelivery({
      deliveryId: missedTarget.id,
      newStatus: 'missed',
      missedReason: missedReason.trim(),
    });
    if (ok) {
      setMissedTarget(null);
      setMissedReason('');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Daily Deliveries"
        subtitle={`${formatDateDDMMMYYYY(selectedDate)} · Expected ${formatLitres(totals.expected)} · Delivered ${formatLitres(totals.delivered)}`}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => generateDeliveriesForDate(selectedDate)}
            >
              <RefreshCw className="h-3.5 w-3.5" /> Generate / sync date
            </Button>
            <Link to="/admin/calendar">
              <Button variant="outline" size="sm">Calendar view</Button>
            </Link>
          </>
        }
      />

      {/* Filter bar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-center">
          <div className="flex gap-1.5 lg:col-span-2">
            <Button
              size="sm"
              variant={selectedDate === todayIST ? 'primary' : 'outline'}
              onClick={() => setSelectedDate(todayIST)}
            >
              Today
            </Button>
            <Button
              size="sm"
              variant={selectedDate === addDaysToDateKey(todayIST, 1) ? 'primary' : 'outline'}
              onClick={() => setSelectedDate(addDaysToDateKey(todayIST, 1))}
            >
              Tomorrow
            </Button>
            <Input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="h-8 text-[12.5px]"
            />
          </div>
          <Select value={productFilter} onChange={(e) => setProductFilter(e.target.value)} className="h-9">
            <option value="all">All products</option>
            {db.products.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </Select>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-9">
            <option value="all">All statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="out_for_delivery">Out for delivery</option>
            <option value="delivered">Delivered</option>
            <option value="partial">Partial</option>
            <option value="missed">Missed</option>
            <option value="customer_skipped">Skipped</option>
          </Select>
          <Select value={localityFilter} onChange={(e) => setLocalityFilter(e.target.value)} className="h-9 lg:col-span-2">
            <option value="all">All localities</option>
            {localities.map((loc) => (
              <option key={loc} value={loc}>{loc}</option>
            ))}
          </Select>
        </div>
      </Card>

      {list.length === 0 ? (
        <EmptyState
          icon={<Truck className="h-5 w-5" />}
          title={`No deliveries scheduled for ${formatDateDDMMMYYYY(selectedDate)}`}
          description="Click Generate / sync date to build deterministic delivery records from active subscriptions (duplicates are prevented)."
          action={
            <Button size="sm" onClick={() => generateDeliveriesForDate(selectedDate)}>
              Generate deliveries
            </Button>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {list.map((del) => {
            const customer = customerMap.get(del.customerId);
            const product = productMap.get(del.productId);
            const openForAction = del.status === 'scheduled' || del.status === 'out_for_delivery';

            return (
              <Card key={del.id} className="p-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-[70px] shrink-0 pt-0.5">
                      <p className="text-[13.5px] font-semibold tabular-nums text-ink">
                        {formatTime12h(del.scheduledTime)}
                      </p>
                      <p className="text-[11px] text-ink-muted">{product?.name.split(' ')[0]}</p>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link
                          to={`/admin/customers/${del.customerId}`}
                          className="text-[15px] font-medium text-ink hover:text-forest"
                        >
                          {customer?.name ?? 'Customer'}
                        </Link>
                        <StatusBadge status={del.status} />
                        {del.needsReconciliation && (
                          <StatusBadge status="overdue" label="Needs reconciliation" />
                        )}
                      </div>
                      <p className="text-[13px] text-ink-secondary mt-0.5">
                        {product?.name} · Expected{' '}
                        <span className="font-medium text-ink tabular-nums">
                          {formatLitres(del.expectedQuantity)}
                        </span>
                        {del.deliveredQuantity > 0 && (
                          <>
                            {' '}· Actual{' '}
                            <span className="font-medium text-forest tabular-nums">
                              {formatLitres(del.deliveredQuantity)}
                            </span>
                          </>
                        )}
                        {' '}· {customer?.address}, {customer?.locality}
                      </p>
                      {(del.missedReason || del.remarks) && (
                        <p className="text-[12px] text-ink-muted mt-1">
                          {del.missedReason ? `Missed reason: ${del.missedReason}` : `Note: ${del.remarks}`}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* One-tap owner actions */}
                  <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                    {customer && (
                      <a
                        href={buildMapsUrl(customer)}
                        target="_blank"
                        rel="noreferrer"
                        className="h-9 px-2.5 rounded-control border border-surface-border inline-flex items-center gap-1.5 text-[12.5px] text-ink-secondary hover:text-forest hover:bg-sage-light/60"
                      >
                        <Navigation className="h-3.5 w-3.5" /> Map
                      </a>
                    )}
                    {openForAction ? (
                      <>
                        {del.status === 'scheduled' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateDelivery({ deliveryId: del.id, newStatus: 'out_for_delivery' })}
                          >
                            On way
                          </Button>
                        )}
                        <Button
                          size="sm"
                          onClick={() =>
                            updateDelivery({
                              deliveryId: del.id,
                              newStatus: 'delivered',
                              deliveredQuantity: del.expectedQuantity,
                            })
                          }
                        >
                          <Check className="h-3.5 w-3.5" /> Delivered
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setPartialTarget(del);
                            setPartialQty(String(Math.max(0.5, del.expectedQuantity - 0.5)));
                          }}
                        >
                          Partial
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateDelivery({ deliveryId: del.id, newStatus: 'customer_skipped' })}
                        >
                          Skip
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-status-error hover:bg-status-error-bg"
                          onClick={() => setMissedTarget(del)}
                        >
                          Missed
                        </Button>
                      </>
                    ) : (
                      <div className="text-right">
                        <p className="text-[13.5px] font-semibold tabular-nums text-ink">
                          {formatINR(del.totalAmountPaise)}
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          {del.totalAmountPaise === 0 ? 'Not billed' : `${formatINR(del.pricePerUnitPaise)}/${del.unit}`}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Partial Delivery Modal */}
      <Modal
        open={Boolean(partialTarget)}
        onClose={() => setPartialTarget(null)}
        title="Record partial delivery"
        subtitle="Customer is billed strictly for the actual quantity delivered."
        size="sm"
      >
        <form onSubmit={handlePartialSubmit} className="space-y-4">
          <p className="text-[13px] text-ink-secondary">
            Expected: <strong className="text-ink">{partialTarget ? formatLitres(partialTarget.expectedQuantity) : ''}</strong>
          </p>
          <div>
            <Label>Actual delivered quantity (litres)</Label>
            <Input
              type="number"
              step="0.25"
              min="0.25"
              max={partialTarget ? partialTarget.expectedQuantity - 0.01 : undefined}
              value={partialQty}
              onChange={(e) => setPartialQty(e.target.value)}
              required
            />
          </div>
          <div>
            <Label>Remarks</Label>
            <Textarea placeholder="Short supply / customer requested less" value={partialNote} onChange={(e) => setPartialNote(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPartialTarget(null)}>Cancel</Button>
            <Button type="submit">Save partial delivery</Button>
          </div>
        </form>
      </Modal>

      {/* Missed Delivery Modal (reason REQUIRED) */}
      <Modal
        open={Boolean(missedTarget)}
        onClose={() => setMissedTarget(null)}
        title="Mark delivery missed"
        subtitle="Missed deliveries are never charged to the customer. A reason is required."
        size="sm"
      >
        <form onSubmit={handleMissedSubmit} className="space-y-4">
          <div>
            <Label>Reason for missed delivery *</Label>
            <Textarea
              placeholder="e.g. Gate locked, vehicle breakdown, stock shortage..."
              value={missedReason}
              onChange={(e) => setMissedReason(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setMissedTarget(null)}>Cancel</Button>
            <Button type="submit" variant="danger">Confirm missed</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
