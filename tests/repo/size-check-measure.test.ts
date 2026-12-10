import { mkdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterAll, describe, expect, it } from 'vitest';
import { scratchDir } from './helpers/scratch-root';
import { measureDist, newestMtime } from '../../tools/ci/size-check';

const dirs: string[] = [];
const fresh = (): string => {
  const d = scratchDir('size-measure-');
  dirs.push(d);
  return d;
};
afterAll(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

describe('measureDist', () => {
  it('measures index.html alone when assets/ is missing', () => {
    const dist = fresh();
    const html = '<html></html>'.repeat(20);
    writeFileSync(join(dist, 'index.html'), html);
    expect(measureDist(dist)).toEqual([{ name: 'index.html', file: 'index.html', gzip: gzipSync(html, { level: 9 }).length }]);
  });

  it('lists only js/css in assets/, sorted, with hash-stripped names and gzip sizes', () => {
    const dist = fresh();
    mkdirSync(join(dist, 'assets'));
    writeFileSync(join(dist, 'index.html'), 'x');
    writeFileSync(join(dist, 'assets/zeta-ZZZZZZZZ.js'), 'z'.repeat(500));
    writeFileSync(join(dist, 'assets/index-AAAAAAAA.css'), 'a{}');
    writeFileSync(join(dist, 'assets/logo.png'), 'png');
    const out = measureDist(dist);
    expect(out.map((m) => m.file)).toEqual(['index.html', 'assets/index-AAAAAAAA.css', 'assets/zeta-ZZZZZZZZ.js']);
    expect(out.map((m) => m.name)).toEqual(['index.html', 'index.css', 'zeta']);
    expect(out[2]?.gzip).toBe(gzipSync('z'.repeat(500), { level: 9 }).length);
  });

  it('throws when index.html is missing', () => {
    expect(() => measureDist(fresh())).toThrow();
  });
});

describe('newestMtime', () => {
  it('is 0 for a missing dir and for an empty dir', () => {
    const d = fresh();
    expect(newestMtime(join(d, 'nope'))).toBe(0);
    expect(newestMtime(d)).toBe(0);
  });

  it('picks the newest mtime across nested files', () => {
    const d = fresh();
    mkdirSync(join(d, 'a/b'), { recursive: true });
    const set = (rel: string, sec: number): void => {
      writeFileSync(join(d, rel), 'x');
      utimesSync(join(d, rel), sec, sec);
    };
    set('top.ts', 1000);
    set('a/mid.ts', 2000);
    set('a/b/deep.ts', 5000);
    expect(newestMtime(d)).toBe(5000 * 1000);
    set('top.ts', 9000);
    expect(newestMtime(d)).toBe(9000 * 1000);
  });
});
