import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';

const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const doc = read('docs/adr/0017-dependency-cruiser-eslint-boundaries.md');
const cruiser = read('.dependency-cruiser.cjs');
const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string>; devDependencies: Record<string, string> };

describe('ADR-0017 dependency-cruiser + ESLint boundaries', () => {
  it('is accepted and names both tools', () => {
    expect(doc).toContain('Status: accepted');
    expect(doc).toContain('dependency-cruiser');
    expect(doc).toContain('ESLint');
  });

  it('the cruiser config exists, cites ADR 0017 and the depcruise script uses it', () => {
    expect(existsSync(resolve(root, '.dependency-cruiser.cjs'))).toBe(true);
    expect(cruiser).toContain('ADR 0017');
    expect(pkg.scripts.depcruise).toBe('depcruise src --config .dependency-cruiser.cjs');
    expect(pkg.devDependencies).toHaveProperty('dependency-cruiser');
  });

  it('core, game and ui layer rules exist as errors', () => {
    for (const name of ['core-is-pure', 'ui-layering', 'game-layering']) {
      expect(cruiser).toMatch(new RegExp(`name: '${name}',\\s+severity: 'error'`));
    }
  });

  it('ESLint bans Date and Math.random in core', () => {
    const lint = read('eslint.config.js');
    expect(lint).toContain('Date.now is banned in src/core');
    expect(lint).toContain('new Date is banned in src/core');
    expect(lint).toContain("'random'");
  });

  it('both run in CI', () => {
    const ci = read('.github/workflows/ci.yml');
    expect(ci).toContain('corepack pnpm lint');
    expect(ci).toContain('corepack pnpm depcruise');
  });
});
