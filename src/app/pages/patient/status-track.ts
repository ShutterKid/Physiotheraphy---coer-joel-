import { Component, computed, input } from '@angular/core';
import { BookingView } from '../../core/models';
import { Icon } from '../../shared/icon';

/**
 * The patient's 3-step progress: Request sent → Confirmed by doctor → Visit the clinic.
 * Used on the next-visit card and on the "Request sent" screen. Add class="big" for the larger version.
 */
@Component({
  selector: 'ol[app-status-track]',
  imports: [Icon],
  template: `
    <li class="ok"><span class="dot"><app-icon name="check" [stroke]="3" /></span><span class="lbl">Request sent</span></li>
    <li [class.ok]="confirmed()" [class.now]="view() === 'pending'">
      <span class="dot">
        @if (confirmed()) { <app-icon name="check" [stroke]="3" /> }
        @else if (view() === 'pending') { <app-icon name="clock" [stroke]="2.6" /> }
      </span>
      <span class="lbl">{{ view() === 'pending' ? 'Doctor reviewing' : 'Confirmed by doctor' }}</span>
    </li>
    <li [class.now]="confirmed()">
      <span class="dot"><app-icon name="pin" [stroke]="2.6" /></span>
      <span class="lbl">{{ view() === 'ongoing' ? 'In session now' : 'Visit the clinic' }}</span>
    </li>
  `,
  styleUrl: './status-track.scss',
})
export class StatusTrack {
  readonly view = input.required<BookingView>();
  protected readonly confirmed = computed(() => this.view() === 'upcoming' || this.view() === 'ongoing');
}
