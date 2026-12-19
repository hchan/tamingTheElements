import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  DETECT_INTERVAL_SEC, JOBS, PC_GATE_INTERVAL_SEC, PC_GATE_JOB, PUSH_DEADLINE_JOB, PUSH_SLOT_JOBS, REDMAIN_INTERVAL_SEC, REDMAIN_JOB,
  WEEKLY_REST_COLLECT_JOB, WEEKLY_REST_JOB, WEEKLY_REST_RETRY_JOB,
} from '../../tools/ci/nightly-install';

const doc = readFileSync('docs/OPTIMISTIC-CI.md', 'utf8');
const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
const installer = readFileSync('tools/ci/nightly-install.ts', 'utf8');
const pushSlotType = readFileSync('tools/ci/nightly-push-status.ts', 'utf8');
const uniq = (xs: string[]): string[] => [...new Set(xs)];

describe('OPTIMISTIC-CI.md names things that exist', () => {
  it('every `pnpm <script>` is a package.json script', () => {
    // `pnpm gpu:*` is a family wildcard, not a script name: skip matches ending in `:*`.
    const names = uniq([...doc.matchAll(/`pnpm ([a-z][a-z0-9:-]*)(\*?)/g)].filter((m) => m[2] !== '*' && !(m[1] as string).endsWith(':')).map((m) => m[1] as string));
    expect(names.length).toBeGreaterThan(10);
    expect(names.filter((n) => pkg.scripts[n] === undefined)).toEqual([]);
  });

  it('every concrete repo path exists', () => {
    const paths = uniq([...doc.matchAll(/`((?:tools|tests|docs|\.claude)\/[A-Za-z0-9_./-]+\.(?:ts|sh|md|tmpl))`/g)].map((m) => m[1] as string));
    expect(paths.length).toBeGreaterThan(20);
    expect(paths.filter((p) => !existsSync(p))).toEqual([]);
  });

  it('every launchd job label is defined by the installer', () => {
    const labels = uniq([...doc.matchAll(/dev\.tte\.([a-z0-9-]+)(?![a-z0-9.-])/g)].map((m) => `dev.tte.${m[1] as string}`));
    expect(labels.length).toBeGreaterThan(2);
    expect(labels.filter((l) => !installer.includes(`'${l}'`))).toEqual([]);
  });
});

describe('OPTIMISTIC-CI.md cadence matches the installer and push-slot', () => {
  const at = (label: string): string => {
    const j = [...JOBS, ...PUSH_SLOT_JOBS, WEEKLY_REST_JOB, WEEKLY_REST_COLLECT_JOB, WEEKLY_REST_RETRY_JOB].find((x) => x.label === label);
    if (j === undefined) throw new Error(`installer has no job ${label}`);
    const pad = (n: number): string => String(n).padStart(2, '0');
    return `${pad(j.hour)}:${pad(j.minute)}`;
  };

  it('push slots are 23, 02, 05 in the type and the doc', () => {
    expect(pushSlotType).toContain("PushSlot = '23' | '02' | '05'");
    expect(doc).toContain('23:00, 02:00, 05:00');
    expect(doc).toContain('--slot 23\\|02\\|05');
  });

  it('23:00 submit and push, 02:00 collect, 05:00 diagnose, Sunday rest jobs', () => {
    expect(at('dev.tte.nightly-push-2300')).toBe('23:00');
    expect(at('dev.tte.nightly-e2e-submit')).toBe('23:00');
    expect(at('dev.tte.nightly-e2e-collect')).toBe('02:00');
    expect(at('dev.tte.nightly-diagnose')).toBe('05:00');
    expect(at('dev.tte.nightly-e2e-weekly-rest')).toBe('10:00');
    expect(at('dev.tte.nightly-e2e-weekly-rest-retry')).toBe('11:30');
    expect(at('dev.tte.nightly-e2e-weekly-rest-collect')).toBe('14:00');
    expect(doc).toContain('Sunday 10:00');
    expect(doc).toContain('11:30');
    expect(doc).toContain('14:00 collect');
  });

  it('interval jobs: 300 s pc-gate and detect, 600 s redmain, 20 min and 5400 s push-deadline', () => {
    expect(PC_GATE_JOB.label).toBe('dev.tte.pc-gate-tick');
    expect(PC_GATE_INTERVAL_SEC).toBe(300);
    expect(REDMAIN_JOB.label).toBe('dev.tte.redmain-fix-tick');
    expect(REDMAIN_INTERVAL_SEC).toBe(600);
    expect(DETECT_INTERVAL_SEC).toBe(300);
    expect(PUSH_DEADLINE_JOB.label).toBe('dev.tte.push-deadline-tick');
    expect(installer).toContain('PUSH_DEADLINE_INTERVAL_SEC = 1200');
    expect(installer).toContain('PUSH_DEADLINE_TIMEOUT_SEC = 5400');
    expect(doc).toContain('`dev.tte.pc-gate-tick` (every 300 s)');
    expect(doc).toContain('`dev.tte.redmain-fix-tick` (every 600 s');
    expect(doc).toContain('5400 s timeout');
    expect(doc).toContain('Every 20 min, all day');
    expect(doc).toContain('Every 5 min | `pnpm detect:tick`');
  });
});
