import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { KO_PHASE_TICKS, ROUND_END_TICKS, ROUND_INTRO_TICKS } from '../../src/core/data/arcade';
import { ROLLBACK_WINDOW } from '../../src/core/net/limits';
import { PROFILES } from '../../src/testing/net/online-measure';
import { repoEntries } from './helpers/repo-files';

/** Claims in ROUND-PACING, GPU-ART, ONLINE-MEASURE and CLAUDE-SETUP match the repo (source-text based). */
const root = resolve(import.meta.dirname, '../..');
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;
const paths = (s: string): string[] =>
  [...s.matchAll(/`((?:tools|src|tests|docs|\.claude)\/[A-Za-z0-9_./-]+\.[a-z]+)`/g)].map((m) => m[1] ?? '');

describe('docs/ROUND-PACING.md claims', () => {
  const doc = read('docs/ROUND-PACING.md');
  it('every cited repo path exists', () => {
    const cited = paths(doc);
    expect(cited).toEqual([
      'tools/sim/round-pacing.ts',
      'tools/sim/run-match.ts',
      'src/core/data/arcade.ts',
      'tests/sim/round-pacing.test.ts',
    ]);
    for (const p of cited) expect(existsSync(resolve(root, p)), p).toBe(true);
  });
  it('has no package script, as it says', () => {
    expect(doc).toContain('(no package script)');
    expect(Object.values(scripts).some((s) => s.includes('round-pacing'))).toBe(false);
  });
  it('the documented flags and defaults are the CLI parser ones', () => {
    const src = read('tools/sim/round-pacing.ts');
    expect(src).toContain("seeds: { type: 'string' }, seed: { type: 'string' }, a: { type: 'string' }, b: { type: 'string' }, 'ai-level'");
    expect(src).toContain("parseIntFlag('seeds', values.seeds, 6,");
    expect(src).toContain("parseIntFlag('seed', values.seed, 1,");
    expect(src).toContain("values['ai-level'], 3,");
    for (const k of ['roundLengths', 'koGaps', 'medianRoundLength', 'medianKoToNextRound']) expect(src).toContain(k);
  });
  it('names the real phase constants', () => {
    for (const k of ['ROUND_INTRO_TICKS', 'KO_PHASE_TICKS', 'ROUND_END_TICKS']) expect(doc).toContain(k);
    expect([ROUND_INTRO_TICKS, KO_PHASE_TICKS, ROUND_END_TICKS]).toEqual([70, 120, 60]);
  });
});

describe('docs/GPU-ART.md claims', () => {
  const doc = read('docs/GPU-ART.md');
  it('every gpu verb it lists, gpu:setup and pc:probe exist as scripts', () => {
    for (const v of ['submit', 'status', 'list', 'cancel', 'log', 'fetch', 'wait', 'setup'])
      expect(scripts[`gpu:${v}`], v).toContain('tools/gpu-queue/jobs.ts');
    expect(scripts['pc:probe']).toBe('tsx tools/ci/pc-probe.ts');
    expect(doc).toContain('`pnpm gpu:submit|status|list|cancel|log|fetch|wait`');
  });
  it('the cited rule file exists and the alias comes from tte.remote or TTE_REMOTE', () => {
    expect(existsSync(resolve(root, '.claude/rules/gpu-pc.md'))).toBe(true);
    expect(doc).toContain('git config tte.remote');
    const jobs = read('tools/gpu-queue/jobs.ts');
    expect(jobs).toContain('TTE_REMOTE');
    expect(jobs).toContain('tte.remote');
  });
  it('keeps host details out of the doc (no IPv4 literal)', () => {
    expect(doc).not.toMatch(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/);
  });
});

describe('docs/ONLINE-MEASURE.md claims', () => {
  const doc = read('docs/ONLINE-MEASURE.md');
  it('cited code, test and protocol files exist', () => {
    const cited = paths(doc);
    expect(cited.length).toBeGreaterThanOrEqual(3);
    for (const p of cited) expect(existsSync(resolve(root, p)), p).toBe(true);
    expect(existsSync(resolve(root, 'docs/ONLINE-PROTOCOL.md'))).toBe(true);
    expect(existsSync(resolve(root, 'src/game/net/link-quality.ts'))).toBe(true);
  });
  it('the script runs the CLI through the app tsconfig as stated', () => {
    expect(scripts['online:measure']).toBe('tsx --tsconfig tsconfig.app.json tools/online-measure.ts');
  });
  it('link presets match the documented values', () => {
    expect(PROFILES.ideal).toEqual({ latencyMs: 0, jitterMs: 0, dupPct: 0, reorderPct: 0, lossPct: 0 });
    expect(PROFILES.typical).toMatchObject({ latencyMs: 100, jitterMs: 20 });
    expect(PROFILES.bad).toMatchObject({ latencyMs: 120, jitterMs: 60, dupPct: 2, reorderPct: 5, lossPct: 0 });
  });
  it('ping every 2 s and the CLI defaults match the usage block', () => {
    // read as text: online-client-parts is not on the no-dom-imports-in-tests allowlist
    expect(read('src/game/net/ws/online-client-parts.ts')).toContain('export const PING_MS = 2000;');
    const cli = read('tools/online-measure.ts');
    expect(cli).toContain("ticks: { type: 'string', default: '3000' }");
    expect(cli).toContain("'batch-every': { type: 'string', default: '1' }");
    expect(cli).toContain("seed: { type: 'string', default: '11' }");
    expect(doc).toContain('[--ticks 3000] [--batch-every 1]');
    expect(doc).toContain('[--seed 11]');
  });
  it('drift: sample tables use rollback window 6, the contract default is 8', () => {
    expect(doc).toContain('rollback window 6');
    expect(doc).toContain('<contract value>');
    expect(ROLLBACK_WINDOW).toBe(8);
  });
  it('batchEvery is a real LockstepOptions field and the sample has rows 1, 2, 3', () => {
    expect(read('src/core/net/session-types.ts')).toContain('readonly batchEvery?: number;');
    const rows = [...doc.matchAll(/^\| (\d) \| [\d.]+ \| \d+ \| /gm)].map((m) => m[1]);
    expect(rows).toEqual(['1', '2', '3']);
  });
});

describe('docs/CLAUDE-SETUP.md claims', () => {
  const doc = read('docs/CLAUDE-SETUP.md');
  const agentFiles = readdirSync(resolve(root, '.claude/agents'))
    .filter((f) => f.endsWith('.md'))
    .map((f) => f.replace(/\.md$/, ''))
    .sort();
  const skillDirs = repoEntries(root, '.claude/skills');
  const agentSection = doc.split('## Agents')[1]?.split('## Skills')[0] ?? '';
  const skillSection = doc.split('## Skills')[1]?.split('## Workflow')[0] ?? '';
  it('the agent table lists exactly the agent files', () => {
    const rows = [...agentSection.matchAll(/^\| `([a-z0-9-]+)` \|/gm)].map((m) => m[1]).sort();
    expect(rows).toEqual(agentFiles);
    expect(agentFiles).toHaveLength(14);
  });
  it('each agent row model matches the file frontmatter unless it says see file', () => {
    let checked = 0;
    for (const m of agentSection.matchAll(/^\| `([a-z0-9-]+)` \| ([a-z]+(?: [a-z]+)*) \|/gm)) {
      const [, name = '', model = ''] = m;
      if (model === 'see file') continue;
      expect(read(`.claude/agents/${name}.md`), name).toMatch(new RegExp(`^model: ${model}$`, 'm'));
      checked++;
    }
    expect(checked).toBe(11);
  });
  it('the skill table lists exactly the skill folders', () => {
    const names = [...skillSection.matchAll(/^\| ((?:`\/[a-z0-9-]+`(?:, )?)+) \|/gm)].flatMap((m) =>
      [...(m[1] ?? '').matchAll(/`\/([a-z0-9-]+)`/g)].map((x) => x[1]),
    );
    expect([...names].sort()).toEqual(skillDirs);
    for (const d of skillDirs) expect(existsSync(resolve(root, `.claude/skills/${d}/SKILL.md`)), d).toBe(true);
  });
  it('only add-character is user-only', () => {
    const only = skillDirs.filter((d) => read(`.claude/skills/${d}/SKILL.md`).includes('disable-model-invocation: true'));
    expect(only).toEqual(['add-character']);
  });
  it('every .claude path named exists and the pool hook is opt-in', () => {
    const cited = paths(doc).filter((p) => p.startsWith('.claude/') && p !== '.claude/agent-pool.on');
    expect(cited.length).toBeGreaterThanOrEqual(5);
    for (const p of cited) expect(existsSync(resolve(root, p)), p).toBe(true);
    const hook = read('.claude/hooks/stop-agent-pool.sh');
    expect(hook).toContain('TTE_AGENT_POOL=1');
    expect(hook).toContain('.claude/agent-pool.on');
    expect(read('.claude/hooks/pre-tool-pc-guard.sh')).toContain('TTE_PC_GUARD:-block');
  });
  it('every pnpm script named in the doc exists', () => {
    const named = [...doc.matchAll(/`pnpm ([a-z0-9:]+)[ `]/g)].map((m) => m[1] ?? '').filter((n) => n !== 'exec');
    expect(named.length).toBeGreaterThanOrEqual(4);
    for (const n of named) expect(scripts[n], n).toBeDefined();
    expect(scripts['gate:commit']).toBeDefined();
  });
});
