import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { scoutBriefProblems, scoutBriefWarnings } from '../../tools/ci/scout-brief-check';
import { parseScoutBriefs } from '../../tools/ci/scout-format';

const withLine = '## a-b\nfiles: x.ts\nalready-done-check: git log -S foo: none\npool:check exit 0\n';
const without = '## a-b\nfiles: x.ts\npool:check exit 0\n';

describe('already-done-check line', () => {
  it('warns when a block lacks it and accepts it when present', () => {
    expect(scoutBriefWarnings(without)).toEqual([expect.stringContaining('a-b: no already-done-check')]);
    expect(scoutBriefWarnings(withLine)).toEqual([]);
    expect(scoutBriefWarnings('## a-b\nalready-done-check:\n')).toHaveLength(1);
  });
  it('is soft: not a problem, and not a new slug as a bullet', () => {
    expect(scoutBriefProblems(without)).toEqual([]);
    expect(parseScoutBriefs('- already-done-check: x\n')).toEqual([]);
  });
  it('warns per block only', () => {
    expect(scoutBriefWarnings(`${withLine}## c-d\npool:check exit 0\n`)).toEqual([expect.stringContaining('c-d:')]);
  });
});

describe('scout-brief-check CLI', () => {
  const root = join(process.cwd(), '.scratch');
  mkdirSync(root, { recursive: true });
  const dir = mkdtempSync(join(root, 'adc-'));
  afterAll(() => { rmSync(dir, { recursive: true, force: true }); });
  it('prints WARN but does not change the exit code for a clean brief', () => {
    const f = join(dir, 'brief.md');
    writeFileSync(f, '## zz-not-a-real-slug-adc\npool:check exit 13 (new slug, no idea yet)\n');
    const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/scout-brief-check.ts', f], { encoding: 'utf8', timeout: 180_000 });
    expect(r.stdout).toContain('WARN zz-not-a-real-slug-adc');
    expect(r.status).toBe(0);
  });
});
