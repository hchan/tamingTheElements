import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { PENDING_FRESH_MIN } from '../../tools/ci/pc-job';
import { repoRoot as ROOT } from './helpers/repo-root';
const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8');

describe('.claude rules and skills match the code they quote', () => {
  it('gpu-pc.md quotes the gate-pending marker age from pc-job.ts', () => {
    expect(read('.claude/rules/gpu-pc.md')).toContain(`(up to ${String(PENDING_FRESH_MIN)} min)`);
  });

  it('gpu-pc.md exit codes appear in the jobs.ts header', () => {
    const rule = read('.claude/rules/gpu-pc.md');
    const src = read('tools/gpu-queue/jobs.ts');
    for (const code of ['77', '78', '93', '94', '97', '6']) {
      expect(rule).toContain(code);
      expect(src).toMatch(new RegExp(`\\b${code}\\b`));
    }
  });

  it('the gate-commits skill names only flags pc-greens.ts accepts', () => {
    const skill = read('.claude/skills/list-table-of-last-gate-commits/SKILL.md');
    const src = read('tools/ci/pc-greens.ts');
    for (const flag of new Set(skill.match(/--[a-z][a-z-]+/g) ?? [])) expect(src).toContain(flag);
  });
});
