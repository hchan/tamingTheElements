import { describe, expect, it } from 'vitest';
import { STREAM_STEP_TIMEOUT_MS, streamSteps, type AsyncRunner } from '../../tools/ci/coord-tick-stream';
import { STREAMED, redLine } from '../../tools/ci/coord-tick';

describe('coord:tick streamed steps', () => {
  it('emits earlier lines before a hung step, reports its timeout, and stays bounded', async () => {
    const emitted: string[] = [];
    const run: AsyncRunner = (cmd) => (cmd === 'hang' ? new Promise(() => undefined) : Promise.resolve({ code: 0, out: `${cmd} fine\n` }));
    const t0 = Date.now();
    const res = await streamSteps(
      [
        { name: 'a', cmd: 'a' },
        { name: 'b', cmd: 'hang' },
        { name: 'c', cmd: (got) => `c-after-${String(got.get('b')?.code)}` },
      ],
      run,
      (l) => emitted.push(l),
      100,
    );
    expect(emitted).toEqual(['a: ok a fine', 'b: timeout after 0.1s', 'c: ok c-after-1 fine']);
    expect(Date.now() - t0).toBeLessThan(1500);
    expect(res.get('hang')?.timedOut).toBe(true);
    expect(res.has('c-after-1')).toBe(true);
    expect(redLine('x', res.get('hang') as never)).toContain('TIMEOUT after 0.1 s');
  });

  it('pins the per-step limits as data and caps their sum by the total budget', async () => {
    const lim = Object.fromEntries(STREAMED.map((s) => [s.name, s.timeoutMs ?? STREAM_STEP_TIMEOUT_MS]));
    expect(lim).toMatchObject({ gate: 240000, diagnose: 120000, next: 120000, slo: 90000, disk: 60000, probe: 60000, show: 60000, ledger: 60000, install: 60000 });
    const seen: number[] = [];
    const run: AsyncRunner = (_c, t) => { seen.push(t); return Promise.resolve({ code: 0, out: '' }); };
    await streamSteps([{ name: 'a', cmd: 'a', timeoutMs: 500 }, { name: 'b', cmd: 'b' }], run, () => undefined, 900, 600);
    expect(seen[0]).toBe(500);
    expect(seen[1]).toBeLessThanOrEqual(600);
  });
});
