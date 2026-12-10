import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Auth } from '../../core/auth';
import { ClinicStore } from '../../core/clinic-store';
import { Clock } from '../../core/clock';
import { bookingStart, bookingView, formatDate, formatTime, toDateKey } from '../../core/date-utils';
import { Icon } from '../../shared/icon';
import { BookForPatient } from './book-for-patient';
import { MasterMenu } from './master-menu';
import { PatientsList } from './patients-list';
import { Requests } from './requests';
import { TodayAppointments } from './today-appointments';

type Tab = 'today' | 'requests' | 'book' | 'patients' | 'timings';

@Component({
  selector: 'app-doctor-dashboard',
  imports: [Icon, TodayAppointments, Requests, BookForPatient, PatientsList, MasterMenu],
  host: { class: 'dash' },
  template: `
    <section class="band">
      <div class="container band-inner">
        <div>
          <p class="hello">Doctor Dashboard</p>
          <h1>{{ user().name }}</h1>
          <p class="phone"><app-icon name="calendar" /> {{ todayLabel() }}</p>
        </div>
        <div class="band-side">
          @if (requestCount() && tab() !== 'requests') {
            <button type="button" class="next req-alert" (click)="tab.set('requests')">
              <app-icon name="check" />
              <div>
                <span>Waiting for your confirmation</span>
                <strong>{{ requestCount() }} request{{ requestCount() === 1 ? '' : 's' }} · Review</strong>
              </div>
            </button>
          }
          @if (nextToday(); as nb) {
            <div class="next">
              <app-icon name="clock" />
              <div>
                <span>Next appointment today</span>
                <strong>{{ fmtTime(nb.time) }} · {{ nb.name }}</strong>
              </div>
            </div>
          }
          <button type="button" class="btn btn--outline logout" (click)="logout()">Logout</button>
        </div>
      </div>
    </section>

    <div class="container body">
      <div class="tabs tabs--5" role="tablist">
        @for (t of tabs; track t.key) {
          <button type="button" role="tab" [class.on]="tab() === t.key" [attr.aria-selected]="tab() === t.key"
                  (click)="tab.set(t.key)">
            <app-icon [name]="t.icon" /> {{ t.label }}
            @if (t.key === 'today' && todayCount()) { <span class="count">{{ todayCount() }}</span> }
            @if (t.key === 'requests' && requestCount()) { <span class="count alert">{{ requestCount() }}</span> }
          </button>
        }
      </div>

      @switch (tab()) {
        @case ('today') { <app-today-appointments [(date)]="viewDate" (review)="tab.set('requests')" /> }
        @case ('requests') { <app-requests (viewDay)="openDay($event)" /> }
        @case ('book') { <app-book-for-patient (viewDay)="openDay($event)" /> }
        @case ('patients') { <app-patients-list /> }
        @case ('timings') { <app-master-menu /> }
      }
    </div>
  `,
})
export class DoctorDashboard {
  private readonly auth = inject(Auth);
  private readonly store = inject(ClinicStore);
  private readonly router = inject(Router);
  private readonly now = inject(Clock).now;

  protected readonly user = computed(() => this.auth.session()!);
  protected readonly fmtTime = formatTime;
  protected readonly tab = signal<Tab>('today');
  protected readonly viewDate = signal(toDateKey(new Date()));

  protected readonly tabs = [
    { key: 'today' as const, label: "Today's Appointments", icon: 'calendar' as const },
    { key: 'requests' as const, label: 'Requests', icon: 'user' as const },
    { key: 'book' as const, label: 'Book for Patient', icon: 'check' as const },
    { key: 'patients' as const, label: 'Patients', icon: 'phone' as const },
    { key: 'timings' as const, label: 'Master Menu', icon: 'clock' as const },
  ];

  protected readonly todayLabel = computed(() => 'Today · ' + formatDate(toDateKey(this.now())));

  private readonly todays = computed(() => this.store.bookingsOn(toDateKey(this.now())));
  protected readonly todayCount = computed(() => this.todays().length);
  protected readonly nextToday = computed(() => {
    const len = this.store.schedule().slotMinutes;
    return this.todays().find((b) => ['upcoming', 'ongoing'].includes(bookingView(b, this.now(), len)));
  });
  /** New bookings and cancel / reschedule requests still waiting for an answer. */
  protected readonly requestCount = computed(() => {
    const now = this.now();
    const waiting = (b: { date: string; time: string }) => bookingStart(b) > now;
    return this.store.pendingRequests().filter(waiting).length + this.store.pendingChanges().filter(waiting).length;
  });

  openDay(date: string) {
    this.viewDate.set(date);
    this.tab.set('today');
  }

  logout() {
    this.auth.logout();
    this.router.navigateByUrl('/');
  }
}
