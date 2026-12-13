import { describe, expect, it, vi } from 'vitest';
import { main, parseArgs } from '../../tools/qa/playthrough';

// Importing playthrough.ts must not start a server or browser; the launcher is a fake and must stay uncalled on bad argv.
const run = async (argv: string[]) => {
  const start = vi.fn(() => Promise.resolve());
  const out: string[] = [];
  const err: string[] = [];
  const code = await main(argv, { start, out: (l) => out.push(l), err: (l) => err.push(l) });
  return { code, start, out, err };
};

describe('playthrough argv', () => {
  it('parseArgs classifies argv', () => {
    expect(parseArgs([])).toEqual({ kind: 'run' });
    expect(parseArgs(['--help'])).toEqual({ kind: 'help' });
    expect(parseArgs(['--foo']).kind).toBe('error');
    expect(parseArgs(['stray']).kind).toBe('error');
  });

  it('-h and --help print usage, exit 0, start nothing', async () => {
    for (const a of ['-h', '--help']) {
      const r = await run([a]);
      expect(r.code).toBe(0);
      expect(r.out.join('\n')).toContain('Usage');
      expect(r.start).not.toHaveBeenCalled();
    }
  });

  it('an unknown flag or stray positional exits 2 without starting', async () => {
    for (const a of [['--foo'], ['stray'], ['--help-me'], ['x', '--help']]) {
      const r = await run(a);
      expect(r.code).toBe(2);
      expect(r.err.join('\n')).toContain('Usage');
      expect(r.start).not.toHaveBeenCalled();
    }
  });

  it('no args starts once; a failure exits 1', async () => {
    const ok = await run([]);
    expect(ok.code).toBe(0);
    expect(ok.start).toHaveBeenCalledTimes(1);
    const bad = await main([], { start: () => Promise.reject(new Error('boom')), out: () => undefined, err: () => undefined });
    expect(bad).toBe(1);
  });
});
