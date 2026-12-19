import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as root } from './helpers/repo-root';

const doc = readFileSync(resolve(root, 'docs/ART-REFERENCES.md'), 'utf8');

// docs/ART-REFERENCES.md kept recommending work that already landed and symbols pax.py no longer has.
describe('docs/ART-REFERENCES.md', () => {
  it('names no pax.py constants that pax.py lacks', () => {
    const pax = readFileSync(resolve(root, 'tools/assets/rig-gen/pax.py'), 'utf8');
    const rec = doc.slice(doc.indexOf('1. **Pax (`tools/assets/rig-gen/pax.py`)'), doc.indexOf('4. **Curomo'));
    const consts = [...new Set(rec.match(/\b[A-Z][A-Z_]{2,}\b/g) ?? [])];
    expect(consts.filter((c) => !pax.includes(c))).toEqual([]);
  });

  it('does not ask for the shared palette helper or contrast script that exist', () => {
    expect(existsSync(resolve(root, 'tools/assets/rig-gen/palette.py'))).toBe(true);
    expect(existsSync(resolve(root, 'tools/assets/rig-gen/contrast-check.py'))).toBe(true);
    expect(doc).not.toMatch(/Add one `palette\.py`/);
    expect(doc).not.toMatch(/Share the\s+ramp function in a common helper/);
  });

  it('every backticked tools/ or public/ path exists', () => {
    const found = doc.match(/`(?:tools|public)\/[\w./-]+`/g) ?? [];
    const paths = [...new Set(found)].map((m) => m.slice(1, -1).replace(/\/$/, ''));
    expect(paths.filter((p) => !existsSync(resolve(root, p)))).toEqual([]);
  });
});
