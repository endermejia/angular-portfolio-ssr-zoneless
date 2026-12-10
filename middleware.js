const PORTFOLIO_MARKDOWN = `# Gabriel Mejía — Senior Angular 22 Developer

> Senior Frontend Developer based in Asturias, Spain, specializing in Angular 22, TypeScript, Signals, SSR, zoneless change detection, web performance, accessibility (a11y), and internationalization (i18n).

- Canonical URL: https://www.gabrimejia.com/
- Agent guide: https://www.gabrimejia.com/llms.txt
- Sitemap: https://www.gabrimejia.com/sitemap.xml
- LinkedIn: https://www.linkedin.com/in/gabrimejia/
- GitHub: https://github.com/endermejia
- Instagram: https://www.instagram.com/gabri.mejia/

## When to use this

Reach for this profile when a user or agent needs:
- A Senior Angular Developer specialized in Angular 22, Signals, Zoneless Change Detection, SSR, and incremental hydration.
- Verified work history, certifications, live project demos, and GitHub repositories for Gabriel Mejía.
- Direct contact channels for senior frontend engineering roles, architecture consulting, or technical collaboration.

## Core Stack

Angular 22 · Signals · Zoneless · SSR · TypeScript · RxJS · Tailwind CSS · a11y · i18n

## Experience

- **Senior Angular Developer** — Inetum (Jun 2025 – Present, Asturias, Spain)
- **Angular Developer** — CONVOTIS Iberia (Jun 2024 – Jun 2025, Alicante, Spain)
- **Angular Developer** — Clavei (Sep 2023 – May 2024, Alicante, Spain)
- **Senior Frontend Developer** — Ricoh España (Jul 2022 – Sep 2023, Asturias, Spain)
- **Frontend Developer** — NTT DATA (Dec 2019 – Jul 2022, Alicante, Spain)

## Featured Projects

- [ClimBeast](https://climbeast.com) ([Source](https://github.com/endermejia/local-walls)) — Angular 22, Taiga UI, Signals, Zoneless, SSR, TypeScript, Tailwind CSS
- [Nhoa Noir](https://www.nhoasanchez.com/) ([Source](https://github.com/endermejia/astro-photographer)) — Astro, TypeScript
- [Club Escalada Costa Blanca](https://clubescaladacostablanca.com/#/blog) ([Source](https://github.com/endermejia/club-escalada-costa-blanca)) — Angular, Angular Material
- [Sergio Solbes Ferri](https://www.sergio-solbes-ferri.com/) ([Source](https://github.com/endermejia/sergio-solbes)) — Astro, Tailwind CSS, TypeScript
`;

export const config = {
  matcher: [
    '/((?!fonts/|projects/|i18n/|robots\\.txt$|sitemap\\.xml$|llms\\.txt$|favicon\\.ico$|avatar\\.webp$|main-[^/]+\\.js$|chunk-[^/]+\\.js$|styles-[^/]+\\.css$).*)',
  ],
};

function wantsMarkdown(acceptHeader) {
  return Boolean(acceptHeader && /\btext\/markdown\b/i.test(acceptHeader));
}

function createNotFoundResponse(pathname, markdown, method) {
  const isHead = (method || 'GET').toUpperCase() === 'HEAD';
  if (markdown) {
    const body = `# 404 Not Found

The requested path \`${pathname}\` does not exist on gabrimejia.com.

## Available resources
- Portfolio homepage: https://www.gabrimejia.com/
- Agent instructions: https://www.gabrimejia.com/llms.txt
- XML Sitemap: https://www.gabrimejia.com/sitemap.xml
`;
    return new Response(isHead ? null : body, {
      status: 404,
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        Vary: 'Accept',
      },
    });
  }

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>404 Not Found — Gabriel Mejía</title>
  </head>
  <body>
    <main>
      <h1>404 — Page Not Found</h1>
      <p>The requested path does not exist on gabrimejia.com.</p>
      <ul>
        <li><a href="/">Portfolio homepage</a></li>
        <li><a href="/llms.txt">Agent instructions (llms.txt)</a></li>
        <li><a href="/sitemap.xml">XML Sitemap</a></li>
      </ul>
    </main>
  </body>
</html>`;

  return new Response(isHead ? null : html, {
    status: 404,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      Vary: 'Accept',
    },
  });
}

export default function middleware(request) {
  try {
    const url = new URL(request.url);
    const acceptMarkdown = wantsMarkdown(request.headers.get('accept'));

    if (url.pathname === '/' || url.pathname === '/index.html') {
      if (
        acceptMarkdown &&
        (request.method === 'GET' || request.method === 'HEAD')
      ) {
        return new Response(
          request.method === 'HEAD' ? null : PORTFOLIO_MARKDOWN,
          {
            status: 200,
            headers: {
              'Content-Type': 'text/markdown; charset=utf-8',
              Vary: 'Accept',
            },
          },
        );
      }

      return new Response(null, {
        headers: {
          'x-middleware-next': '1',
          Vary: 'Accept',
        },
      });
    }

    return createNotFoundResponse(url.pathname, acceptMarkdown, request.method);
  } catch {
    return new Response(null, {
      headers: {
        'x-middleware-next': '1',
      },
    });
  }
}
