import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-footer-stage',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <footer
      class="px-5 md:px-8 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4 font-ui text-xs md:text-sm uppercase tracking-[0.06em]"
    >
      <nav class="flex flex-wrap items-center gap-x-6 gap-y-2" aria-label="Social and page links">
        <a class="px-1 transition-colors hover:bg-[color:var(--solar)] hover:text-[color:var(--solar-ink)]" [href]="linkedinUrl()" target="_blank" rel="noopener noreferrer">LinkedIn</a>
        <a class="px-1 transition-colors hover:bg-[color:var(--solar)] hover:text-[color:var(--solar-ink)]" [href]="githubUrl()" target="_blank" rel="noopener noreferrer">GitHub</a>
        <a class="px-1 transition-colors hover:bg-[color:var(--solar)] hover:text-[color:var(--solar-ink)]" [href]="instagramUrl()" target="_blank" rel="noopener noreferrer">Instagram</a>
        <button
          type="button"
          class="bg-transparent border-0 p-0 px-1 uppercase tracking-[0.06em] transition-colors hover:bg-[color:var(--solar)] hover:text-[color:var(--solar-ink)]"
          (click)="scrollTop.emit()"
        >
          ↑ {{ 'footer.back_to_top' | translate }}
        </button>
      </nav>

      <div class="flex flex-wrap items-center gap-x-6 gap-y-1 font-mono text-xs tabular-nums text-[color:var(--ink-muted)]">
        @if (clockLabel()) {
          <span>{{ clockLabel() }}</span>
        }
        <span class="font-ui text-sm font-medium text-[color:var(--ink)] tracking-[0.08em] inline-flex items-center">
          <span>{{ yearParts().before }}</span>
          <span class="mx-px text-[0.95em]">©</span>
          <span>{{ yearParts().after }}</span>
        </span>
      </div>
    </footer>
  `,
})
export class FooterStageComponent {
  private readonly destroyRef = inject(DestroyRef);

  readonly language = input<'es' | 'en'>('es');
  readonly linkedinUrl = input.required<string>();
  readonly githubUrl = input.required<string>();
  readonly instagramUrl = input.required<string>();
  readonly scrollTop = output<void>();

  private readonly now = signal<Date | null>(null);

  protected readonly clockLabel = computed(() => {
    const d = this.now();
    if (!d) return '';
    const locale = this.language() === 'es' ? 'es-ES' : 'en-US';
    const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(d);
    const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(d);
    const month = new Intl.DateTimeFormat(locale, { month: 'long' }).format(d);
    return `${time} — ${weekday} ${d.getDate()} ${month}`.toUpperCase();
  });

  // Pantomima Full signature: the 0 in the year becomes © (2©26)
  protected readonly yearParts = computed(() => {
    const year = String((this.now() ?? new Date()).getFullYear());
    const idx = year.indexOf('0');
    return idx === -1
      ? { before: year, after: '' }
      : { before: year.slice(0, idx), after: year.slice(idx + 1) };
  });

  constructor() {
    afterNextRender(() => {
      this.now.set(new Date());
      const timer = setInterval(() => this.now.set(new Date()), 1000);
      this.destroyRef.onDestroy(() => clearInterval(timer));
    });
  }
}
