import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { ClinicStore } from '../../core/clinic-store';
import { Clock } from '../../core/clock';
import { formatDate, formatTime, toDateKey } from '../../core/date-utils';
import { Booking } from '../../core/models';

/** The doctor moves a confirmed appointment to another free day and time; the patient is told on their dashboard. */
@Component({
  selector: 'app-move-booking',
  template: `
    <div class="move">
      <strong>Move {{ booking().name }}'s appointment <span class="sub">(now {{ fmtDate(booking().date) }}, {{ fmtTime(booking().time) }})</span></strong>
      <label class="day">New date
        <input class="input" type="date" [min]="today()" [value]="date()" (change)="pickDate($event)" />
      </label>
      @if (!store.isOpen(date())) {
        <p class="sub">The clinic is closed on this day.</p>
      } @else if (!times().length) {
        <p class="sub">No free times left on this day.</p>
      } @else {
        <div class="times" role="group" aria-label="Free times">
          @for (t of times(); track t) {
            <button type="button" class="time" [class.on]="t === time()" (click)="time.set(t)">{{ fmtTime(t) }}</button>
          }
        </div>
      }
      <textarea class="input" rows="2" maxlength="300" placeholder="Message to patient (optional)" aria-label="Message to patient"
                [value]="note()" (input)="note.set($any($event.target).value)"></textarea>
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      <div class="row">
        <button type="button" class="btn btn--outline small" (click)="close.emit()">Back</button>
        <button type="button" class="btn btn--navy small" [disabled]="!time()" (click)="save()">Move Appointment</button>
      </div>
    </div>
  `,
  styles: `
    .move { display: grid; gap: 10px; justify-items: start; }
    .day { display: flex; align-items: center; gap: 10px; font-weight: 600; color: var(--navy); .input { padding: 8px 12px; } }
    .times { display: flex; flex-wrap: wrap; gap: 6px; }
    .time {
      border: 1.5px solid var(--line); background: var(--white); border-radius: 10px; padding: 6px 10px; font: inherit; font-size: .85rem;
      font-weight: 600; color: var(--navy); cursor: pointer;
      &:hover { border-color: var(--teal); } &.on { background: var(--navy); border-color: var(--navy); color: var(--white); }
    }
    textarea { width: min(420px, 100%); resize: vertical; font-size: .9rem; }
    .row { display: flex; gap: 8px; }
  `,
})
export class MoveBooking implements OnInit {
  protected readonly store = inject(ClinicStore);
  private readonly now = inject(Clock).now;

  readonly booking = input.required<Booking>();
  /** Saved — carries a message to show the doctor. */
  readonly done = output<string>();
  readonly close = output<void>();

  protected readonly fmtDate = formatDate;
  protected readonly fmtTime = formatTime;
  protected readonly today = computed(() => toDateKey(this.now()));
  protected readonly date = signal('');
  protected readonly time = signal<string | null>(null);
  protected readonly note = signal('');
  protected readonly error = signal('');

  /** Free times of the chosen day; the appointment's own time is left out. */
  protected readonly times = computed(() => {
    const b = this.booking();
    return this.store
      .slotsFor(this.date(), this.now(), b.id)
      .filter((s) => s.state === 'free' && !(this.date() === b.date && s.time === b.time))
      .map((s) => s.time);
  });

  ngOnInit() {
    this.date.set(this.booking().date);
  }

  pickDate(e: Event) {
    const v = (e.target as HTMLInputElement).value;
    if (v) {
      this.date.set(v);
      this.time.set(null);
    }
  }

  save() {
    const b = this.booking(), t = this.time();
    if (!t) return;
    const err = this.store.doctorReschedule(b.id, this.date(), t, this.note());
    if (err) this.error.set(err);
    else this.done.emit(`Moved ${b.name} to ${formatDate(this.date())} at ${formatTime(t)}. They will see it on their dashboard.`);
  }
}
