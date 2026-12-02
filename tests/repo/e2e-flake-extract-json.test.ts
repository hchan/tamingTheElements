import { describe, expect, it } from 'vitest';
import { extractJson } from '../../tools/ci/e2e-flake';

describe('extractJson', () => {
  it('returns text unchanged when it starts with { after whitespace', () => {
    const text = '  \n{\n  "suites": []\n}\n';
    expect(extractJson(text)).toBe(text);
  });

  it('skips log noise before a { on its own line', () => {
    const json = '{\n  "suites": []\n}\n';
    const noisy = `Running 3 tests\n  ok 1 spec {inline}\n${json}`;
    expect(extractJson(noisy)).toBe(json);
  });

  it('returns text unchanged when there is no JSON', () => {
    const text = 'Running 3 tests\n  ok 1 spec\n';
    expect(extractJson(text)).toBe(text);
  });
});
