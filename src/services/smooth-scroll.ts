import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import type Lenis from 'lenis';

export interface ScrollFrameState {
  scrollY: number;
  limit: number;
  progress: number;
  viewportHeight: number;
  viewportWidth: number;
}

type FrameListener = (state: ScrollFrameState) => void;

@Injectable({
  providedIn: 'root',
})
export class SmoothScrollService {
  private readonly platformId = inject(PLATFORM_ID);
  private lenis: Lenis | null = null;
  private rafId: number | null = null;
  private readonly listeners = new Set<FrameListener>();
  private initialized = false;
  private reducedMotion = false;
  private nativeScrollHandler: (() => void) | null = null;

  readonly activeSectionId = signal<string>('profile');

  async init(): Promise<void> {
    if (!isPlatformBrowser(this.platformId) || this.initialized) return;
    this.initialized = true;

    this.reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    if (!this.reducedMotion) {
      try {
        const { default: LenisCtor } = await import('lenis');
        this.lenis = new LenisCtor({
          duration: 1.12,
          easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
          orientation: 'vertical',
          gestureOrientation: 'vertical',
          smoothWheel: true,
          wheelMultiplier: 0.95,
          touchMultiplier: 1.5,
        });
      } catch {
        this.lenis = null;
      }
    }

    if (this.lenis) {
      const tick = (time: number): void => {
        this.lenis?.raf(time);
        this.emitFrame();
        this.rafId = window.requestAnimationFrame(tick);
      };
      this.rafId = window.requestAnimationFrame(tick);
    } else {
      const handleNative = (): void => {
        this.emitFrame();
      };
      this.nativeScrollHandler = handleNative;
      window.addEventListener('scroll', handleNative, { passive: true });
      window.addEventListener('resize', handleNative, { passive: true });
      this.emitFrame();
    }
  }

  onFrame(listener: FrameListener): () => void {
    this.listeners.add(listener);
    if (isPlatformBrowser(this.platformId)) {
      listener(this.snapshot());
    }
    return () => {
      this.listeners.delete(listener);
    };
  }

  snapshot(): ScrollFrameState {
    if (!isPlatformBrowser(this.platformId)) {
      return {
        scrollY: 0,
        limit: 1,
        progress: 0,
        viewportHeight: 800,
        viewportWidth: 1280,
      };
    }
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const docLimit = Math.max(
      1,
      document.documentElement.scrollHeight - viewportHeight,
    );
    const scrollY = this.lenis ? this.lenis.scroll : window.scrollY;
    const limit = this.lenis && this.lenis.limit > 0 ? this.lenis.limit : docLimit;
    const progress = Math.min(1, Math.max(0, scrollY / Math.max(1, limit)));
    return { scrollY, limit, progress, viewportHeight, viewportWidth };
  }

  scrollToTarget(
    target: string | number | HTMLElement,
    options?: { offset?: number; immediate?: boolean; duration?: number },
  ): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const offset = options?.offset ?? 0;
    const immediate = options?.immediate ?? this.reducedMotion;

    if (this.lenis) {
      this.lenis.scrollTo(target, {
        offset,
        immediate,
        duration: immediate ? 0 : (options?.duration ?? 1.05),
      });
      return;
    }

    if (typeof target === 'number') {
      window.scrollTo({
        top: Math.max(0, target + offset),
        behavior: immediate ? 'auto' : 'smooth',
      });
      return;
    }

    const element =
      typeof target === 'string' ? document.querySelector(target) : target;
    if (element instanceof HTMLElement) {
      const top =
        element.getBoundingClientRect().top + window.scrollY + offset;
      window.scrollTo({
        top: Math.max(0, top),
        behavior: immediate ? 'auto' : 'smooth',
      });
    }
  }

  resize(): void {
    this.lenis?.resize();
    if (isPlatformBrowser(this.platformId)) {
      this.emitFrame();
    }
  }

  destroy(): void {
    if (this.rafId !== null && isPlatformBrowser(this.platformId)) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.nativeScrollHandler && isPlatformBrowser(this.platformId)) {
      window.removeEventListener('scroll', this.nativeScrollHandler);
      window.removeEventListener('resize', this.nativeScrollHandler);
      this.nativeScrollHandler = null;
    }
    this.lenis?.destroy();
    this.lenis = null;
    this.initialized = false;
  }

  private emitFrame(): void {
    if (this.listeners.size === 0) return;
    const state = this.snapshot();
    for (const listener of this.listeners) {
      listener(state);
    }
  }
}
