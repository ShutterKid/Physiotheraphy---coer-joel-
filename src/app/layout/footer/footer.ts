import { Component } from '@angular/core';
import { Icon } from '../../shared/icon';
import { CLINIC } from '../../shared/site';

@Component({
  selector: 'app-footer',
  imports: [Icon],
  host: { id: 'contact' },
  template: `
    <!-- Slide-coloured box, same look as the home slider -->
    <div class="box">
      <!-- Header row: clinic name and doctor -->
      <div class="head">
        <div class="brand">
          <img class="logo" src="images/logo-coer.png" [alt]="clinic.brand + ' – Movement Engineered'" width="563" height="434" />
        </div>
        <p class="doc"><strong>{{ clinic.doctor }}</strong><span>{{ clinic.role }}</span></p>
      </div>

      <div class="grid">
        <div>
          <h4>Contact</h4>
          <ul class="info">
            <li>
              <app-icon name="pin" />
              <div>
                <address>{{ clinic.address }}</address>
                <a class="link" [href]="clinic.directions" target="_blank" rel="noopener">Get Directions <app-icon name="arrow-right" /></a>
              </div>
            </li>
            <li><app-icon name="phone" /><a [href]="clinic.phoneLink">{{ clinic.phoneDisplay }}</a></li>
          </ul>
          <a class="wa" [href]="clinic.whatsappLink" target="_blank" rel="noopener"><app-icon name="whatsapp" />Chat on WhatsApp</a>
        </div>

        <div>
          <h4>Clinic Hours</h4>
          <ul class="info">
            @for (h of clinic.hours; track h.days) {
              <li><app-icon name="clock" /><div><strong>{{ h.days }}</strong><span>{{ h.time }}</span></div></li>
            }
            <li><app-icon name="car" /><strong>Free parking</strong></li>
          </ul>
        </div>
      </div>
      <div class="bottom">© {{ year }} {{ clinic.name }}. All rights reserved.</div>
    </div>
  `,
  styles: `
    /* The box takes the home slide colour (--nav-bg) on the light page shade (--page-bg), set by the home page.
       Other pages fall back to teal on the normal page colour. */
    :host {
      display: block; padding: 0; scroll-margin-top: 90px;
      background: var(--page-bg, var(--bg)); transition: background .9s ease;
    }
    .box {
      position: relative; isolation: isolate; overflow: hidden;
      width: 100%; margin: 0;
      padding: 26px max(24px, (100% - 1112px) / 2) 0;
      border-radius: 28px 28px 0 0;
      color: #fff; text-shadow: 0 1px 3px rgba(20, 25, 55, .25);
      background: var(--nav-bg, var(--teal)); transition: background .9s ease;
      box-shadow: 0 -12px 40px -16px rgba(20, 25, 55, .25);
    }
    .box::before { /* same soft contour lines as the slider box */
      content: ''; position: absolute; inset: 0; z-index: -1; pointer-events: none;
      background: url('/images/contours.svg') center / cover no-repeat; opacity: .5;
    }
    .head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 14px 30px; padding-bottom: 16px; margin-bottom: 20px; border-bottom: 1px solid rgba(255, 255, 255, .3); }
    .doc { margin: 0; display: grid; gap: 0; text-align: right; font-size: .95rem; line-height: 1.4; }
    .doc strong { font-size: 1.05rem; }
    .grid { display: grid; grid-template-columns: 1.4fr 1fr; gap: 20px 40px; font-size: .95rem; }
    .brand { display: flex; align-items: center; gap: 10px; font-family: var(--font-head); font-weight: 700; font-size: clamp(1.3rem, 2.4vw, 1.6rem); letter-spacing: .02em; }
    .brand .logo { height: 64px; width: auto; filter: drop-shadow(0 1px 3px rgba(20, 25, 55, .25)); }
    h4 { color: #fff; font-size: 1rem; text-transform: uppercase; letter-spacing: .14em; margin-bottom: 10px; font-size: .9rem; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
    .info li { display: flex; gap: 12px; align-items: flex-start; }
    .info app-icon { font-size: 18px; flex: none; margin-top: 2px; }
    .info div { display: grid; gap: 0; }
    strong { font-weight: 600; }
    address { font-style: normal; }
    a { color: inherit; }
    .link { display: inline-flex; align-items: center; gap: 6px; width: fit-content; margin-top: 2px; text-decoration: underline; text-underline-offset: 4px; }
    .link app-icon { font-size: 16px; margin: 0; }
    .info a:hover { opacity: .85; }

    /* buttons */
    .wa {
      display: inline-flex; align-items: center; gap: 10px; border-radius: 999px;
      padding: 8px 18px; font-weight: 600; text-shadow: none;
      box-shadow: 0 6px 16px rgba(20, 25, 55, .18); transition: transform .2s, background .2s, color .2s;
    }
    .wa app-icon { font-size: 20px; }
    .wa { margin: 12px 0 0 30px; background: #25d366; color: #fff; font-size: .95rem; }
    .wa:hover { background: #1ebe5a; transform: translateY(-2px); }

    .bottom { margin-top: 20px; padding: 10px 0 12px; border-top: 1px solid rgba(255, 255, 255, .3); text-align: center; font-size: .85rem; }

    @media (max-width: 600px) {
      .box { padding: 22px 20px 0; border-radius: 24px 24px 0 0; }
      .doc { text-align: left; }
      .grid { grid-template-columns: 1fr; gap: 18px; }
      .wa { margin-left: 0; }
      .bottom { font-size: .8rem; margin-top: 18px; }
    }
  `,
})
export class Footer {
  protected readonly clinic = CLINIC;
  protected readonly year = new Date().getFullYear();
}
