import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string): string => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

const labels = (text: string, re: RegExp): Set<string> => new Set([...text.matchAll(re)].map((m) => m[1] as string));

// docs: any dev.tte.<name> that is not the start of a template file name (dev.tte.x.plist.tmpl)
const docs = labels(read('docs/TESTING.md'), /\b(dev\.tte\.[a-z0-9]+(?:-[a-z0-9]+)*)(?![.\w-])/g);
// installer: every `label: 'dev.tte.<name>'` job definition
const installed = labels(read('tools/ci/nightly-install.ts'), /label:\s*'(dev\.tte\.[a-z0-9-]+)'/g);

describe('docs/TESTING.md LaunchAgent labels match tools/ci/nightly-install.ts', () => {
  it('finds labels on both sides', () => {
    expect(docs.size).toBeGreaterThan(3);
    expect(installed.size).toBeGreaterThan(10);
  });
  it('every label named in TESTING.md is installed', () => {
    expect([...docs].filter((l) => !installed.has(l))).toEqual([]);
  });
  it('every installed label is named in TESTING.md', () => {
    expect([...installed].filter((l) => !docs.has(l))).toEqual([]);
  });
});
