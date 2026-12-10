import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import proxy, { wantsMarkdown } from './proxy';

describe('Vercel Routing Middleware (proxy.ts)', () => {
  test('detects text/markdown in Accept header', () => {
    expect(wantsMarkdown('text/markdown')).toBe(true);
    expect(wantsMarkdown('text/markdown, text/html;q=0.9')).toBe(true);
    expect(wantsMarkdown('text/html,application/xhtml+xml')).toBe(false);
    expect(wantsMarkdown('*/*')).toBe(false);
    expect(wantsMarkdown(null)).toBe(false);
  });

  test('serves Markdown with Vary: Accept on GET / when Accept: text/markdown', async () => {
    const res = proxy(
      new Request('https://www.gabrimejia.com/', {
        headers: { Accept: 'text/markdown' },
      }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/markdown');
    expect(res.headers.get('vary')).toBe('Accept');
    const body = await res.text();
    expect(body).toContain('# Gabriel Mejía');
    expect(body).toContain('## When to use this');
    expect(body).toContain('https://www.gabrimejia.com/llms.txt');
  });

  test('passes through HTML with Vary: Accept on GET / when Accept: text/html', () => {
    const res = proxy(
      new Request('https://www.gabrimejia.com/', {
        headers: { Accept: 'text/html' },
      }),
    );
    expect(res.headers.get('x-middleware-next')).toBe('1');
    expect(res.headers.get('vary')).toBe('Accept');
  });

  test('returns real HTTP 404 with Markdown body for unknown paths when Accept: text/markdown', async () => {
    const res = proxy(
      new Request('https://www.gabrimejia.com/some-path-that-does-not-exist', {
        headers: { Accept: 'text/markdown' },
      }),
    );
    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toContain('text/markdown');
    expect(res.headers.get('vary')).toBe('Accept');
    const body = await res.text();
    expect(body.length).toBeGreaterThanOrEqual(20);
    expect(body).toContain('/llms.txt');
    expect(body).toContain('/sitemap.xml');
  });

  test('returns real HTTP 404 with HTML body for unknown paths when Accept: text/html', async () => {
    const res = proxy(
      new Request('https://www.gabrimejia.com/does-not-exist', {
        headers: { Accept: 'text/html' },
      }),
    );
    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toContain('text/html');
    expect(res.headers.get('vary')).toBe('Accept');
    const body = await res.text();
    expect(body).toContain('404');
  });
});

describe('Machine-readable SEO & agent files', () => {
  test('src/index.html contains valid JSON-LD graph and canonical/og metadata', () => {
    const html = readFileSync('src/index.html', 'utf8');
    expect(html).toContain('<link rel="canonical" href="https://www.gabrimejia.com/"');
    expect(html).toContain('property="og:image"');
    expect(html).toContain('property="og:type"');

    const match = html.match(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
    );
    expect(match).not.toBeNull();
    const jsonLd = JSON.parse(match![1]) as {
      '@graph': { '@type': string }[];
    };
    const types = jsonLd['@graph'].map((n) => n['@type']);
    expect(types).toContain('WebSite');
    expect(types).toContain('ProfilePage');
    expect(types).toContain('Person');
    expect(types).toContain('ItemList');
  });

  test('public/robots.txt, public/sitemap.xml, and public/llms.txt are valid', () => {
    const robots = readFileSync('public/robots.txt', 'utf8');
    expect(robots).toContain('User-agent: *');
    expect(robots).toContain('Allow: /');
    expect(robots).toContain('Sitemap: https://www.gabrimejia.com/sitemap.xml');

    const sitemap = readFileSync('public/sitemap.xml', 'utf8');
    expect(sitemap).toContain('<loc>https://www.gabrimejia.com/</loc>');
    expect(sitemap).toContain('<lastmod>');

    const llms = readFileSync('public/llms.txt', 'utf8');
    expect(llms).toContain('## When to use this');
    expect(llms).toContain('https://www.gabrimejia.com/');
  });
});
