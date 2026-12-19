import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const adrFiles = readdirSync(join(root, 'docs/adr'));

describe('tools/assets ADR citations (1218cj)', () => {
  it('every ADR-NNNN cited resolves to a docs/adr file', () => {
    const dir = join(root, 'tools/assets');
    const missing: string[] = [];
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.ts'))) {
      const text = readFileSync(join(dir, f), 'utf8');
      for (const m of text.matchAll(/ADR-(\d{4})/g)) {
        const num = m[1] ?? '';
        if (!adrFiles.some((a) => a.startsWith(`${num}-`))) missing.push(`${f}: ADR-${num}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
