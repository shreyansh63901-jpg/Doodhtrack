import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BellOff,
  Check,
  CreditCard,
  GitPullRequest,
  Navigation,
  Plus,
  Truck,
  UserPlus,
} from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import { useI18n } from '@/app/providers/I18nProvider';
import { Button, Card, EmptyState } from '@/components/ui/primitives';
import { MetricCell, StatusBadge } from '@/components/ui/StatusBadge';
import {
  buildMapsUrl,
  formatDateDDMMMYYYY,
  formatINR,
  formatLitres,
  formatTime12h,
  getISTGreeting,
} from '@/lib/formatting';

export const DashboardPage: React.FC = () => {
  const { db, business, todayIST, updateDelivery, generateDeliveriesForDate } = useApp();
  const { locale, tr } = useI18n();
  const navigate = useNavigate();

  const currentMonth = todayIST.slice(0, 7);

  const metrics = useMemo(() => {
    const activeCustomers = db.customers.filter((c) => c.status === 'active').length;
    const todayDeliveries = db.deliveryRecords
      .filter((d) => d.deliveryDate === todayIST)
      .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));

    const expectedLitres = todayDeliveries.reduce((sum, d) => sum + d.expectedQuantity, 0);
    const deliveredLitres = todayDeliveries
      .filter((d) => d.status === 'delivered' || d.status === 'partial')
      .reduce((sum, d) => sum + d.deliveredQuantity, 0);
    const pendingCount = todayDeliveries.filter(
      (d) => d.status === 'scheduled' || d.status === 'out_for_delivery'
    ).length;

    const monthSalesPaise = db.deliveryRecords
      .filter(
        (d) =>
          d.deliveryDate.startsWith(currentMonth) &&
          (d.status === 'delivered' || d.status === 'partial')
      )
      .reduce((sum, d) => sum + d.totalAmountPaise, 0);

    const outstandingPaise = db.invoices.reduce((sum, i) => sum + Math.max(0, i.balancePaise), 0);

    const pendingRequests = db.changeRequests.filter((r) => r.status === 'pending');
    const overdueInvoices = db.invoices.filter((i) => i.status === 'overdue');
    const missedToday = db.deliveryRecords.filter(
      (d) => d.deliveryDate === todayIST && d.status === 'missed'
    );
    const failedNotifications = db.notificationQueue.filter((n) => n.status === 'failed');
    const pendingUpiClaims = db.payments.filter((p) => p.verificationStatus === 'pending');

    return {
      activeCustomers,
      todayDeliveries,
      expectedLitres,
      deliveredLitres,
      pendingCount,
      monthSalesPaise,
      outstandingPaise,
      pendingRequests,
      overdueInvoices,
      missedToday,
      failedNotifications,
      pendingUpiClaims,
    };
  }, [db, todayIST, currentMonth]);

  const customerMap = useMemo(() => new Map(db.customers.map((c) => [c.id, c])), [db.customers]);
  const productMap = useMemo(() => new Map(db.products.map((p) => [p.id, p])), [db.products]);

  const greeting = getISTGreeting();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-[12.5px] font-medium text-forest">{business.name}</p>
          <h1 className="text-[24px] md:text-[28px] font-semibold tracking-tight text-ink mt-0.5">
            {greeting}
          </h1>
          <p className="text-[13.5px] text-ink-secondary mt-0.5">
            {formatDateDDMMMYYYY(todayIST)} · Morning delivery operations (IST)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate('/admin/customers?new=1')}>
            <UserPlus className="h-4 w-4" /> {tr('addCustomer')}
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate('/admin/payments?new=1')}>
            <CreditCard className="h-4 w-4" /> {tr('recordPayment')}
          </Button>
          <Button size="sm" onClick={() => navigate('/admin/deliveries')}>
            <Truck className="h-4 w-4" /> {tr('deliveryRun')}
          </Button>
        </div>
      </div>

      {/* Summary metrics (computed strictly from real records) */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <MetricCell label={tr('activeCustomers')} value={metrics.activeCustomers} hint={`${db.customers.length} total`} />
        <MetricCell
          label={tr('expectedLitres')}
          value={formatLitres(metrics.expectedLitres)}
          hint={`${metrics.todayDeliveries.length} drops`}
        />
        <MetricCell
          label={tr('deliveredLitres')}
          value={formatLitres(metrics.deliveredLitres)}
          tone="forest"
          hint={
            metrics.expectedLitres > 0
              ? `${Math.round((metrics.deliveredLitres / metrics.expectedLitres) * 100)}% completed`
              : locale === 'hi'
                ? 'अभी कोई डिलीवरी नहीं'
                : 'No drops yet'
          }
        />
        <MetricCell
          label={tr('pendingDrops')}
          value={metrics.pendingCount}
          tone={metrics.pendingCount > 0 ? 'warning' : 'default'}
          hint={locale === 'hi' ? 'तय / रास्ते में' : 'Scheduled / in transit'}
        />
        <MetricCell
          label={tr('monthSales')}
          value={formatINR(metrics.monthSalesPaise)}
          hint={locale === 'hi' ? 'दिया गया दूध' : 'Actual delivered'}
        />
        <MetricCell
          label={tr('outstandingDues')}
          value={formatINR(metrics.outstandingPaise)}
          tone={metrics.outstandingPaise > 0 ? 'error' : 'default'}
          hint={locale === 'hi' ? 'जारी बिलों पर' : 'Across issued bills'}
        />
      </div>

      {/* Main split: Delivery Queue + Operational Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Today's Delivery Queue */}
        <Card className="lg:col-span-8 overflow-hidden">
          <div className="px-5 py-4 bg-forest text-white flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-bold">{tr('todaysQueue')}</h2>
              <p className="text-[12.5px] text-white/85">
                {locale === 'hi' ? 'सुबह के तय समय के अनुसार' : 'Sorted by individual customer delivery time'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {metrics.todayDeliveries.length === 0 && (
                <Button size="sm" variant="secondary" onClick={() => generateDeliveriesForDate(todayIST)}>
                  <Plus className="h-4 w-4" /> {tr('generateSync')}
                </Button>
              )}
              <Link
                to="/admin/deliveries"
                className="text-[13px] font-semibold text-butter hover:underline inline-flex items-center gap-1"
              >
                {locale === 'hi' ? 'सभी देखें' : 'View all'} <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {metrics.todayDeliveries.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<Truck className="h-5 w-5" />}
                title="No deliveries generated for today"
                description="Generate today’s delivery queue from eligible active subscriptions. Paused accounts are automatically skipped."
                action={
                  <Button size="sm" onClick={() => generateDeliveriesForDate(todayIST)}>
                    Generate today’s deliveries
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-surface-border">
              {metrics.todayDeliveries.map((del) => {
                const customer = customerMap.get(del.customerId);
                const product = productMap.get(del.productId);
                const canAct = del.status === 'scheduled' || del.status === 'out_for_delivery';
                return (
                  <div
                    key={del.id}
                    className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-canvas/60 transition-colors"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-[68px] shrink-0 pt-0.5">
                        <p className="text-[13px] font-semibold tabular-nums text-ink">
                          {formatTime12h(del.scheduledTime)}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Link
                            to={`/admin/customers/${del.customerId}`}
                            className="text-[14px] font-medium text-ink hover:text-forest"
                          >
                            {customer?.name ?? 'Customer'}
                          </Link>
                          <StatusBadge status={del.status} />
                        </div>
                        <p className="text-[12.5px] text-ink-secondary mt-0.5 truncate">
                          {product?.name ?? 'Milk'} ·{' '}
                          <span className="font-medium text-ink tabular-nums">
                            {formatLitres(del.expectedQuantity)}
                          </span>{' '}
                          · {customer?.locality ?? '—'}
                        </p>
                      </div>
                    </div>

                      <div className="flex items-center gap-2 sm:shrink-0 pl-[82px] sm:pl-0">
                      {customer && (
                        <a
                          href={buildMapsUrl({
                            latitude: customer.latitude,
                            longitude: customer.longitude,
                            address: customer.address,
                            landmark: customer.landmark,
                            locality: customer.locality,
                          })}
                          target="_blank"
                          rel="noreferrer"
                          className="h-11 w-11 rounded-control border border-surface-border flex items-center justify-center text-ink-secondary hover:text-forest hover:bg-sage-light"
                          title="Open in Google Maps"
                          aria-label={`Open ${customer.name}'s address in Google Maps`}
                        >
                          <Navigation className="h-4 w-4" />
                        </a>
                      )}
                      {canAct ? (
                        <>
                          {del.status === 'scheduled' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                updateDelivery({ deliveryId: del.id, newStatus: 'out_for_delivery' })
                              }
                            >
                              On way
                            </Button>
                          )}
                          <Button
                            size="sm"
                            onClick={() =>
                              updateDelivery({
                                deliveryId: del.id,
                                newStatus: 'delivered',
                                deliveredQuantity: del.expectedQuantity,
                              })
                            }
                          >
                            <Check className="h-3.5 w-3.5" /> Delivered
                          </Button>
                        </>
                      ) : (
                        <span className="text-[12px] text-ink-muted tabular-nums">
                          {del.deliveredQuantity > 0
                            ? `${formatLitres(del.deliveredQuantity)} · ${formatINR(del.totalAmountPaise)}`
                            : 'No charge'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Right rail: Actionable Alerts & Pending Requests */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="p-5">
            <h2 className="text-[15px] font-semibold text-ink mb-3.5">Attention needed</h2>
            <div className="space-y-2.5">
              <Link
                to="/admin/requests"
                className="flex items-center justify-between p-3 rounded-control border border-surface-border hover:bg-surface-canvas transition-colors"
              >
                <span className="flex items-center gap-2.5 text-[13px] font-medium text-ink">
                  <GitPullRequest className="h-4 w-4 text-status-warning" />
                  Quantity change requests
                </span>
                <span className="text-[12.5px] font-semibold tabular-nums text-status-warning">
                  {metrics.pendingRequests.length}
                </span>
              </Link>

              <Link
                to="/admin/payments"
                className="flex items-center justify-between p-3 rounded-control border border-surface-border hover:bg-surface-canvas transition-colors"
              >
                <span className="flex items-center gap-2.5 text-[13px] font-medium text-ink">
                  <CreditCard className="h-4 w-4 text-status-info" />
                  UPI claims to verify
                </span>
                <span className="text-[12.5px] font-semibold tabular-nums text-status-info">
                  {metrics.pendingUpiClaims.length}
                </span>
              </Link>

              <Link
                to="/admin/billing"
                className="flex items-center justify-between p-3 rounded-control border border-surface-border hover:bg-surface-canvas transition-colors"
              >
                <span className="flex items-center gap-2.5 text-[13px] font-medium text-ink">
                  <AlertCircle className="h-4 w-4 text-status-error" />
                  Overdue invoices
                </span>
                <span className="text-[12.5px] font-semibold tabular-nums text-status-error">
                  {metrics.overdueInvoices.length}
                </span>
              </Link>

              <Link
                to="/admin/notifications"
                className="flex items-center justify-between p-3 rounded-control border border-surface-border hover:bg-surface-canvas transition-colors"
              >
                <span className="flex items-center gap-2.5 text-[13px] font-medium text-ink">
                  <BellOff className="h-4 w-4 text-ink-secondary" />
                  Failed notifications
                </span>
                <span className="text-[12.5px] font-semibold tabular-nums text-ink-secondary">
                  {metrics.failedNotifications.length}
                </span>
              </Link>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-[15px] font-semibold text-ink mb-3">Quick actions</h2>
            <div className="grid grid-cols-1 gap-2">
              <Button variant="secondary" className="justify-between" onClick={() => navigate('/admin/requests')}>
                <span>Review pending requests</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button variant="outline" className="justify-between" onClick={() => navigate('/admin/billing')}>
                <span>Preview monthly bills</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button variant="outline" className="justify-between" onClick={() => navigate('/admin/reports')}>
                <span>Export consumption report</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
