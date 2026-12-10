/**
 * Pure view of one `gemTaken` sim event (ideas/brainstorm/element-gems-g4.md; docs/design/element-gems.md "Readability"): which
 * burst, which HUD buff and which screen-reader line it maps to. Reads the event only, no DOM, no Phaser.
 * The event's `element` is the stage kind 1..4 (fire, water, earth, air; WEATHER_ELEMENTS order) and `power` is 0..2, or -1 for a fizzle.
 */
import { SimEventKind, type SimEvent } from '@core/index';
import { GEM_POWERUPS } from '../app/gem-powerups';
import type { BurstKind } from '../fx/gem-burst';
import type { GemElement } from '../fx/gem-shapes';
import type { GemBuffReading } from './gem-buff-model';

const KIND_ELEMENT: readonly (GemElement | undefined)[] = [undefined, 'fire', 'water', 'earth', 'air'];

export interface GemTakenView {
  readonly element: GemElement;
  /** Pickup burst for a granted power-up, fizzle burst and cue when the gem was consumed. */
  readonly burst: BurstKind;
  /** Power-up id from GEM_POWERUPS, or null on a fizzle. */
  readonly powerUpId: string | null;
  /** Team that took the gem and the world point of the burst. */
  readonly team: number;
  readonly x: number;
  readonly y: number;
  /** Screen-reader line, e.g. "Giant gained" or "Earth gem fizzled". */
  readonly aria: string;
}

/** The gem element of a stage kind (1 fire, 2 water, 3 earth, 4 air), or undefined for 0 and anything else. */
export const gemElementOfStage = (kind: number): GemElement | undefined => KIND_ELEMENT[kind];

/** The view of a gemTaken event, or null for any other event or an unknown element or power. */
export function gemTakenView(e: SimEvent): GemTakenView | null {
  if (e.kind !== SimEventKind.gemTaken) return null;
  const element = KIND_ELEMENT[e['element'] ?? 0];
  if (element === undefined) return null;
  const x = e['x'] ?? 0;
  const y = e['y'] ?? 0;
  const team = e['team'] ?? 0;
  const power = e['power'] ?? -1;
  if (power === -1) {
    const label = `${element.slice(0, 1).toUpperCase()}${element.slice(1)}`;
    return { element, burst: 'fizzle', powerUpId: null, team, x, y, aria: `${label} gem fizzled` };
  }
  const found = GEM_POWERUPS[element]?.[power];
  if (found === undefined) return null;
  return { element, burst: 'pickup', powerUpId: found.id, team, x, y, aria: `${found.name} gained` };
}

/** The HUD reading for a taken gem's buff, ready for `gemBuffView`; null on a fizzle. */
export function gemTakenBuff(v: GemTakenView, untilTick: number, nowTick: number, reducedMotion: boolean): GemBuffReading | null {
  return v.powerUpId === null ? null : { powerUpId: v.powerUpId, untilTick, nowTick, reducedMotion };
}
