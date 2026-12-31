import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  CalendarDays,
  CreditCard,
  FileText,
  GitPullRequest,
  Home,
  LogOut,
  Repeat,
  User,
} from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import { LanguageToggle, useI18n } from '@/app/providers/I18nProvider';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { cn } from '@/lib/formatting';

const PORTAL_NAV = [
  { to: '/portal/home', key: 'navHome', icon: Home },
  { to: '/portal/subscription', key: 'navPlan', icon: Repeat },
  { to: '/portal/deliveries', key: 'navHistory', icon: CalendarDays },
  { to: '/portal/requests', key: 'navRequests', icon: GitPullRequest },
  { to: '/portal/bills', key: 'navBills', icon: FileText },
];

export const PortalLayout: React.FC = () => {
  const { business, currentUser, db, mode, logout } = useApp();
  const { tr } = useI18n();
  const navigate = useNavigate();

  const unreadNotifs = db.notificationQueue.filter(
    (n) => n.customerId === currentUser?.customerId && n.status === 'sent'
  ).length;

  return (
    <div className="min-h-screen bg-surface-canvas flex flex-col">
      <a href="#portal-main" className="skip-link">
        Skip to main content
      </a>

      <header className="sticky top-0 z-20 bg-surface border-b-2 border-surface-border px-3 sm:px-4">
        <div className="max-w-3xl w-full mx-auto min-h-[60px] py-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo compact />
            <div className="leading-tight min-w-0">
              <p className="text-[15px] font-bold text-ink truncate">{business.name}</p>
              <p className="text-[11.5px] font-medium text-ink-secondary">{tr('registerSubtitle')}</p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <LanguageToggle className="hidden sm:inline-flex" />
            {mode === 'demo' && (
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-butter-soft text-butter-ink">
                Demo
              </span>
            )}
            <button
              onClick={() => navigate('/portal/payments')}
              className="h-11 w-11 rounded-control flex items-center justify-center text-ink-secondary hover:bg-surface-subtle hover:text-ink"
              title="Payments"
              aria-label="Payments"
            >
              <CreditCard className="h-5 w-5" />
            </button>
            <button
              onClick={() => navigate('/portal/notifications')}
              className="relative h-11 w-11 rounded-control flex items-center justify-center text-ink-secondary hover:bg-surface-subtle hover:text-ink"
              title="Notifications"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadNotifs > 0 && <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-forest" />}
            </button>
            <button
              onClick={() => navigate('/portal/profile')}
              className="h-11 w-11 rounded-control flex items-center justify-center text-ink-secondary hover:bg-surface-subtle hover:text-ink"
              title="Profile"
              aria-label="Profile"
            >
              <User className="h-5 w-5" />
            </button>
            <button
              onClick={logout}
              className="h-11 w-11 rounded-control flex items-center justify-center text-ink-secondary hover:bg-status-error-bg hover:text-status-error"
              title={tr('signOut')}
              aria-label={tr('signOut')}
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      <main id="portal-main" className="flex-1 w-full max-w-3xl mx-auto px-4 py-5 pb-28">
        <div className="sm:hidden flex justify-end mb-3">
          <LanguageToggle />
        </div>
        <Outlet />
      </main>

      <nav
        aria-label="Customer portal navigation"
        className="fixed bottom-0 inset-x-0 z-30 bg-surface border-t-2 border-surface-border px-1.5 pt-1.5 pb-safe"
      >
        <div className="max-w-3xl mx-auto flex items-center justify-around">
          {PORTAL_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center gap-0.5 py-1.5 px-2 rounded-control text-[11.5px] font-semibold min-w-[60px] min-h-[48px] justify-center transition-colors',
                    isActive ? 'text-forest bg-sage-light' : 'text-ink-secondary hover:text-ink'
                  )
                }
              >
                <Icon className="h-5 w-5" strokeWidth={1.9} />
                <span>{tr(item.key)}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
