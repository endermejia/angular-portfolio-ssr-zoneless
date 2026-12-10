import { fileURLToPath } from 'node:url';
import {
  AngularAppEngine,
  createRequestHandler,
  ɵsetAngularAppEngineManifest,
  ɵsetAngularAppManifest,
} from '@angular/ssr';
import {
  AngularNodeAppEngine,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';

// The Angular build generates the manifests next to server.mjs. They must be
// registered before creating either engine (Fetch or Node).
let manifests: Promise<void> | undefined;
let webEngine: AngularAppEngine | undefined;
let nodeEngine: AngularNodeAppEngine | undefined;

function loadManifests(): Promise<void> {
  manifests ??= (async () => {
    try {
      const appManifest = (await import('./angular-app-manifest.mjs')).default;
      const engineManifest = (await import('./angular-app-engine-manifest.mjs'))
        .default;
      ɵsetAngularAppManifest(
        appManifest as Parameters<typeof ɵsetAngularAppManifest>[0],
      );
      ɵsetAngularAppEngineManifest(
        engineManifest as Parameters<typeof ɵsetAngularAppEngineManifest>[0],
      );
    } catch {
      // Ignore if not present in certain environments (e.g. dev server)
    }
  })();
  return manifests;
}

async function getWebEngine(): Promise<AngularAppEngine> {
  await loadManifests();
  webEngine ??= new AngularAppEngine();
  return webEngine;
}

async function getNodeEngine(): Promise<AngularNodeAppEngine> {
  await loadManifests();
  if (!nodeEngine) {
    const allowedHosts = process.env['SSR_ALLOWED_HOSTS']
      ?.split(',')
      .map((host) => host.trim())
      .filter(Boolean);
    nodeEngine = new AngularNodeAppEngine({
      allowedHosts: allowedHosts?.length
        ? allowedHosts
        : ['localhost', '127.0.0.1'],
    });
  }
  return nodeEngine;
}

const PORTFOLIO_MARKDOWN = `# Gabriel Mejía — Senior Angular 22 Developer

> Senior Frontend Developer based in Asturias, Spain, specializing in Angular 22, TypeScript, Signals, SSR, zoneless change detection, web performance, accessibility (a11y), and internationalization (i18n).

- Canonical URL: https://www.gabrimejia.com/
- Agent guide: https://www.gabrimejia.com/llms.txt
- Sitemap: https://www.gabrimejia.com/sitemap.xml
- LinkedIn: https://www.linkedin.com/in/gabrimejia/
- GitHub: https://github.com/endermejia
- Instagram: https://www.instagram.com/gabri.mejia/

## Core Stack
Angular 22 · Signals · Zoneless · SSR · TypeScript · RxJS · Tailwind CSS · a11y · i18n

## Experience
- **Senior Angular Developer** — Inetum (Jun 2025 – Present, Asturias, Spain)
- **Angular Developer** — CONVOTIS Iberia (Jun 2024 – Jun 2025, Alicante, Spain)
- **Angular Developer** — Clavei (Sep 2023 – May 2024, Alicante, Spain)
- **Senior Frontend Developer** — Ricoh España (Jul 2022 – Sep 2023, Asturias, Spain)
- **Frontend Developer** — NTT DATA (Dec 2019 – Jul 2022, Alicante, Spain)

## Featured Projects
- [ClimBeast](https://climbeast.com) — Angular 22, Taiga UI, Signals, Zoneless, SSR, TypeScript, Tailwind CSS
- [Nhoa Noir](https://www.nhoasanchez.com/) — Astro, TypeScript
- [Club Escalada Costa Blanca](https://clubescaladacostablanca.com/#/blog) — Angular, Angular Material
- [Sergio Solbes Ferri](https://www.sergio-solbes-ferri.com/) — Astro, Tailwind CSS, TypeScript
`;

function wantsMarkdown(acceptHeader: string | null | undefined): boolean {
  return Boolean(acceptHeader && /\btext\/markdown\b/i.test(acceptHeader));
}

function appendVaryAccept(headers: Headers): void {
  const current = headers.get('vary');
  if (!current) {
    headers.set('Vary', 'Accept');
  } else if (!/\baccept\b/i.test(current)) {
    headers.set('Vary', `${current}, Accept`);
  }
}

function createNotFoundResponse(pathname: string, markdown: boolean): Response {
  if (markdown) {
    const body = `# 404 Not Found

The requested path \`${pathname}\` does not exist on gabrimejia.com.

## Available resources
- Portfolio homepage: https://www.gabrimejia.com/
- Agent instructions: https://www.gabrimejia.com/llms.txt
- XML Sitemap: https://www.gabrimejia.com/sitemap.xml
`;
    return new Response(body, {
      status: 404,
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        Vary: 'Accept',
      },
    });
  }
  return new Response('Not found', {
    status: 404,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      Vary: 'Accept',
    },
  });
}

export async function appEngineHandler(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const acceptMarkdown = wantsMarkdown(request.headers.get('accept'));

  if (
    acceptMarkdown &&
    (request.method === 'GET' || request.method === 'HEAD') &&
    url.pathname === '/'
  ) {
    return new Response(request.method === 'HEAD' ? null : PORTFOLIO_MARKDOWN, {
      status: 200,
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        Vary: 'Accept',
      },
    });
  }

  const engine = await getWebEngine();
  const result = await engine.handle(request);
  if (!result) {
    return createNotFoundResponse(url.pathname, acceptMarkdown);
  }

  const headers = new Headers(result.headers);
  appendVaryAccept(headers);
  return new Response(result.body, {
    status: result.status,
    statusText: result.statusText,
    headers,
  });
}

/**
 * The Fetch handler used by Vercel and by the Angular CLI.
 */
export const reqHandler = createRequestHandler(appEngineHandler);

async function startServer(): Promise<void> {
  const [{ default: express }] = await Promise.all([import('express')]);
  const app = express();
  const browserDir = fileURLToPath(new URL('../browser/', import.meta.url));

  app.use(
    express.static(browserDir, {
      maxAge: '1y',
      setHeaders: (res, filePath) => {
        // HTML and translations must revalidate; hashed assets can be cached.
        if (filePath.endsWith('.html') || filePath.endsWith('.json')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    }),
  );

  app.use(async (req, res, next) => {
    try {
      const engine = await getNodeEngine();
      const response = await engine.handle(req);
      if (response) {
        await writeResponseToNodeResponse(response, res);
      } else {
        next();
      }
    } catch (error) {
      next(error);
    }
  });

  const port = Number(process.env['PORT'] ?? 4000);
  app.listen(port, () => {
    console.log(`SSR server listening on http://localhost:${port}`);
  });
}

if (isMainModule(import.meta.url)) {
  void startServer();
}
