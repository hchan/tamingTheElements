import type Phaser from 'phaser';
import type { RenderView } from '@core/index';
import type { Fighters } from '../fx/defence-view';
import type { Box } from './banner-clear';
import type { BandStrip, CardFrame } from './round-cards';
import type { RoundParts } from './round-parts';
import type { mountResultView } from './round-result-view';

/** Accessibility prefs the round HUD reads. */
export interface RoundPrefs {
  readonly reduceMotion: boolean;
  readonly highContrast: boolean;
}

export interface Banner { main: string; sub: string; from: number; until: number; reduced: boolean; hc: boolean }

/** Everything the round HUD draws from and remembers between frames (one per mounted view). */
export interface Ctx {
  readonly arena: Phaser.Scene;
  readonly hud: Phaser.Scene;
  readonly view: RenderView;
  readonly prefs: () => RoundPrefs;
  readonly fighters: Fighters | undefined;
  readonly results: ReturnType<typeof mountResultView>;
  readonly banner: Banner;
  parts: RoundParts | undefined;
  /** The view tick the last round result card ends: an intro banner's clock (fade, scale-in, name cards) starts then, not under the card. */
  cardEnd: number;
  fightOverSent: boolean;
  settleAt: number;
  settledSent: boolean;
  /** The start tick of the FIGHT! banner a super cut in on (qa-r43): it is dropped for good, not redrawn over the burst that outlives the cut-in. */
  fightDropped: number;
  /** Eased alpha multiplier that keeps FIGHT! / ROUND off the fighters (banner-clear.ts, QA r117). */
  clear: number;
  /** The live fighters' sprite boxes in logical screen px, reused each frame. */
  readonly fighterBoxes: Box[];
  readonly cardStrips: BandStrip[];
  readonly cardBandKeys: [string, string];
  readonly cardState: CardFrame;
  readonly cardNames: [string, string];
  readonly cardColors: [string, string];
  shownHalo: number;
  readonly strips: BandStrip[];
  shownBand: string;
  bandCore: number;
  shownSize: number;
  cardsFor: number;
  shownTimer: string;
  shownCue: string;
  readonly shownWon: [number, number];
  /** The contrast setting the pips were last drawn with: it can change during a fight. */
  shownHighContrast: boolean;
  shownColor: string;
  scale: number;
}

export function newCtx(arena: Phaser.Scene, hud: Phaser.Scene, view: RenderView, prefs: () => RoundPrefs, fighters: Fighters | undefined, results: Ctx['results']): Ctx {
  return {
    arena, hud, view, prefs, fighters, results,
    banner: { main: '', sub: '', from: 0, until: 0, reduced: false, hc: false },
    parts: undefined, cardEnd: -1, fightOverSent: false, settleAt: -1, settledSent: false, fightDropped: -1, clear: 1, fighterBoxes: [],
    cardStrips: [], cardBandKeys: ['', ''], cardState: { alpha: 0, offset: 0 }, cardNames: ['', ''], cardColors: ['#e8dcc0', '#e8dcc0'],
    shownHalo: -1, strips: [], shownBand: '', bandCore: 0, shownSize: 1, cardsFor: -1, shownTimer: '', shownCue: '', shownWon: [-1, -1], shownHighContrast: false, shownColor: '', scale: 1,
  };
}
