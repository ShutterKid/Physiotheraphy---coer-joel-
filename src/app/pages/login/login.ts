import { Component, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Auth, isDoctorPhone, isValidPhone, normalizePhone } from '../../core/auth';
import { ClinicStore } from '../../core/clinic-store';
import { Icon } from '../../shared/icon';
import { CLINIC } from '../../shared/site';

@Component({
  selector: 'app-login',
  imports: [Icon],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly auth = inject(Auth);
  private readonly store = inject(ClinicStore);
  private readonly router = inject(Router);

  protected readonly clinic = CLINIC;
  protected readonly phone = signal('');
  protected readonly name = signal('');
  protected readonly needsName = signal(false);
  protected readonly error = signal('');

  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');

  constructor() {
    // Move the cursor to the name box as soon as it appears.
    effect(() => this.nameInput()?.nativeElement.focus());
  }

  onPhone(e: Event) {
    const input = e.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').slice(0, 10);
    input.value = digits;
    this.phone.set(digits);
    this.needsName.set(false); // a different number may belong to an existing patient
    this.error.set('');
  }

  onName(e: Event) {
    this.name.set((e.target as HTMLInputElement).value);
    this.error.set('');
  }

  submit(e: Event) {
    e.preventDefault();
    const phone = normalizePhone(this.phone());
    if (!isValidPhone(phone)) {
      this.error.set('Please enter a valid 10-digit mobile number.');
      return;
    }

    if (isDoctorPhone(phone)) {
      this.finish({ phone, name: CLINIC.doctor, role: 'doctor' });
      return;
    }

    const existing = this.store.findPatient(phone);
    if (existing) {
      this.finish({ phone, name: existing.name, role: 'patient' });
      return;
    }

    // New patient: ask for their name once.
    if (!this.needsName()) {
      this.needsName.set(true);
      return;
    }
    const name = this.name().trim();
    if (name.length < 2) {
      this.error.set('Please enter your full name.');
      return;
    }
    const patient = this.store.registerPatient(phone, name);
    this.finish({ phone, name: patient.name, role: 'patient' });
  }

  private finish(session: { phone: string; name: string; role: 'patient' | 'doctor' }) {
    this.auth.login(session);
    this.router.navigateByUrl(this.auth.homeFor(session.role));
  }
}
