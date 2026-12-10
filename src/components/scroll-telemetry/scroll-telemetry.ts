import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import {
  ScrollFrameState,
  SmoothScrollService,
} from '../../services/smooth-scroll';

export interface TelemetrySection {
  id: string;
  number: string;
  label: string;
}

interface GlyphMeasure {
  el: HTMLElement;
  activeOffsetX: number;
  dockOffsetX: number;
  normIndex: number;
}

interface SectionMeasure {
  id: string;
  top: number;
  totalWidth: number;
  glyphs: GlyphMeasure[];
}

const ODO_STEP_PX = 12;

@Component({
  selector: 'app-scroll-telemetry',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Fixed Right-Edge Interactive Telemetry Ruler (LightCraft-inspired) -->
    <div
      #railEl
      class="telemetry-rail"
      role="scrollbar"
      tabindex="0"
      aria-controls="portfolio-main"
      aria-orientation="vertical"
      aria-valuemin="0"
      aria-valuemax="100"
      [attr.aria-valuenow]="percentInt()"
      [attr.aria-label]="ariaLabel()"
      (pointerdown)="onRailPointerDown($event)"
      (pointermove)="onRailPointerMove($event)"
      (pointerup)="onRailPointerUp($event)"
      (pointercancel)="onRailPointerUp($event)"
      (pointerenter)="onRailEnter()"
      (pointerleave)="onRailLeave()"
      (keydown)="onRailKeydown($event)"
    >
      <!-- Virtual 1:1 document tick track -->
      <div #ticksTrack class="telemetry-ticks-track" aria-hidden="true">
        @for (t of ticks; track t) {
          <div
            class="telemetry-tick"
            [class.telemetry-tick--major]="t % 5 === 0"
            [class.telemetry-tick--minor]="t % 5 !== 0"
            [style.top.%]="t"
          >
            @if (t % 5 === 0) {
              <span class="telemetry-tick-label">{{ t }}</span>
            }
          </div>
        }
      </div>

      <!-- Playhead hairline + Solar Yellow rolling 3-digit odometer -->
      <div #playheadEl class="telemetry-playhead" aria-hidden="true">
        <div class="telemetry-playhead-line"></div>
        <div class="telemetry-odometer">
          <span class="odometer-col">
            <span #digitHundreds class="odometer-strip">
              @for (d of digits; track d) {
                <span>{{ d }}</span>
              }
            </span>
          </span>
          <span class="odometer-col">
            <span #digitTens class="odometer-strip">
              @for (d of digits; track d) {
                <span>{{ d }}</span>
              }
            </span>
          </span>
          <span class="odometer-col">
            <span #digitOnes class="odometer-strip">
              @for (d of digits; track d) {
                <span>{{ d }}</span>
              }
            </span>
          </span>
          <span>%</span>
        </div>
      </div>
    </div>

    <!-- Kinetic Section-Title Dock & Curved Character Arc Overlay (Desktop) -->
    <div
      class="kinetic-dock-layer"
      [class.is-previewing]="railPreviewTransition()"
    >
      @for (sec of sectionChars(); track sec.id; let sIdx = $index) {
        <button
          #hitboxEl
          type="button"
          class="kinetic-hitbox"
          [attr.aria-label]="sec.number + ' ' + sec.label"
          (click)="jumpToSection(sec.id)"
          (pointerenter)="keepRailPreview()"
          (pointerleave)="onRailLabelLeave()"
        ></button>
        @for (ch of sec.chars; track $index; let cIdx = $index) {
          <span
            #charEl
            class="kinetic-char"
            aria-hidden="true"
            [attr.data-sec]="sIdx"
            [attr.data-char]="cIdx"
            >{{ ch }}</span
          >
        }
      }
    </div>
  `,
})
export class ScrollTelemetryComponent {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly smoothScroll = inject(SmoothScrollService);

  readonly sections = input.required<TelemetrySection[]>();
  readonly ariaLabel = input<string>(
    'Indicador interactivo de progreso de scroll',
  );

  private readonly railEl = viewChild<ElementRef<HTMLElement>>('railEl');
  private readonly ticksTrack =
    viewChild<ElementRef<HTMLElement>>('ticksTrack');
  private readonly playheadEl =
    viewChild<ElementRef<HTMLElement>>('playheadEl');
  private readonly digitHundreds =
    viewChild<ElementRef<HTMLElement>>('digitHundreds');
  private readonly digitTens = viewChild<ElementRef<HTMLElement>>('digitTens');
  private readonly digitOnes = viewChild<ElementRef<HTMLElement>>('digitOnes');
  private readonly hitboxEls =
    viewChildren<ElementRef<HTMLElement>>('hitboxEl');
  private readonly charEls = viewChildren<ElementRef<HTMLElement>>('charEl');

  protected readonly ticks = Array.from({ length: 101 }, (_, i) => i);
  protected readonly digits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  protected readonly percentInt = signal(0);

  protected readonly sectionChars = computed(() =>
    this.sections().map((s) => ({
      ...s,
      chars: Array.from(s.label.toUpperCase()),
    })),
  );

  private dragging = false;
  private activePointerId: number | null = null;
  private lastDigits: [number, number, number] = [-1, -1, -1];
  private sectionMeasures: SectionMeasure[] = [];
  private resizeObserver: ResizeObserver | null = null;
  private railObserver: ResizeObserver | null = null;
  private reducedMotion = false;
  private ready = false;

  // Cached layout metrics: reading CSS variables and client sizes inside the
  // animation frame was causing style recalculation / forced reflow.
  private headerH = 60;
  private subbarH = 0;
  private railW = 60;
  private railHeight = 0;
  private lastFrameKey = '';
  private previewCloseTimer: ReturnType<typeof setTimeout> | undefined;
  private previewTransitionTimer: ReturnType<typeof setTimeout> | undefined;

  protected readonly railPreviewTransition = signal(false);
  private readonly railPreview = signal(false);

  constructor() {
    effect(() => {
      // Re-measure character geometry whenever translated section labels change
      this.sectionChars();
      if (this.ready && isPlatformBrowser(this.platformId)) {
        window.requestAnimationFrame(() => {
          this.measureGeometry();
          this.renderFrame(this.smoothScroll.snapshot());
        });
      }
    });

    afterNextRender(() => {
      if (!isPlatformBrowser(this.platformId)) return;

      this.ready = true;
      this.reducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;

      this.measureGeometry();

      this.railHeight = this.railEl()?.nativeElement.clientHeight ?? 0;
      if (typeof ResizeObserver !== 'undefined') {
        this.railObserver = new ResizeObserver(() => {
          this.railHeight =
            this.railEl()?.nativeElement.clientHeight ?? this.railHeight;
        });
        const rail = this.railEl()?.nativeElement;
        if (rail) this.railObserver.observe(rail);
      }

      if (document.fonts?.ready) {
        void document.fonts.ready.then(() => {
          this.measureGeometry();
          this.renderFrame(this.smoothScroll.snapshot());
        });
      }

      const unsub = this.smoothScroll.onFrame((state) => {
        this.renderFrame(state);
      });

      this.resizeObserver = new ResizeObserver(() => {
        this.measureGeometry();
        this.renderFrame(this.smoothScroll.snapshot());
      });
      this.resizeObserver.observe(document.body);

      const onWindowResize = (): void => {
        this.measureGeometry();
        this.renderFrame(this.smoothScroll.snapshot());
      };
      window.addEventListener('resize', onWindowResize, { passive: true });

      this.destroyRef.onDestroy(() => {
        unsub();
        this.resizeObserver?.disconnect();
        this.railObserver?.disconnect();
        clearTimeout(this.previewCloseTimer);
        clearTimeout(this.previewTransitionTimer);
        window.removeEventListener('resize', onWindowResize);
      });
    });
  }

  protected jumpToSection(id: string): void {
    const headerH = this.getCssPx('--header-top-h', 0);
    this.smoothScroll.scrollToTarget(`#${id}`, { offset: -headerH });
  }

  protected onRailEnter(): void {
    this.cancelRailPreviewClose();
    this.railPreviewTransition.set(true);
    if (this.railPreview()) return;
    this.railPreview.set(true);
    // Let Angular paint the transition class before applying the new
    // transforms, otherwise the labels would jump instead of gliding.
    window.requestAnimationFrame(() => this.renderNow());
  }

  protected onRailLeave(): void {
    this.scheduleRailPreviewClose();
  }

  protected keepRailPreview(): void {
    this.cancelRailPreviewClose();
  }

  protected onRailLabelLeave(): void {
    this.scheduleRailPreviewClose();
  }

  private scheduleRailPreviewClose(): void {
    this.cancelRailPreviewClose();
    this.previewCloseTimer = setTimeout(() => {
      this.previewCloseTimer = undefined;
      this.railPreview.set(false);
      window.requestAnimationFrame(() => {
        this.renderNow();
        clearTimeout(this.previewTransitionTimer);
        this.previewTransitionTimer = setTimeout(() => {
          this.railPreviewTransition.set(false);
        }, 320);
      });
    }, 220);
  }

  private cancelRailPreviewClose(): void {
    clearTimeout(this.previewCloseTimer);
    this.previewCloseTimer = undefined;
  }

  private renderNow(): void {
    this.lastFrameKey = '';
    this.renderFrame(this.smoothScroll.snapshot());
  }

  protected onRailPointerDown(event: PointerEvent): void {
    const rail = this.railEl()?.nativeElement;
    if (!rail) return;
    this.dragging = true;
    this.activePointerId = event.pointerId;
    rail.setPointerCapture(event.pointerId);
    this.scrubToClientY(event.clientY, false);
  }

  protected onRailPointerMove(event: PointerEvent): void {
    if (!this.dragging) return;
    this.scrubToClientY(event.clientY, true);
  }

  protected onRailPointerUp(event: PointerEvent): void {
    if (!this.dragging) return;
    const rail = this.railEl()?.nativeElement;
    if (rail && this.activePointerId !== null) {
      try {
        rail.releasePointerCapture(event.pointerId);
      } catch {
        // Ignore if capture was already released
      }
    }
    this.dragging = false;
    this.activePointerId = null;
  }

  protected onRailKeydown(event: KeyboardEvent): void {
    const state = this.smoothScroll.snapshot();
    let nextProgress: number | null = null;
    switch (event.key) {
      case 'ArrowDown':
        nextProgress = Math.min(1, state.progress + 0.05);
        break;
      case 'ArrowUp':
        nextProgress = Math.max(0, state.progress - 0.05);
        break;
      case 'PageDown':
        nextProgress = Math.min(1, state.progress + 0.16);
        break;
      case 'PageUp':
        nextProgress = Math.max(0, state.progress - 0.16);
        break;
      case 'Home':
        nextProgress = 0;
        break;
      case 'End':
        nextProgress = 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    this.smoothScroll.scrollToTarget(nextProgress * state.limit, {
      immediate: false,
      duration: 0.55,
    });
  }

  private scrubToClientY(clientY: number, immediate: boolean): void {
    const rail = this.railEl()?.nativeElement;
    if (!rail) return;
    const rect = rail.getBoundingClientRect();
    const ratio = Math.min(
      1,
      Math.max(0, (clientY - rect.top) / Math.max(1, rect.height)),
    );
    const { limit } = this.smoothScroll.snapshot();
    this.smoothScroll.scrollToTarget(ratio * limit, {
      immediate,
      duration: 0.45,
    });
  }

  private getCssPx(varName: string, fallback: number): number {
    const raw = getComputedStyle(document.documentElement)
      .getPropertyValue(varName)
      .trim();
    const parsed = parseFloat(raw);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  private measureGeometry(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    // Read everything first, then write styles (batch) to avoid N forced
    // reflows inside the character measuring loop.
    const docHeight = document.documentElement.scrollHeight;
    const secs = this.sectionChars();
    const sectionTops = secs.map((sec) => {
      const domSection = document.getElementById(sec.id);
      return domSection
        ? domSection.getBoundingClientRect().top + window.scrollY
        : null;
    });

    const isDesktopDock = window.innerWidth >= 1120;
    const grouped = new Map<number, HTMLElement[]>();
    const widths = new Map<HTMLElement, number>();

    if (isDesktopDock) {
      const chars = this.charEls().map((r) => r.nativeElement);
      for (const el of chars) {
        const sIdx = Number(el.dataset['sec']);
        const list = grouped.get(sIdx) ?? [];
        list.push(el);
        grouped.set(sIdx, list);
      }

      const previousTransforms = chars.map((el) => el.style.transform);
      for (const el of chars) el.style.transform = 'none';
      for (const el of chars) {
        widths.set(
          el,
          el.getBoundingClientRect().width || el.offsetWidth || 10,
        );
      }
      chars.forEach((el, index) => {
        el.style.transform = previousTransforms[index];
      });
    }

    const dockScale = 0.44;
    const charSpacing = 0.8;
    const measures: SectionMeasure[] = [];

    for (let i = 0; i < secs.length; i++) {
      const sec = secs[i];
      const top = sectionTops[i] ?? i * 900;
      const els = grouped.get(i) ?? [];
      const secWidths = els.map((el) => widths.get(el) ?? 10);
      let totalWidth = 0;
      for (const w of secWidths) {
        totalWidth += w + charSpacing;
      }
      if (els.length > 0) {
        totalWidth -= charSpacing;
      }

      const glyphs: GlyphMeasure[] = [];
      let cursor = 0;
      const count = Math.max(1, els.length - 1);
      for (let c = 0; c < els.length; c++) {
        const w = secWidths[c];
        const centerFromRight = cursor + w * 0.5 - totalWidth;
        // Center-aligned offset from anchorRightX (since transform-origin is center)
        const activeOffsetX = centerFromRight - w * 0.5;
        const dockOffsetX = centerFromRight * dockScale - w * 0.5;
        glyphs.push({
          el: els[c],
          activeOffsetX,
          dockOffsetX,
          normIndex: c / count,
        });
        cursor += w + charSpacing;
      }

      measures.push({
        id: sec.id,
        top,
        totalWidth,
        glyphs,
      });
    }

    const track = this.ticksTrack()?.nativeElement;
    if (track) {
      track.style.height = `${docHeight}px`;
    }

    this.headerH = this.getCssPx('--header-top-h', 0);
    this.subbarH = this.getCssPx('--subbar-h', 0);
    this.railW = this.getCssPx('--rail-w', 60);
    this.railHeight =
      this.railEl()?.nativeElement.clientHeight ?? this.railHeight;
    this.lastFrameKey = '';
    this.sectionMeasures = measures;
  }

  private renderFrame(state: ScrollFrameState): void {
    const key = `${state.scrollY}|${state.limit}|${state.viewportHeight}|${state.viewportWidth}`;
    if (key === this.lastFrameKey) return;
    this.lastFrameKey = key;

    const track = this.ticksTrack()?.nativeElement;
    const playhead = this.playheadEl()?.nativeElement;
    const rail = this.railEl()?.nativeElement;

    if (track) {
      track.style.transform = `translate3d(0, ${-state.scrollY}px, 0)`;
    }

    if (playhead && rail) {
      const railH = this.railHeight || state.viewportHeight;
      const playheadY = 6 + state.progress * Math.max(1, railH - 36);
      playhead.style.transform = `translate3d(0, ${playheadY}px, 0)`;
    }

    // Update 3-digit rolling odometer with exact integer pixel steps
    const pct = Math.min(100, Math.max(0, Math.round(state.progress * 100)));
    if (pct !== this.percentInt()) {
      this.percentInt.set(pct);
    }

    const d0 = Math.floor(pct / 100);
    const d1 = Math.floor((pct % 100) / 10);
    const d2 = pct % 10;
    if (d0 !== this.lastDigits[0]) {
      const el = this.digitHundreds()?.nativeElement;
      if (el) el.style.transform = `translate3d(0, ${-d0 * ODO_STEP_PX}px, 0)`;
      this.lastDigits[0] = d0;
    }
    if (d1 !== this.lastDigits[1]) {
      const el = this.digitTens()?.nativeElement;
      if (el) el.style.transform = `translate3d(0, ${-d1 * ODO_STEP_PX}px, 0)`;
      this.lastDigits[1] = d1;
    }
    if (d2 !== this.lastDigits[2]) {
      const el = this.digitOnes()?.nativeElement;
      if (el) el.style.transform = `translate3d(0, ${-d2 * ODO_STEP_PX}px, 0)`;
      this.lastDigits[2] = d2;
    }

    this.updateActiveAndKineticDock(state);
  }

  private renderRailPreview(state: ScrollFrameState, activeId: string): void {
    const measures = this.sectionMeasures;
    const n = measures.length;
    if (n === 0) return;

    const headerH = this.headerH;
    const railW = this.railW;
    const railH =
      this.railHeight || Math.max(1, state.viewportHeight - headerH);
    const limit = Math.max(1, state.limit);
    const anchorRightX = state.viewportWidth - railW - 18;
    const hitboxes = this.hitboxEls();

    for (let i = 0; i < n; i++) {
      const sec = measures[i];
      const progress = Math.min(1, Math.max(0, (sec.top - headerH) / limit));
      const y = headerH + 2 + progress * Math.max(1, railH - 36);
      const isActive = sec.id === activeId;

      const hitbox = hitboxes[i]?.nativeElement;
      if (hitbox) {
        hitbox.style.top = `${(y - 1).toFixed(1)}px`;
        hitbox.style.height = '34px';
        hitbox.style.width = `${sec.totalWidth + 12}px`;
      }

      for (const g of sec.glyphs) {
        g.el.style.transform = `translate3d(${(anchorRightX + g.activeOffsetX).toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(0deg) scale(1)`;
        g.el.style.opacity = isActive ? '1' : '0.82';
      }
    }
  }

  private updateActiveAndKineticDock(state: ScrollFrameState): void {
    const measures = this.sectionMeasures;
    const n = measures.length;
    if (n === 0) return;

    const headerH = this.headerH;
    const subbarH = this.subbarH;
    const railW = this.railW;
    const vh = state.viewportHeight;
    const vw = state.viewportWidth;

    const triggerOffset = headerH + subbarH + 40;
    const transitionWindow = Math.max(260, vh * 0.56);

    const enterP: number[] = new Array<number>(n).fill(0);
    enterP[0] = 1;
    let activeIdx = 0;

    for (let i = 1; i < n; i++) {
      const targetScroll = measures[i].top - triggerOffset;
      const raw =
        (state.scrollY - (targetScroll - transitionWindow)) / transitionWindow;
      const clamped = Math.min(1, Math.max(0, raw));
      enterP[i] = clamped;
      if (clamped >= 0.55) {
        activeIdx = i;
      }
    }

    if (state.progress > 0.96) {
      activeIdx = n - 1;
    }

    const activeId = measures[activeIdx].id;
    if (this.smoothScroll.activeSectionId() !== activeId) {
      this.smoothScroll.activeSectionId.set(activeId);
    }

    if (vw < 1120) return;

    if (this.railPreview()) {
      this.renderRailPreview(state, activeId);
      return;
    }

    const anchorRightX = vw - railW - 18;
    // Start cleanly below both global header AND sticky section subbar
    const topDockStartY = headerH + subbarH + 16;
    const dockRowStep = 19;
    const bottomDockBaseY = vh - 34;
    const dockScale = 0.44;
    const hitboxes = this.hitboxEls();

    for (let i = 0; i < n; i++) {
      const sec = measures[i];
      const pEnter = enterP[i];
      const pLeave = i < n - 1 ? enterP[i + 1] : 0;

      const topSlotY = topDockStartY + i * dockRowStep;
      const activeSlotY = topDockStartY + i * dockRowStep + 18;
      const bottomSlotY = bottomDockBaseY - (n - 1 - i) * dockRowStep;

      const hitbox = hitboxes[i]?.nativeElement;
      if (hitbox) {
        const isCurrentlyActive = pEnter >= 0.5 && pLeave < 0.5;
        const boxY =
          pEnter < 0.5 ? bottomSlotY : pLeave >= 0.5 ? topSlotY : activeSlotY;
        const boxH = isCurrentlyActive ? 34 : 18;
        const boxW = Math.max(
          74,
          sec.totalWidth * (isCurrentlyActive ? 1 : dockScale) + 12,
        );
        hitbox.style.top = `${boxY}px`;
        hitbox.style.height = `${boxH}px`;
        hitbox.style.width = `${boxW}px`;
      }

      const isTransitioningIn = pEnter > 0 && pEnter < 1;

      for (const g of sec.glyphs) {
        let x: number;
        let y: number;
        let scale: number;
        let rot = 0;
        let opacity: number;

        if (this.reducedMotion) {
          if (pEnter < 0.5) {
            x = anchorRightX + g.dockOffsetX;
            y = bottomSlotY;
            scale = dockScale;
            opacity = 0.4;
          } else if (pLeave >= 0.5) {
            x = anchorRightX + g.dockOffsetX;
            y = topSlotY;
            scale = dockScale;
            opacity = 0.36;
          } else {
            x = anchorRightX + g.activeOffsetX;
            y = activeSlotY;
            scale = 1;
            opacity = 1;
          }
        } else if (isTransitioningIn) {
          const stagger = 0.28;
          const cp = Math.min(
            1,
            Math.max(0, pEnter * (1 + stagger) - g.normIndex * stagger),
          );
          const e = cp * cp * (3 - 2 * cp);
          const arc = Math.sin(e * Math.PI);

          const startX = anchorRightX + g.dockOffsetX;
          const endX = anchorRightX + g.activeOffsetX;
          x =
            startX + (endX - startX) * e + arc * (22 + (1 - g.normIndex) * 14);
          y =
            bottomSlotY +
            (activeSlotY - bottomSlotY) * e +
            arc * (g.normIndex - 0.5) * 26;
          scale = dockScale + (1 - dockScale) * e;
          rot = arc * -80;
          opacity = 0.4 + 0.6 * e;
        } else if (pEnter === 0) {
          x = anchorRightX + g.dockOffsetX;
          y = bottomSlotY;
          scale = dockScale;
          opacity = 0.4;
        } else if (pLeave > 0) {
          const e = pLeave * pLeave * (3 - 2 * pLeave);
          x =
            anchorRightX +
            g.activeOffsetX +
            (g.dockOffsetX - g.activeOffsetX) * e;
          y = activeSlotY + (topSlotY - activeSlotY) * e;
          scale = 1 - (1 - dockScale) * e;
          opacity = 1 - 0.64 * e;
        } else {
          x = anchorRightX + g.activeOffsetX;
          y = activeSlotY;
          scale = 1;
          opacity = 1;
        }

        g.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
        g.el.style.opacity = opacity.toFixed(3);
      }
    }
  }
}
