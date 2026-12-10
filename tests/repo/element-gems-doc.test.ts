import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { GEMS_PER_ROUND, GEM_BUFF_TICKS, GEM_POWERUPS, GIANT_HURTBOX_CAP_PM, GIANT_SCALE_PM } from '../../src/game/app/gem-powerups';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const DOC = readFileSync(`${ROOT}docs/design/element-gems.md`, 'utf8');

/** Number captured by `re` in the doc text, or NaN. */
function docNumber(doc: string, re: RegExp): number {
  const m = re.exec(doc);
  return m ? Number(m[1]) : Number.NaN;
}

/** Power-up names per element from the doc's Power-ups table (cell text before any parenthesis). */
function docPowerups(doc: string): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const section = doc.split(/^## Power-ups.*$/m)[1]?.split(/^## /m)[0] ?? '';
  for (const row of section.matchAll(/^\|\s*(Fire|Water|Earth|Air)\s*\|(.+)\|\s*$/gm)) {
    out[(row[1] as string).toLowerCase()] = (row[2] as string).split('|').map((c) => c.replace(/\(.*$/, '').trim());
  }
  return out;
}

describe('element-gems design doc matches gem-powerups.ts', () => {
  it('buff duration, gem count and Giant scale numbers agree', () => {
    expect(docNumber(DOC, /Duration \| (\d+) ticks/)).toBe(GEM_BUFF_TICKS);
    expect(docNumber(DOC, /\| Count \| (\d+) gems per round/)).toBe(GEMS_PER_ROUND);
    expect(docNumber(DOC, /`scalePm` (\d+)/)).toBe(GIANT_SCALE_PM);
    expect(docNumber(DOC, /hurtbox by at most (\d+) pm/)).toBe(GIANT_HURTBOX_CAP_PM);
  });

  it('the doc power-up names match GEM_POWERUPS per element and slot', () => {
    const doc = docPowerups(DOC);
    expect(Object.keys(doc).sort()).toEqual(Object.keys(GEM_POWERUPS).sort());
    for (const [el, list] of Object.entries(GEM_POWERUPS)) {
      expect(doc[el], el).toEqual(list.map((p) => p.name));
    }
  });

  it('power-up ids are element-prefixed and unique', () => {
    const ids = Object.entries(GEM_POWERUPS).flatMap(([el, list]) => list.map((p) => ({ el, id: p.id })));
    expect(new Set(ids.map((i) => i.id)).size).toBe(ids.length);
    for (const { el, id } of ids) expect(id.startsWith(`${el}-`), id).toBe(true);
  });

  it('a changed number or name in the doc is detected', () => {
    expect(docNumber(DOC.replace('600 ticks', '601 ticks'), /Duration \| (\d+) ticks/)).not.toBe(GEM_BUFF_TICKS);
    expect(docPowerups(DOC.replace('Stone skin', 'Stone hide')).earth).not.toEqual(GEM_POWERUPS.earth?.map((p) => p.name));
  });
});
