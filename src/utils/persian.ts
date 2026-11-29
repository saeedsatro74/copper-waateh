/**
 * Utility functions for Persian formatting, numbers, dates, and currency.
 * Explicitly anchored to Asia/Tehran timezone and Persian (Jalali) calendar.
 */

const TEHRAN_TZ = 'Asia/Tehran';

const dateFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  timeZone: TEHRAN_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const time24FullFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  timeZone: TEHRAN_TZ,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

const time24ShortFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  timeZone: TEHRAN_TZ,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const persianYearLatinFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-latn', {
  timeZone: TEHRAN_TZ,
  year: 'numeric',
});

// Convert English numbers to Persian digits
export function toPersianDigits(num: number | string | undefined | null): string {
  if (num === undefined || num === null || num === '') return '۰';
  const str = String(num);
  const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return str.replace(/\d/g, (x) => persianDigits[parseInt(x, 10)]);
}

// Format numbers with commas (e.g. 1,500,000) and convert to Persian digits
export function formatPersianNumber(num: number | string | undefined | null): string {
  if (num === undefined || num === null || num === '') return '۰';
  const val = typeof num === 'string' ? parseFloat(num) : num;
  if (isNaN(val)) return '۰';
  return val.toLocaleString('fa-IR');
}

// Format currency in Tomans / Rials with Persian digits
export function formatToman(amount: number): string {
  if (isNaN(amount) || amount === 0) return '۰ تومان';
  return `${amount.toLocaleString('fa-IR')} تومان`;
}

// Format weight in Kg
export function formatKg(weightKg: number): string {
  const rounded = Math.round(weightKg * 100) / 100;
  return `${rounded.toLocaleString('fa-IR')} کیلوگرم`;
}

// Generate current Persian Jalali date string in Asia/Tehran
export function getPersianDateString(): string {
  return dateFormatter.format(new Date());
}

// Generate current Persian Jalali date with 24h time in Asia/Tehran
export function getPersianDateTimeString(): string {
  const now = new Date();
  return `${dateFormatter.format(now)} - ${time24FullFormatter.format(now)}`;
}

// Current HH:mm in Asia/Tehran
export function getTehranTimeString(): string {
  return time24ShortFormatter.format(new Date());
}

// Generate unique invoice number (e.g. پیش‌فاکتور-1405-101)
export function generateInvoiceNumber(existingCount: number = 0): string {
  const prefix = 'پیش‌فاکتور-';
  const yearStr = persianYearLatinFormatter.format(new Date());
  const num = (existingCount + 101).toString();
  return `${prefix}${yearStr}-${num}`;
}

// Extract and format precise date and time in Asia/Tehran from any ID containing millisecond timestamp
export function getTimeStringFromId(id: string): string {
  if (!id) return '';
  const match = id.match(/\d{12,}/);
  if (!match) return '';
  const timestamp = parseInt(match[0], 10);
  if (isNaN(timestamp) || timestamp < 1600000000000) return '';
  return time24ShortFormatter.format(new Date(timestamp));
}

export function getDateTimeStringFromId(id: string): string {
  if (!id) return '';
  const match = id.match(/\d{12,}/);
  if (!match) return '';
  const timestamp = parseInt(match[0], 10);
  if (isNaN(timestamp) || timestamp < 1600000000000) return '';
  const date = new Date(timestamp);
  return `${dateFormatter.format(date)} - ${time24FullFormatter.format(date)}`;
}
