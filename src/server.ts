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

export async function appEngineHandler(request: Request): Promise<Response> {
  const engine = await getWebEngine();
  const result = await engine.handle(request);
  return result || new Response('Not found', { status: 404 });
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
