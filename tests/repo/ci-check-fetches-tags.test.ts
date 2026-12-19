import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const ci = readFileSync('.github/workflows/ci.yml', 'utf8');

// tests/repo reads the legacy-crafty-1.0 tag (legacy-archive-doc-claims, docs-claims-batch-10-1218); a default shallow
// checkout has no tags, which turned the CI check job red on 2026-12-18/19 and blocked the Pages deploy.
describe('ci.yml check job sees the legacy tag', () => {
  it('checks out full history (tags included) in the check job', () => {
    const check = ci.slice(ci.indexOf('\n  check:\n'), ci.indexOf('\n  coverage:\n'));
    expect(check).toMatch(/uses: actions\/checkout@[0-9a-f]+[^\n]*\n\s+with:\n(\s+[a-z-]+: .*\n)*?\s+fetch-depth: 0/);
  });
});
