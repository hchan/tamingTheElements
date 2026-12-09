import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const CSS = readFileSync('src/ui/styles/main/03-main-menu.css', 'utf8');

describe('main-menu button sub-labels keep the 14 px floor', () => {
  const rules = [...CSS.matchAll(/([^{}]*\.mainMenuList li button[^{}]*::after)\s*\{([^}]*)\}/g)];
  it('finds the sub-label rules', () => {
    expect(rules.length).toBeGreaterThanOrEqual(2);
  });
  it('every sub-label font-size is max(14px, ...)', () => {
    for (const [, sel = '', body = ''] of rules) {
      const sizes = [...body.matchAll(/font-size:\s*([^;]+);/g)].map((m) => (m[1] ?? '').trim());
      for (const s of sizes) expect(s, sel.trim()).toMatch(/^max\(14px,\s*[\d.]+em\)$/);
    }
  });
});
