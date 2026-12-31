import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  CalendarDays,
  CreditCard,
  FileText,
  GitPullRequest,
  LayoutDashboard,
  LogOut,
  Menu,
  Milk,
  MoreHorizontal,
  Repeat,
  Search,
  Settings,
  Truck,
  Users,
  BarChart3,
  X,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import { LanguageToggle, useI18n } from '@/app/providers/I18nProvider';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { cn } from '@/lib/formatting';

const PRIMARY_NAV = [
  { to: '/admin/dashboard', key: 'navDashboard', icon: LayoutDashboard },
  { to: '/admin/deliveries', key: 'navDeliveries', icon: Truck },
  { to: '/admin/customers', key: 'navCustomers', icon: Users },
  { to: '/admin/requests', key: 'navRequests', icon: GitPullRequest, badgeKey: 'requests' as const },
  { to: '/admin/billing', key: 'navBilling', icon: FileText },
];

const SECONDARY_NAV = [
  { to: '/admin/subscriptions', key: 'navSubscriptions', icon: Repeat },
  { to: '/admin/products', key: 'navProducts', icon: Milk },
  { to: '/admin/calendar', key: 'navCalendar', icon: CalendarDays },
  { to: '/admin/payments', key: 'navPayments', icon: CreditCard, badgeKey: 'payments' as const },
  { to: '/admin/notifications', key: 'navNotifications', icon: Bell, badgeKey: 'notifs' as const },
  { to: '/admin/reports', key: 'navReports', icon: BarChart3 },
  { to: '/admin/settings', key: 'navSettings', icon: Settings },
];

export const AdminLayout: React.FC = () => {
  const { db, business, currentUser, mode, logout, resetDemoData } = useApp();
  const { tr } = useI18n();
  const navigate = useNavigate();
  const [moreOpen, setMoreOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const pendingRequests = db.changeRequests.filter((r) => r.status === 'pending').length;
  const pendingUpi = db.payments.filter((p) => p.verificationStatus === 'pending').length;
  const failedNotifs = db.notificationQueue.filter((n) => n.status === 'failed').length;

  const getBadge = (key?: 'requests' | 'payments' | 'notifs') => {
    if (key === 'requests') return pendingRequests;
    if (key === 'payments') return pendingUpi;
    if (key === 'notifs') return failedNotifs;
    return 0;
  };

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/admin/customers?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const renderNavLink = (item: (typeof PRIMARY_NAV)[number] | (typeof SECONDARY_NAV)[number], onClick?: () => void) => {
    const Icon = item.icon;
    const count = getBadge('badgeKey' in item ? item.badgeKey : undefined);
    return (
      <NavLink
        key={item.to}
        to={item.to}
        onClick={onClick}
        className={({ isActive }) =>
          cn(
            'flex items-center justify-between gap-2.5 px-3 py-2 rounded-control text-[13.5px] font-medium transition-colors duration-ui',
            isActive
              ? 'bg-sage-light text-forest'
              : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink'
          )
        }
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.9} />
          <span className="truncate">{tr(item.key)}</span>
        </span>
        {count > 0 && (
          <span className="text-[11.5px] font-bold px-1.5 py-0.5 rounded-md bg-butter text-butter-ink tabular-nums">
            {count}
          </span>
        )}
      </NavLink>
    );
  };

  return (
    <div className="min-h-screen bg-surface-canvas flex flex-col lg:flex-row">
      <a href="#admin-main" className="skip-link">
        Skip to main content
      </a>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[240px] lg:fixed lg:inset-y-0 lg:left-0 bg-surface border-r border-surface-border z-30">
        <div className="px-5 h-16 flex items-center justify-between border-b border-surface-border">
          <BrandLogo />
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          <div className="space-y-0.5">
            <p className="px-3 mb-1.5 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              Operations
            </p>
            {PRIMARY_NAV.map((item) => renderNavLink(item))}
          </div>
          <div className="space-y-0.5">
            <p className="px-3 mb-1.5 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              Manage
            </p>
            {SECONDARY_NAV.map((item) => renderNavLink(item))}
          </div>
        </nav>

        <div className="p-3 border-t border-surface-border space-y-2">
          {mode === 'demo' && (
            <div className="px-3 py-2 rounded-control bg-status-warning-bg border border-status-warning/20 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-status-warning uppercase tracking-wide">Demo / Seed Mode</p>
                <p className="text-[11px] text-ink-secondary truncate">Firebase env not set</p>
              </div>
              <button
                onClick={resetDemoData}
                title="Reset demo seed data"
                className="text-ink-secondary hover:text-ink p-1 rounded"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 px-2 py-1.5">
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-ink truncate">{currentUser?.name}</p>
              <p className="text-[11.5px] text-ink-muted truncate">{business.name}</p>
            </div>
            <button
              onClick={logout}
              className="p-2 rounded-control text-ink-secondary hover:bg-surface-subtle hover:text-status-error transition-colors"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 lg:pl-[240px] flex flex-col min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-20 h-14 lg:h-16 bg-surface/95 backdrop-blur border-b border-surface-border px-4 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 lg:hidden">
            <button
              onClick={() => setMoreOpen(true)}
              className="h-9 w-9 rounded-control flex items-center justify-center text-ink-secondary hover:bg-surface-subtle"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <BrandLogo />
          </div>

          <form onSubmit={handleGlobalSearch} className="hidden md:flex items-center flex-1 max-w-md relative">
            <Search className="h-4 w-4 text-ink-muted absolute left-3 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search customers by name, phone, or locality..."
              className="w-full h-9 pl-9 pr-3 rounded-control bg-surface-subtle border border-transparent focus:bg-surface focus:border-surface-border text-[13px] text-ink placeholder:text-ink-muted transition-colors"
            />
          </form>

          <div className="flex items-center gap-2">
            <LanguageToggle />
            {mode === 'demo' && (
              <span className="lg:hidden text-[11px] font-bold px-2 py-0.5 rounded bg-butter-soft text-butter-ink">
                Demo
              </span>
            )}
            <button
              onClick={() => navigate('/admin/notifications')}
              className="relative h-10 w-10 rounded-control flex items-center justify-center text-ink-secondary hover:bg-surface-subtle hover:text-ink transition-colors"
              aria-label="Notifications"
            >
              <Bell className="h-[19px] w-[19px]" />
              {failedNotifs + pendingRequests > 0 && (
                <span className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full bg-status-error border border-surface" />
              )}
            </button>
            <button
              onClick={() => navigate('/admin/settings')}
              className="hidden sm:flex items-center gap-2 pl-2 pr-3 py-1 rounded-control hover:bg-surface-subtle transition-colors"
            >
              <div className="h-7 w-7 rounded-full bg-forest text-white text-[11.5px] font-semibold flex items-center justify-center">
                {currentUser?.name.slice(0, 1).toUpperCase() ?? 'A'}
              </div>
              <span className="text-[13px] font-medium text-ink hidden md:inline">{currentUser?.name}</span>
            </button>
          </div>
        </header>

        <main id="admin-main" className="flex-1 w-full max-w-[1280px] mx-auto px-4 lg:px-8 py-5 lg:py-7 pb-24 lg:pb-10">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav aria-label="Primary navigation" className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface border-t-2 border-surface-border px-1 pt-1.5 pb-safe flex items-center justify-around">
        {[
          { to: '/admin/dashboard', key: 'navDashboard', icon: LayoutDashboard },
          { to: '/admin/deliveries', key: 'navDeliveries', icon: Truck },
          { to: '/admin/customers', key: 'navCustomers', icon: Users },
          { to: '/admin/requests', key: 'navRequests', icon: GitPullRequest, count: pendingRequests },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'relative flex flex-col items-center gap-0.5 py-1.5 px-2.5 rounded-control text-[12px] font-semibold min-w-[60px] min-h-[48px] justify-center',
                  isActive ? 'text-forest bg-sage-light' : 'text-ink-secondary'
                )
              }
            >
              <Icon className="h-5 w-5" strokeWidth={1.9} />
              <span>{tr(item.key)}</span>
              {Boolean(item.count && item.count > 0) && (
                <span className="absolute top-1 right-2 h-2.5 w-2.5 rounded-full bg-status-error border border-surface" />
              )}
            </NavLink>
          );
        })}
        <button
          onClick={() => setMoreOpen(true)}
          className="flex flex-col items-center gap-0.5 py-1.5 px-2.5 rounded-control text-[12px] font-semibold text-ink-secondary min-w-[60px] min-h-[48px] justify-center"
        >
          <MoreHorizontal className="h-5 w-5" />
          <span>{tr('navMore')}</span>
        </button>
      </nav>

      {/* Mobile More Drawer */}
      {moreOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex" onClick={() => setMoreOpen(false)}>
          <div className="fixed inset-0 bg-ink/35" />
          <div
            className="relative w-72 max-w-[85vw] bg-surface h-full flex flex-col shadow-popover"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 h-14 flex items-center justify-between border-b border-surface-border">
              <BrandLogo />
              <button onClick={() => setMoreOpen(false)} className="p-2 text-ink-secondary">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {[...PRIMARY_NAV, ...SECONDARY_NAV].map((item) => renderNavLink(item, () => setMoreOpen(false)))}
            </div>
            <div className="p-3 border-t border-surface-border flex items-center justify-between">
              <span className="text-[13px] font-medium text-ink">{currentUser?.name}</span>
              <button
                onClick={logout}
                className="flex items-center gap-1.5 text-[13px] text-status-error px-2 py-1 rounded-control hover:bg-status-error-bg"
              >
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
