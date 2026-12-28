/**
 * Every picture, sound and data file the game asks for is a tracked file at exactly that address. The Mac disk ignores
 * case and the live site does not, so the truth is `git ls-files public`, never existsSync. A new address builder is not
 * found automatically: add its real inputs here.
 * Not covered: the hero panel's ability icons (their own DOM test), the `VITE_SD_ART` showcase cut-outs (build flag, falls
 * back to the original) and the optional `<sprite>Loop` strips.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { posix, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BOARD_ROSTER } from '../../src/core/board/board';
import { ALL_ABILITIES } from '../../src/core/data/abilities-all';
import { CHARACTERS } from '../../src/core/data/characters';
import { ELEMENTS } from '../../src/core/data/elements';
import manifest from '../../src/game/assets/manifest.generated.json';
import sheets from '../../src/game/assets/sheets.generated.json';
import { CUTIN_HEROES, ORIGINAL_CUTIN_HEROES, cutinUrl } from '../../src/game/fx/cutin-gate';
import { RING_ART } from '../../src/game/fx/status-ring-art';
import { AI_ICON_SLOTS, aiIconUrl } from '../../src/game/hud/ability-icon-art';
import { STAGE_ELEMENT_LIST, TITLE_PATH, arenaPath } from '../../src/game/platform/splash-art';
import { SHOWCASE_HEROES } from '../../src/ui/screens/showcase-data';
import { repoRoot as root } from './helpers/repo-root';

interface Entry { readonly url: string; readonly urlLarge?: string }
type Section = Readonly<Record<string, Entry | undefined>>;

const git = (...args: string[]): string[] =>
  execFileSync('git', ['ls-files', ...args], { cwd: root, encoding: 'utf8', timeout: 30_000 }).split('\n').filter(Boolean);
const read = (file: string): string => readFileSync(resolve(root, file), 'utf8');

/** Addresses relative to the site root, as the live server matches them. */
const tracked = new Set(git('public').map((f) => f.slice('public/'.length)));
const missing = (addresses: readonly string[]): string[] => addresses.filter((a) => !tracked.has(a));
const asset = (path: string): string => (path.startsWith('assets/') ? path : `assets/${path}`);

const sprites: Section = manifest.sprites;
const mapSprites: Section = manifest.mapSprites;
const heroes = CHARACTERS.filter((c) => c.id !== 'dummy');

/** In the manifest but never requested: the loader reads `url` only and this entry is not a board hero. */
const NEVER_REQUESTED = new Set(['assets/img/map/priaUnbalancedLarge.png']);

/** A `new Set([...])` of hero names, read from source because its module needs the DOM. */
function heroSet(file: string, name: string): string[] {
  const body = new RegExp(`${name}[^=]*=\\s*new Set\\(\\[([^\\]]*)\\]`).exec(read(file))?.[1] ?? '';
  return [...body.matchAll(/'(\w+)'/g)].map((m) => m[1] ?? '');
}

/** Hero names that have a picture in one folder, from `<dir>/<hero><suffix>`. */
const drawn = (dir: string, suffix: string): string[] =>
  [...tracked].filter((f) => posix.dirname(f) === dir && f.endsWith(suffix)).map((f) => posix.basename(f, suffix)).sort();

describe('every address the game asks for is a tracked file', () => {
  it('manifest pictures and sounds, and the hero sheets', () => {
    const all = [
      ...Object.values(manifest.sprites as Section), ...Object.values(mapSprites), ...Object.values(manifest.backgrounds as Section),
      ...(manifest.sounds as readonly Entry[]), ...(manifest.sfxSamples as readonly Entry[]), ...(sheets.sheets as readonly Entry[]),
    ].flatMap((e) => [e?.url, e?.urlLarge].filter((u) => u !== undefined));
    expect(all.length).toBeGreaterThan(200);
    expect(missing(all.map(asset)).filter((a) => !NEVER_REQUESTED.has(a))).toEqual([]);
  });

  it('splash pages, title, arenas and tour backdrops', () => {
    const index = JSON.parse(read('public/assets/img/splash/splash.json')) as Record<string, Record<string, string>>;
    const splash = Object.values(index).flatMap((slot) => Object.values(slot));
    expect(splash.length).toBeGreaterThan(20);
    expect(missing([
      'assets/img/splash/splash.json',
      ...[...splash, TITLE_PATH, ...STAGE_ELEMENT_LIST.map(arenaPath), ...ELEMENTS.map((e) => `img/tour/${e}.webp`)].map(asset),
    ])).toEqual([]);
  });

  it('every hero has a face, a portrait and a board piece', () => {
    expect(heroes.length).toBeGreaterThanOrEqual(24);
    const names = [...new Set([...heroes.map((c) => c.sprite), ...SHOWCASE_HEROES.map((h) => h.sprite)])];
    expect(missing(names.flatMap((s) => [`assets/img/map/${s}.png`, `assets/img/map/${s}Large.png`]))).toEqual([]);
    expect(heroes.filter((c) => !mapSprites[c.sprite]).map((c) => c.id)).toEqual([]);
    // The board shows a two-letter label instead when there is no large picture.
    expect(BOARD_ROSTER.filter((h) => mapSprites[h.id]?.urlLarge === undefined).map((h) => h.id)).toEqual([]);
  });

  it('every ability has a sprite the arena can draw', () => {
    expect(ALL_ABILITIES.filter((a) => !sprites[a.sprite] && !mapSprites[a.sprite]).map((a) => a.sprite)).toEqual([]);
  });

  it('action bar icons, status rings and objective notices', () => {
    const notices = [...read('src/ui/screens/objectives.ts').matchAll(/sprite: '(\w+)'/g)].map((m) => `assets/img/${m[1] ?? ''}.png`);
    expect(notices.length).toBeGreaterThan(0);
    expect(missing([...AI_ICON_SLOTS.map(aiIconUrl), ...Object.values(RING_ART).map((r) => r.url), ...notices])).toEqual([]);
  });

  it('cut-ins, knockout and victory pictures: each listed hero has one, and each one drawn is listed', () => {
    const cutins = [...CUTIN_HEROES, ...ORIGINAL_CUTIN_HEROES].sort();
    expect(missing(cutins.map((h) => cutinUrl('', h).slice(1)))).toEqual([]);
    expect(drawn('assets/img/cutin', '.png')).toEqual(cutins);
    const ko = heroSet('src/game/fx/ko-still.ts', 'KO_STILL_HEROES').sort();
    const victory = heroSet('src/game/fx/victory-still.ts', 'VICTORY_HEROES').sort();
    expect(ko.length).toBeGreaterThan(0);
    expect(victory.length).toBeGreaterThan(0);
    expect(drawn('assets/img/ko', '_ko.png')).toEqual(ko);
    expect(drawn('assets/img/victory', '_victory.png')).toEqual(victory);
  });

  it('addresses written out in stylesheets', () => {
    const asked = git('src', 'public/assets/css', 'index.html').filter((f) => f.endsWith('.css')).flatMap((file) =>
      [...read(file).matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)]
        .map((m) => m[2] ?? '')
        .filter((u) => !u.startsWith('data:') && !u.startsWith('#'))
        .map((u) => (u.startsWith('/') ? u.slice(1) : posix.join(posix.dirname(file).replace(/^public\//, ''), u))));
    expect(asked.length).toBeGreaterThan(5);
    expect(missing(asked)).toEqual([]);
  });

  it('addresses written out in game and menu code and in the page', () => {
    const code = git('src/game', 'src/ui').filter((f) => f.endsWith('.ts') && !/test|\.d\.ts$/.test(f));
    const paths = code.flatMap((f) =>
      [...read(f).replace(/^\s*(\/\/|\*|\/\*).*$/gm, '').matchAll(/(?:assets\/)?img\/[\w\-./]+\.(?:png|webp|jpe?g|svg|json)\b/g)].map((m) => asset(m[0])));
    const styles = code.flatMap((f) => [...read(f).matchAll(/ensureCss\('\w+',\s*'([\w\-.]+)'\)/g)].map((m) => `assets/css/${m[1] ?? ''}`));
    const page = [...read('index.html').matchAll(/href="\/([\w\-./]+\.(?:png|ico|svg))"/g)].map((m) => m[1] ?? '');
    expect(paths.length).toBeGreaterThan(8);
    expect(styles.length).toBeGreaterThan(2);
    expect(page.length).toBeGreaterThan(0);
    expect(missing([...paths, ...styles, ...page])).toEqual([]);
  });
});
