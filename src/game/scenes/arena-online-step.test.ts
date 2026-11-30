import { describe, expect, it, vi } from 'vitest';
import { stepOnline, type OnlineStepDeps } from './arena-online-step';

vi.mock('@core/index', async (orig) => ({
  ...(await orig<typeof import('@core/index')>()),
  collectCommands: (_w: unknown, agents: readonly ({ observe: () => unknown } | undefined)[]) => agents.map((a) => a?.observe() ?? 'noop'),
}));

const world = {} as never;
const CMD = { tag: 'mine' } as never;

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
