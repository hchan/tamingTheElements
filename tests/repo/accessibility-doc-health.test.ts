import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CRITICAL_AT, HURT_BELOW, healthCue } from '../../src/game/hud/bars';

const doc = readFileSync(join(__dirname, '..', '..', 'docs', 'ACCESSIBILITY.md'), 'utf8');
// announcer.ts touches the DOM, so the node typecheck of tests/repo cannot import it: read the defaults from source.
const announcerSrc = readFileSync(join(__dirname, '..', '..', 'src', 'game', 'a11y', 'announcer.ts'), 'utf8');
function ctorDefault(name: string): number {
  const m = new RegExp(`private readonly ${name} = ([0-9.]+),`).exec(announcerSrc);
  if (!m?.[1]) throw new Error(`LowHealthWatch constructor default ${name} not found`);
  return Number(m[1]);
}
const pct = (f: number): number => Math.round(f * 100);

function line(re: RegExp): string {
  const m = re.exec(doc);
  if (!m) throw new Error(`docs/ACCESSIBILITY.md no longer matches ${String(re)}`);
  return m[0];
}

describe('docs/ACCESSIBILITY.md health thresholds', () => {
  it('HUD cue text: "below N%" is HURT_BELOW and "N% and below" is CRITICAL_AT', () => {
    const cueLine = line(/^- Each side shows a text cue.*$/m);
    expect(cueLine).toContain(`(below ${String(pct(HURT_BELOW))}%)`);
    expect(cueLine).toContain(`(${String(pct(CRITICAL_AT))}% and below)`);
  });

  it('the documented example cues match healthCue', () => {
    expect(healthCue(0.4).text).toBe('40% HURT');
    expect(healthCue(0.2).text).toBe('20% LOW');
    expect(healthCue(1).text).toBe('100% OK');
  });

  it('low-health announcement: "N% or less" and "above M%" match the LowHealthWatch defaults', () => {
    const l = line(/low health \(once at \d+% or less, re-armed after recovering above \d+%\)/);
    const nums = (l.match(/\d+(?=%)/g) ?? []).map(Number);
    const crit = (nums[0] ?? -1) / 100;
    const rearm = (nums[1] ?? -1) / 100;
    expect(pct(crit)).toBe(pct(ctorDefault('criticalAt')));
    expect(pct(rearm)).toBe(pct(ctorDefault('rearmAbove')));
    expect(pct(crit)).toBe(pct(CRITICAL_AT));
  });
});
