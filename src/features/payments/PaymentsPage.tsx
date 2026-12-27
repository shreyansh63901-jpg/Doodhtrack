import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Plus, XCircle } from 'lucide-react';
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
  Tabs,
  Textarea,
} from '@/components/ui/primitives';
import { MetricCell, StatusBadge } from '@/components/ui/StatusBadge';
import { formatDateDDMMMYYYY, formatINR } from '@/lib/formatting';
import type { PaymentMethod } from '@/types/domain';

export const PaymentsPage: React.FC = () => {
  const { db, todayIST, addPayment, verifyCustomerPayment } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState('all');
  const [modalOpen, setModalOpen] = useState(searchParams.get('new') === '1');

  const [customerId, setCustomerId] = useState(db.customers[0]?.id ?? '');
  const [amountRupees, setAmountRupees] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('upi');
  const [reference, setReference] = useState('');
  const [paymentDate, setPaymentDate] = useState(todayIST);
  const [notes, setNotes] = useState('');
  const [autoAllocate, setAutoAllocate] = useState(true);

  const customerMap = useMemo(() => new Map(db.customers.map((c) => [c.id, c])), [db.customers]);

  const pendingClaims = db.payments.filter((p) => p.verificationStatus === 'pending');
  const verifiedPayments = db.payments.filter((p) => p.verificationStatus === 'verified');
  const totalCollected = verifiedPayments.reduce((s, p) => s + p.amountPaise, 0);
  const unallocatedCredit = verifiedPayments.reduce((s, p) => s + (p.amountPaise - p.allocatedAmountPaise), 0);

  const filtered = useMemo(() => {
    return db.payments
      .filter((p) => (tab === 'all' ? true : p.verificationStatus === tab))
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
  }, [db.payments, tab]);

  const handleRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId || Number(amountRupees) <= 0) return;
    const ok = addPayment({
      customerId,
      amountRupees: Number(amountRupees),
      method,
      transactionReference: reference,
      paymentDate,
      notes,
      autoAllocate,
    });
    if (ok) {
      setAmountRupees('');
      setReference('');
      setNotes('');
      setModalOpen(false);
      setSearchParams({});
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Payments"
        subtitle="Track cash, UPI, and bank transfers. Customer-submitted UPI claims require owner verification before marking bills paid."
        actions={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> Record payment
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <MetricCell label="Verified collections" value={formatINR(totalCollected)} tone="forest" />
        <MetricCell
          label="Pending UPI claims"
          value={pendingClaims.length}
          tone={pendingClaims.length > 0 ? 'warning' : 'default'}
          hint="Awaiting bank verification"
        />
        <MetricCell label="Unallocated credit" value={formatINR(unallocatedCredit)} hint="Advance / excess balance" />
      </div>

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'all', label: 'All payments', count: db.payments.length },
          { id: 'pending', label: 'Pending verification', count: pendingClaims.length },
          { id: 'verified', label: 'Verified', count: verifiedPayments.length },
        ]}
      />

      {filtered.length === 0 ? (
        <EmptyState title="No payments in this tab" description="Record a cash, UPI, or bank transfer payment received from a customer." />
      ) : (
        <Card className="divide-y divide-surface-border">
          {filtered.map((p) => {
            const customer = customerMap.get(p.customerId);
            const unalloc = p.amountPaise - p.allocatedAmountPaise;
            return (
              <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-[15px] font-semibold tabular-nums text-ink">{formatINR(p.amountPaise)}</p>
                    <span className="text-[11.5px] uppercase font-medium px-1.5 py-0.5 rounded bg-surface-subtle text-ink-secondary">
                      {p.method.replace('_', ' ')}
                    </span>
                    <StatusBadge status={p.verificationStatus} />
                  </div>
                  <p className="text-[13px] text-ink-secondary">
                    <span className="font-medium text-ink">{customer?.name ?? 'Customer'}</span> ·{' '}
                    {formatDateDDMMMYYYY(p.paymentDate)}
                    {p.transactionReference ? ` · Ref: ${p.transactionReference}` : ''}
                  </p>
                  {p.notes && <p className="text-[12px] text-ink-muted">{p.notes}</p>}
                  {p.verificationStatus === 'verified' && (
                    <p className="text-[11.5px] text-ink-muted tabular-nums">
                      Allocated: {formatINR(p.allocatedAmountPaise)}
                      {unalloc > 0 ? ` · Unallocated credit: ${formatINR(unalloc)}` : ''}
                    </p>
                  )}
                </div>

                {p.verificationStatus === 'pending' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <Button size="sm" onClick={() => verifyCustomerPayment(p.id, true)}>
                      <CheckCircle2 className="h-3.5 w-3.5" /> Verify & allocate
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-status-error hover:bg-status-error-bg"
                      onClick={() => verifyCustomerPayment(p.id, false)}
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </Card>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record payment" size="md">
        <form onSubmit={handleRecord} className="space-y-4">
          <div>
            <Label>Customer</Label>
            <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              {db.customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name} ({c.locality})</option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Amount (₹)</Label>
              <Input type="number" step="0.01" min="1" placeholder="1500" value={amountRupees} onChange={(e) => setAmountRupees(e.target.value)} required />
            </div>
            <div>
              <Label>Payment method</Label>
              <Select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
                <option value="upi">UPI</option>
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank transfer</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Payment date</Label>
              <Input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} required />
            </div>
            <div>
              <Label>UTR / Reference</Label>
              <Input placeholder="Optional" value={reference} onChange={(e) => setReference(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Notes</Label>
            <Textarea placeholder="Payment received in person / GPay" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <label className="flex items-center gap-2 text-[13px] text-ink-secondary">
            <input type="checkbox" checked={autoAllocate} onChange={(e) => setAutoAllocate(e.target.checked)} className="h-4 w-4 accent-forest" />
            Auto-allocate to oldest unpaid invoices
          </label>
          <div className="flex justify-end gap-2 pt-2 border-t border-surface-border">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save payment</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
