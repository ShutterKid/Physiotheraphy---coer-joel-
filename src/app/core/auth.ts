import { inject, Injectable, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { DOCTOR_PHONES } from '../shared/site';
import { Role, Session } from './models';

const SESSION_KEY = 'coer-joel-session';

/** Turns "+91 98765-43210", "098765 43210" etc. into "9876543210". */
export function normalizePhone(input: string): string {
  let digits = input.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

export const isValidPhone = (phone: string) => /^[6-9]\d{9}$/.test(phone);
export const isDoctorPhone = (phone: string) => DOCTOR_PHONES.includes(phone);

/** Phone-number login without OTP, as requested by the clinic. */
@Injectable({ providedIn: 'root' })
export class Auth {
  readonly session = signal<Session | null>(this.load());

  login(session: Session) {
    this.session.set(session);
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }

  logout() {
    this.session.set(null);
    localStorage.removeItem(SESSION_KEY);
  }

  homeFor(role: Role) {
    return role === 'doctor' ? '/doctor' : '/patient';
  }

  private load(): Session | null {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      const s = raw ? (JSON.parse(raw) as Session) : null;
      // A number removed from doctor-numbers.txt loses the doctor dashboard on its next visit.
      if (s?.role === 'doctor' && !isDoctorPhone(s.phone)) {
        localStorage.removeItem(SESSION_KEY);
        return null;
      }
      return s;
    } catch {
      return null;
    }
  }
}

/** Only lets in a logged-in user with the given role; others go to the login page. */
export const roleGuard =
  (role: Role): CanActivateFn =>
  () => {
    const s = inject(Auth).session();
    return s?.role === role || inject(Router).createUrlTree(['/login']);
  };

/** Logged-in users skip the login page and go straight to their dashboard. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  const s = auth.session();
  return !s || inject(Router).createUrlTree([auth.homeFor(s.role)]);
};
