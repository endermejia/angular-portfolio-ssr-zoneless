<div align="center">

# Gabriel Mejía — Angular 22 Portfolio

**A soft-brutalist, editorial portfolio for a Senior Angular developer.**
Angular 22 · Signals · Zoneless · SSR · Tailwind CSS 4 · ES/EN · Light & dark

[![Live site](https://img.shields.io/badge/Live-gabrimejia.com-E90464?style=for-the-badge&logo=vercel&logoColor=white)](https://www.gabrimejia.com/home)
[![Angular](https://img.shields.io/badge/Angular-22-DD0031?style=flat-square&logo=angular)](https://angular.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss)](https://tailwindcss.com/)
[![SSR](https://img.shields.io/badge/SSR-enabled-111111?style=flat-square)](#server-side-rendering)
[![Zoneless](https://img.shields.io/badge/Zoneless-enabled-111111?style=flat-square)](#-tech-stack)
[![Deploy](https://img.shields.io/badge/Deploy-Vercel-000000?style=flat-square&logo=vercel)](https://vercel.com)

<a href="https://www.gabrimejia.com/home">
  <img src="docs/screenshots/hero-mockup.webp" alt="Desktop and mobile preview of the portfolio" width="100%" />
</a>

**[Live demo](https://www.gabrimejia.com/home)** · [Screenshots](#-screenshots) · [Getting started](#-getting-started) · [Customize](#-customize)

</div>

---

## 📸 Screenshots

### Desktop

|                            Home                             |                           Experience                            |
| :---------------------------------------------------------: | :-------------------------------------------------------------: |
|     ![Desktop home](docs/screenshots/desktop-home.webp)     | ![Desktop experience](docs/screenshots/desktop-experience.webp) |
|                 **Projects & live preview**                 |                  **Contact & GitHub activity**                  |
| ![Desktop projects](docs/screenshots/desktop-projects.webp) |    ![Desktop contact](docs/screenshots/desktop-contact.webp)    |

### Mobile

<p align="center">
  <img src="docs/screenshots/mobile-home.webp" width="240" alt="Mobile home" />
  <img src="docs/screenshots/mobile-projects.webp" width="240" alt="Mobile projects" />
  <img src="docs/screenshots/mobile-contact.webp" width="240" alt="Mobile contact" />
</p>

### Live project stage

Real sites rendered inside the portfolio: a selector rail, a browser frame, and a phone-sized viewport on mobile.

<img src="docs/screenshots/projects-mockup.webp" alt="Interactive project stage on desktop and mobile" width="100%" />

---

## ✨ What makes it special

- **Soft-brutalist design system** — paper-white surfaces, black hairlines, a single solar-pink accent, oversized Anton typography, and editorial spacing. All of it driven by CSS custom properties, so the dark theme is a token swap.
- **Live project stage** — four production sites embedded in a browsable, keyboard-friendly frame. Desktop gets a numbered rail; mobile gets horizontally scrollable chips.
- **GitHub contribution calendar** — fetched with `httpResource`, rendered as an accessible `role="grid"`, with a hover/focus tooltip that loads that day's commits on demand (debounced and cached).
- **Scroll telemetry rail** — a fixed, data-driven progress rail with section markers and a live percentage readout.
- **Motion with intent** — Lenis smooth scrolling, IntersectionObserver reveals, accordion rows, and a bouncing "Pantomima Full" footer. Everything respects `prefers-reduced-motion`.
- **Dual theme + full i18n** — light/dark and ES/EN persisted in `localStorage`, with `Intl`-formatted dates and durations.
- **Accessible by default** — semantic landmarks, `aria-label`s on every icon-only control, visible focus rings, `Escape` to close the tooltip, reduced-motion support, and no layout shift on hover.

---

## 🧱 Tech stack

| Layer      | Choice                                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------ |
| Framework  | **Angular 22** — standalone components, signals, `@if` / `@for`, `OnPush`                                    |
| Rendering  | **SSR + prerender + hydration**, zoneless change detection                                                   |
| Data       | `httpResource`, GitHub Search API, [github-contributions-api](https://github-contributions-api.jogruber.de/) |
| Styling    | **Tailwind CSS 4** + a hand-authored component layer and design tokens                                       |
| Typography | Self-hosted **Anton** (inlined for the first paint), **Archivo** and **Victor Mono** (preloaded)             |
| Motion     | Lenis + IntersectionObserver + CSS transitions                                                               |
| i18n       | `@ngx-translate/core` with runtime ES/EN switching                                                           |
| Tooling    | ESLint, Prettier, Angular CLI + Bun/npm                                                                      |
| Hosting    | Vercel                                                                                                       |

---

## 🚀 Getting started

### Prerequisites

- **Node.js** 20.19+, 22.12+, or 24 LTS — or **Bun** 1.2+
- A package manager of your choice (`bun` recommended)

### Install

```bash
git clone https://github.com/endermejia/angular-portfolio-ssr-zoneless.git
cd angular-portfolio-ssr-zoneless

bun install
# or: npm install
```

### Development server

```bash
bun start
# or: npm start
```

Open <http://localhost:4200/>.

`start` runs with HMR disabled so lazy `@defer` blocks behave like production. If you prefer HMR:

```bash
bun run start:hmr
```

### Production build & local SSR

```bash
bun run build
bun run serve:ssr:angular22
```

Build artifacts land in `dist/angular22`.

The local SSR server listens on <http://localhost:4000>. Override the port with `PORT=4314 bun run serve:ssr:angular22`. If you access it through a LAN IP or another hostname, allow it with `SSR_ALLOWED_HOSTS=192.168.1.50,my-host.local`. On Vercel the app uses the exported Fetch handler instead of opening a listener.

### Scripts

| Script                | Description                     |
| --------------------- | ------------------------------- |
| `start`               | Dev server, no HMR              |
| `start:hmr`           | Dev server with HMR             |
| `build`               | Production SSR build            |
| `watch`               | Development build in watch mode |
| `serve:ssr:angular22` | Serve the production SSR bundle |
| `lint` / `lint:fix`   | ESLint                          |
| `format`              | Prettier                        |
| `test`                | Unit tests                      |

---

## 🗂 Project structure

```
src/
├── components/
│   ├── home/              # Page shell: hero, experience, projects, certifications, contact
│   ├── github-graph/      # Contribution calendar + commit tooltip
│   ├── scroll-telemetry/  # Fixed progress rail and section readout
│   └── footer-stage/      # Live clock, socials, "2©26" signature
├── directives/
│   └── scroll-reveal.directive.ts
├── services/
│   ├── global-data.ts     # Language/theme state, links, navigation
│   ├── local-storage.ts
│   ├── smooth-scroll.ts   # Lenis integration + section tracking
│   └── index.ts
├── styles.css             # Design tokens + component layer
├── index.html
└── server.ts
public/
├── i18n/{es,en}.json
└── avatar.webp
docs/screenshots/          # README media
```

---

## 🎨 Customize

1. **Colors, type and spacing** — edit the tokens in `src/styles.css`:
   ```css
   :root {
     --paper: #ffffff;
     --ink: #000000;
     --solar: #e90464;
     --font-display: "Anton", ...;
   }
   [theme="dark"] { ... } /* one token swap flips the whole site */
   ```
2. **Content** — experience, certifications, projects and social links live as signals in `src/components/home/home.ts`. The GitHub username is the `user` input in `src/components/home/home.html`:
   ```html
   <app-github-graph user="endermejia" />
   ```
3. **Copy & translations** — `public/i18n/es.json` and `public/i18n/en.json`.
4. **Avatar** — replace `public/avatar.webp`.
5. **Project links** — each project's `siteUrl` (iframe preview) and `repoUrl` are declared alongside its tags and translation key.

---

## ☁️ Deploy to Vercel

The repo is pre-configured for Angular SSR on Vercel:

1. Import the GitHub repository into Vercel.
2. Framework preset: **Angular**.
3. Build command: `npm run build` (or `bun run build`) — output is handled by the Angular SSR setup.
4. Deploy. SSR and prerendered routes are served automatically.

---

## 🔍 Implementation notes

### Server-side rendering

The app prerenders the static shell and hydrates in the browser. Requests that need `window`/`document` (Lenis, `IntersectionObserver`, GitHub data) are started only after render or guarded with `isPlatformBrowser`, so SSR output stays clean.

### First paint & fonts

- All fonts are **self-hosted** (no Google Fonts request chain). Anton's latin subset is inlined in `src/anton-inline.css` so the hero never swaps fonts after the first paint; Archivo and Victor Mono are preloaded from `public/fonts/`.
- The main stylesheet is a single render-blocking `<link>` (`inlineCritical: false` in `angular.json`). For this size of CSS it is cheaper than an async full stylesheet plus incomplete critical CSS, and it removes the flash of partially styled content.
- The persisted theme and language are applied by a tiny inline script before the first paint, so a dark-mode visitor never sees a white flash.

### GitHub data

- Contributions come from the public **github-contributions-api** and are requested once the component is visible in the browser.
- Daily commits use the **GitHub Search API**, triggered only 350 ms after hovering a day, and cached per date so revisiting a day never refetches.
- Non-GitHub API rate limits are handled gracefully with inline error/empty states.

### Smooth scroll

Lenis is loaded lazily and skipped entirely when `prefers-reduced-motion: reduce` is set. Nested scrollers (the contribution graph and project chip row) opt out with `data-lenis-prevent`.

### Accessibility

- Contribution cells are real buttons inside a `role="grid"`, operable with keyboard focus.
- The tooltip closes on `Escape`, outside pointer-down, scroll, and blur.
- Fixed-position UI (tooltip, rail) never contributes to document height: hover tooltips are intentionally excluded from layout so the page scroll cannot jump.

---

<div align="center">

**Built with care by [Gabriel Mejía](https://www.gabrimejia.com/home)**

[GitHub](https://github.com/endermejia) · [LinkedIn](https://www.linkedin.com/in/gabrimejia/) · [Instagram](https://www.instagram.com/gabri.mejia/)

If you like the project, a ⭐ helps a lot.

</div>
