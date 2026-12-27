// In a happy-dom file `window` is the Node global and its timers are Node's own, so environment teardown cancels none
// of them. A card's fade timer firing after teardown failed a whole deploy ("window is not defined") with every test green.
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import root, { TEST_TIMEOUT_MS } from '../../vitest.config';
import { guardTimers, type TimerHost } from '../setup/guard-timers';

const host = (): TimerHost => ({ setTimeout, setInterval, clearInterval });
const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

describe('guardTimers', () => {
  it('runs timers as before while the file is open', async () => {
    const page = host();
    const close = guardTimers(page);
    const ran: unknown[] = [];
    page.setTimeout((a: string, b: string) => ran.push(a + b), 1, 'a', 'b');
    clearTimeout(page.setTimeout(() => ran.push('cancelled'), 1));
    let ticks = 0;
    const id = page.setInterval(() => {
      ran.push('tick');
      if (++ticks === 2) clearInterval(id);
    }, 1);
    await wait(50);
    close();
    expect(ran.filter((r) => r !== 'tick')).toEqual(['ab']);
    expect(ticks).toBe(2);
  });

  it('runs nothing once closed: pending timers, and ones started late', async () => {
    const cleared: unknown[] = [];
    const page: TimerHost = { ...host(), clearInterval: (id) => { cleared.push(id); clearInterval(id); } };
    const close = guardTimers(page);
    const ran: string[] = [];
    page.setTimeout(() => ran.push('pending timeout'), 1);
    const interval = page.setInterval(() => ran.push('pending interval'), 1);
    close();
    page.setTimeout(() => ran.push('late timeout'), 1);
    await wait(50);
    expect(ran).toEqual([]);
    expect(cleared).toContain(interval);
  });

  it('guards the next file of a reused worker afresh', async () => {
    const page = host();
    guardTimers(page)();
    const close = guardTimers(page);
    const ran: string[] = [];
    page.setTimeout(() => ran.push('ran'), 1);
    await wait(50);
    close();
    expect(ran).toEqual(['ran']);
  });
});

describe('the setup files', () => {
  it('are on every project that runs DOM tests', () => {
    const projects = (root.test?.projects ?? []) as { test?: { name?: unknown; setupFiles?: string[] } }[];
    for (const name of ['core', 'dom']) {
      expect(projects.find((p) => p.test?.name === name)?.test?.setupFiles, name).toContain('tests/setup/dom-timers.ts');
    }
  });

  it('a timer left by one test file does not fail the run when its page is gone', () => {
    const run = spawnSync('corepack', ['pnpm', 'exec', 'vitest', 'run', '--config', 'tests/fixtures/dom-timers/vitest.config.ts'], {
      encoding: 'utf8',
      timeout: TEST_TIMEOUT_MS,
    });
    const out = `${run.stdout}\n${run.stderr}`;
    expect(out).not.toContain('window is not defined');
    expect(out).toContain('2 passed');
    expect(run.status, out).toBe(0);
  }, TEST_TIMEOUT_MS);
});
