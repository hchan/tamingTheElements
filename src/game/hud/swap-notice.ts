import type Phaser from 'phaser';
import { Cmd, SwapBlock, type Command } from '@core/index';
import { MAGIC_ORB, MAGIC_SPELLS, MagicSpell, elementalSpell } from '@core/lazy-index';
import { elementalShown } from '../platform/cleanse-info';
import { LOGICAL_WIDTH, resolutionOf } from '../boot/viewport';
import { styleCombatText } from './combat-text';
import { HUD_NOTICE } from './hud-depths';

/**
 * View-only feedback for a swap press the sim will refuse (FUN-DESIGN 2.6): a line of text above the action bar, never
 * colour alone. The sim has no refusal event, so the reason is the sim's own `swapAllowed` bits (`RenderArcade.swapBlock(team, slot)`),
 * read just before the press is sent. Pure part (`swapRefusalLine`) plus a small Phaser text (`SwapNotice`); it never writes to the sim.
 */

/** Index of the first swap bit set in `cmd` (0..3), or -1. */
export function swapSlotOf(cmd: Command): number {
  return [Cmd.swap1, Cmd.swap2, Cmd.swap3, Cmd.swap4].findIndex((b) => (cmd & b) !== 0);
}

/** Seconds as the tag word shows them ("2.4s"), rounded up to a tenth so the line never reads ready early. */
export const swapSeconds = (ticks: number): string => (Number.isFinite(ticks) ? `${(Math.ceil(Math.max(0, ticks) / 5) / 10).toFixed(1)}s` : '0.0s');

/**
 * The refusal line for a swap press from the sim's `SwapBlock` bits, hardest reason first; undefined when only `busy` or `frozen`
 * (in Arcade the recovery after the hero's own attack, not a freeze), or nothing, refuses it. `cooldownTicks`: game ticks left on the team's swap cooldown.
 * `downedPick`: the slot pressed holds a knocked-out partner while another one is alive.
 */
export function swapRefusalLine(bits: number, cooldownTicks: number, downedPick = false): string | undefined {
  if (downedPick && (bits & SwapBlock.noTarget) !== 0) return "Can't swap: that partner is knocked out";
  if ((bits & (SwapBlock.noTarget | SwapBlock.noActive)) !== 0) return "Can't swap: no partner to tag in";
  if ((bits & SwapBlock.wait) !== 0) return "Can't swap: round not started";
  if ((bits & SwapBlock.stun) !== 0) return "Can't swap: stunned";
  if ((bits & SwapBlock.assisting) !== 0) return "Can't swap: assist running";
  if ((bits & SwapBlock.cooldown) !== 0) return `Swap ready in ${swapSeconds(Math.max(1, cooldownTicks))}`;
  return undefined;
}

/** The line for a press refused only by `busy` (an attack's recovery, block-stun, a dash or its recovery, a charge, hard crowd control, a super, weather recovery), or by a dash, charge or weather cast that the same press starts. */
export const SWAP_BUSY_LINE = "Can't tag right now";

/** Game ticks a pressed swap may stay without a tag-in before the busy line shows (hit-stop does not count; online the input delay is added). */
export const SWAP_BUSY_TICKS = 3;

/** True once a swap pressed at game tick `pending` (-1 = none) has gone more than `grace` game ticks without a tag-in. */
export const busySwapDue = (pending: number, gameTick: number, grace: number): boolean => pending >= 0 && gameTick - pending > grace;

/** What the view knows about a pressed Charge (FUN-DESIGN 2.17). `chargeIn` is the view's: ticks left, 0 ready, -1 a ranged hero. */
interface ChargeState {
  readonly fighting: boolean;
  readonly chargeIn: number;
  /** Frozen, stunned, rooted or guarding: the sim starts no charge then. */
  readonly blocked: string | undefined;
}

/** The refusal line for a Charge press, or undefined when nothing the view can see would refuse it. */
export function chargeNotice(s: ChargeState): string | undefined {
  if (!s.fighting) return "Can't charge: round not started";
  if (s.chargeIn < 0) return "Can't charge: ranged hero";
  if (s.blocked !== undefined) return `Can't charge: ${s.blocked}`;
  if (s.chargeIn > 0) return `Charge ready in ${swapSeconds(s.chargeIn)}`;
  return undefined;
}

/** "<name> needs N orbs" when the team's `magic` cannot pay `spell`, else undefined. */
export function orbsLine(name: string, spell: MagicSpell, magic: number): string | undefined {
  const { cost } = MAGIC_SPELLS[spell];
  if (magic >= cost) return undefined;
  const orbs = cost / MAGIC_ORB;
  return `${name} needs ${String(orbs)} ${orbs === 1 ? 'orb' : 'orbs'}`;
}

/**
 * The refusal line for an elemental ability press (FUN-DESIGN 2.24), from the action bar's elemental slot (undefined: a
 * hero with none), or undefined when nothing the view can see would refuse it. `magic`: the team's pool in a match with
 * magic on (undefined with it off). The cooldown is named before the orbs, the order `castElemental` checks them; a cooldown
 * of `held` ticks or fewer is not named, as the sim still runs that press.
 */
export function elementalNotice(fighting: boolean, tick: number, e: { name: string; kind: number; readyTick: number } | undefined, magic?: number, held = 0): string | undefined {
  if (!fighting) return undefined;
  if (e === undefined) return 'No element ability for this hero';
  const spell = magic === undefined ? undefined : elementalSpell(e.kind);
  // With magic on, water's elemental casts Freeze instead of its cleanse.
  const name = spell === MagicSpell.Freeze ? 'Freeze' : elementalShown(e.name);
  if (e.readyTick - tick > held) return `${name} ready in ${swapSeconds(e.readyTick - tick)}`;
  return spell === undefined || magic === undefined ? undefined : orbsLine(name, spell, magic);
}

/**
 * Why a Cleanse press is refused with magic on: the wait left, or the orbs the team's `magic` is short of (undefined when
 * neither, and with magic off). `partner`: Down is held with a living partner, so the sim casts Partner Cleanse, which also
 * waits for the support pool. As in the sim, the waits are named before the orbs; one of `held` ticks or fewer is not named.
 */
export function cleanseNotice(c: { lockLeft: number; partner: boolean; supportIn: number }, magic: number | undefined, held = 0): string | undefined {
  if (magic === undefined) return undefined;
  const spell = c.partner ? MagicSpell.PartnerCleanse : MagicSpell.Cleanse;
  const wait = Math.max(c.lockLeft, c.partner ? c.supportIn : 0);
  return wait > held ? `Cleanse ready in ${swapSeconds(wait)}` : orbsLine('Cleanse', spell, magic);
}

/** Left inset (design px) of the line, matching the action bar inset so it never hugs the screen edge (QA r126). */
export const NOTICE_INSET_X = 24;

/** How long the line stays up (ms) and how much of that it fades over. */
export const NOTICE_MS = 1600;
const FADE_MS = 300;

/** The line's alpha `age` ms after it was shown: steady, then a fade out (no fade with reduced motion). */
export function noticeAlpha(age: number, reduced: boolean): number {
  if (age >= NOTICE_MS) return 0;
  if (reduced || age < NOTICE_MS - FADE_MS) return 1;
  return (NOTICE_MS - age) / FADE_MS;
}

/** Where a line's bottom corner sits (design px); `originX` 0: its left corner, 1: its right one. */
export interface NoticeSpot { readonly x: number; readonly y: number; readonly originX: 0 | 1 }

/** The one player's line: above the action bar's left end. */
export const NOTICE_SPOT: NoticeSpot = { x: NOTICE_INSET_X, y: 604, originX: 0 };

/** Space between a two-player line and Player 2's readout: a ready Super box glows 8 px past its edge. */
const NOTICE_GAP = 10;

/**
 * Local two-player: both lines sit above Player 2's readout (top edge `readoutTop`), each on its player's side of the screen
 * as the top HUD is, so neither covers a box and the two never meet.
 */
export function twoPlayerSpot(team: 0 | 1, readoutTop: number): NoticeSpot {
  const y = readoutTop - NOTICE_GAP;
  return team === 0 ? { x: NOTICE_INSET_X, y, originX: 0 } : { x: LOGICAL_WIDTH - NOTICE_INSET_X, y, originX: 1 };
}

/** A refusal line's height (24 px bold and its outline) with air. */
const NOTICE_ROW = 38;

/** Local two-player: the bottom edge of Player 1's centred stun/silence line, its own row above both refusal lines. */
export const twoPlayerStunY = (readoutTop: number): number => readoutTop - NOTICE_GAP - NOTICE_ROW;

/** A two-player line, which says whose it is. */
export const playerLine = (team: 0 | 1, line: string): string => `Player ${String(team + 1)}: ${line}`;

/** The text object: one per Arena (local two-player: one per player), made once, above the action bar. */
export class SwapNotice {
  private readonly text: Phaser.GameObjects.Text;
  private shownAt = -Infinity;

  constructor(
    scene: Phaser.Scene,
    private readonly reduced: () => boolean,
    private readonly place?: () => { x: number; y: number; scale: number },
    private readonly spot: () => NoticeSpot = () => NOTICE_SPOT,
  ) {
    // The same engraved bone serif and thin dark outline as the other HUD call-outs (QA r36: it was a plain yellow sans).
    this.text = styleCombatText(scene.add.text(NOTICE_INSET_X, 604, '', { fontSize: '24px', fontStyle: 'bold', resolution: resolutionOf(scene) }), 'number')
      .setOrigin(0, 1)
      .setDepth(HUD_NOTICE)
      .setVisible(false);
  }

  show(line: string, now: number): void {
    this.shownAt = now;
    this.text.setText(line).setAlpha(1).setVisible(true);
  }

  /** Drops the line at once (a tag-in made it stale). */
  clear(): void {
    this.text.setVisible(false);
  }

  update(now: number): void {
    if (!this.text.visible) return;
    const box = this.place?.();
    if (box) {
      const at = this.spot();
      this.text.setOrigin(at.originX, 1).setPosition(box.x + at.x * box.scale, box.y + at.y * box.scale).setScale(box.scale);
    }
    const a = noticeAlpha(now - this.shownAt, this.reduced());
    if (a <= 0) this.text.setVisible(false);
    else this.text.setAlpha(a);
  }

  /** The line while it shows ('' otherwise), for the test probe. */
  get current(): string {
    return this.text.visible ? this.text.text : '';
  }

  destroy(): void {
    this.text.destroy();
  }
}
