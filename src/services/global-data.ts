import {
  computed,
  inject,
  Injectable,
  Signal,
  signal,
  WritableSignal,
} from '@angular/core';
import { Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { LocalStorage } from './local-storage';

interface User {
  name: string;
  picture: string;
}

export interface SearchItem {
  href: string;
  title: string;
  subtitle?: string;
  icon?: string;
}
export type SearchData = Record<string, readonly SearchItem[]>;

export interface OptionsItem {
  name: string;
  icon: string;
  fn?: (item: OptionsItem) => void;
}
export type OptionsData = Record<string, readonly OptionsItem[]>;

@Injectable({
  providedIn: 'root',
})
export class GlobalData {
  private translate = inject(TranslateService);
  private router = inject(Router);
  private localStorage = inject(LocalStorage);

  headerTitle: WritableSignal<string> = signal('Portfolio');
  user: WritableSignal<User> = signal({
    name: 'Gabriel Mejía',
    picture: 'avatar.webp',
  });

  selectedLanguage: WritableSignal<'es' | 'en'> = signal('es');
  selectedTheme: WritableSignal<'light' | 'dark'> = signal('light');

  drawer: WritableSignal<OptionsData> = signal({
    Navigation: [
      {
        name: 'Home',
        icon: '@tui.home',
        fn: () => {
          if (typeof window !== 'undefined') {
            document
              ?.querySelector('#profile')
              ?.scrollIntoView({ behavior: 'smooth' });
          }
        },
      },
      {
        name: 'Experience',
        icon: '@tui.briefcase',
        fn: () => {
          if (typeof window !== 'undefined') {
            document
              ?.querySelector('#experience')
              ?.scrollIntoView({ behavior: 'smooth' });
          }
        },
      },
      {
        name: 'Certifications',
        icon: '@tui.file',
        fn: () => {
          if (typeof window !== 'undefined') {
            document
              ?.querySelector('#certifications')
              ?.scrollIntoView({ behavior: 'smooth' });
          }
        },
      },
      {
        name: 'Projects',
        icon: '@tui.layers',
        fn: () => {
          if (typeof window !== 'undefined') {
            document
              ?.querySelector('#projects')
              ?.scrollIntoView({ behavior: 'smooth' });
          }
        },
      },
    ],
  });

  settings: Signal<OptionsData> = computed(() => ({
    preferences: [
      {
        name: 'settings.language',
        icon: this.selectedLanguage() === 'es' ? '🇪🇸' : '🇬🇧',
        fn: () => this.switchLanguage(),
      },
      {
        name: 'settings.theme',
        icon: this.selectedTheme() === 'dark' ? '☀️' : '🌙',
        fn: () => this.switchTheme(),
      },
    ],
  }));

  searchPopular: WritableSignal<string[]> = signal(['GitHub', 'LinkedIn']);
  searchData: WritableSignal<SearchData> = signal({
    Social: [
      {
        title: 'GitHub',
        href: 'https://github.com/endermejia',
        icon: '@tui.github',
      },
      {
        title: 'LinkedIn',
        href: 'https://www.linkedin.com/in/gabrimejia/',
        icon: '@tui.linkedin',
      },
      {
        title: 'Instagram',
        href: 'https://www.instagram.com/gabri.mejia/',
        icon: '@tui.instagram',
      },
    ],
    Portfolio: [
      {
        title: 'Experience',
        href: '#experience',
        icon: '@tui.briefcase',
      },
      {
        title: 'Certifications',
        href: '#certifications',
        icon: '@tui.file',
      },
      {
        title: 'Projects',
        href: '#projects',
        icon: '@tui.layers',
      },
    ],
  });

  switchLanguage(): void {
    this.setLanguage(this.selectedLanguage() === 'es' ? 'en' : 'es');
  }

  setLanguage(language: 'es' | 'en'): void {
    if (this.selectedLanguage() === language) return;
    this.selectedLanguage.set(language);
    this.translate.use(language);
    this.localStorage.setItem('language', language);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }

  switchTheme(): void {
    this.setTheme(this.selectedTheme() === 'dark' ? 'light' : 'dark');
  }

  setTheme(theme: 'light' | 'dark'): void {
    if (this.selectedTheme() === theme) return;
    this.selectedTheme.set(theme);
    this.localStorage.setItem('theme', theme);
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('theme', theme);
    }
  }
}
