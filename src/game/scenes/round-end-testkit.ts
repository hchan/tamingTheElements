/**
 * Ends a real round (the real Arena and HUD scenes under the fake Phaser, the real rules) in the middle of something, and
 * reads the next round back: what is drawn, what is heard and the sim state. The same is done for a round in which nothing
 * happened, so the two can be compared. The test file mocks `phaser`; this file must not be imported without that.
 */
import {
  ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeT, ArcadeW, ARCADE_T, EntityFlag, EntityKind, MAX_ENTITIES, RoundPhase, SimEventKind, World,
  type Agent, type MatchSetup, type SimEvent, type SimState, type SimWorld,
} from '@core/index';
import { vi } from 'vitest';
import { arcadeLaunch } from '../app/arcade-setup';
import type { ArcadePick } from '../app/arcade-pick';
import { Arena } from './Arena';
import { fakePhaser, type Obj } from './fake-arena-phaser-testkit';
import { Hud, type HudData } from './Hud';

/** How the round is cut short: `ko` and `loss` by a knockout of one side, `time` by the clock, `double` by both falling. */
export type RoundEnd = 'ko' | 'loss' | 'time' | 'double';

/** Sound and speech lines, filled by the test's mock of `../audio/sfx` and by the rig. */
export const heard: string[] = [];

export interface Rig {
  readonly arena: Arena;
  readonly world: SimWorld;
  readonly state: SimState;
  /** One frame and one sim tick with both players holding these commands. */
  tick(c0?: number, c1?: number): readonly SimEvent[];
  /** Every picture, text and shape on screen now, as one line each. */
  drawn(): string[];
  /** Player one's swap key went down, as the keyboard reports it to the refusal lines (the rig's agents have no keys). */
  press(bits: number): void;
}

const num = (v: unknown): string => (typeof v === 'number' ? String(Math.round(v * 10) / 10) : String(v));
const flat = (v: unknown): string => (Array.isArray(v) ? `[${v.map(flat).join(',')}]` : typeof v === 'object' && v !== null ? '{}' : num(v));

/** A field of a fake object, undefined when unset: reading a missing key off the fake itself gives a stub method. */
const prop = (o: Obj, key: string): unknown => (key in o ? o[key] : undefined);

function shown(o: Obj): boolean {
  for (let n: Obj | undefined = o; n; n = prop(n, 'parent') as Obj | undefined) if (!n.visible || n.alpha <= 0 || n.destroyed) return false;
  return true;
}

function line(o: Obj): string | undefined {
  if (o.kind === 'camera' || o.kind === 'zone') return undefined;
  if (o.kind === 'graphics') {
    const ops = (prop(o, 'ops') as unknown[] | undefined) ?? [];
    return ops.length ? `graphics d${num(o['depth'])} @${num(o.x)},${num(o.y)} ${flat(ops)}` : undefined;
  }
  const text = prop(o, 'text') as string | undefined;
  if (o.kind === 'text' && !text?.trim()) return undefined;
  const at = `@${num(o.x)},${num(o.y)} s${num(o['scaleX'])},${num(o['scaleY'])} a${num(o.alpha)}`;
  const size = (prop(o, 'style') as { fontSize?: string } | undefined)?.fontSize;
  const parts = [o.kind, o.texture.key, (prop(o, 'frame') as { name?: string } | undefined)?.name, o.name, text, size, prop(o, 'tint'), prop(o, 'color'), prop(o, 'fill'), o['width'], at];
  return parts.map((p) => (p === undefined ? '' : num(p))).join(' ');
}

/** Mounts one match. Round 1 has not started yet. */
export async function buildRoundEndRig(pick: ArcadePick, seed: number): Promise<Rig> {
  let now = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  const fake = fakePhaser();
  const { world, events, hudScene, objects, audio } = fake;
  let hud: Hud | undefined;
  world.scene.launch = ((_key: string, data: HudData) => {
    hud = new Hud();
    const scene: Record<string, unknown> = { ...world, ...hudScene };
    delete scene['edgeGrain'];
    Object.assign(hud, scene);
    hud.init(data);
  }) as unknown as typeof world.scene.launch;
  world.scene.get = () => (hud ?? hudScene) as unknown as typeof hudScene;
  const launch = arcadeLaunch(pick, seed, { record: false, replays: { add: () => Promise.resolve(undefined as never) }, onResult: () => undefined, cc: true });
  const setup: MatchSetup = launch.setup;
  const arena = new Arena();
  Object.assign(arena, world);
  arena.init({ ...launch, setup });
  arena.create();
  hud?.create();
  await vi.dynamicImportSettled();
  await vi.dynamicImportSettled();
  const a = arena as unknown as { world: SimWorld; agents: Agent[]; announcer?: { say: (l: { text: string }) => void }; pipeline: { consume: (e: readonly SimEvent[], o: unknown) => void }; swapNotice?: { noteSwap: (bits: number) => void } };
  const cmds = [0, 0];
  a.agents = [0, 1].map((side) => ({ observe: () => cmds[side] ?? 0 }) as unknown as Agent);
  let seen: readonly SimEvent[] = [];
  const consume = a.pipeline.consume.bind(a.pipeline);
  a.pipeline.consume = (evs, opts) => { seen = [...seen, ...evs]; consume(evs, opts); };
  if (a.announcer) {
    const say = a.announcer.say.bind(a.announcer);
    a.announcer.say = (l) => { heard.push(`said ${l.text}`); say(l); };
  }
  let nodes = 0;
  return {
    arena,
    world: a.world,
    state: a.world.state,
    press: (bits) => { a.swapNotice?.noteSwap(bits); },
    tick: (c0 = 0, c1 = 0) => {
      cmds[0] = c0;
      cmds[1] = c1;
      seen = [];
      now += 20;
      world.game.loop.now = now;
      world.time.now = now;
      audio.ctx.currentTime = (now - 1000) / 1000;
      events.emit('preupdate', now, 20);
      hudScene.events.emit('preupdate', now, 20);
      arena.update();
      hud?.update(now, 20);
      for (const s of [events, hudScene.events]) for (const n of ['update', 'postupdate', 'prerender']) s.emit(n, now, 20);
      for (; nodes < audio.nodes.length; nodes++) {
        const n = audio.nodes[nodes];
        if (n?.started !== undefined) heard.push(`sound ${typeof n.buffer === 'string' ? n.buffer : `${n.kind} ${n.type} ${String(n.frequency.value)}`}`);
      }
      return seen;
    },
    drawn: () => {
      const out: string[] = [];
      for (const o of objects) {
        if (!shown(o)) continue;
        const l = line(o);
        if (l !== undefined) out.push(l);
      }
      return out.sort();
    },
  };
}

export const phaseOf = (s: SimState): number => s.arcade[ARCADE_WORLD_BASE + ArcadeW.phase] ?? -1;

/** Ticks until round 1 is being fought, then `settle` quiet ticks more. */
export function toFight(rig: Rig, settle = 5): void {
  for (let i = 0; i < 600 && phaseOf(rig.state) !== RoundPhase.fight; i++) rig.tick();
  for (let i = 0; i < settle; i++) rig.tick();
}

/** The characters of one team, the active one first. */
export function team(s: SimState, t: number): number[] {
  const ids: number[] = [];
  for (let id = 0; id < MAX_ENTITIES; id++) if (s.kind[id] === EntityKind.character && s.team[id] === t && ((s.flags[id] ?? 0) & EntityFlag.alive) !== 0) ids.push(id);
  return ids.sort((x, y) => Number(((s.flags[x] ?? 0) & EntityFlag.benched) !== 0) - Number(((s.flags[y] ?? 0) & EntityFlag.benched) !== 0));
}

/** Writes what ends the round; a test end (state edited outside `step`, as the tester cheats do). */
function cut(s: SimState, end: RoundEnd): void {
  const hp = (t: number, f: (max: number) => number): void => { for (const id of team(s, t)) s.hp[id] = f(s.maxHp[id] ?? 0); };
  if (end === 'ko') { hp(0, (m) => m); hp(1, () => 0); }
  if (end === 'loss') { hp(1, (m) => m); hp(0, () => 0); }
  if (end === 'double') { hp(0, () => 0); hp(1, () => 0); }
  if (end === 'time') {
    hp(0, (m) => m);
    hp(1, (m) => Math.floor(m / 2));
    s.arcade[ARCADE_WORLD_BASE + ArcadeW.roundTimer] = 1;
  }
}

/** Cuts the round now and runs, hands off, until the next round starts. Returns the tick it started on. */
export function endRound(rig: Rig, end: RoundEnd): number {
  const s = rig.state;
  cut(s, end);
  for (let i = 0; i < 900; i++) {
    // Meters carry over between rounds on purpose: hold both at empty so that the two matches compared agree.
    for (const t of [0, 1]) s.arcade[ARCADE_TEAM_BASE + t * ARCADE_T + ArcadeT.meter] = 0;
    if (rig.tick().some((e) => e.kind === SimEventKind.roundStarted)) return s.world[World.tick] ?? 0;
  }
  throw new Error('no next round');
}
