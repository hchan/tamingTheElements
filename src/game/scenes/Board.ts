import Phaser from 'phaser';
import { frameStep, newBoardFrameModel, swallowHeldDir, type BoardFrameModel } from '../app/board-frame';
import { enableDemoPowerPoints } from '../app/board-demo-points';
import { cancel, newCursor } from '../app/board-cursor';
import { BoardAiTurn, isAiTurn } from '../app/board-ai-turn';
import { BoardKeys } from '../app/board-held';
import { holdEscape } from '../app/board-keys';
import { padFrameInput } from '../app/board-pad-poll';
import type { BoardRun, FightRequest } from '../app/board-run';
import type { DrawItem, DrawPoint } from '../app/board-draw';
import { heroPortrait, pieceLabels } from '../app/board-piece-label';
import { paintItems, paintOverlay, PieceLabelPool } from './board-paint';
import { BoardArt, hudStyle } from './board-art';
import { resolutionOf } from '../boot/viewport';
import { nthPad } from '../input/gamepad';
import { finishFight } from '../app/board-fight';
import { boardLine } from '../app/board-lines';
import { boardCardLayout, boardResultCard } from '../app/board-result-card';
import { browserTourStorage } from '../app/tour-store';
import { BOARD_ROSTER, type Move } from '../../core';
import { arenaFightRunner, type BoardFightRunner } from './board-fight-runner';
import { boardSplitFlash } from '../app/board-split-flash';
import { getPrefs } from '../platform/a11y/prefs';
import { probeContest } from '../app/board-probe';
import { powerBannerFrame, powerBannerSide } from '../app/board-power-banner';
import { Announcer, createLiveRegion, type LiveRegion } from '../a11y/announcer';

/** The card stays at least this long before a key dismisses it, and at most this long. */
const CARD_MIN_MS = 300;
const CARD_MAX_MS = 5000;

/** Thin board scene (archon-board-layer): keys and pad in, `frameStep` for the model, the draw list into one Graphics. The computer plays side 1 (`board-ai-turn.ts`); the player fights each contest in the Arena (`board-fight-runner.ts`). Registered in the boot config but not autostarted (Boot is the first scene); opens from the Board toggle on Versus (and the dev `?ff=boardDemo` flag). */
export class Board extends Phaser.Scene {
  private model: BoardFrameModel | undefined;
  /** Power points of the demo run (seeded); drawn on the board and counted in the held readout. */
  private points: readonly DrawPoint[] | undefined;
  private gfx: Phaser.GameObjects.Graphics | undefined;
  /** Above the tokens and the cursor: the picked square's frame and the contest badges. */
  private overGfx: Phaser.GameObjects.Graphics | undefined;
  private labels: PieceLabelPool | undefined;
  private art: BoardArt | undefined;
  private cardGfx: Phaser.GameObjects.Graphics | undefined;
  private readonly keys = new BoardKeys();
  private readonly ai = new BoardAiTurn();
  /** Buttons down at the last poll; undefined after a sleep, so one still held on wake is not a new press. */
  private padDown: boolean[] | undefined = [];
  private releaseEscape: (() => void) | undefined;
  private caption: Phaser.GameObjects.Text | undefined;
  private heldText: Phaser.GameObjects.Text | undefined;
  private bannerText: Phaser.GameObjects.Text | undefined;
  private bannerSide: 0 | 1 | undefined;
  private bannerAt: number | undefined;
  private live: LiveRegion | undefined;
  private announcer: Announcer | undefined;
  private pending: Move | undefined;
  private fighting = false;
  private pendingFight: FightRequest | undefined;
  /** The result card on screen after a fight; input waits on it until a key or the timeout. */
  private cardText: Phaser.GameObjects.Text | undefined;
  private cardAt: number | undefined;
  /** Plays a board fight in the Arena; replaceable in tests (`runBoardFight` is the headless one). */
  fightRunner: BoardFightRunner = arenaFightRunner(this);
  /** Split flash on a contest start: its own Graphics, the start time and the band. */
  private flashGfx: Phaser.GameObjects.Graphics | undefined;
  private flashAt: number | undefined;
  private flashBand: FightRequest['stage'] | undefined;

  constructor() {
    super('Board');
  }

  private readonly onDown = (e: { code: string; repeat?: boolean }): void => {
    this.keys.down(e.code, e.repeat === true);
  };

  /** Escape stays on the Board while it has something of its own to drop or finish; otherwise the page leaves. */
  private readonly holdsEscape = (): boolean => {
    if (this.model === undefined) return false;
    if (this.fighting || this.pending !== undefined || this.cardText !== undefined || this.flashBand !== undefined) return true;
    // Not on the computer's turn: its piece stays selected after a failed contest, and Escape cannot drop that.
    return !isAiTurn(this.model.run) && (this.model.cursor.selected !== -1 || this.model.concedeAskedAt !== undefined);
  };

  private readonly onUp = (e: { code: string }): void => {
    this.keys.up(e.code);
  };

  /** Window blur: Phaser resets its own keys without a keyup, so drop ours too. */
  private readonly onBlur = (): void => {
    this.keys.blur();
  };

  /** `urgent` (a contest start, the give-up question) is spoken at once: the Board sleeps under the fight before a queued line's turn. */
  private readonly onLine = (line: string, urgent = false): void => {
    this.caption?.setText(line);
    this.announcer?.say({ key: line, text: line, important: urgent });
  };

  private openLive(): void {
    const live = createLiveRegion();
    this.live = live;
    this.announcer = new Announcer((text, assertive) => { live.speak(text, assertive); }, () => performance.now());
  }

  private closeLive(): void {
    this.live?.destroy();
    this.live = undefined;
    this.announcer = undefined;
  }

  /** A fight takes the screen: no second live region under the Arena's, and no held key or split flash left to replay after it. */
  private readonly onSleep = (): void => {
    this.closeLive();
    this.keys.blur();
    this.padDown = undefined;
    if (this.model !== undefined) this.model.concedeAskedAt = undefined;
    this.flashBand = this.flashAt = undefined;
    this.flashGfx?.clear();
  };

  private readonly onWake = (): void => {
    this.openLive();
  };

  /** Test builds defer the large portraits, so the Board loads any that are not there yet. */
  preload(): void {
    for (const hero of BOARD_ROSTER) {
      const p = heroPortrait(hero.id);
      if (p !== undefined && !this.textures.exists(p.key)) this.load.image(p.key, `${import.meta.env.BASE_URL}assets/${p.url}`);
    }
  }

  create(run: BoardRun): void {
    this.points = enableDemoPowerPoints(run);
    this.model = newBoardFrameModel(run, newCursor());
    this.gfx = this.add.graphics();
    this.labels = new PieceLabelPool(this);
    this.flashGfx = this.add.graphics().setDepth(10);
    this.cardGfx = this.add.graphics().setDepth(5);
    this.overGfx = this.add.graphics().setDepth(3);
    this.art = new BoardArt(this);
    const k = resolutionOf(this);
    this.caption = this.add.text(0, 0, '', hudStyle(18 * k));
    this.heldText = this.add.text(0, 0, '', hudStyle(20 * k));
    this.art.layout(this.scale.width, this.scale.height, this.heldText, this.caption);
    this.openLive();
    this.events.on('board-line', this.onLine);
    this.events.on('sleep', this.onSleep);
    this.events.on('wake', this.onWake);
    this.input.keyboard?.on('keydown', this.onDown);
    this.input.keyboard?.on('keyup', this.onUp);
    this.game.events.on('blur', this.onBlur);
    this.releaseEscape = holdEscape(this.holdsEscape);
    // game.destroy(true) sends DESTROY and never SHUTDOWN: run the teardown once for either (as Hud.ts does).
    const teardown = (): void => {
      this.events.off('shutdown', teardown);
      this.events.off('destroy', teardown);
      this.shutdown();
    };
    this.events.once('shutdown', teardown);
    this.events.once('destroy', teardown);
    if (import.meta.env.DEV || import.meta.env.MODE === 'test') {
      if (window.__TTE__) window.__TTE__.board = { contest: (attackerWins) => this.testContest(attackerWins), heldText: () => this.heldText?.text ?? '', cardShown: () => this.cardText !== undefined };
    }
  }

  /** Test-build hook (`__TTE__.board.contest`): starts a contest for the side to move and resolves it with the given result, so the card shows. */
  private testContest(attackerWins: boolean): boolean {
    if (this.model === undefined || this.pending !== undefined) return false;
    const c = probeContest(this.model.run);
    if (c === undefined) return false;
    this.pending = c.move;
    this.pendingFight = c.fight;
    this.startFlash(c.fight);
    this.resolveFight(attackerWins);
    return true;
  }

  override update(time: number): void {
    if (this.model === undefined || this.gfx === undefined) return;
    this.drawFlash(time);
    this.announcer?.flush(); // releases a line queued inside the announcer gap, also while the card waits
    const pads = typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : null;
    const polled = padFrameInput(nthPad(pads, 0), this.padDown);
    this.padDown = polled.down;
    let pressed = this.keys.drain();
    let pad = polled.pad;
    // A contest is waiting for its fight: nothing on the board moves until the result is in.
    if (this.fighting) return;
    if (this.cardText !== undefined) {
      this.cardAt ??= time;
      if (time - this.cardAt >= CARD_MIN_MS && (pressed.length > 0 || (pad?.pressed.length ?? 0) > 0 || time - this.cardAt >= CARD_MAX_MS)) this.hideCard();
      else return;
      // The press that closed the card does nothing else.
      pressed = [];
      if (pad !== undefined) pad = { ...pad, pressed: [] };
      swallowHeldDir(this.model, { held: this.keys.held, pad, nowMs: time });
    }
    // On the computer's turn the player's keys and pad are dropped; its move goes in as a confirm, so both sides share one path.
    const aiInput = this.ai.frame(this.model, { nowMs: time, busy: this.pending !== undefined || this.fighting, pressed, padPressed: pad?.pressed ?? [] });
    const input = aiInput ?? { held: this.keys.held, pressed, pad };
    const { items, held, line, fight, pending, urgent } = frameStep(this.model, { ...input, nowMs: time, width: this.scale.width, height: this.scale.height, points: this.points });
    if (this.heldText !== undefined && this.caption !== undefined) this.art?.layout(this.scale.width, this.scale.height, this.heldText, this.caption);
    this.paint(items, held);
    this.drawBanner(time);
    if (line !== undefined) this.events.emit('board-line', line, ...(fight === undefined && urgent !== true ? [] : [true]));
    if (fight !== undefined) {
      this.pending = pending;
      this.pendingFight = fight;
      this.startFlash(fight);
      this.events.emit('board-fight', { fight, pending });
      this.runFight(fight, pending).catch((e: unknown) => { this.failFight(e); });
    }
  }

  private paint(items: readonly DrawItem[], held: string | undefined): void {
    if (this.model === undefined || this.gfx === undefined || this.overGfx === undefined) return;
    const { selected } = this.model.cursor;
    paintItems(this.gfx, items, selected);
    paintOverlay(this.overGfx, items, selected);
    this.labels?.sync(this.gfx, pieceLabels(items, this.model.run.state.pieces, selected));
    this.heldText?.setText((held ?? '').replace(': ', ':\n'));
  }

  /** Draws the board as it now stands, with no input, so the result card does not cover the frame from before the fight. */
  private repaint(): void {
    if (this.model === undefined) return;
    const { items, held } = frameStep(this.model, { held: [], pressed: [], nowMs: 0, width: this.scale.width, height: this.scale.height, points: this.points });
    this.paint(items, held);
  }

  /** Shows the banner once when a side takes all six power points; it fades out by itself. */
  private drawBanner(time: number): void {
    const side = this.model === undefined ? undefined : powerBannerSide(this.points, this.model.run.state.pieces);
    if (side !== this.bannerSide) { this.bannerSide = side; this.bannerAt = side === undefined ? undefined : time; }
    const frame = side === undefined || this.bannerAt === undefined ? undefined : powerBannerFrame(time - this.bannerAt, side, this.scale.width, this.scale.height, getPrefs().reduceMotion);
    if (frame === undefined) { this.bannerText?.destroy(); this.bannerText = undefined; return; }
    this.bannerText ??= this.add.text(0, 0, '', { ...hudStyle(30 * resolutionOf(this)), backgroundColor: '#0e0b09', align: 'center' }).setDepth(11);
    this.bannerText.setText(frame.text).setFixedSize(frame.rect.w, frame.rect.h).setPosition(frame.rect.x, frame.rect.y).setAlpha(frame.alpha);
  }

  private startFlash(fight: FightRequest): void {
    this.flashAt = undefined;
    this.flashBand = fight.stage;
  }

  /** Draws the split flash over the board for its short life; the first frame stamps the start time. */
  private drawFlash(time: number): void {
    const g = this.flashGfx;
    if (g === undefined || this.flashBand === undefined) return;
    this.flashAt ??= time;
    const frame = boardSplitFlash(time - this.flashAt, this.scale.width, this.scale.height, this.flashBand, getPrefs().reduceMotion);
    g.clear();
    if (frame === undefined) { this.flashBand = undefined; this.flashAt = undefined; return; }
    for (const r of frame.rects) { g.fillStyle(r.color, frame.alpha); g.fillRect(r.x, r.y, r.w, r.h); }
  }

  /** The caller of `resolveFight`: runs the fight for the pending contest and hands the result back. One fight at a time. */
  private async runFight(fight: FightRequest, move: Move | undefined): Promise<void> {
    this.fighting = true;
    const side = this.model?.run.state.pieces.find((p) => p.id === move?.pieceId)?.side ?? 0;
    try {
      const result = await this.fightRunner(fight, side);
      if (this.pending === move) this.resolveFight(result.attackerWins);
    } finally {
      this.fighting = false;
    }
  }

  /** A fight runner or save that threw: logs it, tells the player, and clears the contest so the move can be tried again (it is not re-run by itself). */
  private failFight(e: unknown): void {
    console.error('board fight failed', e);
    this.pending = undefined;
    this.pendingFight = undefined;
    this.flashBand = this.flashAt = undefined;
    const theirs = this.model !== undefined && isAiTurn(this.model.run);
    if (theirs) this.ai.hold();
    this.events.emit('board-line', `The contest could not finish. ${theirs ? 'Press confirm to try again.' : 'Try the move again.'}`);
  }

  /** Finishes the contest kept from the last `board-fight` event: plays it, saves the run, announces it. Does nothing when none is pending. */
  resolveFight(attackerWins: boolean): void {
    if (this.model === undefined || this.pending === undefined) return;
    const move = this.pending;
    const fight = this.pendingFight;
    this.pending = undefined;
    this.pendingFight = undefined;
    const mover = this.model.run.state.pieces.find((p) => p.id === move.pieceId);
    const event = finishFight(this.model.run, move, attackerWins, browserTourStorage());
    this.model.cursor = cancel(this.model.cursor); // the turn is over: no selection is left for the other side
    this.events.emit('board-line', boardLine(event));
    this.repaint();
    if (fight !== undefined && mover !== undefined && event.kind !== 'step') {
      // The board keeps its own health (applyMove), not the Arena's: read the survivor after the turn ended (which may heal it), as the panel does.
      const hp = this.model.run.state.pieces.find((p) => p.id === (attackerWins ? move.pieceId : move.targetId))?.hp ?? 0;
      this.showCard(boardResultCard(event, {
        attackerHero: fight.attackerHero, defenderHero: fight.defenderHero, attackerSide: mover.side, attackerWins,
        attackerHp: attackerWins ? hp : 0, defenderHp: attackerWins ? 0 : hp, band: fight.stage,
      }));
    }
  }

  /** Draws the result card over the board and its tokens: one panel in its own Graphics, one centred Text. */
  private showCard(card: ReturnType<typeof boardResultCard>): void {
    if (this.cardGfx === undefined) return;
    this.hideCard();
    const k = resolutionOf(this);
    const lay = boardCardLayout(card, this.scale.width / k, this.scale.height / k);
    const [x, y, w, h] = [lay.rect.x * k, lay.rect.y * k, lay.rect.w * k, lay.rect.h * k];
    this.cardGfx.fillStyle(lay.color, 0.95);
    this.cardGfx.fillRect(x, y, w, h);
    this.cardGfx.lineStyle(Math.max(2, 3 * k), 0x8a7448, 1);
    this.cardGfx.strokeRect(x, y, w, h);
    this.cardText = this.add.text(x, y + 16 * k, lay.lines.join('\n'), { ...hudStyle(17 * k), align: 'center', fixedWidth: w, wordWrap: { width: w - 32 * k }, lineSpacing: 8 * k }).setDepth(6);
    this.cardAt = undefined;
  }

  private hideCard(): void {
    this.cardGfx?.clear();
    this.cardText?.destroy();
    this.cardText = undefined;
    this.cardAt = undefined;
  }

  shutdown(): void {
    this.input.keyboard?.off('keydown', this.onDown);
    this.input.keyboard?.off('keyup', this.onUp);
    this.game.events.off('blur', this.onBlur);
    this.releaseEscape?.();
    this.releaseEscape = undefined;
    this.events.off('board-line', this.onLine);
    this.events.off('sleep', this.onSleep);
    this.events.off('wake', this.onWake);
    this.caption?.destroy();
    this.caption = undefined;
    this.heldText?.destroy();
    this.heldText = undefined;
    this.art?.destroy();
    this.art = undefined;
    this.bannerText?.destroy();
    this.bannerText = this.bannerSide = this.bannerAt = undefined;
    this.closeLive();
    this.labels?.destroy();
    this.labels = undefined;
    this.gfx?.destroy();
    this.overGfx?.destroy();
    this.overGfx = undefined;
    this.flashGfx?.destroy();
    this.flashGfx = undefined;
    this.flashBand = this.flashAt = undefined;
    this.gfx = undefined;
    this.model = undefined;
    this.points = undefined;
    this.pending = undefined;
    this.pendingFight = undefined;
    this.hideCard();
    this.cardGfx?.destroy();
    this.cardGfx = undefined;
    if (import.meta.env.DEV || import.meta.env.MODE === 'test') {
      if (window.__TTE__) delete window.__TTE__.board;
    }
    this.fighting = false;
    this.ai.reset();
    this.keys.blur();
    this.padDown = [];
  }
}
