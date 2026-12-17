import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SAVE_SCHEMA_VERSION } from '../../src/core/save/v2';
import { repoRoot as ROOT } from './helpers/repo-root';

const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8');
const doc = read('docs/SAVE-FORMAT.md');

// DB_VERSION and BINDINGS_VERSION are deliberately un-exported, so the source text is matched.
describe('docs/SAVE-FORMAT.md constants match code', () => {
  it('IndexedDB database name and version', () => {
    const src = read('src/game/platform/storage/idb-save-store.ts');
    const name = /export const DB_NAME = '([^']+)';/.exec(src)?.[1] ?? '';
    const ver = /^const DB_VERSION = (\d+);/m.exec(src)?.[1] ?? '';
    expect(name).toBeDefined();
    expect(ver).toBeDefined();
    expect(doc).toContain(`IndexedDB database \`${name}\` (v${ver})`);
  });

  it('bindings version marker _v', () => {
    const src = read('src/game/platform/input/bindings.ts');
    const ver = /^const BINDINGS_VERSION = '([^']+)';/m.exec(src)?.[1] ?? '';
    expect(ver).toBeDefined();
    expect(doc).toContain(`\`_v: ['${ver}']\``);
  });

  it('SAVE_SCHEMA_VERSION', () => {
    expect(doc).toContain(`\`SAVE_SCHEMA_VERSION = ${String(SAVE_SCHEMA_VERSION)}\``);
  });
});
