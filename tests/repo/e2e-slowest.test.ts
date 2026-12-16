import { spawnSync } from 'node:child_process';
import { describe, expect, it, vi } from 'vitest';
import { main, parseFrom, parseTop, renderSlowest } from '../../tools/ci/e2e-slowest';
import type { Durations } from '../../tools/ci/touched-specs';

const d: Durations = {
  schema: 1,
  source: 't',
  sha: 'x',
  recordedAt: '',
  smoke: { sec: 0, tests: 0 },
  specs: { 'a.spec.ts': { sec: 100, tests: 4 }, 'b.spec.ts': { sec: 300, tests: 2 }, 'c.spec.ts': { sec: 100, tests: 1 } },
};

describe('renderSlowest', () => {
  it('sorts slowest first, breaking ties by name, with share of run', () => {
    const lines = renderSlowest(d).split('\n');
    expect(lines[2]).toBe('| b.spec.ts | 300 | 2 | 150.0 | 60.0 |');
    expect(lines[3]).toBe('| a.spec.ts | 100 | 4 | 25.0 | 20.0 |');
    expect(lines[4]).toContain('c.spec.ts');
  });
  it('limits to top N and reports the total', () => {
    const out = renderSlowest(d, 1);
    expect(out).not.toContain('a.spec.ts');
    expect(out).toContain('Total 500 s over 3 specs; the top 1 are 60.0%.');
  });
});

describe('parseTop', () => {
  it('defaults to 15 without --top', () => {
    expect(parseTop(['--from', 'r.json'])).toBe(15);
  });
  it('defaults to 15 for a non-numeric or non-positive value', () => {
    expect(parseTop(['--from', 'r.json', '--top', 'abc'])).toBe(15);
    expect(parseTop(['--top', '0'])).toBe(15);
    expect(parseTop(['--top', '1e1'])).toBe(15);
    expect(parseTop(['--top', '0x5'])).toBe(15);
    expect(parseTop(['--top'])).toBe(15);
  });
  it('uses a valid --top', () => {
    expect(parseTop(['--from', 'r.json', '--top', '5'])).toBe(5);
  });
  it('accepts the --top=N form', () => {
    expect(parseTop(['--from', 'r.json', '--top=5'])).toBe(5);
  });
  it('old inline expression gave NaN (documents the bug)', () => {
    const argv = ['--from', 'r.json'];
    const old = Number(argv[argv.indexOf('--top') + 1] ?? 15);
    expect(old).toBeNaN();
  });
});

describe('cli', () => {
  it('exits 2 with a one-line message for a missing --from file', () => {
    const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/e2e-slowest.ts', '--from', '.scratch/does-not-exist.json'], {
      encoding: 'utf8',
      timeout: 180_000,
    });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('e2e-slowest: cannot read .scratch/does-not-exist.json');
    expect(r.stderr).not.toContain('at readFileSync');
  });
});

describe('main argv validation', () => {
  const run = (argv: string[]): { code: number; err: string } => {
    const errs: string[] = [];
    const spy = vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => void errs.push(a.join(' ')));
    const out = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    try {
      return { code: main(argv), err: errs.join('\n') };
    } finally {
      spy.mockRestore();
      out.mockRestore();
    }
  };
  it('rejects an unknown flag with exit 2', () => {
    const r = run(['--from', 'x', '--tpo', '3']);
    expect(r.code).toBe(2);
    expect(r.err).toContain('unknown flag --tpo');
  });
  it('rejects a bad --top with exit 2', () => {
    for (const t of ['abc', '0', '1e1', '-3']) {
      const r = run(['--from', 'x', `--top=${t}`]);
      expect(r.code, t).toBe(2);
      expect(r.err).toContain('--top');
    }
    expect(run(['--from', 'x', '--top']).code).toBe(2);
  });
  it('prints usage and exits 0 for -h and --help', () => {
    expect(run(['-h']).code).toBe(0);
    expect(run(['--help']).code).toBe(0);
  });
});

describe('parseFrom', () => {
  it('reads the path after --from or after --from=', () => {
    expect(parseFrom(['--from', 'r.json'])).toBe('r.json');
    expect(parseFrom(['--from=r.json'])).toBe('r.json');
  });
  it('is undefined when missing, last, or followed by another flag', () => {
    expect(parseFrom(['--from', '--top', '5'])).toBeUndefined();
    expect(parseFrom(['--from'])).toBeUndefined();
    expect(parseFrom([])).toBeUndefined();
  });
});
