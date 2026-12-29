import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8');

describe('docs/design/delayed-hyper.md claims', () => {
  const doc = read('docs/design/delayed-hyper.md');
  const data = read('src/core/data/arcade-delayed-hyper.ts');

  it('cites no version.ts line number (it drifts)', () => {
    expect(doc).not.toMatch(/version\.ts:\d+/);
  });

  it('the enable flag is true (S7, SIM_VERSION 174)', () => {
    expect(data).toMatch(/export const DELAYED_HYPER_ENABLED = true;/);
  });

  it('does not call the live feature dark above the build record, and prices a link at one bar', () => {
    const head = doc.slice(0, doc.indexOf('## Context'));
    expect(head).not.toMatch(/data slice dark|\*\*Dark\.\*\*|Nothing in `src\/core\/sim` imports|level cost,/);
    expect(head).toContain('`DELAYED_HYPER_COST` = 1 bar (`SUPER_COST`)');
    expect(data).toMatch(/export const DELAYED_HYPER_COST = SUPER_COST;/);
  });

  it('the window is 50 ticks', () => {
    expect(data).toMatch(/export const DELAYED_HYPER_WINDOW_TICKS = 50;/);
  });

  it('super.ts is wired to the delayed-hyper chain (S3)', () => {
    const imports = read('src/core/sim/systems/arcade/super.ts')
      .split('\n')
      .filter((l) => /^\s*(import|export)\b.*from\b/.test(l));
    expect(imports.filter((l) => /delayed-hyper/.test(l)).length).toBeGreaterThan(0);
    expect(read('src/core/sim/systems/arcade/super.ts')).toMatch(/DELAYED_HYPER_ENABLED/);
  });
});
