// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  characterId,
  Cmd,
  createMatch,
  DEFAULT_SIM_FLAGS,
  FramePacer,
  LockstepSession,
  ROLLBACK_WINDOW,
  RoundPhase,
  SimEventKind,
  World,
  type Command,
  type MatchSetup,
  type RenderView,
  type SimEvent,
  type Transport,
} from '@core/index';
import type Phaser from 'phaser';
import type { ArenaLaunch } from '../scenes/launch';
import { createFakePair } from '../../testing/net/fake-transport';
import { fakeCtx, ev, type FakeNode } from '../audio/arcade-audio-testkit';
import { arcadeAudioState, type RefusalAudio } from '../audio/arcade-audio';
import { CUES, READY_PITCH } from '../audio/arcade-cues';
import { createArenaAudio, type ArenaAudio } from '../audio/arena-audio';
import { PlayOnce } from '../net/play-once';
import { cueEventsFor, LOCAL_SIDE_KEY } from '../platform/local-side';
import { stepOnline, type OnlineStepDeps } from '../scenes/arena-online-step';

const h = vi.hoisted(() => ({ launched: [] as ArenaLaunch[] }));

vi.mock('../boot/phaser-config', () => ({
  createGame: (_host: HTMLElement, launch: ArenaLaunch) => {
    h.launched.push(launch);
    return {};
  },
}));
vi.mock('../fx/aim-view', () => ({ mountAimIndicator: () => undefined }));
vi.mock('../fx/arena-pan', () => ({ mountArenaPan: () => undefined }));
vi.mock('./touch-controls', async (original) => ({ ...(await original<Record<string, unknown>>()), watchTouch: () => undefined }));

import { launchOnlineArena } from './online-arena';

class Emitter {
  private readonly on: [string, () => void][] = [];
  once(name: string, fn: () => void): this {
    this.on.push([name, fn]);
    return this;
  }
  off(name: string, fn: () => void): this {
    const i = this.on.findIndex(([n, f]) => n === name && f === fn);
    if (i >= 0) this.on.splice(i, 1);
    return this;
  }
  emit(name: string): void {
    for (const [n, fn] of [...this.on]) if (n === name) fn();
  }
}

/** The guest's hero is entity 20 at one tenth of its life; the host's is 10, at full. Records whose hero was asked for. */
function twoHeroes(tick: () => number = () => 100) {
  const asked: number[] = [];
  const heroes = [{ id: 10, sprite: 'fiara', hp: 10, maxHp: 10 }, { id: 20, sprite: 'treenoc', hp: 1, maxHp: 10 }];
  const view = {
    get tick() { return tick(); },
    forEachCharacter: (visit: (c: (typeof heroes)[number]) => void) => { for (const c of heroes) visit(c); },
    arcade: () => ({
      phase: RoundPhase.fight,
      sudden: false,
      traps: [],
      trapRing: [],
      active: (team: number) => { asked.push(team); return team === 1 ? 20 : 10; },
      superJump: () => false,
      roll: () => false,
    }),
  };
  return { view: view as unknown as RenderView, asked };
}

/** Launches an online arena for `side`, then runs the Arcade view hook the Arena runs, on a battle with fake Web Audio. */
async function onlineBattle(side: 0 | 1, view: RenderView) {
  const { ctx, nodes } = fakeCtx();
  const held = createArenaAudio({ ctx, buffer: () => undefined, gestures: window, tail: { play: () => false, stop: () => undefined } }) as ArenaAudio;
  const events = new Emitter();
  const arena = { audio: held, events, registry: { get: (k: string) => (k === LOCAL_SIDE_KEY ? side : undefined) } };
  const setup = { p1: [{ character: 'Fiara' }], p2: [{ character: 'Treenoc' }] } as unknown as MatchSetup;
  await launchOnlineArena({ node: document.createElement('div'), setup, side, match: 1, input: {} as Transport, onEnd: () => undefined, onStatus: () => undefined });
  h.launched.at(-1)?.arcadeView?.(arena as unknown as Phaser.Scene, view, () => 0);
  await vi.waitFor(() => { expect(arcadeAudioState(held.audio).mounted).toBe(true); });
  return { ctx, nodes, held, events, played: () => arcadeAudioState(held.audio).played };
}

/** The first frequency of every oscillator made since node `from`. */
const tones = (nodes: readonly FakeNode[], from: number): number[] =>
  nodes.slice(from).filter((n) => n.kind === 'osc').map((n) => n.frequency.events[0]?.[1] ?? 0);

describe('online battle sound', () => {
  beforeEach(() => { h.launched.length = 0; });

  it('plays the cues of a local fight: round, fight, block, parry, dash, trap, crowd control, KO, round end, refused press', async () => {
    const b = await onlineBattle(0, twoHeroes().view);
    const K = SimEventKind;
    const list = [K.roundStarted, K.fight, K.guarded, K.parried, K.dashed, K.trapPlaced, K.ccStarted, K.ko, K.roundEnded];
    let tick = 100;
    for (const kind of list) {
      const before = b.played();
      b.ctx.currentTime += 1;
      b.held.audio.consume([ev(kind, { team: 1, cc: 1, winner: 0, target: 10 }, (tick += 20))]);
      expect(b.played(), `a cue for event ${String(kind)}`).toBeGreaterThan(before);
    }
    const before = b.played();
    b.ctx.currentTime += 1;
    (b.held.audio as RefusalAudio).refuse?.();
    expect(b.played()).toBe(before + 1);
  });

  it('gives the guest (side 1) its own chime pitch, heartbeat and hero voice', async () => {
    const { view, asked } = twoHeroes();
    const b = await onlineBattle(1, view);
    const base = CUES.readyAbility[0][1];
    const chime = (team: number): number | undefined => {
      b.ctx.currentTime += 2;
      const from = b.nodes.length;
      (b.held.audio as RefusalAudio).abilityReady?.(team);
      return tones(b.nodes, from)[0];
    };
    expect(chime(1), 'sim team 1 is the guest: the bright chime').toBe(base * (READY_PITCH[0] ?? 0));
    expect(chime(0), 'the host is the opponent').toBe(base * (READY_PITCH[1] ?? 0));
    b.ctx.currentTime += 2;
    const before = b.played();
    b.held.audio.consume([]);
    expect(b.played(), 'the guest hero is low: heartbeat').toBe(before + 1);
    // The Arena hands the layers mirrored events: the guest's own KO reads as team 0.
    asked.length = 0;
    b.ctx.currentTime += 2;
    b.held.audio.consume(cueEventsFor([ev(SimEventKind.ko, { team: 1, perfect: 0 }, 300)], 1, false));
    expect(new Set(asked), 'only the guest hero is asked for').toEqual(new Set([1]));
  });

  it('queues nothing while the window is out of focus and releases everything with the Arena', async () => {
    const liveBefore = arcadeAudioState(undefined).nodes; // earlier battles of this file are still mounted
    const b = await onlineBattle(0, twoHeroes().view);
    (b.ctx as { state: string }).state = 'suspended'; // Phaser suspends its context on blur
    const from = b.nodes.length;
    b.held.audio.consume([ev(SimEventKind.ko, { team: 1 }, 100)]);
    (b.held.audio as RefusalAudio).refuse?.();
    expect(b.nodes.length, 'no node made while held').toBe(from);
    (b.ctx as { state: string }).state = 'running';
    b.ctx.currentTime += 2;
    b.held.audio.consume([ev(SimEventKind.ko, { team: 1 }, 400)]);
    b.events.emit('shutdown');
    expect(arcadeAudioState(b.held.audio)).toMatchObject({ mounted: false, nodes: liveBefore });
  });

  it.each([0, 1] as const)('plays the round and FIGHT cues once each through real rollbacks (side %i)', async (side) => {
    const team = [{ character: characterId('lavax'), xp: 20 }];
    const setup: MatchSetup = { simVersion: 1, seed: 0x5eed, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1, p1: team, p2: team };
    const net = createFakePair(7, { latency: 6, jitter: 0, loss: 0, duplicate: 0, reorder: 0, reorderDelay: 0 });
    const pages = ([0, 1] as const).map((s) => {
      const world = createMatch(setup);
      const session = new LockstepSession({ world, side: s, transport: s === 0 ? net.a : net.b, adaptive: false, inputDelay: 2, rollbackWindow: ROLLBACK_WINDOW });
      // The held direction flips every few ticks, so the peer's prediction is wrong again and again.
      const agent = { id: 'flip', save: () => null, load: () => undefined, observe: (_view: unknown, tick: number): Command => (Math.floor(tick / 7) % 2 === 0 ? Cmd.left : Cmd.right) };
      const deps: OnlineStepDeps = { world, session, agent, pacer: new FramePacer(), pacing: false, playOnce: new PlayOnce(), launch: undefined, pause: () => undefined };
      return { world, session, deps };
    });
    const mine = pages[side] as (typeof pages)[number];
    const b = await onlineBattle(side, twoHeroes(() => mine.world.state.world[World.tick] ?? 0).view);
    const heard: SimEvent[] = [];
    for (let i = 0; i < 150; i++) {
      net.advance();
      for (const p of pages) {
        const events = stepOnline(p.deps).events;
        if (p !== mine || events === undefined) continue;
        heard.push(...events);
        b.ctx.currentTime += 0.02;
        b.held.audio.consume(cueEventsFor(events, side, false));
      }
    }
    expect(mine.session.stats.rollbacks, 'the run had rollbacks').toBeGreaterThan(0);
    expect(mine.session.simTick).toBeGreaterThan(100);
    expect(heard.filter((e) => e.kind === SimEventKind.roundStarted || e.kind === SimEventKind.fight)).toHaveLength(2);
    // The fake guest hero is low, so the guest's run has heartbeats on top.
    if (side === 0) expect(b.played()).toBe(2);
  });
});
