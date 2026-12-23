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

/** Pure: flatten the manifest into an ordered, deduplicated load list (ogg only for now); `audio: false` leaves the sounds out, `arenaOnly` the map portraits. */
export function manifestToLoadList(base: string, m: ManifestShape = manifest, audio = true, arenaOnly = false): LoadEntry[] {
  const out: LoadEntry[] = [];
  const seen = new Set<string>();
  const add = (kind: LoadKind, key: string, url: string): void => {
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ kind, key, url: join(base, url) });
  };
  for (const [k, v] of Object.entries(m.sprites)) add('image', `sprite:${k}`, v.url);
  for (const [k, v] of Object.entries(m.mapSprites)) if (!(arenaOnly && k.endsWith('Large'))) add('image', `map:${k}`, v.url);
  for (const [k, v] of Object.entries(m.backgrounds)) add('image', `bg:${k}`, v.url);
  if (audio) for (const s of m.sounds) add('audio', `snd:${s.id}`, s.url);
  return out;
}
