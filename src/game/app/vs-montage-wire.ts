// Wires the versus and match-end montages onto a heading (idea splash-and-montage-art, S6). Decoration only, never awaited; no art.
import '@ui/styles/vs-montage.css';
import { getCharacter, type CharacterId } from '@core/index';
import { getPrefs } from '../platform/a11y/prefs';
import { matchEndMontagePlan, vsMontagePlan, type MatchEndTone, type MontageHero } from './vs-montage';
import { playMontage, timeoutSchedule, type MontageDeps } from './vs-montage-play';

interface VsMontageWireDeps {
  readonly stage: string;
  readonly reducedMotion?: () => boolean;
  readonly montage?: MontageDeps;
}

const hero = (id: CharacterId): MontageHero => ({ id, element: getCharacter(id).element });

/** Plays the versus plan on `node`; returns the cancel function. */
export function wireVsMontage(node: HTMLElement, p1Lead: CharacterId, p2Lead: CharacterId, deps: VsMontageWireDeps): () => void {
  const reduced = (deps.reducedMotion ?? ((): boolean => getPrefs().reduceMotion))();
  const plan = vsMontagePlan([hero(p1Lead)], [hero(p2Lead)], deps.stage, reduced);
  return playMontage(node, plan, deps.montage ?? { schedule: timeoutSchedule });
}

/** Plays the match-end plan on `node` (the heading); returns the cancel function. */
export function wireMatchEndMontage(
  node: HTMLElement,
  tone: MatchEndTone,
  winnerHero: CharacterId | undefined,
  deps: Omit<VsMontageWireDeps, 'stage'> = {},
): () => void {
  const reduced = (deps.reducedMotion ?? ((): boolean => getPrefs().reduceMotion))();
  const plan = matchEndMontagePlan(tone, winnerHero === undefined ? undefined : hero(winnerHero), reduced);
  return playMontage(node, plan, deps.montage ?? { schedule: timeoutSchedule });
}
