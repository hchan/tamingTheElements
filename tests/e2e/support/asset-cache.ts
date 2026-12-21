import type { BrowserContext, Route } from '@playwright/test';

/** One cached response. */
interface Cached {
  readonly status: number;
  readonly headers: Record<string, string>;
  readonly body: Buffer;
}

/**
 * Worker-scoped in-memory cache of built static assets. Each test gets a fresh browser context with an empty HTTP cache, so
 * without this every test refetches the whole manifest (about 38 MB) from `vite preview`. Module state is per worker process.
 * Opt out with `TTE_E2E_ASSET_CACHE=0`.
 */
const cache = new Map<string, Cached>();

export const assetCacheEnabled = (env: NodeJS.ProcessEnv = process.env): boolean => env['TTE_E2E_ASSET_CACHE'] !== '0';

/** Static assets under /assets/ only: never html, never the app JS entry. A query string means a spec-specific URL, so it is skipped. */
export const isCacheableAsset = (url: string): boolean => {
  const u = new URL(url);
  return u.search === '' && /\/assets\/.+\.(png|jpe?g|webp|gif|json|ogg|mp3|wav|m4a|woff2?|ttf|atlas|svg)$/i.test(u.pathname);
};

async function serve(route: Route): Promise<void> {
  const req = route.request();
  const url = req.url();
  if (req.method() !== 'GET' || !isCacheableAsset(url)) {
    await route.fallback();
    return;
  }
  let hit = cache.get(url);
  if (!hit) {
    const res = await route.fetch();
    if (res.status() !== 200) {
      await route.fulfill({ response: res });
      return;
    }
    hit = { status: res.status(), headers: res.headers(), body: await res.body() };
    cache.set(url, hit);
  }
  await route.fulfill({ status: hit.status, headers: hit.headers, body: hit.body });
}

/** A page that closes mid-fetch ends the route with an error; that is the test ending, never a failure of the cache. */
async function handle(route: Route): Promise<void> {
  try {
    await serve(route);
  } catch {
    /* test ended or response disposed */
  }
}

/** Installs the cache on `context`. Registered first, so a spec's own later `page.route` / `context.route` wins (Playwright runs the latest route first). */
export async function installAssetCache(context: BrowserContext): Promise<void> {
  if (!assetCacheEnabled()) return;
  await context.route('**/assets/**', handle);
}
