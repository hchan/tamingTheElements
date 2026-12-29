import manifest from './manifest.generated.json';
import { ffSet } from '../platform/ff-list';

type LoadKind = 'image' | 'audio';

interface LoadEntry {
  readonly kind: LoadKind;
  /** Phaser cache key, namespaced by kind: `sprite:`, `map:`, `bg:`, `snd:`. */
  readonly key: string;
  /** Final URL including the base prefix. */
  readonly url: string;
}

interface ManifestShape {
  readonly sprites: Readonly<Record<string, { readonly url: string }>>;
  readonly mapSprites: Readonly<Record<string, { readonly url: string }>>;
  readonly backgrounds: Readonly<Record<string, { readonly url: string }>>;
  readonly sounds: readonly { readonly id: string; readonly url: string }[];
}

/** Manifest URLs are relative to `assets/`; `base` is Vite's BASE_URL (e.g. "/" or "/repo/"). */
function join(base: string, url: string): string {
  const b = base.endsWith('/') ? base : `${base}/`;
  return `${b}assets/${url}`;
}

/**
 * Dev and test builds only: Preload skips the 35 sound files (the last assets to finish, about 0.2-0.4 s of an e2e arena boot) unless the
 * URL opts in with `?ff=audio`. Production always loads them. Pure: takes the build gate and the query as arguments.
 */
export const loadAudioFor = (testBuild: boolean, search: string): boolean => !testBuild || ffSet(search).has('audio');

/**
 * Dev and test builds only: a URL that boots straight into a match (`?ff=arenaDemo`, `?ff=play`, `?hero=`, `?foe=`) skips the packs the
 * arena never draws (the `map:*Large` portraits, about half of img/map: only DOM screens and the KO collapse use them, and the collapse
 * loads its own file). Cinematic and board boots, and `?ff=allpacks`, keep the full list. Production always loads everything.
 */
export const arenaPacksOnly = (testBuild: boolean, search: string): boolean => {
  if (!testBuild) return false;
  const ff = ffSet(search);
  if (ff.has('allpacks') || ff.has('cinematicDemo') || ff.has('boardDemo')) return false;
  const q = new URLSearchParams(search);
  return ff.has('arenaDemo') || ff.has('play') || q.has('hero') || q.has('foe');
};

/**
 * Test-build arena boots skip these `sprite:*` images: the 2.4 MB `victory`, the 1 MB cinematic-only `pria` and the four element corner
 * art, none of which a match draws (the results screens are DOM and fetch their own victory still on demand; cinematics are not an
 * arena-only boot, see `arenaPacksOnly`).
 */
export const ARENA_SKIPPED_SPRITES: ReadonlySet<string> = new Set(['victory', 'pria', 'airCorner', 'earthCorner', 'fireCorner', 'waterCorner']);

/**
 * Dev and test builds only: every boot (menu click or straight-to-match URL) leaves out the art no Phaser scene draws at boot: the `map:*Large`
 * portraits (DOM screens fetch them by URL) and `ARENA_SKIPPED_SPRITES`. The Cinematic scene loads its own `pria` on demand (`lazyCinematicSprites`),
 * so every screen still renders real art. `?ff=allpacks` and production keep the full list.
 */
export const deferUnusedArt = (testBuild: boolean, search: string): boolean => testBuild && !ffSet(search).has('allpacks');

/** The deferred sprites the Cinematic scene still draws (`scripts/*` use `pria`); it loads them on demand when they are missing. */
export const LAZY_CINEMATIC_SPRITES: readonly string[] = ['pria'];

/** Pure: the `[key, url]` of a deferred manifest sprite, for an on-demand `load.image`. */
export function spriteEntry(base: string, id: string, m: ManifestShape = manifest): { readonly key: string; readonly url: string } | undefined {
  const v = m.sprites[id];
  return v ? { key: `sprite:${id}`, url: join(base, v.url) } : undefined;
}

/** A sound's address and its AAC twin (tools/assets/snd-m4a.sh): Safari before 18.4 cannot play Ogg. Phaser takes the first it can. */
export const soundUrls = (url: string): string[] => [url, url.replace(/\.ogg$/, '.m4a')];

/** Pure: flatten the manifest into an ordered, deduplicated load list (sounds by their ogg address, see `soundUrls`); `audio: false` leaves the sounds out, `arenaOnly` or `deferArt` the map portraits and `ARENA_SKIPPED_SPRITES`. */
export function manifestToLoadList(base: string, m: ManifestShape = manifest, audio = true, arenaOnly = false, deferArt = false): LoadEntry[] {
  const out: LoadEntry[] = [];
  const seen = new Set<string>();
  const add = (kind: LoadKind, key: string, url: string): void => {
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ kind, key, url: join(base, url) });
  };
  for (const [k, v] of Object.entries(m.sprites)) if (!((arenaOnly || deferArt) && ARENA_SKIPPED_SPRITES.has(k))) add('image', `sprite:${k}`, v.url);
  for (const [k, v] of Object.entries(m.mapSprites)) if (!((arenaOnly || deferArt) && k.endsWith('Large'))) add('image', `map:${k}`, v.url);
  for (const [k, v] of Object.entries(m.backgrounds)) add('image', `bg:${k}`, v.url);
  if (audio) for (const s of m.sounds) add('audio', `snd:${s.id}`, s.url);
  return out;
}
