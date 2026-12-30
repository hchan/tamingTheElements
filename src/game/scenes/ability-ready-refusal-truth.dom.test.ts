// @vitest-environment happy-dom
import {
  ARCADE_E, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, CHARACTERS, Cmd, createMatch, createRenderView,
  DEFAULT_SIM_FLAGS, EntityFlag, RoundPhase, ROUND_TIMER_TICKS, SimEventKind, step, TeamField, type CharacterId,
  type MatchSetup,
} from '@core/index';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const show = vi.fn<(line: string) => void>();
vi.mock('phaser', () => ({ default: {} }));
vi.mock('../hud/screen-box', () => ({ screenBox: () => ({}) }));
vi.mock('../platform/a11y/prefs', () => ({ getPrefs: () => ({ reduceMotion: false }) }));
vi.mock('../hud/swap-notice', async (orig) => ({
  ...(await orig<typeof import('../hud/swap-notice')>()),
  SwapNotice: class {
    current = '';
    show = show;
    clear(): void { /* none */ }
    update(): void { /* none */ }
    destroy(): void { /* none */ }
  },
}));

import { SwapFeedback } from './swap-feedback';

beforeEach(() => { show.mockClear(); });

/** A real fight; `delay`: ticks a command takes to reach the sim (online); `lead`: team 0's hero in control. */
function fight(delay = 0, withMagic = false, lead = 'curomo') {
  const setup: MatchSetup = {
    simVersion: 0, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic }, chapter: 1, difficulty: 1,
    p1: [{ character: lead as CharacterId, xp: 1 }, { character: (lead === 'curomo' ? 'fiara' : 'curomo') as CharacterId, xp: 1 }],
    p2: [{ character: CHARACTERS[0]?.id as CharacterId, xp: 1 }],
  };
  const w = createMatch(setup);
  const a = w.state.arcade;
  const at = (f: number): number => ARCADE_WORLD_BASE + f;
  a[at(ArcadeW.round)] = 1;
  a[at(ArcadeW.phase)] = RoundPhase.fight;
  a[at(ArcadeW.phaseUntil)] = 0;
  a[at(ArcadeW.roundTimer)] = ROUND_TIMER_TICKS;
  a[at(ArcadeW.stage)] = 0;
  a[at(ArcadeW.patchCount)] = 0;
  if (withMagic) a[ARCADE_TEAM_BASE + ArcadeT.magic] = 1000; // one orb, as a round starts with
  const view = createRenderView(w);
  const fb = new SwapFeedback({ scene: { time: { now: 0 } } as never, view: () => view, audio: () => undefined, announcer: () => undefined, inputDelay: () => delay });
  const me = view.arcade()?.active(0) ?? 0;
  const s = w.state;
  s.x[me] = 150; s.y[me] = 300;
  const sent: number[] = [];
  const kinds: number[] = [];
  const tick = (cmd = 0): void => {
    sent.push(cmd);
    const r = step(w, [sent.length > delay ? (sent[sent.length - 1 - delay] ?? 0) : 0, 0]);
    for (const e of r) kinds.push(e.kind);
    if (r.some((e) => e.kind === SimEventKind.tagIn)) fb.clearOnTagIn(); // as the arena's feeds do
    fb.checkSuperHold();
    fb.checkBusySwap(view.arcade()?.gameTick);
  };
  tick(); tick();
  const now = (): number => view.arcade()?.gameTick ?? 0;
  const hold = (field: number, ticks: number): void => { a[me * ARCADE_E + field] = now() + ticks; };
  const holdSupport = (ticks: number): void => { a[ARCADE_TEAM_BASE + ArcadeT.supportReadyAt] = now() + ticks; };
  const holdSwap = (ticks: number): void => { s.teams[TeamField.swapCooldownUntil] = now() + ticks; };
  const hurtPartner = (): void => {
    for (let id = 0; id < s.hp.length; id++) if (id !== me && s.team[id] === 0 && (s.maxHp[id] ?? 0) > 0) s.hp[id] = 1;
  };
  const lines = (): string[] => show.mock.calls.map((c) => c[0]);
  const attacking = (): boolean => ((s.flags[me] ?? 0) & EntityFlag.frozen) !== 0;
  return { fb, tick, hold, holdSupport, holdSwap, hurtPartner, lines, kinds, attacking };
}

type Fight = ReturnType<typeof fight>;
interface Action { name: string; magic?: boolean; lead?: string; cmd: number; cast: number; cool: (g: Fight, left: number) => void }

const ACTIONS: Action[] = [
  { name: 'Element', cmd: Cmd.elemental, cast: SimEventKind.elementalCast, cool: (g, n) => { g.hold(ArcadeE.elemReadyAt, n); } },
  { name: 'Ember with magic', magic: true, lead: 'fiara', cmd: Cmd.elemental, cast: SimEventKind.elementalCast, cool: (g, n) => { g.hold(ArcadeE.elemReadyAt, n); } },
  { name: 'Cleanse', magic: true, cmd: Cmd.cleanse, cast: SimEventKind.cleanse, cool: (g, n) => { g.hold(ArcadeE.cleanseReadyAt, n); } },
  { name: 'Partner Cleanse', magic: true, cmd: Cmd.cleanse | Cmd.down, cast: SimEventKind.cleanse, cool: (g, n) => { g.holdSupport(n); } },
  { name: 'Bench Heal', magic: true, cmd: Cmd.elemental | Cmd.down, cast: SimEventKind.otPulse, cool: (g, n) => { g.hurtPartner(); g.holdSupport(n); } },
];

/** A partner chord holds Down before the button, long enough to reach the sim. */
function holdDirection(g: Fight, action: Action, delay: number): void {
  if ((action.cmd & Cmd.down) === 0) return;
  for (let i = 0; i <= delay; i++) g.tick(Cmd.down);
}

/** One press `left` ticks before ready: a line must show exactly when the sim then drops it. */
function sweep(action: Action, delay: number, setUp: (g: Fight, left: number) => void): void {
  let told = 0;
  for (let left = 1; left <= 24; left++) {
    show.mockClear();
    const g = fight(delay, action.magic, action.lead);
    setUp(g, left);
    holdDirection(g, action, delay);
    g.fb.noteAction(action.cmd);
    g.tick(action.cmd);
    for (let i = 0; i < 40; i++) g.tick(action.cmd & Cmd.down); // a chord's Down stays held
    const cast = g.kinds.includes(action.cast);
    expect({ left, lines: g.lines().length }).toEqual({ left, lines: cast ? 0 : 1 });
    told += g.lines().length;
  }
  expect(told).toBeGreaterThan(0);
  expect(told).toBeLessThan(24);
}

describe.each(ACTIONS)('$name pressed just before it is ready', (action) => {
  it.each([0, 6])('gets a line only when nothing is cast (input delay %i)', (delay) => {
    sweep(action, delay, action.cool);
  });
});

describe.each(ACTIONS.filter((a) => a.name === 'Element' || a.name === 'Cleanse'))('$name with a stun running out', (action) => {
  it.each([0, 6])('a press the stun outlasts is still answered with its cooldown (input delay %i)', (delay) => {
    const g = fight(delay, action.magic, action.lead);
    action.cool(g, 2);
    g.hold(ArcadeE.stunUntil, 30);
    g.fb.noteAction(action.cmd);
    expect(g.lines()).toHaveLength(1);
  });
});

describe('Tag pressed on the last cooldown ticks', () => {
  it.each([0, 6])('gets a line only when no tag-in follows (input delay %i)', (delay) => {
    for (let left = 1; left <= 24; left++) {
      show.mockClear();
      const g = fight(delay);
      g.holdSwap(left);
      g.fb.noteSwap(Cmd.swap1);
      g.tick(Cmd.swap1);
      for (let i = 0; i < 40; i++) g.tick();
      expect({ left, lines: g.lines().length }).toEqual({ left, lines: g.kinds.includes(SimEventKind.tagIn) ? 0 : 1 });
    }
  });
});

describe('a ready ability pressed during your own attack', () => {
  it.each(ACTIONS.filter((a) => a.lead === undefined))('$name casts with no line', (action) => {
    const g = fight(0, action.magic, action.lead);
    if (action.name === 'Bench Heal') g.hurtPartner();
    for (let i = 0; i < 60 && !g.attacking(); i++) g.tick(i % 2 === 0 ? Cmd.primary : 0);
    expect(g.attacking()).toBe(true);
    holdDirection(g, action, 0);
    show.mockClear();
    g.fb.noteAction(action.cmd);
    g.tick(action.cmd);
    for (let i = 0; i < 10; i++) g.tick();
    expect(g.kinds).toContain(action.cast);
    expect(g.lines()).toEqual([]);
  });
});
