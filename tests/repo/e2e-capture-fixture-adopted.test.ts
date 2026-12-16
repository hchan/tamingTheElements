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

describe.each(['online-quick', 'online-p2-action-bar'])('%s.spec.ts console capture', (name) => {
  const src = readFileSync(resolve(ROOT, `tests/e2e/${name}.spec.ts`), 'utf8');

  it('imports test and expect from ./support/test', () => {
    expect(src).toMatch(/import\s*\{[^}]*\}\s*from\s*'\.\/support\/test'/);
    expect(src).not.toMatch(/import\s*\{[^}]*\b(test|expect)\b[^}]*\}\s*from\s*'@playwright\/test'/);
  });

  it('calls captureConsole() right after context.newPage()', () => {
    expect(src).toMatch(/await context\.newPage\(\);\s*captureConsole\(page, test\.info\(\), name\);/);
  });
});
