import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';

/** Concrete, checkable claims of ADR-0011 (valibot for save validation, zod rejected). */
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const adr = read('docs/adr/0011-valibot-save-validation.md');
const pkg = JSON.parse(read('package.json')) as { dependencies: Record<string, string>; devDependencies: Record<string, string> };

describe('ADR-0011 valibot save validation', () => {
  it('is accepted and names valibot and zod', () => {
    expect(adr).toMatch(/^Status: accepted$/m);
    expect(adr).toContain('valibot');
    expect(adr).toContain('zod is rejected');
  });
  it('has valibot as a runtime dependency', () => {
    expect(pkg.dependencies['valibot']).toMatch(/^\^?\d+\./);
  });
  it('does not depend on zod', () => {
    expect(pkg.dependencies['zod']).toBeUndefined();
    expect(pkg.devDependencies['zod']).toBeUndefined();
  });
  it('builds the save schema with valibot', () => {
    const schema = resolve(root, 'src/core/save/schema.ts');
    expect(existsSync(schema)).toBe(true);
    expect(readFileSync(schema, 'utf8')).toMatch(/import \* as v from 'valibot'/);
  });
  it('never imports zod in the save schema', () => {
    expect(read('src/core/save/schema.ts')).not.toMatch(/from 'zod'/);
  });
});
