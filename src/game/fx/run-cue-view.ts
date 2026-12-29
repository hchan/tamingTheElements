import type Phaser from 'phaser';
import type { RenderCharacter, RenderView, SimEvent } from '@core/index';
import { drawnBox } from '../views/hero-scale';
import { BREAK_LIFE_TICKS, breakIds, chevronMarks, shardMarks, streakMarks, type Mark } from './run-cue';

/**
 * Draws the Run cues (`run-cue.ts`) into the defence view's two layers: the streak or chevrons of a boosted run under the
 * fighters, the break shards over them. Both come from the match itself (the action bar's `activeTicks`, which only the
 * boost rule sets; a `runStarted` marked `broke`, which only the break rule does), so it draws nothing otherwise.
 */
const OUTLINE = 0x0b0a09;
/** Below this many px a tick the hero is not moving, so there is nothing to trail. */
const MOVE_MIN = 1;
/** Ticks between two shapes of the ragged streak. */
const PHASE_TICKS = 3;

export interface RunCueFighters {
  peek(id: number): { readonly image: Phaser.GameObjects.Image } | undefined;
}

export interface RunCue {
  /** Once per update, with what it surfaced: returns the ids that broke out of a stun. */
  consume(events: readonly SimEvent[]): readonly number[];
  /** Per frame, into layers the caller clears. `clock` is the view time in ticks. */
  draw(under: Phaser.GameObjects.Graphics, over: Phaser.GameObjects.Graphics, clock: number, reducedMotion: boolean, highContrast: boolean): void;
  /** A new round: drops every cue. */
  reset(): void;
}

interface Shatter {
  readonly id: number;
  readonly born: number;
}

function paint(g: Phaser.GameObjects.Graphics, marks: readonly Mark[], highContrast: boolean): void {
  for (const m of marks) {
    g.lineStyle(highContrast ? 5 : 2.5, OUTLINE, highContrast ? m.alpha : m.alpha * 0.75);
    g.strokeTriangle(m.x0, m.y0, m.x1, m.y1, m.x2, m.y2);
    g.fillStyle(m.color, m.alpha);
    g.fillTriangle(m.x0, m.y0, m.x1, m.y1, m.x2, m.y2);
  }
}

export function createRunCue(view: RenderView, fighters: RunCueFighters): RunCue {
  /** The way each hero on a run last moved; east until it has moved. */
  const west = new Map<number, boolean>();
  let shatters: Shatter[] = [];
  const box = { x: 0, y: 0, w: 0, h: 0 };

  const consume = (events: readonly SimEvent[]): readonly number[] => {
    const broke = breakIds(events);
    for (const id of broke) shatters.push({ id, born: view.tick });
    return broke;
  };

  // From the match alone, never from `runStarted`/`runEnded`: a rollback takes back an end it had predicted without sending
  // the start again.
  const trail = (under: Phaser.GameObjects.Graphics, c: RenderCharacter, clock: number, reducedMotion: boolean, highContrast: boolean): void => {
    if (view.arcade()?.running(c.id) !== true) {
      west.delete(c.id);
      return;
    }
    if (view.actionBar(c.team === 1 ? 1 : 0)?.run?.activeTicks === undefined) return;
    const img = fighters.peek(c.id)?.image;
    if (!img?.visible) return;
    const dx = c.x - c.px;
    const dy = c.y - c.py;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (Math.abs(dx) >= MOVE_MIN) west.set(c.id, dx < 0);
    drawnBox(img, box);
    if (reducedMotion) paint(under, chevronMarks(box, west.get(c.id) === true, highContrast), highContrast);
    else if (len >= MOVE_MIN) paint(under, streakMarks(box, dx / len, dy / len, Math.floor(clock / PHASE_TICKS), highContrast), highContrast);
  };

  return {
    consume,
    draw(under, over, clock, reducedMotion, highContrast): void {
      view.forEachCharacter((c) => { trail(under, c, clock, reducedMotion, highContrast); });
      if (shatters.length === 0) return;
      shatters = shatters.filter((s) => clock - s.born < BREAK_LIFE_TICKS);
      for (const s of shatters) {
        const img = fighters.peek(s.id)?.image;
        if (!img?.visible) continue;
        drawnBox(img, box);
        paint(over, shardMarks(box.x + box.w / 2, box.y + box.h / 2, Math.max(box.w, box.h) * 0.55, clock - s.born, reducedMotion, highContrast), highContrast);
      }
    },
    reset(): void {
      west.clear();
      shatters = [];
    },
  };
}
