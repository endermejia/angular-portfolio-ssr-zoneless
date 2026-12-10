import { Component, inject, effect } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { GlobalData, LocalStorage } from '../services';
import { TranslateService } from '@ngx-translate/core';
import { Meta, Title } from '@angular/platform-browser';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `
    <div
      class="min-h-screen flex flex-col bg-[color:var(--paper)] text-[color:var(--ink)]"
      [attr.theme]="globalService.selectedTheme()"
    >
      <router-outlet />
    </div>
  `,
})
export class AppComponent {
  protected globalService = inject(GlobalData);
  private localStorage = inject(LocalStorage);
  private translate = inject(TranslateService);
  private title = inject(Title);
  private meta = inject(Meta);

  constructor() {
    const localStorageLang = this.localStorage.getItem('language');
    if (localStorageLang === 'es' || localStorageLang === 'en') {
      this.globalService.selectedLanguage.set(localStorageLang);
      this.translate.use(localStorageLang);
    } else {
      this.translate.use(this.globalService.selectedLanguage());
    }
    const localStorageTheme = this.localStorage.getItem('theme');
    if (localStorageTheme === 'dark' || localStorageTheme === 'light') {
      this.globalService.selectedTheme.set(
        localStorageTheme as 'dark' | 'light',
      );
    }

    if (typeof document !== 'undefined') {
      effect(() => {
        const theme = this.globalService.selectedTheme();
        document.documentElement.setAttribute('theme', theme);
      });

      effect(() => {
        const lang = this.globalService.selectedLanguage();
        document.documentElement.lang = lang;
      });
    }

    // SEO: Set title and meta tags (SSR-safe)
    const appTitle = 'Gabriel Mejía — Senior Angular 22 Developer';
    const description =
      'Senior Frontend Developer specialized in Angular 22, TypeScript, Signals, SSR and zoneless change detection. Portfolio, live projects, experience and contact.';
    const siteUrl = 'https://www.gabrimejia.com/';
    const imageUrl = 'https://www.gabrimejia.com/avatar.webp';

    this.title.setTitle(appTitle);

    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({ property: 'og:title', content: appTitle });
    this.meta.updateTag({ property: 'og:description', content: description });
    this.meta.updateTag({ property: 'og:type', content: 'profile' });
    this.meta.updateTag({ property: 'og:url', content: siteUrl });
    this.meta.updateTag({ property: 'og:image', content: imageUrl });
    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    this.meta.updateTag({ name: 'twitter:title', content: appTitle });
    this.meta.updateTag({ name: 'twitter:description', content: description });
    this.meta.updateTag({ name: 'twitter:image', content: imageUrl });
  }
}
