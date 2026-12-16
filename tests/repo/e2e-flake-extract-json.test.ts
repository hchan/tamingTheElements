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

  it('drops trailing non-JSON text after the report', () => {
    const json = '{\n  "suites": [],\n  "note": "a } and \\" brace {"\n}';
    expect(extractJson(`${json}\n2 passed (3s)\n{ stray\n`)).toBe(json);
    expect(() => {
      JSON.parse(extractJson(`${json}\n2 passed\n`));
    }).not.toThrow();
  });

  it('handles noise before and trailing text after together', () => {
    const json = '{\n  "suites": []\n}';
    expect(extractJson(`log {x}\n${json}\ndone }\n`)).toBe(json);
  });

  it('returns text unchanged when there is no JSON', () => {
    const text = 'Running 3 tests\n  ok 1 spec\n';
    expect(extractJson(text)).toBe(text);
  });
});
