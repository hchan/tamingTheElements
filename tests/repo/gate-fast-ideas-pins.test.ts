import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DOCS_ONLY_TESTS, IDEAS_PIN_TESTS } from '../../tools/ci/gate-docs-only';
import { IDEAS_TESTS, planSteps } from '../../tools/ci/gate-fast';

const PIN = /^(ideas-.+|docs-idea.+|known-red-ideas-exist)\.test\.ts$/;

describe('gate:fast runs every ideas and docs-link pin test', () => {
  const onDisk = readdirSync('tests/repo').filter((f) => PIN.test(f)).map((f) => `tests/repo/${f}`);

  it('the table lists every tree-reading ideas-*, docs-idea* and known-red-ideas-exist test', () => {
    expect(onDisk.filter((t) => !(IDEAS_PIN_TESTS as readonly string[]).includes(t))).toEqual([]);
  });
  it('the docs-only path runs the whole table', () => {
    for (const t of IDEAS_PIN_TESTS) expect(DOCS_ONLY_TESTS).toContain(t);
  });
  it('an ideas/ change selects the whole table by name', () => {
    const step = planSteps(['ideas/brainstorm/x.md'], 'HEAD~1', []).chain.find((s) => s.name === 'test:ideas');
    expect(step?.args).toEqual(expect.arrayContaining([...IDEAS_TESTS]));
    for (const t of ['tests/repo/docs-ideas-links.test.ts', 'tests/repo/docs-idea-paths.test.ts', 'tests/repo/ideas-queue.test.ts']) expect(step?.args).toContain(t);
  });
});
