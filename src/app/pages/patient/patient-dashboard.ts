import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Auth } from '../../core/auth';
import { ClinicStore } from '../../core/clinic-store';
import { Clock } from '../../core/clock';
import { bookingStart, bookingView, dayParts, formatDate, formatTime, longDate, VIEW_LABEL } from '../../core/date-utils';
import { Booking, BookingView } from '../../core/models';
import { Icon } from '../../shared/icon';
import { BookingWizard } from './booking-wizard';
import { StatusTrack } from './status-track';
import { CLINIC } from '../../shared/site';

type View = 'home' | 'book' | 'sent';
type ListTab = 'upcoming' | 'history';
type Row = Booking & { view: BookingView };

/** Views that are still ahead of the patient (waiting, confirmed or happening now). */
const ACTIVE: BookingView[] = ['pending', 'upcoming', 'ongoing'];

type Notice = { id: string; bad: boolean; title: string; text: string; rebook: boolean };

const noticeTime = (b: Booking) => b.changeResult?.at ?? b.decidedAt ?? b.createdAt;
const said = (note?: string) => (note ? `“${note}” — Dr. Joel` : '');

/** The message a patient sees about the doctor's latest answer or change. */
function noticeFor(b: Row): Notice {
  const when = `${longDate(b.date)} at ${formatTime(b.time)}`;
  const short = `${formatDate(b.date)}, ${formatTime(b.time)}`;
  const n = (bad: boolean, title: string, text: string, rebook = false): Notice => ({ id: b.id, bad, title, text, rebook });
  const r = b.changeResult;
  if (r) {
    const was = r.fromDate ? ` (was ${formatDate(r.fromDate)}, ${formatTime(r.fromTime!)})` : '';
    const what = r.type === 'cancel' ? 'cancellation' : 'new time';
    switch (r.outcome) {
      case 'approved':
        return r.type === 'cancel'
          ? n(false, 'Your cancellation is approved', `Your appointment on ${when} is cancelled.`, true)
          : n(false, 'Your new time is approved', `Your appointment is now on ${when}${was}.`);
      case 'declined':
        return n(true, `Dr. Joel could not approve your ${what}`, said(r.doctorNote) || `Your appointment on ${when} stays as it is.`);
      case 'expired':
        return n(true, 'Your reschedule request ran out of time', `The new time passed before Dr. Joel could answer. Your appointment on ${when} stays as it is.`);
      default:
        return r.type === 'cancel'
          ? n(true, `Dr. Joel cancelled your appointment on ${short}`, said(r.doctorNote) || 'Please book another time that suits you.', true)
          : n(false, 'Dr. Joel moved your appointment', `New time: ${when}${was}. ${said(r.doctorNote)}`);
    }
  }
  if (b.view === 'declined') {
    return n(true, `Your request for ${short} could not be accepted`, said(b.doctorNote) || 'The doctor is not available at that time. Please choose another slot.', true);
  }
  if (b.view === 'expired') return n(true, `Your request for ${short} was not confirmed in time`, 'Please book another slot, or call the clinic.', true);
  return n(false, 'Great news! Your appointment is confirmed', `${when} with ${CLINIC.doctor}.`);
}

@Component({
  selector: 'app-patient-dashboard',
  imports: [Icon, BookingWizard, StatusTrack],
  templateUrl: './patient-dashboard.html',
  styleUrl: './patient-dashboard.scss',
})
export class PatientDashboard {
  private readonly auth = inject(Auth);
  private readonly store = inject(ClinicStore);
  private readonly router = inject(Router);
  private readonly now = inject(Clock).now;

  protected readonly clinic = CLINIC;
  protected readonly user = computed(() => this.auth.session()!);
  protected readonly firstName = computed(() => this.user().name.split(' ')[0]);
  protected readonly greeting = computed(() => {
    const h = this.now().getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  });

  protected readonly view = signal<View>('home');
  protected readonly fmtTime = formatTime;
  protected readonly fmtDate = formatDate;
  protected readonly viewLabel = VIEW_LABEL;
  protected readonly longDate = longDate;
  protected readonly dayParts = dayParts;

  // ================= MY APPOINTMENTS =================
  private readonly mine = computed<Row[]>(() => {
    const now = this.now();
    const len = this.store.schedule().slotMinutes;
    return this.store
      .bookingsFor(this.user().phone)
      .map((b) => ({ ...b, view: bookingView(b, now, len) }));
  });

  /** Soonest first: requests waiting for the doctor and confirmed visits. */
  protected readonly upcoming = computed(() =>
    this.mine()
      .filter((b) => ACTIVE.includes(b.view))
      .sort((a, b) => bookingStart(a).getTime() - bookingStart(b).getTime()),
  );
  /** Latest first: finished, declined, cancelled and expired. */
  protected readonly history = computed(() =>
    this.mine()
      .filter((b) => !ACTIVE.includes(b.view))
      .sort((a, b) => bookingStart(b).getTime() - bookingStart(a).getTime()),
  );
  protected readonly next = computed(() => this.upcoming()[0]);
  protected readonly visitsDone = computed(() => this.history().filter((b) => b.view === 'completed').length);

  protected readonly listTab = signal<ListTab>('upcoming');
  protected readonly list = computed(() => (this.listTab() === 'upcoming' ? this.upcoming() : this.history()));

  /** The doctor's answers and changes the patient has not seen yet, as ready-to-show messages. */
  protected readonly notices = computed(() =>
    this.mine()
      .filter((b) => b.patientSeen === false && (b.changeResult || ['upcoming', 'ongoing', 'declined', 'expired'].includes(b.view)))
      .sort((a, b) => noticeTime(b).localeCompare(noticeTime(a)))
      .map((b) => noticeFor(b)),
  );

  dismissNotices() {
    this.store.markSeen(this.user().phone);
  }

  // ================= CANCEL & RESCHEDULE =================
  // Only confirmed appointments can be changed, and every change waits for the doctor's approval.
  protected readonly actionError = signal('');
  protected readonly flash = signal('');
  /** Appointment whose "cancel?" question is open: on the next-visit card, or in the list. */
  protected readonly cancelling = signal<string | null>(null);
  protected readonly rowCancelling = signal<string | null>(null);
  protected readonly cancelNote = signal('');
  /** Confirmed appointment being moved in the wizard (null = a new booking). */
  protected readonly moving = signal<Row | null>(null);

  askCancel(id: string, inList = false) {
    this.actionError.set('');
    this.cancelNote.set('');
    (inList ? this.rowCancelling : this.cancelling).set(id);
  }

  sendCancel(id: string) {
    const err = this.store.requestChange(id, this.user().phone, { type: 'cancel', note: this.cancelNote() });
    this.actionError.set(err ?? '');
    this.cancelling.set(null);
    this.rowCancelling.set(null);
    if (!err) this.showFlash('Cancel request sent. Your appointment stays booked until Dr. Joel approves it.');
  }

  /** Takes back a cancel / reschedule request: the appointment stays as it is. */
  withdraw(id: string) {
    const err = this.store.withdrawChange(id, this.user().phone);
    this.actionError.set(err ?? '');
    if (!err) this.showFlash('Request withdrawn. Your appointment stays as it is.');
  }

  startReschedule(b: Row) {
    this.actionError.set('');
    this.moving.set(b);
    this.view.set('book');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  private showFlash(msg: string) {
    this.flash.set(msg);
    setTimeout(() => this.flash() === msg && this.flash.set(''), 6000);
  }

  protected readonly sentId = signal<string | null>(null);
  protected readonly slotLen = computed(() => this.store.schedule().slotMinutes);

  /** The request just sent, kept live so the page shows the doctor's answer as soon as it comes. */
  protected readonly sent = computed(() => this.mine().find((b) => b.id === this.sentId()));

  /** Opens the booking wizard (a fresh one each time). */
  startBooking() {
    this.moving.set(null);
    this.view.set('book');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  onSent(id: string) {
    if (this.moving()) {
      this.moving.set(null);
      this.view.set('home');
      this.showFlash('Reschedule request sent. Your current appointment stays booked until Dr. Joel approves the new time.');
    } else {
      this.sentId.set(id);
      this.view.set('sent');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  leaveWizard() {
    this.moving.set(null);
    this.view.set('home');
  }

  goHome() {
    this.view.set('home');
    this.listTab.set('upcoming');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  logout() {
    this.auth.logout();
    this.router.navigateByUrl('/');
  }
}
