import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Copy,
  Link2,
  MapPin,
  MessageCircle,
  Phone,
} from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import { MilkCardCalendar } from '@/components/shared/MilkCardCalendar';
import { Button, Card, EmptyState, Tabs } from '@/components/ui/primitives';
import { MetricCell, StatusBadge } from '@/components/ui/StatusBadge';
import {
  buildMapsUrl,
  buildTelUrl,
  buildWhatsAppUrl,
  formatDateDDMMMYYYY,
  formatDateTimeIST,
  formatDaysShort,
  formatINR,
  formatLitres,
  formatMonthLabel,
  formatPhoneIN,
  formatTime12h,
} from '@/lib/formatting';

export const CustomerDetailPage: React.FC = () => {
  const { id = '' } = useParams();
  const {
    db,
    todayIST,
    updateCustomer,
    generateCustomerInvite,
    pauseSubscription,
    resumeSubscription,
    notify,
  } = useApp();
  const [tab, setTab] = useState('overview');
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const customer = db.customers.find((c) => c.id === id);

  const data = useMemo(() => {
    if (!customer) return null;
    const currentMonth = todayIST.slice(0, 7);
    const subscriptions = db.subscriptions
      .filter((s) => s.customerId === customer.id)
      .sort((a, b) => b.version - a.version);
    const deliveries = db.deliveryRecords
      .filter((d) => d.customerId === customer.id)
      .sort((a, b) => b.deliveryDate.localeCompare(a.deliveryDate));
    const invoices = db.invoices
      .filter((i) => i.customerId === customer.id)
      .sort((a, b) => b.billingPeriod.localeCompare(a.billingPeriod));
    const payments = db.payments
      .filter((p) => p.customerId === customer.id)
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
    const logs = db.auditLogs.filter((l) => l.entityId === customer.id || l.summary.includes(customer.name));

    const balancePaise = invoices.reduce((sum, i) => sum + Math.max(0, i.balancePaise), 0);
    const monthLitres = deliveries
      .filter(
        (d) =>
          d.deliveryDate.startsWith(currentMonth) &&
          (d.status === 'delivered' || d.status === 'partial')
      )
      .reduce((sum, d) => sum + d.deliveredQuantity, 0);
    const lastDelivered = deliveries.find((d) => d.status === 'delivered' || d.status === 'partial');
    const nextDelivery = deliveries
      .filter((d) => d.status === 'scheduled' || d.status === 'out_for_delivery')
      .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0];

    return {
      subscriptions,
      deliveries,
      invoices,
      payments,
      logs,
      balancePaise,
      monthLitres,
      lastDelivered,
      nextDelivery,
    };
  }, [customer, db, todayIST]);

  if (!customer || !data) {
    return (
      <EmptyState
        title="Customer not found"
        description="This customer profile may have been removed or belongs to another business."
        action={
          <Link to="/admin/customers">
            <Button variant="outline" size="sm">Back to customers</Button>
          </Link>
        }
      />
    );
  }

  const productName = (pid: string) => db.products.find((p) => p.id === pid)?.name ?? 'Milk';

  const handleInvite = () => {
    const url = generateCustomerInvite(customer.id);
    setInviteUrl(url);
    notify('success', 'Invite link generated', 'Share this link with the customer via WhatsApp.');
  };

  const handleCopy = () => {
    if (!inviteUrl) return;
    void navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-5">
      <Link
        to="/admin/customers"
        className="inline-flex items-center gap-1.5 text-[13px] text-ink-secondary hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" /> Back to customers
      </Link>

      {/* Profile Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-[24px] font-semibold tracking-tight text-ink">{customer.name}</h1>
            <StatusBadge status={customer.status} />
          </div>
          <p className="text-[13px] text-ink-secondary mt-0.5">
            {customer.customerCode} · {customer.locality} · Joined {formatDateDDMMMYYYY(customer.createdAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a href={buildTelUrl(customer.phone)}>
            <Button variant="outline" size="sm">
              <Phone className="h-3.5 w-3.5" /> Call
            </Button>
          </a>
          <a href={buildWhatsAppUrl(customer.whatsappNumber)} target="_blank" rel="noreferrer">
            <Button variant="outline" size="sm">
              <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
            </Button>
          </a>
          <a href={buildMapsUrl(customer)} target="_blank" rel="noreferrer">
            <Button variant="outline" size="sm">
              <MapPin className="h-3.5 w-3.5" /> Directions
            </Button>
          </a>
          <Button variant="secondary" size="sm" onClick={handleInvite}>
            <Link2 className="h-3.5 w-3.5" /> Invite to portal
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              updateCustomer(customer.id, { status: customer.status === 'active' ? 'paused' : 'active' })
            }
          >
            {customer.status === 'active' ? 'Pause account' : 'Activate account'}
          </Button>
        </div>
      </div>

      {inviteUrl && (
        <Card className="p-3.5 bg-sage-light/60 border-forest/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12px] font-semibold text-forest">Customer Portal Invite Link</p>
            <p className="text-[12.5px] text-ink truncate font-mono">{inviteUrl}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={buildWhatsAppUrl(
                customer.whatsappNumber,
                `Hi ${customer.name}, welcome to DoodhTrack! Open this link to set up your milk delivery account, view daily deliveries & download monthly bills:\n${inviteUrl}`
              )}
              target="_blank"
              rel="noreferrer"
            >
              <Button size="sm" variant="outline">
                <MessageCircle className="h-3.5 w-3.5" /> Send on WhatsApp
              </Button>
            </a>
            <Button size="sm" variant="primary" onClick={handleCopy}>
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy link'}
            </Button>
          </div>
        </Card>
      )}

      {/* Tabs */}
      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'subscriptions', label: 'Subscriptions', count: data.subscriptions.length },
          { id: 'deliveries', label: 'Delivery history', count: data.deliveries.length },
          { id: 'bills', label: 'Bills', count: data.invoices.length },
          { id: 'payments', label: 'Payments', count: data.payments.length },
          { id: 'activity', label: 'Activity log', count: data.logs.length },
        ]}
      />

      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <MetricCell
              label="Current balance"
              value={formatINR(data.balancePaise)}
              tone={data.balancePaise > 0 ? 'error' : 'forest'}
            />
            <MetricCell label="This month delivered" value={formatLitres(data.monthLitres)} />
            <MetricCell
              label="Last delivery"
              value={data.lastDelivered ? formatDateDDMMMYYYY(data.lastDelivered.deliveryDate) : '—'}
              hint={data.lastDelivered ? formatLitres(data.lastDelivered.deliveredQuantity) : undefined}
            />
            <MetricCell
              label="Next delivery"
              value={data.nextDelivery ? formatTime12h(data.nextDelivery.scheduledTime) : '—'}
              hint={data.nextDelivery ? formatDateDDMMMYYYY(data.nextDelivery.deliveryDate) : undefined}
            />
          </div>

          <MilkCardCalendar
            records={data.deliveries}
            products={db.products}
            initialMonth={todayIST.slice(0, 7)}
            todayKey={todayIST}
            title={`${customer.name} — Monthly Milk Card`}
            subtitle={`${customer.customerCode} · ${customer.locality}`}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="p-5 space-y-3">
              <h2 className="text-[15px] font-semibold text-ink">Contact & Address</h2>
              <div className="text-[13.5px] space-y-2 text-ink-secondary">
                <p><span className="text-ink font-medium">Mobile:</span> {formatPhoneIN(customer.phone)}</p>
                <p><span className="text-ink font-medium">WhatsApp:</span> {formatPhoneIN(customer.whatsappNumber)} ({customer.whatsappOptIn ? 'Opted in' : 'Opted out'})</p>
                <p><span className="text-ink font-medium">Email:</span> {customer.email || '—'}</p>
                <p><span className="text-ink font-medium">Address:</span> {customer.address}</p>
                <p><span className="text-ink font-medium">Landmark:</span> {customer.landmark}</p>
                <p><span className="text-ink font-medium">Instructions:</span> {customer.deliveryInstructions || 'None'}</p>
              </div>
            </Card>

            <Card className="p-5 space-y-3">
              <h2 className="text-[15px] font-semibold text-ink">Active Subscriptions</h2>
              {data.subscriptions.filter((s) => s.status === 'active').length === 0 ? (
                <p className="text-[13px] text-ink-secondary">No active subscriptions configured.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.subscriptions
                    .filter((s) => s.status === 'active')
                    .map((s) => (
                      <div key={s.id} className="p-3 rounded-control bg-surface-canvas border border-surface-border flex items-center justify-between">
                        <div>
                          <p className="text-[13.5px] font-medium text-ink">
                            {productName(s.productId)} · {formatLitres(s.quantity)}
                          </p>
                          <p className="text-[12px] text-ink-secondary">
                            {formatTime12h(s.deliveryTime)} · {formatDaysShort(s.deliveryDays)} · v{s.version}
                          </p>
                        </div>
                        <p className="text-[13px] font-semibold tabular-nums text-forest">
                          {formatINR(s.pricePerUnitPaise)}/{s.unit}
                        </p>
                      </div>
                    ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {tab === 'subscriptions' && (
        <Card className="divide-y divide-surface-border">
          {data.subscriptions.length === 0 ? (
            <div className="p-6 text-center text-[13px] text-ink-secondary">No subscriptions yet.</div>
          ) : (
            data.subscriptions.map((s) => (
              <div key={s.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-[14px] font-medium text-ink">
                      {productName(s.productId)} — {formatLitres(s.quantity)}
                    </p>
                    <StatusBadge status={s.status} />
                    <span className="text-[11px] px-1.5 py-0.5 rounded bg-surface-subtle text-ink-secondary">
                      v{s.version}
                    </span>
                  </div>
                  <p className="text-[12.5px] text-ink-secondary mt-0.5">
                    {formatTime12h(s.deliveryTime)} · {formatDaysShort(s.deliveryDays)} · Effective{' '}
                    {formatDateDDMMMYYYY(s.effectiveFrom)} to{' '}
                    {s.effectiveTo ? formatDateDDMMMYYYY(s.effectiveTo) : 'ongoing'}
                  </p>
                  {s.previousSubscriptionId && (
                    <p className="text-[11.5px] text-ink-muted mt-0.5">
                      Replaced previous version ({s.previousSubscriptionId})
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {s.status === 'active' && (
                    <Button variant="outline" size="sm" onClick={() => pauseSubscription(s.id)}>
                      Pause
                    </Button>
                  )}
                  {s.status === 'paused' && (
                    <Button variant="secondary" size="sm" onClick={() => resumeSubscription(s.id)}>
                      Resume
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </Card>
      )}

      {tab === 'deliveries' && (
        <Card className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-surface-border bg-surface-subtle/60 text-[11.5px] uppercase text-ink-secondary">
                <th className="py-2.5 px-4">Date</th>
                <th className="py-2.5 px-4">Product</th>
                <th className="py-2.5 px-4 text-right">Expected</th>
                <th className="py-2.5 px-4 text-right">Delivered</th>
                <th className="py-2.5 px-4 text-right">Amount</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {data.deliveries.slice(0, 60).map((d) => (
                <tr key={d.id}>
                  <td className="py-2.5 px-4 whitespace-nowrap">{formatDateDDMMMYYYY(d.deliveryDate)}</td>
                  <td className="py-2.5 px-4">{productName(d.productId)}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums">{formatLitres(d.expectedQuantity)}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums">{formatLitres(d.deliveredQuantity)}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums font-medium">{formatINR(d.totalAmountPaise)}</td>
                  <td className="py-2.5 px-4"><StatusBadge status={d.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === 'bills' && (
        <Card className="divide-y divide-surface-border">
          {data.invoices.length === 0 ? (
            <div className="p-6 text-center text-[13px] text-ink-secondary">No invoices issued yet.</div>
          ) : (
            data.invoices.map((inv) => (
              <Link
                key={inv.id}
                to={`/admin/billing/${inv.id}`}
                className="p-4 flex items-center justify-between hover:bg-surface-canvas/60"
              >
                <div>
                  <p className="text-[14px] font-medium text-ink">
                    {inv.invoiceNumber} · {formatMonthLabel(inv.billingPeriod)}
                  </p>
                  <p className="text-[12px] text-ink-muted">Due {formatDateDDMMMYYYY(inv.dueDate)}</p>
                </div>
                <div className="text-right">
                  <p className="text-[14px] font-semibold tabular-nums">{formatINR(inv.totalAmountPaise)}</p>
                  <StatusBadge status={inv.status} />
                </div>
              </Link>
            ))
          )}
        </Card>
      )}

      {tab === 'payments' && (
        <Card className="divide-y divide-surface-border">
          {data.payments.length === 0 ? (
            <div className="p-6 text-center text-[13px] text-ink-secondary">No payments recorded yet.</div>
          ) : (
            data.payments.map((p) => (
              <div key={p.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[14px] font-medium text-ink tabular-nums">
                    {formatINR(p.amountPaise)} · <span className="uppercase">{p.method.replace('_', ' ')}</span>
                  </p>
                  <p className="text-[12px] text-ink-muted">
                    {formatDateDDMMMYYYY(p.paymentDate)} {p.transactionReference ? `· Ref ${p.transactionReference}` : ''}
                  </p>
                </div>
                <StatusBadge status={p.verificationStatus} />
              </div>
            ))
          )}
        </Card>
      )}

      {tab === 'activity' && (
        <Card className="divide-y divide-surface-border">
          {data.logs.length === 0 ? (
            <div className="p-6 text-center text-[13px] text-ink-secondary">No activity logged for this customer.</div>
          ) : (
            data.logs.map((l) => (
              <div key={l.id} className="p-4">
                <p className="text-[13.5px] text-ink">{l.summary}</p>
                <p className="text-[12px] text-ink-muted mt-0.5">
                  {l.actorName} · {formatDateTimeIST(l.createdAt)}
                </p>
              </div>
            ))
          )}
        </Card>
      )}
    </div>
  );
};
