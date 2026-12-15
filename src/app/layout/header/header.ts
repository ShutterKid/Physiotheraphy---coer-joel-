import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { Auth } from '../../core/auth';
import { Icon } from '../../shared/icon';
import { CLINIC, NAV_LINKS } from '../../shared/site';

@Component({
  selector: 'app-header',
  imports: [RouterLink, Icon],
  templateUrl: './header.html',
  styleUrl: './header.scss',
  host: {
    '[class.scrolled]': 'scrolled()',
    '[class.open]': 'menuOpen()',
    '(window:scroll)': 'onScroll()',
  },
})
export class Header {
  private readonly router = inject(Router);
  private readonly auth = inject(Auth);

  protected readonly clinic = CLINIC;
  protected readonly links = NAV_LINKS;
  protected readonly scrolled = signal(false);
  protected readonly menuOpen = signal(false);

  private readonly path = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => (e as NavigationEnd).urlAfterRedirects.split(/[?#]/)[0]),
    ),
    { initialValue: '/' },
  );
  protected readonly onHome = computed(() => this.path() === '/');

  /** Shown only when someone is logged in, so they can get back to their dashboard. */
  protected readonly dashboardLink = computed(() => {
    const s = this.auth.session();
    return s ? this.auth.homeFor(s.role) : null;
  });

  onScroll() {
    this.scrolled.set(window.scrollY > 24);
  }

  toggleMenu() {
    this.menuOpen.update((v) => !v);
  }

  closeMenu() {
    this.menuOpen.set(false);
  }
}
