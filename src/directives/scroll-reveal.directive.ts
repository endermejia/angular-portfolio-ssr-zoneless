import {
  Directive,
  ElementRef,
  inject,
  input,
  PLATFORM_ID,
  afterNextRender,
  OnDestroy,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

@Directive({
  selector: '[appReveal]',
})
export class ScrollRevealDirective implements OnDestroy {
  private readonly el = inject(ElementRef<HTMLElement>);
  private readonly platformId = inject(PLATFORM_ID);
  private observer: IntersectionObserver | null = null;
  private cleanupTimer: number | null = null;

  readonly appReveal = input<'reveal' | 'rule' | 'tick' | ''>('reveal');
  readonly revealDelay = input<number>(0);

  constructor() {
    afterNextRender(() => {
      if (!isPlatformBrowser(this.platformId)) return;

      const host = this.el.nativeElement;
      const mode = this.appReveal() || 'reveal';
      const pendingClass =
        mode === 'reveal' ? 'reveal-pending' : 'draw-pending';
      const visibleClass =
        mode === 'reveal' ? 'reveal-visible' : 'draw-visible';

      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        host.classList.add(visibleClass);
        return;
      }

      const delay = this.revealDelay();

      // Read layout before writing styles: setting --reveal-delay here used
      // to invalidate style/layout right before getBoundingClientRect().
      const rect = host.getBoundingClientRect();

      if (delay > 0) {
        host.style.setProperty('--reveal-delay', `${delay}ms`);
      }

      if (rect.top < window.innerHeight * 0.96) {
        if (mode !== 'reveal') {
          host.classList.add(visibleClass);
        }
        return;
      }

      host.classList.add(pendingClass);

      this.observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              host.classList.remove(pendingClass);
              host.classList.add(visibleClass);
              this.observer?.unobserve(host);

              // Clear reveal transform/filter stacking context once settled
              if (mode === 'reveal') {
                this.cleanupTimer = window.setTimeout(() => {
                  host.classList.remove(visibleClass);
                  host.style.removeProperty('--reveal-delay');
                }, 620 + delay);
              }
            }
          }
        },
        {
          threshold: 0.01,
          rootMargin: '80px 0px 40px 0px',
        },
      );

      this.observer.observe(host);
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    if (this.cleanupTimer !== null) {
      window.clearTimeout(this.cleanupTimer);
    }
  }
}
