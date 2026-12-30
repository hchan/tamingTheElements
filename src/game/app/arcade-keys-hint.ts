import { el } from '@ui/dom';
import { followKeys } from '@ui/screens/follow-save';
import { controlsHint, P2_BINDINGS, playerOneForLocalTwo } from '../input/local-two';
import { getBindings, type Bindings } from '../platform/input/bindings';
import { FIGHT_OVER_EVENT, ROUND_OVER_EVENT, SEAT_DEVICE_EVENT, type SeatDevice } from '../platform/battle-window-events';
import { startsOnPad } from '../platform/input/pad-join';
import { padControlsHint } from './pad-hints';
import { uncoveredTimer } from './uncovered-timer';

/** DOM id of the battle key hint paragraph. */
export const ARCADE_KEYS_HINT_ID = 'arcadeKeysHint';
/** How long the battle key hint stays before it fades out (the keys stay on the pause screen and Help). */
const KEYS_HINT_MS = 8000;
/** Shows the hint anyway when no FIGHT! banner ever ends (a round that starts mid-way). Long on purpose: a slow machine (SwiftShader e2e) can take over 7 s to reach the banner and the fallback must not beat it. */
const KEYS_HINT_FALLBACK_MS = 30000;

/** Takes the newest hint off the window: a battle left mid-round must not keep its listeners and timer. */
let dropLive: (() => void) | undefined;
export function dropKeysHint(): void {
  dropLive?.();
  dropLive = undefined;
}

/**
 * Both players' controls as words (keys, or pad buttons for a player on a gamepad), a band along the left of a local two-player battle,
 * a quarter of the way down the 16:9 picture (measured with #game's container units, so at any size): under the top HUD, the partner
 * portraits and the day-phase line, over the heads of the heroes at their start spots, and above the first-fight card and both action
 * bars. Fades out after `KEYS_HINT_MS`, and goes at once when a round ends. `team` is the heroes
 * a side: a Tag key is listed only where there is a partner for it (Tag from 2, Tag 2 from 3).
 */
export function keysHint(fadeMs = KEYS_HINT_MS, team = 3): HTMLElement {
  const forTeam = (b: Bindings): Bindings => ({ ...b, slot3: team >= 2 ? b.slot3 : [], slot4: team >= 3 ? b.slot4 : [] });
  // One line per player, core controls only (the full list stays on the pause screen and Help): at Smallest it was six wrapped lines.
  const p = el('p', undefined, '');
  const lines = [el('span', undefined, ''), el('span', undefined, '')] as const;
  // The fight keeps the keys it starts with, whatever is saved later (another tab's rebind).
  const keys = [playerOneForLocalTwo(getBindings()), P2_BINDINGS] as const;
  const onPad: [boolean, boolean] = [startsOnPad(0), startsOnPad(1)];
  const write = (side: 0 | 1, byPad: boolean): void => {
    onPad[side] = byPad;
    const who = `Player ${String(side + 1)}`;
    lines[side].textContent = byPad ? padControlsHint(who, team) : controlsHint(who, forTeam(keys[side]), true);
  };
  write(0, onPad[0]);
  write(1, onPad[1]);
  p.append(lines[0], el('br', undefined, ''), lines[1]);
  const follow = (e: Event): void => {
    const { side, pad } = (e as CustomEvent<SeatDevice>).detail;
    if (side === 0 || side === 1) write(side, pad);
  };
  window.addEventListener(SEAT_DEVICE_EVENT, follow);
  // A gamepad layout, unlike the keys, applies to the running fight at once.
  followKeys(p, () => { write(0, onPad[0]); write(1, onPad[1]); });
  p.id = ARCADE_KEYS_HINT_ID;
  p.style.cssText =
    'position:absolute;left:4px;top:calc((100cqh - min(100cqh,56.25cqw)) / 2 + min(100cqh,56.25cqw) * 0.25);max-width:calc(100% - 8px);width:fit-content;margin:0;padding:3px 6px;box-sizing:border-box;background:rgba(10,10,14,.92);border-radius:4px;z-index:4;font-size:14px;font-size:max(14px,11px);line-height:1.25;pointer-events:none;color:#f6efe2;transition:opacity 1s';
  // Safari before 16 (and Chrome before 105) has no container units and drops that `top`: a share of the arena instead.
  if (typeof CSS !== 'undefined' && !CSS.supports('top', '1cqh')) p.style.top = '25%';
  // Hidden under the FIGHT! banner (at the Smallest display size it wraps to 6 lines and covers it); it shows when the banner has
  // run out and fades `fadeMs` later. The event name comes from the platform leaf module, which keeps first-run-hint out of this chunk.
  p.style.visibility = 'hidden';
  let shown = false;
  let stopFade = (): void => undefined;
  const reveal = (): void => {
    if (shown) return;
    shown = true;
    window.removeEventListener(FIGHT_OVER_EVENT, reveal);
    window.clearTimeout(fallback);
    p.style.visibility = '';
    // Harmless if the battle view has gone by then (the timer only touches this detached node).
    stopFade = uncoveredTimer(() => {
      p.style.opacity = '0';
    }, fadeMs);
  };
  const fallback = window.setTimeout(reveal, KEYS_HINT_FALLBACK_MS);
  window.addEventListener(FIGHT_OVER_EVENT, reveal);
  const drop = (): void => {
    window.removeEventListener(ROUND_OVER_EVENT, drop);
    window.removeEventListener(SEAT_DEVICE_EVENT, follow);
    window.removeEventListener(FIGHT_OVER_EVENT, reveal);
    window.clearTimeout(fallback);
    stopFade();
    shown = true;
    p.style.visibility = 'hidden';
  };
  window.addEventListener(ROUND_OVER_EVENT, drop);
  dropLive = drop;
  return p;
}
