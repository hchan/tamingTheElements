import Phaser from 'phaser';
import { frameStep, newBoardFrameModel, type BoardFrameModel } from '../app/board-frame';
import { enableDemoPowerPoints } from '../app/board-demo-points';
import { newCursor } from '../app/board-cursor';
import { padFrameInput } from '../app/board-pad-poll';
import type { BoardRun, FightRequest } from '../app/board-run';
import { itemStyle, type DrawItem, type DrawPoint } from '../app/board-draw';
import { nthPad } from '../input/gamepad';
import { finishFight } from '../app/board-fight';
import { boardLine } from '../app/board-lines';
import { boardCardLayout, boardResultCard } from '../app/board-result-card';
import { browserTourStorage } from '../app/tour-store';
import type { Move } from '../../core';
import { runBoardFight, type BoardFightResult, type BoardFightRunner } from './board-fight-runner';
import { boardSplitFlash } from '../app/board-split-flash';
import { getPrefs } from '../platform/a11y/prefs';
import { probeContest } from '../app/board-probe';
import { powerBannerFrame, powerBannerSide } from '../app/board-power-banner';
import { Announcer, createLiveRegion, type LiveRegion } from '../a11y/announcer';

/** The card stays at least this long before a key dismisses it, and at most this long. */
const CARD_MIN_MS = 300;
const CARD_MAX_MS = 5000;

/** Thin board scene (archon-board-layer): keys and pad in, `frameStep` for the model, the draw list into one Graphics. Registered in the boot config but not autostarted (Boot is the first scene); opens only through the dev `?ff=boardDemo` flag, with no menu entry yet (owner-gated). */
export class Board extends Phaser.Scene {
  private model: BoardFrameModel | undefined;
  /** Power points of the demo run (seeded); drawn on the board and counted in the held readout. */
  private points: readonly DrawPoint[] | undefined;
  private gfx: Phaser.GameObjects.Graphics | undefined;
  private readonly held = new Set<string>();
  private pressed: string[] = [];
  private padDown: boolean[] = [];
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
  /** Plays a board fight headless; replaceable in tests. */
  fightRunner: BoardFightRunner = runBoardFight;
  /** Split flash on a contest start: its own Graphics, the start time and the band. */
  private flashGfx: Phaser.GameObjects.Graphics | undefined;
  private flashAt: number | undefined;
  private flashBand: FightRequest['stage'] | undefined;

  constructor() {
    super('Board');
  }

  private readonly onDown = (e: { code: string }): void => {
    if (!this.held.has(e.code)) this.pressed.push(e.code);
    this.held.add(e.code);
  };

  private readonly onUp = (e: { code: string }): void => {
    this.held.delete(e.code);
  };

  private readonly onLine = (line: string): void => {
    this.caption?.setText(line);
    this.announcer?.say({ key: line, text: line, important: false });
  };

  create(run: BoardRun): void {
    this.points = enableDemoPowerPoints(run);
    this.model = newBoardFrameModel(run, newCursor());
    this.gfx = this.add.graphics();
    this.flashGfx = this.add.graphics().setDepth(10);
    this.caption = this.add.text(8, 8, '', { color: '#ffffff', fontSize: '16px' });
    this.heldText = this.add.text(8, 32, '', { color: '#ffffff', fontSize: '20px', stroke: '#000000', strokeThickness: 3 });
    const live = createLiveRegion();
    this.live = live;
    this.announcer = new Announcer((text, assertive) => { live.speak(text, assertive); }, () => performance.now());
    this.events.on('board-line', this.onLine);
    this.input.keyboard?.on('keydown', this.onDown);
    this.input.keyboard?.on('keyup', this.onUp);
    this.events.once('shutdown', () => { this.shutdown(); });
    if (import.meta.env.DEV || import.meta.env.MODE === 'test') {
      if (window.__TTE__) window.__TTE__.board = { contest: (attackerWins, attackerHp, defenderHp) => this.testContest(attackerWins, attackerHp, defenderHp), heldText: () => this.heldText?.text ?? '' };
    }
  }

  /** Test-build hook (`__TTE__.board.contest`): starts a contest for the side to move and resolves it with the given result, so the card shows. */
  private testContest(attackerWins: boolean, attackerHp: number, defenderHp: number): boolean {
    if (this.model === undefined || this.pending !== undefined) return false;
    const c = probeContest(this.model.run);
    if (c === undefined) return false;
    this.pending = c.move;
    this.pendingFight = c.fight;
    this.startFlash(c.fight);
    this.resolveFight(attackerWins, { attackerWins, attackerHp, defenderHp });
    return true;
  }

  override update(time: number): void {
    if (this.model === undefined || this.gfx === undefined) return;
    this.drawFlash(time);
    this.announcer?.flush(); // releases a line queued inside the announcer gap, also while the card waits
    const pads = typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : null;
    const polled = padFrameInput(nthPad(pads, 0), this.padDown);
    this.padDown = polled.down;
    const pressed = this.pressed;
    this.pressed = [];
    if (this.cardText !== undefined) {
      this.cardAt ??= time;
      if (time - this.cardAt >= CARD_MIN_MS && (pressed.length > 0 || (polled.pad?.pressed.length ?? 0) > 0 || time - this.cardAt >= CARD_MAX_MS)) this.hideCard();
      else return;
    }
    const { items, held, line, fight, pending } = frameStep(this.model, { held: this.held, pressed, nowMs: time, width: this.scale.width, height: this.scale.height, pad: polled.pad, points: this.points });
    draw(this.gfx, items);
    this.heldText?.setText(held ?? '');
    this.drawBanner(time);
    if (line !== undefined) this.events.emit('board-line', line);
    if (fight !== undefined && !this.fighting) {
      this.pending = pending;
      this.pendingFight = fight;
      this.startFlash(fight);
      this.events.emit('board-fight', { fight, pending });
      this.runFight(fight, pending).catch(() => { this.pending = undefined; });
    }
  }

  /** Shows the banner once when a side takes all six power points; it fades out by itself. */
  private drawBanner(time: number): void {
    const side = this.model === undefined ? undefined : powerBannerSide(this.points, this.model.run.state.pieces);
    if (side !== this.bannerSide) { this.bannerSide = side; this.bannerAt = side === undefined ? undefined : time; }
    const frame = side === undefined || this.bannerAt === undefined ? undefined : powerBannerFrame(time - this.bannerAt, side, this.scale.width, this.scale.height, getPrefs().reduceMotion);
    if (frame === undefined) { this.bannerText?.destroy(); this.bannerText = undefined; return; }
    this.bannerText ??= this.add.text(0, 0, '', { color: '#ffffff', fontSize: '28px', backgroundColor: '#000000', align: 'center' }).setDepth(11);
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

  /** The caller of `resolveFight`: runs the headless fight for the pending contest and hands the result back. One fight at a time. */
  private async runFight(fight: FightRequest, move: Move | undefined): Promise<void> {
    this.fighting = true;
    try {
      const result = await this.fightRunner(fight);
      if (this.pending === move) this.resolveFight(result.attackerWins, result);
    } finally {
      this.fighting = false;
    }
  }

  /** Finishes the contest kept from the last `board-fight` event: plays it, saves the run, announces it. Does nothing when none is pending. */
  resolveFight(attackerWins: boolean, result?: BoardFightResult): void {
    if (this.model === undefined || this.pending === undefined) return;
    const move = this.pending;
    const fight = this.pendingFight;
    this.pending = undefined;
    this.pendingFight = undefined;
    const mover = this.model.run.state.pieces.find((p) => p.id === move.pieceId);
    const event = finishFight(this.model.run, move, attackerWins, browserTourStorage());
    this.events.emit('board-line', boardLine(event));
    if (fight !== undefined && mover !== undefined && event.kind !== 'step') {
      this.showCard(boardResultCard(event, {
        attackerHero: fight.attackerHero, defenderHero: fight.defenderHero, attackerSide: mover.side, attackerWins,
        attackerHp: result?.attackerHp ?? 0, defenderHp: result?.defenderHp ?? 0, band: fight.stage,
      }));
    }
  }

  /** Draws the result card over the board: one panel in the Graphics, one centred Text. */
  private showCard(card: ReturnType<typeof boardResultCard>): void {
    if (this.gfx === undefined) return;
    this.hideCard();
    const lay = boardCardLayout(card, this.scale.width, this.scale.height);
    const { x, y, w, h } = lay.rect;
    this.gfx.fillStyle(lay.color, 0.92);
    this.gfx.fillRect(x, y, w, h);
    this.gfx.lineStyle(3, 0xffffff, 1);
    this.gfx.strokeRect(x, y, w, h);
    this.cardText = this.add.text(x, y + 16, lay.lines.join('\n\n'), { color: '#ffffff', fontSize: '16px', align: 'center', fixedWidth: w });
    this.cardAt = undefined;
  }

  private hideCard(): void {
    this.cardText?.destroy();
    this.cardText = undefined;
    this.cardAt = undefined;
  }

  shutdown(): void {
    this.input.keyboard?.off('keydown', this.onDown);
    this.input.keyboard?.off('keyup', this.onUp);
    this.events.off('board-line', this.onLine);
    this.caption?.destroy();
    this.caption = undefined;
    this.bannerText?.destroy();
    this.bannerText = this.bannerSide = this.bannerAt = undefined;
    this.live?.destroy();
    this.live = undefined;
    this.announcer = undefined;
    this.gfx?.destroy();
    this.flashGfx?.destroy();
    this.flashGfx = undefined;
    this.flashBand = this.flashAt = undefined;
    this.gfx = undefined;
    this.model = undefined;
    this.points = undefined;
    this.pending = undefined;
    this.pendingFight = undefined;
    this.hideCard();
    if (import.meta.env.DEV || import.meta.env.MODE === 'test') {
      if (window.__TTE__) delete window.__TTE__.board;
    }
    this.fighting = false;
    this.held.clear();
    this.pressed = [];
    this.padDown = [];
  }
}

function draw(g: Phaser.GameObjects.Graphics, items: readonly DrawItem[]): void {
  g.clear();
  for (const it of items) {
    const { x, y, w, h } = it.rect;
    if (it.kind === 'cursor' || it.kind === 'target') {
      g.lineStyle(3, it.kind === 'cursor' ? 0xffffff : it.color, 1);
      g.strokeRect(x, y, w, h);
    } else {
      const st = itemStyle(it);
      const dx = w * st.inset;
      const dy = h * st.inset;
      g.fillStyle(it.color, st.alpha);
      if (st.round) g.fillEllipse(x + w / 2, y + h / 2, w - 2 * dx, h - 2 * dy, 24);
      else g.fillRect(x + dx, y + dy, w - 2 * dx, h - 2 * dy);
      if (st.outline !== undefined) {
        g.lineStyle(3, st.outline, 1);
        if (st.round) g.strokeEllipse(x + w / 2, y + h / 2, w - 2 * dx, h - 2 * dy, 24);
        else g.strokeRect(x + dx, y + dy, w - 2 * dx, h - 2 * dy);
      }
    }
  }
}
