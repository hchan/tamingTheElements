import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(process.cwd(), 'src');

const KIT_SPEC = /(test-?kit|memory-store-kit|online-quick-kit)(\.ts)?$/;
const TESTING_SPEC = /src\/testing\/|\.\.\/testing\//;
const KIT_FILE = /(-kit|test-?kit)\.ts$/; // any *-kit.ts / *testkit.ts file is test or sim-support infrastructure itself
const TEST_FILE = /\.(test|spec)\.ts$/;
const SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(?\s*)(['"])([^'"\n]+)\1/g;

// online-quick-kit.ts imports src/testing/net fakes; it is a kit by role (only *.test.ts files import it), so KIT_FILE skips it.

export function badSpecifiers(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(SPECIFIER)) {
    const spec = m[2] as string;
    if (KIT_SPEC.test(spec) || TESTING_SPEC.test(spec)) out.push(spec);
  }
  return out;
}

function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (p.endsWith('.ts')) out.push(p);
  }
  return out;
}

describe('production code does not import test kits', () => {
  it('flags kit and src/testing specifiers (self-check)', () => {
    expect(badSpecifiers(`import { x } from './foo-testkit';`)).toEqual(['./foo-testkit']);
    expect(badSpecifiers(`import { y } from "../a/memory-store-kit";`)).toEqual(['../a/memory-store-kit']);
    expect(badSpecifiers(`import { R } from '../../testing/net/fake-relay';`)).toEqual(['../../testing/net/fake-relay']);
    expect(badSpecifiers(`const m = await import('./online-quick-kit.ts');`)).toEqual(['./online-quick-kit.ts']);
    expect(badSpecifiers(`import { z } from './flow';`)).toEqual([]);
  });

  it('no non-test src file imports a kit or src/testing', () => {
    const hits: string[] = [];
    for (const file of walk(SRC)) {
      const rel = relative(process.cwd(), file);
      if (TEST_FILE.test(rel) || KIT_FILE.test(rel) || rel.startsWith('src/testing/')) continue;
      for (const spec of badSpecifiers(readFileSync(file, 'utf8'))) hits.push(`${rel} imports ${spec}`);
    }
    expect(hits).toEqual([]);
  });
});
