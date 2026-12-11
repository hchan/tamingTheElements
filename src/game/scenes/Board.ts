import Phaser from 'phaser';
import { frameStep, newBoardFrameModel, type BoardFrameModel } from '../app/board-frame';
import { newCursor } from '../app/board-cursor';
import { padFrameInput } from '../app/board-pad-poll';
import type { BoardRun, FightRequest } from '../app/board-run';
import type { DrawItem } from '../app/board-draw';
import { nthPad } from '../input/gamepad';
import { finishFight } from '../app/board-fight';
import { boardLine } from '../app/board-lines';
import { browserTourStorage } from '../app/tour-store';
import type { Move } from '../../core';
import { runBoardFight, type BoardFightRunner } from './board-fight-runner';
import { Announcer, createLiveRegion, type LiveRegion } from '../a11y/announcer';

/** Thin board scene (archon-board-layer): keys and pad in, `frameStep` for the model, the draw list into one Graphics. Registered in the boot config but not autostarted (Boot is the first scene); opens only through the dev `?ff=boardDemo` flag, with no menu entry yet (owner-gated). */
export class Board extends Phaser.Scene {
  private model: BoardFrameModel | undefined;
  private gfx: Phaser.GameObjects.Graphics | undefined;
  private readonly held = new Set<string>();
  private pressed: string[] = [];
  private padDown: boolean[] = [];
  private caption: Phaser.GameObjects.Text | undefined;
  private live: LiveRegion | undefined;
  private announcer: Announcer | undefined;
  private pending: Move | undefined;
  private fighting = false;
  /** Plays a board fight headless; replaceable in tests. */
  fightRunner: BoardFightRunner = runBoardFight;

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
    this.model = newBoardFrameModel(run, newCursor());
    this.gfx = this.add.graphics();
    this.caption = this.add.text(8, 8, '', { color: '#ffffff', fontSize: '16px' });
    const live = createLiveRegion();
    this.live = live;
    this.announcer = new Announcer((text, assertive) => { live.speak(text, assertive); }, () => performance.now());
    this.events.on('board-line', this.onLine);
    this.input.keyboard?.on('keydown', this.onDown);
    this.input.keyboard?.on('keyup', this.onUp);
    this.events.once('shutdown', () => { this.shutdown(); });
  }

  override update(time: number): void {
    if (this.model === undefined || this.gfx === undefined) return;
    const pads = typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : null;
    const polled = padFrameInput(nthPad(pads, 0), this.padDown);
    this.padDown = polled.down;
    const pressed = this.pressed;
    this.pressed = [];
    const { items, line, fight, pending } = frameStep(this.model, { held: this.held, pressed, nowMs: time, width: this.scale.width, height: this.scale.height, pad: polled.pad });
    draw(this.gfx, items);
    if (line !== undefined) this.events.emit('board-line', line);
    if (fight !== undefined && !this.fighting) {
      this.pending = pending;
      this.events.emit('board-fight', { fight, pending });
      this.runFight(fight, pending).catch(() => { this.pending = undefined; });
    }
  }

  /** The caller of `resolveFight`: runs the headless fight for the pending contest and hands the result back. One fight at a time. */
  private async runFight(fight: FightRequest, move: Move | undefined): Promise<void> {
    this.fighting = true;
    try {
      const attackerWins = await this.fightRunner(fight);
      if (this.pending === move) this.resolveFight(attackerWins);
    } finally {
      this.fighting = false;
    }
  }

  /** Finishes the contest kept from the last `board-fight` event: plays it, saves the run, announces it. Does nothing when none is pending. */
  resolveFight(attackerWins: boolean): void {
    if (this.model === undefined || this.pending === undefined) return;
    const move = this.pending;
    this.pending = undefined;
    const event = finishFight(this.model.run, move, attackerWins, browserTourStorage());
    this.events.emit('board-line', boardLine(event));
  }

  shutdown(): void {
    this.input.keyboard?.off('keydown', this.onDown);
    this.input.keyboard?.off('keyup', this.onUp);
    this.events.off('board-line', this.onLine);
    this.caption?.destroy();
    this.caption = undefined;
    this.live?.destroy();
    this.live = undefined;
    this.announcer = undefined;
    this.gfx?.destroy();
    this.gfx = undefined;
    this.model = undefined;
    this.pending = undefined;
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
      g.fillStyle(it.color, it.kind === 'reach' ? 0.5 : 1);
      g.fillRect(x, y, w, h);
    }
  }
}
