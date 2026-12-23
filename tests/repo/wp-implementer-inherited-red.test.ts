// Pins the inherited-red guard sentence and the removal of "ONE `wait-until`" in the wp-implementer agent file
// (idea coordinator-efficiency-1220c, item 4).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const text = readFileSync('.claude/agents/wp-implementer.md', 'utf8');

describe('wp-implementer inherited-red guard (coordinator-efficiency-1220c)', () => {
  it('runs the four e2e guards before editing, also from an integration branch', () => {
    const at = text.indexOf('Inherited-red check');
    const line = at < 0 ? '' : text.slice(at, text.indexOf('\n', at));
    expect(line).toContain('integration branch');
    for (const g of ['e2e-raw-waits', 'touched-specs', 'e2e-nightly-set', 'e2e-durations-sync-src-tests']) {
      expect(line).toContain(g);
    }
    expect(line).toContain('inherited red: <file:line>');
  });
  it('no longer tells builders to use ONE `wait-until`', () => {
    expect(text).not.toContain('ONE `wait-until`');
    expect(text).not.toContain('through `sh tools/ci/wait-until.sh`');
  });
});
