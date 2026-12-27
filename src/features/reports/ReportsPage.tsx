import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileDown } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import { Button, Card, PageHeader, Select } from '@/components/ui/primitives';
import { MetricCell } from '@/components/ui/StatusBadge';
import { exportToCsv, formatINR, formatLitres, formatMonthLabel } from '@/lib/formatting';
import { downloadSummaryReportPdf } from '@/services/pdf/invoicePdf';

const CHART_COLORS = ['#244B3B', '#78917C', '#4778A5', '#C58A35'];

export const ReportsPage: React.FC = () => {
  const { db, business } = useApp();
  const [period, setPeriod] = useState('2026-12');

  const analytics = useMemo(() => {
    const filteredDeliveries = db.deliveryRecords.filter((d) =>
      period === 'all' ? true : d.deliveryDate.startsWith(period)
    );

    const deliveredRecords = filteredDeliveries.filter(
      (d) => d.status === 'delivered' || d.status === 'partial'
    );
    const totalLitres = deliveredRecords.reduce((s, d) => s + d.deliveredQuantity, 0);
    const revenuePaise = deliveredRecords.reduce((s, d) => s + d.totalAmountPaise, 0);
    const missedCount = filteredDeliveries.filter((d) => d.status === 'missed').length;
    const partialCount = filteredDeliveries.filter((d) => d.status === 'partial').length;
    const skippedCount = filteredDeliveries.filter((d) => d.status === 'customer_skipped').length;

    // Product split
    const productSplit = db.products.map((p) => ({
      name: p.name,
      litres:
        Math.round(
          deliveredRecords
            .filter((d) => d.productId === p.id)
            .reduce((s, d) => s + d.deliveredQuantity, 0) * 10
        ) / 10,
      revenuePaise: deliveredRecords
        .filter((d) => d.productId === p.id)
        .reduce((s, d) => s + d.totalAmountPaise, 0),
    }));

    // Daily litres trend (last 14 dates in period)
    const dailyMap = new Map<string, { cow: number; buffalo: number }>();
    for (const d of deliveredRecords) {
      const curr = dailyMap.get(d.deliveryDate) ?? { cow: 0, buffalo: 0 };
      if (d.productId === 'prod_cow') curr.cow += d.deliveredQuantity;
      else curr.buffalo += d.deliveredQuantity;
      dailyMap.set(d.deliveryDate, curr);
    }
    const dailySeries = Array.from(dailyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-14)
      .map(([date, vals]) => ({
        day: date.slice(8, 10),
        Cow: Math.round(vals.cow * 10) / 10,
        Buffalo: Math.round(vals.buffalo * 10) / 10,
      }));

    // Payment method split (verified payments only)
    const verifiedPay = db.payments.filter((p) => p.verificationStatus === 'verified');
    const methodMap = new Map<string, number>();
    for (const p of verifiedPay) {
      methodMap.set(p.method, (methodMap.get(p.method) ?? 0) + p.amountPaise);
    }
    const paymentMethods = Array.from(methodMap.entries()).map(([method, paise]) => ({
      name: method.replace('_', ' ').toUpperCase(),
      value: Math.round(paise / 100),
    }));

    // Customer-wise consumption table
    const customerRows = db.customers.map((c) => {
      const custDel = deliveredRecords.filter((d) => d.customerId === c.id);
      const litres = custDel.reduce((s, d) => s + d.deliveredQuantity, 0);
      const amountPaise = custDel.reduce((s, d) => s + d.totalAmountPaise, 0);
      const balancePaise = db.invoices
        .filter((i) => i.customerId === c.id)
        .reduce((s, i) => s + Math.max(0, i.balancePaise), 0);
      return {
        customer: c,
        litres,
        amountPaise,
        balancePaise,
        deliveries: custDel.length,
      };
    });

    return {
      totalLitres,
      revenuePaise,
      missedCount,
      partialCount,
      skippedCount,
      productSplit,
      dailySeries,
      paymentMethods,
      customerRows,
    };
  }, [db, period]);

  const handleCsv = () => {
    exportToCsv(
      `doodhtrack-report-${period}.csv`,
      ['Customer', 'Locality', 'Deliveries', 'Litres Delivered', 'Amount (INR)', 'Outstanding Balance (INR)'],
      analytics.customerRows.map((r) => [
        r.customer.name,
        r.customer.locality,
        r.deliveries,
        r.litres.toFixed(1),
        (r.amountPaise / 100).toFixed(2),
        (r.balancePaise / 100).toFixed(2),
      ])
    );
  };

  const handlePdf = () => {
    downloadSummaryReportPdf({
      title: 'Customer Consumption Report',
      subtitle: period === 'all' ? 'All Recorded History' : formatMonthLabel(period),
      businessName: business.name,
      headers: ['Customer', 'Locality', 'Deliveries', 'Litres', 'Sales (Rs.)', 'Due (Rs.)'],
      rows: analytics.customerRows.map((r) => [
        r.customer.name,
        r.customer.locality,
        r.deliveries,
        r.litres.toFixed(1),
        (r.amountPaise / 100).toFixed(2),
        (r.balancePaise / 100).toFixed(2),
      ]),
      filename: `doodhtrack-report-${period}.pdf`,
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports & Analytics"
        subtitle="Operational metrics calculated strictly from actual delivery and verified payment records."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select value={period} onChange={(e) => setPeriod(e.target.value)} className="w-40 h-9">
              <option value="2026-12">Dec 2026</option>
              <option value="2026-11">Nov 2026</option>
              <option value="all">All records</option>
            </Select>
            <Button variant="outline" size="sm" onClick={handleCsv}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button variant="outline" size="sm" onClick={handlePdf}>
              <FileDown className="h-3.5 w-3.5" /> PDF
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <MetricCell label="Total delivered" value={formatLitres(analytics.totalLitres)} tone="forest" />
        <MetricCell label="Actual sales" value={formatINR(analytics.revenuePaise)} />
        <MetricCell label="Missed deliveries" value={analytics.missedCount} tone={analytics.missedCount > 0 ? 'error' : 'default'} />
        <MetricCell label="Partial deliveries" value={analytics.partialCount} tone={analytics.partialCount > 0 ? 'warning' : 'default'} />
        <MetricCell label="Customer skips" value={analytics.skippedCount} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-8 p-5">
          <h2 className="text-[15px] font-semibold text-ink mb-1">Daily Litres — Cow vs Buffalo</h2>
          <p className="text-[12px] text-ink-muted mb-4">Actual delivered quantities across recent dates</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.dailySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8EAE5" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#737B75' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#737B75' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E8EAE5',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Cow" stackId="a" fill="#244B3B" radius={[0, 0, 0, 0]} />
                <Bar dataKey="Buffalo" stackId="a" fill="#78917C" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-4 p-5">
          <h2 className="text-[15px] font-semibold text-ink mb-1">Verified Collections</h2>
          <p className="text-[12px] text-ink-muted mb-4">Cash vs UPI vs bank transfer</p>
          {analytics.paymentMethods.length === 0 ? (
            <p className="text-[13px] text-ink-secondary py-12 text-center">No verified payments yet.</p>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.paymentMethods}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={2}
                  >
                    {analytics.paymentMethods.map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => `₹${v.toLocaleString('en-IN')}`} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="flex flex-wrap gap-3 justify-center mt-2">
            {analytics.paymentMethods.map((m, i) => (
              <div key={m.name} className="flex items-center gap-1.5 text-[12px] text-ink-secondary">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                {m.name}: ₹{m.value.toLocaleString('en-IN')}
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Customer-wise consumption table */}
      <Card className="overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-surface-border">
          <h2 className="text-[15px] font-semibold text-ink">Customer-wise Consumption</h2>
        </div>
        <table className="w-full text-left border-collapse text-[13.5px]">
          <thead>
            <tr className="border-b border-surface-border bg-surface-subtle/60 text-[11.5px] uppercase text-ink-secondary">
              <th className="py-2.5 px-4">Customer</th>
              <th className="py-2.5 px-4">Locality</th>
              <th className="py-2.5 px-4 text-right">Deliveries</th>
              <th className="py-2.5 px-4 text-right">Litres</th>
              <th className="py-2.5 px-4 text-right">Amount</th>
              <th className="py-2.5 px-4 text-right">Outstanding</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border">
            {analytics.customerRows.map((row) => (
              <tr key={row.customer.id}>
                <td className="py-2.5 px-4 font-medium text-ink">{row.customer.name}</td>
                <td className="py-2.5 px-4 text-ink-secondary">{row.customer.locality}</td>
                <td className="py-2.5 px-4 text-right tabular-nums">{row.deliveries}</td>
                <td className="py-2.5 px-4 text-right tabular-nums">{formatLitres(row.litres)}</td>
                <td className="py-2.5 px-4 text-right tabular-nums font-medium">{formatINR(row.amountPaise)}</td>
                <td className="py-2.5 px-4 text-right tabular-nums text-status-error">
                  {formatINR(row.balancePaise)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
};
