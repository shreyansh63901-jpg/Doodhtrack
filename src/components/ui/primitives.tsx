import React, { useEffect } from 'react';
import { cn } from '@/lib/formatting';
import { Loader2, X, Inbox, AlertCircle, RefreshCw } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', loading, disabled, children, ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary: 'bg-forest text-white hover:bg-forest-hover border border-forest',
      secondary: 'bg-sage-light text-forest hover:bg-sage-muted border border-forest/20',
      outline: 'bg-surface text-ink border border-surface-border hover:bg-surface-subtle',
      ghost: 'bg-transparent text-ink-secondary hover:text-ink hover:bg-surface-subtle border border-transparent',
      danger: 'bg-status-error text-white hover:opacity-90 border border-status-error',
      success: 'bg-status-success text-white hover:opacity-90 border border-status-success',
    };
    // Outdoor mobile-first touch targets (>= 40-48px)
    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'min-h-[40px] px-3.5 text-[14px] gap-1.5',
      md: 'min-h-[44px] px-4 text-[14.5px] gap-2',
      lg: 'min-h-[48px] px-5 text-[15.5px] gap-2',
      icon: 'min-h-[44px] min-w-[44px] p-0 justify-center',
    };
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          'inline-flex items-center justify-center font-semibold rounded-control transition-colors duration-ui cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';

export const Card: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className, ...props }) => (
  <div className={cn('bg-surface border border-surface-border rounded-card', className)} {...props} />
);

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'w-full min-h-[46px] px-3.5 rounded-control border border-surface-border bg-surface text-[16px] text-ink placeholder:text-ink-muted transition-colors duration-ui disabled:bg-surface-subtle disabled:text-ink-secondary',
        className
      )}
      {...props}
    />
  )
);
Input.displayName = 'Input';

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        'w-full min-h-[46px] px-3.5 rounded-control border border-surface-border bg-surface text-[16px] text-ink transition-colors duration-ui disabled:bg-surface-subtle',
        className
      )}
      {...props}
    >
      {children}
    </select>
  )
);
Select.displayName = 'Select';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'w-full min-h-[92px] p-3.5 rounded-control border border-surface-border bg-surface text-[16px] text-ink placeholder:text-ink-muted transition-colors duration-ui',
        className
      )}
      {...props}
    />
  )
);
Textarea.displayName = 'Textarea';

export const Label: React.FC<React.LabelHTMLAttributes<HTMLLabelElement>> = ({ className, ...props }) => (
  <label className={cn('block text-[14px] font-semibold text-ink mb-1.5', className)} {...props} />
);

export const FieldError: React.FC<{ message?: string }> = ({ message }) => {
  if (!message) return null;
  return (
    <p role="alert" className="mt-1 text-[13px] font-medium text-status-error">
      {message}
    </p>
  );
};

export const Skeleton: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn('animate-pulse rounded-control bg-surface-subtle', className)} />
);

export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center text-center py-12 px-6 border-2 border-dashed border-surface-border rounded-card bg-surface/70">
    <div className="h-11 w-11 rounded-full bg-butter-soft flex items-center justify-center text-butter-ink mb-3">
      {icon ?? <Inbox className="h-5 w-5" />}
    </div>
    <h3 className="text-[16px] font-semibold text-ink">{title}</h3>
    <p className="text-[14px] text-ink-secondary mt-1 max-w-sm">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorState: React.FC<{
  title?: string;
  message: string;
  onRetry?: () => void;
}> = ({ title = 'Something went wrong', message, onRetry }) => (
  <div
    role="alert"
    className="flex flex-col items-center justify-center text-center py-10 px-6 border border-status-error/35 bg-status-error-bg rounded-card"
  >
    <AlertCircle className="h-6 w-6 text-status-error mb-2" />
    <h3 className="text-[16px] font-semibold text-ink">{title}</h3>
    <p className="text-[14px] text-ink-secondary mt-1 max-w-md">{message}</p>
    {onRetry && (
      <Button variant="outline" size="sm" onClick={onRetry} className="mt-4">
        <RefreshCw className="h-4 w-4" /> Retry
      </Button>
    )}
  </div>
);

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-6 pb-4 border-b border-surface-border">
    <div>
      <h1 className="text-[24px] md:text-[28px] font-bold tracking-tight text-ink leading-tight">
        {title}
      </h1>
      {subtitle && <p className="text-[14.5px] text-ink-secondary mt-0.5">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, size = 'md', children }) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  const maxW = size === 'sm' ? 'max-w-md' : size === 'lg' ? 'max-w-2xl' : 'max-w-lg';
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/45"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={cn(
          'w-full bg-surface border-2 border-surface-border rounded-card shadow-popover max-h-[90vh] flex flex-col overflow-hidden',
          maxW
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 bg-surface-canvas border-b border-surface-border">
          <div>
            <h2 className="text-[18px] font-bold text-ink">{title}</h2>
            {subtitle && <p className="text-[13.5px] text-ink-secondary mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-control flex items-center justify-center text-ink-secondary hover:bg-surface-subtle hover:text-ink"
            aria-label="Close dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="px-5 py-4 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
}> = ({ open, onClose, onConfirm, title, description, confirmLabel = 'Confirm', destructive }) => (
  <Modal open={open} onClose={onClose} title={title} size="sm">
    <p className="text-[14.5px] text-ink-secondary leading-relaxed">{description}</p>
    <div className="flex justify-end gap-2 mt-5">
      <Button variant="outline" size="sm" onClick={onClose}>
        Cancel
      </Button>
      <Button
        variant={destructive ? 'danger' : 'primary'}
        size="sm"
        onClick={() => {
          onConfirm();
          onClose();
        }}
      >
        {confirmLabel}
      </Button>
    </div>
  </Modal>
);

export const Switch: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
}> = ({ checked, onChange, disabled, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={cn(
      'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors duration-ui cursor-pointer disabled:opacity-50',
      checked ? 'bg-forest border-forest' : 'bg-surface-subtle border-surface-border'
    )}
  >
    <span
      className="inline-block h-5 w-5 rounded-full bg-white shadow-subtle transition-transform duration-ui"
      style={{ transform: checked ? 'translateX(22px)' : 'translateX(3px)' }}
    />
  </button>
);

export const Tabs: React.FC<{
  tabs: Array<{ id: string; label: string; count?: number }>;
  activeTab: string;
  onChange: (id: string) => void;
  className?: string;
}> = ({ tabs, activeTab, onChange, className }) => (
  <div className={cn('flex items-center gap-1 border-b border-surface-border overflow-x-auto', className)} role="tablist">
    {tabs.map((tab) => {
      const active = tab.id === activeTab;
      return (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={active}
          onClick={() => onChange(tab.id)}
          className={cn(
            'min-h-[44px] px-4 py-2 text-[14px] font-semibold whitespace-nowrap border-b-[3px] transition-colors duration-ui flex items-center gap-1.5',
            active
              ? 'border-forest text-forest'
              : 'border-transparent text-ink-secondary hover:text-ink'
          )}
        >
          <span>{tab.label}</span>
          {typeof tab.count === 'number' && (
            <span
              className={cn(
                'text-[12px] px-2 py-0.5 rounded-md tabular-nums',
                active ? 'bg-butter text-butter-ink' : 'bg-surface-subtle text-ink-secondary'
              )}
            >
              {tab.count}
            </span>
          )}
        </button>
      );
    })}
  </div>
);
