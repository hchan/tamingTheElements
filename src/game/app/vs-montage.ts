// Versus and match-end montage plans (idea splash-and-montage-art, S6). Pure: no DOM, no Phaser, no art, no wiring (`vs-montage-play.ts` plays it, `vs-montage-wire.ts` wires it).
// A plan is an ordered list of timed steps; `vs-montage-play.ts` plays them. Unknown heroes or stages leave their step out.
import type { SplashElement, SplashSlot } from '../platform/splash-art';

const ELEMENTS: readonly SplashElement[] = ['fire', 'water', 'earth', 'air'];
export const BACKDROP_MS = 600;
export const REVEAL_MS = 450;
export const CARD_MS = 900;

export interface MontageHero { readonly id: string; readonly element: string }
export type MontageSide = 'left' | 'right';
export type MontageStep =
  | { readonly kind: 'backdrop'; readonly slot: SplashSlot; readonly element: SplashElement; readonly startMs?: number; readonly durationMs?: number }
  | { readonly kind: 'reveal'; readonly side: MontageSide; readonly hero: string; readonly element: SplashElement; readonly startMs?: number; readonly durationMs?: number }
  | { readonly kind: 'intro'; readonly startMs?: number; readonly durationMs?: number };
export type MatchEndTone = 'win' | 'lose' | 'draw';

const asElement = (e: string): SplashElement | undefined => ELEMENTS.find((x) => x === e);

type Draft =
  | { kind: 'backdrop'; slot: SplashSlot; element: SplashElement }
  | { kind: 'reveal'; side: MontageSide; hero: string; element: SplashElement }
  | { kind: 'intro' };
const DURATION: Record<Draft['kind'], number> = { backdrop: BACKDROP_MS, reveal: REVEAL_MS, intro: CARD_MS };

/** Lay drafts end to end on a timeline. */
function timed(drafts: readonly Draft[]): MontageStep[] {
  let t = 0;
  return drafts.map((d) => {
    const step = { ...d, startMs: t, durationMs: DURATION[d.kind] } as MontageStep;
    t += DURATION[d.kind];
    return step;
  });
}

/** Vs montage: stage backdrop, fighters revealed alternating left/right, then the intro card. Reduced motion: one still, no timing. */
export function vsMontagePlan(
  left: readonly MontageHero[], right: readonly MontageHero[], stage: string, reducedMotion: boolean,
): MontageStep[] {
  if (reducedMotion) return [{ kind: 'intro' }];
  const drafts: Draft[] = [];
  const stageElement = asElement(stage);
  if (stageElement !== undefined) drafts.push({ kind: 'backdrop', slot: 'team', element: stageElement });
  const n = Math.max(left.length, right.length);
  for (let i = 0; i < n; i++) {
    for (const [side, team] of [['left', left], ['right', right]] as const) {
      const hero = team[i];
      const element = hero === undefined ? undefined : asElement(hero.element);
      if (hero !== undefined && element !== undefined) drafts.push({ kind: 'reveal', side, hero: hero.id, element });
    }
  }
  drafts.push({ kind: 'intro' });
  return timed(drafts);
}

/** Match-end montage: 'win' or 'lose' backdrop in the hero's element (a draw has none), then the card. Reduced motion: one still. */
export function matchEndMontagePlan(tone: MatchEndTone, winnerHero: MontageHero | undefined, reducedMotion = false): MontageStep[] {
  if (reducedMotion) return [{ kind: 'intro' }];
  const drafts: Draft[] = [];
  const element = winnerHero === undefined ? undefined : asElement(winnerHero.element);
  if (tone !== 'draw' && element !== undefined) drafts.push({ kind: 'backdrop', slot: tone, element });
  drafts.push({ kind: 'intro' });
  return timed(drafts);
}
