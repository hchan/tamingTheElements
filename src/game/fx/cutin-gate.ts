import { ffSet } from '../platform/ff-list';
import { isReleased, characterId } from '@core/index';
import { clamp01 } from '../views/pose-math';

/**
 * The roster24 super cut-in composites (public/assets/img/cutin/<hero>.png, 1344x768; tools/assets/cutin-comp/README): the pure
 * part, no Phaser. `event-fx.ts` imports it (small, static); the drawing is `cutin-view.ts`, loaded on the first cut-in only.
 * Render only: it reads the super freeze the sink already gets and never touches the sim.
 */

/** The heroes that have a composite: the 12 roster24 heroes (tests/repo pins the files; cutin-gate.test.ts pins the list to the roster). */
export const CUTIN_HEROES: ReadonlySet<string> = new Set(['abyssor', 'brazgor', 'durrok', 'glimmaw', 'hyalia', 'kindrel', 'nykra', 'ouroth', 'quarrak', 'umbrel', 'vortigal', 'zephra']);

/**
 * The ORIGINAL heroes with an art-director-approved composite (2026-11-26): shown with no feature flag. Additive: echo is one line once
 * approved. Not cyclonius, fiara (rejected: they keep the generic super band). Same file naming as roster24 (cutin/<sprite>.png).
 */
export const ORIGINAL_CUTIN_HEROES: ReadonlySet<string> = new Set(['lavax', 'sindarosa', 'curomo', 'ishimi', 'pax', 'rokcore', 'morblass', 'treenoc', 'wispera']);

/** Dev and test builds only (same gate as `roster24On` in app/arcade-pick.ts, which fx must not import): `?ff=roster24`. Production never reads the URL. */
export const cutinFlagOn = (search: string, devBuild: boolean): boolean =>
  devBuild && ffSet(search).has('roster24');

/** True when `hero` (a sprite name = slug) is in RELEASED_ROSTER24: its composite and victory still show without the flag; unreleased heroes stay flag-gated. */
export const heroReleased = (hero: string): boolean => isReleased(characterId(hero));

/** Whether a super by `hero` (its sprite name) shows a composite on this page. */
export const shouldCutin = (hero: string | undefined, search: string, devBuild: boolean): boolean =>
  hero !== undefined && (ORIGINAL_CUTIN_HEROES.has(hero) || (CUTIN_HEROES.has(hero) && (heroReleased(hero) || cutinFlagOn(search, devBuild))));

export const cutinKey = (hero: string): string => `cutin:${hero}`;
export const cutinUrl = (base: string, hero: string): string => `${base.endsWith('/') ? base : `${base}/`}assets/img/cutin/${hero}.png`;

/** Total length (ms), fade-in, fade-out, peak opacity (the fight stays faintly visible) and slide distance (logical px; the image is drawn this much wider per side). */
export const CUTIN_MS = 600;
const CUTIN_IN_MS = 120;
const CUTIN_OUT_MS = 180;
export const CUTIN_ALPHA = 0.92;
export const CUTIN_SLIDE = 32;
/** The composite's scene depth: over the whole fight. */
export const CUTIN_DEPTH = 20;


/** One frame `ms` into the cut-in: opacity and the horizontal offset (logical px, towards `side` -1 left or 1 right while sliding in). Reduced motion fades only. */
export function cutinFrame(ms: number, reduced: boolean, side: -1 | 1, out: { alpha: number; dx: number }): { alpha: number; dx: number } {
  const enter = clamp01(ms / CUTIN_IN_MS);
  out.alpha = CUTIN_ALPHA * enter * clamp01((CUTIN_MS - ms) / CUTIN_OUT_MS);
  out.dx = reduced ? 0 : (1 - enter) * (1 - enter) * CUTIN_SLIDE * side;
  return out;
}

/**
 * Which way the hero faces in its composite (measured by eye on each public/assets/img/cutin/<hero>.png, 2026-12-14): 1 = right, -1 = left,
 * 0 = front or ambiguous (never flipped). Independent of NATIVE_FACING (the sheets): nykra's sheet looks west, its composite runs east.
 */
export const CUTIN_NATIVE_FACING: Readonly<Record<string, -1 | 0 | 1>> = {
  abyssor: 1, brazgor: 1, durrok: 1, glimmaw: 1, hyalia: 1, kindrel: 1, nykra: 1, ouroth: 1, quarrak: 1, umbrel: 1, zephra: 1,
  curomo: -1, sindarosa: -1, vortigal: -1,
  ishimi: 0, lavax: 0, morblass: 0, pax: 0, rokcore: 0, treenoc: 0, wispera: 0,
};

/** True when the composite must be mirrored so the hero faces the foe: `side` is the caster's side (-1 left, so the foe is right). Front-facing art is never flipped. */
export const cutinFlipX = (nativeFacing: -1 | 0 | 1, side: -1 | 1): boolean => nativeFacing !== 0 && nativeFacing !== -side;
