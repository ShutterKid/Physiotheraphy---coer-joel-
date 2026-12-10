import { afterNextRender, Component, ElementRef, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon, IconName } from '../../shared/icon';
import { CLINIC } from '../../shared/site';

interface Item { icon: IconName; title: string }

@Component({
  selector: 'app-home',
  imports: [RouterLink, Icon],
  templateUrl: './home.html',
  styleUrl: './home.scss',
  host: { '(window:resize)': 'updateArrows()' },
})
export class Home {
  protected readonly clinic = CLINIC;

  // Numbers taken from the reference design — please confirm with the clinic.
  protected readonly stats = [
    { value: '30', label: 'Years of Experience' },
    { value: '20K+', label: 'Happy Patients' },
    { value: '12', label: 'Specialised Therapies' },
  ];

  protected readonly treatments: Item[] = [
    { icon: 'sports', title: 'Sports Rehab' },
    { icon: 'neck', title: 'Neck Pain' },
    { icon: 'spine', title: 'Back Pain' },
    { icon: 'shoulder', title: 'Shoulder Pain' },
    { icon: 'knee', title: 'Knee Pain' },
    { icon: 'arthritis', title: 'Arthritis & Joint Pain' },
    { icon: 'neuro', title: 'Stroke & Neuro Rehab' },
    { icon: 'surgery', title: 'Post-Surgery Rehab' },
    { icon: 'posture', title: 'Posture Correction' },
    { icon: 'elderly', title: 'Elderly Care' },
  ];


  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');
  protected readonly canPrev = signal(false);
  protected readonly canNext = signal(false);

  constructor() {
    afterNextRender(() => this.updateArrows());
  }

  scrollTreatments(dir: 1 | -1) {
    const el = this.track().nativeElement;
    el.scrollBy({ left: dir * el.clientWidth * 0.6, behavior: 'smooth' });
  }

  updateArrows() {
    const el = this.track().nativeElement;
    this.canPrev.set(el.scrollLeft > 4);
    this.canNext.set(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }
}
