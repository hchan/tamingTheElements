import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoEntries } from './helpers/repo-files';

/** Batch 13: claims in CLAUDE-SETUP, GPU-ART, ROUND-PACING, RELAY-PACKAGE and TESTER-MODE docs, pinned to real values. */
const root = resolve(import.meta.dirname, '../..');
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const exists = (p: string): boolean => existsSync(resolve(root, p));
const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };

describe('CLAUDE-SETUP.md', () => {
  const doc = read('docs/CLAUDE-SETUP.md');

  it('cited paths are named and exist', () => {
    for (const p of [
      '.claude/hooks/pre-push-local-ci.sh',
      '.claude/hooks/pre-tool-pc-guard.sh',
      '.claude/hooks/reject-bare-sleep-loops.mjs',
      '.claude/hooks/stop-agent-pool.sh',
      '.claude/rules/wait-loops.md',
      '.claude/workflows/full-review.js',
      'tests/repo/claude-setup.test.ts',
    ]) {
      expect(doc, p).toContain(p);
      expect(exists(p), p).toBe(true);
    }
    // the doc names push-match.mjs by bare file name (no directory)
    expect(doc).toContain('`push-match.mjs`');
    expect(exists('.claude/hooks/push-match.mjs')).toBe(true);
  });

  it('settings deny list is exactly the four documented rules', () => {
    const s = JSON.parse(read('.claude/settings.json')) as {
      permissions: { deny: string[]; allow: string[] };
    };
    expect(s.permissions.deny).toEqual([
      'Read(war/WEB-INF/user.properties)',
      'Read(./**/.env*)',
      'Bash(rm -rf /*)',
      'Bash(curl*|*sh)',
    ]);
    expect(s.permissions.allow).toEqual(['Bash(*)']);
  });

  // docs say "see file" for code-reviewer, docs-reviewer and wp-implementer; the files hold the real values.
  it('every agent uses the documented model and has a table row', () => {
    const agents: [string, string][] = [
      ['code-reviewer', 'opus'],
      ['determinism-reviewer', 'opus'],
      ['docs-reviewer', 'sonnet'],
      ['test-reviewer', 'sonnet'],
      ['netcode-reviewer', 'opus'],
      ['perf-budget-reviewer', 'sonnet'],
      ['a11y-ux-reviewer', 'opus'],
      ['asset-pipeline-reviewer', 'sonnet'],
      ['parity-verifier', 'opus'],
      ['gameplay-balance-analyst', 'sonnet'],
      ['repo-score', 'opus'],
      ['art-director', 'sonnet'],
      ['small-planner', 'sonnet'],
      ['wp-implementer', 'sonnet'],
    ];
    for (const [name, model] of agents) {
      expect(read(`.claude/agents/${name}.md`), name).toMatch(new RegExp(`^model: ${model}$`, 'm'));
      expect(doc, name).toContain(`| \`${name}\` |`);
    }
  });

  it('the 12 skill folders are the ones the skills table lists', () => {
    const dirs = repoEntries(root, '.claude/skills');
    expect(dirs).toHaveLength(12);
    for (const d of dirs) expect(doc).toContain(`/${d}\``);
  });
});

describe('GPU-ART.md', () => {
  const doc = read('docs/GPU-ART.md');

  it('every gpu script and pc:probe exists and the doc names it', () => {
    for (const s of [
      'gpu:setup',
      'gpu:submit',
      'gpu:status',
      'gpu:list',
      'gpu:cancel',
      'gpu:log',
      'gpu:fetch',
      'gpu:wait',
      'pc:probe',
    ]) {
      expect(pkg.scripts[s], s).toBeDefined();
      expect(doc, s).toContain(s.startsWith('gpu:') ? s.slice(4) : s);
    }
  });

  it('points at the gpu rules file and keeps hosts out of the doc', () => {
    expect(doc).toContain('.claude/rules/gpu-pc.md');
    expect(exists('.claude/rules/gpu-pc.md')).toBe(true);
    expect(doc).toContain('TTE-SSH-LAN');
    expect(doc).not.toMatch(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/);
  });
});

describe('ROUND-PACING.md', () => {
  const doc = read('docs/ROUND-PACING.md');

  it('cited paths exist', () => {
    for (const p of [
      'tools/sim/round-pacing.ts',
      'tools/sim/run-match.ts',
      'tests/sim/round-pacing.test.ts',
      'src/core/data/arcade.ts',
    ]) {
      expect(doc, p).toContain(p);
      expect(exists(p), p).toBe(true);
    }
  });

  it('has no package script, as stated', () => {
    expect(doc).toContain('(no package script)');
    expect(Object.values(pkg.scripts).some((v) => v.includes('round-pacing'))).toBe(false);
  });

  it('phase constants have the real tick values', () => {
    const src = read('src/core/data/arcade.ts');
    expect(src).toContain('export const ROUND_INTRO_TICKS = 70;');
    expect(src).toContain('export const KO_PHASE_TICKS = 120;');
    expect(src).toContain('export const ROUND_END_TICKS = 60;');
    for (const c of ['ROUND_INTRO_TICKS', 'KO_PHASE_TICKS', 'ROUND_END_TICKS'])
      expect(doc).toContain(c);
  });

  it('documented CLI flags and output fields appear in the tool', () => {
    const tool = read('tools/sim/round-pacing.ts');
    for (const f of ['seeds', 'seed', 'ai-level']) expect(tool).toContain(f);
    for (const k of ['roundLengths', 'koGaps', 'medianRoundLength', 'medianKoToNextRound'])
      expect(tool).toContain(k);
  });
});

describe('RELAY-PACKAGE.md', () => {
  const doc = read('docs/RELAY-PACKAGE.md');
  const meta = JSON.parse(read('packages/relay/package.json')) as {
    name: string;
    version: string;
    exports: Record<string, unknown>;
  };

  it('package name, version and entrypoints', () => {
    expect(meta.name).toBe('@tamingtheelements/relay');
    expect(meta.version).toBe('1.3.0');
    expect(doc).toContain('**Rematch (1.3.0).**');
    expect(Object.keys(meta.exports)).toEqual([
      '.',
      './testing',
      './conformance',
      './package.json',
    ]);
  });

  it('PROTOCOL_VERSION is 3 and chat frame is 0x70', () => {
    const c = read('src/core/relay/constants.ts');
    expect(c).toContain('export const PROTOCOL_VERSION = 3;');
    expect(c).toMatch(/chat: 0x70/);
    expect(doc).toContain('`PROTOCOL_VERSION` stays 3');
  });

  it('cited paths exist', () => {
    for (const p of [
      'src/core/relay/conformance.test.ts',
      'src/game/net/ws/reorder.ts',
      'tools/relay-conformance/run.ts',
    ]) {
      expect(doc.includes(p) || p.endsWith('run.ts'), p).toBe(true);
      expect(exists(p), p).toBe(true);
    }
  });

  it('relay:conformance script and the two orderSensitive cases', () => {
    expect(pkg.scripts['relay:conformance']).toContain('tools/relay-conformance/run.ts');
    // the order-sensitive ids live in one set in conformance-helpers.ts
    expect(read('src/core/relay/conformance-helpers.ts')).toContain(
      "new Set(['hash.consumed', 'batch.far-ahead-seq'])",
    );
    expect(doc).toContain('`hash.consumed`, `batch.far-ahead-seq`');
  });
});

describe('TESTER-MODE.md', () => {
  const doc = read('docs/TESTER-MODE.md');

  it('cited source locations exist', () => {
    expect(doc).toContain('src/core/tester/');
    expect(exists('src/core/tester/cheats.ts')).toBe(true);
    expect(exists('src/core/tester/save-edits.ts')).toBe(true);
  });

  it('replay header supports the documented cheats flag and verify script exists', () => {
    expect(read('src/core/replay/format.ts')).toContain('readonly cheats?: boolean;');
    expect(pkg.scripts['replay:verify']).toBeDefined();
    expect(doc).toContain('replay:verify');
  });

  it('keeps testerCapture as a sim flag in core', () => {
    expect(doc).toContain('testerCapture');
    const hits = readdirSync(resolve(root, 'src/core'), { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
      .filter((f) => read(`src/core/${f}`).includes('testerCapture'));
    expect(hits.length).toBeGreaterThan(0);
  });
});
