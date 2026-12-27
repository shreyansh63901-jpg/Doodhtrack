import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  CalendarClock,
  CreditCard,
  FileText,
  GitPullRequest,
  Home,
  LogOut,
  Repeat,
  User,
} from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { cn } from '@/lib/formatting';

const PORTAL_NAV = [
  { to: '/portal/home', label: 'Home', icon: Home },
  { to: '/portal/subscription', label: 'Plan', icon: Repeat },
  { to: '/portal/deliveries', label: 'History', icon: CalendarClock },
  { to: '/portal/requests', label: 'Requests', icon: GitPullRequest },
  { to: '/portal/bills', label: 'Bills', icon: FileText },
];

export const PortalLayout: React.FC = () => {
  const { business, currentUser, db, mode, logout } = useApp();
  const navigate = useNavigate();

  const unreadNotifs = db.notificationQueue.filter(
    (n) => n.customerId === currentUser?.customerId && n.status === 'sent'
  ).length;

  return (
    <div className="min-h-screen bg-surface-canvas flex flex-col">
      <header className="sticky top-0 z-20 h-14 bg-surface/95 backdrop-blur border-b border-surface-border px-4 flex items-center justify-between">
        <div className="max-w-3xl w-full mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandLogo compact />
            <div className="leading-tight">
              <p className="text-[14px] font-semibold text-ink">{business.name}</p>
              <p className="text-[11px] text-ink-muted">Customer Portal</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {mode === 'demo' && (
              <span className="text-[10.5px] font-medium px-2 py-0.5 rounded bg-status-warning-bg text-status-warning">
                Demo
              </span>
            )}
            <button
              onClick={() => navigate('/portal/payments')}
              className="h-9 w-9 rounded-control flex items-center justify-center text-ink-secondary hover:bg-surface-subtle"
              title="Payments"
            >
              <CreditCard className="h-[18px] w-[18px]" />
            </button>
            <button
              onClick={() => navigate('/portal/notifications')}
              className="relative h-9 w-9 rounded-control flex items-center justify-center text-ink-secondary hover:bg-surface-subtle"
              title="Notifications"
            >
              <Bell className="h-[18px] w-[18px]" />
              {unreadNotifs > 0 && <span className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full bg-forest" />}
            </button>
            <button
              onClick={() => navigate('/portal/profile')}
              className="h-9 w-9 rounded-control flex items-center justify-center text-ink-secondary hover:bg-surface-subtle"
              title="Profile"
            >
              <User className="h-[18px] w-[18px]" />
            </button>
            <button
              onClick={logout}
              className="h-9 w-9 rounded-control flex items-center justify-center text-ink-secondary hover:bg-status-error-bg hover:text-status-error"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-[17px] w-[17px]" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-5 pb-24">
        <Outlet />
      </main>

      <nav className="fixed bottom-0 inset-x-0 z-30 bg-surface border-t border-surface-border px-2 pt-1.5 pb-safe">
        <div className="max-w-3xl mx-auto flex items-center justify-around">
          {PORTAL_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center gap-0.5 py-1.5 px-2.5 rounded-control text-[11px] font-medium min-w-[58px] transition-colors',
                    isActive ? 'text-forest' : 'text-ink-muted hover:text-ink'
                  )
                }
              >
                <Icon className="h-5 w-5" strokeWidth={1.8} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
