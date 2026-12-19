import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string): string => readFileSync(p, 'utf8');
const doc = read('docs/ART-REFERENCES.md');

describe('docs/ART-REFERENCES.md claims', () => {
  it('tool paths the doc names exist', () => {
    const paths = [...doc.matchAll(/`(tools\/[A-Za-z0-9_./-]+)`/g)].map((m) => m[1] as string);
    expect(paths.length).toBeGreaterThan(2);
    for (const p of paths) expect(existsSync(p), p).toBe(true);
    for (const p of ['tools/assets/rig-gen/pax.py', 'tools/assets/rig-gen/palette.py', 'tools/assets/rig-gen/contrast-check.py']) {
      expect(existsSync(p), p).toBe(true);
    }
  });

  it('points at the finished research idea and the licence-note doc', () => {
    expect(doc).toContain('ideas/done/free-sprite-research.md');
    expect(existsSync('ideas/done/free-sprite-research.md')).toBe(true);
    expect(doc).toContain('docs/FUN-DESIGN.md');
    expect(existsSync('docs/FUN-DESIGN.md')).toBe(true);
  });

  it('pax.py defines the GRANITE, BASALT and EMBER ramps through E.ramp', () => {
    const pax = read('tools/assets/rig-gen/pax.py');
    for (const name of ['GRANITE', 'BASALT', 'EMBER']) {
      expect(doc, `${name} in doc`).toContain(name);
      expect(pax, name).toMatch(new RegExp(`^${name} = \\[`, 'm'));
    }
    expect(pax).toContain('E.ramp(');
  });

  it('licence table covers the sources and the nothing-imported statement', () => {
    expect(doc).toContain('Nothing here was downloaded or imported');
    for (const s of ['Kenney', 'CC0 1.0', 'Liberated Pixel Cup', 'CC-BY-SA 3.0', 'Lospec', 'Patch pixelfx']) {
      expect(doc, s).toContain(s);
    }
    expect(doc).toContain('## Licence table');
    expect(doc).toContain('## Style lessons');
    expect(doc).toContain('## Recommendations');
  });

  it('keeps 11 numbered style lessons', () => {
    const lessons = doc.split('## Style lessons')[1]?.split('## Recommendations')[0] ?? '';
    const nums = [...lessons.matchAll(/^(\d+)\. \*\*/gm)].map((m) => Number(m[1]));
    expect(nums).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });
});
