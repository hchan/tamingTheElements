import { describe, expect, it, vi } from 'vitest';
import type { RenderView, SimWorld } from '@core/index';

const bars: { team: number }[] = [];
const agents: { clock?: () => number }[] = [];
const benchTeams: number[] = [];

vi.mock('../hud/action-bar-view', () => ({
  ActionBarView: class {
    constructor(_s: unknown, _v: unknown, _e: unknown, public readonly team: number) { bars.push({ team }); }
  },
}));
vi.mock('../input/keyboard-agent', () => ({
  KeyboardAgent: class {
    constructor(o: { clock?: () => number }) { agents.push(o); }
    attach(): () => void { return () => undefined; }
    currentBindings(): object { return {}; }
  },
}));
vi.mock('../a11y/pause-dialog', () => ({ createPauseDialog: () => ({ destroy: () => undefined }) }));
vi.mock('../a11y/announcer', () => ({
  MATCH_START: 'start',
  createLiveRegion: () => ({ speak: () => undefined, destroy: () => undefined }),
  Announcer: class { say(): void { /* none */ } },
}));
vi.mock('../platform/input/bindings', () => ({ getBindings: () => ({}) }));
vi.mock('../hud/action-bar', () => ({ labelsFromBindings: () => ({}), shortLabels: () => ({}) }));
vi.mock('../hud/bar-groups', () => ({ groupSlots: undefined, wantsGroupedBar: () => false }));
vi.mock('../hud/screen-box', () => ({ screenBox: () => ({}) }));
vi.mock('../input/gamepad', () => ({ firstPad: () => null, nthPad: () => null }));
vi.mock('../platform/test-hook', () => ({ counted: (w: unknown) => w }));
vi.mock('@core/index', () => ({ benchRows: (_w: unknown, team: number) => { benchTeams.push(team); return []; } }));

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
