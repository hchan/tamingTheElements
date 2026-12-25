import { el } from '@ui/dom';
import { LOGICAL_HEIGHT } from '../boot/viewport';
import { boundCodes, P2_BINDINGS } from '../input/local-two';
import { getBindings, type Bindings } from '../platform/input/bindings';
import type { CharacterId } from '@core/index';
import { HINT_CSS } from '../hud/hint-style';
import { PIP_R, PIP_Y } from '../hud/round-announcer';
import { VOID_BOSS, type ArcadePick } from './arcade-pick';
import { JOIN_IN_START, joinInPrompt, joinInStep, joinedHero, type JoinInEvent, type JoinInState } from './join-in-model';

/**
 * Join-in screen for the Versus battle: during a fight against the AI a second player presses the join key, picks a hero, and
 * the match RESTARTS on the same seed with that player on the AI's side (`local`). No live swap, nothing in src/core.
 */
export const JOIN_KEY = 'j';
export const JOIN_IN_ID = 'joinIn';

/**
 * The key that joins: J, unless Player 1 has bound it (the fighting-game layout attacks with J, so every attack would open the
 * hero picker), then the first other Player 2 letter that Player 1 does not use.
 */
export const joinKeyFor = (p1: Bindings): string => {
  const used = new Set(boundCodes(p1));
  const free = ['KeyJ', 'KeyB', ...boundCodes(P2_BINDINGS)].find((c) => c.startsWith('Key') && !used.has(c));
  return free === undefined ? JOIN_KEY : free.slice(3).toLowerCase();
};

/** The arena is LOGICAL_HEIGHT logical px high; the round timer, its win pips and their WINS captions (3 px under the pips, about 16 px tall) end at TIMER_BAND_BOTTOM. */
export const TIMER_BAND_BOTTOM = PIP_Y + PIP_R + 3 + 16;
/** Top of the prompt in percent of the host: just below the timer band (timer, pips) with a 1 percent gap, so it never overlaps it. */
export const JOIN_IN_TOP_PCT = Math.ceil((TIMER_BAND_BOTTOM * 100) / LOGICAL_HEIGHT) + 1;

/**
 * Where the box sits: over the fight it is centred under the timer; on the results page it keeps to the empty left margin (2 to 24
 * percent of the panel), where the winner's picture and names are not, and the hero buttons wrap inside it.
 */
const PLACE = {
  fight: 'left:50%;transform:translateX(-50%)',
  results: 'left:2%;width:22%;box-sizing:border-box',
} as const;
export type JoinInPlace = keyof typeof PLACE;

/** Only a 1v1 against a normal AI can be joined (benches and the boss fight are not offered). */
export const canJoinIn = (pick: ArcadePick): boolean => !pick.local && !pick.partner && !pick.partner2 && pick.enemy !== VOID_BOSS;

/** The pick the restarted match uses: the same Player 1, Player 2 is the human on the AI's side. The handicap is AI-only, so it is dropped (difficulty 1, and Rematch keeps it even). */
export const joinedPick = (pick: ArcadePick, hero: CharacterId): ArcadePick => {
  const joined: { -readonly [K in keyof ArcadePick]: ArcadePick[K] } = { ...pick, enemy: hero, local: true, enemyBench: [] };
  delete joined.handicap;
  return joined;
};

/** What a key press does to the model (null = nothing): the join key opens, Escape cancels a pick. */
export const joinInKeyEvent = (s: JoinInState, key: string, joinKey: string = JOIN_KEY): JoinInEvent | null => {
  if (key.toLowerCase() === joinKey && s.phase === 'open') return { type: 'press' };
  if (key === 'Escape' && s.phase === 'picking') return { type: 'cancel' };
  return null;
};

/** Mounts the prompt and hero overlay on the battle host; returns a dispose. `onJoin` gets the confirmed hero. */
export function mountJoinIn(
  host: HTMLElement,
  heroes: readonly CharacterId[],
  label: (h: CharacterId) => string,
  onJoin: (hero: CharacterId) => void,
  place: JoinInPlace = 'fight',
): () => void {
  let state: JoinInState = JOIN_IN_START;
  const root = el('div');
  root.id = JOIN_IN_ID;
  root.style.cssText = `position:absolute;top:${String(JOIN_IN_TOP_PCT)}%;${PLACE[place]};z-index:5;${HINT_CSS};font-size:13px;text-align:center`;
  let returnFocus: Element | null = null;
  const joinKey = joinKeyFor(getBindings());
  const render = (): void => {
    const wasPicking = root.querySelector('button') !== null;
    const text = joinInPrompt(state);
    const kids: HTMLElement[] = [];
    if (state.phase === 'open') kids.push(el('p', undefined, `${text} (${joinKey.toUpperCase()})`));
    if (state.phase === 'picking') {
      kids.push(el('p', undefined, text));
      for (const h of heroes) {
        const b = el('button', undefined, label(h));
        b.type = 'button';
        b.addEventListener('click', () => {
          step({ type: 'pick', hero: h });
          step({ type: 'confirm' });
        });
        kids.push(b);
      }
    }
    root.replaceChildren(...kids);
    if (state.phase === 'picking' && !wasPicking) {
      returnFocus = document.activeElement;
      root.querySelector('button')?.focus();
    } else if (state.phase !== 'picking' && wasPicking) {
      if (returnFocus instanceof HTMLElement && returnFocus.isConnected) returnFocus.focus();
      returnFocus = null;
    }
  };
  const step = (e: JoinInEvent): void => {
    state = joinInStep(state, e);
    const hero = joinedHero(state);
    if (hero) {
      onJoin(hero);
      return;
    }
    render();
  };
  const onKey = (e: KeyboardEvent): void => {
    const ev = joinInKeyEvent(state, e.key, joinKey);
    if (!ev) return;
    e.preventDefault();
    step(ev);
  };
  document.addEventListener('keydown', onKey);
  host.append(root);
  step({ type: 'fightStart', vsAi: true });
  return () => {
    document.removeEventListener('keydown', onKey);
    root.remove();
    state = joinInStep(state, { type: 'fightEnd' });
  };
}
