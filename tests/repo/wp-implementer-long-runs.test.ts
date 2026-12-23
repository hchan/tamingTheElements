// Pins the long-run additions to the wp-implementer `Long runs:` line (agent-foreground-long-runs-1223).
// The base phrases (FOREGROUND, no timeout wrapper, pending run, notification) live in builder-no-pending-bg-runs.test.ts.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const text = readFileSync('.claude/agents/wp-implementer.md', 'utf8');
const at = text.indexOf('Long runs:');
const rule = at < 0 ? '' : text.slice(at, text.indexOf('\n', at));

describe('wp-implementer long-run rule (agent-foreground-long-runs-1223)', () => {
  it('says the Bash tool backgrounds calls over about 180 s and to use run_in_background', () => {
    expect(rule).toContain('over about 180 s');
    expect(rule).toContain('`run_in_background`');
  });
  it('forbids wait-until helpers, polling loops and sleep to watch a background run', () => {
    expect(rule).toContain('never start a `wait-until` helper, a polling loop or a `sleep`');
  });
});
