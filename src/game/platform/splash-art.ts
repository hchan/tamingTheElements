// Splash/arena art lookup (idea split-splash-screens, S1). Pure browser glue: no Phaser, no core values, no src/ui imports.
// Art cells are approved one by one, so the grid is sparse: every lookup falls back per cell to arena-<element>.webp.
export type SplashSlot = 'plate' | 'team' | 'win' | 'lose' | 'help' | 'title' | 'online' | 'settings' | 'credits' | 'hero' | 'loading' | 'vs' | 'intro';
export type SplashElement = 'fire' | 'water' | 'earth' | 'air';
/** splash.json shape: slot -> element -> path relative to `assets/` (written only by the art integrate tool). */
export type SplashIndex = Readonly<Partial<Record<SplashSlot, Readonly<Partial<Record<string, string>>>>>>;
/** Structural subset of an element, so this leaf needs no DOM lib. */
export interface BackdropNode { readonly style: { setProperty(name: string, value: string): void }; readonly dataset: Record<string, string | undefined> }
export type FetchLike = (url: string) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

const SPLASH_INDEX_PATH = 'assets/img/splash/splash.json';
export const TITLE_PATH = 'img/arena-art/splash.webp';
/** The four stage elements in fixed UI order; shared by Help, Versus and the guide (ui may import game/platform only). */
export const STAGE_ELEMENT_LIST: readonly SplashElement[] = ['fire', 'water', 'earth', 'air'];
const ELEMENTS: readonly string[] = STAGE_ELEMENT_LIST;

export const arenaPath = (element: SplashElement): string => `img/arena-art/arena-${element}.webp`;

let cached: Promise<SplashIndex> | undefined;

/** Fetch splash.json once (cached promise). Any failure resolves to an empty index, so callers fall back to arena art; a failed fetch (network error or bad status) is not cached, so the next call retries. */
export function loadSplashIndex(base: string, fetchFn: FetchLike = (u) => fetch(u)): Promise<SplashIndex> {
  if (cached !== undefined) return cached;
  const forget = (): SplashIndex => { if (cached === p) cached = undefined; return {}; };
  const p: Promise<SplashIndex> = fetchFn(`${base}${SPLASH_INDEX_PATH}`)
    .then((r): Promise<unknown> => (r.ok ? r.json() : Promise.reject(new Error('splash index status'))))
    .then((j): SplashIndex => (j !== null && typeof j === 'object' && !Array.isArray(j) ? (j as SplashIndex) : {}))
    .catch(forget);
  cached = p;
  return p;
}

/** Test hook: forget the cached index. */
export function resetSplashIndexCache(): void { cached = undefined; }

/** Path under `assets/` for a slot and element: the splash cell, else arena-<element>, else undefined ('void' or unknown). */
export function splashPath(index: SplashIndex, slot: SplashSlot, element: string): string | undefined {
  if (slot === 'title') return TITLE_PATH;
  if (!ELEMENTS.includes(element)) return undefined;
  return index[slot]?.[element] ?? arenaPath(element as SplashElement);
}

/** Full URL (under the base) for a slot and element, or undefined. */
export function splashUrl(index: SplashIndex, base: string, slot: SplashSlot, element: string): string | undefined {
  const p = splashPath(index, slot, element);
  return p === undefined ? undefined : `${base}assets/${p}`;
}

/** Decoration only, never blocks render: once the index resolves, sets `--splash-bg` and `data-splash` on the node. */
export function applyBackdrop(
  node: BackdropNode, slot: SplashSlot, element: string,
  base: string = import.meta.env.BASE_URL, fetchFn?: FetchLike,
): Promise<void> {
  return loadSplashIndex(base, fetchFn).then((index) => {
    const url = splashUrl(index, base, slot, element);
    if (url === undefined) return;
    node.style.setProperty('--splash-bg', `url("${url}")`);
    node.dataset.splash = slot;
  });
}
