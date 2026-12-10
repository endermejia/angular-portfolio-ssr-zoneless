import { inject, Injectable, signal, WritableSignal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { LocalStorage } from './local-storage';

interface User {
  name: string;
  picture: string;
}

@Injectable({
  providedIn: 'root',
})
export class GlobalData {
  private translate = inject(TranslateService);
  private localStorage = inject(LocalStorage);

  user: WritableSignal<User> = signal({
    name: 'Gabriel Mejía',
    picture: 'avatar.webp',
  });

  selectedLanguage: WritableSignal<'es' | 'en'> = signal('es');
  selectedTheme: WritableSignal<'light' | 'dark'> = signal('light');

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
