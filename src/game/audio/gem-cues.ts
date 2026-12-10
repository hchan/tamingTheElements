import type { Element } from '@core/index';
import type { Layer } from './arcade-cues';
import { NOISE } from './white-noise';

/**
 * Synth cue model of the element gems (ideas/brainstorm/element-gems-g4.md): a pickup chime and a fizzle (buff expiry)
 * per gem element. Pure data in the `Layer` format of `arcade-cues.ts`; `arcade-cues.ts` plays it on the `gemTaken` event. Fixed descriptors, no randomness.
 */
export type GemCueKind = 'pickup' | 'fizzle';

export interface GemCue {
  readonly layers: readonly Layer[];
}

export type GemElement = 'fire' | 'water' | 'earth' | 'air';

export const PICKUP: Readonly<Record<GemElement, GemCue>> = {
  fire: { layers: [[NOISE, 600, 2400, 180, 0.3], [3, 330, 660, 200, 0.14, 40]] },
  water: { layers: [[0, 1320, 1760, 150, 0.2], [0, 1760, 2349, 200, 0.14, 80]] },
  earth: { layers: [[0, 130, 98, 200, 0.5], [2, 196, 392, 160, 0.14, 50]] },
  air: { layers: [[NOISE, 1400, 3600, 180, 0.26], [1, 988, 1480, 160, 0.12, 60]] },
};

export const FIZZLE: Readonly<Record<GemElement, GemCue>> = {
  fire: { layers: [[NOISE, 2400, 400, 260, 0.26], [3, 440, 110, 240, 0.1]] },
  water: { layers: [[0, 1760, 660, 280, 0.18], [0, 1320, 440, 260, 0.12, 90]] },
  earth: { layers: [[0, 98, 49, 300, 0.45], [NOISE, 700, 150, 180, 0.2, 30]] },
  air: { layers: [[NOISE, 3200, 800, 300, 0.22], [1, 1480, 520, 220, 0.1, 40]] },
};

/** The cue of `kind` for a gem of `element`, or undefined when that element has no gem (void). */
export function gemCue(element: Element, kind: GemCueKind): GemCue | undefined {
  const table = kind === 'pickup' ? PICKUP : FIZZLE;
  return (table as Readonly<Partial<Record<string, GemCue>>>)[element];
}
