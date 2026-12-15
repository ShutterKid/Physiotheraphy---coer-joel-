import { Component, input } from '@angular/core';

export type IconName =
  | 'blood-pressure' | 'heart-rate' | 'oxygen' | 'respiratory' | 'cardio' | 'bmi'
  | 'spine' | 'joint' | 'sports' | 'neuro' | 'surgery' | 'elderly'
  | 'neck' | 'shoulder' | 'knee' | 'posture' | 'arthritis' | 'mail' | 'whatsapp' | 'car' | 'lock' | 'lunch' | 'user' | 'close'
  | 'check' | 'calendar' | 'phone' | 'pin' | 'clock' | 'arrow-left' | 'arrow-right' | 'home' | 'grid';

/** Line icons drawn in the same style as the reference design. */
@Component({
  selector: 'app-icon',
  host: { 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" [attr.stroke-width]="stroke()"
         stroke-linecap="round" stroke-linejoin="round">
      @switch (name()) {
        @case ('home') {
          <path d="M7 22L24 8l17 14"/><path d="M11 19v20a2 2 0 0 0 2 2h8V30h6v11h8a2 2 0 0 0 2-2V19"/>
        }
        @case ('grid') {
          <rect x="7" y="7" width="14" height="14" rx="3"/><rect x="27" y="7" width="14" height="14" rx="3"/>
          <rect x="7" y="27" width="14" height="14" rx="3"/><rect x="27" y="27" width="14" height="14" rx="3"/>
        }
        @case ('blood-pressure') {
          <rect x="6" y="8" width="22" height="30" rx="4"/>
          <circle cx="17" cy="20" r="6"/><path d="M17 20l3-3"/>
          <path d="M11 31h12"/>
          <path d="M28 26h6a6 6 0 0 1 6 6v4"/><circle cx="40" cy="39" r="3"/>
        }
        @case ('heart-rate') {
          <path d="M24 40S7 30 7 18a8.5 8.5 0 0 1 17-2 8.5 8.5 0 0 1 17 2c0 12-17 22-17 22z"/>
          <path d="M10 24h7l3-5 4 10 3-5h11"/>
        }
        @case ('oxygen') {
          <rect x="10" y="14" width="12" height="26" rx="5"/><rect x="26" y="14" width="12" height="26" rx="5"/>
          <path d="M16 14V9h16v5"/><path d="M24 9V5"/>
          <path d="M10 22h12M26 22h12M10 32h12M26 32h12"/>
        }
        @case ('respiratory') {
          <path d="M24 6v18"/><path d="M24 18c-3 0-5 2-6 5"/><path d="M24 18c3 0 5 2 6 5"/>
          <path d="M18 14c-5 0-10 8-10 18 0 6 3 8 6 8 4 0 6-3 6-7V18"/>
          <path d="M30 14c5 0 10 8 10 18 0 6-3 8-6 8-4 0-6-3-6-7V18"/>
        }
        @case ('cardio') {
          <path d="M20 12c-6-2-13 2-13 10 0 9 8 15 15 19 3-2 7-4 10-8"/>
          <path d="M22 12c3-4 8-5 12-3 5 3 6 9 4 14"/>
          <path d="M26 6v8M31 5v7"/>
          <circle cx="34" cy="31" r="7"/><path d="M34 27v4l3 2"/>
        }
        @case ('bmi') {
          <rect x="7" y="7" width="34" height="34" rx="8"/>
          <path d="M14 20a10 10 0 0 1 20 0z"/><path d="M24 20l3-5"/>
        }
        @case ('spine') {
          <rect x="18" y="5" width="12" height="7" rx="3"/><rect x="17" y="15" width="14" height="7" rx="3"/>
          <rect x="16" y="25" width="16" height="7" rx="3"/><rect x="17" y="35" width="14" height="7" rx="3"/>
          <path d="M12 9h6M30 9h6M11 19h6M31 19h6M10 29h6M32 29h6"/>
        }
        @case ('joint') {
          <path d="M14 6c-3 0-5 3-3 6l3 3 9 9 3 3c3 2 6 0 6-3"/>
          <path d="M14 6c3 0 4 2 4 4"/>
          <path d="M34 42c3 0 5-3 3-6l-3-3-9-9-3-3c-3-2-6 0-6 3"/>
          <path d="M34 42c-3 0-4-2-4-4"/>
        }
        @case ('sports') {
          <circle cx="30" cy="8" r="4"/>
          <path d="M18 18l8-4 6 6 6 2"/><path d="M26 14l-4 12 8 6v10"/><path d="M22 26l-6 8H8"/>
        }
        @case ('neuro') {
          <path d="M24 9c-2-3-8-3-10 1-4 0-6 4-5 7-3 2-3 7 0 9-1 4 2 7 6 7 1 3 5 5 9 2"/>
          <path d="M24 9c2-3 8-3 10 1 4 0 6 4 5 7 3 2 3 7 0 9 1 4-2 7-6 7-1 3-5 5-9 2"/>
          <path d="M24 9v26"/><path d="M15 20c3 0 5 2 5 5M33 20c-3 0-5 2-5 5"/>
        }
        @case ('surgery') {
          <rect x="7" y="17" width="34" height="14" rx="7" transform="rotate(-45 24 24)"/>
          <path d="M19 24h.01M24 19h.01M24 29h.01M29 24h.01M24 24h.01"/>
        }
        @case ('elderly') {
          <circle cx="20" cy="8" r="4"/>
          <path d="M20 14l-3 12 6 6v10"/><path d="M17 26l-5 16"/><path d="M19 18l8 4"/>
          <path d="M30 22v20"/><path d="M27 22c0-2 3-3 3 0"/>
        }
        @case ('neck') {
          <circle cx="24" cy="11" r="6"/>
          <path d="M21 17v7M27 17v7"/>
          <path d="M8 40c1-9 7-14 16-14s15 5 16 14"/>
          <path d="M33 16l5-3M34 21h6M33 26l5 3"/>
        }
        @case ('shoulder') {
          <circle cx="24" cy="9" r="5"/>
          <path d="M24 14v12M14 20l10-4 10 4"/>
          <path d="M14 20l-4 10 2 10M34 20l4 10-2 10M20 42l4-16 4 16"/>
          <circle cx="13" cy="20" r="4.5" stroke-dasharray="3 2"/>
        }
        @case ('knee') {
          <path d="M18 5l5 17-6 21"/>
          <path d="M28 5l3 17-5 21"/>
          <circle cx="26" cy="22" r="5.5"/>
          <path d="M36 16l4-3M37 22h5M36 28l4 3"/>
        }
        @case ('posture') {
          <circle cx="22" cy="8" r="4"/>
          <path d="M22 12v16M14 20h16M22 28l-5 14M22 28l5 14"/>
          <path d="M36 6v36" stroke-dasharray="2 3"/>
          <path d="M32 6h8M32 42h8"/>
        }
        @case ('arthritis') {
          <path d="M14 42V26l-3-8a2.5 2.5 0 0 1 4.5-2L18 22V8a2.5 2.5 0 0 1 5 0v12V6a2.5 2.5 0 0 1 5 0v14V9a2.5 2.5 0 0 1 5 0v13V14a2.5 2.5 0 0 1 5 0v14c0 8-4 14-10 14z"/>
          <circle cx="25.5" cy="20" r="3.5"/>
        }
        @case ('whatsapp') {
          <path d="M8 40l2.5-8.5A17 17 0 1 1 17 38z"/>
          <path d="M18 16c-1 0-2 1-2 3 0 5 6 11 11 12 2 0 3-1 3-2l-.5-2-4-1.5-1.5 1.5c-2-1-4-3-5-5l1.5-1.5L19 16z"/>
        }
        @case ('car') {
          <path d="M8 30l3-10a4 4 0 0 1 4-3h18a4 4 0 0 1 4 3l3 10"/>
          <rect x="6" y="30" width="36" height="8" rx="3"/>
          <path d="M10 38v4M38 38v4"/><circle cx="14" cy="34" r="1.5"/><circle cx="34" cy="34" r="1.5"/>
        }
        @case ('lock') { <rect x="10" y="21" width="28" height="21" rx="4"/><path d="M16 21v-6a8 8 0 0 1 16 0v6"/><path d="M24 29v6"/> }
        @case ('lunch') {
          <path d="M8 20h26v6a12 12 0 0 1-12 12h-2A12 12 0 0 1 8 26z"/><path d="M34 23h3a5 5 0 0 1 0 10h-4"/>
          <path d="M15 6c-2 3 2 5 0 8M21 6c-2 3 2 5 0 8M27 6c-2 3 2 5 0 8"/><path d="M6 43h30"/>
        }
        @case ('user') { <circle cx="24" cy="16" r="8"/><path d="M8 42c1-9 8-14 16-14s15 5 16 14"/> }
        @case ('close') { <path d="M14 14l20 20M34 14L14 34"/> }
        @case ('mail') { <rect x="6" y="11" width="36" height="26" rx="4"/><path d="M7 13l17 13 17-13"/> }
        @case ('check') { <path d="M10 25l9 9 19-20"/> }
        @case ('calendar') {
          <rect x="7" y="10" width="34" height="31" rx="5"/><path d="M7 19h34M16 6v8M32 6v8"/>
          <path d="M15 27h4M22 27h4M29 27h4M15 34h4M22 34h4"/>
        }
        @case ('phone') {
          <path d="M14 6h6l3 9-4 3a24 24 0 0 0 11 11l3-4 9 3v6a4 4 0 0 1-4 4C21 38 10 27 10 10a4 4 0 0 1 4-4z"/>
        }
        @case ('pin') { <path d="M24 43s14-12 14-24a14 14 0 0 0-28 0c0 12 14 24 14 24z"/><circle cx="24" cy="19" r="5"/> }
        @case ('clock') { <circle cx="24" cy="24" r="17"/><path d="M24 14v10l7 5"/> }
        @case ('arrow-left') { <path d="M28 14L18 24l10 10"/> }
        @case ('arrow-right') { <path d="M20 14l10 10-10 10"/> }
      }
    </svg>
  `,
  styles: `:host { display: inline-flex; width: 1em; height: 1em; } svg { width: 100%; height: 100%; }`,
})
export class Icon {
  readonly name = input.required<IconName>();
  readonly stroke = input(2);
}
