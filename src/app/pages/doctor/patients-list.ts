import { Component, computed, inject, signal } from '@angular/core';
import { ClinicStore } from '../../core/clinic-store';
import { Clock } from '../../core/clock';
import { bookingStart, bookingView, formatDate, formatTime } from '../../core/date-utils';
import { Icon } from '../../shared/icon';

/** All registered patients with their booking summary. */
@Component({
  selector: 'app-patients-list',
  imports: [Icon],
  template: `
    <div class="panel">
      <div class="report-head">
        <div>
          <h2>Patients</h2>
          <span class="sub">{{ rows().length }} registered patient{{ rows().length === 1 ? '' : 's' }}</span>
        </div>
        <input class="input search" type="search" placeholder="Search by name or number"
               [value]="query()" (input)="query.set($any($event.target).value)" aria-label="Search patients" />
      </div>

      @if (!filtered().length) {
        <div class="empty-state">
          <app-icon name="phone" />
          <p>{{ rows().length ? 'No patient matches your search.' : 'No patients yet. They appear here after their first login or booking.' }}</p>
        </div>
      } @else {
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Patient</th><th>Contact</th><th>Bookings</th><th>Completed</th><th>Last Visit</th><th>Next Appointment</th></tr>
            </thead>
            <tbody>
              @for (p of filtered(); track p.phone) {
                <tr>
                  <td data-label="Patient"><strong>{{ p.name }}</strong><span class="sub">Since {{ p.since }}</span></td>
                  <td data-label="Contact"><a class="tel" [href]="'tel:+91' + p.phone">+91 {{ p.phone }}</a></td>
                  <td data-label="Bookings">{{ p.total }}</td>
                  <td data-label="Completed">{{ p.completed }}</td>
                  <td data-label="Last Visit">{{ p.last ? fmtDate(p.last.date) : '—' }}</td>
                  <td data-label="Next Appointment">
                    @if (p.next) { <span class="badge upcoming">{{ fmtDate(p.next.date) }} · {{ fmtTime(p.next.time) }}</span> } @else { — }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `,
  styles: `.search { min-width: 260px; } @media (max-width: 600px) { .search { min-width: 0; width: 100%; } }`,
})
export class PatientsList {
  private readonly store = inject(ClinicStore);
  private readonly now = inject(Clock).now;

  protected readonly fmtDate = formatDate;
  protected readonly fmtTime = formatTime;
  protected readonly query = signal('');

  protected readonly rows = computed(() => {
    const now = this.now();
    const len = this.store.schedule().slotMinutes;
    return this.store
      .patients()
      .map((p) => {
        const list = this.store
          .bookingsFor(p.phone)
          .filter((b) => b.status === 'confirmed' || b.status === 'completed')
          .map((b) => ({ ...b, view: bookingView(b, now, len) }))
          .sort((a, b) => bookingStart(a).getTime() - bookingStart(b).getTime());
        const done = list.filter((b) => b.view === 'completed');
        return {
          ...p,
          since: new Date(p.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
          total: list.length,
          completed: done.length,
          last: done.at(-1),
          next: list.find((b) => b.view !== 'completed'),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  });

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    return q ? this.rows().filter((p) => p.name.toLowerCase().includes(q) || p.phone.includes(q)) : this.rows();
  });
}
