/**
 * Run and its stun break under rollback: two sessions on a late, reordered, lossy link against a straight run of the confirmed
 * inputs. Hashes match on every tick, and each side's cues (BREAK FREE, the dash sound) show every run start exactly once.
 */
import {
  characterId, Cmd, createMatch, createRenderView, hash, LockstepSession, ROLLBACK_WINDOW, seedSfc32, SimEventKind, step,
  type Command, type MatchSetup, type SimEvent, type SimWorld,
} from '@core/index';
import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { createFakePair } from '../../testing/net/fake-transport';
import { pickCues } from '../audio/arcade-cues';
import { createRunCue } from '../fx/run-cue-view';
import { PlayOnce } from '../net/play-once';
import { onlineSetup } from './online-pick';

const TICKS = 1500;
const NET = { latency: 3, jitter: 3, loss: 0.1, duplicate: 0.05, reorder: 0.15, reorderDelay: 4 };

const setupFor = (seed: number): MatchSetup => onlineSetup({ race: characterId('fiara'), seed }, { race: characterId('treenoc'), seed });

/** A seeded player that closes in and mashes attacks, holds Guard and lets go of it into Run, and presses Run when stunned. */
function player(seed: number, side: 0 | 1): (w: SimWorld) => Command {
  const r = seedSfc32(seed * 2 + side, 'run-rollback');
  const view = new WeakMap<SimWorld, ReturnType<typeof createRenderView>>();
  let plan = 0;
  let left = 0;
  return (w) => {
    if (left-- <= 0) {
      plan = r.int(5);
      left = 3 + r.int(12);
    }
    let v = view.get(w);
    if (!v) view.set(w, (v = createRenderView(w)));
    const gap = (w.state.x[1 - side] ?? 0) - (w.state.x[side] ?? 0);
    const toward = gap > 0 ? Cmd.right : Cmd.left;
    const tap = (p: number, c: number): number => (r.chance(p) ? c : 0);
    if (v.arcade()?.stunned(side) === true) return tap(0.4, Cmd.run) | tap(0.2, Cmd.guard);
    if (plan === 0) return left > 0 ? Cmd.guard : Cmd.run;
    if (plan === 1) return (toward === Cmd.left ? Cmd.right : Cmd.left) | tap(0.3, Cmd.run) | tap(0.2, Cmd.primary);
    return (Math.abs(gap) > 110 ? toward : 0) | tap(0.35, Cmd.primary) | tap(0.1, Cmd.secondary) | tap(0.1, Cmd.run);
  };
}

/** The BREAK FREE cue as the arena feeds it: one call per update that steps or surfaces something. */
function cueFor(world: SimWorld): (events: readonly SimEvent[]) => readonly number[] {
  const image = { x: 0, y: 0, displayWidth: 80, displayHeight: 120, visible: true, frame: { width: 0, height: 0 }, flipX: false };
  const cue = createRunCue(createRenderView(world), { peek: () => ({ image: image as unknown as Phaser.GameObjects.Image }) });
  return (events) => {
    if (events.some((e) => e.kind === SimEventKind.roundStarted)) cue.reset();
    return cue.consume(events);
  };
}

interface Start { readonly tick: number; readonly id: number }

function play(seed: number) {
  const setup = setupFor(seed);
  const net = createFakePair(seed, NET);
  const sides = ([0, 1] as const).map((side) => {
    const world = createMatch(setup);
    const session = new LockstepSession({
      world, side, transport: side === 0 ? net.a : net.b, tickLimit: TICKS, hashInterval: 1, rollbackWindow: ROLLBACK_WINDOW,
    });
    return { side, world, session, input: player(seed, side), cue: cueFor(world), once: new PlayOnce(), broke: [] as Start[], heard: [] as Start[], late: 0, restated: 0 };
  });
  for (let wall = 0; wall < TICKS * 4 && !sides.every((s) => s.session.status === 'ended'); wall++) {
    net.advance();
    for (const s of sides) {
      if (s.session.status === 'ended') continue;
      const r = s.session.update(s.input(s.world));
      const events = s.once.fresh(r.events, r.retracted);
      if (!r.stepped && events.length === 0) continue;
      const broke = s.cue(events);
      for (const e of events) {
        if (e.kind !== SimEventKind.runStarted) continue;
        pickCues(e, (name) => { if (name === 'dash') s.heard.push({ tick: e.tick, id: e.sourceId }); });
        if (e['heard'] === 1) s.restated++;
        if (broke.includes(e.sourceId)) s.broke.push({ tick: e.tick, id: e.sourceId });
        if (s.session.simTick > e.tick + 1) s.late++;
      }
    }
  }
  return { setup, sides };
}

/** The same match from the confirmed inputs alone, and what the rules did in it (read from the state, not from the cue). */
function straight(setup: MatchSetup, log: ReturnType<LockstepSession['commandLog']>, ticks: number) {
  const world = createMatch(setup);
  const view = createRenderView(world);
  const out = { hashes: [] as number[], starts: [] as Start[], breaks: [] as Start[], fromGuard: 0, midRunStuns: 0 };
  let guardHeld: readonly number[] = [0, 0];
  for (let t = 0; t < ticks; t++) {
    const before = [0, 1].map((id) => ({ stunned: view.arcade()?.stunned(id) === true, running: view.arcade()?.running(id) === true }));
    const cmds: [Command, Command] = [log[0][t] ?? 0, log[1][t] ?? 0];
    const events = step(world, cmds);
    out.hashes[t + 1] = hash(world.state);
    for (const [id, was] of before.entries()) if (was.running && !was.stunned && view.arcade()?.stunned(id) === true) out.midRunStuns++;
    for (const e of events) {
      if (e.kind !== SimEventKind.runStarted) continue;
      out.starts.push({ tick: e.tick, id: e.sourceId });
      // A stun that runs out on the tick of the press reports `recovered` at once; a broken one only on the next tick.
      const ranOut = events.some((x) => x.kind === SimEventKind.recovered && x['id'] === e.sourceId);
      if (!before[e.sourceId]?.stunned || ranOut) continue;
      out.breaks.push({ tick: e.tick, id: e.sourceId });
      if (((guardHeld[e.sourceId] ?? 0) & Cmd.guard) !== 0) out.fromGuard++;
    }
    guardHeld = cmds;
  }
  return out;
}

const times = (shown: readonly Start[], x: Start): number => shown.filter((y) => y.id === x.id && Math.abs(y.tick - x.tick) <= ROLLBACK_WINDOW).length;

describe('Run and the stun break under rollback', () => {
  it('stays in step and cues every run start and break exactly once', () => {
    const seen = { breaks: 0, fromGuard: 0, midRunStuns: 0, late: 0, restated: 0, rollbacks: 0 };
    const wrong: string[] = [];
    for (const seed of [1, 2, 53]) {
      const { setup, sides } = play(seed);
      const [a] = sides;
      const ticks = Math.min(...sides.map((s) => s.session.simTick));
      const ref = straight(setup, (a as (typeof sides)[number]).session.commandLog(), ticks);
      for (const s of sides) {
        expect(s.session.status).toBe('ended');
        const cp = s.session.checkpoints();
        expect(cp.length).toBe(ticks);
        expect(cp.filter(([t, h]) => ref.hashes[t] !== h)).toEqual([]);
        const check = (name: string, shown: readonly Start[], wanted: readonly Start[]): void => {
          for (const x of wanted) if (times(shown, x) !== 1) wrong.push(`${name} seed ${String(seed)} side ${String(s.side)} tick ${String(x.tick)}: ${String(times(shown, x))}`);
        };
        check('BREAK FREE', s.broke, ref.breaks);
        check('dash', s.heard, ref.starts);
        seen.late += s.late;
        seen.restated += s.restated;
        seen.rollbacks += s.session.stats.rollbacks;
      }
      seen.breaks += ref.breaks.length;
      seen.fromGuard += ref.fromGuard;
      seen.midRunStuns += ref.midRunStuns;
    }
    expect(wrong).toEqual([]);
    for (const [what, n] of Object.entries(seen)) expect(n, what).toBeGreaterThan(0);
  });
});
