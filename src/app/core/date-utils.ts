import { Booking, BookingView } from './models';

export const pad = (n: number) => String(n).padStart(2, '0');

/** Local-date key (YYYY-MM-DD). Never use toISOString here: it shifts to UTC. */
export function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

export function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function fromMinutes(mins: number): string {
  return `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`;
}

/** "14:30" → "2:30 PM" */
export function formatTime(time: string): string {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${pad(m)} ${h >= 12 ? 'PM' : 'AM'}`;
}

/** "2026-12-03" → "Thu, 3 Dec 2026" */
export function formatDate(key: string): string {
  return fromDateKey(key).toLocaleDateString('en-IN', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  });
}

/** "2026-12-09" → "Wednesday, 9 December" */
export function longDate(key: string): string {
  return fromDateKey(key).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
}

/** "2026-12-09" → { wd: 'Wed', day: 9, mo: 'Dec' } — for calendar-style date tiles. */
export function dayParts(key: string) {
  const d = fromDateKey(key);
  return {
    wd: d.toLocaleDateString('en-IN', { weekday: 'short' }),
    day: d.getDate(),
    mo: d.toLocaleDateString('en-IN', { month: 'short' }),
  };
}

export function bookingStart(b: Pick<Booking, 'date' | 'time'>): Date {
  const d = fromDateKey(b.date);
  d.setMinutes(toMinutes(b.time));
  return d;
}

export function bookingEnd(b: Pick<Booking, 'date' | 'time' | 'minutes'>, fallbackMinutes = 30): Date {
  const d = bookingStart(b);
  d.setMinutes(d.getMinutes() + (b.minutes ?? fallbackMinutes));
  return d;
}

/** Completed once marked, or automatically once the slot time is over. */
export function bookingView(b: Booking, now: Date, fallbackMinutes = 30): BookingView {
  switch (b.status) {
    case 'pending':
      return bookingStart(b) <= now ? 'expired' : 'pending';
    case 'declined':
    case 'cancelled':
    case 'expired':
    case 'completed':
      return b.status;
  }
  if (bookingEnd(b, fallbackMinutes) <= now) return 'completed';
  return bookingStart(b) <= now ? 'ongoing' : 'upcoming';
}

/** Holds its time slot: waiting for the doctor, confirmed, or done. */
export const isActiveBooking = (b: Booking) => b.status === 'pending' || b.status === 'confirmed' || b.status === 'completed';

export const VIEW_LABEL: Record<BookingView, string> = {
  pending: 'Awaiting Confirmation',
  upcoming: 'Confirmed',
  ongoing: 'In Session',
  completed: 'Completed',
  declined: 'Declined',
  cancelled: 'Cancelled',
  expired: 'Not Confirmed',
};
