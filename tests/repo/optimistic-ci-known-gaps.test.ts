import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

const doc = readFileSync(join(ROOT, 'docs/OPTIMISTIC-CI.md'), 'utf8');
const installer = readFileSync(join(ROOT, 'tools/ci/nightly-install.ts'), 'utf8');
const gaps = doc.slice(doc.indexOf('Known gaps'));

describe('OPTIMISTIC-CI Known gaps vs the installer', () => {
  it('does not claim redmain:fix is dry-run only while REDMAIN_JOB is installed', () => {
    expect(installer).toMatch(/export const REDMAIN_JOB/);
    expect(gaps).not.toMatch(/redmain:fix[^\n]*only been run with `--dry-run`/);
  });
  it('names job labels that exist in nightly-install.ts', () => {
    for (const label of gaps.match(/dev\.tte\.[a-z-]+-tick/g) ?? []) expect(installer, label).toContain(`'${label}'`);
  });
});
