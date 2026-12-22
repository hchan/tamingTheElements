import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const scripts = (JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> }).scripts;

describe('heavy builder gates take a cpu-slot', () => {
  it.each(['gate:commit', 'check:builder'])('%s runs through cpu-slot (TTE_CPU_SLOTS, default 2)', (name) => {
    expect(scripts[name]).toMatch(/^(sh tools\/ci\/ensure-deps\.sh && )?tsx tools\/ci\/cpu-slot\.ts -- /);
  });
  // gate:fast checks the no-laptop-gates skip first, then takes the slot itself
  // (tools/ci/gate-fast-entry.ts; tests/repo/gate-fast-skip-before-slot.test.ts).
  it('gate:fast goes through gate-fast-entry, which spawns cpu-slot', () => {
    expect(scripts['gate:fast']).toBe('tsx tools/ci/gate-fast-entry.ts');
    expect(readFileSync('tools/ci/gate-fast-entry.ts', 'utf8')).toContain('tools/ci/cpu-slot.ts');
  });
  it('gate:push stays unwrapped (e2e routing has its own slots)', () => {
    expect(scripts['gate:push']).not.toContain('cpu-slot');
  });
});
