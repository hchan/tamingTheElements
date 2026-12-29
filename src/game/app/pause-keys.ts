/**
 * The pause screen's key list: the Help page's rows (ui/screens/help-controls, live bindings) cut down to what this fight's
 * heroes have. What they have is read from the same boxes the action bar draws.
 */
import { Cmd, type RenderView } from '@core/index';
import { controlSections } from '@ui/screens/help-controls';
import type { PauseKeys } from '../a11y/pause-dialog';
import { arcadeBarOf, buildSlots } from '../hud/action-bar';
import { SNAG_SPRITE, type SlotKind } from '../hud/action-bar-types';
import type { Bindings } from '../platform/input/bindings';

/** One player of the fight. */
export interface PauseKeysSeat {
  readonly team: 0 | 1;
  /** The keys their agent reads now. */
  readonly bindings: () => Bindings;
  /** Whether they last played on a gamepad. */
  readonly byPad: () => boolean;
}

const KIND_ACTION: Readonly<Partial<Record<SlotKind, string>>> = {
  capture: 'Snag (some heroes)',
  trap: 'Trap',
  elemental: 'Element',
  super: 'Super',
  guard: 'Guard (hold)',
  dash: 'Dash',
  weather: 'Weather',
  charge: 'Charge',
  cleanse: 'Cleanse',
  run: 'Run Away / Run Towards',
};

/** The Help row names a team's fighter can use now; undefined before there is a fighter. */
function usable(view: RenderView, team: 0 | 1): Set<string> | undefined {
  const bar = view.actionBar(team);
  const arcade = view.arcade();
  if (!bar || !arcade) return undefined;
  const extras = arcadeBarOf(arcade, team, true);
  const out = new Set<string>(['Move']);
  for (const s of buildSlots(bar, undefined, extras)) {
    if (s.kind === 'ability') {
      out.add(s.cmd === Cmd.primary ? 'Attack' : 'Second attack');
      if (s.sprite === SNAG_SPRITE) out.add('Snag (some heroes)');
    } else if (s.kind === 'swap') out.add(s.cmd === Cmd.swap1 ? 'Tag' : 'Tag 2');
    // A ranged hero's Charge box stands dimmed: there is no Charge to press.
    else if (!(s.kind === 'charge' && extras.chargeIn < 0)) out.add(KIND_ACTION[s.kind] ?? '');
  }
  if (arcade.benchHealState(team).hasPartner) {
    out.add('Bench Heal');
    if (out.has('Cleanse')) out.add('Partner Cleanse');
  }
  return out;
}

/** Help's two movement rows are named differently ("Move (up, left, ...)" for Player 1's keys). */
const plain = (action: string): string => (action.startsWith('Move') ? 'Move' : action);

/** One player's words per action, from their keyboard or pad section of Help. */
function words(seat: PauseKeysSeat, keyboard: 'first' | 'second', byPad: boolean, assist: boolean): Map<string, string> {
  const at = byPad ? 2 : keyboard === 'first' ? 0 : 1;
  const rows = controlSections(seat.bindings(), assist)[at]?.rows ?? [];
  return new Map(rows.map((r) => {
    const action = plain(r.action);
    // Help lists the key only; the chord works too (the pad's words already say so).
    const chord = action === 'Bench Heal' && !byPad ? (r.keys === 'unbound' ? 'Hold Down + Element' : `${r.keys}, or hold Down + Element`) : r.keys;
    // The list only shows partner rows when there is one, so Help's opening words go.
    return [action, chord.replace(/^With a partner, hold Down and press /, 'Hold Down + ')];
  }));
}

/**
 * The list for `seats` (one, or two on one keyboard). A player alone also sees the pad's column once a pad is in use; of two,
 * each column follows that player's device. `assist`: the fight has the partner call (Player 1's).
 */
export function pauseKeys(view: RenderView, seats: readonly PauseKeysSeat[], padSeen: boolean, assist: boolean): PauseKeys | undefined {
  const two = seats.length > 1;
  const columns: { head: string; has: Set<string>; words: Map<string, string> }[] = [];
  for (const [i, seat] of seats.entries()) {
    const has = usable(view, seat.team);
    if (!has) return undefined;
    const calls = assist && i === 0;
    if (calls) has.add('Assist');
    if (two) columns.push({ head: `Player ${String(i + 1)}`, has, words: words(seat, i === 0 ? 'first' : 'second', seat.byPad(), calls) });
    else {
      columns.push({ head: 'Keys', has, words: words(seat, 'first', false, calls) });
      if (padSeen) columns.push({ head: 'Gamepad', has, words: words(seat, 'first', true, calls) });
    }
  }
  const first = seats[0];
  if (!first) return undefined;
  // Help's order: Player 1's keyboard rows, which name every action.
  const rows = (controlSections(first.bindings(), assist)[0]?.rows ?? [])
    .map((r) => plain(r.action))
    .filter((a) => columns.some((c) => c.has.has(a)))
    .map((a) => [a === 'Snag (some heroes)' ? 'Snag' : a, ...columns.map((c) => (c.has.has(a) ? c.words.get(a) ?? '-' : '-'))]);
  return { heads: ['Action', ...columns.map((c) => c.head)], rows };
}
