import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type ProjectMockupId =
  | 'climbeast'
  | 'nhoanoir'
  | 'clubescalada'
  | 'sergiosolbes';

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
        <div class="mockup-desktop">
          <img
            [src]="desktopSrc()"
            [alt]="projectName() + ' — Desktop'"
            width="1024"
            height="640"
            loading="lazy"
            decoding="async"
            class="w-full h-full object-cover object-top block"
          />
        </div>

        <!-- Floating Mobile Presentation Frame -->
        <div class="mockup-mobile">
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
        </div>
      </div>
    </div>
  `,
})
export class ProjectMockupComponent {
  readonly projectId = input.required<ProjectMockupId>();
  readonly projectName = input.required<string>();

  protected readonly desktopSrc = computed(
    () => `/projects/${this.projectId()}-desktop.webp`,
  );

  protected readonly mobileSrc = computed(
    () => `/projects/${this.projectId()}-mobile.webp`,
  );
}
