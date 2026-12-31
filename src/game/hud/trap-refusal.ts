import { RoundPhase, SwapBlock, TRAP_VIEW_STRIDE, type RenderActionBar, type RenderArcade } from '@core/index';
import { STAGE_ELEMENTS } from '../fx/element-colors';
import { trapFullLine, trapStock } from './action-bar-tips';
import { ceilSecs } from './stun-secs';

/** Game ticks after a press before an unplanted trap is answered: past the sim's press buffer (trap-refusal.dom.test.ts holds it there). */
export const TRAP_ANSWER_TICKS = 10;

interface Press { readonly at: number; readonly hero: number; readonly readyTick: number; busy: boolean }

/**
 * Why a ready, free hero's trap was not planted. The sim has two such reasons left, a rock (Earth stages only) and a trap too
 * close (anyone's); the view does not work out the spot, so it names one only when the other cannot be.
 */
function spotLine(a: Pick<RenderArcade, 'stage' | 'patchCount' | 'traps'>): string | undefined {
  const rock = STAGE_ELEMENTS[a.stage - 1] === 'earth' && a.patchCount > 0;
  const near = a.traps.some((kind, i) => i % TRAP_VIEW_STRIDE === 0 && kind !== 0);
  if (rock) return near ? 'No room for a trap here' : "Can't set a trap on rock";
  return near ? 'Too close to another trap' : undefined;
}

/**
 * Arcade: each team's Trap press the sim has not taken yet. It keeps a refused press for a few ticks and may still plant it,
 * so the reason is only said once that has passed with no plant. View only.
 */
export class TrapPresses {
  private readonly pending: [Press | undefined, Press | undefined] = [undefined, undefined];

  /** A press to watch; a second press adds no second answer, but one made free replaces one made to wait by a stun or the like. */
  watch(arcade: RenderArcade, bar: RenderActionBar, team: 0 | 1): void {
    const waiting = this.pending[team];
    const free = (arcade.swapBlock(team) & (SwapBlock.busy | SwapBlock.stun)) === 0;
    if (bar.trap && (!waiting || (waiting.busy && free))) this.pending[team] = { at: arcade.gameTick, hero: arcade.active(team), readyTick: bar.trap.readyTick, busy: false };
  }

  forget(team: 0 | 1): void { this.pending[team] = undefined; }

  /** After every sim tick: the line for `team`'s press once it is certainly refused, else undefined. */
  due(arcade: RenderArcade, team: 0 | 1, actionBar: () => RenderActionBar | undefined, inputDelay: number): string | undefined {
    const press = this.pending[team];
    if (!press) return undefined;
    const bar = actionBar();
    // Planted, tagged out or the fight stopped: nothing to explain.
    if (!bar?.trap || arcade.phase !== RoundPhase.fight || arcade.active(team) !== press.hero || bar.trap.readyTick !== press.readyTick) {
      this.forget(team);
      return undefined;
    }
    press.busy ||= (arcade.swapBlock(team) & (SwapBlock.busy | SwapBlock.stun)) !== 0;
    if (arcade.gameTick - press.at <= TRAP_ANSWER_TICKS + inputDelay) return undefined;
    this.forget(team);
    const stock = trapStock(bar.trap, arcade.heroId(press.hero), bar.elemental?.kind);
    const full = trapFullLine(stock);
    if (full !== undefined) return full;
    const left = bar.trap.readyTick - bar.tick;
    if (left > 0) return `${stock.name} ready in ${String(ceilSecs(left))}s`;
    // Still cooling at the press, or not free to act since: the spot is not known to be the reason.
    return press.readyTick > press.at || press.busy ? undefined : spotLine(arcade);
  }
}
