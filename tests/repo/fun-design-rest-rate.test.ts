import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { REST_HEAL_EVERY, REST_HEAL_PM } from '../../src/core/data/arcade';
import { repoRoot as root } from './helpers/repo-root';

const DOC = readFileSync(`${root}/docs/FUN-DESIGN.md`, 'utf8').replace(/\s+/g, ' ');
const TICK_HZ = 50;

describe('FUN-DESIGN Arcade bench recovery rate matches arcade.ts', () => {
  it('percent per interval and per second agree with REST_HEAL_PM / REST_HEAL_EVERY', () => {
    const m = /Arcade changes only the rate: ([\d.]+)% max HP every (\d+) game ticks \(([\d.]+)% per second;/.exec(DOC);
    expect(m, 'rate sentence not found').not.toBeNull();
    const pct = Number(m?.[1]);
    const every = Number(m?.[2]);
    const perSecond = Number(m?.[3]);
    expect(pct).toBeCloseTo(REST_HEAL_PM / 10, 6);
    expect(every).toBe(REST_HEAL_EVERY);
    expect(perSecond).toBeCloseTo(((REST_HEAL_PM / 10) * TICK_HZ) / REST_HEAL_EVERY, 6);
  });

  it('the constants line quotes the real REST_HEAL_PM and REST_HEAL_EVERY', () => {
    const m = /`REST_HEAL_PM` = (\d+) pm of max HP every `REST_HEAL_EVERY` = (\d+) game ticks/.exec(DOC);
    expect(m, 'constants sentence not found').not.toBeNull();
    expect(Number(m?.[1])).toBe(REST_HEAL_PM);
    expect(Number(m?.[2])).toBe(REST_HEAL_EVERY);
  });
});
