import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8');

describe('docs/design/delayed-hyper.md dark claims', () => {
  const doc = read('docs/design/delayed-hyper.md');
  const data = read('src/core/data/arcade-delayed-hyper.ts');

  it('cites no version.ts line number (it drifts)', () => {
    expect(doc).not.toMatch(/version\.ts:\d+/);
  });

  it('the enable flag is false', () => {
    expect(data).toMatch(/export const DELAYED_HYPER_ENABLED = false;/);
  });

  it('the window is 50 ticks', () => {
    expect(data).toMatch(/export const DELAYED_HYPER_WINDOW_TICKS = 50;/);
  });

  it('super.ts does not import delayed-hyper', () => {
    const imports = read('src/core/sim/systems/arcade/super.ts')
      .split('\n')
      .filter((l) => /^\s*(import|export)\b.*from\b/.test(l));
    expect(imports.filter((l) => /delayed-hyper/.test(l))).toEqual([]);
  });
});
