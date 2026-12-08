import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// A broken tools/ci file must fail `tsc -b` (which check:pc runs), not only when a test happens to import it.
describe('tools/ci is typechecked', () => {
  it('tsconfig.node.json includes tools/ci/**/*.ts', () => {
    const cfg = JSON.parse(readFileSync('tsconfig.node.json', 'utf8')) as { include: string[] };
    expect(cfg.include).toContain('tools/ci/**/*.ts');
  });
});
