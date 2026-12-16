import { ffSet } from './ff-list';
/** UI/platform feature flags: default off; `?ff=a,b` overrides only in dev or test builds. */
export interface UiFlags {
  /** Enter the Phaser play path (temporary until the router has a play route). */
  readonly play: boolean;
  /** Pretend WebGL is unavailable, to exercise the error screen. */
  readonly forceNoWebgl: boolean;
  /** Play path starts a random-bot vs random-bot Arena after Preload. */
  readonly arenaDemo: boolean;
  /** The `arenaDemo` match runs the Arcade ruleset (dev and test builds; the menu entry is WP-arcade-entry). */
  readonly arcade: boolean;
  /** Arcade matches play with crowd control on (`?ff=cc`, dev and test builds; sim flag withCrowdControl, default off; solo and Versus fights, never Online, where both peers must agree). */
  readonly cc: boolean;
  /** Arcade Versus plays with the sim flag yAssist on, so the assist chip draws (`?ff=assist`, dev and test builds only; ASSIST_ENABLED stays false; e2e screenshot). */
  readonly assist: boolean;
  /** The `arenaDemo` Arcade match plants the Ember Moth (`?ff=summons`, dev and test builds; sim flag withSummons, default off; demo only, never Versus, Tour or Online). */
  readonly summons: boolean;
  /** The Versus loading heading plays the vs montage steps (`?ff=vsMontage`, dev and test builds; no art yet). */
  readonly vsMontage: boolean;
  /** Online matches use plain lockstep instead of the rollback default (`?ff=lockstep`, dev and test builds; docs/NETCODE.md). */
  readonly lockstep: boolean;
  /** An online match's local side is played by the Arcade scripted AI instead of the keyboard (`?ff=netbot`, dev and test builds; the two-context e2e proof). */
  readonly netbot: boolean;
  /** The Online route shows the open-games panel with canned rows and no network (`?lobbyDemo=1`, dev and test builds only; e2e screenshot). */
  readonly lobbyDemo: boolean;
  /** Play path starts the intro cinematic after Preload. */
  readonly cinematicDemo: boolean;
  /** Play path draws the gem burst shard outlines per element on a canvas (`?ff=gemBurstPreview`, dev and test builds; no sim). */
  readonly gemBurstPreview: boolean;
  /** Play path starts the Board scene with a fresh run after Preload (`?ff=boardDemo`, dev and test builds only; no menu entry, owner-gated). */
  readonly boardDemo: boolean;
  /** Shows the Board toggle in the Versus and World Tour menus (`?ff=boardMenu`, dev and test builds only; off by default, owner-gated). */
  readonly boardMenu: boolean;
  /** Record playtests (`?ff=record`, dev and test builds); production uses the Settings checkbox instead. */
  readonly record: boolean;
  /** Failure injection for the e2e suite (`?ff=failLoad|failSetup|failGame|failSave`, dev and test builds only). */
  readonly failLoad: boolean;
  readonly failSetup: boolean;
  readonly failGame: boolean;
  readonly failSave: boolean;
  /** Turns tester mode on at load (`?cheats=1`, dev and test builds only; production uses the cheat code). */
  readonly cheats: boolean;
  /** The tour's versus splash waits for a key or click instead of its timer (`?ff=holdSplash`, dev and test builds; e2e pins the splash). */
  readonly holdSplash: boolean;
  /** Character slug for the local side of a hero-picked fight (`?hero=curomo`, dev and test builds only; starts the real Versus fight), or null. */
  readonly hero: string | null;
  /** Character slug for the opposing side (`?foe=rokcore`, dev and test builds only; starts the real Versus fight), or null. */
  readonly foe: string | null;
  /** Fixed seed for the battle and opponent draw (`?seed=N`, dev and test builds only), or null for the clock. */
  readonly seed: number | null;
}

export const DEFAULT_UI_FLAGS: UiFlags = {
  play: false,
  forceNoWebgl: false,
  arenaDemo: false,
  arcade: false,
  cc: false,
  assist: false,
  summons: false,
  vsMontage: false,
  lockstep: false,
  netbot: false,
  lobbyDemo: false,
  cinematicDemo: false,
  boardDemo: false,
  boardMenu: false,
  gemBurstPreview: false,
  record: false,
  failLoad: false,
  failSetup: false,
  failGame: false,
  failSave: false,
  cheats: false,
  holdSplash: false,
  hero: null,
  foe: null,
  seed: null,
};

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const slugParam = (q: URLSearchParams, key: string): string | null => {
  const v = q.get(key);
  return v !== null && v.length <= 24 && SLUG.test(v) ? v : null;
};

interface FlagEnv {
  readonly DEV: boolean;
  readonly MODE: string;
}

export function parseUiFlags(search: string, env: FlagEnv): UiFlags {
  if (!(env.DEV || env.MODE === 'test')) return DEFAULT_UI_FLAGS;
  const q = new URLSearchParams(search);
  const rawSeed = q.get('seed');
  const seedNum = rawSeed !== null && /^\d{1,10}$/.test(rawSeed) ? Number(rawSeed) : null;
  const seed = seedNum !== null && seedNum <= 0xffffffff ? seedNum >>> 0 : null;
  const hero = slugParam(q, 'hero');
  const foe = slugParam(q, 'foe');
  const on = ffSet(search);
  return {
    play: on.has('play'),
    forceNoWebgl: on.has('forceNoWebgl'),
    arenaDemo: on.has('arenaDemo'),
    arcade: on.has('arcade'),
    cc: on.has('cc'),
    assist: on.has('assist'),
    summons: on.has('summons'),
    vsMontage: on.has('vsMontage'),
    lockstep: on.has('lockstep'),
    netbot: on.has('netbot'),
    lobbyDemo: q.get('lobbyDemo') === '1',
    cinematicDemo: on.has('cinematicDemo'),
    boardDemo: on.has('boardDemo'),
    boardMenu: on.has('boardMenu'),
    gemBurstPreview: on.has('gemBurstPreview'),
    record: on.has('record'),
    failLoad: on.has('failLoad'),
    failSetup: on.has('failSetup'),
    failGame: on.has('failGame'),
    failSave: on.has('failSave'),
    holdSplash: on.has('holdSplash'),
    cheats: q.get('cheats') === '1',
    hero,
    foe,
    seed,
  };
}

export function getUiFlags(search: string): UiFlags {
  // Same result as parseUiFlags in every build; the static build-mode test lets production bundles drop the parser (and
  // the env object it would be handed) from the menu entry chunk, where every byte counts.
  return import.meta.env.DEV || import.meta.env.MODE === 'test' ? parseUiFlags(search, import.meta.env) : DEFAULT_UI_FLAGS;
}
