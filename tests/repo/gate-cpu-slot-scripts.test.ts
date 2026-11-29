import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const scripts = (JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> }).scripts;

describe('heavy builder gates take a cpu-slot', () => {
  it.each(['gate:fast', 'gate:commit', 'check:builder'])('%s runs through cpu-slot (TTE_CPU_SLOTS, default 2)', (name) => {
    expect(scripts[name]).toMatch(/^tsx tools\/ci\/cpu-slot\.ts -- /);
  });
  it('gate:push stays unwrapped (e2e routing has its own slots)', () => {
    expect(scripts['gate:push']).not.toContain('cpu-slot');
  });
});
