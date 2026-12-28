import { describe, expect, it, vi } from 'vitest';
import type { RenderView, SimWorld } from '@core/index';

const bars: { team: number }[] = [];
interface AgentOpts { clock?: () => number; cheatsEnabled?: boolean; onSwap?: (s: number) => void; onAction?: (b: number) => void }
const agents: AgentOpts[] = [];
const benchTeams: number[] = [];
const order: string[] = [];

vi.mock('../hud/action-bar-view', () => ({
  ActionBarView: class {
    constructor(_s: unknown, _v: unknown, _e: unknown, public readonly team: number) { bars.push({ team }); }
  },
}));
vi.mock('../input/keyboard-agent', () => ({
  KeyboardAgent: class {
    readonly name: string;
    constructor(o: AgentOpts) { agents.push(o); this.name = o.cheatsEnabled ? 'p1' : 'p2'; }
    attach(): () => void { return () => { order.push(`keys-${this.name}`); }; }
    currentBindings(): object { return {}; }
  },
}));
vi.mock('../a11y/pause-dialog', () => ({ createPauseDialog: () => ({ destroy: () => { order.push('dialog'); } }) }));
vi.mock('../a11y/announcer', () => ({
  MATCH_START: 'start',
  MATCH_START_ONLINE: 'start-online',
  withHistory: <T>(fn: T): T => fn,
  createLiveRegion: () => ({ speak: () => undefined, destroy: () => { order.push('live'); } }),
  Announcer: class { say(): void { /* none */ } },
  announcerOptionsFor: () => ({}),
}));
vi.mock('../platform/input/bindings', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../platform/input/bindings')>();
  return { ...actual, getBindings: () => actual.DEFAULT_BINDINGS };
});
vi.mock('../hud/action-bar', () => ({ labelsFromBindings: () => ({}), shortLabels: () => ({}) }));
vi.mock('../hud/action-bar-pad', () => ({ createSeatLabels: () => ({ usedPad: () => undefined, usedKey: () => undefined, labels: (keys: () => object) => keys() }) }));
vi.mock('../hud/screen-box', () => ({ screenBox: () => ({}) }));
vi.mock('../input/gamepad', () => ({ firstPad: () => null, nthPad: () => null }));
vi.mock('../platform/test-hook', () => ({ counted: (w: unknown) => w }));
vi.mock('@core/index', () => ({
  benchRows: (_w: unknown, team: number) => { benchTeams.push(team); return []; },
  flagsFromBits: (bits: number) => ({ withMagic: bits === 1, yAssist: false }),
  World: { flags: 0 },
}));

vi.stubGlobal('window', { location: { search: '' } });

const { mountArenaInput } = await import('./arena-input');

function mount(side?: 0 | 1): { clock: number } {
  bars.length = 0;
  agents.length = 0;
  benchTeams.length = 0;
  const view = { actionBar: (t: number) => ({ tick: 100 + t }) } as unknown as RenderView;
  let bench: (() => unknown) | undefined;
  mountArenaInput({
    scene: {} as never,
    launch: { tester: { openPanel: () => undefined, session: { attachArena: (a: { bench: () => unknown }) => { bench = a.bench; return () => undefined; } } } } as never,
    world: { state: { arcade: new Int32Array(0) } } as unknown as SimWorld,
    view, arcade: false, online: true, ...(side === undefined ? {} : { side }),
    swapNotice: () => undefined, audio: () => undefined, togglePause: () => undefined, cheat: () => undefined,
    clicks: [], cleanups: [],
  });
  bench?.();
  return { clock: agents[0]?.clock?.() ?? -1 };
}

describe('mountArenaInput local side', () => {
  it('online as player 2 builds the action bar, clock and bench for team 1', () => {
    const { clock } = mount(1);
    expect(bars.map((b) => b.team)).toEqual([1]);
    expect(clock).toBe(101);
    expect(benchTeams).toEqual([1]);
  });
  it('defaults to team 0', () => {
    const { clock } = mount();
    expect(bars.map((b) => b.team)).toEqual([0]);
    expect(clock).toBe(100);
    expect(benchTeams).toEqual([0]);
  });
});

describe('mountArenaInput cleanups', () => {
  it('runs teardown in mount order: tester, dialog and live region, second player, player one', () => {
    order.length = 0;
    const cleanups: (() => void)[] = [];
    mountArenaInput({
      scene: {} as never,
      launch: { local2: true, tester: { openPanel: () => undefined, session: { attachArena: () => () => { order.push('tester'); } } } } as never,
      world: { state: { arcade: new Int32Array(0) } } as unknown as SimWorld,
      view: { actionBar: () => ({ tick: 0 }) } as unknown as RenderView,
      arcade: false, online: false,
      swapNotice: () => undefined, audio: () => undefined, togglePause: () => undefined, cheat: () => undefined,
      clicks: [], cleanups,
    });
    for (const off of cleanups) off();
    expect(order).toEqual(['tester', 'dialog', 'live', 'keys-p2', 'keys-p1']);
  });
});

describe('mountArenaInput local two-player refusal lines', () => {
  const noteSwap = vi.fn();
  const noteAction = vi.fn();
  function pressAsPlayerTwo(flags: number): void {
    agents.length = 0;
    noteSwap.mockClear();
    noteAction.mockClear();
    mountArenaInput({
      scene: {} as never,
      launch: { local2: true } as never,
      world: { state: { arcade: new Int32Array(1), world: [flags] } } as unknown as SimWorld,
      view: { actionBar: (t: number) => ({ tick: 100 + t }) } as unknown as RenderView,
      arcade: true, online: false,
      swapNotice: () => ({ noteSwap, noteAction }) as never, audio: () => undefined, togglePause: () => undefined, cheat: () => undefined,
      clicks: [], cleanups: [],
    });
    const p2 = agents[1]; // Player 1's agent is built first
    p2?.onSwap?.(4);
    p2?.onAction?.(8);
  }

  it.each([0, 1])('routes the presses of Player 2 as team 1, with its own clock (magic %i)', (flags) => {
    pressAsPlayerTwo(flags);
    expect(noteSwap).toHaveBeenCalledWith(4, 1);
    expect(noteAction).toHaveBeenCalledWith(8, false, 1);
    expect(agents[1]?.clock?.()).toBe(101);
  });
});
