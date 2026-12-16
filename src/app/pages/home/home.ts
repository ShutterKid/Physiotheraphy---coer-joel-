import { afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../shared/icon';
import { CLINIC } from '../../shared/site';


/**
 * One hero slide. `color` = the box (and navbar), `bg` = page background gradient [top, bottom]
 * (a light shade of the box colour, so the figure pops out), `wordColor` = the giant word.
 * `image` is a background-free cut-out in public/images/; `wide` for landscape pictures.
 * `ratio` = the picture's width ÷ height, so the giant word can start right beside the figure however wide it is.
 * `crop` (phones only) = how much of the picture's height to show, from the top: 0.5 shows the upper half of
 * the body, which keeps the box short. Leave it out to show the whole figure (the knee needs the legs).
 */
interface Slide {
  word: string; color: string; bg: [string, string]; wordColor: string;
  title: string; text: string; image: string; alt: string; ratio: number; crop?: number; wide?: boolean;
}

const SLIDE_MS = 5000; // auto-play: next slide every 5 seconds

@Component({
  selector: 'app-home',
  imports: [RouterLink, Icon],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  protected readonly clinic = CLINIC;

  protected readonly slides: Slide[] = [
    // Mint / Teal
    { word: 'KNEE', color: '#2ab7a5', bg: ['#a7e8d9', '#7ed3c0'], wordColor: '#cff5ee', title: 'Knee & Joint Care',
      text: 'Rebuild strength and smooth movement in painful knees and joints, step by step.',
      image: 'images/hero-knee.webp', alt: 'Illustration of a man holding his painful knee', ratio: 0.436 },
    // Olive / Sage green
    { word: 'SPINE', color: '#a9ad73', bg: ['#d3d5a8', '#b8bc8a'], wordColor: '#e9ead3', title: 'Back Pain Relief',
      text: 'Ease back pain and stiffness with guided spine therapy and posture care.',
      image: 'images/hero-spine.webp', alt: 'Illustration of a man bending forward with lower back pain', ratio: 0.546, crop: 0.6 },
    // Peach / Orange
    { word: 'SHOULDER', color: '#f39a3c', bg: ['#fbd3a0', '#f0b978'], wordColor: '#fbd9a8', title: 'Shoulder Pain Relief',
      text: 'Free up stiff, painful shoulders and frozen shoulder with guided mobility exercises.',
      image: 'images/hero-shoulder.webp', alt: 'Illustration of a man holding his painful shoulder', ratio: 0.311, crop: 0.5 },
    // Lavender / Purple
    { word: 'NECK', color: '#8e7cc3', bg: ['#ddd5f3', '#c3b6e8'], wordColor: '#efeafb', title: 'Neck Pain Relief',
      text: 'Relieve neck pain and stiffness from long hours at desks, phones and driving.',
      image: 'images/hero-neck.webp', alt: 'Illustration of a man holding his painful neck', ratio: 0.3, crop: 0.5 },
    // Sports: unchanged (warm orange box, pale background, white word)
    { word: 'SPORTS', color: '#f6b27a', bg: ['#f0dfd2', '#f0dfd2'], wordColor: '#ffffff', title: 'Sports Injury Rehab',
      text: 'Recover from sprains, strains and tears, and get back to your game safely.',
      image: 'images/hero-sports.webp', alt: 'Illustration of athletes playing football, basketball, baseball, tennis and cycling', ratio: 1.786, wide: true },
  ];

  protected readonly index = signal(0);
  protected readonly slide = computed(() => this.slides[this.index()]);
  protected readonly pad = (n: number) => String(n).padStart(2, '0');

  private paused = false;
  private timer?: ReturnType<typeof setInterval>;
  private readonly destroyRef = inject(DestroyRef);
  private readonly aboutPhoto = viewChild<ElementRef<HTMLElement>>('aboutPhoto');
  private touchX = 0;

  constructor() {
    // About photo: drops in from above the first time the section scrolls into view.
    // This runs again whenever the photo element is replaced (for example a live template update while
    // developing), so the photo can never stay hidden because the watcher is looking at an element that is gone.
    effect((onCleanup) => {
      const photo = this.aboutPhoto()?.nativeElement;
      if (!photo) return;
      photo.classList.add('armed'); // the CSS only hides the photo once it is armed, so by default it just shows
      const seen = new IntersectionObserver(([e]) => {
        if (e.isIntersecting) { photo.classList.add('in'); seen.disconnect(); }
      }, { threshold: 0.35 });
      seen.observe(photo);
      onCleanup(() => seen.disconnect());
    });
    afterNextRender(() => {
      // Auto-play, unless the visitor asked their device for less motion.
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) this.restart();
    });
    // The navbar (header component) takes the current slide's LIGHT shade while the home page is open:
    // the same colour as the top of the page band, so the bar blends into the page. The logo turns navy
    // there (--logo-color), because the white logo would not show on a light bar.
    const root = document.documentElement.style;
    // The footer box takes the slide's main colour (--nav-bg), sitting on the light page shade (--page-bg).
    effect(() => {
      root.setProperty('--header-bg', this.slide().bg[0]);
      root.setProperty('--logo-color', '#141937');
      root.setProperty('--nav-bg', this.slide().color);
      root.setProperty('--page-bg', this.slide().bg[1]);
    });
    this.destroyRef.onDestroy(() => {
      clearInterval(this.timer);
      root.removeProperty('--header-bg'); // other pages keep the normal teal navbar, white logo and footer
      root.removeProperty('--logo-color');
      root.removeProperty('--nav-bg');
      root.removeProperty('--page-bg');
    });
  }

  show(i: number) {
    const n = this.slides.length;
    this.index.set(((i % n) + n) % n);
    this.restart(); // a manual change gives the new slide its full time
  }

  go(dir: 1 | -1) { this.show(this.index() + dir); }

  pause(on: boolean) { this.paused = on; }

  touchStart(e: TouchEvent) { this.touchX = e.changedTouches[0].clientX; }

  touchEnd(e: TouchEvent) {
    const dx = e.changedTouches[0].clientX - this.touchX;
    if (Math.abs(dx) > 50) this.go(dx < 0 ? 1 : -1);
  }

  private restart() {
    if (!this.timer && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    clearInterval(this.timer);
    this.timer = setInterval(() => { if (!this.paused) this.index.update((i) => (i + 1) % this.slides.length); }, SLIDE_MS);
  }

}
