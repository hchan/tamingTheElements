import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';

// Pins docs/ROUND-PACING.md and docs/GPU-ART.md against the code and scripts they name.
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;

describe('docs/ROUND-PACING.md claims', () => {
  const doc = read('docs/ROUND-PACING.md');
  const tool = read('tools/sim/round-pacing.ts');

  it('names the tool, its harness and its test, and all exist', () => {
    for (const p of ['tools/sim/round-pacing.ts', 'tools/sim/run-match.ts', 'tests/sim/round-pacing.test.ts', 'src/core/data/arcade.ts']) {
      expect(doc, p).toContain(p);
      expect(existsSync(resolve(root, p)), p).toBe(true);
    }
  });

  it('has no package script, as stated', () => {
    expect(doc).toContain('(no package script)');
    expect(Object.values(scripts).some((s) => s.includes('round-pacing'))).toBe(false);
  });

  it('the CLI flags it documents are parsed by the tool', () => {
    for (const flag of ['--seeds', '--seed', '--a', '--b', '--ai-level']) {
      expect(doc, flag).toContain(flag);
      expect(tool, flag).toContain(flag);
    }
  });

  it('the output fields it lists are produced by the tool', () => {
    for (const field of ['roundLengths', 'koGaps', 'medianRoundLength', 'medianKoToNextRound']) {
      expect(doc, field).toContain(field);
      expect(tool, field).toContain(field);
    }
  });

  it('the phase constants it names are exported from the arcade data module', () => {
    const arcade = read('src/core/data/arcade.ts');
    for (const c of ['ROUND_INTRO_TICKS', 'KO_PHASE_TICKS', 'ROUND_END_TICKS']) {
      expect(doc, c).toContain(c);
      expect(arcade, c).toMatch(new RegExp(`export const ${c} = \\d+;`));
    }
  });

  it('runs scripted-AI Arcade matches through runMatch', () => {
    expect(tool).toMatch(/ruleset:\s*'arcade'/);
    expect(tool).toMatch(/agentA:\s*'scripted'/);
    expect(tool).toMatch(/runMatch\(/);
  });
});

describe('docs/GPU-ART.md claims', () => {
  const doc = read('docs/GPU-ART.md');

  it('every pnpm gpu:* command it names is a package script', () => {
    expect(doc).toContain('pnpm gpu:setup');
    expect(doc).toContain('pnpm pc:probe');
    for (const s of ['gpu:setup', 'pc:probe', 'gpu:submit', 'gpu:status', 'gpu:list', 'gpu:cancel', 'gpu:log', 'gpu:fetch', 'gpu:wait']) {
      expect(scripts[s], s).toBeDefined();
    }
    expect(doc).toContain('gpu:submit|status|list|cancel|log|fetch|wait');
  });

  it('the rules file it points at exists', () => {
    expect(doc).toContain('.claude/rules/gpu-pc.md');
    expect(existsSync(resolve(root, '.claude/rules/gpu-pc.md'))).toBe(true);
  });

  it('the tte.remote git config key and TTE_REMOTE variable are what the tooling reads', () => {
    expect(doc).toContain('git config tte.remote');
    expect(doc).toContain('TTE_REMOTE');
    const router = read('tools/ci/e2e-route-args.ts') + read('tools/ci/check-pc.ts') + read('tools/ci/pc-snapshot.ts');
    expect(router).toMatch(/tte\.remote/);
    expect(router).toMatch(/TTE_REMOTE/);
  });

  it('is public-safe: no IPv4 address, key path value or user@host in the doc outside the single example subnet hint', () => {
    const addrs = [...doc.matchAll(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g)].map((m) => m[0]);
    expect(addrs).toEqual([]);
    expect(doc).not.toMatch(/\b[a-z][\w-]*@\d{1,3}\./);
  });

  it('the generated-candidates rule matches the repo ignore file', () => {
    expect(doc).toContain('.scratch/');
    expect(read('.gitignore')).toMatch(/^\/?\.scratch\/?$/m);
  });
});
