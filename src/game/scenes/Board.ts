import Phaser from 'phaser';
import { frameStep, newBoardFrameModel, type BoardFrameModel } from '../app/board-frame';
import { newCursor } from '../app/board-cursor';
import { padFrameInput } from '../app/board-pad-poll';
import type { BoardRun } from '../app/board-run';
import type { DrawItem } from '../app/board-draw';
import { nthPad } from '../input/gamepad';

/** Thin board scene (archon-board-layer): keys and pad in, `frameStep` for the model, the draw list into one Graphics. Not registered in the boot config yet. */
export class Board extends Phaser.Scene {
  private model: BoardFrameModel | undefined;
  private gfx: Phaser.GameObjects.Graphics | undefined;
  private readonly held = new Set<string>();
  private pressed: string[] = [];
  private padDown: boolean[] = [];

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

  create(run: BoardRun): void {
    this.model = newBoardFrameModel(run, newCursor());
    this.gfx = this.add.graphics();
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
    if (fight !== undefined) this.events.emit('board-fight', { fight, pending });
  }

  shutdown(): void {
    this.input.keyboard?.off('keydown', this.onDown);
    this.input.keyboard?.off('keyup', this.onUp);
    this.gfx?.destroy();
    this.gfx = undefined;
    this.model = undefined;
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
