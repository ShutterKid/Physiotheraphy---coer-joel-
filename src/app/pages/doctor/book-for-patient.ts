import { Component, computed, inject, output, signal } from '@angular/core';
import { isDoctorPhone, isValidPhone } from '../../core/auth';
import { ClinicStore } from '../../core/clinic-store';
import { formatDate, formatTime } from '../../core/date-utils';
import { Booking } from '../../core/models';
import { Icon } from '../../shared/icon';
import { SlotPicker } from '../../shared/slot-picker/slot-picker';

/** Doctor books an appointment on behalf of a patient (existing or new). */
@Component({
  selector: 'app-book-for-patient',
  imports: [Icon, SlotPicker],
  template: `
    @if (confirmed(); as c) {
      <div class="panel success">
        <div class="tick"><app-icon name="check" [stroke]="3" /></div>
        <h2>Appointment Booked</h2>
        <p>{{ c.name }} (+91 {{ c.phone }}) is booked for</p>
        <p class="when">{{ fmtDate(c.date) }} at {{ fmtTime(c.time) }}</p>
        <p>The patient can see this booking when they log in with their number.</p>
        <div class="actions">
          <button type="button" class="btn btn--navy" (click)="reset()">Book Another</button>
          <button type="button" class="btn btn--outline" (click)="viewDay.emit(c.date)">View That Day</button>
        </div>
      </div>
    } @else {
      <div class="panel">
        <h2 class="step"><span>1</span> Patient details</h2>
        <div class="patient-grid">
          <div class="field">
            <label for="pphone">Patient Mobile Number</label>
            <div class="phone-field">
              <span>+91</span>
              <input id="pphone" type="tel" inputmode="numeric" maxlength="10" placeholder="10-digit mobile number"
                     [value]="phone()" (input)="onPhone($event)" />
            </div>
          </div>

          @if (phoneOk()) {
            @if (existing(); as p) {
              <div class="found">
                <app-icon name="check" [stroke]="3" />
                <div>
                  <strong>{{ p.name }}</strong>
                  <span class="sub">Existing patient · {{ visits() }} booking{{ visits() === 1 ? '' : 's' }} so far</span>
                </div>
              </div>
            } @else {
              <div class="field">
                <label for="pname">New Patient — Full Name</label>
                <input id="pname" class="input" type="text" maxlength="60" placeholder="Patient's full name"
                       [value]="name()" (input)="onName($event)" />
              </div>
            }
          }
        </div>
        @if (phoneError()) { <p class="error" role="alert">{{ phoneError() }}</p> }

        <div class="picker">
          <app-slot-picker [firstStep]="2" [(date)]="date" [(time)]="time" />
        </div>

        @if (bookError()) { <p class="error" role="alert">{{ bookError() }}</p> }

        <div class="confirm">
          <div>
            <span>{{ patientLabel() || 'Enter patient details' }}</span>
            <strong>{{ time() ? fmtDate(date()!) + ' · ' + fmtTime(time()!) : 'Pick a time slot' }}</strong>
          </div>
          <button type="button" class="btn btn--navy" [disabled]="!canBook()" (click)="book()">Book Appointment</button>
        </div>
      </div>
    }
  `,
  styles: `
    .patient-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; align-items: end; max-width: 760px; }
    .found {
      display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-radius: 12px;
      background: var(--teal-50); border: 1.5px solid var(--teal);
      app-icon { font-size: 22px; color: var(--white); background: var(--teal); border-radius: 50%; padding: 4px; flex: none; }
      div { display: grid; }
      strong { color: var(--navy); }
    }
    .picker { margin-top: 34px; }
    @media (max-width: 700px) { .patient-grid { grid-template-columns: 1fr; } }
  `,
})
export class BookForPatient {
  private readonly store = inject(ClinicStore);
  readonly viewDay = output<string>();

  protected readonly fmtDate = formatDate;
  protected readonly fmtTime = formatTime;

  protected readonly phone = signal('');
  protected readonly name = signal('');
  protected readonly date = signal<string | null>(null);
  protected readonly time = signal<string | null>(null);
  protected readonly confirmed = signal<Booking | null>(null);
  protected readonly bookError = signal('');

  protected readonly phoneOk = computed(() => isValidPhone(this.phone()) && !isDoctorPhone(this.phone()));
  protected readonly phoneError = computed(() => {
    const p = this.phone();
    if (p.length < 10) return '';
    if (isDoctorPhone(p)) return "This is the doctor's login number. Please enter the patient's number.";
    return isValidPhone(p) ? '' : 'Please enter a valid 10-digit mobile number.';
  });
  protected readonly existing = computed(() => (this.phoneOk() ? this.store.findPatient(this.phone()) : undefined));
  protected readonly visits = computed(() => (this.existing() ? this.store.bookingsFor(this.phone()).length : 0));
  protected readonly patientName = computed(() => this.existing()?.name ?? this.name().trim());
  protected readonly patientLabel = computed(() =>
    this.phoneOk() && this.patientName().length >= 2 ? `${this.patientName()} · +91 ${this.phone()}` : '',
  );
  protected readonly canBook = computed(() => !!this.patientLabel() && !!this.date() && !!this.time());

  onPhone(e: Event) {
    const input = e.target as HTMLInputElement;
    input.value = input.value.replace(/\D/g, '').slice(0, 10);
    this.phone.set(input.value);
    this.bookError.set('');
  }

  onName(e: Event) {
    this.name.set((e.target as HTMLInputElement).value);
  }

  book() {
    if (!this.canBook()) return;
    const phone = this.phone();
    const patient = this.existing() ?? this.store.registerPatient(phone, this.patientName());
    const result = this.store.book({ phone, name: patient.name, date: this.date()!, time: this.time()!, bookedBy: 'doctor' });
    this.time.set(null);
    if (!result.ok) {
      this.bookError.set(result.reason);
      return;
    }
    this.bookError.set('');
    this.confirmed.set(result.booking);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  reset() {
    this.confirmed.set(null);
    this.phone.set('');
    this.name.set('');
  }
}
