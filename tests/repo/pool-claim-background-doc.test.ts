import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// pool:check --claim can wait for launch pacing; a foreground Bash call times out at 120 s
// and loses the claim, so every doc that shows the command must say to run it in the background.
const files = [
  ...readdirSync('.claude/agents').filter((f) => f.endsWith('.md')).map((f) => join('.claude/agents', f)),
  ...readdirSync('.claude/rules').filter((f) => f.endsWith('.md')).map((f) => join('.claude/rules', f)),
  'docs/OPTIMISTIC-CI.md',
];

describe('pool:check --claim docs name the background run', () => {
  for (const file of files) {
    const lines = readFileSync(file, 'utf8').split('\n');
    const hits = lines.flatMap((l, i) => (/pool:check/.test(l) && /--claim/.test(l) ? [i] : []));
    if (hits.length === 0) continue;
    it(`${file} mentions run_in_background or wait-until near each --claim`, () => {
      for (const i of hits) {
        const near = lines.slice(i, i + 4).join('\n');
        expect(near, `${file}:${String(i + 1)}`).toMatch(/run_in_background|wait-until/);
      }
    });
  }
  it('covers at least the implementer agent and the coordinator rules', () => {
    expect(files).toContain('.claude/agents/wp-implementer.md');
    expect(files).toContain('.claude/rules/coordinator-loop.md');
  });
});
