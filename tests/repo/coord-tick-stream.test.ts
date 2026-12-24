import { describe, expect, it } from 'vitest';
import { streamSteps, type AsyncRunner } from '../../tools/ci/coord-tick-stream';
import { redLine } from '../../tools/ci/coord-tick';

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
});
