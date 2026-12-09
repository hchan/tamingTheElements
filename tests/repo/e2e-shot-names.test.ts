import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { namedShots, writeNamedShots } from '../../tools/ci/e2e-shot-names';

describe('PC e2e named screenshots', () => {
  let dir: string;
  beforeEach(() => {
    mkdirSync('.scratch', { recursive: true });
    dir = resolve(mkdtempSync(join('.scratch', 'shotnames-')));
    mkdirSync(join(dir, 'report', 'data'), { recursive: true });
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('maps a hash-named report/data PNG back to a readable name via results.json', () => {
    const png = Buffer.from('fake-png');
    const hash = createHash('sha1').update(png).digest('hex');
    writeFileSync(join(dir, 'report', 'data', `${hash}.png`), png);
    const att = { name: 'Own Fire', contentType: 'image/png', body: png.toString('base64') };
    const results = { suites: [{ suites: [{ specs: [{ file: 'a/fire.spec.ts', title: 'shows fire', tests: [{ results: [{ attachments: [att, { name: 'trace', contentType: 'application/zip' }] }] }] }] }] }] };
    writeFileSync(join(dir, 'results.json'), JSON.stringify(results));
    expect(namedShots(dir).map((s) => s.name)).toEqual(['a-fire-spec-shows-fire-own-fire.png']);
    expect(writeNamedShots(dir)).toEqual(['a-fire-spec-shows-fire-own-fire.png']);
    expect(existsSync(join(dir, 'shots-named', 'a-fire-spec-shows-fire-own-fire.png'))).toBe(true);
    expect(readdirSync(join(dir, 'shots-named'))).toHaveLength(1);
  });

  it('returns nothing without results.json', () => {
    expect(writeNamedShots(dir)).toEqual([]);
  });

  it.each(['{', 'null', '{"suites":{}}', '{"suites":[{"specs":{}}]}', '{"suites":[null,{"specs":[{"tests":{}}]}]}'])('tolerates torn or wrong-shape results.json %s', (text) => {
    writeFileSync(join(dir, 'results.json'), text);
    expect(namedShots(dir)).toEqual([]);
    expect(writeNamedShots(dir)).toEqual([]);
  });
});
