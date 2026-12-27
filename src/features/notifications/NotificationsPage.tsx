import React, { useMemo, useState } from 'react';
import { Bell, MessageCircle, RefreshCw, ShieldAlert } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import { Button, Card, EmptyState, PageHeader, Tabs } from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatDateTimeIST } from '@/lib/formatting';

export const NotificationsPage: React.FC = () => {
  const { db, fcmConfigured, whatsappConfigured, retryNotification } = useApp();
  const [tab, setTab] = useState<'all' | 'pending' | 'sent' | 'failed'>('all');

  const customerMap = useMemo(() => new Map(db.customers.map((c) => [c.id, c])), [db.customers]);

  const counts = useMemo(
    () => ({
      pending: db.notificationQueue.filter((n) => n.status === 'pending').length,
      sent: db.notificationQueue.filter((n) => n.status === 'sent').length,
      failed: db.notificationQueue.filter((n) => n.status === 'failed').length,
    }),
    [db.notificationQueue]
  );

  const items = useMemo(
    () =>
      db.notificationQueue
        .filter((n) => (tab === 'all' ? true : n.status === tab))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [db.notificationQueue, tab]
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifications"
        subtitle="Server-side queue for browser push (FCM) and Meta WhatsApp Business Cloud API notifications."
      />

      {/* Honest integration status banners */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Card className="p-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-9 w-9 rounded-control bg-surface-subtle flex items-center justify-center text-ink-secondary shrink-0">
              <Bell className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[14px] font-medium text-ink">Browser Push (FCM)</p>
              <p className="text-[12px] text-ink-secondary mt-0.5">
                {fcmConfigured
                  ? 'Firebase Cloud Messaging VAPID key configured.'
                  : 'Not configured — add VITE_FIREBASE_VAPID_KEY and Firebase project keys in .env.local.'}
              </p>
            </div>
          </div>
          <StatusBadge status={fcmConfigured ? 'active' : 'pending'} label={fcmConfigured ? 'Configured' : 'Not configured'} />
        </Card>

        <Card className="p-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-9 w-9 rounded-control bg-surface-subtle flex items-center justify-center text-ink-secondary shrink-0">
              <MessageCircle className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[14px] font-medium text-ink">Meta WhatsApp Cloud API</p>
              <p className="text-[12px] text-ink-secondary mt-0.5">
                {whatsappConfigured
                  ? 'Server-side secrets active on Cloud Functions.'
                  : 'Not configured — set WHATSAPP_ACCESS_TOKEN & WHATSAPP_PHONE_NUMBER_ID secrets on Cloud Functions.'}
              </p>
            </div>
          </div>
          <StatusBadge status={whatsappConfigured ? 'active' : 'pending'} label={whatsappConfigured ? 'Configured' : 'Not configured'} />
        </Card>
      </div>

      <Tabs
        activeTab={tab}
        onChange={(v) => setTab(v as typeof tab)}
        tabs={[
          { id: 'all', label: 'All', count: db.notificationQueue.length },
          { id: 'pending', label: 'Pending', count: counts.pending },
          { id: 'sent', label: 'Sent', count: counts.sent },
          { id: 'failed', label: 'Failed', count: counts.failed },
        ]}
      />

      {items.length === 0 ? (
        <EmptyState title="Queue is empty" description="Reminders and delivery alerts appear here automatically as deliveries are processed." />
      ) : (
        <Card className="divide-y divide-surface-border">
          {items.map((item) => {
            const customer = customerMap.get(item.customerId);
            return (
              <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[14px] font-medium text-ink">{item.title}</span>
                    <StatusBadge status={item.status} />
                    <span className="text-[11px] uppercase px-1.5 py-0.5 rounded bg-surface-subtle text-ink-secondary">
                      {item.channel}
                    </span>
                  </div>
                  <p className="text-[13px] text-ink-secondary">{item.body}</p>
                  <p className="text-[11.5px] text-ink-muted">
                    To: {customer?.name ?? 'Customer'} · Scheduled {formatDateTimeIST(item.scheduledAt)} · Attempts: {item.attempts}
                  </p>
                  {item.errorMessage && (
                    <p className="text-[12px] text-status-error flex items-start gap-1.5 mt-1">
                      <ShieldAlert className="h-3.5 w-3.5 shrink-0 mt-0.5" /> {item.errorMessage}
                    </p>
                  )}
                </div>
                {item.status === 'failed' && (
                  <Button variant="outline" size="sm" onClick={() => retryNotification(item.id)} className="shrink-0">
                    <RefreshCw className="h-3.5 w-3.5" /> Retry
                  </Button>
                )}
              </div>
            );
          })}
        </Card>
      )}
    </div>
  );
};
