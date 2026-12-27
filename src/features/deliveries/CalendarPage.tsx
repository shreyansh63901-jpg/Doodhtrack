import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useApp } from '@/app/providers/AppProvider';
import { Button, Card, PageHeader } from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  addDaysToDateKey,
  formatDateDDMMMYYYY,
  formatLitres,
  formatMonthLabel,
  formatTime12h,
  getMonthRange,
} from '@/lib/formatting';

export const CalendarPage: React.FC = () => {
  const { db, todayIST } = useApp();
  const [view, setView] = useState<'day' | 'week' | 'month'>('month');
  const [anchorDate, setAnchorDate] = useState(todayIST);

  const monthKey = anchorDate.slice(0, 7);
  const { start, end } = getMonthRange(monthKey);

  const byDate = useMemo(() => {
    const map = new Map<string, { delivered: number; missed: number; pending: number; litres: number }>();
    for (const d of db.deliveryRecords) {
      const curr = map.get(d.deliveryDate) ?? { delivered: 0, missed: 0, pending: 0, litres: 0 };
      if (d.status === 'delivered' || d.status === 'partial') {
        curr.delivered += 1;
        curr.litres += d.deliveredQuantity;
      } else if (d.status === 'missed') {
        curr.missed += 1;
      } else if (d.status === 'scheduled' || d.status === 'out_for_delivery') {
        curr.pending += 1;
      }
      map.set(d.deliveryDate, curr);
    }
    return map;
  }, [db.deliveryRecords]);

  const monthDays = useMemo(() => {
    const firstDow = new Date(`${start}T00:00:00Z`).getUTCDay();
    const totalDays = Number(end.slice(8, 10));
    const cells: Array<string | null> = [];
    for (let i = 0; i < firstDow; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) {
      cells.push(`${monthKey}-${String(d).padStart(2, '0')}`);
    }
    return cells;
  }, [start, end, monthKey]);

  const weekDays = useMemo(() => {
    const dow = new Date(`${anchorDate}T00:00:00Z`).getUTCDay();
    const sunday = addDaysToDateKey(anchorDate, -dow);
    return Array.from({ length: 7 }, (_, i) => addDaysToDateKey(sunday, i));
  }, [anchorDate]);

  const dayDeliveries = useMemo(
    () =>
      db.deliveryRecords
        .filter((d) => d.deliveryDate === anchorDate)
        .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime)),
    [db.deliveryRecords, anchorDate]
  );

  const shift = (dir: -1 | 1) => {
    if (view === 'day') setAnchorDate(addDaysToDateKey(anchorDate, dir));
    else if (view === 'week') setAnchorDate(addDaysToDateKey(anchorDate, dir * 7));
    else {
      const [y, m] = monthKey.split('-').map(Number);
      const dt = new Date(Date.UTC(y, m - 1 + dir, 1));
      setAnchorDate(`${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-01`);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Delivery Calendar"
        subtitle="Inspect daily, weekly, and monthly delivery coverage across all routes."
        actions={
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-control border border-surface-border bg-surface p-0.5">
              {(['day', 'week', 'month'] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={`px-3 py-1.5 rounded-[7px] text-[12.5px] font-medium capitalize transition-colors ${
                    view === v ? 'bg-forest text-white' : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
            <div className="inline-flex items-center gap-1">
              <Button variant="outline" size="icon" onClick={() => shift(-1)} aria-label="Previous">
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm" onClick={() => setAnchorDate(todayIST)}>Today</Button>
              <Button variant="outline" size="icon" onClick={() => shift(1)} aria-label="Next">
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        }
      />

      <p className="text-[15px] font-semibold text-ink">
        {view === 'month' ? formatMonthLabel(monthKey) : formatDateDDMMMYYYY(anchorDate)}
      </p>

      {view === 'month' && (
        <Card className="p-3 sm:p-4 overflow-x-auto">
          <div className="grid grid-cols-7 gap-1.5 min-w-[520px]">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="text-center text-[11.5px] font-medium text-ink-muted py-1">
                {d}
              </div>
            ))}
            {monthDays.map((key, idx) => {
              if (!key) return <div key={`empty_${idx}`} className="h-20" />;
              const stats = byDate.get(key);
              const isToday = key === todayIST;
              return (
                <button
                  key={key}
                  onClick={() => {
                    setAnchorDate(key);
                    setView('day');
                  }}
                  className={`h-20 p-2 rounded-control border text-left flex flex-col justify-between transition-colors hover:bg-sage-light/40 ${
                    isToday ? 'border-forest bg-sage-light/30' : 'border-surface-border bg-surface'
                  }`}
                >
                  <span className={`text-[12px] font-semibold tabular-nums ${isToday ? 'text-forest' : 'text-ink'}`}>
                    {Number(key.slice(8, 10))}
                  </span>
                  {stats ? (
                    <div className="text-[11px] space-y-0.5 tabular-nums">
                      <p className="text-status-success font-medium">{formatLitres(stats.litres)}</p>
                      {stats.missed > 0 && <p className="text-status-error">{stats.missed} missed</p>}
                      {stats.pending > 0 && <p className="text-status-warning">{stats.pending} pending</p>}
                    </div>
                  ) : (
                    <span className="text-[10.5px] text-ink-muted">—</span>
                  )}
                </button>
              );
            })}
          </div>
        </Card>
      )}

      {view === 'week' && (
        <div className="grid grid-cols-1 sm:grid-cols-7 gap-2.5">
          {weekDays.map((key) => {
            const stats = byDate.get(key);
            return (
              <Card
                key={key}
                className={`p-3.5 cursor-pointer hover:bg-sage-light/30 ${key === todayIST ? 'border-forest' : ''}`}
                onClick={() => {
                  setAnchorDate(key);
                  setView('day');
                }}
              >
                <p className="text-[12px] font-semibold text-ink">{formatDateDDMMMYYYY(key)}</p>
                {stats ? (
                  <div className="mt-2.5 space-y-1 text-[12px] tabular-nums">
                    <p className="text-forest font-medium">{formatLitres(stats.litres)} delivered</p>
                    <p className="text-ink-secondary">{stats.delivered} completed</p>
                    {stats.missed > 0 && <p className="text-status-error">{stats.missed} missed</p>}
                    {stats.pending > 0 && <p className="text-status-warning">{stats.pending} pending</p>}
                  </div>
                ) : (
                  <p className="text-[12px] text-ink-muted mt-2.5">No deliveries</p>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {view === 'day' && (
        <Card className="divide-y divide-surface-border">
          {dayDeliveries.length === 0 ? (
            <div className="p-8 text-center text-[13px] text-ink-secondary">
              No delivery records logged for {formatDateDDMMMYYYY(anchorDate)}.
            </div>
          ) : (
            dayDeliveries.map((d) => {
              const customer = db.customers.find((c) => c.id === d.customerId);
              const product = db.products.find((p) => p.id === d.productId);
              return (
                <div key={d.id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[14px] font-medium text-ink">
                      {formatTime12h(d.scheduledTime)} · {customer?.name}
                    </p>
                    <p className="text-[12.5px] text-ink-secondary">
                      {product?.name} · {formatLitres(d.deliveredQuantity || d.expectedQuantity)}
                    </p>
                  </div>
                  <StatusBadge status={d.status} />
                </div>
              );
            })
          )}
        </Card>
      )}
    </div>
  );
};
