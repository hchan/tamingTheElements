import { describe, expect, it, vi } from 'vitest';
import { Cmd } from '@core/index';
import { PartFaults } from './arena-faults';
import { stepOnline, type OnlineStepDeps } from './arena-online-step';

vi.mock('@core/index', async (orig) => ({
  ...(await orig<typeof import('@core/index')>()),
  collectCommands: (_w: unknown, agents: readonly ({ observe: () => unknown } | undefined)[]) => agents.map((a) => a?.observe() ?? 'noop'),
}));

const world = {} as never;
/** A command no other path sends. */
const CMD = 0x2a as never;

function make(over: { side?: 0 | 1; update?: unknown; skip?: boolean; pacing?: boolean; playOnce?: unknown; launch?: unknown } = {}) {
  const observe = vi.fn(() => CMD);
  const update = vi.fn(() => over.update ?? { stepped: true, status: 'ok', events: [1, 2] });
  const shouldSkip = vi.fn(() => over.skip ?? false);
  const pause = vi.fn();
  const deps = {
    world,
    session: { side: over.side ?? 0, update, frameAdvantage: () => 3 },
    agent: { observe },
    pacer: { shouldSkip },
    pacing: over.pacing ?? false,
    playOnce: over.playOnce,
    launch: over.launch,
    pause,
  } as unknown as OnlineStepDeps;
  return { deps, observe, update, shouldSkip, pause };
}

describe('stepOnline', () => {
  it('steps and returns the session events', () => {
    const m = make();
    expect(stepOnline(m.deps)).toEqual({ events: [1, 2], stepped: true });
    expect(m.update).toHaveBeenCalledWith(CMD);
  });

  it('reads only our own side: side 1 still sends the agent command', () => {
    const m = make({ side: 1 });
    stepOnline(m.deps);
    expect(m.observe).toHaveBeenCalledTimes(1);
    expect(m.update).toHaveBeenCalledWith(CMD);
  });

  it('skips the update when pacing says so', () => {
    const m = make({ pacing: true, skip: true });
    expect(stepOnline(m.deps)).toEqual({ events: undefined, stepped: undefined });
    expect(m.update).not.toHaveBeenCalled();
  });

  it('ignores the pacer when pacing is off', () => {
    const m = make({ pacing: false, skip: true });
    expect(stepOnline(m.deps).stepped).toBe(true);
    expect(m.shouldSkip).not.toHaveBeenCalled();
  });

  it('filters events through playOnce and reports status', () => {
    const onStatus = vi.fn();
    const m = make({ playOnce: { fresh: () => ['f'] }, launch: { net: { onStatus } } });
    expect(stepOnline(m.deps).events).toEqual(['f']);
    expect(onStatus).toHaveBeenCalledWith('ok', m.deps.session);
  });

  it('a stall does not step and does not pause', () => {
    const m = make({ update: { stepped: false, status: 'stalled', events: [] } });
    expect(stepOnline(m.deps)).toEqual({ events: undefined, stepped: false });
    expect(m.pause).not.toHaveBeenCalled();
  });

  it.each(['desync', 'forfeit'])('%s pauses with ended', (status) => {
    const m = make({ update: { stepped: false, status, events: [] } });
    expect(stepOnline(m.deps)).toEqual({ events: undefined, stepped: false });
    expect(m.pause).toHaveBeenCalledWith('ended');
  });

  it('an unstepped ended update falls through to the end check with empty events', () => {
    const m = make({ update: { stepped: false, status: 'ended', events: [] } });
    expect(stepOnline(m.deps)).toEqual({ events: [], stepped: false });
  });

  it('degenerate: no agent sends the no-op command', () => {
    const m = make();
    const d = { ...m.deps, agent: undefined } as OnlineStepDeps;
    stepOnline(d);
    expect(m.update).toHaveBeenCalledTimes(1);
    expect(m.update).not.toHaveBeenCalledWith(CMD);
  });
});

describe('stepOnline: an early Tag press', () => {
  /** The guest (side 1) holds Tag at tick 100; only side 1's bench cooldown runs, until `ready`. */
  function press(ready: number) {
    const say = vi.fn();
    const view = { actionBar: (team: number) => ({ tick: 100, swaps: [{}], swapReadyTick: team === 1 ? ready : 0 }) };
    const m = make({ side: 1 });
    const session = { side: 1, update: m.update, frameAdvantage: () => 0, inputDelay: 10 };
    const deps = { ...m.deps, session, view, announcer: { say }, agent: { observe: () => Cmd.swap1 } } as unknown as OnlineStepDeps;
    stepOnline(deps);
    return say;
  }

  it('tells the local side when it can tag, counting from when the delayed command lands', () => {
    expect(press(305)).toHaveBeenCalledWith(expect.objectContaining({ key: 'tagNotReady', text: 'Tag ready in 4 seconds.' }));
  });

  it('says nothing when the cooldown ends before the command lands', () => {
    expect(press(110)).not.toHaveBeenCalled();
  });

  it.each(['ok', 'ended'])('a correction on an update that steps nothing still reaches the effects (%s)', (status) => {
    const fresh = vi.fn(() => ['late']);
    const m = make({ update: { stepped: false, status, events: ['late'], retracted: ['old'] }, playOnce: { fresh } });
    expect(stepOnline(m.deps)).toEqual({ events: ['late'], stepped: false });
    expect(fresh).toHaveBeenCalledWith(['late'], ['old']);
  });

  it('a withdrawal with no new event still reaches playOnce', () => {
    const fresh = vi.fn(() => []);
    const m = make({ update: { stepped: false, status: 'stalled', events: [], retracted: ['old'] }, playOnce: { fresh } });
    expect(stepOnline(m.deps)).toEqual({ events: undefined, stepped: false });
    expect(fresh).toHaveBeenCalledWith([], ['old']);
  });
});

describe('stepOnline: a broken connection line', () => {
  const broken = (status: string): OnlineStepDeps => {
    const launch = { net: { onStatus: () => { throw new Error('line broke'); } } };
    return { ...make({ update: { stepped: true, status, events: [1] }, launch }).deps, faults: new PartFaults() };
  };

  it.each(['running', 'waiting', 'remote-paused'])('does not stop this side of the match (%s)', (status) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const deps = broken(status);
    expect(stepOnline(deps)).toEqual({ events: [1], stepped: true });
    expect(stepOnline(deps)).toEqual({ events: [1], stepped: true });
    expect(log).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });

  it.each(['ended', 'desync', 'forfeit'])('is not swallowed when the link is over (%s)', (status) => {
    expect(() => stepOnline(broken(status))).toThrow('line broke');
  });
});
