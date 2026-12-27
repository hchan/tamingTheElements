import type Phaser from 'phaser';
import { SimEventKind, type RenderCharacter, type RenderView, type SimEvent } from '@core/index';
import { drawnBox } from '../views/hero-scale';
import { BREAK_LIFE_TICKS, breakIds, chevronMarks, shardMarks, streakMarks, type Mark } from './run-cue';

/**
 * Draws the Run cues (`run-cue.ts`) into the defence view's two layers: the streak or chevrons of a boosted run under the
 * fighters, the break shards over them. Both come from the match itself (the action bar's `activeTicks`, which only the
 * boost rule sets; a run that starts on a stunned hero, which only the break rule does), so it draws nothing otherwise.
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
  /** Once per sim tick, after the step: returns the ids that broke out of a stun on it. */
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
  const stunned = new Set<number>();
  const team = new Map<number, number>();
  /** Heroes on a boosted run; `west` is the way each last moved. */
  const boosted = new Map<number, { west: boolean }>();
  let shatters: Shatter[] = [];
  const box = { x: 0, y: 0, w: 0, h: 0 };

  const remember = (c: RenderCharacter): void => {
    team.set(c.id, c.team);
    if (view.arcade()?.stunned(c.id) === true) stunned.add(c.id);
  };

  const consume = (events: readonly SimEvent[]): readonly number[] => {
    const broke = breakIds(events, stunned);
    for (const id of broke) shatters.push({ id, born: view.tick });
    for (const e of events) {
      if (e.kind === SimEventKind.runEnded) boosted.delete(e.sourceId);
      if (e.kind !== SimEventKind.runStarted) continue;
      const run = view.actionBar(team.get(e.sourceId) === 1 ? 1 : 0)?.run;
      if (run?.activeTicks !== undefined) boosted.set(e.sourceId, { west: false });
    }
    stunned.clear();
    view.forEachCharacter(remember);
    return broke;
  };

  const trail = (under: Phaser.GameObjects.Graphics, c: RenderCharacter, clock: number, reducedMotion: boolean, highContrast: boolean): void => {
    const run = boosted.get(c.id);
    if (!run || view.arcade()?.running(c.id) !== true) return;
    const img = fighters.peek(c.id)?.image;
    if (!img?.visible) return;
    const dx = c.x - c.px;
    const dy = c.y - c.py;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (Math.abs(dx) >= MOVE_MIN) run.west = dx < 0;
    drawnBox(img, box);
    if (reducedMotion) paint(under, chevronMarks(box, run.west, highContrast), highContrast);
    else if (len >= MOVE_MIN) paint(under, streakMarks(box, dx / len, dy / len, Math.floor(clock / PHASE_TICKS), highContrast), highContrast);
  };

  return {
    consume,
    draw(under, over, clock, reducedMotion, highContrast): void {
      if (boosted.size > 0) view.forEachCharacter((c) => { trail(under, c, clock, reducedMotion, highContrast); });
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
      stunned.clear();
      boosted.clear();
      shatters = [];
    },
  };
}
