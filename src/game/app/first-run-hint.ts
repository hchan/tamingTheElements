import type Phaser from 'phaser';
import { PRELOAD_READY } from '../scenes/launch';
import { el } from '@ui/dom';
import { ARCADE_SNAG_SLOT } from '@core/index';
import { orPageStorage, safeLocalStorage } from '../platform/storage/local-save-store';
import { leadAbilityNames } from './lead-names';
import { padFirstRunLines, padFirstRunShortLine } from './pad-hints';
import { padInHand } from '../platform/input/pad-used';
import { screenCovered } from '../platform/input/screen-cover';
import { watchPadMoves } from './first-run-pad';
import { P2_BINDINGS } from '../input/local-two';
import { isPauseDialogOpen, readingTimer } from '../a11y/pause-dialog';
import { FIGHT_OVER_EVENT, FIGHT_SETTLED_EVENT, ROUND_OVER_EVENT, SUPER_CUT_EVENT, TAG_CALL_EVENT } from '../platform/battle-window-events';
import { actionKeyLabel, actionKeyOrUnbound as key, codeLabel, getBindings, type Bindings, type GameAction } from '../platform/input/bindings';
import { followKeys } from '@ui/screens/follow-save';

export { FIGHT_OVER_EVENT, FIGHT_SETTLED_EVENT, ROUND_OVER_EVENT, SUPER_CUT_EVENT, TAG_CALL_EVENT };

/** First-run battle hint: a short, dismissible card shown in the first battle only (flag kept in localStorage, or in the page while that is blocked or full; never the save). */

/** The faded card is removed from the DOM after this long (past the 1.5 s CSS fade), so no invisible Got it stays tappable. */
export const FIRST_RUN_REMOVE_MS = 1600;
export const FIRST_RUN_KEY = 'tte.firstRunHint';
/** DOM id of the first-run hint card (CSS and e2e specs select on it). */
export const FIRST_RUN_HINT_ID = 'firstRunHint';
/** After this long the card fades and counts as seen; Got it marks it seen at once. */
export const FIRST_RUN_MS = 2500;
const PLAYER_TWO_CODES: ReadonlySet<string> = new Set(Object.values(P2_BINDINGS).flat());
/** Phaser scene status 4 = CREATING (5 = RUNNING); the value is not imported so unit tests run without Phaser. */
const SCENE_STATUS_CREATING = 4;
/** True while the scene has not started creating, so its 'create' event is still to come. */
export function arenaCreatePending(status: number): boolean {
  return status < SCENE_STATUS_CREATING;
}
/** Windows this short or shorter get the compact card (smaller text, no footer line); matches the `max-height: 800px` media query checked by tests/repo/first-run-hint-css.test.ts. */
const COMPACT_BELOW = 800;

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function firstRunSeen(store: Store | undefined = safeLocalStorage()): boolean {
  try {
    return orPageStorage(store).getItem(FIRST_RUN_KEY) === '1';
  } catch {
    return false;
  }
}

function markSeen(store: Store | undefined): void {
  try {
    orPageStorage(store).setItem(FIRST_RUN_KEY, '1');
  } catch {
    /* a refused write: held until the page goes */
  }
}

/** Marks the first-run hint as seen (the Tour shows the controls on its stage card instead of the in-fight card). */
export function markFirstRunSeen(store: Store | undefined = safeLocalStorage()): void {
  markSeen(store);
}


/** The action-bar key, plus the other key bound to the same action when there is one ("1 or Space"), so the card and the Versus key list read the same. */
function keyAlso(b: Bindings, a: GameAction): string {
  const main = key(b, a);
  const others = b[a].map(codeLabel).filter((l) => l !== main);
  return others.length === 0 ? main : `${main} or ${others.join('/')}`;
}

/** The four move keys as bound (every key of an action, so the default reads "W, Up ..."), in up, left, down, right order. */
const moveKeys = (b: Bindings): string =>
  (['up', 'left', 'down', 'right'] as const).map((a) => (b[a].length === 0 ? 'unbound' : b[a].map(codeLabel).join('/'))).join(', ');

/** Snag's keys: C and the hero's own attack key `a`, leaving out one whose keys were all taken by other actions. */
export function snagKeys(b: Bindings, a?: GameAction): readonly string[] {
  const named = (a === undefined ? (['capture'] as const) : (['capture', a] as const)).map((x) => actionKeyLabel(b, x)).filter((k) => k !== undefined);
  return named.length === 0 ? ['unbound'] : named;
}

/** Cleanse's key, or the extra one (slot5) when only that is left. */
export const cleanseKey = (b: Bindings): string => actionKeyLabel(b, 'cleanse') ?? key(b, 'slot5');

/** True when any of these heroes carries the Snag rope (only some do), so the card names Snag only for a side that can throw it. */
export function anySnag(heroes: readonly string[]): boolean {
  return heroes.some((h) => ARCADE_SNAG_SLOT[h] !== undefined);
}

/** The hint text, from the live bindings. Words only; the numbered bar is described in Help. */
export function firstRunLines(b: Bindings, snag = true, snagSlot?: number, partner = true, names?: readonly [string, string]): readonly string[] {
  // The hero's own Snag box holds the rope: the strike or special key that is Snag is named as Snag (never "Strike"), and C works too.
  const rope = snag ? `Snag with ${snagKeys(b, snagSlot === 0 ? 'slot1' : snagSlot === 1 ? 'slot2' : undefined).join(' or ')} to root the foe. ` : '';
  const strike = snag && snagSlot === 0 ? `${names?.[1] ?? 'Attack'} with ${keyAlso(b, 'slot2')}. ` : snag && snagSlot === 1 ? `${names?.[0] ?? 'Attack'} with ${keyAlso(b, 'slot1')}. ` : `${names?.[0] ?? 'Attack'} with ${keyAlso(b, 'slot1')}. ${names?.[1] ?? 'Second attack'} with ${keyAlso(b, 'slot2')}. `;
  return [
    `Move with ${moveKeys(b)}; your hero faces the enemy on its own. Hold a diagonal to aim by hand.`,
    `${strike}${rope}Dash with ${key(b, 'dash')}; hold ${key(b, 'guard')} to Guard.`,
    `Fill one bar of the Super meter, then press ${key(b, 'super')}. ${partner ? `Tag with ${key(b, 'slot3')} to send in a rested hero; p` : 'P'}ress ${cleanseKey(b)} to Cleanse a root or slow.`,
  ];
}

/** The pick-specific card arguments (snag, snag slot, partner, action-bar names of the controlled hero), so the card names Blast/Flame like the bar. */
export function firstRunPickArgs(player: string, partner?: string, partner2?: string): { snag: boolean; snagSlot: number | undefined; hasPartner: boolean; names: readonly [string, string] | undefined } {
  return { snag: anySnag([player, partner, partner2].filter((x) => x !== undefined)), snagSlot: ARCADE_SNAG_SLOT[player], hasPartner: partner !== undefined, names: leadAbilityNames(player) };
}

/** One short line for a short desktop window (QA r31): the keys that matter in the first seconds; Help, Controls has the rest. */
export function firstRunShortLine(b: Bindings, snag = true, partner = true, names?: readonly [string, string], snagSlot?: number): string {
  // When one of the two attack boxes is Snag it is named once, with both of its keys, never "Snag 1 ... Snag C".
  const own = snag ? snagSlot : undefined;
  const attack = (i: 0 | 1, a: GameAction, fallback: string): string => (own === i ? `Snag ${snagKeys(b, a).join(' or ')}` : `${names?.[i] ?? fallback} ${key(b, a)}`);
  const parts = [attack(0, 'slot1', 'Attack'), attack(1, 'slot2', 'Second attack'), ...(snag && own === undefined ? [`Snag ${key(b, 'capture')}`] : []), `Dash ${key(b, 'dash')}`, `Guard ${key(b, 'guard')} (hold)`, `Super ${key(b, 'super')}`, ...(partner ? [`Tag ${key(b, 'slot3')}`] : [])];
  return `Move ${moveKeys(b)}. ${parts.join(', ')}.`;
}

/** Fallback when no FIGHT_OVER_EVENT arrives (a replay, a round that starts mid-way): the card still shows after this long. */
export const INTRO_FALLBACK_MS = 7000;

/** Registry keys of a live super cut and a live tag call. Literals keep banner-lanes and arcade-hud out of this chunk (as event-fx does); a test pins them to CUT_KEY / TAG_CALL_KEY. */
export const CARD_WAIT_KEYS = { cut: 'tte.cut', tagCall: 'tte.tagCall', banner: 'tte.banner' } as const;
/** While the arena is busy the reveal re-checks this often (not 2500 or 7000: the e2e harness stretches those timers). */
export const IDLE_POLL_MS = 100;
/** Never wait for ever on a leaked key: the card shows after 12 s of polls. */
export const CARD_WAIT_CAP_POLLS = 120;

/** True while a super cut-in or a tag call is on screen, so the card must neither appear nor stay. */
export function arenaBusy(reg: { get(key: string): unknown } | undefined): boolean {
  if (!reg) return false;
  if (reg.get(CARD_WAIT_KEYS.cut) === true) return true;
  const tag = reg.get(CARD_WAIT_KEYS.tagCall) as { w?: number } | null | undefined;
  return (tag?.w ?? 0) > 0;
}

/** True while a round banner (ROUND 1, FIGHT!) is drawn: the card never appears over it. */
export function bannerUp(reg: { get(key: string): unknown } | undefined): boolean {
  return reg?.get(CARD_WAIT_KEYS.banner) === true;
}

/** `window.setTimeout` whose callback does nothing when the page is already gone (a test's DOM torn down before the timer fires). */
function afterMs(fn: () => void, ms: number): number {
  return window.setTimeout(() => { if (typeof window !== 'undefined') fn(); }, ms);
}

/** Calls `go` now when `blocked()` is false; otherwise re-checks every `pollMs` and calls it on the first idle check (or after `capPolls` checks). Never while `held()`, which does not count towards the cap. Returns cancel. */
export function whenIdle(blocked: () => boolean, go: () => void, pollMs = IDLE_POLL_MS, capPolls = CARD_WAIT_CAP_POLLS, held: () => boolean = () => false): () => void {
  if (!held() && !blocked()) {
    go();
    return () => undefined;
  }
  let polls = 0;
  let timer = 0;
  const check = (): void => {
    if (!held()) polls += 1;
    if (!held() && (polls >= capPolls || !blocked())) {
      go();
      return;
    }
    timer = afterMs(check, pollMs);
  };
  timer = afterMs(check, pollMs);
  return () => { window.clearTimeout(timer); };
}

/** `whenReady` for a real game: runs `go` once the Arena scene has built the arena (after the loading screen, never over it). `go` gets a busy probe (a cut or tag call is live). */
export function afterArenaCreate(game: object): (go: (busy?: () => boolean) => void, dropped?: () => void) => void {
  return (go, dropped) => {
    // A stand-in game without scenes (unit tests) shows the card at once.
    const g = game as Partial<Phaser.Game>;
    if (!g.scene || !g.events) {
      go();
      return;
    }
    const sceneManager = g.scene;
    const events = g.events;
    const busy = (): boolean => arenaBusy(g.registry);
    // A super cut or tag call before the reveal means the fight is under way: no card this session (it never shows late, over a fight, after a super).
    let cued = false;
    const onCue = (): void => {
      cued = true;
    };
    // Only a round banner holds the reveal back (a short wait); the cut and tag call drop the card instead.
    const blocked = (): boolean => bannerUp(g.registry);
    let dead = false;
    let cancelWait = (): void => undefined;
    let cancelIntro = (): void => undefined;
    // The round ended while the card was held back: no card this battle (it shows in the next one).
    const drop = (): void => {
      cleanup();
      dropped?.();
    };
    const onPreload = (): void => {
      if (dead) return;
      const scene = sceneManager.getScene('Arena') as Phaser.Scene | null | undefined;
      // The card waits for the sim's FIGHT! banner to end (FIGHT_OVER_EVENT), not a wall-clock guess: a slow machine runs fewer
      // ticks per second. INTRO_FALLBACK_MS covers a round that never announces FIGHT!.
      const later = (): void => {
        if (dead) return;
        let done = false;
        const stop = (): void => {
          window.removeEventListener(FIGHT_OVER_EVENT, reveal);
          window.clearTimeout(fallback);
        };
        const reveal = (): void => {
          if (done || dead) return;
          done = true;
          stop();
          // A live super cut or tag call holds the reveal until it is over.
          if (cued || busy()) {
            drop();
            return;
          }
          cancelWait = whenIdle(blocked, () => {
            if (cued || busy()) {
              drop();
              return;
            }
            cleanup();
            go(busy);
          }, IDLE_POLL_MS, CARD_WAIT_CAP_POLLS, isPauseDialogOpen);
        };
        const fallback = afterMs(reveal, INTRO_FALLBACK_MS);
        cancelIntro = stop;
        window.addEventListener(FIGHT_OVER_EVENT, reveal);
      };
      // From CREATING on the arena is already being built, so its 'create' event may have fired.
      if (scene && arenaCreatePending(scene.sys.settings.status)) {
        const sceneEvents = scene.events;
        sceneEvents.once('create', later);
        cancelIntro = () => sceneEvents.off('create', later);
      } else later();
    };
    /** Safe to call twice: clears every timer and listener this setup holds (also on game destroy, so a quit never reveals a detached card). */
    function cleanup(): void {
      if (dead) return;
      dead = true;
      cancelWait();
      cancelIntro();
      window.removeEventListener(SUPER_CUT_EVENT, onCue);
      window.removeEventListener(TAG_CALL_EVENT, onCue);
      window.removeEventListener(ROUND_OVER_EVENT, drop);
      events.off(PRELOAD_READY, onPreload);
      events.off('destroy', cleanup);
    }
    window.addEventListener(SUPER_CUT_EVENT, onCue);
    window.addEventListener(TAG_CALL_EVENT, onCue);
    window.addEventListener(ROUND_OVER_EVENT, drop);
    events.once('destroy', cleanup);
    // The Arena starts only after Preload finishes, by which time every scene is registered.
    events.once(PRELOAD_READY, onPreload);
  };
}

/** The card element with its text and Got it button (listeners are wired by `firstRunHint`). */
function buildCard(keys: Bindings | undefined, snag: boolean, snagSlot: number | undefined, partner: boolean, names: readonly [string, string] | undefined, oneLine: boolean): { card: HTMLElement; done: HTMLElement } {
  // Keys handed in (two players at one keyboard) are always named; otherwise a player who has used a pad is told its buttons.
  const pad = keys === undefined && padInHand();
  const bindings = keys ?? getBindings();
  const card = el('div', FIRST_RUN_HINT_ID);
  card.id = FIRST_RUN_HINT_ID;
  card.setAttribute('role', 'note');
  card.append(el('h2', undefined, 'First blood'));
  // On a short window (1280x720) the card shrinks and drops its footer so it ends above the hero's wings instead of covering them.
  const short = oneLine || (typeof window !== 'undefined' && window.innerHeight <= COMPACT_BELOW);
  // A short window gets one line (QA r31), not three, so little of the arena is covered. So do two players: their card stands above
  // both action bars, where three lines reach the heroes (tips-card-large-windows-1228).
  // Two players read one card, and it names only the first player's controls.
  const whose = oneLine ? 'Player 1: ' : '';
  const texts = (): readonly string[] => {
    if (short) return [`${whose}${pad ? padFirstRunShortLine(snagSlot, partner, names) : firstRunShortLine(bindings, snag, partner, names, snagSlot)}`];
    return pad ? padFirstRunLines(snagSlot, partner, names) : firstRunLines(bindings, snag, snagSlot, partner, names);
  };
  const lines = texts().map((line) => el('p', short ? 'firstRunOne' : undefined, line));
  card.append(...lines);
  // A gamepad layout saved in another tab applies to the running fight; its keys do not.
  if (pad) followKeys(card, () => { texts().forEach((line, i) => { const p = lines[i]; if (p) p.textContent = line; }); });
  if (!short) card.append(el('p', 'firstRunMore', `Every ${pad ? 'button' : 'key'} is listed under Help, Controls.`));
  const done = el('button', 'firstRunDone', 'Got it');
  done.setAttribute('type', 'button');
  return { card, done };
}

/** Tab, Escape, Shift P (they work the pause screen), modifier keys alone, browser shortcuts and a right or middle click are not a move. */
function isNotAMove(e: Event): boolean {
  if (e instanceof MouseEvent) return e.button > 0;
  return e instanceof KeyboardEvent && (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab' || e.key === 'Escape' || e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta' || (e.shiftKey && e.code === 'KeyP'));
}

/** Removes the card once its opacity transition ends, or after FIRST_RUN_REMOVE_MS, whichever comes first. */
function removeAfterFade(card: HTMLElement, removeCard: () => void): void {
  const gone = afterMs(removeCard, FIRST_RUN_REMOVE_MS);
  card.addEventListener('transitionend', (e) => {
    if (e.target !== card || e.propertyName !== 'opacity') return;
    window.clearTimeout(gone);
    removeCard();
  });
}

/** Polls `busy` until the card has ended; a live super cut or tag call removes the card on the spot. */
function watchBusy(busy: () => boolean, ended: () => boolean, fadeNow: () => void): void {
  const watch = (): void => {
    if (ended()) return;
    if (busy()) fadeNow();
    else afterMs(watch, IDLE_POLL_MS);
  };
  afterMs(watch, IDLE_POLL_MS);
}

/** `readingTimer` that also stands still under a covering notice: once the notice goes, the full `ms` starts again. Returns cancel. */
function uncoveredTimer(fn: () => void, ms: number): () => void {
  let stop = (): void => undefined;
  let covered = true;
  let poll = 0;
  const check = (): void => {
    const now = screenCovered();
    if (now !== covered) {
      covered = now;
      stop();
      if (!now) {
        stop = readingTimer(() => {
          // Covered since the last poll: the next uncovered one starts the time again.
          if (screenCovered()) covered = true;
          else {
            window.clearTimeout(poll);
            fn();
          }
        }, ms);
      }
    }
    poll = afterMs(check, IDLE_POLL_MS);
  };
  check();
  return () => {
    window.clearTimeout(poll);
    stop();
  };
}

/** The card, or null when it was already seen. */
export function firstRunHint(
  store: Store | undefined = safeLocalStorage(),
  fadeMs = FIRST_RUN_MS,
  /** Calls its argument once the arena exists (the card must not sit over the loading screen); default: now. */
  whenReady: (go: (busy?: () => boolean) => void, dropped?: () => void) => void = (go) => { go(); },
  /** False when none of the player's heroes has Snag: the card then leaves the Snag line out. */
  snag = true,
  /** Which ability box (0 or 1) of the player's first hero holds Snag, so the card names that key as Snag, not Strike. */
  snagSlot?: number,
  /** False when the team has one hero: the card then leaves the Tag line out. */
  partner = true,
  /** The lead hero's two ability names from the action bar (Blast, Flame); absent: Attack and Second attack. */
  names?: readonly [string, string],
  /** The keys the card names: two players at one screen pass Player 1's set, which drops Player 2's keys. Absent: the player's own keys, or pad buttons once a pad was used. */
  bindings?: Bindings,
  /** The one-line form whatever the window's height (two players at one screen). */
  oneLine = false,
): HTMLElement | null {
  if (firstRunSeen(store)) return null;
  const { card, done } = buildCard(bindings, snag, snagSlot, partner, names, oneLine);
  done.addEventListener('click', () => {
    stopTimer();
    window.removeEventListener('keydown', onInput, true);
    window.removeEventListener('pointerdown', onInput, true);
    window.removeEventListener(ROUND_OVER_EVENT, fade);
    window.removeEventListener(FIGHT_SETTLED_EVENT, onSettled);
    window.removeEventListener(SUPER_CUT_EVENT, fadeNow);
    window.removeEventListener(TAG_CALL_EVENT, fadeNow);
    ended = true;
    markSeen(store);
    card.remove();
  });
  card.append(done);
  // Safari before 16 (and Chrome before 105) has no container units, so the stylesheet's `bottom` is lost: above the bar, or both bars.
  if (typeof CSS !== 'undefined' && !CSS.supports('top', '1cqh')) card.style.bottom = oneLine ? '23%' : '14%';
  // The card gets out of the way on its own: after the delay, or at the first move or tap (a held key is a move; so is a pad press).
  // Its position is CSS (a low strip above the action bar on a desktop, the top-left corner on a phone), clear of the fighters at round start.
  // Once faded it leaves the DOM (a removal timer, or transitionend first), so no invisible Got it stays tappable; the listeners remove themselves.
  const removeCard = (): void => {
    window.removeEventListener(SUPER_CUT_EVENT, fadeNow);
    window.removeEventListener(TAG_CALL_EVENT, fadeNow);
    card.remove();
  };
  const fade = (): void => {
    stopTimer();
    window.removeEventListener('keydown', onInput, true);
    window.removeEventListener('pointerdown', onInput, true);
    window.removeEventListener(ROUND_OVER_EVENT, fade);
    window.removeEventListener(FIGHT_SETTLED_EVENT, onSettled);
    ended = true;
    markSeen(store);
    card.classList.add('firstRunFade');
    // The cut and tag listeners stay until the card is gone: a tap on Super starts this fade first, and the card (still on screen for 1.5 s) must leave at once when the cut-in starts (QA r91).
    removeAfterFade(card, removeCard);
  };
  /** The fight has run FIGHT_SETTLED_TICKS past FIGHT!: fade on fight time. The wall-clock timer stays the fallback. */
  const onSettled = (): void => {
    fade();
  };
  /** A super cut-in or tag call covers the arena: the card is removed on the spot, not faded (a 0.12 s fade still showed in qa-r49/r50 screenshots). */
  const fadeNow = (): void => {
    fade();
    removeCard();
  };
  const onInput = (e: Event): void => {
    // What works the pause screen is not a move, the Pause button included (its press comes before the screen is up); a click on
    // Got it is handled by the button.
    if (isNotAMove(e) || isPauseDialogOpen() || screenCovered()) return; // "The graphics stopped." has them
    // Two players: the card names Player 1's controls, so Player 2's keys do not take it from them.
    if (oneLine && e instanceof KeyboardEvent && PLAYER_TWO_CODES.has(e.code)) return;
    if (e.target instanceof Element && (card.contains(e.target) || e.target.closest('#pauseButton'))) return;
    fade();
  };
  let stopTimer = (): void => undefined;
  let ended = false;
  card.classList.add('firstRunWait');
  whenReady((busy) => {
    card.classList.remove('firstRunWait');
    // A super cut or tag call that begins after the reveal (its event can lag the registry key) removes the card on the spot.
    if (busy) watchBusy(busy, () => ended, fadeNow);
    stopTimer = uncoveredTimer(fade, fadeMs);
    window.addEventListener('keydown', onInput, true);
    window.addEventListener('pointerdown', onInput, true);
    // Two players with Player 1 on keys: the pads are the other player's.
    if (!(oneLine && bindings)) watchPadMoves(card, () => ended, fade, oneLine);
    // The round ends before the card has timed out: it leaves at once instead of covering the result.
    window.addEventListener(ROUND_OVER_EVENT, fade);
    window.addEventListener(FIGHT_SETTLED_EVENT, onSettled);
    window.addEventListener(SUPER_CUT_EVENT, fadeNow);
    window.addEventListener(TAG_CALL_EVENT, fadeNow);
  }, () => { card.remove(); });
  return card;
}
