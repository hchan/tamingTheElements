import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Page, TestInfo } from '@playwright/test';
import { attachFailureCapture, recordConsole, type ConsoleLog } from '../e2e/support/test';

type Handler = (arg: unknown) => void;

/** Fake Page: records listeners; `emit` fires them. No browser. */
function fakePage(opts: { closed?: boolean; evaluate?: () => Promise<string> } = {}) {
  const on = new Map<string, Handler[]>();
  const ctxOn = new Map<string, Handler[]>();
  const add = (m: Map<string, Handler[]>) => (ev: string, h: Handler) => void m.set(ev, [...(m.get(ev) ?? []), h]);
  const page = {
    on: add(on),
    context: () => ({ on: add(ctxOn) }),
    isClosed: () => opts.closed === true,
    evaluate: opts.evaluate ?? (() => Promise.resolve('{"scene":"arena"}')),
  };
  return {
    page: page as unknown as Page,
    emit: (ev: string, arg: unknown): void => {
      for (const h of on.get(ev) ?? []) h(arg);
    },
    ctxHandlers: ctxOn,
  };
}

function fakeInfo(fail = false) {
  const attached: { name: string; body: string }[] = [];
  const info = {
    attach: (name: string, o: { body: string }) => {
      if (fail) return Promise.reject(new Error('disk full'));
      attached.push({ name, body: o.body });
      return Promise.resolve();
    },
  };
  return { info: info as unknown as TestInfo, attached };
}

const msg = (type: string, text: string, url = '') => ({ type: () => type, text: () => text, location: () => ({ url, lineNumber: 7 }) });

afterEach(() => {
  vi.restoreAllMocks();
});

describe('recordConsole', () => {
  it('records console messages with their type and location', () => {
    const f = fakePage();
    const log: ConsoleLog = { name: 'console.txt', lines: [] };
    recordConsole(f.page, log);
    f.emit('console', msg('warning', 'hello'));
    f.emit('console', msg('error', 'boom', 'http://x/a.js'));
    expect(log.lines).toEqual(['[console.warning] hello', '[console.error] boom (http://x/a.js:7)']);
  });

  it('records pageerror with its stack, else its message', () => {
    const f = fakePage();
    const log: ConsoleLog = { name: 'console.txt', lines: [] };
    recordConsole(f.page, log);
    f.emit('pageerror', { stack: 'Error: a\n at b', message: 'a' });
    f.emit('pageerror', { message: 'only message' });
    expect(log.lines).toEqual(['[pageerror] Error: a\n at b', '[pageerror] only message']);
  });

  it('hooks pages opened later via the context', () => {
    const f = fakePage();
    recordConsole(f.page, { name: 'n', lines: [] });
    expect(f.ctxHandlers.get('page')).toHaveLength(1);
  });

  it('never throws when the page is broken', () => {
    const bad = { on: () => { throw new Error('closed'); } } as unknown as Page;
    expect(() => { recordConsole(bad, { name: 'n', lines: [] }); }).not.toThrow();
  });
});

describe('attachFailureCapture', () => {
  it('attaches each log, with a placeholder when empty, plus tte-state.json for an open page', async () => {
    const { info, attached } = fakeInfo();
    const f = fakePage();
    await attachFailureCapture(info, [{ name: 'a.txt', lines: ['x', 'y'] }, { name: 'b.txt', lines: [] }], f.page);
    expect(attached).toEqual([
      { name: 'a.txt', body: 'x\ny' },
      { name: 'b.txt', body: '(no console output recorded)' },
      { name: 'tte-state.json', body: '{"scene":"arena"}' },
    ]);
  });

  it('skips tte-state.json for a closed page', async () => {
    const { info, attached } = fakeInfo();
    await attachFailureCapture(info, [{ name: 'a.txt', lines: ['x'] }], fakePage({ closed: true }).page);
    expect(attached.map((a) => a.name)).toEqual(['a.txt']);
  });

  it('does not throw when attaching fails, and reports on stderr', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { info } = fakeInfo(true);
    await expect(attachFailureCapture(info, [{ name: 'a.txt', lines: ['x'] }])).resolves.toBeUndefined();
    expect(err).toHaveBeenCalledWith('[failureCapture] attach failed: disk full');
  });

  it('does not throw when the snapshot evaluate rejects', async () => {
    const { info, attached } = fakeInfo();
    const f = fakePage({ evaluate: () => Promise.reject(new Error('detached')) });
    await attachFailureCapture(info, [], f.page);
    expect(attached[0]?.name).toBe('tte-state.json');
    expect(attached[0]?.body).toContain('snapshot unavailable');
  });
});
