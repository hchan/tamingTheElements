import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildSpec, pickLane } from '../../tools/ci/e2e-route';
import { P } from './e2e-route-testkit';

const src = { sha: 'a'.repeat(40), bytes: 0 };

describe('router kind vitest-browser (pnpm test:browser on the PC)', () => {
  it('builds a vitest browser-project command with no Playwright flags, retries or frame check', () => {
    const s = buildSpec(P('vitest-browser'), 'i-1', 'short', src);
    expect(s.command).toEqual(['corepack', 'pnpm', 'exec', 'vitest', 'run', '--project', 'browser']);
    expect(s.env['TTE_E2E_RETRIES']).toBeUndefined();
    expect(s.preflight).toBe(false);
    expect(s.direct).toBeFalsy();
  });
  it('passes extra args (a test file) through to vitest', () => {
    expect(buildSpec(P('vitest-browser', 'tests/browser/determinism.browser.test.ts'), 'i-1', 'short', src).command.slice(-1)).toEqual(['tests/browser/determinism.browser.test.ts']);
  });
  it('always picks the short lane without asking Playwright to count', () => {
    const never = (): number => {
      throw new Error('count must not run');
    };
    expect(pickLane(P('vitest-browser'), never)).toBe('short');
  });
  it('lists test:browser as a PC-only job route', () => {
    const data = JSON.parse(readFileSync('tools/ci/offload-routes.json', 'utf8')) as { routes: { job: string; placement: string; fallback?: string }[] };
    const r = data.routes.find((x) => x.job === 'test:browser');
    expect(r?.placement).toBe('pc');
    expect(r?.fallback).toBeUndefined();
  });
});
