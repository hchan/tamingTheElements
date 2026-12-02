import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PIN_TESTS, planSteps } from '../../tools/ci/gate-fast';

describe('gate-fast always runs the tree-wide pin tests', () => {
  it('a src-only change still runs the pin tests by name, before the changed tests', () => {
    const chain = planSteps(['src/ui/a.ts'], 'HEAD~1', []).chain;
    const pins = chain.find((s) => s.name === 'test:pins');
    expect(pins?.args).toEqual(expect.arrayContaining(['tests/repo/repo-map.test.ts', 'tests/repo/file-size.test.ts', 'tests/repo/ideas-queue.test.ts']));
    expect(chain.findIndex((s) => s.name === 'test:pins')).toBeLessThan(chain.findIndex((s) => s.name === 'test:changed'));
  });
  it('every pin test file exists', () => {
    for (const f of PIN_TESTS) expect(existsSync(f), f).toBe(true);
  });
});
