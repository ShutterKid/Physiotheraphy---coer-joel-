import { Injectable, signal } from '@angular/core';

/** Current time as a signal, refreshed every 30 seconds, so slot and status views stay up to date. */
@Injectable({ providedIn: 'root' })
export class Clock {
  readonly now = signal(new Date());

  constructor() {
    setInterval(() => this.now.set(new Date()), 30_000);
  }
}
