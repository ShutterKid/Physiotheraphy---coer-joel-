import { Component, computed, inject, output, signal } from '@angular/core';
import { ClinicStore } from '../../core/clinic-store';
import { Clock } from '../../core/clock';
import { bookingStart, formatDate, formatTime, toDateKey } from '../../core/date-utils';
import { Booking } from '../../core/models';
import { Icon } from '../../shared/icon';

/**
 * Everything patients asked for that waits for the doctor:
 * new bookings (Confirm / Decline) and cancel / reschedule requests for confirmed visits (Approve / Decline).
 */
@Component({
  selector: 'app-requests',
  imports: [Icon],
  template: `
    <div class="panel">
      <div class="report-head">
        <div>
          <h2>Requests</h2>
          <span class="sub">New bookings and changes from patients. Nothing is final until you answer.</span>
        </div>
      </div>

      @if (flash()) { <p class="ok-msg" role="status">{{ flash() }}</p> }
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

      @if (!rows().length && !changes().length) {
        <div class="empty-state">
          <app-icon name="check" />
          <p>No requests waiting. New online bookings and change requests will appear here.</p>
        </div>
      }
      @if (rows().length) {
        <h3 class="sec">New bookings <span>{{ rows().length }}</span></h3>
        <p class="sub">Confirm to approve the visit, or decline to free the slot.</p>
        <ul class="reqs">
          @for (r of rows(); track r.id) {
            <li class="req">
              <div class="when">
                <span class="wd">{{ r.weekday }}</span>
                <strong>{{ r.day }}</strong>
                <span class="mo">{{ r.month }}</span>
              </div>

              <div class="info">
                <div class="who">
                  <strong>{{ r.name }}</strong>
                  @if (r.firstVisit) { <span class="new">First visit</span> }
                </div>
                <p class="time"><app-icon name="clock" /> {{ fmtTime(r.time) }} · {{ r.minutes ?? 30 }} min
                  @if (r.isToday) { <span class="soon">Today</span> }
                </p>
                @if (r.reason) { <span class="reason-tag">{{ r.reason }}</span> }
                @if (r.note) { <p class="note">“{{ r.note }}”</p> }
                <p class="contact">
                  <a class="tel" [href]="'tel:+91' + r.phone">+91 {{ r.phone }}</a>
                  <a class="wa" [href]="'https://wa.me/91' + r.phone" target="_blank" rel="noopener">WhatsApp</a>
                  <span class="sub">Requested {{ r.requested }}</span>
                </p>
              </div>

              <div class="act">
                @if (declining() === r.id) {
                  <textarea class="input" rows="2" maxlength="300" placeholder="Message to patient (optional), e.g. Please choose an evening slot"
                            [value]="declineNote()" (input)="declineNote.set($any($event.target).value)"
                            aria-label="Message to patient"></textarea>
                  <div class="row">
                    <button type="button" class="btn btn--outline small" (click)="declining.set(null)">Back</button>
                    <button type="button" class="btn btn--danger small" (click)="decline(r.id, r.name)">Decline Request</button>
                  </div>
                } @else {
                  <button type="button" class="btn btn--navy small" (click)="confirm(r.id, r.name)">
                    <app-icon name="check" [stroke]="2.6" /> Confirm
                  </button>
                  <button type="button" class="btn btn--danger small" (click)="startDecline(r.id)">Decline</button>
                  <button type="button" class="link" (click)="viewDay.emit(r.date)">See this day</button>
                }
              </div>
            </li>
          }
        </ul>
      }

      @if (changes().length) {
        <h3 class="sec">Cancel / reschedule requests <span>{{ changes().length }}</span></h3>
        <p class="sub">Confirmed patients asking to cancel or move their visit. The appointment stays as it is until you approve.</p>
        <ul class="reqs">
          @for (c of changes(); track c.id) {
            <li class="req chg" [class.cancel]="c.ch.type === 'cancel'">
              <div class="when">
                <span class="wd">{{ c.weekday }}</span>
                <strong>{{ c.day }}</strong>
                <span class="mo">{{ c.month }}</span>
              </div>

              <div class="info">
                <div class="who">
                  <strong>{{ c.name }}</strong>
                  <span class="kind">{{ c.ch.type === 'cancel' ? 'Wants to cancel' : 'Wants to reschedule' }}</span>
                </div>
                <p class="time"><app-icon name="clock" /> Booked: {{ fmtDate(c.date) }}, {{ fmtTime(c.time) }}</p>
                @if (c.ch.type === 'reschedule') {
                  <p class="time to"><app-icon name="arrow-right" /> New time: {{ fmtDate(c.ch.date!) }}, {{ fmtTime(c.ch.time!) }}</p>
                }
                @if (c.reason) { <span class="reason-tag">{{ c.reason }}</span> }
                @if (c.ch.note) { <p class="note">“{{ c.ch.note }}”</p> }
                <p class="contact">
                  <a class="tel" [href]="'tel:+91' + c.phone">+91 {{ c.phone }}</a>
                  <a class="wa" [href]="'https://wa.me/91' + c.phone" target="_blank" rel="noopener">WhatsApp</a>
                  <span class="sub">Asked {{ c.requested }}</span>
                </p>
              </div>

              <div class="act">
                @if (declining() === c.id) {
                  <textarea class="input" rows="2" maxlength="300" placeholder="Message to patient (optional), e.g. Please keep this visit, I'm fully booked"
                            [value]="declineNote()" (input)="declineNote.set($any($event.target).value)"
                            aria-label="Message to patient"></textarea>
                  <div class="row">
                    <button type="button" class="btn btn--outline small" (click)="declining.set(null)">Back</button>
                    <button type="button" class="btn btn--danger small" (click)="declineChange(c.id, c.name)">Decline</button>
                  </div>
                } @else {
                  <button type="button" class="btn btn--navy small" (click)="approve(c.id)">
                    <app-icon name="check" [stroke]="2.6" /> {{ c.ch.type === 'cancel' ? 'Approve Cancel' : 'Approve New Time' }}
                  </button>
                  <button type="button" class="btn btn--danger small" (click)="startDecline(c.id)">Decline</button>
                  <button type="button" class="link" (click)="viewDay.emit(c.date)">See this day</button>
                }
              </div>
            </li>
          }
        </ul>
      }
    </div>
  `,
  styles: `
    .reqs { list-style: none; margin: 0 0 26px; padding: 0; display: grid; gap: 14px; }
    .sec { display: flex; align-items: center; gap: 8px; font-size: 1.05rem; margin: 6px 0 2px;
      span { font-size: .78rem; background: var(--navy); color: var(--white); padding: 1px 9px; border-radius: 999px; } }
    .sec + .sub { margin-bottom: 14px; }
    .req.chg { border-left-color: #f79009; .when { background: #fff4e5; .wd, .mo { color: #b54708; } } }
    .req.chg.cancel { border-left-color: #f04438; .when { background: #fef3f2; .wd, .mo { color: #b42318; } } }
    .kind { font-size: .75rem; font-weight: 700; color: #b54708; background: #fff4e5; padding: 2px 8px; border-radius: 999px; }
    .chg.cancel .kind { color: #b42318; background: #fef3f2; }
    .time.to { color: var(--teal-600); }
    .req {
      display: grid; grid-template-columns: 78px 1fr auto; gap: 18px; align-items: start;
      border: 1.5px solid var(--line); border-left: 5px solid #7a5af8; border-radius: 16px; padding: 16px 18px;
    }
    .when {
      display: grid; justify-items: center; background: #f4f3ff; border-radius: 14px; padding: 8px 4px;
      .wd, .mo { font-size: .78rem; font-weight: 600; color: #5925dc; }
      strong { font-family: var(--font-head); font-size: 1.6rem; color: var(--navy); line-height: 1.1; }
    }
    .info { display: grid; gap: 6px; justify-items: start; min-width: 0; }
    .who { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; strong { font-size: 1.08rem; color: var(--navy); } }
    .new { font-size: .75rem; font-weight: 700; color: var(--teal-600); background: var(--teal-50); padding: 2px 8px; border-radius: 999px; }
    .time { display: flex; align-items: center; gap: 6px; font-weight: 600; color: var(--ink); app-icon { color: var(--teal-600); } }
    .soon { font-size: .75rem; font-weight: 700; color: #b54708; background: #fff4e5; padding: 2px 8px; border-radius: 999px; }
    .note { color: var(--muted); font-style: italic; }
    .contact { display: flex; gap: 14px; flex-wrap: wrap; align-items: baseline; font-size: .92rem; .sub { display: inline; } }
    .wa { color: #1ea952; font-weight: 600; &:hover { text-decoration: underline; } }
    .act {
      display: grid; gap: 8px; justify-items: stretch; min-width: 170px;
      .btn { justify-content: center; }
      textarea { width: 260px; max-width: 100%; resize: vertical; font-size: .9rem; }
      .row { display: flex; gap: 8px; }
    }
    .link { border: 0; background: none; font: inherit; font-size: .85rem; color: var(--muted); cursor: pointer; text-decoration: underline; }
    @media (max-width: 700px) {
      .req { grid-template-columns: 64px 1fr; }
      .act { grid-column: 1 / -1; grid-template-columns: 1fr 1fr; textarea, .row, .link { grid-column: 1 / -1; width: 100%; } }
    }
  `,
})
export class Requests {
  private readonly store = inject(ClinicStore);
  private readonly now = inject(Clock).now;

  /** Opens the day view of the doctor's appointments. */
  readonly viewDay = output<string>();

  protected readonly fmtTime = formatTime;
  protected readonly fmtDate = formatDate;
  protected readonly declining = signal<string | null>(null);
  protected readonly declineNote = signal('');
  protected readonly flash = signal('');
  protected readonly error = signal('');

  protected readonly rows = computed(() => {
    const now = this.now();
    const today = toDateKey(now);
    const all = this.store.bookings();
    return this.store
      .pendingRequests()
      .filter((b) => bookingStart(b) > now)
      .map((b) => {
        return {
          ...this.tile(b),
          isToday: b.date === today,
          firstVisit: !all.some((x) => x.phone === b.phone && x.id !== b.id && (x.status === 'confirmed' || x.status === 'completed')),
          requested: this.ago(new Date(b.createdAt), now),
        };
      });
  });

  /** Confirmed patients asking to cancel or move their visit. */
  protected readonly changes = computed(() => {
    const now = this.now();
    return this.store
      .pendingChanges()
      .filter((b) => bookingStart(b) > now)
      .map((b) => ({ ...this.tile(b), ch: b.change!, requested: this.ago(new Date(b.change!.requestedAt), now) }));
  });

  /** The booking plus its calendar-tile parts. */
  private tile(b: Booking) {
    const d = bookingStart(b);
    return {
      ...b,
      weekday: d.toLocaleDateString('en-IN', { weekday: 'short' }),
      day: d.getDate(),
      month: d.toLocaleDateString('en-IN', { month: 'short' }),
    };
  }

  approve(id: string) {
    const b = this.store.bookings().find((x) => x.id === id);
    const c = b?.change;
    if (!b || !c) return;
    const ok = c.type === 'cancel'
      ? `Cancelled ${b.name}'s appointment on ${formatDate(b.date)} at ${formatTime(b.time)}. The time is free again.`
      : `Moved ${b.name} to ${formatDate(c.date!)} at ${formatTime(c.time!)}.`;
    this.show(this.store.approveChange(id), ok + ' They will see it on their dashboard.');
  }

  declineChange(id: string, name: string) {
    this.show(this.store.declineChange(id, this.declineNote()), `Declined ${name}'s request. Their appointment stays as it is.`);
    this.declining.set(null);
  }

  confirm(id: string, name: string) {
    const b = this.store.bookings().find((x) => x.id === id);
    this.show(this.store.confirmRequest(id), b ? `Confirmed ${name} on ${formatDate(b.date)} at ${formatTime(b.time)}.` : '');
  }

  startDecline(id: string) {
    this.declineNote.set('');
    this.declining.set(id);
  }

  decline(id: string, name: string) {
    this.show(this.store.declineRequest(id, this.declineNote()), `Declined ${name}'s request. The time is free again.`);
    this.declining.set(null);
  }

  private show(err: string | null, ok: string) {
    this.error.set(err ?? '');
    this.flash.set(err ? '' : ok);
    if (!err) setTimeout(() => this.flash() === ok && this.flash.set(''), 5000);
  }

  private ago(then: Date, now: Date): string {
    const mins = Math.max(0, Math.round((now.getTime() - then.getTime()) / 60_000));
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins} min ago`;
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return `${hrs} hr${hrs === 1 ? '' : 's'} ago`;
    return 'on ' + then.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  }
}
