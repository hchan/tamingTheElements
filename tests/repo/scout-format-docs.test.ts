import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FIELD_KEYS } from '../../tools/ci/scout-format';

/** Rule 8.3 of coordinator-loop.md tells scouts the brief fields; they must equal the parser's FIELD_KEYS. */
describe('scout brief docs match the parser', () => {
  const rule = readFileSync('.claude/rules/coordinator-loop.md', 'utf8')
    .split('\n').find((l) => l.includes('Scouts emit briefs as')) ?? '';
  const sentence = rule.slice(rule.indexOf('Scouts emit briefs as'), rule.indexOf(' so `corepack'));

  it('lists exactly the parser field keys', () => {
    const named = [...sentence.matchAll(/`([a-z][a-z-]*):(?:check exit N)?`/g)].map((m) => m[1]);
    expect([...named].sort()).toEqual([...FIELD_KEYS].sort());
  });

  it('says the pool:check exit N line is required', () => {
    expect(sentence).toMatch(/required `pool:check exit N` line/);
  });
});
