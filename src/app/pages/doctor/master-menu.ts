import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { isDoctorPhone, isValidPhone } from '../../core/auth';
import { ClinicStore, DAY_NAMES } from '../../core/clinic-store';
import { Clock } from '../../core/clock';
import {
  addDays, bookingStart, bookingView, formatDate, formatTime, fromDateKey, fromMinutes, toDateKey, toMinutes, VIEW_LABEL,
} from '../../core/date-utils';
import { BoardSlot, Booking } from '../../core/models';
import { Icon } from '../../shared/icon';
import { WeeklyHours } from './weekly-hours';

type Mode = 'choose' | 'book' | 'lunch' | 'lunch-info' | 'details';

/**
 * Master menu: one card per day with a box for every time slot.
 * Click a free box → book a patient or set lunch. Click a booked box (🔒) → client details.
 */
@Component({
  selector: 'app-master-menu',
  imports: [Icon, WeeklyHours],
  templateUrl: './master-menu.html',
  styleUrl: './master-menu.scss',
})
export class MasterMenu {
  private readonly store = inject(ClinicStore);
  private readonly now = inject(Clock).now;

  protected readonly fmtDate = formatDate;
  protected readonly fmtTime = formatTime;
  protected readonly viewLabel = VIEW_LABEL;

  // ================= BOARD =================
  protected readonly weekStart = signal(toDateKey(new Date()));
  protected readonly isThisWeek = computed(() => this.weekStart() === toDateKey(this.now()));

  protected readonly weekLabel = computed(() => {
    const s = fromDateKey(this.weekStart()), e = addDays(s, 6);
    const f = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    return `${f(s)} – ${f(e)} ${e.getFullYear()}`;
  });

  protected readonly days = computed(() => {
    const now = this.now();
    const today = toDateKey(now);
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(fromDateKey(this.weekStart()), i);
      const key = toDateKey(d);
      const slots = this.store.boardFor(key, now);
      return {
        key,
        dayName: DAY_NAMES[d.getDay()],
        dateLabel: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
        isToday: key === today,
        isPast: key < today,
        hours: this.store.hoursFor(key),
        lunch: this.store.lunchFor(key),
        slots,
        free: slots.filter((s) => s.state === 'free').length,
        booked: new Set(slots.filter((s) => s.booking).map((s) => s.booking!.id)).size,
      };
    });
  });

  shiftWeek(dir: 1 | -1) {
    this.weekStart.set(toDateKey(addDays(fromDateKey(this.weekStart()), dir * 7)));
  }

  thisWeek() {
    this.weekStart.set(toDateKey(this.now()));
  }

  firstName(b: Booking) {
    return b.name.split(' ')[0];
  }

  // ================= POPUP =================
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');
  protected readonly mode = signal<Mode>('choose');
  protected readonly date = signal('');
  protected readonly slot = signal<BoardSlot | null>(null);
  protected readonly error = signal('');
  protected readonly flash = signal('');

  protected readonly dayName = computed(() => (this.date() ? DAY_NAMES[fromDateKey(this.date()).getDay()] : ''));
  protected readonly title = computed(() =>
    this.date() && this.slot() ? `${formatDate(this.date())} · ${formatTime(this.slot()!.time)}` : '',
  );

  /** Clicking a box. Past free/lunch boxes are disabled in the template. */
  openSlot(date: string, slot: BoardSlot) {
    this.date.set(date);
    this.slot.set(slot);
    this.error.set('');
    this.phone.set('');
    this.name.set('');
    if (slot.state === 'booked') this.mode.set('details');
    else if (slot.state === 'lunch') this.mode.set('lunch-info');
    else this.mode.set('choose');
    this.dialog().nativeElement.showModal();
  }

  close() {
    this.dialog().nativeElement.close();
  }

  /** Clicking the dark area outside the popup closes it. */
  backdropClick(e: MouseEvent) {
    if (e.target === this.dialog().nativeElement) this.close();
  }

  private done(message: string) {
    this.close();
    this.flash.set(message);
    setTimeout(() => this.flash() === message && this.flash.set(''), 5000);
  }

  // ----- book appointment -----
  protected readonly phone = signal('');
  protected readonly name = signal('');
  protected readonly phoneOk = computed(() => isValidPhone(this.phone()) && !isDoctorPhone(this.phone()));
  protected readonly phoneError = computed(() => {
    const p = this.phone();
    if (p.length < 10) return '';
    if (isDoctorPhone(p)) return "This is the doctor's login number. Please enter the patient's number.";
    return isValidPhone(p) ? '' : 'Please enter a valid 10-digit mobile number.';
  });
  protected readonly existing = computed(() => (this.phoneOk() ? this.store.findPatient(this.phone()) : undefined));
  protected readonly existingVisits = computed(() => (this.existing() ? this.store.bookingsFor(this.phone()).length : 0));
  protected readonly canBook = computed(() => this.phoneOk() && (!!this.existing() || this.name().trim().length >= 2));

  onPhone(e: Event) {
    const input = e.target as HTMLInputElement;
    input.value = input.value.replace(/\D/g, '').slice(0, 10);
    this.phone.set(input.value);
    this.error.set('');
  }

  onName(e: Event) {
    this.name.set((e.target as HTMLInputElement).value);
  }

  book() {
    if (!this.canBook()) return;
    const phone = this.phone();
    const patient = this.existing() ?? this.store.registerPatient(phone, this.name().trim());
    const res = this.store.book({ phone, name: patient.name, date: this.date(), time: this.slot()!.time, bookedBy: 'doctor' });
    if (!res.ok) {
      this.error.set(res.reason);
      return;
    }
    this.done(`Booked ${patient.name} on ${formatDate(this.date())} at ${formatTime(this.slot()!.time)}.`);
  }

  // ----- lunch time -----
  protected readonly lunchFrom = signal('');
  protected readonly lunchTo = signal('');
  protected readonly lunchScope = signal<'date' | 'weekday'>('date');

  /** Start options: every slot start within opening hours. */
  protected readonly fromOptions = computed(() => {
    const h = this.date() ? this.store.hoursFor(this.date()) : null;
    if (!h) return [];
    const len = this.store.schedule().slotMinutes;
    const out: string[] = [];
    for (let m = toMinutes(h.start); m + len <= toMinutes(h.end); m += len) out.push(fromMinutes(m));
    return out;
  });
  /** End options: after the chosen start, up to closing time. */
  protected readonly toOptions = computed(() => {
    const h = this.date() ? this.store.hoursFor(this.date()) : null;
    if (!h || !this.lunchFrom()) return [];
    const len = this.store.schedule().slotMinutes;
    const out: string[] = [];
    for (let m = toMinutes(this.lunchFrom()) + len; m <= toMinutes(h.end); m += len) out.push(fromMinutes(m));
    return out;
  });

  startLunch(from?: string, to?: string) {
    const len = this.store.schedule().slotMinutes;
    const start = from ?? this.slot()!.time;
    this.lunchFrom.set(start);
    this.lunchTo.set(to ?? fromMinutes(toMinutes(start) + len));
    this.lunchScope.set('date');
    this.error.set('');
    this.mode.set('lunch');
  }

  setFrom(e: Event) {
    const v = (e.target as HTMLSelectElement).value;
    this.lunchFrom.set(v);
    if (toMinutes(this.lunchTo()) <= toMinutes(v)) this.lunchTo.set(this.toOptions()[0] ?? v);
  }

  saveLunch() {
    const err = this.store.setLunch(this.date(), { start: this.lunchFrom(), end: this.lunchTo() }, this.lunchScope());
    if (err) {
      this.error.set(err);
      return;
    }
    const scope = this.lunchScope() === 'date' ? formatDate(this.date()) : `every ${this.dayName()}`;
    this.done(`Lunch break set to ${formatTime(this.lunchFrom())} – ${formatTime(this.lunchTo())} for ${scope}.`);
  }

  editLunch() {
    const l = this.store.lunchFor(this.date());
    this.startLunch(l?.start, l?.end);
  }

  removeLunch() {
    const err = this.store.setLunch(this.date(), null, this.lunchScope());
    if (err) {
      this.error.set(err);
      return;
    }
    const scope = this.lunchScope() === 'date' ? formatDate(this.date()) : `every ${this.dayName()}`;
    this.done(`Lunch break removed for ${scope}.`);
  }

  protected readonly currentLunch = computed(() => (this.date() ? this.store.lunchFor(this.date()) : null));

  // ----- booked slot: client details -----
  protected readonly detail = computed(() => {
    const b = this.slot()?.booking;
    if (!b) return null;
    const now = this.now();
    const len = this.store.schedule().slotMinutes;
    const history = this.store
      .bookingsFor(b.phone)
      .map((x) => ({ ...x, view: bookingView(x, now, len) }))
      .sort((x, y) => bookingStart(y).getTime() - bookingStart(x).getTime());
    const fresh = history.find((x) => x.id === b.id) ?? { ...b, view: bookingView(b, now, len) };
    const patient = this.store.findPatient(b.phone);
    return {
      booking: fresh,
      visitNo: history.filter((x) => bookingStart(x).getTime() <= bookingStart(b).getTime()).length,
      total: history.length,
      completed: history.filter((x) => x.view === 'completed').length,
      since: patient ? new Date(patient.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—',
      bookedOn: new Date(b.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
      recent: history.filter((x) => x.id !== b.id).slice(0, 4),
      canComplete: (fresh.view === 'upcoming' || fresh.view === 'ongoing') && b.date <= toDateKey(now),
    };
  });

  confirm() {
    const b = this.slot()?.booking;
    if (!b) return;
    const err = this.store.confirmRequest(b.id);
    if (err) this.error.set(err);
    else this.done(`${b.name}'s request for ${formatDate(b.date)} at ${formatTime(b.time)} is confirmed.`);
  }

  decline() {
    const b = this.slot()?.booking;
    if (!b) return;
    const err = this.store.declineRequest(b.id);
    if (err) this.error.set(err);
    else this.done(`${b.name}'s request was declined. The time is free again.`);
  }

  markCompleted() {
    const b = this.slot()?.booking;
    if (!b) return;
    this.store.markCompleted(b.id);
    this.done(`${b.name}'s appointment marked as completed.`);
  }
}
