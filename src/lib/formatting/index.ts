import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

/**
 * Format integer paise as Indian Rupees (INR).
 * Never accepts floating-point rupees — all monetary storage is integer paise.
 */
export function formatINR(paise: number, options?: { showDecimals?: boolean }): string {
  const safePaise = Math.round(paise);
  const negative = safePaise < 0;
  const absPaise = Math.abs(safePaise);
  const rupees = absPaise / 100;
  const showDecimals = options?.showDecimals ?? absPaise % 100 !== 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(rupees);
  return negative ? `-${formatted}` : formatted;
}

/**
 * Convert a rupee string entered by a user (e.g. "60.50") to integer paise (6050) without float drift.
 */
export function rupeesToPaise(input: string | number): number {
  const str = String(input).trim().replace(/[₹,\s]/g, '');
  if (!str || Number.isNaN(Number(str))) return 0;
  const negative = str.startsWith('-');
  const unsigned = negative ? str.slice(1) : str;
  const [wholePart = '0', fracPart = ''] = unsigned.split('.');
  const paddedFrac = (fracPart + '00').slice(0, 2);
  const total = Number(wholePart) * 100 + Number(paddedFrac);
  return negative ? -total : total;
}

/** Multiply a quantity (e.g. 1.5 L) by unit price in paise cleanly, returning integer paise. */
export function calculateLineAmountPaise(quantity: number, pricePerUnitPaise: number): number {
  // Scale quantity by 1000 (supports millilitre precision) before dividing to avoid IEEE 754 drift.
  const scaledQty = Math.round(quantity * 1000);
  return Math.round((scaledQty * Math.round(pricePerUnitPaise)) / 1000);
}

export function formatLitres(quantity: number): string {
  const rounded = Math.round(quantity * 100) / 100;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1).replace(/\.0$/, '')} L`;
}

/** Convert a UTC ISO timestamp or Date to shifted IST Date parts. */
export function getISTParts(dateInput: Date | string = new Date()): {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number; // 0-23
  minute: number; // 0-59
  second: number;
  dayOfWeek: (typeof DAY_KEYS)[number];
  dateKey: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
} {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const shifted = new Date(d.getTime() + IST_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const second = shifted.getUTCSeconds();
  const dayOfWeek = DAY_KEYS[shifted.getUTCDay()];
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    dayOfWeek,
    dateKey: `${year}-${mm}-${dd}`,
    monthKey: `${year}-${mm}`,
  };
}

/** Today's YYYY-MM-DD string in Asia/Kolkata. */
export function getTodayIST(now: Date = new Date()): string {
  return getISTParts(now).dateKey;
}

/** Add/subtract calendar days from a YYYY-MM-DD date string safely. */
export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function getDayOfWeekForDateKey(dateKey: string): (typeof DAY_KEYS)[number] {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return DAY_KEYS[dt.getUTCDay()];
}

export function getMonthRange(monthKey: string): { start: string; end: string } {
  const [y, m] = monthKey.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {
    start: `${y}-${String(m).padStart(2, '0')}-01`,
    end: `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
  };
}

/** Build a UTC ISO timestamp from an IST YYYY-MM-DD date and HH:mm time. */
export function istDateTimeToUtcIso(dateKey: string, timeHHmm: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = timeHHmm.split(':').map(Number);
  const utcMs = Date.UTC(y, m - 1, d, hh, mm, 0) - IST_OFFSET_MS;
  return new Date(utcMs).toISOString();
}

/** Format YYYY-MM-DD or UTC ISO string as "DD MMM YYYY" (e.g., "10 Dec 2026"). */
export function formatDateDDMMMYYYY(input: string | Date | null | undefined): string {
  if (!input) return '—';
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    const [y, m, d] = input.split('-').map(Number);
    return `${String(d).padStart(2, '0')} ${MONTH_NAMES[m - 1]} ${y}`;
  }
  const parts = getISTParts(input);
  return `${String(parts.day).padStart(2, '0')} ${MONTH_NAMES[parts.month - 1]} ${parts.year}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

/** Format "06:30" (24h IST) as "6:30 AM". */
export function formatTime12h(timeHHmm: string): string {
  const [rawH = '0', rawM = '0'] = timeHHmm.split(':');
  const h = Number(rawH);
  const m = Number(rawM);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

/** Format a UTC ISO string as "DD MMM YYYY, 6:30 AM" in IST. */
export function formatDateTimeIST(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parts = getISTParts(iso);
  const timeStr = `${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`;
  return `${String(parts.day).padStart(2, '0')} ${MONTH_NAMES[parts.month - 1]} ${parts.year}, ${formatTime12h(timeStr)}`;
}

/** Greeting based on current IST hour. */
export function getISTGreeting(now: Date = new Date()): string {
  const { hour } = getISTParts(now);
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatPhoneIN(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const local = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  if (local.length === 10) {
    return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
  }
  return phone;
}

export function buildTelUrl(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, '');
  return `tel:${digits}`;
}

export function buildWhatsAppUrl(phone: string, message?: string): string {
  const digits = phone.replace(/\D/g, '');
  const full = digits.length === 10 ? `91${digits}` : digits;
  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${full}${query}`;
}

export function buildMapsUrl(opts: {
  latitude?: number;
  longitude?: number;
  address?: string;
  landmark?: string;
  locality?: string;
}): string {
  if (typeof opts.latitude === 'number' && typeof opts.longitude === 'number') {
    return `https://www.google.com/maps/search/?api=1&query=${opts.latitude},${opts.longitude}`;
  }
  const q = [opts.address, opts.landmark, opts.locality, 'India'].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

export function exportToCsv(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/** Lightweight i18n dictionary ready for Hindi localization expansion. */
export type SupportedLocale = 'en' | 'hi';

export const STRINGS: Record<SupportedLocale, Record<string, string>> = {
  en: {
    appName: 'DoodhTrack',
    tagline: 'Fresh milk. Clear records. Simple management.',
    todaysDeliveries: "Today's Delivery Queue",
    activeCustomers: 'Active Customers',
    pendingRequests: 'Pending Requests',
    outstandingBalance: 'Outstanding Balance',
  },
  hi: {
    appName: 'दूधट्रैक',
    tagline: 'ताज़ा दूध। साफ़ हिसाब। आसान प्रबंधन।',
    todaysDeliveries: 'आज की डिलीवरी सूची',
    activeCustomers: 'सक्रिय ग्राहक',
    pendingRequests: 'लंबित अनुरोध',
    outstandingBalance: 'बकाया राशि',
  },
};

export function t(key: string, locale: SupportedLocale = 'en'): string {
  return STRINGS[locale][key] ?? STRINGS.en[key] ?? key;
}

export function formatDaysShort(days: string[]): string {
  if (days.length === 7) return 'Daily';
  const weekdays = ['mon', 'tue', 'wed', 'thu', 'fri'];
  if (days.length === 5 && weekdays.every((d) => days.includes(d))) return 'Weekdays';
  const weekends = ['sat', 'sun'];
  if (days.length === 2 && weekends.every((d) => days.includes(d))) return 'Weekends';
  return days.map((d) => d.charAt(0).toUpperCase() + d.slice(1, 3)).join(', ');
}
