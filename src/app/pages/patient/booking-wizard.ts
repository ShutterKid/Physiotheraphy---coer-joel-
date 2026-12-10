import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { Auth } from '../../core/auth';
import { BOOKING_DAYS, ClinicStore, VISIT_REASONS } from '../../core/clinic-store';
import { Clock } from '../../core/clock';
import { addDays, dayParts, formatDate, formatTime, longDate, toDateKey, toMinutes } from '../../core/date-utils';
import { Booking } from '../../core/models';
import { Icon, IconName } from '../../shared/icon';
import { CLINIC } from '../../shared/site';

type Step = 1 | 2 | 3;

const REASON_ICONS: Record<(typeof VISIT_REASONS)[number], IconName> = {
  'Back pain': 'spine',
  'Neck pain': 'neck',
  'Knee pain': 'knee',
  'Shoulder pain': 'shoulder',
  'After surgery': 'surgery',
  'Sports injury': 'sports',
  Other: 'joint',
};

/**
 * The patient's booking flow, one question per screen: Day → Time → Confirm.
 * Sends a request to the doctor (status 'pending'); emits its id when sent.
 * With `moving` set it asks to reschedule that confirmed appointment instead (the doctor approves the new time).
 */
@Component({
  selector: 'app-booking-wizard',
  imports: [Icon],
  templateUrl: './booking-wizard.html',
  styleUrl: './booking-wizard.scss',
})
export class BookingWizard {
  private readonly auth = inject(Auth);
  private readonly store = inject(ClinicStore);
  private readonly now = inject(Clock).now;

  /** A confirmed appointment to reschedule, or null for a new booking. */
  readonly moving = input<Booking | null>(null);
  /** The request was saved — carries the booking id. */
  readonly sent = output<string>();
  /** The patient left the wizard from the first step. */
  readonly exit = output<void>();

  protected readonly clinic = CLINIC;
  protected readonly fmtTime = formatTime;
  protected readonly fmtDate = formatDate;
  protected readonly longDate = longDate;
  protected readonly dayParts = dayParts;
  protected readonly reasons = VISIT_REASONS.map((r) => ({ label: r, icon: REASON_ICONS[r] }));
  protected readonly stepList: { n: Step; l: string }[] = [{ n: 1, l: 'Day' }, { n: 2, l: 'Time' }, { n: 3, l: 'Confirm' }];

  protected readonly step = signal<Step>(1);
  protected readonly date = signal<string | null>(null);
  protected readonly time = signal<string | null>(null);
  protected readonly reason = signal<string | null>(null);
  protected readonly note = signal('');
  protected readonly bookError = signal('');
  protected readonly slotLen = computed(() => this.store.schedule().slotMinutes);

  protected readonly days = computed(() => {
    const today = this.now();
    return Array.from({ length: BOOKING_DAYS }, (_, i) => {
      const d = addDays(today, i);
      const key = toDateKey(d);
      return {
        key,
        label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-IN', { weekday: 'short' }),
        day: d.getDate(),
        month: d.toLocaleDateString('en-IN', { month: 'short' }),
        open: this.store.isOpen(key),
        free: this.free(key).length,
      };
    });
  });

  /** Only free times are shown, grouped by part of the day. */
  protected readonly slotGroups = computed(() => {
    const key = this.date();
    if (!key) return [];
    const groups = [
      { label: 'Morning', hint: 'Before 12 PM', times: [] as string[] },
      { label: 'Afternoon', hint: '12 – 4 PM', times: [] as string[] },
      { label: 'Evening', hint: 'After 4 PM', times: [] as string[] },
    ];
    for (const time of this.free(key)) {
      const m = toMinutes(time);
      groups[m < 12 * 60 ? 0 : m < 16 * 60 ? 1 : 2].times.push(time);
    }
    return groups.filter((g) => g.times.length);
  });

  /** Free times of a day. When rescheduling, the appointment's own time is left out. */
  private free(key: string): string[] {
    const m = this.moving();
    return this.store
      .slotsFor(key, this.now(), m?.id)
      .filter((s) => s.state === 'free' && !(m && m.date === key && m.time === s.time))
      .map((s) => s.time);
  }

  protected readonly lunch = computed(() => (this.date() ? this.store.lunchFor(this.date()!) : null));

  constructor() {
    // If the chosen time is taken by someone else (or passes) before sending, go back to the time step.
    effect(() => {
      const t = this.time();
      if (t && this.step() === 3 && !this.slotGroups().some((g) => g.times.includes(t))) {
        this.time.set(null);
        this.step.set(2);
        this.bookError.set('Sorry, that time was just taken. Please pick another one.');
      }
    });
  }

  pickDate(key: string) {
    this.date.set(key);
    this.time.set(null);
    this.bookError.set('');
    this.step.set(2);
  }

  pickTime(time: string) {
    this.time.set(time);
    this.bookError.set('');
    this.step.set(3);
  }

  toggleReason(label: string) {
    this.reason.set(this.reason() === label ? null : label);
  }

  back() {
    const s = this.step();
    if (s === 1) this.exit.emit();
    else this.step.set((s - 1) as Step);
  }

  goStep(s: Step) {
    if (s === 1 || (s === 2 && this.date()) || (s === 3 && this.time())) this.step.set(s);
  }

  sendRequest() {
    const date = this.date(), time = this.time();
    const user = this.auth.session();
    if (!date || !time || !user) return;
    const m = this.moving();
    if (m) {
      const err = this.store.requestChange(m.id, user.phone, { type: 'reschedule', date, time, note: this.note() });
      if (err) {
        this.bookError.set(err);
        this.time.set(null);
        this.step.set(2);
      } else this.sent.emit(m.id);
      return;
    }
    const result = this.store.book({
      phone: user.phone, name: user.name, date, time, bookedBy: 'patient',
      reason: this.reason() ?? undefined, note: this.note(),
    });
    if (!result.ok) {
      this.bookError.set(result.reason);
      this.time.set(null);
      this.step.set(2);
      return;
    }
    this.sent.emit(result.booking.id);
  }
}
