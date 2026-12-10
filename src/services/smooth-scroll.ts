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
  private lenisLoading = false;
  private nativeScrollHandler: (() => void) | null = null;
  private nativeResizeHandler: (() => void) | null = null;
  private wheelTriggerHandler: (() => void) | null = null;
  private layoutObserver: ResizeObserver | null = null;

  // Cached layout values: reading scrollHeight/innerHeight on every animation
  // frame forces synchronous layout and was showing up as forced reflow.
  private viewportHeight = 0;
  private viewportWidth = 0;
  private docLimit = 1;
  private lastState: ScrollFrameState | null = null;

  readonly activeSectionId = signal<string>('profile');

  init(): void {
    if (!isPlatformBrowser(this.platformId) || this.initialized) return;
    this.initialized = true;

    this.reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    this.measureLayout();
    this.observeLayout();

    // Start with lightweight native passive scroll tracking so initial load
    // has no extra chunk on the critical path and no idle rAF loop.
    const handleScroll = (): void => {
      this.emitFrame();
    };
    this.nativeScrollHandler = handleScroll;
    window.addEventListener('scroll', handleScroll, { passive: true });

    // Defer Lenis until the first wheel gesture on fine-pointer (desktop)
    // devices; touch devices use native scrolling.
    const isFinePointer = window.matchMedia('(pointer: fine)').matches;
    if (!this.reducedMotion && isFinePointer) {
      const onFirstWheel = (): void => {
        this.wheelTriggerHandler = null;
        void this.enableLenis();
      };
      this.wheelTriggerHandler = onFirstWheel;
      window.addEventListener('wheel', onFirstWheel, {
        passive: true,
        once: true,
      });
    }

    const handleViewport = (): void => {
      this.measureLayout();
      this.emitFrame(true);
    };
    this.nativeResizeHandler = handleViewport;
    window.addEventListener('resize', handleViewport, { passive: true });

    this.emitFrame(true);
  }

  private async enableLenis(): Promise<void> {
    if (this.lenis || this.lenisLoading || !this.initialized) return;
    this.lenisLoading = true;
    try {
      const { default: LenisCtor } = await import('lenis');
      if (!this.initialized) return;
      this.lenis = new LenisCtor({
        duration: 1.12,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        orientation: 'vertical',
        gestureOrientation: 'vertical',
        smoothWheel: true,
        wheelMultiplier: 0.95,
        touchMultiplier: 1.5,
      });
      if (this.nativeScrollHandler) {
        window.removeEventListener('scroll', this.nativeScrollHandler);
        this.nativeScrollHandler = null;
      }
      this.lenis.on('scroll', () => this.emitFrame());
      const tick = (time: number): void => {
        this.lenis?.raf(time);
        this.rafId = window.requestAnimationFrame(tick);
      };
      this.rafId = window.requestAnimationFrame(tick);
    } catch {
      this.lenis = null;
    } finally {
      this.lenisLoading = false;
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

    const viewportHeight = this.viewportHeight || window.innerHeight;
    const viewportWidth = this.viewportWidth || window.innerWidth;
    const limit =
      this.lenis && this.lenis.limit > 0 ? this.lenis.limit : this.docLimit;
    const scrollY = this.lenis ? this.lenis.scroll : window.scrollY;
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
      const top = element.getBoundingClientRect().top + window.scrollY + offset;
      window.scrollTo({
        top: Math.max(0, top),
        behavior: immediate ? 'auto' : 'smooth',
      });
    }
  }

  resize(): void {
    this.measureLayout();
    this.lenis?.resize();
    this.emitFrame(true);
  }

  destroy(): void {
    if (this.rafId !== null && isPlatformBrowser(this.platformId)) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.nativeScrollHandler && isPlatformBrowser(this.platformId)) {
      window.removeEventListener('scroll', this.nativeScrollHandler);
      this.nativeScrollHandler = null;
    }
    if (this.nativeResizeHandler && isPlatformBrowser(this.platformId)) {
      window.removeEventListener('resize', this.nativeResizeHandler);
      this.nativeResizeHandler = null;
    }
    if (this.wheelTriggerHandler && isPlatformBrowser(this.platformId)) {
      window.removeEventListener('wheel', this.wheelTriggerHandler);
      this.wheelTriggerHandler = null;
    }
    this.layoutObserver?.disconnect();
    this.layoutObserver = null;
    this.lenis?.destroy();
    this.lenis = null;
    this.lastState = null;
    this.initialized = false;
  }

  private measureLayout(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.viewportHeight = window.innerHeight;
    this.viewportWidth = window.innerWidth;
    this.docLimit = Math.max(
      1,
      document.documentElement.scrollHeight - this.viewportHeight,
    );
  }

  private observeLayout(): void {
    if (typeof ResizeObserver === 'undefined') return;
    this.layoutObserver = new ResizeObserver(() => {
      this.measureLayout();
      this.emitFrame();
    });
    this.layoutObserver.observe(document.documentElement);
  }

  private emitFrame(force = false): void {
    if (this.listeners.size === 0) return;
    const state = this.snapshot();
    const last = this.lastState;
    if (
      !force &&
      last &&
      last.scrollY === state.scrollY &&
      last.limit === state.limit &&
      last.viewportHeight === state.viewportHeight &&
      last.viewportWidth === state.viewportWidth
    ) {
      return;
    }
    this.lastState = state;
    for (const listener of this.listeners) {
      listener(state);
    }
  }
}
