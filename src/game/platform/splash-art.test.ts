import { beforeEach, describe, expect, it, vi } from 'vitest';
import { applyBackdrop, loadSplashIndex, resetSplashIndexCache, splashPath, STAGE_ELEMENT_LIST, splashUrl, TITLE_PATH, type FetchLike } from './splash-art';

const fakeNode = () => {
  const props = new Map<string, string>();
  return { props, style: { setProperty: (k: string, v: string) => { props.set(k, v); } }, dataset: {} as Record<string, string | undefined> };
};
const INDEX = { plate: { fire: 'img/splash/plate-fire.webp' } };
const okFetch = (): FetchLike => vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve(INDEX) }));

beforeEach(() => { resetSplashIndexCache(); });

describe('splash-art', () => {
  it('prefers the splash cell, then falls back to the arena art', () => {
    expect(splashPath(INDEX, 'plate', 'fire')).toBe('img/splash/plate-fire.webp');
    expect(splashPath(INDEX, 'plate', 'earth')).toBe('img/arena-art/arena-earth.webp');
    expect(splashPath(INDEX, 'team', 'air')).toBe('img/arena-art/arena-air.webp');
    expect(splashPath({}, 'win', 'water')).toBe('img/arena-art/arena-water.webp');
  });
  it('has no art for void or unknown elements, and the title is fixed', () => {
    expect(splashPath(INDEX, 'plate', 'void')).toBeUndefined();
    expect(splashPath(INDEX, 'help', 'nope')).toBeUndefined();
    expect(splashPath({}, 'title', 'void')).toBe(TITLE_PATH);
  });
  it('builds URLs under the base', () => {
    expect(splashUrl(INDEX, '/tamingTheElements/', 'plate', 'fire')).toBe('/tamingTheElements/assets/img/splash/plate-fire.webp');
    expect(splashUrl(INDEX, '/', 'plate', 'void')).toBeUndefined();
  });
  it('fetches the index once under the base', async () => {
    const f = okFetch();
    const [a, b] = await Promise.all([loadSplashIndex('/b/', f), loadSplashIndex('/b/', f)]);
    expect(a).toBe(b);
    expect(f).toHaveBeenCalledTimes(1);
    expect(f).toHaveBeenCalledWith('/b/assets/img/splash/splash.json');
  });
  it('resolves to an empty index on fetch failure, bad status or bad body', async () => {
    expect(await loadSplashIndex('/', () => Promise.reject(new Error('net')))).toEqual({});
    resetSplashIndexCache();
    expect(await loadSplashIndex('/', () => Promise.resolve({ ok: false, json: () => Promise.resolve(INDEX) }))).toEqual({});
    resetSplashIndexCache();
    expect(await loadSplashIndex('/', () => Promise.resolve({ ok: true, json: () => Promise.resolve([1]) }))).toEqual({});
    resetSplashIndexCache();
    const f: FetchLike = () => Promise.reject(new Error('net'));
    const node = fakeNode();
    await applyBackdrop(node, 'plate', 'fire', '/', f);
    expect(node.props.get('--splash-bg')).toBe('url("/assets/img/arena-art/arena-fire.webp")');
  });
  it('retries after a failed fetch, then caches the success', async () => {
    expect(await loadSplashIndex('/', () => Promise.reject(new Error('net')))).toEqual({});
    const bad = vi.fn(() => Promise.resolve({ ok: false, json: () => Promise.resolve(INDEX) }));
    expect(await loadSplashIndex('/', bad)).toEqual({});
    const f = okFetch();
    expect(await loadSplashIndex('/', f)).toEqual(INDEX);
    expect(await loadSplashIndex('/', f)).toEqual(INDEX);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('applyBackdrop sets the property and data-splash, and skips void', async () => {
    const f = okFetch();
    const node = fakeNode();
    await applyBackdrop(node, 'plate', 'fire', '/', f);
    expect(node.props.get('--splash-bg')).toBe('url("/assets/img/splash/plate-fire.webp")');
    expect(node.dataset['splash']).toBe('plate');
    const v = fakeNode();
    await applyBackdrop(v, 'plate', 'void', '/', f);
    expect(v.dataset['splash']).toBeUndefined();
  });
  it('a JSON null body is an empty index, not a crash', async () => {
    expect(await loadSplashIndex('/', () => Promise.resolve({ ok: true, json: () => Promise.resolve(null) }))).toEqual({});
    expect(splashPath(await loadSplashIndex('/', okFetch()), 'plate', 'fire')).toBe('img/arena-art/arena-fire.webp');
  });
  it('a stale failed fetch does not evict a newer cached index', async () => {
    let failOld: (e: Error) => void = () => undefined;
    const old = loadSplashIndex('/', () => new Promise((_, rej) => { failOld = rej; }));
    resetSplashIndexCache();
    const f = okFetch();
    await loadSplashIndex('/', f);
    failOld(new Error('late'));
    expect(await old).toEqual({});
    await loadSplashIndex('/', f);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('lists the stage elements in fixed UI order', () => {
    expect(STAGE_ELEMENT_LIST).toEqual(['fire', 'water', 'earth', 'air']);
  });
});
