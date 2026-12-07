import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  afterNextRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { httpResource } from '@angular/common/http';
import { TranslatePipe } from '@ngx-translate/core';
import { GlobalData } from '../../services';

interface ContributionDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

interface ContributionsResponse {
  total: Record<string, number>;
  contributions: ContributionDay[];
}

interface DayCommit {
  sha: string;
  url: string;
  message: string;
  repo: string;
}

interface SearchCommitsResponse {
  items: {
    sha: string;
    html_url: string;
    commit: { message: string };
    repository: { name: string };
  }[];
}

interface MonthLabel {
  column: number;
  label: string;
}

@Component({
  selector: 'app-github-graph',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
    '(document:pointerdown)': 'onDocumentPointerDown($event)',
    '(window:scroll)': 'close()',
    '(window:keydown.escape)': 'close()',
  },
  template: `
    <div class="flex flex-col gap-4">
      <div class="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h3 class="font-ui font-semibold text-sm uppercase tracking-[0.08em]">
          {{ 'home.github.title' | translate }}
        </h3>
        @if (total() !== null) {
          <p class="font-mono text-xs tabular-nums text-[color:var(--ink-muted)]">
            {{ 'home.github.total' | translate: { count: total() } }}
          </p>
        }
      </div>

      @switch (contributions.status()) {
        @case ('resolved') {
          <div #scroller class="gh-scroller overflow-x-auto pb-2" data-lenis-prevent>
            <div class="gh-graph w-max">
              <div
                class="gh-months relative h-4 font-mono text-[10px] text-[color:var(--ink-muted)]"
                aria-hidden="true"
              >
                @for (m of monthLabels(); track m.column) {
                  <span class="absolute" [style.left.px]="m.column * cellStep">{{ m.label }}</span>
                }
              </div>
              <div class="gh-grid" role="grid" [attr.aria-label]="'home.github.title' | translate">
                @for (week of weeks(); track $index) {
                  <div class="gh-week" role="row">
                    @for (day of week; track $index) {
                      @if (day) {
                        <button
                          type="button"
                          class="gh-cell"
                          role="gridcell"
                          [attr.data-level]="day.level"
                          [attr.data-active]="selected()?.date === day.date"
                          [attr.aria-label]="describe(day)"
                          (pointerenter)="select(day, $event)"
                          (pointerleave)="scheduleClose()"
                          (focus)="select(day, $event)"
                          (blur)="scheduleClose()"
                          (click)="select(day, $event)"
                        ></button>
                      } @else {
                        <span class="gh-cell gh-cell--empty" aria-hidden="true"></span>
                      }
                    }
                  </div>
                }
              </div>
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3">
            <p class="font-mono text-[11px] text-[color:var(--ink-muted)]">
              {{ 'home.github.hint' | translate }}
            </p>
            <div class="flex items-center gap-1.5 font-mono text-[10px] text-[color:var(--ink-muted)]" aria-hidden="true">
              <span>{{ 'home.github.less' | translate }}</span>
              @for (l of levels; track l) {
                <span class="gh-cell" [attr.data-level]="l"></span>
              }
              <span>{{ 'home.github.more' | translate }}</span>
            </div>
          </div>

          <!-- Hint popup: commits are requested only for the hovered day -->
          @if (selected(); as day) {
            <div
              class="gh-tip"
              role="tooltip"
              [class.gh-tip--below]="!tipAbove()"
              [style.left.px]="tipLeft()"
              [style.top.px]="tipTop()"
              (pointerenter)="cancelClose()"
              (pointerleave)="scheduleClose()"
            >
              <p class="font-ui text-sm font-medium">
                {{ formatDate(day.date) }} ·
                <span class="tabular-nums">{{ 'home.github.count' | translate: { count: day.count } }}</span>
              </p>
              @if (day.count > 0) {
                @if (visibleCommits(); as commits) {
                  <ul class="mt-2 space-y-1.5">
                    @for (c of commits; track c.sha) {
                      <li class="font-mono text-xs flex gap-2">
                        <span class="text-[color:var(--ink-muted)] shrink-0 max-w-[40%] truncate">{{ c.repo }}</span>
                        <a
                          class="underline decoration-[color:var(--solar)] decoration-2 underline-offset-2 hover:bg-[color:var(--solar)] hover:text-[color:var(--solar-ink)] min-w-0 break-words"
                          [href]="c.url"
                          target="_blank"
                          rel="noopener noreferrer"
                        >{{ c.message }}</a>
                      </li>
                    } @empty {
                      <li class="font-mono text-xs text-[color:var(--ink-muted)]">
                        {{ 'home.github.private' | translate }}
                      </li>
                    }
                  </ul>
                } @else if (dayCommits.error()) {
                  <p class="mt-2 font-mono text-xs text-[color:var(--ink-muted)]">{{ 'home.github.error_day' | translate }}</p>
                } @else {
                  <p class="mt-2 font-mono text-xs text-[color:var(--ink-muted)]">{{ 'home.github.loading' | translate }}</p>
                }
              }
            </div>
          }
        }
        @case ('error') {
          <p class="font-mono text-xs text-[color:var(--ink-muted)]">{{ 'home.github.error' | translate }}</p>
        }
        @default {
          <p class="font-mono text-xs text-[color:var(--ink-muted)]">{{ 'home.github.loading' | translate }}</p>
        }
      }
    </div>
  `,
})
export class GithubGraphComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly global = inject(GlobalData);

  readonly user = input.required<string>();

  protected readonly levels = [0, 1, 2, 3, 4] as const;
  protected readonly cellStep = 14; // cell (11px) + gap (3px), keep in sync with styles.css

  private readonly scroller = viewChild<{ nativeElement: HTMLElement }>('scroller');

  // Requests only start once we are in the browser.
  private readonly enabled = signal(false);
  protected readonly selected = signal<ContributionDay | null>(null);
  private readonly requestedDate = signal<string | null>(null);
  private readonly dayCache = signal<Record<string, DayCommit[]>>({});
  private hoverTimer: ReturnType<typeof setTimeout> | undefined;
  private closeTimer: ReturnType<typeof setTimeout> | undefined;
  private resizeObserver: ResizeObserver | undefined;

  private readonly anchor = signal<{ cx: number; top: number; bottom: number } | null>(null);
  private readonly tipWidth = 320;

  protected readonly tipAbove = computed(() => (this.anchor()?.top ?? 0) > 190);
  protected readonly tipLeft = computed(() => {
    const a = this.anchor();
    const vw = typeof window === 'undefined' ? 1280 : window.innerWidth;
    const w = Math.min(this.tipWidth, vw - 16);
    return a ? Math.min(Math.max(a.cx - w / 2, 8), vw - w - 8) : 0;
  });
  protected readonly tipTop = computed(() => {
    const a = this.anchor();
    if (!a) return 0;
    return this.tipAbove() ? a.top - 8 : a.bottom + 8;
  });

  protected readonly contributions = httpResource<ContributionsResponse>(() =>
    this.enabled()
      ? `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(this.user())}?y=last`
      : undefined,
  );

  // Fired only after hovering a day (debounced) and not already cached.
  protected readonly dayCommits = httpResource<SearchCommitsResponse>(() => {
    const date = this.requestedDate();
    if (!date || this.dayCache()[date]) return undefined;
    return `https://api.github.com/search/commits?q=author:${encodeURIComponent(this.user())}+author-date:${date}&sort=author-date&per_page=10`;
  });

  protected readonly total = computed(() => {
    const v = this.contributions.hasValue() ? this.contributions.value() : null;
    return v ? Object.values(v.total).reduce((a, b) => a + b, 0) : null;
  });

  protected readonly weeks = computed<(ContributionDay | null)[][]>(() => {
    const v = this.contributions.hasValue() ? this.contributions.value() : null;
    if (!v) return [];
    const days = v.contributions;
    const weeks: (ContributionDay | null)[][] = [];
    let week: (ContributionDay | null)[] = new Array<null>(
      new Date(days[0].date + 'T00:00:00').getDay(),
    ).fill(null);
    for (const d of days) {
      week.push(d);
      if (week.length === 7) {
        weeks.push(week);
        week = [];
      }
    }
    if (week.length) weeks.push(week);
    return weeks;
  });

  protected readonly monthLabels = computed<MonthLabel[]>(() => {
    const locale = this.global.selectedLanguage() === 'es' ? 'es-ES' : 'en-US';
    const fmt = new Intl.DateTimeFormat(locale, { month: 'short' });
    const labels: MonthLabel[] = [];
    let lastMonth = -1;
    this.weeks().forEach((week, column) => {
      const first = week.find((d) => d !== null);
      if (!first) return;
      const month = new Date(first.date + 'T00:00:00').getMonth();
      if (month !== lastMonth) {
        if (lastMonth !== -1 || column === 0) {
          labels.push({ column, label: fmt.format(new Date(first.date + 'T00:00:00')) });
        }
        lastMonth = month;
      }
    });
    // Drop a label that would overlap the next one
    return labels.filter((l, i) => i === labels.length - 1 || labels[i + 1].column - l.column >= 3);
  });

  protected readonly visibleCommits = computed<DayCommit[] | null>(() => {
    const day = this.selected();
    if (!day) return null;
    const cached = this.dayCache()[day.date];
    if (cached) return cached;
    return null;
  });

  constructor() {
    afterNextRender(() => this.enabled.set(true));

    // Cache the result of the day request so revisiting a day never refetches.
    effect(() => {
      const date = this.requestedDate();
      if (!date || !this.dayCommits.hasValue()) return;
      const items = this.dayCommits.value().items.map<DayCommit>((i) => ({
        sha: i.sha,
        url: i.html_url,
        message: i.commit.message.split('\n')[0],
        repo: i.repository.name,
      }));
      this.dayCache.update((c) => ({ ...c, [date]: items }));
    });

    // Show the most recent weeks first on narrow screens. The graph is
    // deferred and can mount before the contributions arrive; re-pin it
    // whenever the scroller is resized (e.g. desktop -> mobile in DevTools).
    afterRenderEffect(() => {
      this.weeks();
      const el = this.scroller()?.nativeElement;
      if (!el) return;
      this.scrollToLatest(el);
      if (!this.resizeObserver && typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => {
          this.scrollToLatest(el);
        });
        this.resizeObserver.observe(el);
      }
    });

    this.destroyRef.onDestroy(() => {
      clearTimeout(this.hoverTimer);
      clearTimeout(this.closeTimer);
      this.resizeObserver?.disconnect();
    });
  }

  private scrollToLatest(el: HTMLElement): void {
    window.requestAnimationFrame(() => {
      el.scrollLeft = el.scrollWidth;
    });
  }

  protected select(day: ContributionDay, event: Event): void {
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    this.anchor.set({ cx: rect.left + rect.width / 2, top: rect.top, bottom: rect.bottom });
    this.selected.set(day);
    this.cancelClose();
    clearTimeout(this.hoverTimer);
    if (day.count === 0 || this.dayCache()[day.date]) return;
    // Debounce so sweeping the cursor across the graph does not spam the API.
    this.hoverTimer = setTimeout(() => this.requestedDate.set(day.date), 350);
  }

  protected scheduleClose(): void {
    clearTimeout(this.closeTimer);
    this.closeTimer = setTimeout(() => this.close(), 180);
  }

  protected cancelClose(): void {
    clearTimeout(this.closeTimer);
  }

  protected close(): void {
    if (this.selected() === null) return;
    clearTimeout(this.hoverTimer);
    clearTimeout(this.closeTimer);
    this.selected.set(null);
  }

  protected onDocumentPointerDown(event: Event): void {
    const target = event.target as HTMLElement | null;
    if (!target?.closest('.gh-cell, .gh-tip')) this.close();
  }

  protected formatDate(iso: string): string {
    const locale = this.global.selectedLanguage() === 'es' ? 'es-ES' : 'en-US';
    return new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(
      new Date(iso + 'T00:00:00'),
    );
  }

  protected describe(day: ContributionDay): string {
    return `${this.formatDate(day.date)}: ${day.count}`;
  }
}
