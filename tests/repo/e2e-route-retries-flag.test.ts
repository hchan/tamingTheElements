import { describe, expect, it } from 'vitest';
import { buildSpec, parseArgs, UsageError } from '../../tools/ci/e2e-route';
import { P } from './e2e-route-testkit';

const src = { sha: 'a'.repeat(40), bytes: 0 };

describe('e2e router --retries', () => {
  it('parses 0 to 3 and refuses the rest', () => {
    expect(parseArgs(['run', '--retries', '0']).retries).toBe(0);
    expect(parseArgs(['run', '--retries', '3']).retries).toBe(3);
    expect(parseArgs(['run']).retries).toBeUndefined();
    expect(() => parseArgs(['run', '--retries', '4'])).toThrow(UsageError);
    expect(() => parseArgs(['run', '--retries'])).toThrow(UsageError);
  });
  it('short lane env: 0 with the flag, 1 without', () => {
    expect(buildSpec(P('run', '--retries', '0', 'tests/e2e/x.spec.ts'), 'j1', 'short', src).env['TTE_E2E_RETRIES']).toBe('0');
    expect(buildSpec(P('run', 'tests/e2e/x.spec.ts'), 'j2', 'short', src).env['TTE_E2E_RETRIES']).toBe('1');
  });
});
