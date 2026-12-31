import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, FileText, GitPullRequest } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import { useI18n } from '@/app/providers/I18nProvider';
import { MilkCardCalendar } from '@/components/shared/MilkCardCalendar';
import { Button, Card } from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  formatDateDDMMMYYYY,
  formatINR,
  formatLitres,
  formatTime12h,
  getISTGreeting,
} from '@/lib/formatting';

export const PortalHomePage: React.FC = () => {
  const { db, currentUser, todayIST } = useApp();
  const { locale, tr } = useI18n();
  const customerId = currentUser?.customerId ?? '';
  const customer = db.customers.find((c) => c.id === customerId);

  const info = useMemo(() => {
    const allCustomerDeliveries = db.deliveryRecords.filter((d) => d.customerId === customerId);
    const todayDeliveries = allCustomerDeliveries
      .filter((d) => d.deliveryDate === todayIST)
      .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));

    const lastDelivery = allCustomerDeliveries
      .filter((d) => d.status === 'delivered' || d.status === 'partial')
      .sort((a, b) => b.deliveryDate.localeCompare(a.deliveryDate))[0];

    const currentMonth = todayIST.slice(0, 7);
    const monthChargesPaise = allCustomerDeliveries
      .filter(
        (d) =>
          d.deliveryDate.startsWith(currentMonth) &&
          (d.status === 'delivered' || d.status === 'partial')
      )
      .reduce((s, d) => s + d.totalAmountPaise, 0);

    const outstandingPaise = db.invoices
      .filter((i) => i.customerId === customerId)
      .reduce((s, i) => s + Math.max(0, i.balancePaise), 0);

    const pendingRequests = db.changeRequests.filter(
      (r) => r.customerId === customerId && r.status === 'pending'
    ).length;

    return {
      allCustomerDeliveries,
      todayDeliveries,
      lastDelivery,
      monthChargesPaise,
      outstandingPaise,
      pendingRequests,
    };
  }, [db, customerId, todayIST]);

  const productName = (id: string) => db.products.find((p) => p.id === id)?.name ?? 'Milk';

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[13.5px] font-semibold text-ink-secondary">{formatDateDDMMMYYYY(todayIST)}</p>
        <h1 className="text-[26px] font-bold tracking-tight text-ink mt-0.5">
          {locale === 'hi'
            ? `नमस्ते, ${(customer?.name ?? currentUser?.name ?? '').split(' ')[0]}`
            : `${getISTGreeting()}, ${(customer?.name ?? currentUser?.name ?? 'Customer').split(' ')[0]}`}
        </h1>
      </div>

      {/* Prominent Today's Delivery Register Card */}
      <Card className="overflow-hidden border-2 border-forest">
        <div className="px-5 py-3 bg-forest text-white flex items-center justify-between">
          <p className="text-[13px] font-bold uppercase tracking-wider">{tr('todaysDelivery')}</p>
          {customer?.customerCode && (
            <span className="px-2 py-0.5 rounded bg-butter text-butter-ink text-[11.5px] font-bold">
              {customer.customerCode}
            </span>
          )}
        </div>
        <div className="p-4 space-y-2.5 bg-surface">
          {info.todayDeliveries.length === 0 ? (
            <p className="text-[15px] text-ink-secondary py-2">
              {locale === 'hi'
                ? 'आज के लिए कोई दूध डिलीवरी तय नहीं है।'
                : 'No milk delivery scheduled for today.'}
            </p>
          ) : (
            info.todayDeliveries.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between gap-3 bg-surface-canvas border border-surface-border rounded-control px-4 py-3"
              >
                <div>
                  <p className="text-[16px] font-bold text-ink">
                    {productName(d.productId)} ·{' '}
                    <span className="tabular-nums">
                      {formatLitres(d.deliveredQuantity || d.expectedQuantity)}
                    </span>
                  </p>
                  <p className="text-[13.5px] text-ink-secondary flex items-center gap-1.5 mt-0.5 tabular-nums">
                    <Clock className="h-4 w-4 text-forest" /> {formatTime12h(d.scheduledTime)}
                  </p>
                </div>
                <StatusBadge status={d.status} />
              </div>
            ))
          )}
        </div>
      </Card>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3">
        <Card className="p-4">
          <p className="text-[13px] font-semibold text-ink-secondary">{tr('thisMonthSoFar')}</p>
          <p className="text-[24px] font-bold tabular-nums text-forest mt-1">
            {formatINR(info.monthChargesPaise)}
          </p>
          <p className="text-[12px] text-ink-muted mt-0.5">
            {locale === 'hi' ? 'केवल दिया गया दूध' : 'Actual delivered only'}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[13px] font-semibold text-ink-secondary">{tr('outstandingBalance')}</p>
          <p
            className={`text-[24px] font-bold tabular-nums mt-1 ${
              info.outstandingPaise > 0 ? 'text-status-error' : 'text-status-success'
            }`}
          >
            {formatINR(info.outstandingPaise)}
          </p>
          <Link
            to="/portal/payments"
            className="text-[12.5px] text-forest font-semibold mt-0.5 inline-block hover:underline"
          >
            {info.outstandingPaise > 0 ? `${tr('submitUpiPayment')} →` : tr('allBillsPaid')}
          </Link>
        </Card>
      </div>

      {/* Signature Monthly Milk Card Calendar */}
      <MilkCardCalendar
        records={info.allCustomerDeliveries}
        products={db.products}
        initialMonth={todayIST.slice(0, 7)}
        todayKey={todayIST}
        title={tr('milkCard')}
      />

      {/* Quick Actions */}
      <Card className="divide-y divide-surface-border">
        <div className="p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[12.5px] font-semibold text-ink-muted">{tr('lastDelivered')}</p>
            <p className="text-[14.5px] font-semibold text-ink mt-0.5">
              {info.lastDelivery
                ? `${formatDateDDMMMYYYY(info.lastDelivery.deliveryDate)} · ${formatLitres(info.lastDelivery.deliveredQuantity)} ${productName(info.lastDelivery.productId)}`
                : locale === 'hi'
                  ? 'अभी कोई डिलीवरी दर्ज नहीं है'
                  : 'No completed deliveries yet'}
            </p>
          </div>
          <Link to="/portal/requests">
            <Button variant="secondary" size="sm">
              <GitPullRequest className="h-4 w-4" /> {tr('requestChange')}
            </Button>
          </Link>
        </div>

        <Link to="/portal/bills" className="p-4 min-h-[52px] flex items-center justify-between hover:bg-surface-canvas/70">
          <span className="flex items-center gap-2.5 text-[15px] font-semibold text-ink">
            <FileText className="h-5 w-5 text-forest" />
            {locale === 'hi' ? 'मासिक बिल और PDF डाउनलोड करें' : 'View & download monthly PDF bills'}
          </span>
          <ArrowRight className="h-5 w-5 text-ink-secondary" />
        </Link>
      </Card>
    </div>
  );
};
