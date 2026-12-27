import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import {
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  Modal,
  PageHeader,
  Textarea,
} from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatDateDDMMMYYYY, formatINR } from '@/lib/formatting';

export const PortalPaymentsPage: React.FC = () => {
  const { db, currentUser, todayIST, addPayment } = useApp();
  const customerId = currentUser?.customerId ?? '';
  const payments = db.payments
    .filter((p) => p.customerId === customerId)
    .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));

  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [utr, setUtr] = useState('');
  const [notes, setNotes] = useState('');

  const handleSubmitClaim = (e: React.FormEvent) => {
    e.preventDefault();
    if (Number(amount) <= 0 || !utr.trim()) return;
    const ok = addPayment({
      customerId,
      amountRupees: Number(amount),
      method: 'upi',
      transactionReference: utr.trim(),
      paymentDate: todayIST,
      notes: notes.trim(),
      autoAllocate: false,
    });
    if (ok) {
      setAmount('');
      setUtr('');
      setNotes('');
      setOpen(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Payments"
        subtitle="Your payment history and UPI payment claims."
        actions={
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" /> Submit UPI claim
          </Button>
        }
      />

      {payments.length === 0 ? (
        <EmptyState title="No payments yet" description="Submit a UPI transaction reference after paying to have it verified by the owner." />
      ) : (
        <Card className="divide-y divide-surface-border">
          {payments.map((p) => (
            <div key={p.id} className="p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[15px] font-semibold tabular-nums text-ink">{formatINR(p.amountPaise)}</p>
                <p className="text-[12.5px] text-ink-secondary">
                  {p.method.toUpperCase().replace('_', ' ')} · {formatDateDDMMMYYYY(p.paymentDate)}
                  {p.transactionReference ? ` · UTR: ${p.transactionReference}` : ''}
                </p>
                {p.verificationStatus === 'pending' && (
                  <p className="text-[11.5px] text-status-warning mt-0.5">
                    Pending verification by owner — bill updates once confirmed.
                  </p>
                )}
              </div>
              <StatusBadge status={p.verificationStatus} />
            </div>
          ))}
        </Card>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Submit UPI payment claim"
        subtitle="Your bill will be marked paid after the dairy owner verifies the UTR reference."
        size="sm"
      >
        <form onSubmit={handleSubmitClaim} className="space-y-4">
          <div>
            <Label>Amount paid (₹) *</Label>
            <Input type="number" step="0.01" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </div>
          <div>
            <Label>UPI Transaction Reference / UTR *</Label>
            <Input placeholder="e.g. UTR436188294021" value={utr} onChange={(e) => setUtr(e.target.value)} required />
          </div>
          <div>
            <Label>Notes (optional)</Label>
            <Textarea placeholder="Paid via Google Pay / PhonePe" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Submit for verification</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
