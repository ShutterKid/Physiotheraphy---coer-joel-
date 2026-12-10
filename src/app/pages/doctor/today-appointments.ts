import { Component, computed, inject, model, output, signal } from '@angular/core';
import { ClinicStore } from '../../core/clinic-store';
import { Clock } from '../../core/clock';
import {
  addDays, bookingStart, bookingView, formatDate, formatTime, fromDateKey, toDateKey, VIEW_LABEL,
} from '../../core/date-utils';
import { Icon } from '../../shared/icon';
import { MoveBooking } from './move-booking';

/** Appointments of one day (today by default) with patient details, "Mark Completed", Reschedule and Cancel. */
@Component({
  selector: 'app-today-appointments',
  imports: [Icon, MoveBooking],
  template: `
    <div class="panel">
      <div class="report-head">
        <div class="day-nav">
          <button type="button" class="nav-btn" (click)="shift(-1)" aria-label="Previous day"><app-icon name="arrow-left" /></button>
          <div class="day-title">
            <h2>{{ isToday() ? "Today's Appointments" : 'Appointments' }}</h2>
            <span class="sub">{{ fmtDate(date()) }}</span>
          </div>
          <button type="button" class="nav-btn" (click)="shift(1)" aria-label="Next day"><app-icon name="arrow-right" /></button>
        </div>
        <div class="day-tools">
          @if (!isToday()) { <button type="button" class="btn btn--outline small" (click)="goToday()">Back to Today</button> }
          <input class="input" type="date" [value]="date()" (change)="pick($event)" aria-label="Pick a date" />
        </div>
      </div>

      <p class="summary">
        <strong>{{ rows().length }}</strong> appointment{{ rows().length === 1 ? '' : 's' }}
        · <strong>{{ done() }}</strong> completed
        · <strong>{{ rows().length - done() }}</strong> remaining
        @if (pending()) { · <strong class="pend">{{ pending() }}</strong> waiting for your confirmation }
        @if (!open()) { · <span class="closed">Clinic closed on this day</span> }
      </p>

      @if (!rows().length) {
        <div class="empty-state">
          <app-icon name="calendar" />
          <p>No appointments on this day.</p>
        </div>
      } @else {
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Time</th><th>Patient</th><th>Contact</th><th>Visit</th><th>Booked By</th><th>Status</th><th>Action</th></tr>
            </thead>
            <tbody>
              @for (r of rows(); track r.id) {
                <tr [class.now]="r.view === 'ongoing'" [class.pending]="r.view === 'pending'">
                  <td data-label="Time"><strong>{{ fmtTime(r.time) }}</strong><span class="sub">{{ r.minutes ?? slotLen() }} min</span></td>
                  <td data-label="Patient"><strong>{{ r.name }}</strong>@if (r.visitNo === 1) {<span class="sub new">First visit</span>}@if (r.reason) {<span class="sub">{{ r.reason }}</span>}</td>
                  <td data-label="Contact">
                    <a class="tel" [href]="'tel:+91' + r.phone">+91 {{ r.phone }}</a>
                    <a class="wa" [href]="'https://wa.me/91' + r.phone" target="_blank" rel="noopener">WhatsApp</a>
                  </td>
                  <td data-label="Visit">#{{ r.visitNo }}<span class="sub">{{ r.totalVisits }} booking{{ r.totalVisits === 1 ? '' : 's' }} total</span></td>
                  <td data-label="Booked By">{{ r.bookedBy === 'doctor' ? 'Clinic' : 'Patient' }}</td>
                  <td data-label="Status"><span [class]="'badge ' + r.view">{{ viewLabel[r.view] }}</span></td>
                  <td data-label="Action">
                    @if (r.view === 'pending') {
                      <div class="decide">
                        <button type="button" class="btn btn--navy small" (click)="confirm(r.id)">Confirm</button>
                        <button type="button" class="btn btn--danger small" (click)="decline(r.id)">Decline</button>
                      </div>
                    } @else if (r.view === 'upcoming') {
                      <div class="decide">
                        @if (!isFuture()) {
                          <button type="button" class="btn btn--navy small" (click)="complete(r.id)">Mark Completed</button>
                        }
                        <button type="button" class="btn btn--outline small" (click)="edit(r.id, 'move')">Reschedule</button>
                        <button type="button" class="btn btn--danger small" (click)="edit(r.id, 'cancel')">Cancel</button>
                      </div>
                      @if (r.change) {
                        <span class="sub chg">Patient asked to {{ r.change.type === 'cancel' ? 'cancel' : 'move' }} ·
                          <button type="button" class="link" (click)="review.emit()">Review</button></span>
                      }
                    } @else if (r.view === 'ongoing') {
                      <button type="button" class="btn btn--navy small" (click)="complete(r.id)">Mark Completed</button>
                    } @else {
                      <span class="sub">{{ r.completedBy === 'doctor' ? 'Marked by you' : 'Auto (time over)' }}</span>
                    }
                  </td>
                </tr>
                @if (editing()?.id === r.id) {
                  <tr class="edit-row">
                    <td colspan="7">
                      @if (editing()!.mode === 'move') {
                        <app-move-booking [booking]="r" (done)="saved($event)" (close)="editing.set(null)" />
                      } @else {
                        <div class="cancel-box">
                          <strong>Cancel {{ r.name }}'s appointment on {{ fmtDate(r.date) }} at {{ fmtTime(r.time) }}?</strong>
                          <span class="sub">The time becomes free again and {{ r.name }} sees it on their dashboard.</span>
                          <textarea class="input" rows="2" maxlength="300" placeholder="Message to patient (optional), e.g. I'm away that day"
                                    [value]="cancelNote()" (input)="cancelNote.set($any($event.target).value)" aria-label="Message to patient"></textarea>
                          <div class="decide">
                            <button type="button" class="btn btn--outline small" (click)="editing.set(null)">Keep It</button>
                            <button type="button" class="btn btn--danger small" (click)="cancel(r.id, r.name)">Cancel Appointment</button>
                          </div>
                        </div>
                      }
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
        <p class="hint">Appointments are marked <strong>Completed</strong> automatically when their time is over. Use “Mark Completed” if a session ends early.</p>
      }
      @if (actionError()) { <p class="error" role="alert">{{ actionError() }}</p> }
      @if (actionOk()) { <p class="ok-msg" role="status">{{ actionOk() }}</p> }
    </div>
  `,
  styles: `
    .day-nav { display: flex; align-items: center; gap: 14px; }
    .day-title { display: grid; h2 { font-size: 1.3rem; } }
    .nav-btn {
      width: 42px; height: 42px; border-radius: 50%; border: 1.5px solid var(--line); background: var(--white);
      display: grid; place-items: center; font-size: 22px; color: var(--navy); cursor: pointer; flex: none;
      &:hover { background: var(--teal); border-color: var(--teal); }
    }
    .day-tools { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; .input { padding: 9px 12px; } }
    .pend { color: #5925dc !important; }
    .decide { display: flex; gap: 6px; flex-wrap: wrap; }
    tr.pending td { background: #faf9ff; }
    tr.edit-row td { background: #f7f9fc; }
    .cancel-box { display: grid; gap: 8px; justify-items: start; strong { color: var(--navy); }
      textarea { width: min(420px, 100%); resize: vertical; font-size: .9rem; } }
    .chg { display: block; margin-top: 6px; color: #b54708 !important; font-weight: 600;
      .link { border: 0; background: none; padding: 0; font: inherit; color: inherit; text-decoration: underline; cursor: pointer; } }
    .summary { color: var(--muted); margin-bottom: 18px; strong { color: var(--navy); } .closed { color: #b54708; font-weight: 600; } }
    tr.now td { background: #fffaf0; }
    .new { color: var(--teal-600); font-weight: 600; }
    .wa { display: block; font-size: .85rem; color: #1ea952; font-weight: 600; &:hover { text-decoration: underline; } }
    .hint { margin-top: 14px; font-size: .85rem; color: var(--muted); }
    @media (max-width: 800px) {
      .wa { display: inline; margin-left: 10px; }
      td .sub { display: inline; margin-left: 6px; }
      tr.edit-row td { display: block; text-align: left; &::before { display: none; } }
    }
  `,
})
export class TodayAppointments {
  private readonly store = inject(ClinicStore);
  private readonly now = inject(Clock).now;

  readonly date = model.required<string>();
  /** Open the Requests tab (to answer a patient's cancel / reschedule request). */
  readonly review = output<void>();

  protected readonly fmtDate = formatDate;
  protected readonly fmtTime = formatTime;
  protected readonly viewLabel = VIEW_LABEL;
  protected readonly slotLen = computed(() => this.store.schedule().slotMinutes);

  protected readonly isToday = computed(() => this.date() === toDateKey(this.now()));
  protected readonly isFuture = computed(() => this.date() > toDateKey(this.now()));
  protected readonly open = computed(() => this.store.isOpen(this.date()));

  protected readonly rows = computed(() => {
    const now = this.now();
    const len = this.slotLen();
    const all = this.store.bookings();
    return this.store.bookingsOn(this.date()).map((b) => {
      const mine = all.filter((x) => x.phone === b.phone);
      const start = bookingStart(b).getTime();
      return {
        ...b,
        view: bookingView(b, now, len),
        visitNo: mine.filter((x) => bookingStart(x).getTime() <= start).length,
        totalVisits: mine.length,
      };
    });
  });
  protected readonly done = computed(() => this.rows().filter((r) => r.view === 'completed').length);
  protected readonly pending = computed(() => this.rows().filter((r) => r.view === 'pending').length);
  protected readonly actionError = signal('');
  protected readonly actionOk = signal('');
  /** The appointment being rescheduled or cancelled (its form opens under the row). */
  protected readonly editing = signal<{ id: string; mode: 'move' | 'cancel' } | null>(null);
  protected readonly cancelNote = signal('');

  shift(days: number) {
    this.date.set(toDateKey(addDays(fromDateKey(this.date()), days)));
  }

  goToday() {
    this.date.set(toDateKey(this.now()));
  }

  pick(e: Event) {
    const v = (e.target as HTMLInputElement).value;
    if (v) this.date.set(v);
  }

  complete(id: string) {
    this.store.markCompleted(id);
  }

  edit(id: string, mode: 'move' | 'cancel') {
    this.actionError.set('');
    this.actionOk.set('');
    this.cancelNote.set('');
    this.editing.set(this.editing()?.id === id && this.editing()?.mode === mode ? null : { id, mode });
  }

  cancel(id: string, name: string) {
    const err = this.store.doctorCancel(id, this.cancelNote());
    this.actionError.set(err ?? '');
    if (!err) this.saved(`Cancelled ${name}'s appointment. The time is free again and they will see it on their dashboard.`);
  }

  saved(msg: string) {
    this.editing.set(null);
    this.actionOk.set(msg);
    setTimeout(() => this.actionOk() === msg && this.actionOk.set(''), 6000);
  }

  confirm(id: string) {
    this.actionError.set(this.store.confirmRequest(id) ?? '');
  }

  decline(id: string) {
    this.actionError.set(this.store.declineRequest(id) ?? '');
  }
}
