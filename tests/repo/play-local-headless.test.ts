import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Owner 2026-12-17: agents must never pop a visible browser. play-local.sh may only
// call `open` when OPEN_BROWSER is set explicitly.
describe('play-local.sh is headless by default', () => {
  const lines = readFileSync('tools/dev/play-local.sh', 'utf8').split('\n');
  it('every `open` call is guarded by OPEN_BROWSER', () => {
    const opens = lines.filter((l) => /(^|[;&\s])open "/.test(l));
    expect(opens.length).toBeGreaterThan(0);
    for (const l of opens) expect(l).toMatch(/\[ -n "\$\{OPEN_BROWSER:-\}" \]/);
  });
});
