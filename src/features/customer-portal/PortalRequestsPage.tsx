import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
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
  Select,
  Textarea,
} from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  addDaysToDateKey,
  formatDateDDMMMYYYY,
  formatDateTimeIST,
  formatLitres,
} from '@/lib/formatting';
import type { ChangeRequestType } from '@/types/domain';

export const PortalRequestsPage: React.FC = () => {
  const { db, currentUser, todayIST, submitChangeRequest, cancelChangeRequest } = useApp();
  const [searchParams] = useSearchParams();
  const customerId = currentUser?.customerId ?? '';
  const activeSubs = db.subscriptions.filter((s) => s.customerId === customerId && s.status === 'active');

  const [modalOpen, setModalOpen] = useState(Boolean(searchParams.get('sub')));
  const [subId, setSubId] = useState(searchParams.get('sub') ?? activeSubs[0]?.id ?? '');
  const [changeType, setChangeType] = useState<ChangeRequestType>('quantity_increase');
  const [reqQty, setReqQty] = useState('2');
  const [reqProductId, setReqProductId] = useState(db.products[0]?.id ?? '');
  const [effectiveDate, setEffectiveDate] = useState(addDaysToDateKey(todayIST, 1));
  const [pauseEndDate, setPauseEndDate] = useState(addDaysToDateKey(todayIST, 3));
  const [note, setNote] = useState('');

  const requests = db.changeRequests
    .filter((r) => r.customerId === customerId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitChangeRequest({
      customerId,
      subscriptionId: subId || null,
      changeType,
      requestedQuantity:
        changeType === 'quantity_increase' ||
        changeType === 'quantity_decrease' ||
        changeType === 'extra_delivery'
          ? Number(reqQty)
          : undefined,
      requestedProductId:
        changeType === 'product_change' || changeType === 'extra_delivery'
          ? reqProductId
          : undefined,
      requestedEffectiveDate: effectiveDate,
      pauseEndDate: changeType === 'pause_subscription' ? pauseEndDate : undefined,
      customerNote: note.trim(),
    });
    setNote('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="My Requests"
        subtitle="Request quantity updates, pauses, or extra milk. All requests are reviewed by the owner."
        actions={
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> New request
          </Button>
        }
      />

      {requests.length === 0 ? (
        <EmptyState
          title="No requests submitted"
          description="Need extra milk for guests or want to pause while travelling? Submit a request here."
          action={<Button size="sm" onClick={() => setModalOpen(true)}>New request</Button>}
        />
      ) : (
        <div className="space-y-3">
          {requests.map((r) => (
            <Card key={r.id} className="p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[14.5px] font-semibold text-ink capitalize">
                    {r.changeType.replace(/_/g, ' ')}
                  </p>
                  <p className="text-[12.5px] text-ink-secondary">
                    Effective {formatDateDDMMMYYYY(r.requestedEffectiveDate)}
                    {r.requestedValue.quantity !== undefined ? ` · ${formatLitres(r.requestedValue.quantity)}` : ''}
                  </p>
                </div>
                <StatusBadge status={r.status} />
              </div>
              {r.customerNote && <p className="text-[13px] text-ink-secondary">“{r.customerNote}”</p>}
              {r.adminNote && (
                <p className="text-[12.5px] text-forest bg-sage-light/60 px-3 py-2 rounded-control">
                  Owner note: {r.adminNote}
                </p>
              )}
              <div className="flex items-center justify-between pt-1 text-[11.5px] text-ink-muted">
                <span>Submitted {formatDateTimeIST(r.createdAt)}</span>
                {r.status === 'pending' && (
                  <button
                    onClick={() => cancelChangeRequest(r.id)}
                    className="text-status-error font-medium hover:underline"
                  >
                    Cancel request
                  </button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Submit change request" size="sm">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label>Request type</Label>
            <Select value={changeType} onChange={(e) => setChangeType(e.target.value as ChangeRequestType)}>
              <option value="quantity_increase">Increase quantity</option>
              <option value="quantity_decrease">Decrease quantity</option>
              <option value="pause_subscription">Pause subscription</option>
              <option value="resume_subscription">Resume subscription</option>
              <option value="product_change">Change milk type</option>
              <option value="extra_delivery">One-time extra delivery</option>
            </Select>
          </div>

          {activeSubs.length > 0 && changeType !== 'extra_delivery' && (
            <div>
              <Label>Subscription</Label>
              <Select value={subId} onChange={(e) => setSubId(e.target.value)}>
                {activeSubs.map((s) => {
                  const p = db.products.find((pr) => pr.id === s.productId);
                  return (
                    <option key={s.id} value={s.id}>
                      {p?.name} — {formatLitres(s.quantity)}
                    </option>
                  );
                })}
              </Select>
            </div>
          )}

          {(changeType === 'product_change' || changeType === 'extra_delivery') && (
            <div>
              <Label>Product</Label>
              <Select value={reqProductId} onChange={(e) => setReqProductId(e.target.value)}>
                {db.products.filter((p) => p.active).map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </Select>
            </div>
          )}

          {(changeType === 'quantity_increase' || changeType === 'quantity_decrease' || changeType === 'extra_delivery') && (
            <div>
              <Label>Requested quantity (litres)</Label>
              <Input type="number" step="0.5" min="0.5" value={reqQty} onChange={(e) => setReqQty(e.target.value)} required />
            </div>
          )}

          <div>
            <Label>{changeType === 'pause_subscription' ? 'Pause start date' : 'Effective date'}</Label>
            <Input type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} required />
          </div>

          {changeType === 'pause_subscription' && (
            <div>
              <Label>Pause end date</Label>
              <Input type="date" value={pauseEndDate} onChange={(e) => setPauseEndDate(e.target.value)} required />
            </div>
          )}

          <div>
            <Label>Note (optional)</Label>
            <Textarea placeholder="Any helpful detail for the owner..." value={note} onChange={(e) => setNote(e.target.value)} />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Submit request</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
