import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { ClinicStore, DAY_NAMES, DEFAULT_LUNCH, DEFAULT_SCHEDULE, SLOT_LENGTHS, validateSchedule } from '../../core/clinic-store';
import { toMinutes } from '../../core/date-utils';
import { DaySchedule, Schedule } from '../../core/models';
import { Icon } from '../../shared/icon';

/** Weekly opening hours, default lunch break and slot length (shown under the schedule board). */
@Component({
  selector: 'app-weekly-hours',
  imports: [Icon],
  template: `
    <div>
      <div class="report-head">
        <span class="sub">Opening hours and the usual lunch break for each weekday. Clients only see slots inside these timings.</span>
        <div class="field slot-len">
          <label for="slotlen">Slot length</label>
          <select id="slotlen" class="select" (change)="setSlotLength($event)">
            @for (m of slotLengths; track m) { <option [value]="m" [selected]="m === draft().slotMinutes">{{ m }} minutes</option> }
          </select>
        </div>
      </div>

      <div class="table-wrap">
        <table class="timings">
          <thead>
            <tr><th>Day</th><th>Open</th><th>Opening</th><th>Closing</th><th>Lunch Break</th><th>Lunch From</th><th>Lunch To</th><th>Slots</th></tr>
          </thead>
          <tbody>
            @for (i of order; track i) {
              @let d = draft().days[i];
              <tr [class.closed]="!d.open">
                <td data-label="Day"><strong>{{ dayNames[i] }}</strong></td>
                <td data-label="Open">
                  <label class="switch">
                    <input type="checkbox" [checked]="d.open" (change)="setOpen(i, $event)" [attr.aria-label]="dayNames[i] + ' open'" />
                    <span></span><em>{{ d.open ? 'Open' : 'Closed' }}</em>
                  </label>
                </td>
                <td data-label="Opening"><input class="input" type="time" step="900" [value]="d.start" [disabled]="!d.open" (change)="setTime(i, 'start', $event)" /></td>
                <td data-label="Closing"><input class="input" type="time" step="900" [value]="d.end" [disabled]="!d.open" (change)="setTime(i, 'end', $event)" /></td>
                <td data-label="Lunch Break">
                  <label class="switch">
                    <input type="checkbox" [checked]="!!d.lunch" [disabled]="!d.open" (change)="setLunch(i, $event)" [attr.aria-label]="dayNames[i] + ' lunch break'" />
                    <span></span><em>{{ d.lunch ? 'Yes' : 'No' }}</em>
                  </label>
                </td>
                <td data-label="Lunch From"><input class="input" type="time" step="900" [value]="d.lunch?.start ?? ''" [disabled]="!d.open || !d.lunch" (change)="setLunchTime(i, 'start', $event)" /></td>
                <td data-label="Lunch To"><input class="input" type="time" step="900" [value]="d.lunch?.end ?? ''" [disabled]="!d.open || !d.lunch" (change)="setLunchTime(i, 'end', $event)" /></td>
                <td data-label="Slots"><span class="slots-count">{{ d.open ? slotCount(d) : '—' }}</span></td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (errors().length) {
        <ul class="errors" role="alert">
          @for (e of errors(); track e) { <li>{{ e }}</li> }
        </ul>
      }
      @if (saved()) { <p class="ok-msg"><app-icon name="check" [stroke]="3" /> Timings saved. Clients now see the new available slots.</p> }

      <div class="confirm">
        <div class="tools">
          <button type="button" class="btn btn--outline small" (click)="copyMonday()">Copy Monday to All Days</button>
          <button type="button" class="btn btn--outline small" (click)="resetDefault()">Reset to Clinic Default</button>
          @if (dirty()) { <button type="button" class="link-btn" (click)="discard()">Discard changes</button> }
        </div>
        <button type="button" class="btn btn--navy" [disabled]="!dirty()" (click)="save()">Save Timings</button>
      </div>
      <p class="hint">Existing appointments are kept even if they fall outside the new timings.</p>
    </div>
  `,
  styles: `
    .slot-len { min-width: 180px; }
    table.timings td { padding: 10px 8px; }
    table.timings .input { padding: 8px 10px; width: 150px; }
    tr.closed td { background: var(--bg); }
    .switch {
      display: inline-flex; align-items: center; gap: 10px; cursor: pointer; user-select: none;
      input { position: absolute; opacity: 0; width: 0; height: 0; }
      span { width: 44px; height: 24px; border-radius: 999px; background: #cfd4de; position: relative; transition: background .2s; flex: none; }
      span::after { content: ''; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: #fff; transition: transform .2s; box-shadow: 0 1px 3px rgba(0,0,0,.2); }
      input:checked + span { background: var(--teal); }
      input:checked + span::after { transform: translateX(20px); }
      input:focus-visible + span { outline: 3px solid var(--navy); outline-offset: 2px; }
      input:disabled + span { opacity: .45; cursor: not-allowed; }
      em { font-style: normal; font-weight: 500; font-size: .9rem; color: var(--muted); min-width: 48px; }
    }
    .slots-count { font-weight: 600; color: var(--navy); }
    .errors { margin: 18px 0 0; padding: 14px 18px 14px 34px; background: #fef3f2; color: #b42318; border-radius: 12px; display: grid; gap: 4px; }
    .ok-msg { display: flex; align-items: center; gap: 8px; app-icon { font-size: 20px; } }
    .tools { display: flex !important; flex-wrap: wrap; gap: 10px; align-items: center; }
    .btn.small { padding: 9px 16px; font-size: .88rem; }
    .link-btn { border: 0; background: none; color: #b42318; font: inherit; font-weight: 600; cursor: pointer; text-decoration: underline; }
    .hint { margin-top: 14px; font-size: .85rem; color: var(--muted); }
    @media (max-width: 800px) { table.timings .input { width: 160px; } }
  `,
})
export class WeeklyHours {
  private readonly store = inject(ClinicStore);

  protected readonly dayNames = DAY_NAMES;
  protected readonly order = [1, 2, 3, 4, 5, 6, 0]; // Monday first
  protected readonly slotLengths = SLOT_LENGTHS;

  protected readonly draft = signal<Schedule>(structuredClone(this.store.schedule()));
  protected readonly saved = signal(false);
  /** True once the doctor starts editing this form (until saved or discarded). */
  private readonly touched = signal(false);
  protected readonly showErrors = signal(false);

  /** Compare only what this form edits (per-date lunch times are set on the board). */
  private readonly pick = (s: Schedule) => JSON.stringify({ slotMinutes: s.slotMinutes, days: s.days });
  protected readonly dirty = computed(() => this.pick(this.draft()) !== this.pick(this.store.schedule()));

  constructor() {
    // Follow changes made elsewhere (e.g. lunch set for every Monday on the board) while not editing.
    effect(() => {
      const s = this.store.schedule();
      if (!untracked(this.touched)) this.draft.set(structuredClone(s));
    });
  }
  protected readonly errors = computed(() => (this.showErrors() ? validateSchedule(this.draft()) : []));

  slotCount(d: DaySchedule): number {
    const len = this.draft().slotMinutes;
    if (!d.start || !d.end) return 0;
    const ls = d.lunch?.start ? toMinutes(d.lunch.start) : -1, le = d.lunch?.end ? toMinutes(d.lunch.end) : -1;
    let n = 0;
    for (let m = toMinutes(d.start); m + len <= toMinutes(d.end); m += len) if (!(m < le && m + len > ls)) n++;
    return n;
  }

  private updateDay(i: number, change: Partial<DaySchedule>) {
    this.saved.set(false);
    this.touched.set(true);
    this.draft.update((s) => ({ ...s, days: s.days.map((d, j) => (j === i ? { ...d, ...change } : d)) }));
  }

  setSlotLength(e: Event) {
    this.saved.set(false);
    this.touched.set(true);
    this.draft.update((s) => ({ ...s, slotMinutes: Number((e.target as HTMLSelectElement).value) }));
  }

  setOpen(i: number, e: Event) {
    this.updateDay(i, { open: (e.target as HTMLInputElement).checked });
  }

  setTime(i: number, key: 'start' | 'end', e: Event) {
    const v = (e.target as HTMLInputElement).value;
    if (v) this.updateDay(i, { [key]: v });
  }

  setLunch(i: number, e: Event) {
    this.updateDay(i, { lunch: (e.target as HTMLInputElement).checked ? { ...DEFAULT_LUNCH } : null });
  }

  setLunchTime(i: number, key: 'start' | 'end', e: Event) {
    const v = (e.target as HTMLInputElement).value;
    const lunch = this.draft().days[i].lunch;
    if (v && lunch) this.updateDay(i, { lunch: { ...lunch, [key]: v } });
  }

  copyMonday() {
    this.saved.set(false);
    this.touched.set(true);
    this.draft.update((s) => ({ ...s, days: s.days.map(() => structuredClone(s.days[1])) }));
  }

  resetDefault() {
    this.saved.set(false);
    this.touched.set(true);
    this.draft.set(structuredClone(DEFAULT_SCHEDULE));
  }

  discard() {
    this.showErrors.set(false);
    this.touched.set(false);
    this.draft.set(structuredClone(this.store.schedule()));
  }

  save() {
    this.showErrors.set(true);
    const errors = this.store.saveSchedule(this.draft());
    if (!errors.length) {
      this.showErrors.set(false);
      this.saved.set(true);
      this.touched.set(false);
    }
  }
}
