import React from 'react';
import { Bell } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import { Card, EmptyState, PageHeader } from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatDateTimeIST } from '@/lib/formatting';

export const PortalNotificationsPage: React.FC = () => {
  const { db, currentUser } = useApp();
  const customerId = currentUser?.customerId ?? '';
  const items = db.notificationQueue
    .filter((n) => n.customerId === customerId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="space-y-4">
      <PageHeader title="Notifications" subtitle="Delivery reminders, confirmations, bills, and request updates." />

      {items.length === 0 ? (
        <EmptyState icon={<Bell className="h-5 w-5" />} title="No notifications yet" description="Updates about your milk deliveries and bills appear here." />
      ) : (
        <Card className="divide-y divide-surface-border">
          {items.map((n) => (
            <div key={n.id} className="p-4 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[14px] font-medium text-ink">{n.title}</p>
                <StatusBadge status={n.status} />
              </div>
              <p className="text-[13px] text-ink-secondary">{n.body}</p>
              <p className="text-[11.5px] text-ink-muted">
                {n.channel.toUpperCase()} · {formatDateTimeIST(n.scheduledAt)}
              </p>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
};
