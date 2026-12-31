import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  cn,
  formatDateDDMMMYYYY,
  formatINR,
  formatLitres,
  formatMonthLabel,
  getMonthRange,
} from '@/lib/formatting';
import { useI18n } from '@/app/providers/I18nProvider';
import type { DeliveryRecord, Product } from '@/types/domain';

type DayState = 'delivered' | 'partial' | 'extra' | 'skipped' | 'missed' | 'scheduled' | 'none';

interface DaySummary {
  dateKey: string;
  state: DayState;
  litres: number;
  expectedLitres: number;
  amountPaise: number;
  records: DeliveryRecord[];
}

const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_HI = ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'];

export const MilkCardCalendar: React.FC<{
  records: DeliveryRecord[];
  products: Product[];
  initialMonth: string; // YYYY-MM
  title?: string;
  subtitle?: string;
  todayKey?: string;
  onSelectDate?: (dateKey: string, records: DeliveryRecord[]) => void;
}> = ({ records, products, initialMonth, title, subtitle, todayKey, onSelectDate }) => {
  const { locale, tr } = useI18n();
  const [monthKey, setMonthKey] = useState(initialMonth);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p.name])), [products]);

  const { start, end } = getMonthRange(monthKey);
  const firstDow = new Date(`${start}T00:00:00Z`).getUTCDay();
  const daysInMonth = Number(end.slice(8, 10));

  const dayMap = useMemo(() => {
    const map = new Map<string, DaySummary>();
    for (const r of records) {
      if (!r.deliveryDate.startsWith(monthKey)) continue;
      const existing = map.get(r.deliveryDate) ?? {
        dateKey: r.deliveryDate,
        state: 'none' as DayState,
        litres: 0,
        expectedLitres: 0,
        amountPaise: 0,
        records: [],
      };
      existing.records.push(r);
      existing.expectedLitres = Math.round((existing.expectedLitres + r.expectedQuantity) * 1000) / 1000;
      if (r.status === 'delivered' || r.status === 'partial') {
        existing.litres = Math.round((existing.litres + r.deliveredQuantity) * 1000) / 1000;
        existing.amountPaise += r.totalAmountPaise;
      }
      map.set(r.deliveryDate, existing);
    }

    // Derive the milk-card tile state clearly
    for (const entry of map.values()) {
      const hasExtra = entry.records.some((r) => r.subscriptionId === 'extra' || r.remarks.toLowerCase().includes('extra'));
      const statuses = entry.records.map((r) => r.status);
      if (statuses.some((s) => s === 'missed')) entry.state = 'missed';
      else if (hasExtra && statuses.some((s) => s === 'delivered' || s === 'partial')) entry.state = 'extra';
      else if (statuses.some((s) => s === 'partial')) entry.state = 'partial';
      else if (statuses.every((s) => s === 'delivered')) entry.state = 'delivered';
      else if (statuses.some((s) => s === 'delivered')) entry.state = 'partial';
      else if (statuses.every((s) => s === 'customer_skipped' || s === 'cancelled')) entry.state = 'skipped';
      else entry.state = 'scheduled';
    }
    return map;
  }, [records, monthKey]);

  const totals = useMemo(() => {
    let litres = 0;
    let amountPaise = 0;
    let deliveredDays = 0;
    let skippedDays = 0;
    let extraDays = 0;
    let missedDays = 0;
    for (const d of dayMap.values()) {
      litres += d.litres;
      amountPaise += d.amountPaise;
      if (d.state === 'delivered' || d.state === 'partial') deliveredDays += 1;
      else if (d.state === 'extra') {
        deliveredDays += 1;
        extraDays += 1;
      } else if (d.state === 'skipped') skippedDays += 1;
      else if (d.state === 'missed') missedDays += 1;
    }
    return {
      litres: Math.round(litres * 100) / 100,
      amountPaise,
      deliveredDays,
      skippedDays,
      extraDays,
      missedDays,
    };
  }, [dayMap]);

  const shiftMonth = (dir: -1 | 1) => {
    const [y, m] = monthKey.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1 + dir, 1));
    setMonthKey(`${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`);
    setSelectedDay(null);
  };

  const cells: Array<string | null> = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(`${monthKey}-${String(d).padStart(2, '0')}`);

  const activeSummary = selectedDay ? dayMap.get(selectedDay) : undefined;

  const tileClasses: Record<DayState, string> = {
    delivered: 'bg-status-success-bg border-status-success/40 text-forest',
    extra: 'bg-butter-soft border-butter-ink/50 text-butter-ink',
    partial: 'bg-butter-soft/70 border-butter-ink/35 text-butter-ink',
    skipped: 'bg-surface-subtle border-surface-border text-ink-secondary',
    missed: 'bg-status-error-bg border-status-error/45 text-status-error',
    scheduled: 'bg-surface border-dashed border-surface-border text-ink',
    none: 'bg-surface-canvas/60 border-surface-border/60 text-ink-muted',
  };

  const stateCode: Record<DayState, string> = {
    delivered: locale === 'hi' ? 'दिया' : 'OK',
    extra: locale === 'hi' ? 'अति.' : '+',
    partial: locale === 'hi' ? 'आधा' : '½',
    skipped: locale === 'hi' ? 'छोड़ा' : 'SKIP',
    missed: locale === 'hi' ? 'चूका' : 'MISS',
    scheduled: locale === 'hi' ? 'तय' : '·',
    none: '',
  };

  return (
    <section
      aria-label={title ?? tr('milkCard')}
      className="bg-surface border-2 border-surface-border rounded-card overflow-hidden"
    >
      {/* Milk Card Header Band (physical dairy register feel) */}
      <div className="px-4 sm:px-5 py-3.5 bg-forest text-white flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold tracking-tight leading-snug">
            {title ?? tr('milkCard')}
          </h2>
          <p className="text-[12.5px] text-white/85">
            {subtitle ?? formatMonthLabel(monthKey)}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="h-10 w-10 rounded-control bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <span className="px-2.5 text-[14px] font-semibold tabular-nums min-w-[92px] text-center">
            {formatMonthLabel(monthKey)}
          </span>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="h-10 w-10 rounded-control bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Totals Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-surface-border bg-surface-canvas border-b border-surface-border text-center">
        <div className="py-2.5 px-3">
          <p className="text-[11.5px] font-medium text-ink-secondary uppercase tracking-wide">
            {tr('deliveredLitres')}
          </p>
          <p className="text-[19px] font-bold tabular-nums text-forest">{formatLitres(totals.litres)}</p>
        </div>
        <div className="py-2.5 px-3">
          <p className="text-[11.5px] font-medium text-ink-secondary uppercase tracking-wide">
            {locale === 'hi' ? 'कुल दिन' : 'Delivered days'}
          </p>
          <p className="text-[19px] font-bold tabular-nums text-ink">{totals.deliveredDays}</p>
        </div>
        <div className="py-2.5 px-3">
          <p className="text-[11.5px] font-medium text-ink-secondary uppercase tracking-wide">
            {tr('skipped')} / {tr('missed')}
          </p>
          <p className="text-[19px] font-bold tabular-nums text-ink">
            {totals.skippedDays}
            {totals.missedDays > 0 && (
              <span className="text-status-error"> / {totals.missedDays}</span>
            )}
          </p>
        </div>
        <div className="py-2.5 px-3">
          <p className="text-[11.5px] font-medium text-ink-secondary uppercase tracking-wide">
            {locale === 'hi' ? 'बिल राशि' : 'Month bill'}
          </p>
          <p className="text-[19px] font-bold tabular-nums text-ink">{formatINR(totals.amountPaise)}</p>
        </div>
      </div>

      {/* Legend */}
      <div className="px-4 py-2.5 border-b border-surface-border flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] font-medium text-ink-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded-[4px] bg-status-success-bg border border-status-success/50" />
          {tr('delivered')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded-[4px] bg-butter-soft border border-butter-ink/50" />
          {tr('extra')} / {tr('partial')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded-[4px] bg-surface-subtle border border-surface-border" />
          {tr('skipped')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded-[4px] bg-status-error-bg border border-status-error/50" />
          {tr('missed')}
        </span>
      </div>

      {/* Calendar Grid */}
      <div className="p-3 sm:p-4">
        <div className="grid grid-cols-7 gap-1.5 mb-1.5">
          {(locale === 'hi' ? WEEKDAYS_HI : WEEKDAYS_EN).map((day) => (
            <div key={day} className="text-center text-[12px] font-semibold text-ink-secondary py-1">
              {day}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((dateKey, idx) => {
            if (!dateKey) return <div key={`pad_${idx}`} className="min-h-[54px] sm:min-h-[64px]" />;
            const summary = dayMap.get(dateKey);
            const state: DayState = summary?.state ?? 'none';
            const dayNum = Number(dateKey.slice(8, 10));
            const isToday = dateKey === todayKey;
            const isSelected = dateKey === selectedDay;
            return (
              <button
                key={dateKey}
                type="button"
                onClick={() => {
                  setSelectedDay(dateKey);
                  if (onSelectDate) onSelectDate(dateKey, summary?.records ?? []);
                }}
                aria-label={`${formatDateDDMMMYYYY(dateKey)}: ${state}${summary?.litres ? `, ${formatLitres(summary.litres)}` : ''}`}
                className={cn(
                  'min-h-[54px] sm:min-h-[64px] p-1.5 rounded-[8px] border flex flex-col justify-between text-left transition-colors',
                  tileClasses[state],
                  isToday && 'ring-2 ring-forest ring-offset-1 ring-offset-surface',
                  isSelected && 'ring-2 ring-butter-ink ring-offset-1 ring-offset-surface'
                )}
              >
                <div className="flex items-center justify-between gap-1 w-full">
                  <span className="text-[12.5px] font-bold tabular-nums leading-none">{dayNum}</span>
                  {state !== 'none' && (
                    <span className="text-[9.5px] font-bold uppercase tracking-tight leading-none hidden sm:inline">
                      {stateCode[state]}
                    </span>
                  )}
                </div>
                <div className="leading-none">
                  {summary && summary.litres > 0 ? (
                    <span className="text-[11.5px] sm:text-[12.5px] font-bold tabular-nums">
                      {summary.litres}L
                    </span>
                  ) : state === 'skipped' ? (
                    <span className="text-[10.5px] font-semibold">—</span>
                  ) : state === 'missed' ? (
                    <span className="text-[10.5px] font-bold">0L</span>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Inspection Drawer */}
      {selectedDay && (
        <div className="px-4 sm:px-5 py-3.5 bg-butter-soft/60 border-t border-surface-border">
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="text-[14px] font-semibold text-ink">
              {formatDateDDMMMYYYY(selectedDay)}
            </p>
            <button
              type="button"
              onClick={() => setSelectedDay(null)}
              className="text-[12.5px] font-semibold text-ink-secondary hover:text-ink underline"
            >
              {locale === 'hi' ? 'बंद करें' : 'Close'}
            </button>
          </div>
          {!activeSummary || activeSummary.records.length === 0 ? (
            <p className="text-[13.5px] text-ink-secondary">
              {locale === 'hi' ? 'इस दिन कोई डिलीवरी दर्ज नहीं है।' : 'No delivery logged for this date.'}
            </p>
          ) : (
            <div className="space-y-1.5">
              {activeSummary.records.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 text-[13.5px] bg-surface border border-surface-border rounded-control px-3 py-2"
                >
                  <div>
                    <span className="font-semibold text-ink">
                      {productMap.get(r.productId) ?? 'Milk'}
                    </span>{' '}
                    <span className="text-ink-secondary capitalize">
                      · {r.status.replace(/_/g, ' ')}
                    </span>
                    {r.missedReason && (
                      <span className="block text-[12px] text-status-error">{r.missedReason}</span>
                    )}
                    {r.remarks && (
                      <span className="block text-[12px] text-ink-secondary">{r.remarks}</span>
                    )}
                  </div>
                  <div className="text-right tabular-nums">
                    <span className="font-bold text-ink">
                      {formatLitres(r.deliveredQuantity || r.expectedQuantity)}
                    </span>
                    <span className="block text-[12px] text-ink-secondary">
                      {formatINR(r.totalAmountPaise)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
