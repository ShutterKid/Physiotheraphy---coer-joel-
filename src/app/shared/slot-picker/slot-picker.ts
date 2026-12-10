import { Component, computed, effect, inject, input, model } from '@angular/core';
import { Clock } from '../../core/clock';
import { BOOKING_DAYS, ClinicStore } from '../../core/clinic-store';
import { addDays, formatDate, formatTime, toDateKey, toMinutes } from '../../core/date-utils';
import { Slot } from '../../core/models';
import { Icon } from '../icon';

/**
 * Date strip + time-slot grid. Used by the client booking page and the doctor's "Book for Patient".
 * Two-way bind [(date)] and [(time)]; `time` is only ever a free slot (or null).
 */
@Component({
  selector: 'app-slot-picker',
  imports: [Icon],
  templateUrl: './slot-picker.html',
  styleUrl: './slot-picker.scss',
})
export class SlotPicker {
  private readonly store = inject(ClinicStore);
  private readonly now = inject(Clock).now;

  readonly date = model<string | null>(null);
  readonly time = model<string | null>(null);
  /** Number shown on the first step heading (the doctor's form has a step before this). */
  readonly firstStep = input(1);

  protected readonly fmtDate = formatDate;
  protected readonly fmtTime = formatTime;

  protected readonly days = computed(() => {
    const today = this.now();
    return Array.from({ length: BOOKING_DAYS }, (_, i) => {
      const d = addDays(today, i);
      const key = toDateKey(d);
      return {
        key,
        weekday: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-IN', { weekday: 'short' }),
        day: d.getDate(),
        month: d.toLocaleDateString('en-IN', { month: 'short' }),
        open: this.store.isOpen(key),
        free: this.store.slotsFor(key, today).filter((s) => s.state === 'free').length,
      };
    });
  });

  protected readonly slots = computed(() => (this.date() ? this.store.slotsFor(this.date()!, this.now()) : []));
  protected readonly freeCount = computed(() => this.slots().filter((s) => s.state === 'free').length);
  protected readonly lunch = computed(() => (this.date() ? this.store.lunchFor(this.date()!) : null));

  protected readonly slotGroups = computed(() => {
    const groups: { label: string; slots: Slot[] }[] = [
      { label: 'Morning', slots: [] },
      { label: 'Afternoon', slots: [] },
      { label: 'Evening', slots: [] },
    ];
    for (const s of this.slots()) {
      const m = toMinutes(s.time);
      groups[m < 12 * 60 ? 0 : m < 16 * 60 ? 1 : 2].slots.push(s);
    }
    return groups.filter((g) => g.slots.length);
  });

  constructor() {
    // Start on the first day that still has free slots.
    effect(() => {
      if (!this.date()) this.date.set(this.days().find((d) => d.free > 0)?.key ?? this.days()[0].key);
    });
    // Drop the chosen time if it stops being free (booked elsewhere, time passed, timings changed).
    effect(() => {
      const t = this.time();
      if (t && !this.slots().some((s) => s.time === t && s.state === 'free')) this.time.set(null);
    });
  }

  pickDate(key: string) {
    this.date.set(key);
    this.time.set(null);
  }

  pickTime(slot: Slot) {
    if (slot.state === 'free') this.time.set(slot.time);
  }
}
