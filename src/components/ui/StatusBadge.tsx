import React from 'react';
import { cn } from '@/lib/formatting';

type Tone = 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'forest';

const TONE_CLASSES: Record<Tone, string> = {
  success: 'bg-status-success-bg text-status-success border-status-success/15',
  warning: 'bg-status-warning-bg text-status-warning border-status-warning/20',
  error: 'bg-status-error-bg text-status-error border-status-error/15',
  info: 'bg-status-info-bg text-status-info border-status-info/15',
  neutral: 'bg-surface-subtle text-ink-secondary border-surface-border',
  forest: 'bg-sage-light text-forest border-forest/15',
};

const STATUS_MAP: Record<string, { label: string; tone: Tone }> = {
  // Delivery statuses
  scheduled: { label: 'Scheduled', tone: 'neutral' },
  out_for_delivery: { label: 'Out for delivery', tone: 'info' },
  delivered: { label: 'Delivered', tone: 'success' },
  partial: { label: 'Partial', tone: 'warning' },
  missed: { label: 'Missed', tone: 'error' },
  customer_skipped: { label: 'Skipped', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  // Account / Subscription
  active: { label: 'Active', tone: 'success' },
  paused: { label: 'Paused', tone: 'warning' },
  inactive: { label: 'Inactive', tone: 'neutral' },
  ended: { label: 'Ended', tone: 'neutral' },
  superseded: { label: 'Superseded', tone: 'info' },
  // Requests
  pending: { label: 'Pending', tone: 'warning' },
  approved: { label: 'Approved', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'error' },
  // Invoices
  draft: { label: 'Draft', tone: 'neutral' },
  unpaid: { label: 'Unpaid', tone: 'warning' },
  partially_paid: { label: 'Partially paid', tone: 'info' },
  paid: { label: 'Paid', tone: 'success' },
  overdue: { label: 'Overdue', tone: 'error' },
  // Payments & Notifications
  verified: { label: 'Verified', tone: 'success' },
  sent: { label: 'Sent', tone: 'success' },
  failed: { label: 'Failed', tone: 'error' },
};

export const StatusBadge: React.FC<{
  status: string;
  label?: string;
  className?: string;
}> = ({ status, label, className }) => {
  const meta = STATUS_MAP[status] ?? {
    label: status.replace(/_/g, ' '),
    tone: 'neutral' as Tone,
  };
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-md border text-[11.5px] font-medium whitespace-nowrap capitalize',
        TONE_CLASSES[meta.tone],
        className
      )}
    >
      {label ?? meta.label}
    </span>
  );
};

export const MetricCell: React.FC<{
  label: string;
  value: string | number;
  hint?: string;
  tone?: 'default' | 'forest' | 'warning' | 'error';
}> = ({ label, value, hint, tone = 'default' }) => {
  const color =
    tone === 'forest'
      ? 'text-forest'
      : tone === 'warning'
        ? 'text-status-warning'
        : tone === 'error'
          ? 'text-status-error'
          : 'text-ink';
  return (
    <div className="bg-surface border border-surface-border rounded-card p-4">
      <p className="text-[12px] text-ink-secondary">{label}</p>
      <p className={cn('text-[22px] font-semibold tabular-nums mt-1 leading-tight', color)}>
        {value}
      </p>
      {hint && <p className="text-[11.5px] text-ink-muted mt-1">{hint}</p>}
    </div>
  );
};
