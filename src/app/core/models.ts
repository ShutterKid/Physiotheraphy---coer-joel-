export type Role = 'patient' | 'doctor';

export interface Patient {
  phone: string; // 10-digit Indian mobile number, digits only
  name: string;
  createdAt: string; // ISO timestamp
}

/**
 * pending   – the patient asked for this time; the doctor has not answered yet (the slot is held).
 * confirmed – the doctor accepted it (or booked it for the patient).
 * declined  – the doctor said no; the slot is free again.
 * cancelled – cancelled by the doctor, or at the patient's request once the doctor approved it; the slot is free again.
 * expired   – the time came before the doctor answered.
 * completed – the session is over.
 * Older saved data used 'booked'; it is read as 'confirmed'.
 */
export type BookingStatus = 'pending' | 'confirmed' | 'declined' | 'cancelled' | 'expired' | 'completed';

export interface Booking {
  id: string;
  phone: string;
  name: string;
  date: string; // YYYY-MM-DD (local date)
  time: string; // HH:mm (24h, local time)
  /** Length of the session in minutes (slot length when it was booked). */
  minutes?: number;
  status: BookingStatus;
  bookedBy: Role;
  createdAt: string; // ISO timestamp
  /** Set when completed: 'auto' = slot time ended, 'doctor' = marked by the doctor. */
  completedBy?: 'auto' | 'doctor';
  /** Problem area the patient picked while booking, e.g. "Knee pain". */
  reason?: string;
  /** Short note from the patient for the doctor. */
  note?: string;
  /** When the doctor confirmed or declined the request (ISO timestamp). */
  decidedAt?: string;
  /** Optional message from the doctor when declining. */
  doctorNote?: string;
  /** false = the doctor's answer (or an expiry) has not been seen by the patient yet. */
  patientSeen?: boolean;
  /** The patient's request to cancel or move this confirmed appointment, waiting for the doctor. */
  change?: ChangeRequest;
  /** The latest change to this appointment, shown once to the patient. */
  changeResult?: ChangeResult;
  /** Who cancelled it (the patient's cancellations only happen once the doctor approves them). */
  cancelledBy?: Role;
}

/** A patient asks to cancel or move a confirmed appointment. Nothing changes until the doctor approves. */
export interface ChangeRequest {
  type: 'cancel' | 'reschedule';
  /** The new date and time asked for (reschedule only). This time is held while the doctor decides. */
  date?: string;
  time?: string;
  /** Short reason from the patient. */
  note?: string;
  requestedAt: string; // ISO timestamp
}

/** What happened to an appointment's latest change. */
export interface ChangeResult {
  type: 'cancel' | 'reschedule';
  /**
   * approved / declined – the doctor's answer to the patient's request.
   * expired – the new time passed before the doctor answered.
   * doctor – the doctor changed the appointment directly.
   */
  outcome: 'approved' | 'declined' | 'expired' | 'doctor';
  /** Date and time before a reschedule. */
  fromDate?: string;
  fromTime?: string;
  /** Optional message from the doctor. */
  doctorNote?: string;
  at: string; // ISO timestamp
}

export interface TimeRange {
  start: string; // HH:mm
  end: string; // HH:mm
}

export interface DaySchedule {
  open: boolean;
  start: string; // HH:mm
  end: string; // HH:mm
  /** Lunch break — no slots are offered in this time. null = no lunch break that day. */
  lunch: TimeRange | null;
}

export interface Schedule {
  slotMinutes: number;
  /** Index 0 = Sunday … 6 = Saturday (same as Date.getDay()). */
  days: DaySchedule[];
  /** Lunch break for one specific date (YYYY-MM-DD), overriding that weekday's lunch. null = no lunch that date. */
  lunchOverrides?: Record<string, TimeRange | null>;
}

export type SlotState = 'free' | 'booked' | 'past';

export interface Slot {
  time: string; // HH:mm
  state: SlotState;
}

/** One box on the doctor's schedule board. */
export interface BoardSlot {
  time: string; // HH:mm
  state: 'free' | 'past' | 'booked' | 'lunch';
  booking?: Booking;
}

/** How a booking is shown right now (status + clock). 'upcoming' = confirmed and not started yet. */
export type BookingView = 'pending' | 'upcoming' | 'ongoing' | 'completed' | 'declined' | 'cancelled' | 'expired';

export interface Session {
  phone: string;
  name: string;
  role: Role;
}
