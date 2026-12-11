import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { agentBranchLines, type AgentBranch } from '../../tools/ci/coord-tick-branches';
import { agentCountsLine, countMerges, mergesLine, redLine, STARVED_EXIT, STEPS, starvedLine, tick, type Runner } from '../../tools/ci/coord-tick';

import { repoRoot as ROOT } from './helpers/repo-root';
const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8');

const OK: Record<string, [number, string]> = {
  [STEPS.disk]: [0, 'disk ok'],
  [STEPS.probe]: [0, 'pc up (4060)'],
  [STEPS.gate]: [0, 'pc-gate green abc1234'],
  [STEPS.show]: [0, '== queue.md ==\n(empty)'],
  [STEPS.ledger]: [0, ''],
  [STEPS.diagnose]: [0, 'fine'],
  [`${STEPS.slo} 0`]: [0, ''],
  [STEPS.next]: [0, '3 launchable'],
  [STEPS.install]: [0, 'all 12 defined jobs loaded and current'],
};
const runner =
  (over: Record<string, [number, string]> = {}): Runner =>
  (cmd) => {
    const [code, out] = over[cmd] ?? OK[cmd] ?? [99, 'unknown step ' + cmd];
    return { code, out };
  };
const deps = (over?: Record<string, [number, string]>) => ({
  run: runner(over),
  load1: () => 4.2,
  mergesSinceLastTick: () => 2,
});

describe('coord:tick agent counts', () => {
  it('counts distinct builder slugs and scout slugs from the live claims', () => {
    const claims = JSON.stringify([{ slug: 'a' }, { slug: 'a' }, { slug: 'b' }, { slug: 'scout-x' }]);
    expect(agentCountsLine(claims)).toBe('agents (live claims): 2 builders, 1 scouts');
  });
  it('says unknown, not 0, for unreadable output, and tick prints the line right after load1', () => {
    expect(agentCountsLine('boom')).toContain('unknown');
    const lines = tick({ ...deps(), liveClaims: () => '[{"slug":"a"}]' });
    expect(lines[1]).toBe('agents (live claims): 1 builders, 0 scouts');
  });
});

describe('coord:tick evidence-shadow line', () => {
  it('shows the report summary with the row counts, after the diagnose line', () => {
    const report = ['t abc1234 allow', '2 rows, 1 allow, 1 refuse, 0 unknown/unavailable; last at t'];
    const lines = tick({ ...deps(), shadowReport: () => report });
    expect(lines).toContain('evidence-shadow: 2 rows, 1 allow, 1 refuse, 0 unknown/unavailable; last at t');
    expect(lines.findIndex((l) => l.startsWith('evidence-shadow:'))).toBe(lines.findIndex((l) => l.startsWith('nightly:diagnose')) + 1);
  });
  it('says no shadow rows yet for an empty report', () => {
    expect(tick({ ...deps(), shadowReport: () => ['no shadow rows yet'] })).toContain('evidence-shadow: no shadow rows yet');
  });
});

describe('coord:tick summary', () => {
  it('prints at most 5 lines naming each field when all green', () => {
    const lines = tick(deps());
    expect(lines).toHaveLength(5);
    const text = lines.join('\n');
    for (const f of ['load1 4.2', 'pc: pc up', 'pc-gate: pc-gate green', 'merges since last tick: 2', 'nightly:diagnose exit 0', 'launchable']) {
      expect(text).toContain(f);
    }
  });
  it('adds a detail line for a red step', () => {
    const lines = tick(deps({ [STEPS.gate]: [1, 'boom\nsubmit failed'] }));
    expect(lines).toHaveLength(6);
    expect(lines[5]).toMatch(/RED pc:gate tick \(exit 1\): submit failed/);
  });
  it('shows a launchd job that is not loaded in the tick output', () => {
    const out = 'RED nightly-install: dev.tte.redmain-fix-tick not loaded\n1 of 12 defined jobs not loaded or stale (run pnpm nightly:install)';
    const lines = tick(deps({ [STEPS.install]: [3, out] }));
    expect(lines).toHaveLength(6);
    expect(lines[5]).toBe('RED nightly-install: dev.tte.redmain-fix-tick not loaded');
  });
  it('shows install exit 3 with unparseable or empty output as a RED line', () => {
    const odd = tick(deps({ [STEPS.install]: [3, 'Error: launchctl crashed'] }));
    expect(odd).toHaveLength(6);
    expect(odd[5]).toBe('RED nightly:install --check (exit 3): Error: launchctl crashed');
    const empty = tick(deps({ [STEPS.install]: [3, ''] }));
    expect(empty[5]).toBe('RED nightly:install --check (exit 3): (no output)');
  });
  it('labels a timed-out SLO step TIMEOUT with its name', () => {
    const run: Runner = (cmd) => (cmd === `${STEPS.slo} 0` ? { code: 1, out: '', timedOut: true } : runner()(cmd));
    const lines = tick({ run, load1: () => 1, mergesSinceLastTick: () => 0 });
    expect(lines.join('\n')).toMatch(/RED slo:check TIMEOUT/);
  });
  it('keeps diagnose exit codes 20/21/22 visible', () => {
    for (const code of [20, 21, 22]) {
      const lines = tick(deps({ [STEPS.diagnose]: [code, 'night brief'] }));
      expect(lines[3]).toContain('exit ' + String(code));
      expect(lines.length).toBeGreaterThan(5);
    }
  });
});

describe('rules and prompt reference no removed script', () => {
  for (const f of ['.claude/rules/coordinator-loop.md', '.claude/tick-prompt.md']) {
    it(f, () => {
      const t = read(f);
      expect(t).not.toMatch(/\bchain/i);
      expect(t).not.toMatch(/triage-7/i);
    });
  }
  it('both point at coord:tick', () => {
    expect(read('.claude/rules/coordinator-loop.md')).toContain('pnpm coord:tick');
    expect(read('.claude/tick-prompt.md')).toContain('coord:tick');
  });
});

describe('coord:tick slo step', () => {
  it('prints SLO ok on exit 0 and a BREACH detail line on exit 31', () => {
    expect(tick(deps()).join('\n')).toContain('SLO ok');
    const lines = tick(deps({ [`${STEPS.slo} 0`]: [31, 'SLO BREACH gate x2: no verdict in 2 slots; next: pnpm pc:gate tick\nSLO WARN merge x1 (acked): old; next: none'] }));
    expect(lines[1]).toContain('SLO BREACH 1');
    expect(lines.filter((l) => l.startsWith('ACTION SLO BREACH gate'))).toHaveLength(1);
  });
});

describe('coord:tick stale-idea fix line', () => {
  const stale = 'stale-ideas 2: a, b (merged, run idea:move <slug> done)\nfix: corepack pnpm -s idea:move a done && corepack pnpm -s idea:move b done\ncandidate idea-x [small]';
  it('prints stale-ideas: N (fix: ...) when N > 0', () => {
    const lines = tick(deps({ [STEPS.next]: [0, stale] }));
    expect(lines).toContain('stale-ideas: 2 (fix: corepack pnpm -s idea:move a done && corepack pnpm -s idea:move b done)');
  });
  it('also names idea-move-stale.ts as the mover, without moving files itself', () => {
    expect(tick(deps({ [STEPS.next]: [0, stale] }))).toContain('stale-ideas-move: 2 (run: tsx tools/ci/idea-move-stale.ts in a worktree)');
  });
  it('prints nothing when N is 0', () => {
    expect(tick(deps({ [STEPS.next]: [0, 'candidate idea-x [small]'] })).some((l) => l.startsWith('stale-ideas'))).toBe(false);
  });
});

describe('coord:tick starved pool', () => {
  const cand = (n: number): string => Array.from({ length: n }, (_, i) => `candidate idea-${String(i)} [small]`).join('\n');
  it('flags 1 candidate and none', () => {
    expect(starvedLine(cand(1))).toMatch(/^pool STARVED: 1 candidates; run rule 8/);
    expect(starvedLine('none')).toMatch(/^pool STARVED: 0 candidates/);
    expect(tick(deps({ [STEPS.next]: [0, cand(1)] }))).toContain(starvedLine(cand(1)));
  });
  it('is silent with 5 candidates', () => {
    expect(starvedLine(cand(5))).toBeUndefined();
    expect(tick(deps({ [STEPS.next]: [0, cand(5)] })).some((l) => l.startsWith('pool STARVED'))).toBe(false);
  });
  it('documents the exit code', () => {
    expect(STARVED_EXIT).toBe(23);
    expect(read('docs/OPTIMISTIC-CI.md')).toContain('exits 23');
  });
});

describe('coord:tick finished-agent branches', () => {
  const row = (branch: string, over: Partial<AgentBranch> = {}): AgentBranch => ({ branch, worktreeExists: true, clean: true, ahead: 0, hasResult: false, ...over });
  it('prints one nothing-to-merge line for clean 0-ahead worktrees and a ready line for committed ones', () => {
    const lines = agentBranchLines([
      row('worktree-agent-a'),
      row('worktree-agent-b'),
      row('worktree-agent-c', { ahead: 2, hasResult: true }),
      row('worktree-agent-d', { ahead: 1 }),
      row('worktree-agent-e', { worktreeExists: false }),
      row('feature-x'),
      row('worktree-agent-f', { clean: false }),
    ]);
    expect(lines).toEqual([
      'nothing to merge: worktree-agent-a, worktree-agent-b',
      'ready to merge: worktree-agent-c (2 ahead)',
      'needs look: worktree-agent-d (1 ahead, no builder-result.txt)',
      'needs look: worktree-agent-f (dirty)',
    ]);
  });
  it('lists dirty and unreported worktrees as needs look, with both reasons and a cap', () => {
    expect(agentBranchLines([row('worktree-agent-g', { clean: false, ahead: 3 })])).toEqual(['needs look: worktree-agent-g (dirty, 3 ahead, no builder-result.txt)']);
    const dirty = Array.from({ length: 6 }, (_, i) => row(`worktree-agent-${String(i)}`, { clean: false }));
    const lines = agentBranchLines(dirty);
    expect(lines).toHaveLength(5);
    expect(lines[4]).toBe('needs look: +2 more');
  });
  it('truncates long lists and prints nothing when empty', () => {
    const many = Array.from({ length: 7 }, (_, i) => row(`worktree-agent-${String(i)}`));
    expect(agentBranchLines(many)).toEqual(['nothing to merge: worktree-agent-0, worktree-agent-1, worktree-agent-2, worktree-agent-3, +3 more']);
    expect(agentBranchLines([])).toEqual([]);
  });
  it('tick adds the lines only when the dep is given', () => {
    expect(tick(deps())).toHaveLength(5);
    expect(tick({ ...deps(), agentBranches: () => [row('worktree-agent-z')] })).toContain('nothing to merge: worktree-agent-z');
    expect(tick({ ...deps(), agentBranches: () => [row('worktree-agent-z', { ahead: 1 })] }).join('\n')).not.toContain('nothing to merge');
  });
});

describe('coord:tick silent failures', () => {
  it('reports an unreadable stamp sha as unknown, not 0', () => {
    const failing: Runner = () => ({ code: 128, out: 'fatal: bad revision' });
    const m = countMerges(failing, 'abc1234');
    expect(mergesLine(m)).toBe('merges: unknown (stamp abc1234 unreadable)');
    expect(mergesLine(countMerges(failing, 'not a sha; rm'))).toContain('unknown');
    expect(countMerges(() => ({ code: 0, out: '3\n' }), 'abc1234')).toBe(3);
    const lines = tick({ ...deps(), mergesSinceLastTick: () => m });
    expect(lines[2]).toBe('merges: unknown (stamp abc1234 unreadable)');
  });
  it('labels a timed-out step TIMEOUT with name and limit', () => {
    expect(redLine('pc:probe', { code: 1, out: '', timedOut: true })).toBe('RED pc:probe TIMEOUT after 600 s (killed)');
    const base = runner();
    const lines = tick({ ...deps(), run: (c) => (c === STEPS.gate ? { code: 1, out: '', timedOut: true } : base(c)) });
    expect(lines.join('\n')).toContain('RED pc:gate tick TIMEOUT after 600 s');
    expect(lines.join('\n')).not.toContain('exit 1): (no output)');
  });
});
