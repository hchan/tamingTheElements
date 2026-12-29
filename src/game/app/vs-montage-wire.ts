// Wires the versus and match-end montages onto a heading (idea splash-and-montage-art, S6). Decoration only, never awaited; no new art.
import '@ui/styles/vs-montage.css';
import { getCharacter, type CharacterId } from '@core/index';
import { shortName } from '@ui/screens/roster-hero-info';
import { getPrefs } from '../platform/a11y/prefs';
import { matchEndMontagePlan, vsMontagePlan, type MatchEndTone, type MontageHero } from './vs-montage';
import { mountVsCard, playMontage, timeoutSchedule, type MontageDeps, type VsFighter } from './vs-montage-play';

interface VsMontageWireDeps {
  readonly stage: string;
  /** Two players: a mirror card calls them Player 1 and Player 2, else You and Computer. */
  readonly local?: boolean;
  readonly reducedMotion?: () => boolean;
  readonly montage?: MontageDeps;
}

const hero = (id: CharacterId): MontageHero => ({ id, element: getCharacter(id).element });
/** A lead on the VS card: the installed full-body painting. */
const fighter = (id: CharacterId): VsFighter => {
  const { element, sprite } = getCharacter(id);
  return { name: shortName(id), element, art: `${import.meta.env.BASE_URL}assets/img/map/${sprite}Large.png` };
};

/** Plays the versus plan on `node` and mounts the VS card after it; returns the cancel function. */
export function wireVsMontage(node: HTMLElement, p1Lead: CharacterId, p2Lead: CharacterId, deps: VsMontageWireDeps): () => void {
  const reduced = (deps.reducedMotion ?? ((): boolean => getPrefs().reduceMotion))();
  const plan = vsMontagePlan([hero(p1Lead)], [hero(p2Lead)], deps.stage, reduced);
  // A mirror fight shows one name twice, so each plate then says who plays it.
  const [left, right] = deps.local === true ? (['Player 1', 'Player 2'] as const) : (['You', 'Computer'] as const);
  const side = (id: CharacterId, who: string): VsFighter => (p1Lead === p2Lead ? { ...fighter(id), who } : fighter(id));
  const removeCard = mountVsCard(node, side(p1Lead, left), side(p2Lead, right));
  const stop = playMontage(node, plan, deps.montage ?? { schedule: timeoutSchedule });
  return () => {
    stop();
    removeCard();
  };
}

/** Plays the match-end plan on `node` (the heading); returns the cancel function. */
export function wireMatchEndMontage(
  node: HTMLElement,
  tone: MatchEndTone,
  winnerHero: CharacterId | undefined,
  deps: Omit<VsMontageWireDeps, 'stage' | 'local'> = {},
): () => void {
  const reduced = (deps.reducedMotion ?? ((): boolean => getPrefs().reduceMotion))();
  const plan = matchEndMontagePlan(tone, winnerHero === undefined ? undefined : hero(winnerHero), reduced);
  return playMontage(node, plan, deps.montage ?? { schedule: timeoutSchedule });
}
