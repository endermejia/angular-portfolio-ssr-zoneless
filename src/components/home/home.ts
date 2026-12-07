import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  Pipe,
  PipeTransform,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { TranslatePipe } from '@ngx-translate/core';
import { GlobalData, SmoothScrollService } from '../../services';
import { ScrollRevealDirective } from '../../directives/scroll-reveal.directive';
import {
  ScrollTelemetryComponent,
  TelemetrySection,
} from '../scroll-telemetry/scroll-telemetry';
import { FooterStageComponent } from '../footer-stage/footer-stage';
import { GithubGraphComponent } from '../github-graph/github-graph';

@Pipe({ name: 'safeUrl' })
export class SafeUrlPipe implements PipeTransform {
  private readonly sanitizer = inject(DomSanitizer);
  transform(url: string | undefined): SafeResourceUrl {
    return url ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : '';
  }
}

@Pipe({ name: 'expDate' })
export class ExpDatePipe implements PipeTransform {
  transform(isoStr: string | undefined, language: 'es' | 'en' = 'es'): string {
    if (!isoStr) return '';
    const date = new Date(isoStr);
    const locale = language === 'es' ? 'es-ES' : 'en-US';
    return new Intl.DateTimeFormat(locale, {
      month: 'short',
      year: 'numeric',
    }).format(date);
  }
}

@Pipe({ name: 'expDuration' })
export class ExpDurationPipe implements PipeTransform {
  transform(
    startStr: string,
    endStr?: string,
    language: 'es' | 'en' = 'es',
  ): string {
    const start = new Date(startStr);
    const end = endStr ? new Date(endStr) : new Date();
    const yearsDiff = end.getFullYear() - start.getFullYear();
    const monthsDiff = end.getMonth() - start.getMonth();
    let totalMonths = yearsDiff * 12 + monthsDiff;
    if (totalMonths < 1) totalMonths = 1;
    const years = Math.floor(totalMonths / 12);
    const months = totalMonths % 12;
    const isEs = language === 'es';
    const parts: string[] = [];
    if (years > 0) {
      parts.push(
        years === 1
          ? isEs
            ? '1 año'
            : '1 yr'
          : `${years} ${isEs ? 'años' : 'yrs'}`,
      );
    }
    if (months > 0) {
      parts.push(
        months === 1
          ? isEs
            ? '1 mes'
            : '1 mo'
          : `${months} ${isEs ? 'meses' : 'mos'}`,
      );
    }
    return parts.join(' ');
  }
}

interface Experience {
  id: string;
  company: string;
  role: string;
  employment: string;
  startDate: string;
  endDate?: string;
  location?: string;
  descriptionKey: string;
  skills: string[];
}

interface Certification {
  title: string;
  issuer: string;
  issueDate: string;
  credentialUrl: string;
  skills: string[];
}

interface Tag {
  name: string;
  icon?: string;
}

interface Project {
  id: string;
  name: string;
  descriptionKey: string;
  repoUrl: string;
  siteUrl: string;
  siteName: string;
  tags: Tag[];
}

@Component({
  selector: 'app-home',
  imports: [
    TranslatePipe,
    SafeUrlPipe,
    ExpDatePipe,
    ExpDurationPipe,
    ScrollRevealDirective,
    ScrollTelemetryComponent,
    FooterStageComponent,
    GithubGraphComponent,
  ],
  templateUrl: './home.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class HomeComponent {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly global = inject(GlobalData);
  protected readonly smoothScroll = inject(SmoothScrollService);

  private readonly stageSection = viewChild<ElementRef<HTMLElement>>(
    'stageSection',
  );
  protected readonly stageVisible = signal(false);

  protected readonly github = signal('https://github.com/endermejia');
  protected readonly linkedin = signal(
    'https://www.linkedin.com/in/gabrimejia/',
  );
  protected readonly instagram = signal(
    'https://www.instagram.com/gabri.mejia/',
  );

  protected readonly mobileMenuOpen = signal(false);

  protected readonly coreStack = [
    'Angular 22',
    'Signals',
    'Zoneless',
    'SSR',
    'TypeScript',
    'RxJS',
    'Tailwind CSS',
    'a11y · i18n',
  ];

  protected readonly telemetrySections = computed<TelemetrySection[]>(() => {
    const isEs = this.global.selectedLanguage() === 'es';
    return [
      { id: 'profile', number: '01', label: isEs ? 'Perfil' : 'Profile' },
      {
        id: 'experience',
        number: '02',
        label: isEs ? 'Experiencia' : 'Experience',
      },
      { id: 'projects', number: '03', label: isEs ? 'Proyectos' : 'Projects' },
      {
        id: 'certifications',
        number: '04',
        label: isEs ? 'Credenciales' : 'Credentials',
      },
      { id: 'contact', number: '05', label: isEs ? 'Contacto' : 'Contact' },
    ];
  });

  protected readonly activeSectionObj = computed(() => {
    const activeId = this.smoothScroll.activeSectionId();
    return (
      this.telemetrySections().find((s) => s.id === activeId) ??
      this.telemetrySections()[0]
    );
  });

  protected readonly currentProjectIndex = signal(0);

  protected readonly currentProject = computed(() => {
    const projs = this.projects();
    return projs[this.currentProjectIndex() % projs.length];
  });

  protected readonly totalYearsExperience = computed(() => {
    const exps = this.experiences();
    if (exps.length === 0) return 0;
    const now = new Date();
    let earliest = now;
    for (const exp of exps) {
      const start = new Date(exp.startDate);
      if (start < earliest) earliest = start;
    }
    const years = now.getFullYear() - earliest.getFullYear();
    const months = now.getMonth() - earliest.getMonth();
    return months < 0 ? years - 1 : years;
  });

  protected readonly companiesCount = computed(() => {
    const companies = new Set(this.experiences().map((exp) => exp.company));
    return companies.size;
  });

  protected readonly experiences = signal<Experience[]>([
    {
      id: 'inetum',
      company: 'Inetum',
      role: 'Senior Angular Developer',
      employment: 'Full-time',
      startDate: '2025-06-01',
      location: 'Asturias, Spain',
      descriptionKey: 'home.experience.inetum',
      skills: [
        'Angular 22',
        'SSR',
        'Zoneless',
        'Angular Material',
        'i18n',
        'Signals',
      ],
    },
    {
      id: 'convotis',
      company: 'CONVOTIS Iberia',
      role: 'Angular Developer',
      employment: 'Full-time',
      startDate: '2024-06-01',
      endDate: '2025-06-01',
      location: 'Alicante, Spain',
      descriptionKey: 'home.experience.convotis',
      skills: ['Angular 19', 'PrimeNG', 'RxJS', 'Signals'],
    },
    {
      id: 'clavei',
      company: 'Clavei - CLAVE INFORMATICA S.L.',
      role: 'Angular Developer',
      employment: 'Full-time',
      startDate: '2023-09-01',
      endDate: '2024-05-01',
      location: 'Alicante, Spain',
      descriptionKey: 'home.experience.clavei',
      skills: ['Angular 19', 'PrimeNG', 'RxJS', 'Signals'],
    },
    {
      id: 'ricoh',
      company: 'Ricoh España',
      role: 'Senior Frontend Developer',
      employment: 'Full-time',
      startDate: '2022-07-01',
      endDate: '2023-09-01',
      location: 'Asturias, Spain',
      descriptionKey: 'home.experience.ricoh',
      skills: ['Angular', 'TypeScript', 'HTML', 'CSS'],
    },
    {
      id: 'nttdata',
      company: 'NTT DATA',
      role: 'Frontend Developer',
      employment: 'Full-time',
      startDate: '2019-12-01',
      endDate: '2022-07-01',
      location: 'Alacant, Spain',
      descriptionKey: 'home.experience.nttdata',
      skills: ['Angular', 'TypeScript'],
    },
  ]);

  protected readonly certifications = signal<Certification[]>([
    {
      title: 'Legacy Responsive Web Design',
      issuer: 'freeCodeCamp',
      issueDate: 'Oct 2020',
      credentialUrl:
        'https://www.freecodecamp.org/certification/endermejia/responsive-web-design',
      skills: ['HTML', 'CSS', 'Responsive Design'],
    },
    {
      title: 'JavaScript Algorithms and Data Structures',
      issuer: 'freeCodeCamp',
      issueDate: 'Oct 2020',
      credentialUrl:
        'https://www.freecodecamp.org/certification/endermejia/javascript-algorithms-and-data-structures',
      skills: ['JavaScript', 'Algorithms', 'Data Structures'],
    },
  ]);

  protected readonly projects = signal<Project[]>([
    {
      id: 'climbeast',
      name: 'ClimBeast | fanatic community',
      descriptionKey: 'home.projects.desc.climbeast',
      repoUrl: 'https://github.com/endermejia/local-walls',
      siteUrl: 'https://climbeast.com',
      siteName: 'climbeast.com',
      tags: [
        { name: 'Angular 22', icon: 'https://cdn.simpleicons.org/angular' },
        { name: 'Taiga UI' },
        { name: 'Signals' },
        { name: 'Zoneless' },
        { name: 'SSR' },
        { name: 'i18n' },
        { name: 'a11y' },
        {
          name: 'TypeScript',
          icon: 'https://cdn.simpleicons.org/typescript',
        },
        {
          name: 'Tailwind',
          icon: 'https://cdn.simpleicons.org/tailwindcss',
        },
      ],
    },
    {
      id: 'nhoanoir',
      name: 'Nhoa Noir | Fotografía',
      descriptionKey: 'home.projects.desc.nhoanoir',
      repoUrl: 'https://github.com/endermejia/astro-photographer',
      siteUrl: 'https://www.nhoasanchez.com/',
      siteName: 'nhoasanchez.com',
      tags: [
        { name: 'Astro', icon: 'https://cdn.simpleicons.org/astro' },
        {
          name: 'TypeScript',
          icon: 'https://cdn.simpleicons.org/typescript',
        },
      ],
    },
    {
      id: 'clubescalada',
      name: 'Club Escalada Costa Blanca',
      descriptionKey: 'home.projects.desc.clubescalada',
      repoUrl: 'https://github.com/endermejia/club-escalada-costa-blanca',
      siteUrl: 'https://clubescaladacostablanca.com/#/blog',
      siteName: 'clubescaladacostablanca.com',
      tags: [
        { name: 'Angular', icon: 'https://cdn.simpleicons.org/angular' },
        { name: 'Angular Material' },
      ],
    },
    {
      id: 'sergiosolbes',
      name: 'Sergio Solbes',
      descriptionKey: 'home.projects.desc.sergiosolbes',
      repoUrl: 'https://github.com/endermejia/sergio-solbes',
      siteUrl: 'https://www.sergio-solbes-ferri.com/',
      siteName: 'sergio-solbes-ferri.com',
      tags: [
        { name: 'Astro', icon: 'https://cdn.simpleicons.org/astro' },
        {
          name: 'Tailwind CSS',
          icon: 'https://cdn.simpleicons.org/tailwindcss',
        },
        {
          name: 'TypeScript',
          icon: 'https://cdn.simpleicons.org/typescript',
        },
      ],
    },
  ]);

  protected readonly fccLogo = computed(() =>
    this.global.selectedTheme() === 'light'
      ? 'https://cdn.simpleicons.org/freecodecamp/000000'
      : 'https://cdn.simpleicons.org/freecodecamp/f5f5f0',
  );

  // Open current role (Inetum) by default for immediate depth
  private readonly expandedExpIds = signal<Set<string>>(new Set(['inetum']));

  constructor() {
    afterNextRender(() => {
      if (!isPlatformBrowser(this.platformId)) return;
      void this.smoothScroll.init();

      // Load the live project iframe only when the stage gets close to the
      // viewport: third-party previews are heavy and must stay off the
      // critical path of the first paint.
      const stage = this.stageSection()?.nativeElement;
      if (stage && typeof IntersectionObserver !== 'undefined') {
        const observer = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.isIntersecting) {
                this.stageVisible.set(true);
                observer.disconnect();
                break;
              }
            }
          },
          { rootMargin: '600px 0px' },
        );
        observer.observe(stage);
        this.destroyRef.onDestroy(() => observer.disconnect());
      } else {
        this.stageVisible.set(true);
      }

      this.destroyRef.onDestroy(() => {
        this.smoothScroll.destroy();
      });
    });
  }

  protected isExpanded(id: string): boolean {
    return this.expandedExpIds().has(id);
  }

  protected toggleExp(id: string): void {
    const next = new Set(this.expandedExpIds());
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    this.expandedExpIds.set(next);

    if (isPlatformBrowser(this.platformId)) {
      window.requestAnimationFrame(() => this.smoothScroll.resize());
    }
  }

  protected nextProject(): void {
    const total = this.projects().length;
    this.currentProjectIndex.update((i) => (i + 1) % total);
  }

  protected prevProject(): void {
    const total = this.projects().length;
    this.currentProjectIndex.update((i) => (i - 1 + total) % total);
  }

  protected selectProject(index: number, scrollToStage = false): void {
    this.currentProjectIndex.set(index);
    if (scrollToStage) {
      this.scrollTo('#project-stage', -108);
    }
  }

  protected scrollToSection(sectionId: string): void {
    this.mobileMenuOpen.set(false);
    let headerTopH = 0;
    if (isPlatformBrowser(this.platformId)) {
      const parsed = parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue(
          '--header-top-h',
        ),
      );
      headerTopH = Number.isFinite(parsed) ? parsed : 60;
    }
    this.smoothScroll.scrollToTarget(`#${sectionId}`, { offset: -headerTopH });
  }

  protected scrollToTop(): void {
    this.mobileMenuOpen.set(false);
    this.smoothScroll.scrollToTarget(0);
  }

  protected scrollTo(selector: string, offset = -60): void {
    this.smoothScroll.scrollToTarget(selector, { offset });
  }

  protected toggleMobileMenu(): void {
    this.mobileMenuOpen.update((v) => !v);
  }

  protected closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  protected formatIndex(index: number): string {
    return String(index + 1).padStart(2, '0');
  }

  protected pad2(value: number): string {
    return String(value).padStart(2, '0');
  }
}
