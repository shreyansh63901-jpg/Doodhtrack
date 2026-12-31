import React from 'react';
import { cn } from '@/lib/formatting';
import { useI18n } from '@/app/providers/I18nProvider';

type Tone = 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'forest';

const TONE_CLASSES: Record<Tone, string> = {
  success: 'bg-status-success-bg text-status-success border-status-success/30',
  warning: 'bg-butter-soft text-butter-ink border-butter-ink/30',
  error: 'bg-status-error-bg text-status-error border-status-error/30',
  info: 'bg-status-info-bg text-status-info border-status-info/30',
  neutral: 'bg-surface-subtle text-ink-secondary border-surface-border',
  forest: 'bg-sage-light text-forest border-forest/25',
};

const STATUS_MAP: Record<string, { en: string; hi: string; tone: Tone }> = {
  scheduled: { en: 'Scheduled', hi: 'तय समय', tone: 'neutral' },
  out_for_delivery: { en: 'On the way', hi: 'रास्ते में', tone: 'info' },
  delivered: { en: 'Delivered', hi: 'दिया गया', tone: 'success' },
  partial: { en: 'Partial', hi: 'आधा दिया', tone: 'warning' },
  missed: { en: 'Missed', hi: 'चूक गया', tone: 'error' },
  customer_skipped: { en: 'Skipped', hi: 'छोड़ा गया', tone: 'neutral' },
  cancelled: { en: 'Cancelled', hi: 'रद्द', tone: 'neutral' },
  active: { en: 'Active', hi: 'सक्रिय', tone: 'success' },
  paused: { en: 'Paused', hi: 'रुका हुआ', tone: 'warning' },
  inactive: { en: 'Inactive', hi: 'निष्क्रिय', tone: 'neutral' },
  ended: { en: 'Ended', hi: 'समाप्त', tone: 'neutral' },
  superseded: { en: 'Replaced', hi: 'बदला गया', tone: 'info' },
  pending: { en: 'Pending', hi: 'लंबित', tone: 'warning' },
  approved: { en: 'Approved', hi: 'स्वीकृत', tone: 'success' },
  rejected: { en: 'Rejected', hi: 'अस्वीकृत', tone: 'error' },
  draft: { en: 'Draft', hi: 'ड्राफ़्ट', tone: 'neutral' },
  unpaid: { en: 'Unpaid', hi: 'बाकी', tone: 'warning' },
  partially_paid: { en: 'Part paid', hi: 'आधा जमा', tone: 'info' },
  paid: { en: 'Paid', hi: 'जमा', tone: 'success' },
  overdue: { en: 'Overdue', hi: 'बकाया', tone: 'error' },
  verified: { en: 'Verified', hi: 'सत्यापित', tone: 'success' },
  sent: { en: 'Sent', hi: 'भेजा गया', tone: 'success' },
  failed: { en: 'Failed', hi: 'विफल', tone: 'error' },
};

export const StatusBadge: React.FC<{
  status: string;
  label?: string;
  className?: string;
}> = ({ status, label, className }) => {
  const { locale } = useI18n();
  const meta = STATUS_MAP[status] ?? {
    en: status.replace(/_/g, ' '),
    hi: status.replace(/_/g, ' '),
    tone: 'neutral' as Tone,
  };
  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-md border text-[12.5px] font-semibold whitespace-nowrap',
        TONE_CLASSES[meta.tone],
        className
      )}
    >
      {label ?? (locale === 'hi' ? meta.hi : meta.en)}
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
        ? 'text-butter-ink'
        : tone === 'error'
          ? 'text-status-error'
          : 'text-ink';
  return (
    <div className="bg-surface border border-surface-border rounded-card p-3.5 sm:p-4">
      <p className="text-[12.5px] font-semibold text-ink-secondary">{label}</p>
      <p className={cn('text-[23px] font-bold tabular-nums mt-0.5 leading-tight', color)}>
        {value}
      </p>
      {hint && <p className="text-[12px] text-ink-muted mt-0.5">{hint}</p>}
    </div>
  );
};
