import {
  ARCADE_TEAM_BASE, ARCADE_T, ArcadeT, Cmd, METER_MAX, SimEventKind, World, characterId, collectCommands, createMatch, step,
  type RenderView, type SimEvent, type SimWorld,
} from '@core/index';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Every move of a local two-player fight, pressed on the real input path: the two agents mountArenaInput builds, listening on
// one window and reading two pads, driving one real match (player-two-has-every-move-1227).

vi.mock('../hud/action-bar-view', () => ({ ActionBarView: class { readonly shown = true; } }));
vi.mock('../hud/action-bar', () => ({ labelsFromBindings: () => ({}), shortLabels: () => ({}) }));
vi.mock('../hud/screen-box', () => ({ screenBox: () => ({}) }));
vi.mock('../a11y/pause-dialog', () => ({ createPauseDialog: () => ({ isOpen: false, destroy: () => undefined }) }));
vi.mock('../a11y/announcer', () => ({
  MATCH_START: 'start',
  MATCH_START_ONLINE: 'start-online',
  withHistory: <T>(fn: T): T => fn,
  createLiveRegion: () => ({ speak: () => undefined, destroy: () => undefined }),
  Announcer: class { say(): void { /* none */ } },
  announcerOptionsFor: () => ({}),
}));
vi.mock('../platform/test-hook', () => ({ counted: (w: unknown) => w }));

const win = Object.assign(new EventTarget(), { location: { search: '' } });
vi.stubGlobal('window', win);

interface Pad { readonly down: Set<number>; readonly axes: number[] }
const pads: [Pad, Pad] = [{ down: new Set(), axes: [0, 0, 0, 0] }, { down: new Set(), axes: [0, 0, 0, 0] }];
vi.stubGlobal('navigator', {
  getGamepads: () => pads.map((p, index) => ({
    index, connected: true, axes: p.axes, buttons: Array.from({ length: 18 }, (_, i) => ({ pressed: p.down.has(i), value: 0 })),
  })),
});

const { mountArenaInput } = await import('../scenes/arena-input');
const { arcadeSetup } = await import('../app/arcade-setup');
const { DEFAULT_BINDINGS, rebind, setBindings } = await import('../platform/input/bindings');

type Team = 0 | 1;
type Hero = 'sindarosa' | 'treenoc';

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const off of cleanups.splice(0)) off();
  setBindings(DEFAULT_BINDINGS);
  for (const p of pads) { p.down.clear(); p.axes.fill(0); }
});

const key = (type: 'keydown' | 'keyup', code: string): Event => {
  const e = Object.assign(new Event(type, { cancelable: true }), { code, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, repeat: false });
  win.dispatchEvent(e);
  return e;
};

interface Fight {
  readonly w: SimWorld;
  readonly events: SimEvent[];
  readonly togglePause: ReturnType<typeof vi.fn>;
  /** `n` frames as Arena runs them: the pads are polled, then both agents are observed and the sim steps. */
  readonly go: (n: number) => void;
  /** One frame with no sim tick (a pad tap shorter than a tick). */
  readonly poll: () => void;
  readonly commands: () => readonly [number, number];
  /** The living fighter of a team. */
  readonly id: (team: Team) => number;
}

/** A local two-player match past its intro, the two fighters facing each other. */
function fight(hero: Hero = 'sindarosa', size: 1 | 3 = 1, gap = 200): Fight {
  const solo = { player: characterId(hero), enemy: characterId(hero), level: 'normal', local: true } as const;
  const bench = [characterId('pax'), characterId('curomo')] as const;
  const pick = size === 1 ? solo : { ...solo, partner: bench[0], partner2: bench[1], enemyBench: [...bench] };
  const w = createMatch(arcadeSetup(pick, 3));
  for (let i = 0; i < 91; i++) step(w, [0, 0]);
  const id = (team: Team): number => team * size;
  for (const [team, x, dir] of [[0, 500, 0], [1, 500 + gap, 4]] as const) {
    const s = w.state;
    [s.x[id(team)], s.px[id(team)], s.y[id(team)], s.py[id(team)], s.dir[id(team)]] = [x, x, 360, 360, dir];
  }
  const togglePause = vi.fn();
  const input = mountArenaInput({
    scene: {} as never,
    launch: { local2: true } as never,
    world: w,
    view: { actionBar: () => ({ tick: w.state.world[World.tick] ?? 0 }) } as unknown as RenderView,
    arcade: true, online: false,
    swapNotice: () => undefined, audio: () => undefined, togglePause, cheat: () => undefined,
    clicks: [], cleanups,
  });
  const events: SimEvent[] = [];
  const poll = (): void => { input.keyboard.pollPad(); input.second?.pollPad(); };
  poll();
  const go = (n: number): void => {
    for (let i = 0; i < n; i++) {
      poll();
      events.push(...step(w, collectCommands(w, [input.keyboard, input.second])));
    }
  };
  const commands = (): [number, number] => collectCommands(w, [input.keyboard, input.second]);
  return { w, events, togglePause, go, poll, commands, id };
}

/** How one player presses a move: held keys, or their pad. */
interface Press { readonly keys?: readonly string[]; readonly buttons?: readonly number[]; readonly axes?: readonly number[] }
const press = (team: Team, p: Press): void => {
  for (const c of p.keys ?? []) key('keydown', c);
  for (const b of p.buttons ?? []) pads[team].down.add(b);
  p.axes?.forEach((a, i) => { pads[team].axes[i] = a; });
};
const release = (team: Team, p: Press): void => {
  for (const c of p.keys ?? []) key('keyup', c);
  for (const b of p.buttons ?? []) pads[team].down.delete(b);
  p.axes?.forEach((_, i) => { pads[team].axes[i] = 0; });
};

/** Who presses: Player 1's keys, Player 2's keys, Player 2's pad. */
const PLAYERS = ['P1 keys', 'P2 keys', 'P2 pad'] as const;
type Presses = readonly [Press, Press, Press];
const of = (p1: string, p2: string, pad: number): Presses => [{ keys: [p1] }, { keys: [p2] }, { buttons: [pad] }];
const each = (p: Presses): [string, Team, Press][] => PLAYERS.map((who, i) => [who, i === 0 ? 0 : 1, p[i] as Press]);
const other = (t: Team): Team => (t === 0 ? 1 : 0);

const arcadeSlot = (team: Team, field: number): number => ARCADE_TEAM_BASE + team * ARCADE_T + field;
/** The events of one kind that a team caused. */
const caused = (f: Fight, kind: number, team: Team): SimEvent[] =>
  f.events.filter((e) => e.kind === kind && (e['team'] ?? (e.sourceId >= f.id(1) ? 1 : 0)) === team);

/** Held for half a second, then what it did is checked. */
function hold(f: Fight, team: Team, p: Press, ticks = 25): void {
  press(team, p);
  f.go(ticks);
  release(team, p);
}

describe('local two-player: each move from Player 1 keys, Player 2 keys and Player 2 pad', () => {
  it.each([
    ['up', of('KeyW', 'KeyI', 12), 0, -1],
    ['down', of('KeyS', 'KeyK', 13), 0, 1],
    ['left', of('KeyA', 'KeyJ', 14), -1, 0],
    ['right', of('KeyD', 'KeyL', 15), 1, 0],
  ] as const)('move %s', (_name, p, dx, dy) => {
    for (const [who, team, how] of each(p)) {
      const f = fight();
      const at = (t: Team): [number, number] => [f.w.state.x[f.id(t)] ?? 0, f.w.state.y[f.id(t)] ?? 0];
      const [mine, theirs] = [at(team), at(other(team))];
      hold(f, team, how, 10);
      expect([Math.sign(at(team)[0] - mine[0]), Math.sign(at(team)[1] - mine[1])], who).toEqual([dx, dy]);
      expect(at(other(team)), who).toEqual(theirs);
    }
  });

  it('the left stick of Player 2\'s pad moves only Player 2', () => {
    const f = fight();
    const [x0, x1] = [f.w.state.x[0] ?? 0, f.w.state.x[1] ?? 0];
    hold(f, 1, { axes: [1, 0] }, 10);
    expect(f.w.state.x[0]).toBe(x0);
    expect(f.w.state.x[1] ?? 0).toBeGreaterThan(x1);
  });

  it.each([
    ['attack', of('Space', 'KeyU', 0)],
    ['second attack', of('Enter', 'KeyO', 1)],
  ])('%s hurts the foe', (_name, p) => {
    for (const [who, team, how] of each(p)) {
      const f = fight('treenoc', 1, 100);
      const hp = (t: Team): number => f.w.state.hp[f.id(t)] ?? 0;
      const before = [hp(0), hp(1)] as const;
      hold(f, team, how);
      f.go(75);
      expect(hp(other(team)), who).toBeLessThan(before[other(team)]);
      expect(hp(team), who).toBe(before[team]);
    }
  });

  it.each([
    ['dash', of('KeyE', 'KeyY', 5), SimEventKind.dashed],
    ['trap', of('KeyZ', 'KeyM', 3), SimEventKind.trapPlaced],
    ['run', of('Backquote', 'Slash', 16), SimEventKind.runStarted],
    ['element', of('KeyV', 'Semicolon', 10), SimEventKind.elementalCast],
  ])('%s', (_name, p, kind) => {
    for (const [who, team, how] of each(p)) {
      const f = fight();
      hold(f, team, how);
      expect(caused(f, kind, team).length, who).toBeGreaterThan(0);
      expect(caused(f, kind, other(team)), who).toEqual([]);
    }
  });

  it('charge (a melee hero)', () => {
    for (const [who, team, how] of each(of('KeyH', 'KeyG', 11))) {
      const f = fight('treenoc');
      hold(f, team, how);
      expect(f.events.filter((e) => e.kind === SimEventKind.chargeStarted).map((e) => e.sourceId), who).toEqual([f.id(team)]);
    }
  });

  it.each([
    ['super', of('KeyX', 'KeyB', 7), SimEventKind.superStarted, ArcadeT.meter, METER_MAX],
    ['weather', of('KeyR', 'KeyT', 2), SimEventKind.weatherChanged, ArcadeT.weatherCharge, 1_000_000],
  ])('%s, with the team\'s bar full', (_name, p, kind, field, amount) => {
    for (const [who, team, how] of each(p)) {
      const f = fight();
      f.w.state.arcade[arcadeSlot(team, field)] = amount;
      hold(f, team, how);
      expect(caused(f, kind, team).length, who).toBeGreaterThan(0);
    }
  });

  it('guard blocks the foe\'s hit', () => {
    const guards = of('KeyQ', 'KeyN', 6);
    const attacks = [{ keys: ['KeyU'] }, { keys: ['Space'] }, { keys: ['Space'] }];
    for (const [i, [who, team, how]] of each(guards).entries()) {
      const f = fight('sindarosa', 1, 100);
      press(team, how);
      hold(f, other(team), attacks[i] as Press);
      f.go(50);
      release(team, how);
      expect(f.events.some((e) => e.kind === SimEventKind.parried || e.kind === SimEventKind.guarded), who).toBe(true);
    }
  });

  it('Snag (Player 1 has a key for it, Player 2 throws it with the Snag attack) and Cleanse gets out of it', () => {
    const snags: Presses = of('KeyC', 'KeyU', 0);
    const cleanses = of('Equal', 'Quote', 8);
    for (const [i, [who, team, how]] of each(snags).entries()) {
      const f = fight('treenoc', 1, 150);
      hold(f, team, how, 5);
      f.go(30);
      expect(f.events.some((e) => e.kind === SimEventKind.snag), who).toBe(true);
      const victim = other(team);
      // The victim of the snag answers with their own Cleanse: the player in the same column for the other side.
      const answer = i === 0 ? (cleanses[1]) : cleanses[0];
      hold(f, victim, answer, 5);
      expect(caused(f, SimEventKind.cleanse, victim).length, `${who}, then Cleanse`).toBeGreaterThan(0);
    }
  });

  it('Cleanse from Player 2\'s pad gets out of Player 1\'s Snag', () => {
    const f = fight('treenoc', 1, 150);
    hold(f, 0, { keys: ['KeyC'] }, 5);
    f.go(30);
    hold(f, 1, { buttons: [8] }, 5);
    expect(caused(f, SimEventKind.cleanse, 1).length).toBeGreaterThan(0);
  });

  it.each([
    ['Tag', [{ keys: ['Digit9'] }, { keys: ['Period'] }, { buttons: [4] }], 1],
    ['Tag 2', [{ keys: ['Digit0'] }, { keys: ['Comma'] }, { buttons: [4], axes: [0, 0, 1, 0] }], 2],
  ] as const)('%s brings in that bench hero', (_name, p, offset) => {
    for (const [who, team, how] of each(p)) {
      const f = fight('sindarosa', 3);
      hold(f, team, how, 5);
      expect(f.events.filter((e) => e.kind === SimEventKind.tagIn).map((e) => [e['team'], e['to']]), who).toEqual([[team, f.id(team) + offset]]);
    }
  });

  it.each([
    ['bench heal key', of('BracketLeft', 'BracketRight', 17)],
    ['Down + Element', [{ keys: ['KeyS', 'KeyV'] }, { keys: ['KeyK', 'Semicolon'] }, { buttons: [13, 10] }] as Presses],
  ])('%s heals the hurt bench', (_name, p) => {
    for (const [who, team, how] of each(p)) {
      const f = fight('sindarosa', 3);
      const bench = f.id(team) + 1;
      f.w.state.hp[bench] = 10;
      hold(f, team, how, 5);
      expect(f.w.state.hp[bench] ?? 0, who).toBeGreaterThan(10);
    }
  });

  it('a Tag tapped on Player 2\'s pad between two ticks is still sent, as on Player 1\'s', () => {
    for (const team of [0, 1] as const) {
      const f = fight('sindarosa', 3);
      pads[team].down.add(4);
      f.poll();
      pads[team].down.clear();
      f.go(5);
      expect(caused(f, SimEventKind.tagIn, team).length, `P${String(team + 1)}`).toBe(1);
    }
  });
});

describe('local two-player: both at once', () => {
  it('each command carries only its own player\'s keys, and one player letting go leaves the other\'s held', () => {
    const f = fight();
    for (const c of ['KeyW', 'Space', 'KeyK', 'KeyO']) key('keydown', c);
    expect(f.commands()).toEqual([Cmd.up | Cmd.primary, Cmd.down | Cmd.secondary]);
    for (const c of ['KeyW', 'Space']) key('keyup', c);
    expect(f.commands()).toEqual([0, Cmd.down | Cmd.secondary]);
  });

  it('Player 1\'s Super rebound onto Player 2\'s Super key never fires both, and Player 1 keeps a key for it', () => {
    setBindings(rebind(DEFAULT_BINDINGS, 'super', ['KeyB']));
    const full = (f: Fight): void => { for (const t of [0, 1] as const) f.w.state.arcade[arcadeSlot(t, ArcadeT.meter)] = METER_MAX; };
    const f = fight();
    full(f);
    hold(f, 1, { keys: ['KeyB'] });
    expect([caused(f, SimEventKind.superStarted, 0).length, caused(f, SimEventKind.superStarted, 1).length]).toEqual([0, 1]);
    const g = fight();
    full(g);
    hold(g, 0, { keys: ['KeyX'] });
    expect([caused(g, SimEventKind.superStarted, 0).length, caused(g, SimEventKind.superStarted, 1).length]).toEqual([1, 0]);
  });
});

describe('local two-player: pause and browser keys', () => {
  it.each([0, 1] as const)('Start on pad %i pauses, once per press', (n) => {
    const f = fight();
    pads[n].down.add(9);
    f.go(3);
    expect(f.togglePause).toHaveBeenCalledTimes(1);
    pads[n].down.clear();
    f.poll();
    pads[n].down.add(9);
    f.poll();
    expect(f.togglePause).toHaveBeenCalledTimes(2);
  });

  it('Shift-P pauses once, not once per player', () => {
    const f = fight();
    win.dispatchEvent(Object.assign(new Event('keydown'), { code: 'KeyP', shiftKey: true, ctrlKey: false, altKey: false, metaKey: false, repeat: false }));
    expect(f.togglePause).toHaveBeenCalledTimes(1);
  });

  it('Player 2\'s Run (/) and Cleanse (\') keys do not reach the browser\'s own shortcuts', () => {
    fight();
    for (const code of ['Slash', 'Quote']) {
      expect(key('keydown', code).defaultPrevented, code).toBe(true);
      key('keyup', code);
    }
  });
});
