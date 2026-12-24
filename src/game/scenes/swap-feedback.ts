import type Phaser from 'phaser';
import { Cmd, RoundPhase, type RenderArcade, type RenderView } from '../../core';
import type { Announcer } from '../a11y/announcer';
import { SWAP_BUSY_LINE, SWAP_BUSY_TICKS, SwapNotice, busySwapDue, elementalNotice, swapRefusalLine, swapSlotOf } from '../hud/swap-notice';
import { benchHealNotice } from '../hud/bench-heal-notice';
import { magicSeen } from '../hud/magic-orbs';
import { screenBox } from '../hud/screen-box';
import { getPrefs } from '../platform/a11y/prefs';
import type { RefusalAudio } from '../audio/arcade-audio';
import { SuperHoldClock, actionRefusal, chargeLineFor, runLineFor } from './arena-logic';

/** What the feedback reads from its scene; getters, because these are created after the scene is. View only. */
export interface SwapFeedbackContext {
  readonly scene: Phaser.Scene;
  readonly view: () => RenderView | undefined;
  readonly audio: () => { audio: unknown } | undefined;
  readonly announcer: () => Announcer | undefined;
  readonly inputDelay: () => number;
  /** The team the local player controls (1 for the online guest); 0 when omitted. */
  readonly side?: () => 0 | 1;
  /** Local two-player: both teams are players; false when omitted. */
  readonly bothPlayers?: () => boolean;
}

/** A Super box that shows how far a hold has run (hud/action-bar-view.ts). */
interface HoldBox { holdFill?: number | undefined }

/** Arcade: the refusal lines for swap, Super and Weather presses (hud/swap-notice.ts), with the pending-swap state. */
export class SwapFeedback {
  private readonly notice: SwapNotice;
  /** The game tick of a swap press nothing visible explained, until a tag-in lands (else the busy line shows); -1 none. */
  private pendingSwap = -1;
  /** True once the match has shown it runs magic (`magicSeen`, as the orbs and the action bar read it). */
  private magicOn = false;
  /** Super was held while the sim needs the hold: letting go before the cast gets a line. */
  private holdingSuper = false;
  /** Each team's running Super hold, 0..1 (undefined: none, or not a player's team). */
  private readonly holds: [number | undefined, number | undefined] = [undefined, undefined];
  private readonly holdClocks = [new SuperHoldClock(), new SuperHoldClock()] as const;

  constructor(private readonly ctx: SwapFeedbackContext) {
    this.notice = new SwapNotice(ctx.scene, () => getPrefs().reduceMotion, () => screenBox(ctx.scene));
  }

  /** The line currently shown ('' when none). */
  get current(): string { return this.notice.current; }

  destroy(): void {
    this.holdTone(undefined);
    this.notice.destroy();
  }

  update(now: number): void { this.notice.update(now); }

  /** A tag-in landed: the swap-refused line (if one is still up) is stale, and would sit under the arriving hero's banner. */
  clearOnTagIn(): void {
    this.notice.clear();
    this.pendingSwap = -1;
  }

  private side(): 0 | 1 { return this.ctx.side?.() ?? 0; }

  /** The local team's magic pool, undefined while the match runs without magic. */
  private magicOf(arcade: RenderArcade): number | undefined {
    this.magicOn = magicSeen(this.magicOn, arcade.magic);
    return this.magicOn ? arcade.magic[this.side()] : undefined;
  }

  private refuseSound(): void {
    (this.ctx.audio()?.audio as { refuse?: () => void } | undefined)?.refuse?.();
  }

  /** Arcade: explains a swap press the sim is about to refuse, from the sim's own rules (`RenderArcade.swapBlock`). View only. */
  noteSwap(swaps: number): void {
    const view = this.ctx.view();
    const arcade = view?.arcade();
    const side = this.side();
    const bar = view?.actionBar(side);
    if (!view || !arcade || !bar) return;
    // A hit-stop skips the swap on this tick but the press is sent again (without another noteSwap), so it is not a refusal
    // yet; arm the busy line anyway (the game tick stands still, so the grace only runs once play resumes).
    if (arcade.frozen) {
      if (this.pendingSwap < 0) this.pendingSwap = arcade.gameTick;
      return;
    }
    const line = swapRefusalLine(arcade.swapBlock(side, swapSlotOf(swaps)), bar.swapReadyTick - bar.tick);
    if (line !== undefined) {
      this.notice.show(line, this.ctx.scene.time.now);
      this.refuseSound();
    } else if (this.pendingSwap < 0) {
      // Only `busy` refuses it (block-stun, a dash or its recovery, a charge, hard crowd control, a super, weather
      // recovery), or a dash, charge or weather cast this same press starts will: if no tag-in follows, say so.
      this.pendingSwap = arcade.gameTick;
    }
  }

  /** A swap the sim has not taken SWAP_BUSY_TICKS game ticks after the press (plus the online input delay; hit-stop does not count): say so. */
  checkBusySwap(gameTick: number | undefined): void {
    if (gameTick === undefined || !busySwapDue(this.pendingSwap, gameTick, SWAP_BUSY_TICKS + this.ctx.inputDelay())) return;
    this.pendingSwap = -1;
    this.notice.show(SWAP_BUSY_LINE, this.ctx.scene.time.now);
    this.refuseSound();
  }

  private holdTone(progress: number | undefined): void {
    (this.ctx.audio()?.audio as Pick<RefusalAudio, 'holdRise'> | undefined)?.holdRise?.(progress);
  }

  /** How far `team`'s Super hold has run, or undefined. */
  holdFill(team: 0 | 1): number | undefined { return this.holds[team]; }

  /** Once a frame: the fill on each player's Super box (`bar2`: local Player 2's) and the rising tone, which a pause or hit-stop silences. View only. */
  syncHold(paused: boolean, bar?: HoldBox, bar2?: HoldBox): void {
    if (bar) bar.holdFill = this.holds[this.side()];
    if (bar2) bar2.holdFill = this.holds[1];
    const running = this.holds.filter((p) => p !== undefined);
    const silent = paused || running.length === 0 || this.ctx.view()?.arcade()?.frozen === true;
    this.holdTone(silent ? undefined : Math.max(...running));
  }

  /** Call after every sim tick: counts the players' holds, and says so when Super is let go before its hold casts. The cast itself (or the round's end) ends the need, so neither shows a line. View only. */
  checkSuperHold(): void {
    const arcade = this.ctx.view()?.arcade();
    for (const team of [0, 1] as const) {
      const player = team === this.side() || this.ctx.bothPlayers?.() === true;
      this.holds[team] = arcade && player ? this.holdClocks[team].tick(arcade, team) : undefined;
    }
    const hold = arcade?.superHold(this.side());
    if (!arcade || !hold?.needed) {
      this.holdingSuper = false;
    } else if (hold.held) {
      this.holdingSuper = true;
    } else if (this.holdingSuper && !arcade.frozen) { // a release in a hit-stop waits until play resumes: noteAction is silent there
      this.holdingSuper = false;
      this.noteAction(Cmd.super, true);
    }
  }

  /** Arcade: says why a Super or Weather press does nothing yet (meter or weather charge not full), or why a released Super did nothing. View only. */
  noteAction(bits: number, superReleased = false): void {
    const view = this.ctx.view();
    const arcade = view?.arcade();
    const side = this.side();
    if (!arcade || arcade.phase !== RoundPhase.fight || arcade.frozen) return;
    // Elemental with Down held and a bench partner is the bench-heal chord, not the element ability: explain its refusal instead.
    const heal = (bits & Cmd.elemental) !== 0 ? arcade.benchHealState(side) : undefined;
    const magic = this.magicOf(arcade);
    const healLine = heal?.down && heal.hasPartner ? benchHealNotice({ ...heal, readyIn: arcade.supportReadyIn(side), magic }) : undefined;
    const line = heal?.down && heal.hasPartner ? healLine : actionRefusal(
      bits,
      { phase: arcade.phase, frozen: arcade.frozen, meter0: arcade.meter[side], weatherCharge0: arcade.weatherCharge[side], superReleased },
      () => this.chargeLine(arcade),
      () => {
        const bar = this.ctx.view()?.actionBar(side);
        return bar ? elementalNotice(true, bar.tick, bar.elemental, magic) : undefined;
      },
      () => { const v = this.ctx.view(); return v ? runLineFor(v, arcade, side) : undefined; },
    );
    if (line === undefined) return;
    this.notice.show(line, this.ctx.scene.time.now);
    this.ctx.announcer()?.say({ key: `refusal ${line}`, text: line, important: false, transient: true });
    this.refuseSound();
  }

  /** Arcade: the reason a Charge press does nothing (ranged hero, cooldown, stun, root, guard), or undefined. View only. */
  private chargeLine(arcade: RenderArcade): string | undefined {
    const view = this.ctx.view();
    return view ? chargeLineFor(view, arcade, this.side()) : undefined;
  }
}
