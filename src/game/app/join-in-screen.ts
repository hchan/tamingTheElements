import '@ui/styles/join-in.css';
import { el } from '@ui/dom';
import { ELEMENT_MARKS } from '@ui/element-marks';
import { faceUrl } from '@ui/screens/hero-panel';
import { shortName } from '@ui/screens/roster-hero-info';
import { isPauseDialogOpen } from '../a11y/pause-dialog';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../boot/viewport';
import { boundCodes, P2_BINDINGS } from '../input/local-two';
import { getBindings, type Bindings } from '../platform/input/bindings';
import { codeThatTypes } from '../platform/input/key-layout';
import { getCharacter, type CharacterId } from '@core/index';
import { HINT_CSS } from '../hud/hint-style';
import { JOIN_IN_ID } from '../hud/hud-math';
import { PIP_R, PIP_Y } from '../hud/round-announcer';
import type { CutBand } from '../hud/cut-numbers';
import { SUPER_BAND_EVENT } from '../platform/battle-window-events';
import { cancelPadPick, confirmPadJoin, openPadJoin, playerOneUsesPad } from '../platform/input/pad-join';
import { VOID_BOSS, type ArcadePick } from './arcade-pick';
import { joinerKey, joinerKeys, joinerKeyWords, keepFighterKeys, keepFighterPad } from './join-in-keys';
import { JOIN_IN_START, joinInPrompt, joinInStep, joinedHero, type JoinInEvent, type JoinInState } from './join-in-model';
import { watchJoinPads } from './join-in-pad';

/**
 * Join-in screen for the Versus battle: during a fight against the AI a second player presses the join key (or Start on a
 * gamepad Player 1 is not using, `join-in-pad.ts`), picks a hero, and
 * the match RESTARTS on the same seed with that player on the AI's side (`local`). No live swap, nothing in src/core.
 */
export const JOIN_KEY = 'j';
export { JOIN_IN_ID };

/**
 * The key that joins: J, unless Player 1 has bound it (the fighting-game layout attacks with J, so every attack would open the
 * hero picker), then the first other Player 2 letter that Player 1 does not use.
 */
export const joinKeyFor = (p1: Bindings): string => {
  const used = new Set(boundCodes(p1));
  const free = ['KeyJ', 'KeyB', ...boundCodes(P2_BINDINGS)].find((c) => c.startsWith('Key') && !used.has(codeThatTypes(c.slice(3))));
  return free === undefined ? JOIN_KEY : free.slice(3).toLowerCase();
};

/** The arena is LOGICAL_HEIGHT logical px high; the round timer, its win pips and their WINS captions (3 px under the pips, about 16 px tall) end at TIMER_BAND_BOTTOM. */
export const TIMER_BAND_BOTTOM = PIP_Y + PIP_R + 3 + 16;
/** Top of the fight prompt in percent of the arena's height: just below the timer band with a 1 percent gap (the FINAL SECONDS cue ends there). */
export const JOIN_IN_TOP_PCT = Math.ceil((TIMER_BAND_BOTTOM * 100) / LOGICAL_HEIGHT) + 1;
/** The same place as CSS: measured on the 16:9 picture centred in the host, not on the host, which a taller window pads above and below. */
const FIGHT_TOP = `calc(50cqh - min(100cqh, ${String((LOGICAL_HEIGHT * 100) / LOGICAL_WIDTH)}cqw) * ${String((50 - JOIN_IN_TOP_PCT) / 100)})`;
/** The one-line prompt's rows in logical px (13 px words on the hint plate); the super cut-in band hides it while it covers them. */
const PROMPT_TOP = (JOIN_IN_TOP_PCT * LOGICAL_HEIGHT) / 100;
const PROMPT_H = 48;

/**
 * Where the box sits: over the fight it is centred under the timer; on the results page it keeps to the empty left margin (2 to 24
 * percent of the panel), where the winner's picture and names are not, and the hero buttons wrap inside it. On the results page it
 * also starts at the very top, beside the result ribbon: a draw puts a portrait at 22 percent, which the box covered lower down.
 */
const PLACE = {
  // The thin plate (18 px) keeps above the DAY / NIGHT badge in a window 900 px wide; 21 px covered its top edge.
  fight: `top:${FIGHT_TOP};left:50%;transform:translateX(-50%);padding:1px 8px`,
  results: 'left:2%;top:8px;width:22%;box-sizing:border-box',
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

/**
 * What a key press does to the model (null = nothing): the join key opens, Escape cancels a pick. The join key is the printed
 * letter; where the keyboard types no Latin letter (Russian, Greek, an input method) it is the physical key `code`.
 */
export const joinInKeyEvent = (s: JoinInState, key: string, joinKey: string = JOIN_KEY, code = ''): JoinInEvent | null => {
  const typed = key.toLowerCase();
  const pressed = /^[a-z]$/.test(typed) ? typed === joinKey : typed === joinKey || code === `Key${joinKey.toUpperCase()}`;
  if (pressed && s.phase === 'open') return { type: 'press' };
  if (key === 'Escape' && s.phase === 'picking') return { type: 'cancel' };
  return null;
};

/**
 * One hero in the picker: face, element mark (a shape per element, so never colour alone) and name. The accessible name stays
 * `label` ("Curomo (water)"); hovering shows it too, which gives the element in words.
 */
function heroTile(hero: CharacterId, label: string, pick: () => void): HTMLButtonElement {
  const element = getCharacter(hero).element;
  const tile = el('button', 'joinInTile');
  tile.type = 'button';
  tile.dataset['element'] = element;
  tile.title = label;
  tile.setAttribute('aria-label', label);
  const face = el('span', 'heroFace joinInFace');
  face.style.backgroundImage = faceUrl(hero);
  const portrait = el('span', 'joinInPortrait');
  portrait.setAttribute('aria-hidden', 'true');
  portrait.append(face, el('span', 'joinInMark', ELEMENT_MARKS[element] ?? ''));
  tile.append(portrait, el('span', 'joinInName', shortName(hero)));
  tile.addEventListener('click', pick);
  return tile;
}

/** The mounted offer: call it to dispose; `decided` withdraws it (a join now would restart the fight and drop its result). */
export type JoinInMount = (() => void) & { readonly decided: () => void };

/** Mounts the prompt and hero overlay on the battle host. `onJoin` gets the confirmed hero. */
export function mountJoinIn(
  host: HTMLElement,
  heroes: readonly CharacterId[],
  label: (h: CharacterId) => string,
  onJoin: (hero: CharacterId) => void,
  place: JoinInPlace = 'fight',
): JoinInMount {
  let state: JoinInState = JOIN_IN_START;
  const root = el('div');
  root.id = JOIN_IN_ID;
  root.dataset['place'] = place;
  root.style.cssText = `position:absolute;z-index:5;${HINT_CSS};${PLACE[place]};font-size:13px;text-align:center`;
  let returnFocus: Element | null = null;
  let joinKey = joinKeyFor(getBindings());
  // Player 1's keys never join, whatever they type (Dvorak types J on the Snag key).
  const p1Codes = new Set(boundCodes(getBindings()));
  let keys = joinerKeys(getBindings(), joinKey);
  // Named on the picker for a friend who came by the keyboard; a pad friend reads none.
  let byKey = false;
  let banded = false;
  let padWords = '';
  // Only the prompt steps aside: the open hero picker keeps its buttons on screen. A withdrawn offer shows nothing.
  const show = (): void => { root.style.visibility = state.phase === 'closed' || (banded && state.phase === 'open') ? 'hidden' : ''; };
  const onBand = (e: Event): void => {
    const band = (e as CustomEvent<CutBand | undefined>).detail ?? undefined;
    banded = band !== undefined && band.top < PROMPT_TOP + PROMPT_H && band.bottom > PROMPT_TOP;
    show();
  };
  const render = (): void => {
    const wasPicking = root.querySelector('button') !== null;
    const text = joinInPrompt(state);
    const kids: HTMLElement[] = [];
    if (state.phase === 'open') {
      const line = el('p', undefined, `${text} (${joinKey.toUpperCase()}${padWords})`);
      // One line tall: the default paragraph margins made the plate 47 px, over the DAY / NIGHT badge (weather-paint.ts).
      line.style.margin = '0';
      line.style.lineHeight = '16px';
      kids.push(line);
    }
    if (state.phase === 'picking') {
      const grid = el('div', 'joinInGrid');
      grid.append(...heroes.map((h) => heroTile(h, label(h), () => {
        step({ type: 'pick', hero: h });
        step({ type: 'confirm' });
      })));
      kids.push(el('p', 'joinInTitle', `${text}${byKey ? joinerKeyWords(keys) : ''}`), grid);
    }
    else for (const a of ['role', 'aria-modal', 'aria-label']) root.removeAttribute(a);
    root.classList.toggle('joinInPick', state.phase === 'picking');
    root.replaceChildren(...kids);
    keepFighterPad(root);
    root.toggleAttribute('data-fighter-keys', state.phase === 'picking' && !playerOneUsesPad());
    show();
    if (state.phase === 'picking' && !wasPicking) {
      returnFocus = document.activeElement;
      root.querySelector('button')?.focus();
    } else if (state.phase !== 'picking' && wasPicking) {
      if (returnFocus instanceof HTMLElement && returnFocus.isConnected) returnFocus.focus();
      returnFocus = null;
    }
  };
  const step = (e: JoinInEvent): void => {
    if (e.type === 'cancel' || e.type === 'fightEnd') cancelPadPick();
    state = joinInStep(state, e);
    const hero = joinedHero(state);
    if (hero) {
      confirmPadJoin();
      onJoin(hero);
      return;
    }
    render();
  };
  // Without a layout map (Firefox, Safari) the layout is learnt press by press, so the letter named can turn out to be one of
  // Player 1's keys (Dvorak J is Snag): the prompt then moves on to one that joins.
  const relearn = (): void => {
    const now = joinKeyFor(getBindings());
    if (state.phase !== 'open' || now === joinKey) return;
    joinKey = now;
    keys = joinerKeys(getBindings(), joinKey);
    render();
  };
  const onKey = (e: KeyboardEvent): void => {
    // Under the pause screen the keys are the menu's: J must not open a hidden picker, and Escape only resumes.
    // Ctrl+J and Cmd+J are the browser's, not a join.
    if (isPauseDialogOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
    relearn();
    const ev = joinInKeyEvent(state, e.key, joinKey, e.code);
    if (!ev || (ev.type === 'press' && p1Codes.has(e.code))) {
      if (state.phase === 'picking' && joinerKey(e, keys, root)) e.preventDefault();
      return;
    }
    e.preventDefault();
    byKey = ev.type === 'press';
    step(ev);
  };
  const offFighterKeys = keepFighterKeys(root);
  const closeOffer = openPadJoin(place === 'fight');
  const stopPads = watchJoinPads({
    root,
    phase: () => state.phase,
    press: () => {
      byKey = false;
      step({ type: 'press' });
    },
    cancel: () => { step({ type: 'cancel' }); },
    say: (words) => {
      padWords = words;
      if (state.phase === 'open') render();
    },
  });
  document.addEventListener('keydown', onKey);
  window.addEventListener(SUPER_BAND_EVENT, onBand);
  host.append(root);
  step({ type: 'fightStart', vsAi: true });
  const dispose = (): void => {
    stopPads();
    closeOffer();
    offFighterKeys();
    document.removeEventListener('keydown', onKey);
    window.removeEventListener(SUPER_BAND_EVENT, onBand);
    root.remove();
    state = joinInStep(state, { type: 'fightEnd' });
  };
  return Object.assign(dispose, { decided: () => { step({ type: 'fightEnd' }); } });
}
