import { describe, expect, it } from 'vitest';
import { DOCS_ONLY_ENV, DOCS_ONLY_REASON } from '../../tools/ci/gate-docs-only';

describe('gate-docs-only constants', () => {
  it('pins the env var name', () => {
    expect(DOCS_ONLY_ENV).toBe('TTE_GATE_FAST_DOCS_ONLY');
  });
  it('the reason names docs-only and that no cpu slot is taken', () => {
    expect(DOCS_ONLY_REASON.startsWith('gate:fast: docs-only')).toBe(true);
    expect(DOCS_ONLY_REASON).toContain('no cpu slot');
  });
});
