import { computed, Injectable, signal } from '@angular/core';
import { initializeApp } from 'firebase/app';
import { Database, getDatabase, onValue, ref, update } from 'firebase/database';
import {
  bookingEnd, bookingStart, formatDate, formatTime, fromDateKey, fromMinutes, isActiveBooking, toDateKey, toMinutes,
} from './date-utils';
import { FIREBASE_CONFIG, isFirebaseConfigured, PATHS } from './firebase-config';
import { BoardSlot, Booking, ChangeRequest, DaySchedule, Patient, Role, Schedule, Slot, TimeRange } from './models';

/**
 * Single place where clinic data is read and written — the pages use its methods, not the storage.
 *
 * Data lives in Firebase Realtime Database:
 *   patients/{phone}      one entry per patient
 *   bookings/{id}         one entry per booking
 *   settings/schedule     weekly hours, slot length and per-date lunch breaks
 * Live listeners keep an in-memory copy (a signal) up to date on every open tab and device,
 * so reads stay instant; each change writes only the entries it touched.
 *
 * Until firebase-config.ts is filled in, data is kept in the browser (localStorage) as before.
 * The first time the app connects to an empty database, that browser data is uploaded.
 */
const STORAGE_KEY = 'coer-joel-data-v1';

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Default lunch break every day: 1:30 PM – 2:00 PM. */
export const DEFAULT_LUNCH: TimeRange = { start: '13:30', end: '14:00' };

/**
 * Starting timings = clinic hours (Mon–Sat 6 AM–7 PM, Sun 6 AM–2 PM) with the lunch break.
 * The doctor can change all of this from the master menu.
 */
export const DEFAULT_SCHEDULE: Schedule = {
  slotMinutes: 30,
  days: [
    { open: true, start: '06:00', end: '14:00', lunch: { ...DEFAULT_LUNCH } }, // Sunday
    ...Array.from({ length: 6 }, () => ({ open: true, start: '06:00', end: '19:00', lunch: { ...DEFAULT_LUNCH } })), // Mon–Sat
  ],
};

export const SLOT_LENGTHS = [15, 20, 30, 45, 60];

/** How many days ahead appointments can be booked. */
export const BOOKING_DAYS = 14;

interface ClinicData {
  patients: Patient[];
  bookings: Booking[];
  schedule: Schedule;
}

export type BookResult = { ok: true; booking: Booking } | { ok: false; reason: string };

/** Problem areas a patient can pick while booking. */
export const VISIT_REASONS = [
  'Back pain', 'Neck pain', 'Knee pain', 'Shoulder pain', 'After surgery', 'Sports injury', 'Other',
] as const;

/** Returns a list of problems (empty = valid). */
export function validateSchedule(s: Schedule): string[] {
  const errors: string[] = [];
  if (!SLOT_LENGTHS.includes(s.slotMinutes)) errors.push('Choose a valid slot length.');
  s.days.forEach((d, i) => {
    if (!d.open) return;
    const name = DAY_NAMES[i];
    const start = toMinutes(d.start), end = toMinutes(d.end);
    if (end <= start) errors.push(`${name}: closing time must be after opening time.`);
    else if (end - start < s.slotMinutes) errors.push(`${name}: open time is shorter than one slot.`);
    if (d.lunch) {
      const ls = toMinutes(d.lunch.start), le = toMinutes(d.lunch.end);
      if (le <= ls) errors.push(`${name}: lunch end must be after lunch start.`);
      else if (ls < start || le > end) errors.push(`${name}: lunch break must be within opening hours.`);
    }
  });
  return errors;
}

const emptyData = (): ClinicData => ({ patients: [], bookings: [], schedule: structuredClone(DEFAULT_SCHEDULE) });

/** Older saved bookings used status 'booked' → they are confirmed bookings. */
function normalizeBooking(b: Booking): Booking {
  return (b.status as string) === 'booked' ? { ...b, status: 'confirmed' } : b;
}

/** Falls back to the default hours when missing; older schedules had no lunch field → default break. */
function normalizeSchedule(s: Partial<Schedule> | undefined): Schedule {
  if (s?.days?.length !== 7) return structuredClone(DEFAULT_SCHEDULE);
  return {
    ...(s as Schedule),
    days: s.days.map((day) => (day.lunch === undefined ? { ...day, lunch: { ...DEFAULT_LUNCH } } : day)),
  };
}

const byCreated = <T extends { createdAt: string }>(a: T, b: T) => a.createdAt.localeCompare(b.createdAt);

/** Realtime Database cannot store undefined (and drops nulls), so optional fields that are unset are left out. */
const clean = <T>(v: T): T => JSON.parse(JSON.stringify(v));

/** Realtime Database removes null values, so "no lunch break" is saved as false and turned back into null on read. */
function encodeSchedule(s: Schedule): object {
  return clean({
    ...s,
    days: s.days.map((d) => ({ ...d, lunch: d.lunch ?? false })),
    lunchOverrides: Object.fromEntries(Object.entries(s.lunchOverrides ?? {}).map(([k, v]) => [k, v ?? false])),
  });
}

function decodeSchedule(raw: any): Schedule | undefined {
  if (!raw) return undefined;
  // Arrays come back as arrays when keys are 0..6, but may come back as objects — accept both.
  const days = (Array.isArray(raw.days) ? raw.days : Object.values(raw.days ?? {})).map((d: any) => ({
    ...d,
    lunch: d.lunch === false ? null : d.lunch,
  }));
  const lunchOverrides = Object.fromEntries(
    Object.entries(raw.lunchOverrides ?? {}).map(([k, v]) => [k, v === false ? null : (v as TimeRange)]),
  );
  return normalizeSchedule({ ...raw, days, lunchOverrides });
}

@Injectable({ providedIn: 'root' })
export class ClinicStore {
  private readonly data = signal<ClinicData>(emptyData());
  private db: Database | null = null;

  readonly patients = computed(() => this.data().patients);
  readonly bookings = computed(() => this.data().bookings);
  readonly schedule = computed(() => this.data().schedule);

  /** true once the data has been loaded (from Firebase, or from the browser when Firebase is not set up). */
  readonly ready = signal(false);
  /** Where data is kept: 'firebase' or 'browser'. */
  readonly backend: 'firebase' | 'browser' = isFirebaseConfigured() ? 'firebase' : 'browser';
  /** Last error reading or writing Firebase, or null. */
  readonly syncError = signal<string | null>(null);

  constructor() {
    if (this.backend === 'firebase') {
      this.connect();
    } else {
      this.data.set(this.loadLocal());
      this.ready.set(true);
      // Keep several open tabs (e.g. patient and doctor) in sync.
      window.addEventListener('storage', (e) => {
        if (e.key === STORAGE_KEY) this.data.set(this.loadLocal());
      });
    }
    // Appointments are marked completed automatically once their time is over,
    // and requests the doctor did not answer in time expire.
    this.autoUpdate();
    setInterval(() => this.autoUpdate(), 60_000);
  }

  // ---------- patients ----------
  findPatient(phone: string): Patient | undefined {
    return this.patients().find((p) => p.phone === phone);
  }

  registerPatient(phone: string, name: string): Patient {
    const existing = this.findPatient(phone);
    if (existing) return existing;
    const patient: Patient = { phone, name: name.trim(), createdAt: new Date().toISOString() };
    this.save({ ...this.data(), patients: [...this.patients(), patient] });
    return patient;
  }

  // ---------- schedule & slots ----------
  isOpen(dateKey: string): boolean {
    return this.dayOf(dateKey)?.open ?? false;
  }

  /** The lunch break of a day, or null if the clinic is closed or has no break that day. */
  lunchFor(dateKey: string): TimeRange | null {
    const day = this.dayOf(dateKey);
    if (!day?.open) return null;
    const overrides = this.schedule().lunchOverrides ?? {};
    return dateKey in overrides ? overrides[dateKey] : day.lunch;
  }

  /** Opening hours of a date, or null when closed. */
  hoursFor(dateKey: string): TimeRange | null {
    const day = this.dayOf(dateKey);
    return day?.open ? { start: day.start, end: day.end } : null;
  }

  /**
   * All slots of a day with their state. Empty when the clinic is closed that day.
   * exceptId leaves one booking out (its own times count as free), used when moving it.
   */
  slotsFor(dateKey: string, now = new Date(), exceptId?: string): Slot[] {
    const len = this.schedule().slotMinutes;
    const day = this.dayOf(dateKey);
    if (!day?.open) return [];

    const lunch = this.lunchFor(dateKey);
    const lunchStart = lunch ? toMinutes(lunch.start) : -1;
    const lunchEnd = lunch ? toMinutes(lunch.end) : -1;
    // Booked time ranges (in minutes) of this day — a slot is taken if it overlaps any of them.
    const others = this.bookings().filter((b) => b.id !== exceptId);
    const taken = [
      ...others
        .filter((b) => b.date === dateKey && isActiveBooking(b))
        .map((b) => [toMinutes(b.time), toMinutes(b.time) + (b.minutes ?? len)]),
      // a time asked for in a reschedule request is held until the doctor answers
      ...others
        .filter((b) => b.status === 'confirmed' && b.change?.type === 'reschedule' && b.change.date === dateKey)
        .map((b) => [toMinutes(b.change!.time!), toMinutes(b.change!.time!) + len]),
    ];

    const slots: Slot[] = [];
    for (let m = toMinutes(day.start); m + len <= toMinutes(day.end); m += len) {
      if (m < lunchEnd && m + len > lunchStart) continue; // slot overlaps the lunch break
      const time = fromMinutes(m);
      const isTaken = taken.some(([s, e]) => m < e && m + len > s);
      const state = isTaken ? 'booked' : bookingStart({ date: dateKey, time }) <= now ? 'past' : 'free';
      slots.push({ time, state });
    }
    return slots;
  }

  /** Every box of a day for the doctor's board: free, past, booked (with the booking) or lunch. */
  boardFor(dateKey: string, now = new Date()): BoardSlot[] {
    const len = this.schedule().slotMinutes;
    const hours = this.hoursFor(dateKey);
    const dayBookings = this.bookingsOn(dateKey);
    const shown = new Set<string>();
    const out: BoardSlot[] = [];

    if (hours) {
      const lunch = this.lunchFor(dateKey);
      const ls = lunch ? toMinutes(lunch.start) : -1, le = lunch ? toMinutes(lunch.end) : -1;
      for (let m = toMinutes(hours.start); m + len <= toMinutes(hours.end); m += len) {
        const time = fromMinutes(m);
        const booking = dayBookings.find((b) => m < toMinutes(b.time) + (b.minutes ?? len) && m + len > toMinutes(b.time));
        if (booking) {
          shown.add(booking.id);
          out.push({ time, state: 'booked', booking });
        } else if (m < le && m + len > ls) {
          out.push({ time, state: 'lunch' });
        } else {
          out.push({ time, state: bookingStart({ date: dateKey, time }) <= now ? 'past' : 'free' });
        }
      }
    }
    // Bookings outside the current hours (e.g. hours changed later) still appear.
    for (const b of dayBookings) if (!shown.has(b.id)) out.push({ time: b.time, state: 'booked', booking: b });
    return out.sort((a, b) => toMinutes(a.time) - toMinutes(b.time));
  }

  /**
   * Sets (or removes, with null) the lunch break of a date — only that date, or every same weekday.
   * Returns an error message, or null when saved.
   */
  setLunch(dateKey: string, lunch: TimeRange | null, scope: 'date' | 'weekday'): string | null {
    const hours = this.hoursFor(dateKey);
    if (!hours) return 'The clinic is closed on this day.';
    const weekday = fromDateKey(dateKey).getDay();
    if (lunch) {
      const ls = toMinutes(lunch.start), le = toMinutes(lunch.end);
      if (le <= ls) return 'Lunch end time must be after the start time.';
      if (ls < toMinutes(hours.start) || le > toMinutes(hours.end)) return 'Lunch break must be within opening hours.';
      const len = this.schedule().slotMinutes;
      const today = toDateKey(new Date());
      const clash = this.bookings().find(
        (b) =>
          (scope === 'date' ? b.date === dateKey : b.date >= today && fromDateKey(b.date).getDay() === weekday) &&
          (b.status === 'pending' || b.status === 'confirmed') &&
          toMinutes(b.time) < le && toMinutes(b.time) + (b.minutes ?? len) > ls,
      );
      if (clash) return `${clash.name} is booked at ${formatTime(clash.time)} on ${formatDate(clash.date)}. Choose another lunch time.`;
    }

    const d = this.load();
    const today = toDateKey(new Date());
    // keep only overrides for today and later
    const overrides = Object.fromEntries(Object.entries(d.schedule.lunchOverrides ?? {}).filter(([k]) => k >= today));
    let days = d.schedule.days;
    if (scope === 'date') {
      overrides[dateKey] = lunch;
    } else {
      days = days.map((day, i) => (i === weekday ? { ...day, lunch } : day));
      delete overrides[dateKey];
    }
    this.save({ ...d, schedule: { ...d.schedule, days, lunchOverrides: overrides } });
    return null;
  }

  saveSchedule(schedule: Schedule): string[] {
    const errors = validateSchedule(schedule);
    if (!errors.length) {
      const d = this.load();
      // per-date lunch times are set on the board, so keep the saved ones
      this.save({ ...d, schedule: { ...structuredClone(schedule), lunchOverrides: d.schedule.lunchOverrides ?? {} } });
    }
    return errors;
  }

  private dayOf(dateKey: string): DaySchedule | undefined {
    return this.schedule().days[fromDateKey(dateKey).getDay()];
  }

  // ---------- bookings ----------
  bookingsFor(phone: string): Booking[] {
    return this.bookings().filter((b) => b.phone === phone);
  }

  /** Bookings that hold a time on this date (declined, cancelled and expired ones are left out). */
  bookingsOn(dateKey: string): Booking[] {
    return this.bookings()
      .filter((b) => b.date === dateKey && isActiveBooking(b))
      .sort((a, b) => toMinutes(a.time) - toMinutes(b.time));
  }

  /** Requests waiting for the doctor's answer, soonest first. */
  readonly pendingRequests = computed(() =>
    this.bookings()
      .filter((b) => b.status === 'pending')
      .sort((a, b) => bookingStart(a).getTime() - bookingStart(b).getTime()),
  );

  /**
   * A patient's online booking is saved as a request ('pending') that holds the slot until the doctor answers.
   * Bookings the doctor makes for a patient are confirmed straight away.
   */
  book(input: {
    phone: string; name: string; date: string; time: string; bookedBy: Role; reason?: string; note?: string;
  }): BookResult {
    // Re-read first so a slot just taken in another tab is not double-booked.
    this.data.set(this.load());
    const problem = this.slotProblem(input.date, input.time);
    if (problem) return { ok: false, reason: problem };

    const note = input.note?.trim().slice(0, 300);
    const booking: Booking = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      ...input,
      note: note || undefined,
      minutes: this.schedule().slotMinutes,
      status: input.bookedBy === 'doctor' ? 'confirmed' : 'pending',
      createdAt: new Date().toISOString(),
    };
    this.save({ ...this.data(), bookings: [...this.bookings(), booking] });
    return { ok: true, booking };
  }

  /** Doctor accepts a request. Returns an error message, or null when done. */
  confirmRequest(id: string): string | null {
    return this.answer(id, { status: 'confirmed' });
  }

  /** Doctor turns a request down; the slot becomes free again. */
  declineRequest(id: string, doctorNote = ''): string | null {
    return this.answer(id, { status: 'declined', doctorNote: doctorNote.trim().slice(0, 300) || undefined });
  }

  private answer(id: string, change: Partial<Booking>): string | null {
    const d = this.load();
    const b = d.bookings.find((x) => x.id === id);
    if (!b) return 'This request no longer exists.';
    if (b.status === 'cancelled') return `${b.name} has cancelled this request.`;
    if (b.status !== 'pending') return 'This request has already been answered.';
    if (bookingStart(b) <= new Date()) return 'The time of this request has already passed.';
    const updated: Booking = { ...b, ...change, decidedAt: new Date().toISOString(), patientSeen: false };
    this.save({ ...d, bookings: d.bookings.map((x) => (x.id === id ? updated : x)) });
    return null;
  }

  /** Why a time cannot be booked (or moved to), or null when it is free. */
  private slotProblem(date: string, time: string, exceptId?: string): string | null {
    const slot = this.slotsFor(date, new Date(), exceptId).find((s) => s.time === time);
    if (!slot) return 'This time is not available. Please choose another slot.';
    if (slot.state === 'booked') return 'Sorry, this slot was just booked. Please choose another time.';
    if (slot.state === 'past') return 'This time has already passed. Please choose a later slot.';
    return null;
  }

  // ---------- cancel & reschedule ----------
  /** Patients' requests to cancel or move a confirmed appointment, soonest appointment first. */
  readonly pendingChanges = computed(() =>
    this.bookings()
      .filter((b) => b.status === 'confirmed' && b.change)
      .sort((a, b) => bookingStart(a).getTime() - bookingStart(b).getTime()),
  );

  /**
   * Patient asks to cancel or move an appointment. Only possible once the doctor has confirmed it,
   * and nothing changes until the doctor approves. Returns an error message, or null when sent.
   */
  requestChange(id: string, phone: string, req: { type: 'cancel' | 'reschedule'; date?: string; time?: string; note?: string }): string | null {
    const d = this.load();
    this.data.set(d);
    const b = d.bookings.find((x) => x.id === id && x.phone === phone);
    if (!b) return 'This appointment no longer exists.';
    if (b.status === 'pending') return 'You can cancel or reschedule once Dr. Joel has confirmed this appointment.';
    if (b.status !== 'confirmed') return 'This appointment can no longer be changed.';
    if (bookingStart(b) <= new Date()) return 'This appointment has already started.';
    if (b.change) return 'You have already asked to change this appointment. Please wait for Dr. Joel\'s answer.';
    if (req.type === 'reschedule') {
      if (!req.date || !req.time) return 'Please choose a new day and time.';
      if (req.date === b.date && req.time === b.time) return 'Please choose a different time from your current one.';
      const problem = this.slotProblem(req.date, req.time, id);
      if (problem) return problem;
    }
    const change: ChangeRequest = {
      type: req.type,
      ...(req.type === 'reschedule' ? { date: req.date, time: req.time } : {}),
      note: req.note?.trim().slice(0, 300) || undefined,
      requestedAt: new Date().toISOString(),
    };
    this.patch(d, id, { change });
    return null;
  }

  /** Patient takes back a change request: the appointment stays as it is. */
  withdrawChange(id: string, phone: string): string | null {
    const d = this.load();
    const b = d.bookings.find((x) => x.id === id && x.phone === phone);
    if (!b?.change) return 'Dr. Joel has already answered this request.';
    this.patch(d, id, { change: undefined });
    return null;
  }

  /** Doctor approves a patient's change request: the appointment is cancelled or moved. */
  approveChange(id: string): string | null {
    const d = this.load();
    this.data.set(d);
    const b = d.bookings.find((x) => x.id === id);
    const c = b?.change;
    if (!b || !c || b.status !== 'confirmed') return 'This change request is no longer waiting.';
    const at = new Date().toISOString();
    if (c.type === 'cancel') {
      this.patch(d, id, {
        status: 'cancelled', cancelledBy: 'patient', change: undefined, patientSeen: false,
        changeResult: { type: 'cancel', outcome: 'approved', at },
      });
      return null;
    }
    if (this.slotProblem(c.date!, c.time!, id)) {
      return `${formatDate(c.date!)} at ${formatTime(c.time!)} is no longer free. Decline this request so ${b.name} can pick another time.`;
    }
    this.patch(d, id, {
      date: c.date!, time: c.time!, minutes: d.schedule.slotMinutes, change: undefined, patientSeen: false,
      changeResult: { type: 'reschedule', outcome: 'approved', fromDate: b.date, fromTime: b.time, at },
    });
    return null;
  }

  /** Doctor turns down a change request: the appointment stays as it was. */
  declineChange(id: string, doctorNote = ''): string | null {
    const d = this.load();
    const b = d.bookings.find((x) => x.id === id);
    if (!b?.change) return 'This change request is no longer waiting.';
    this.patch(d, id, {
      change: undefined, patientSeen: false,
      changeResult: { type: b.change.type, outcome: 'declined', doctorNote: doctorNote.trim().slice(0, 300) || undefined, at: new Date().toISOString() },
    });
    return null;
  }

  /** Doctor cancels a confirmed appointment directly; the patient is told on their dashboard. */
  doctorCancel(id: string, doctorNote = ''): string | null {
    const d = this.load();
    const b = d.bookings.find((x) => x.id === id);
    if (!b || b.status !== 'confirmed') return 'Only confirmed appointments can be cancelled here.';
    if (bookingStart(b) <= new Date()) return 'This appointment has already started.';
    this.patch(d, id, {
      status: 'cancelled', cancelledBy: 'doctor', change: undefined, patientSeen: false,
      changeResult: { type: 'cancel', outcome: 'doctor', doctorNote: doctorNote.trim().slice(0, 300) || undefined, at: new Date().toISOString() },
    });
    return null;
  }

  /** Doctor moves a confirmed appointment to a free time; the patient is told on their dashboard. */
  doctorReschedule(id: string, date: string, time: string, doctorNote = ''): string | null {
    const d = this.load();
    this.data.set(d);
    const b = d.bookings.find((x) => x.id === id);
    if (!b || b.status !== 'confirmed') return 'Only confirmed appointments can be moved.';
    if (bookingStart(b) <= new Date()) return 'This appointment has already started.';
    if (date === b.date && time === b.time) return 'Please choose a different time.';
    const problem = this.slotProblem(date, time, id);
    if (problem) return problem;
    this.patch(d, id, {
      date, time, minutes: d.schedule.slotMinutes, change: undefined, patientSeen: false,
      changeResult: {
        type: 'reschedule', outcome: 'doctor', fromDate: b.date, fromTime: b.time,
        doctorNote: doctorNote.trim().slice(0, 300) || undefined, at: new Date().toISOString(),
      },
    });
    return null;
  }

  private patch(d: ClinicData, id: string, change: Partial<Booking>) {
    this.save({ ...d, bookings: d.bookings.map((x) => (x.id === id ? { ...x, ...change } : x)) });
  }

  /** The patient has seen the doctor's answers (hides the "confirmed / declined" notices). */
  markSeen(phone: string) {
    const d = this.load();
    if (!d.bookings.some((b) => b.phone === phone && b.patientSeen === false)) return;
    this.save({ ...d, bookings: d.bookings.map((b) => (b.phone === phone && b.patientSeen === false ? { ...b, patientSeen: true } : b)) });
  }

  /** Doctor marks a session as completed (e.g. finished early). */
  markCompleted(id: string) {
    const d = this.load();
    this.save({
      ...d,
      bookings: d.bookings.map((b) => (b.id === id && b.status === 'confirmed' ? { ...b, status: 'completed', completedBy: 'doctor' } : b)),
    });
  }

  /**
   * Completes confirmed bookings whose time is over, expires requests whose time came unanswered,
   * and drops reschedule requests whose new time passed before the doctor answered.
   */
  private autoUpdate(now = new Date()) {
    if (!this.ready()) return;
    const d = this.data();
    const len = d.schedule.slotMinutes;
    const done = (b: Booking) => b.status === 'confirmed' && bookingEnd(b, len) <= now;
    const expired = (b: Booking) => b.status === 'pending' && bookingStart(b) <= now;
    const staleMove = (b: Booking) =>
      b.status === 'confirmed' && b.change?.type === 'reschedule' && bookingStart({ date: b.change.date!, time: b.change.time! }) <= now;
    if (!d.bookings.some((b) => done(b) || expired(b) || staleMove(b))) return;
    this.save({
      ...d,
      bookings: d.bookings.map((b): Booking =>
        done(b)
          ? { ...b, status: 'completed', completedBy: 'auto', change: undefined }
          : expired(b)
            ? { ...b, status: 'expired', patientSeen: false }
            : staleMove(b)
              ? { ...b, change: undefined, patientSeen: false, changeResult: { type: 'reschedule', outcome: 'expired', at: now.toISOString() } }
              : b,
      ),
    });
  }

  // ---------- storage ----------
  /** The latest data. Database listeners (or the browser 'storage' event) keep it current. */
  private load(): ClinicData {
    return this.data();
  }

  /**
   * Shows the change at once and saves it. Callers build `d` from load() and replace only what changed,
   * so unchanged patients and bookings keep the same object — only the changed ones are written.
   */
  private save(d: ClinicData) {
    const prev = this.data();
    this.data.set(d);
    if (!this.db) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
      return;
    }
    const oldPatients = new Set(prev.patients), oldBookings = new Set(prev.bookings);
    const writes: Record<string, object> = {};
    for (const p of d.patients) if (!oldPatients.has(p)) writes[`${PATHS.patients}/${p.phone}`] = clean(p);
    for (const b of d.bookings) if (!oldBookings.has(b)) writes[`${PATHS.bookings}/${b.id}`] = clean(b);
    if (d.schedule !== prev.schedule) writes[PATHS.schedule] = encodeSchedule(d.schedule);
    // One update() writes every changed entry together (each path is replaced as a whole).
    if (Object.keys(writes).length) update(ref(this.db), writes).catch((e) => this.fail('save', e));
  }

  private connect() {
    const app = initializeApp(FIREBASE_CONFIG);
    const db = getDatabase(app);
    this.db = db;

    const loaded = { patients: false, bookings: false, schedule: false };
    let scheduleExists = false;
    const markLoaded = (part: keyof typeof loaded) => {
      loaded[part] = true;
      if (!this.ready() && loaded.patients && loaded.bookings && loaded.schedule) {
        this.ready.set(true);
        this.firstSync(scheduleExists);
        this.autoUpdate();
      }
    };

    onValue(
      ref(db, PATHS.patients),
      (snap) => {
        const patients = Object.values((snap.val() ?? {}) as Record<string, Patient>).sort(byCreated);
        this.data.update((d) => ({ ...d, patients }));
        markLoaded('patients');
      },
      (e) => this.fail('read patients', e),
    );
    onValue(
      ref(db, PATHS.bookings),
      (snap) => {
        const bookings = Object.values((snap.val() ?? {}) as Record<string, Booking>).map(normalizeBooking).sort(byCreated);
        this.data.update((d) => ({ ...d, bookings }));
        markLoaded('bookings');
      },
      (e) => this.fail('read bookings', e),
    );
    onValue(
      ref(db, PATHS.schedule),
      (snap) => {
        scheduleExists = snap.exists();
        this.data.update((d) => ({ ...d, schedule: decodeSchedule(snap.val()) ?? structuredClone(DEFAULT_SCHEDULE) }));
        markLoaded('schedule');
      },
      (e) => this.fail('read schedule', e),
    );
  }

  /**
   * Runs once after the first load. On an empty database, uploads the data this browser kept
   * before Firebase was set up; otherwise just makes sure settings/schedule exists.
   */
  private async firstSync(scheduleExists: boolean) {
    const db = this.db!;
    const d = this.data();
    const local = localStorage.getItem(STORAGE_KEY) ? this.loadLocal() : null;
    const empty = !scheduleExists && !d.patients.length && !d.bookings.length;
    try {
      if (empty && local) {
        const writes: Record<string, object> = { [PATHS.schedule]: encodeSchedule(local.schedule) };
        for (const p of local.patients) writes[`${PATHS.patients}/${p.phone}`] = clean(p);
        for (const b of local.bookings) writes[`${PATHS.bookings}/${b.id}`] = clean(b);
        await update(ref(db), writes);
        // keep a copy, but stop treating it as unsent data
        localStorage.setItem(STORAGE_KEY + '-uploaded', localStorage.getItem(STORAGE_KEY)!);
        localStorage.removeItem(STORAGE_KEY);
        console.info(`Uploaded ${local.patients.length} patients and ${local.bookings.length} bookings to Firebase.`);
      } else if (!scheduleExists) {
        await update(ref(db), { [PATHS.schedule]: encodeSchedule(d.schedule) });
      }
    } catch (e) {
      this.fail('upload saved data', e);
    }
  }

  private fail(what: string, e: unknown) {
    const msg = `Could not ${what}: ${e instanceof Error ? e.message : String(e)}`;
    console.error(msg, e);
    this.syncError.set(msg);
  }

  /** Data saved in this browser (used when Firebase is not set up, and for the first upload). */
  private loadLocal(): ClinicData {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const d = JSON.parse(raw) as Partial<ClinicData>;
        return {
          patients: d.patients ?? [],
          bookings: (d.bookings ?? []).map(normalizeBooking),
          schedule: normalizeSchedule(d.schedule),
        };
      }
    } catch {
      /* corrupted data → start fresh */
    }
    return emptyData();
  }
}
