import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RenderView, SimWorld } from '@core/index';
import { ASSIST_OWNER_KEY, type AssistOwner } from '../hud/assist-owner';

interface AgentOpts {
  cheatsEnabled?: boolean;
  assist?: boolean;
  arcade?: boolean;
  bindings?: unknown;
  keyEffects?: boolean;
  onEffect?: (e: 'pause' | 'mute' | 'cheatQ' | 'cheatX' | 'cheatC') => void;
}
interface PauseOpts {
  onResume: () => void;
  onPause?: () => void;
  onRestart?: () => void;
  onConcede?: () => void;
  onTester?: () => void;
}
const agents: { opts: AgentOpts; pressed: number[] }[] = [];
const pauses: PauseOpts[] = [];
const barPress: ((cmd: number) => void)[] = [];
const barCount: { n: number } = { n: 0 };
const said: string[] = [];
/** The fake game registry and teardown list of the last mount. */
const registry = new Map<string, unknown>();
let cleanups: (() => void)[] = [];

vi.mock('../hud/action-bar-view', () => ({
  ActionBarView: class {
    constructor(_s: unknown, _v: unknown, onPress: (cmd: number) => void) { barCount.n++; barPress.push(onPress); }
    update(): void { /* none */ }
  },
}));
vi.mock('../input/keyboard-agent', () => ({
  KeyboardAgent: class {
    readonly pressed: number[] = [];
    constructor(public readonly opts: AgentOpts) { agents.push({ opts, pressed: this.pressed }); }
    attach(): () => void { return () => undefined; }
    currentBindings(): object { return {}; }
    press(c: number): void { this.pressed.push(c); }
  },
}));
vi.mock('../a11y/pause-dialog', () => ({ createPauseDialog: (o: PauseOpts) => { pauses.push(o); return { destroy: () => undefined }; } }));
vi.mock('../a11y/announcer', () => ({
  MATCH_START: 'start',
  MATCH_START_ONLINE: 'start-online',
  withHistory: <T>(fn: T): T => fn,
  createLiveRegion: () => ({ speak: () => undefined, destroy: () => undefined }),
  Announcer: class { say(line: string): void { said.push(line); } },
  announcerOptionsFor: () => ({}),
}));
vi.mock('../platform/input/bindings', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../platform/input/bindings')>();
  return { ...actual, getBindings: () => actual.DEFAULT_BINDINGS };
});
vi.mock('../input/local-two', () => ({ P2_BINDINGS: { tag: 'p2' }, playerOneForLocalTwo: () => ({ tag: 'p1-local2' }) }));
vi.mock('../hud/action-bar', () => ({ labelsFromBindings: () => ({}), shortLabels: () => ({}) }));
vi.mock('../hud/action-bar-pad', () => ({ createSeatLabels: () => ({ usedPad: () => undefined, usedKey: () => undefined, labels: (keys: () => object) => keys() }) }));
vi.mock('../hud/screen-box', () => ({ screenBox: () => ({}) }));
vi.mock('../input/gamepad', () => ({ firstPad: () => null, nthPad: () => null }));
vi.mock('../platform/test-hook', () => ({ counted: (w: unknown) => w }));
vi.mock('@core/index', () => ({
  benchRows: () => [],
  World: { flags: 0 },
  flagsFromBits: (bits: number) => ({ yAssist: bits === 1 }),
}));
vi.stubGlobal('window', { location: { search: '' } });

const { mountArenaInput } = await import('./arena-input');

interface Calls { pause: number; mute: number; cheats: string[]; clicks: number[] }
const TESTER = { tester: { openPanel: () => undefined, session: { attachArena: () => () => undefined } } };

function mount(over: { launch?: object; online?: boolean; arcade?: boolean; flagBits?: number } = {}): Calls {
  const calls: Calls = { pause: 0, mute: 0, cheats: [], clicks: [] };
  registry.clear();
  cleanups = [];
  mountArenaInput({
    scene: { registry: { set: (k: string, v: unknown) => registry.set(k, v), remove: (k: string) => registry.delete(k) } } as never,
    launch: (over.launch ?? {}) as never,
    world: { state: { world: [over.flagBits ?? 0], arcade: new Int32Array(0) } } as unknown as SimWorld,
    view: { actionBar: () => ({ tick: 0 }) } as unknown as RenderView,
    arcade: over.arcade ?? false,
    online: over.online ?? false,
    swapNotice: () => undefined,
    audio: () => ({ audio: { handleInputEffect: () => { calls.mute++; } } }),
    togglePause: () => { calls.pause++; },
    cheat: (c) => { calls.cheats.push(c); },
    clicks: calls.clicks,
    cleanups,
  });
  return calls;
}

beforeEach(() => {
  agents.length = 0;
  pauses.length = 0;
  barPress.length = 0;
  barCount.n = 0;
  said.length = 0;
});

describe('mountArenaInput effects', () => {
  it('routes pause, mute and the three cheat keys to the right callbacks', () => {
    const calls = mount({ launch: TESTER });
    const onEffect = agents[0]?.opts.onEffect;
    onEffect?.('pause');
    onEffect?.('mute');
    onEffect?.('cheatQ');
    onEffect?.('cheatX');
    onEffect?.('cheatC');
    expect(calls.pause).toBe(1);
    expect(calls.mute).toBe(1);
    expect(calls.cheats).toEqual(['win', 'freezeEnemy', 'captureWin']);
  });

  it('enables the legacy cheat keys only when a tester session is launched', () => {
    mount();
    expect(agents[0]?.opts.cheatsEnabled).toBe(false);
    agents.length = 0;
    mount({ launch: TESTER });
    expect(agents[0]?.opts.cheatsEnabled).toBe(true);
  });

  it('turns assist on only for an arcade match built with the yAssist flag', () => {
    mount({ arcade: true, flagBits: 1 });
    expect(agents[0]?.opts.assist).toBe(true);
    agents.length = 0;
    mount({ arcade: true, flagBits: 0 });
    expect(agents[0]?.opts.assist).toBe(false);
    agents.length = 0;
    mount({ arcade: false, flagBits: 1 });
    expect(agents[0]?.opts.assist).toBe(false);
  });

  it('tells the HUD whose chip names the assist keys, only in a fight with assists, until teardown', () => {
    mount({ arcade: true, flagBits: 0 });
    expect(registry.size).toBe(0);
    mount({ arcade: true, flagBits: 1 });
    const owner = registry.get(ASSIST_OWNER_KEY) as AssistOwner;
    expect(owner.team).toBe(0);
    expect(owner.bindings()).toEqual({});
    for (const c of cleanups) c();
    expect(registry.size).toBe(0);
  });

  it('gives an online match no pause button, a local one does, and resume always works', () => {
    const online = mount({ online: true });
    expect(pauses[0]?.onPause).toBeUndefined();
    pauses[0]?.onResume();
    expect(online.pause).toBe(1);
    const local = mount({ online: false });
    pauses[1]?.onPause?.();
    expect(local.pause).toBe(1);
  });

  it('does not tell an online player to press a pause key: an online match cannot be paused', () => {
    mount({ online: true });
    mount({ online: false });
    expect(said).toEqual(['start-online', 'start']);
  });

  it('forwards restart, concede and tester panel only when the launch supplies them', () => {
    mount();
    expect(pauses[0]).not.toHaveProperty('onRestart');
    expect(pauses[0]).not.toHaveProperty('onConcede');
    expect(pauses[0]).not.toHaveProperty('onTester');
    const onRestart = vi.fn();
    const onConcede = vi.fn();
    const openPanel = vi.fn();
    mount({ launch: { onRestart, onConcede, tester: { openPanel, session: { attachArena: () => () => undefined } } } });
    pauses[1]?.onRestart?.();
    pauses[1]?.onConcede?.();
    pauses[1]?.onTester?.();
    expect([onRestart, onConcede, openPanel].map((f) => f.mock.calls.length)).toEqual([1, 1, 1]);
  });

  it('builds a second agent and a second bar only in local two-player, with its own bindings and only the pad pause', () => {
    mount();
    expect(agents).toHaveLength(1);
    expect(barCount.n).toBe(1);
    agents.length = 0;
    barCount.n = 0;
    const calls = mount({ launch: { local2: true } });
    expect(agents).toHaveLength(2);
    expect(barCount.n).toBe(2);
    expect(agents[0]?.opts.bindings).toEqual({ tag: 'p1-local2' });
    expect(agents[1]?.opts.bindings).toEqual({ tag: 'p2' });
    expect(agents[1]?.opts.keyEffects).toBe(false);
    expect(agents[1]?.opts.cheatsEnabled).toBe(false);
    for (const e of ['mute', 'cheatQ', 'pause'] as const) agents[1]?.opts.onEffect?.(e);
    expect([calls.pause, calls.mute, calls.cheats]).toEqual([1, 0, []]);
  });

  it('records an action bar click for the probe and presses it on player one', () => {
    const calls = mount();
    barPress[0]?.(7);
    barPress[0]?.(3);
    expect(calls.clicks).toEqual([7, 3]);
    expect(agents[0]?.pressed).toEqual([7, 3]);
  });
});
