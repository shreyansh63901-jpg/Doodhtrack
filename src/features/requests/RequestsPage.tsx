import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, GitPullRequest, XCircle } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import {
  Button,
  Card,
  EmptyState,
  Label,
  Modal,
  PageHeader,
  Tabs,
  Textarea,
} from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatDateDDMMMYYYY, formatDateTimeIST, formatLitres } from '@/lib/formatting';
import type { ChangeRequest } from '@/types/domain';

export const RequestsPage: React.FC = () => {
  const { db, todayIST, approveRequest, rejectRequest } = useApp();
  const [tab, setTab] = useState('pending');
  const [rejectTarget, setRejectTarget] = useState<ChangeRequest | null>(null);
  const [rejectNote, setRejectNote] = useState('');

  // Retroactive reconciliation confirmation dialog (e.g., Rahul Sharma 10 Dec 2026)
  const [retroTarget, setRetroTarget] = useState<ChangeRequest | null>(null);
  const [retroNote, setRetroNote] = useState('');

  const filtered = useMemo(
    () =>
      db.changeRequests
        .filter((r) => (tab === 'all' ? true : r.status === tab))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [db.changeRequests, tab]
  );

  const pendingCount = db.changeRequests.filter((r) => r.status === 'pending').length;

  const handleApproveClick = (req: ChangeRequest) => {
    const res = approveRequest(req.id, 'Approved by owner');
    if (!res.ok && res.code === 'RETROACTIVE_RECONCILIATION_REQUIRED') {
      setRetroTarget(req);
      setRetroNote('');
    }
  };

  const confirmRetroApprove = () => {
    if (!retroTarget) return;
    approveRequest(
      retroTarget.id,
      retroNote.trim() || 'Explicit retroactive reconciliation approved; finalized records preserved.',
      true
    );
    setRetroTarget(null);
  };

  const confirmReject = () => {
    if (!rejectTarget) return;
    rejectRequest(rejectTarget.id, rejectNote.trim());
    setRejectTarget(null);
    setRejectNote('');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Change Requests"
        subtitle="Customer-submitted subscription changes require owner approval. Approvals create linked versions without altering finalized history."
      />

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'pending', label: 'Pending review', count: pendingCount },
          { id: 'approved', label: 'Approved' },
          { id: 'rejected', label: 'Rejected' },
          { id: 'all', label: 'All' },
        ]}
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<GitPullRequest className="h-5 w-5" />}
          title="No requests in this queue"
          description="Customer quantity changes, pauses, and extra delivery requests appear here for your approval."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((req) => {
            const customer = db.customers.find((c) => c.id === req.customerId);
            const sub = req.subscriptionId ? db.subscriptions.find((s) => s.id === req.subscriptionId) : null;
            const product = db.products.find(
              (p) => p.id === (req.requestedValue.productId ?? sub?.productId ?? req.oldValue.productId)
            );
            const isPast = req.status === 'pending' && req.requestedEffectiveDate < todayIST;

            return (
              <Card key={req.id} className="p-5">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-[15.5px] font-semibold text-ink">{customer?.name ?? 'Customer'}</h3>
                      <StatusBadge status={req.status} />
                      <span className="text-[11.5px] px-2 py-0.5 rounded bg-surface-subtle text-ink-secondary capitalize">
                        {req.changeType.replace(/_/g, ' ')}
                      </span>
                      {isPast && (
                        <span className="inline-flex items-center gap-1 text-[11.5px] font-medium px-2 py-0.5 rounded bg-status-warning-bg text-status-warning">
                          <AlertTriangle className="h-3 w-3" /> Retroactive date
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-surface-canvas border border-surface-border rounded-control p-3 text-[13px]">
                      <div>
                        <p className="text-[11px] uppercase tracking-wide text-ink-muted">Product</p>
                        <p className="font-medium text-ink">{product?.name ?? 'Subscription'}</p>
                      </div>
                      <div>
                        <p className="text-[11px] uppercase tracking-wide text-ink-muted">Change</p>
                        <p className="font-medium text-ink tabular-nums">
                          {req.oldValue.quantity !== undefined ? formatLitres(req.oldValue.quantity) : '—'}
                          {' → '}
                          <span className="text-forest">
                            {req.requestedValue.quantity !== undefined
                              ? formatLitres(req.requestedValue.quantity)
                              : req.changeType === 'pause_subscription'
                                ? `Pause until ${formatDateDDMMMYYYY(req.requestedValue.pauseEndDate)}`
                                : 'Updated'}
                          </span>
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] uppercase tracking-wide text-ink-muted">Effective date</p>
                        <p className="font-medium text-ink">{formatDateDDMMMYYYY(req.requestedEffectiveDate)}</p>
                      </div>
                    </div>

                    {req.customerNote && (
                      <p className="text-[13px] text-ink-secondary">
                        <span className="font-medium text-ink">Customer note:</span> “{req.customerNote}”
                      </p>
                    )}

                    {req.reconciliationNote && (
                      <div className="p-2.5 rounded-control bg-status-info-bg border border-status-info/20 text-[12px] text-status-info">
                        {req.reconciliationNote}
                      </div>
                    )}

                    <p className="text-[11.5px] text-ink-muted">
                      Submitted {formatDateTimeIST(req.createdAt)}
                      {req.reviewedAt ? ` · Reviewed ${formatDateTimeIST(req.reviewedAt)}` : ''}
                      {req.adminNote ? ` · Owner note: ${req.adminNote}` : ''}
                    </p>
                  </div>

                  {req.status === 'pending' && (
                    <div className="flex sm:flex-row lg:flex-col gap-2 shrink-0">
                      <Button onClick={() => handleApproveClick(req)} size="sm">
                        <CheckCircle2 className="h-4 w-4" /> Approve
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-status-error hover:bg-status-error-bg"
                        onClick={() => setRejectTarget(req)}
                      >
                        <XCircle className="h-4 w-4" /> Reject
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Retroactive Reconciliation Modal */}
      <Modal
        open={Boolean(retroTarget)}
        onClose={() => setRetroTarget(null)}
        title="Confirm retroactive reconciliation"
        subtitle={`Effective date ${retroTarget ? formatDateDDMMMYYYY(retroTarget.requestedEffectiveDate) : ''} is earlier than today (${formatDateDDMMMYYYY(todayIST)}).`}
        size="md"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-control bg-status-warning-bg border border-status-warning/25 text-[13px] text-ink space-y-1.5">
            <p className="font-semibold text-status-warning">Historical data protection active</p>
            <p className="text-ink-secondary leading-relaxed">
              Approving this request will preserve the old subscription version with <code>effectiveTo</code> set to the day before{' '}
              <strong>{retroTarget ? formatDateDDMMMYYYY(retroTarget.requestedEffectiveDate) : ''}</strong>, and create a new linked version.
              <strong> Finalized deliveries and locked invoices will NOT be silently overwritten</strong> — any affected records will be flagged for manual reconciliation.
            </p>
          </div>
          <div>
            <Label>Reconciliation note (optional)</Label>
            <Textarea
              placeholder="Note any credit adjustment or manual verification..."
              value={retroNote}
              onChange={(e) => setRetroNote(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRetroTarget(null)}>Cancel</Button>
            <Button onClick={confirmRetroApprove}>Approve with reconciliation</Button>
          </div>
        </div>
      </Modal>

      {/* Reject Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject change request"
        subtitle="Add an optional explanation visible to the customer."
        size="sm"
      >
        <div className="space-y-4">
          <div>
            <Label>Reason (optional)</Label>
            <Textarea
              placeholder="e.g. Limited buffalo milk stock this week..."
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRejectTarget(null)}>Cancel</Button>
            <Button variant="danger" onClick={confirmReject}>Reject request</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
