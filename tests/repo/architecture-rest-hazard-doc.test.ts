import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { REST_HEAL_PM } from '../../src/core/data/arcade';
import { HAZARD_EARTH_WARN_TICKS, HAZARD_WARN_TICKS } from '../../src/core/data/arcade-traps';

const TICKS_PER_SECOND = 50;
const arch = readFileSync('docs/ARCHITECTURE.md', 'utf8');
const det = readFileSync('docs/DETERMINISM.md', 'utf8');

describe('ARCHITECTURE/DETERMINISM rest heal and hazard warning text', () => {
  it('states the rest heal as REST_HEAL_PM per mille', () => {
    const pct = String(REST_HEAL_PM / 10);
    expect(arch).toContain(`${pct}% of max HP every 10 game ticks`);
    expect(det).toContain(`\`maxHp * REST_HEAL_PM / 1000\` (${String(REST_HEAL_PM)})`);
    expect(arch).not.toContain('1% of max HP');
    expect(det).not.toContain('`maxHp * 10 / 1000`');
  });

  it('states the hazard warning seconds, earth longer', () => {
    const base = HAZARD_WARN_TICKS / TICKS_PER_SECOND;
    const earth = HAZARD_EARTH_WARN_TICKS / TICKS_PER_SECOND;
    expect(arch).toContain(`a ${String(base)} s (earth ${String(earth)} s) warning`);
    expect(arch).not.toContain('a 1 s warning');
  });
});
