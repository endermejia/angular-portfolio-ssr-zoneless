import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export type ProjectMockupId =
  | 'climbeast'
  | 'nhoanoir'
  | 'clubescalada'
  | 'sergiosolbes';

type MockupView = 'desktop' | 'mobile';

@Component({
  selector: 'app-project-mockup',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block h-full' },
  template: `
    <div class="mockup-stage">
      <!-- Subtle architectural corner registration marks -->
      <span class="mockup-corner mockup-corner--tl" aria-hidden="true">+</span>
      <span class="mockup-corner mockup-corner--tr" aria-hidden="true">+</span>
      <span class="mockup-corner mockup-corner--bl" aria-hidden="true">+</span>
      <span class="mockup-corner mockup-corner--br" aria-hidden="true">+</span>

      <div class="mockup-composition">
        <!-- Primary Desktop Presentation Frame -->
        <button
          type="button"
          class="mockup-desktop mockup-trigger"
          [attr.aria-label]="projectName() + ' — Desktop'"
          (click)="openLightbox('desktop')"
        >
          <img
            [src]="desktopSrc()"
            [alt]="projectName() + ' — Desktop'"
            width="1024"
            height="640"
            loading="lazy"
            decoding="async"
            class="w-full h-full object-cover object-top block"
          />
          <span class="mockup-zoom-badge" aria-hidden="true">
            <svg
              class="w-3.5 h-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.35-4.35M11 8v6M8 11h6" />
            </svg>
          </span>
        </button>

        <!-- Floating Mobile Presentation Frame -->
        <button
          type="button"
          class="mockup-mobile mockup-trigger"
          [attr.aria-label]="projectName() + ' — Mobile'"
          (click)="openLightbox('mobile')"
        >
          <div class="mockup-mobile-bezel">
            <span class="mockup-mobile-notch" aria-hidden="true"></span>
            <div class="mockup-mobile-screen">
              <img
                [src]="mobileSrc()"
                [alt]="projectName() + ' — Mobile'"
                width="390"
                height="844"
                loading="lazy"
                decoding="async"
                class="w-full h-full object-cover object-top block"
              />
            </div>
          </div>
        </button>
      </div>
    </div>

    <!-- Native Top-Layer Lightbox Dialog -->
    <dialog
      #lightboxDialog
      class="mockup-lightbox"
      tabindex="-1"
      data-lenis-prevent
      [attr.aria-label]="projectName()"
      (click)="onBackdropClick($event)"
      (keydown.escape)="closeLightbox()"
      (close)="onDialogClose()"
    >
      @if (activeView(); as view) {
        <div class="mockup-lightbox-shell">
          <div class="mockup-lightbox-bar">
            <div class="flex items-center gap-2.5 min-w-0">
              <span
                class="font-display text-lg md:text-xl leading-none text-[color:var(--ink)] truncate"
              >
                {{ projectName() }}
              </span>
            </div>

            <div class="flex items-center gap-2 shrink-0">
              <div class="mockup-lightbox-tabs" role="group" aria-label="Vista">
                <button
                  type="button"
                  class="mockup-lightbox-tab"
                  [class.is-active]="view === 'desktop'"
                  [attr.aria-pressed]="view === 'desktop'"
                  (click)="switchView('desktop')"
                >
                  Desktop
                </button>
                <button
                  type="button"
                  class="mockup-lightbox-tab"
                  [class.is-active]="view === 'mobile'"
                  [attr.aria-pressed]="view === 'mobile'"
                  (click)="switchView('mobile')"
                >
                  Mobile
                </button>
              </div>

              <button
                type="button"
                class="mockup-lightbox-close"
                aria-label="Cerrar"
                (click)="closeLightbox()"
              >
                <svg
                  class="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  aria-hidden="true"
                >
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          <div class="mockup-lightbox-body">
            @if (view === 'desktop') {
              <img
                [src]="desktopSrc()"
                [alt]="projectName() + ' — Desktop'"
                class="mockup-lightbox-img mockup-lightbox-img--desktop"
              />
            } @else {
              <img
                [src]="mobileSrc()"
                [alt]="projectName() + ' — Mobile'"
                class="mockup-lightbox-img mockup-lightbox-img--mobile"
              />
            }
          </div>
        </div>
      }
    </dialog>
  `,
})
export class ProjectMockupComponent {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly lightboxDialog =
    viewChild<ElementRef<HTMLDialogElement>>('lightboxDialog');

  readonly projectId = input.required<ProjectMockupId>();
  readonly projectName = input.required<string>();

  protected readonly activeView = signal<MockupView | null>(null);

  protected readonly desktopSrc = computed(
    () => `/projects/${this.projectId()}-desktop.webp`,
  );

  protected readonly mobileSrc = computed(
    () => `/projects/${this.projectId()}-mobile.webp`,
  );

  protected openLightbox(view: MockupView): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.activeView.set(view);
    const dialog = this.lightboxDialog()?.nativeElement;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }

  protected switchView(view: MockupView): void {
    this.activeView.set(view);
  }

  protected closeLightbox(): void {
    const dialog = this.lightboxDialog()?.nativeElement;
    if (dialog?.open) {
      dialog.close();
    } else {
      this.activeView.set(null);
    }
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === this.lightboxDialog()?.nativeElement) {
      this.closeLightbox();
    }
  }

  protected onDialogClose(): void {
    this.activeView.set(null);
  }
}
