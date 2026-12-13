import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '..', '..');

describe('e2e failure-capture fixture adoption', () => {
  const src = readFileSync(resolve(ROOT, 'tests/e2e/smoke.spec.ts'), 'utf8');

  it('smoke.spec.ts imports test and expect from ./support/test', () => {
    expect(src).toMatch(/import\s*\{[^}]*\}\s*from\s*'\.\/support\/test'/);
  });

  it('smoke.spec.ts does not import from @playwright/test', () => {
    expect(src).not.toMatch(/from\s*'@playwright\/test'/);
  });
});
