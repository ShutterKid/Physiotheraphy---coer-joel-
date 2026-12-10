import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../shared/icon';
import { CLINIC, NAV_LINKS } from '../../shared/site';

@Component({
  selector: 'app-footer',
  imports: [RouterLink, Icon],
  host: { id: 'contact' },
  template: `
    <div class="container grid">
      <div>
        <div class="brand">
          <img src="images/logo-mark.svg" alt="" width="42" height="42" />
          <span>{{ clinic.brand }}</span>
        </div>
        <p>{{ clinic.doctor }}<br />{{ clinic.role }}</p>
        <a class="btn btn--teal" routerLink="/book-appointment">Make an Appointment</a>
      </div>

      <div>
        <h4>Contact</h4>
        <ul class="info">
          <li>
            <app-icon name="pin" />
            <div>
              <address>{{ clinic.address }}</address>
              <a class="link" [href]="clinic.directions" target="_blank" rel="noopener">Get Directions →</a>
            </div>
          </li>
          <li><app-icon name="phone" /><a [href]="clinic.phoneLink">{{ clinic.phoneDisplay }}</a></li>
          <li>
            <app-icon name="whatsapp" />
            <a [href]="clinic.whatsappLink" target="_blank" rel="noopener">Chat on WhatsApp</a>
          </li>
        </ul>
      </div>

      <div>
        <h4>Clinic Hours</h4>
        <ul class="info">
          @for (h of clinic.hours; track h.days) {
            <li><app-icon name="clock" /><div><strong>{{ h.days }}</strong><span>{{ h.time }}</span></div></li>
          }
          <li><app-icon name="car" /><span>{{ clinic.parking }}</span></li>
        </ul>
      </div>

      <div>
        <h4>Quick Links</h4>
        <ul class="links">
          @for (link of links; track link.fragment) {
            <li><a routerLink="/" [fragment]="link.fragment">{{ link.label }}</a></li>
          }
          <li><a routerLink="/book-appointment">Book Appointment</a></li>
        </ul>
      </div>
    </div>
    <div class="container bottom">© {{ year }} {{ clinic.name }}. All rights reserved.</div>
  `,
  styles: `
    :host { display: block; background: var(--navy); color: #c9cde0; padding-top: 64px; scroll-margin-top: 70px; }
    .grid { display: grid; grid-template-columns: 1fr 1.4fr 1.1fr .7fr; gap: 40px; padding-bottom: 44px; }
    .brand { display: flex; align-items: center; gap: 10px; font-family: var(--font-head); font-weight: 700; font-size: 1.4rem; color: #fff; margin-bottom: 14px; }
    p { margin-bottom: 22px; }
    h4 { color: #fff; font-size: 1.05rem; margin-bottom: 18px; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 14px; }
    .info li { display: flex; gap: 12px; align-items: flex-start; }
    .info app-icon { font-size: 20px; color: var(--teal); flex: none; margin-top: 3px; }
    .info div { display: grid; gap: 2px; }
    strong { color: #fff; font-weight: 500; }
    address { font-style: normal; }
    .link { color: var(--teal); font-weight: 600; }
    a:not(.btn):hover { color: var(--teal); text-decoration: underline; }
    .links { gap: 10px; }
    .bottom { border-top: 1px solid rgba(255,255,255,.1); padding: 22px 0; font-size: .9rem; text-align: center; }
    @media (max-width: 1000px) { .grid { grid-template-columns: 1fr 1fr; } }
    @media (max-width: 600px) { .grid { grid-template-columns: 1fr; } }
  `,
})
export class Footer {
  protected readonly clinic = CLINIC;
  protected readonly links = NAV_LINKS;
  protected readonly year = new Date().getFullYear();
}
