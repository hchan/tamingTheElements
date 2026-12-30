import type Phaser from 'phaser';
import { Cmd, RoundPhase, SwapBlock, type RenderArcade, type RenderView } from '../../core';
import type { Announcer } from '../a11y/announcer';
import { NOTICE_SPOT, SWAP_BUSY_LINE, SWAP_BUSY_TICKS, SwapNotice, busySwapDue, cleanseNotice, elementalNotice, playerLine, swapRefusalLine, swapSlotOf, twoPlayerSpot, type NoticeSpot } from '../hud/swap-notice';
import { readoutTop } from '../hud/bar-groups';
import { LOGICAL_WIDTH, coreDisplayWidth } from '../boot/viewport';
import { trapFullLine, trapStock } from '../hud/action-bar-tips';
import { TrapPresses } from '../hud/trap-refusal';
import { FreezePresses } from '../hud/freeze-refusal';
import { benchHealNotice } from '../hud/bench-heal-notice';
import { cleanseClockOf } from '../hud/cleanse-clock';
import { magicSeen } from '../hud/magic-orbs';
import { screenBox } from '../hud/screen-box';
import { getPrefs } from '../platform/a11y/prefs';
import type { RefusalAudio } from '../audio/arcade-audio';
import { SuperHoldClock, actionRefusal, chargeLineFor, heldTicksFor, runLineFor } from './arena-logic';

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

/** Arcade: the refusal lines for swap, action and Trap presses (hud/swap-notice.ts), with the pending-swap state. */
export class SwapFeedback {
  private readonly notice: SwapNotice;
  /** Local two-player: the other player's own line, made at their first one. */
  private otherNotice: SwapNotice | undefined;
  /** The lines' own clock (ms): it stands still while frame-timed effects are held, so a paused or stepped fight keeps its line. */
  private clock = 0;
  /** Per team, the game tick of a swap press nothing visible explained, until a tag-in lands (else the busy line shows); -1 none. */
  private readonly pendingSwap: [number, number] = [-1, -1];
  /** Local two-player: the other player's hero in control, to see their tag-in. */
  private otherHero: number | undefined;
  /** True once the match has shown it runs magic (`magicSeen`, as the orbs and the action bar read it). */
  private magicOn = false;
  /** Each player's Super was held while the sim needs the hold: letting go before the cast gets a line. */
  private readonly holdingSuper: [boolean, boolean] = [false, false];
  /** Each team's running Super hold, 0..1 (undefined: none, or not a player's team). */
  private readonly holds: [number | undefined, number | undefined] = [undefined, undefined];
  private readonly holdClocks = [new SuperHoldClock(), new SuperHoldClock()] as const;
  private readonly traps = new TrapPresses();
  private readonly freezes = new FreezePresses();

  constructor(private readonly ctx: SwapFeedbackContext) {
    this.notice = this.newNotice(() => this.side());
  }

  private newNotice(team: () => 0 | 1): SwapNotice {
    const { scene } = this.ctx;
    const spot = (): NoticeSpot => (this.ctx.bothPlayers?.() === true ? twoPlayerSpot(team(), readoutTop(coreDisplayWidth(scene) / LOGICAL_WIDTH)) : NOTICE_SPOT);
    return new SwapNotice(scene, () => getPrefs().reduceMotion, () => screenBox(scene), spot);
  }

  /** Shows `line` to `team`'s player and returns it as shown: in local two-player on that player's own spot, naming them. */
  private show(line: string, team: 0 | 1 = this.side()): string {
    this.watchOtherTagIn(); // first, so a tag-in not yet seen cannot clear this new line
    const shown = this.ctx.bothPlayers?.() === true ? playerLine(team, line) : line;
    const notice = team === this.side() ? this.notice : (this.otherNotice ??= this.newNotice(() => team));
    notice.show(shown, this.clock);
    return shown;
  }

  /** The line currently shown ('' when none); two lines up at once are newline-separated. */
  get current(): string { return [this.notice.current, this.otherNotice?.current].filter(Boolean).join('\n'); }

  destroy(): void {
    this.holdTone(undefined);
    this.notice.destroy();
    this.otherNotice?.destroy();
  }

  /** Once a frame: places the lines and ages them by `elapsed` ms (0 while effects are held). */
  update(elapsed: number): void {
    this.clock += elapsed;
    this.notice.update(this.clock);
    this.otherNotice?.update(this.clock);
  }

  /** A tag-in landed: the swap-refused line (if one is still up) is stale, and would sit under the arriving hero's banner. */
  clearOnTagIn(): void {
    this.notice.clear();
    this.pendingSwap[this.side()] = -1;
  }

  /** A new round: a line still up (time over is shorter than a line) is about the last one, and so is a press still waiting. */
  clearOnRound(): void {
    this.notice.clear();
    this.otherNotice?.clear();
    this.pendingSwap.fill(-1);
  }

  /** The other player's `clearOnTagIn`: the arena feeds report only the local side's tag-in, so a new hero in control is read here. */
  private watchOtherTagIn(): void {
    const arcade = this.ctx.view()?.arcade();
    const other = this.side() === 0 ? 1 : 0;
    if (!arcade || this.ctx.bothPlayers?.() !== true) return;
    this.magicOf(arcade, other); // latches "magic on" every frame, for the orbs lines
    const hero = arcade.active(other);
    if (this.otherHero !== undefined && hero !== this.otherHero) {
      this.otherNotice?.clear();
      this.pendingSwap[other] = -1;
    }
    this.otherHero = hero;
  }

  private side(): 0 | 1 { return this.ctx.side?.() ?? 0; }

  /** `team`'s magic pool, undefined while the match runs without magic. */
  private magicOf(arcade: RenderArcade, team: 0 | 1): number | undefined {
    this.magicOn = magicSeen(this.magicOn, arcade.magic);
    return this.magicOn ? arcade.magic[team] : undefined;
  }

  private refuseSound(): void {
    (this.ctx.audio()?.audio as { refuse?: () => void } | undefined)?.refuse?.();
  }

  /** Arcade: explains a swap press the sim is about to refuse, from the sim's own rules (`RenderArcade.swapBlock`). View only. */
  noteSwap(swaps: number, side: 0 | 1 = this.side()): void {
    this.watchOtherTagIn();
    const view = this.ctx.view();
    const arcade = view?.arcade();
    const bar = view?.actionBar(side);
    // Once the round is over (K.O., time) the press needs no answer: the result is on screen, and "round not started" is wrong.
    if (!view || !arcade || !bar || (arcade.phase !== RoundPhase.intro && arcade.phase !== RoundPhase.fight)) return;
    // A hit-stop skips the swap on this tick but the press is sent again (without another noteSwap), so it is not a refusal
    // yet; arm the busy line anyway (the game tick stands still, so the grace only runs once play resumes).
    if (arcade.frozen) {
      if (this.pendingSwap[side] < 0) this.pendingSwap[side] = arcade.gameTick;
      return;
    }
    const slot = swapSlotOf(swaps);
    // 3v3: the box pressed is a knocked-out partner while the other one can still come in.
    const bits = arcade.swapBlock(side, slot);
    const downed = (bits & SwapBlock.noTarget) !== 0 && bar.swaps[slot]?.dead === true && bar.swaps.some((w) => !w.dead);
    const cooling = bar.swapReadyTick - bar.tick;
    // Online the press arrives `inputDelay` ticks on: a cooldown that ends by then does not refuse it.
    const line = swapRefusalLine(cooling > this.ctx.inputDelay() ? bits : bits & ~SwapBlock.cooldown, cooling, downed);
    if (line !== undefined) {
      this.refuse(line, side);
    } else if (this.pendingSwap[side] < 0) {
      // Only `busy` refuses it (block-stun, a dash or its recovery, a charge, hard crowd control, a super, weather
      // recovery), or a dash, charge or weather cast this same press starts will: if no tag-in follows, say so.
      this.pendingSwap[side] = arcade.gameTick;
    }
  }

  /** A swap the sim has not taken SWAP_BUSY_TICKS game ticks after the press (plus the online input delay; hit-stop does not count): say so. */
  checkBusySwap(gameTick: number | undefined): void {
    this.watchOtherTagIn();
    if (gameTick === undefined) return;
    // A press still waiting when the round ends is about a fight that is over.
    const phase = this.ctx.view()?.arcade()?.phase;
    if (phase !== undefined && phase !== RoundPhase.fight) this.pendingSwap.fill(-1);
    for (const team of [0, 1] as const) {
      if (!busySwapDue(this.pendingSwap[team], gameTick, SWAP_BUSY_TICKS + this.ctx.inputDelay())) continue;
      this.pendingSwap[team] = -1;
      this.refuse(SWAP_BUSY_LINE, team);
    }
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

  /** Call after every sim tick: answers a Trap press the sim never took, counts the players' holds, and says so when Super is let go before its hold casts. The cast itself (or the round's end) ends the need, so neither shows a line. View only. */
  checkSuperHold(): void {
    const arcade = this.ctx.view()?.arcade();
    for (const team of [0, 1] as const) {
      const refused = arcade && this.traps.due(arcade, team, () => this.ctx.view()?.actionBar(team), this.ctx.inputDelay());
      if (refused !== undefined) this.refuse(refused, team);
      const view = this.ctx.view();
      const missed = view && arcade && this.freezes.due(view, arcade, team, this.magicOf(arcade, team), this.ctx.inputDelay());
      if (missed !== undefined) this.refuse(missed, team);
      const player = team === this.side() || this.ctx.bothPlayers?.() === true;
      this.holds[team] = arcade && player ? this.holdClocks[team].tick(arcade, team) : undefined;
      const hold = player ? arcade?.superHold(team) : undefined;
      if (!arcade || !hold?.needed) {
        this.holdingSuper[team] = false;
      } else if (hold.held) {
        this.holdingSuper[team] = true;
      } else if (this.holdingSuper[team] && !arcade.frozen) { // a release in a hit-stop waits until play resumes: noteAction is silent there
        this.holdingSuper[team] = false;
        this.noteAction(Cmd.super, true, team);
      }
    }
  }

  /** Arcade: says why a Super, Weather or other action press does nothing yet (meter not full, full trap cap), or why a released Super did nothing. Other Trap refusals are said later (`checkSuperHold`). View only. */
  noteAction(bits: number, superReleased = false, side: 0 | 1 = this.side()): void {
    const view = this.ctx.view();
    const arcade = view?.arcade();
    if (!arcade || arcade.phase !== RoundPhase.fight) return;
    if (arcade.frozen) { // the sim keeps a Trap press through a hit-stop, so it is still answered
      const bar = (bits & Cmd.trap) !== 0 ? view?.actionBar(side) : undefined;
      if (bar) this.traps.watch(arcade, bar, side);
      if ((bits & Cmd.elemental) !== 0) this.watchFreeze(arcade, side);
      return;
    }
    // Elemental with Down held and a bench partner is the bench-heal chord, not the element ability: explain its refusal instead.
    const heal = (bits & Cmd.elemental) !== 0 ? arcade.benchHealState(side) : undefined;
    const magic = this.magicOf(arcade, side);
    const held = heldTicksFor(arcade, side, this.ctx.inputDelay());
    const healLine = heal?.down && heal.hasPartner ? benchHealNotice({ ...heal, readyIn: arcade.supportReadyIn(side), magic, held }) : undefined;
    const line = heal?.down && heal.hasPartner ? healLine : actionRefusal(
      bits,
      { phase: arcade.phase, frozen: arcade.frozen, meter0: arcade.meter[side], weatherCharge0: arcade.weatherCharge[side], superReleased, guarding: () => arcade.guarding(arcade.active(side)) },
      () => this.chargeLine(arcade, side),
      () => {
        const bar = this.ctx.view()?.actionBar(side);
        const short = bar ? elementalNotice(true, bar.tick, bar.elemental, magic, held) : undefined;
        if (bar && short === undefined) this.freezes.watch(arcade, bar, side, magic);
        return short;
      },
      () => { const v = this.ctx.view(); return v ? runLineFor(v, arcade, side, this.ctx.inputDelay()) : undefined; },
      () => this.cleanseLine(arcade, side, magic, held),
      () => this.trapLine(arcade, side),
    );
    if (line !== undefined) this.refuse(line, side);
  }

  /** A press made in a hit-stop, which the sim keeps: watched like any other, unless it is the bench-heal chord or has a line. View only. */
  private watchFreeze(arcade: RenderArcade, side: 0 | 1): void {
    const chord = arcade.benchHealState(side);
    const bar = this.ctx.view()?.actionBar(side);
    const magic = this.magicOf(arcade, side);
    const held = heldTicksFor(arcade, side, this.ctx.inputDelay());
    if (bar && !(chord.down && chord.hasPartner) && elementalNotice(true, bar.tick, bar.elemental, magic, held) === undefined) this.freezes.watch(arcade, bar, side, magic);
  }

  /** One refused press: seen, spoken and heard. */
  private refuse(line: string, side: 0 | 1): void {
    const shown = this.show(line, side);
    this.ctx.announcer()?.say({ key: `refusal ${shown}`, text: shown, important: false, transient: true });
    this.refuseSound();
  }

  /** Why a Cleanse press short of orbs does nothing, or undefined (always with magic off). View only. */
  private cleanseLine(arcade: RenderArcade, team: 0 | 1, magic: number | undefined, held: number): string | undefined {
    const view = this.ctx.view();
    const bar = view?.actionBar(team);
    if (!view || !bar || magic === undefined) return undefined;
    const chord = arcade.benchHealState(team);
    const lockLeft = cleanseClockOf(view).leftIn(arcade.active(team), bar.tick);
    return cleanseNotice({ lockLeft, partner: chord.down && chord.hasPartner, supportIn: arcade.supportReadyIn(team) }, magic, held);
  }

  /** A full team cap is said at once; any other Trap press is watched, as the sim may still plant it. View only. */
  private trapLine(arcade: RenderArcade, team: 0 | 1): string | undefined {
    const bar = this.ctx.view()?.actionBar(team);
    if (!bar?.trap) return undefined;
    const full = trapFullLine(trapStock(bar.trap, arcade.heroId(arcade.active(team)), bar.elemental?.kind));
    if (full === undefined) this.traps.watch(arcade, bar, team);
    else this.traps.forget(team);
    return full;
  }

  /** Arcade: the reason a Charge press does nothing (ranged hero, cooldown, stun, root, guard; none if the sim still runs the press), or undefined. View only. */
  private chargeLine(arcade: RenderArcade, team: 0 | 1): string | undefined {
    const view = this.ctx.view();
    return view ? chargeLineFor(view, arcade, team, this.ctx.inputDelay()) : undefined;
  }
}
