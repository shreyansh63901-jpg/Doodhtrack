import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { GitBranch, Pause, Play, Plus, Square } from 'lucide-react';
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
} from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  formatDateDDMMMYYYY,
  formatDaysShort,
  formatINR,
  formatLitres,
  formatTime12h,
} from '@/lib/formatting';
import type { DayOfWeek, ReminderIntervalMinutes, Subscription } from '@/types/domain';

const ALL_DAYS: DayOfWeek[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export const SubscriptionsPage: React.FC = () => {
  const {
    db,
    todayIST,
    createSubscription,
    pauseSubscription,
    resumeSubscription,
    endSubscription,
    editSubscriptionVersioned,
  } = useApp();

  const [statusFilter, setStatusFilter] = useState<'active' | 'all' | 'paused' | 'superseded'>('active');
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Subscription | null>(null);

  // Create form state
  const [customerId, setCustomerId] = useState(db.customers[0]?.id ?? '');
  const [productId, setProductId] = useState(db.products[0]?.id ?? '');
  const [quantity, setQuantity] = useState('1');
  const [deliveryTime, setDeliveryTime] = useState('06:30');
  const [deliveryDays, setDeliveryDays] = useState<DayOfWeek[]>(ALL_DAYS);
  const [effectiveFrom, setEffectiveFrom] = useState(todayIST);
  const [reminderMins, setReminderMins] = useState<ReminderIntervalMinutes>(15);

  // Versioned edit state
  const [editQty, setEditQty] = useState('1');
  const [editDate, setEditDate] = useState(todayIST);
  const [editTime, setEditTime] = useState('06:30');

  const filtered = useMemo(() => {
    return db.subscriptions
      .filter((s) => (statusFilter === 'all' ? true : s.status === statusFilter))
      .sort((a, b) => a.deliveryTime.localeCompare(b.deliveryTime));
  }, [db.subscriptions, statusFilter]);

  const customerMap = useMemo(() => new Map(db.customers.map((c) => [c.id, c])), [db.customers]);
  const productMap = useMemo(() => new Map(db.products.map((p) => [p.id, p])), [db.products]);

  const toggleDay = (d: DayOfWeek) => {
    setDeliveryDays((prev) =>
      prev.includes(d) ? (prev.length > 1 ? prev.filter((x) => x !== d) : prev) : [...prev, d]
    );
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId || !productId || Number(quantity) <= 0) return;
    createSubscription({
      customerId,
      productId,
      quantity: Number(quantity),
      deliveryTime,
      deliveryDays,
      effectiveFrom,
      notificationMinutesBefore: reminderMins,
    });
    setCreateOpen(false);
  };

  const handleVersionedEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget || Number(editQty) <= 0) return;
    editSubscriptionVersioned(editTarget.id, Number(editQty), editDate, editTime);
    setEditTarget(null);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Subscriptions"
        subtitle="Effective-dated recurring delivery plans. Editing creates a new linked version while preserving history."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> New subscription
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        {(['active', 'paused', 'superseded', 'all'] as const).map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 rounded-control text-[13px] font-medium border transition-colors capitalize ${
              statusFilter === st
                ? 'bg-forest text-white border-forest'
                : 'bg-surface text-ink-secondary border-surface-border hover:text-ink'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No subscriptions in this view"
          description="Create a recurring Cow or Buffalo milk subscription for a customer."
          action={<Button size="sm" onClick={() => setCreateOpen(true)}>New subscription</Button>}
        />
      ) : (
        <Card className="divide-y divide-surface-border">
          {filtered.map((s) => {
            const customer = customerMap.get(s.customerId);
            const product = productMap.get(s.productId);
            return (
              <div
                key={s.id}
                className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-surface-canvas/50"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Link
                      to={`/admin/customers/${s.customerId}`}
                      className="text-[14.5px] font-medium text-ink hover:text-forest"
                    >
                      {customer?.name ?? 'Customer'}
                    </Link>
                    <span className="text-ink-muted">·</span>
                    <span className="text-[13.5px] font-medium text-forest">
                      {product?.name ?? 'Milk'} ({formatLitres(s.quantity)})
                    </span>
                    <StatusBadge status={s.status} />
                    <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-surface-subtle text-ink-secondary">
                      v{s.version}
                    </span>
                  </div>
                  <p className="text-[12.5px] text-ink-secondary mt-1">
                    {formatTime12h(s.deliveryTime)} · {formatDaysShort(s.deliveryDays)} ·{' '}
                    <span className="tabular-nums">{formatINR(s.pricePerUnitPaise)}/{s.unit}</span> ·
                    Effective {formatDateDDMMMYYYY(s.effectiveFrom)}
                    {s.effectiveTo ? ` to ${formatDateDDMMMYYYY(s.effectiveTo)}` : ' onwards'}
                  </p>
                  {s.previousSubscriptionId && (
                    <p className="text-[11.5px] text-ink-muted mt-0.5 inline-flex items-center gap-1">
                      <GitBranch className="h-3 w-3" /> Linked to prior version {s.previousSubscriptionId}
                    </p>
                  )}
                </div>

                {s.status !== 'superseded' && s.status !== 'ended' && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditTarget(s);
                        setEditQty(String(s.quantity));
                        setEditDate(todayIST);
                        setEditTime(s.deliveryTime);
                      }}
                    >
                      Edit (new version)
                    </Button>
                    {s.status === 'active' ? (
                      <Button variant="outline" size="sm" onClick={() => pauseSubscription(s.id)}>
                        <Pause className="h-3.5 w-3.5" /> Pause
                      </Button>
                    ) : (
                      <Button variant="secondary" size="sm" onClick={() => resumeSubscription(s.id)}>
                        <Play className="h-3.5 w-3.5" /> Resume
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" onClick={() => endSubscription(s.id)}>
                      <Square className="h-3 w-3" /> End
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </Card>
      )}

      {/* Create Subscription Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create subscription" size="md">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Label>Customer</Label>
              <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                {db.customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({c.locality})</option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Product</Label>
              <Select value={productId} onChange={(e) => setProductId(e.target.value)}>
                {db.products.filter((p) => p.active).map((p) => (
                  <option key={p.id} value={p.id}>{p.name} — {formatINR(p.currentPricePaise)}/{p.unit}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Quantity (litres)</Label>
              <Input type="number" step="0.5" min="0.5" value={quantity} onChange={(e) => setQuantity(e.target.value)} required />
            </div>
            <div>
              <Label>Delivery time (IST)</Label>
              <Input type="time" value={deliveryTime} onChange={(e) => setDeliveryTime(e.target.value)} required />
            </div>
            <div>
              <Label>Effective from</Label>
              <Input type="date" value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} required />
            </div>
            <div className="sm:col-span-2">
              <Label>Delivery days</Label>
              <div className="flex flex-wrap gap-1.5">
                {ALL_DAYS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(d)}
                    className={`px-2.5 py-1.5 rounded-control text-[12px] font-medium capitalize border transition-colors ${
                      deliveryDays.includes(d)
                        ? 'bg-sage-light border-forest/30 text-forest'
                        : 'bg-surface border-surface-border text-ink-secondary'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <Label>Reminder before delivery</Label>
              <Select
                value={String(reminderMins)}
                onChange={(e) => setReminderMins(Number(e.target.value) as ReminderIntervalMinutes)}
              >
                <option value="5">5 minutes before</option>
                <option value="10">10 minutes before</option>
                <option value="15">15 minutes before (default)</option>
                <option value="30">30 minutes before</option>
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-surface-border">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Create subscription</Button>
          </div>
        </form>
      </Modal>

      {/* Versioned Edit Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={`Edit subscription — v${(editTarget?.version ?? 1) + 1}`}
        subtitle="The existing version is marked superseded with effectiveTo set to the prior day."
        size="sm"
      >
        <form onSubmit={handleVersionedEdit} className="space-y-4">
          <div>
            <Label>New quantity (litres)</Label>
            <Input type="number" step="0.5" min="0.5" value={editQty} onChange={(e) => setEditQty(e.target.value)} required />
          </div>
          <div>
            <Label>Delivery time (IST)</Label>
            <Input type="time" value={editTime} onChange={(e) => setEditTime(e.target.value)} required />
          </div>
          <div>
            <Label>Effective from</Label>
            <Input type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} required />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button type="submit">Create v{(editTarget?.version ?? 1) + 1}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
