import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { balanceReportFor, baselinePathFor, buildBalanceCommand, runBalancePc, type BalancePcDeps } from '../../tools/ci/balance-pc';
import type { GateQueue } from '../../tools/ci/pc-gate';
import { scratchDir } from './helpers/scratch-root';

/** A tournament short enough for one PC job (the default 64 seeds needs --chunk-seeds). */
const ONE_JOB = ['--ruleset', 'arcade', '--seeds', '16', '--allow-seed-mismatch'];

let dir: string;
beforeEach(() => { dir = scratchDir('balance-pc-'); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

function mk(o: { ready?: boolean; dirty?: string[] } = {}): { d: BalancePcDeps; lines: string[]; cmds: string[]; submits: string[] } {
  const lines: string[] = [];
  const cmds: string[] = [];
  const submits: string[] = [];
  const queue: GateQueue = {
    ready: () => Promise.resolve(o.ready ?? true),
    submit: (id) => { submits.push(id); return Promise.resolve(`raw-${id}`); },
    poll: () => Promise.resolve(94),
    fetch: () => Promise.resolve(),
    cancel: () => Promise.resolve(),
  };
  return { d: { queue, prepare: (_i, _j, c) => { cmds.push(c); }, dirty: () => o.dirty ?? [], sha: 'a'.repeat(40), dir, newId: () => 'u1', out: (s) => { lines.push(s); } }, lines, cmds, submits };
}

describe('balance:pc', () => {
  it('builds a compare command with --out and no --record', () => {
    const c = buildBalanceCommand(['--ruleset', 'arcade', '--seeds', '4'], 'r.json');
    expect(c).toContain('tools/sim/balance.ts');
    expect(c).toContain('--out r.json');
    expect(c).toContain('arcade');
    expect(c).not.toContain('--record');
  });
  it('forwards the validated flag and AI-knob overrides to the PC, and adds nothing when there are none', () => {
    const c = buildBalanceCommand(['--ruleset', 'arcade'], 'r.json', { TTE_AI_KNOBS: ' hyperChain ', TTE_SIM_FLAGS: 'withMagic', HOME: '/x' });
    expect(c).toMatch(/^env [^;]*TTE_SIM_FLAGS='?withMagic=1'? TTE_AI_KNOBS='?hyperChain'? corepack /);
    expect(c).not.toContain('HOME');
    expect(buildBalanceCommand([], 'r.json', { TTE_SIM_FLAGS: 'zSuperComboCap' })).toMatch(/TTE_SIM_FLAGS='?zSuperComboCap=1'?/);
    expect(buildBalanceCommand([], 'r.json', { TTE_AI_KNOBS: ' ', TTE_SIM_FLAGS: '' })).toBe(buildBalanceCommand([], 'r.json', {}));
    expect(buildBalanceCommand([], 'r.json', {})).not.toMatch(/TTE_SIM_FLAGS|TTE_AI_KNOBS/);
  });
  it('submits the overrides, and exits 2 without a submit on an unknown one or with --record', async () => {
    const a = mk();
    await runBalancePc(ONE_JOB, { ...a.d, env: { TTE_AI_KNOBS: 'hyperChain' } });
    expect(a.cmds[0]).toContain('TTE_AI_KNOBS=');
    for (const [args, env] of [
      [[], { TTE_AI_KNOBS: 'nope; rm x' }], [[], { TTE_SIM_FLAGS: 'nope' }],
      [['--record'], { TTE_AI_KNOBS: 'hyperChain' }], [['--record'], { TTE_SIM_FLAGS: 'withMagic' }], [['--record'], { TTE_SIM_FLAGS: 'zSuperComboCap' }],
    ] as const) {
      const b = mk();
      expect(await runBalancePc(args, { ...b.d, env }), JSON.stringify([args, env])).toBe(2);
      expect(b.submits).toEqual([]);
    }
  });
  it('maps flags to the baseline file like balance.ts', () => {
    expect(baselinePathFor([])).toContain('baseline.json');
    expect(baselinePathFor(['--ruleset', 'arcade'])).toContain('arcade-baseline.json');
    expect(baselinePathFor(['--ruleset', 'arcade', '--team-size', '2'])).toContain('2v2');
    expect(baselinePathFor(['--baseline', 'x.json'])).toBe('x.json');
  });
  it('refuses the default 64-seed tournament as one job and names --chunk-seeds', async () => {
    const { d, lines, submits } = mk();
    expect(await runBalancePc(['--ruleset', 'arcade'], d)).toBe(2);
    expect(submits).toEqual([]);
    expect(lines.join('')).toContain('--chunk-seeds auto');
  });
  it('exits 90 on a dirty tree without submitting', async () => {
    const { d, submits } = mk({ dirty: ['src/a.ts'] });
    expect(await runBalancePc(ONE_JOB, d)).toBe(90);
    expect(submits).toEqual([]);
  });
  it('exits 94 with no Mac run when the PC is not usable', async () => {
    const { d, lines, submits } = mk({ ready: false });
    expect(await runBalancePc([], d)).toBe(94);
    expect(submits).toEqual([]);
    expect(lines.join('')).toContain('no Mac fallback');
  });
  it('exits 94 when the job was not run, and rejects unknown flags and --record with --seeds', async () => {
    const a = mk();
    expect(await runBalancePc(ONE_JOB, a.d)).toBe(94);
    expect(a.cmds[0]).toContain('--out');
    expect(await runBalancePc(['--bogus'], mk().d)).toBe(2);
    expect(await runBalancePc(['--record', '--seeds', '4'], mk().d)).toBe(2);
  });
  describe('the fetched report', () => {
    const report = { tolerance: 5, failed: false, current: { matches: 1104 }, deltas: [] };
    /** A PC whose job ends with `rc` and returns the given files (paths as on the PC). */
    function finished(rc: number, files: readonly string[]): ReturnType<typeof mk> {
      const m = mk();
      m.d.queue.poll = () => Promise.resolve(rc);
      m.d.queue.fetch = (_raw, dest) => {
        for (const f of files) { const p = join(dest, 'fetch', f); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, JSON.stringify(report)); }
        return Promise.resolve();
      };
      return m;
    }
    const saved = (): string => join(dir, 'balance', 'u1', 'report.json');

    it('gives each job its own report file, so one job cannot return another job\'s report', async () => {
      expect(balanceReportFor('a')).not.toBe(balanceReportFor('b'));
      const m = finished(0, [balanceReportFor('u1')]);
      expect(await runBalancePc(ONE_JOB, m.d)).toBe(0);
      expect(m.cmds[0]).toContain(`--out ${balanceReportFor('u1')}`);
      expect(JSON.parse(readFileSync(saved(), 'utf8'))).toEqual(report);
    });
    it.each([0, 1])('shows no result when a job (exit %i) left only an older run\'s report', async (rc) => {
      const m = finished(rc, ['.scratch/balance/report.json', balanceReportFor('older')]);
      expect(await runBalancePc(ONE_JOB, m.d)).toBe(1);
      expect(m.lines.join('')).toContain('no report fetched');
      expect(existsSync(saved())).toBe(false);
    });
    it.each([[2, 2], [124, 1], [137, 1]])('shows no result when the job exits %i, even with a report', async (rc, want) => {
      const m = finished(rc, [balanceReportFor('u1')]);
      expect(await runBalancePc(ONE_JOB, m.d)).toBe(want);
      expect(m.lines.join('')).not.toContain('balance:pc: report ');
      expect(existsSync(saved())).toBe(false);
    });
  });
  it('passes --allow-seed-mismatch on to the PC compare', async () => {
    const m = mk();
    await runBalancePc(['--seeds', '16', '--allow-seed-mismatch'], m.d);
    expect(m.submits).toEqual(['u1']);
    expect(m.cmds[0]).toContain('--allow-seed-mismatch');
  });
});
