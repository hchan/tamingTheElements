import { RoundPhase, StatusId, SwapBlock, type RenderActionBar, type RenderArcade, type RenderView } from '@core/index';
import { MagicSpell, elementalSpell } from '@core/lazy-index';
import { elementalNotice } from './swap-notice';
import { TRAP_ANSWER_TICKS } from './trap-refusal';

export const FREEZE_MISS_LINE = "Can't freeze the foe right now";

interface Press { readonly at: number; readonly hero: number; readonly readyTick: number; blocked: boolean }

/**
 * With magic on, a water hero's ready and paid-for Freeze press is refused with nothing spent when the foe is out of reach,
 * dashing, invulnerable or already rooted or root-immune. The box reads ready throughout, so the press is watched and,
 * once the sim can no longer take it, answered. View only.
 */
export class FreezePresses {
  private readonly pending: [Press | undefined, Press | undefined] = [undefined, undefined];

  /** A press to watch; only one the elemental line had nothing to say about. */
  watch(arcade: RenderArcade, bar: RenderActionBar, team: 0 | 1, magic: number | undefined): void {
    const e = bar.elemental;
    if (!e || magic === undefined || elementalSpell(e.kind) !== MagicSpell.Freeze) return;
    // A waiting press already lost to a stun or the like gets no line, so it must not swallow this one.
    if (this.pending[team]?.blocked !== false) this.pending[team] = { at: arcade.gameTick, hero: arcade.active(team), readyTick: e.readyTick, blocked: false };
  }

  /** After every sim tick: the line for `team`'s press once it is certainly refused, else undefined. */
  due(view: RenderView, arcade: RenderArcade, team: 0 | 1, magic: number | undefined, inputDelay: number): string | undefined {
    const press = this.pending[team];
    if (!press) return undefined;
    const bar = view.actionBar(team);
    // Cast, tagged out or the fight stopped: nothing to explain.
    if (!bar?.elemental || arcade.phase !== RoundPhase.fight || arcade.active(team) !== press.hero || bar.elemental.readyTick !== press.readyTick) {
      this.pending[team] = undefined;
      return undefined;
    }
    press.blocked ||= (arcade.swapBlock(team) & (SwapBlock.busy | SwapBlock.stun)) !== 0;
    view.forEachStatus(press.hero, (s) => { press.blocked ||= s.id === StatusId.silenced; });
    if (arcade.gameTick - press.at <= TRAP_ANSWER_TICKS + inputDelay) return undefined;
    this.pending[team] = undefined;
    // Not free to act, or short of orbs by now: the foe is not known to be the reason.
    return press.blocked || elementalNotice(true, bar.tick, bar.elemental, magic) !== undefined ? undefined : FREEZE_MISS_LINE;
  }
}
