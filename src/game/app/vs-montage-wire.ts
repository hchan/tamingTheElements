// Wires the versus montage onto the Versus loading heading (idea splash-and-montage-art, S6). Dev flag `?ff=vsMontage`, default off; no art.
import { getCharacter, type CharacterId } from '@core/index';
import { getPrefs } from '../platform/a11y/prefs';
import type { UiFlags } from '../platform/flags';
import { vsMontagePlan, type MontageHero } from './vs-montage';
import { playMontage, timeoutSchedule, type MontageDeps } from './vs-montage-play';

export interface VsMontageWireDeps {
  readonly flags: Pick<UiFlags, 'vsMontage'>;
  readonly stage: string;
  readonly reducedMotion?: () => boolean;
  readonly montage?: MontageDeps;
}

const hero = (id: CharacterId): MontageHero => ({ id, element: getCharacter(id).element });
const noop = (): void => undefined;

/** Plays the versus plan on `node` when the flag is on; returns the cancel function (a no-op when off). */
export function wireVsMontage(node: HTMLElement, p1Lead: CharacterId, p2Lead: CharacterId, deps: VsMontageWireDeps): () => void {
  if (!deps.flags.vsMontage) return noop;
  const reduced = (deps.reducedMotion ?? ((): boolean => getPrefs().reduceMotion))();
  const plan = vsMontagePlan([hero(p1Lead)], [hero(p2Lead)], deps.stage, reduced);
  return playMontage(node, plan, deps.montage ?? { schedule: timeoutSchedule });
}
