import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Every doc that talks about the gate cadence must link the canonical section
// and must not restate a conflicting "every 30 min" gate cadence.
const LINK = 'OPTIMISTIC-CI.md#cadence';
const ALWAYS_LINK = ['CLAUDE.md', 'docs/TESTING.md', '.claude/rules/gpu-pc.md', 'docs/PROCESS-FLOW.md'];
const ALL_DOCS = [...ALWAYS_LINK, '.claude/rules/coordinator-loop.md', '.claude/agents/wp-implementer.md'];
const CONFLICT = /every\s+(~|about )?30\s*min(ute)?s?|~\s?30\s*min/i;
const MENTIONS = /\bhourly\b|\bcadence\b/i;

describe('cadence docs stay consistent with OPTIMISTIC-CI.md#cadence', () => {
  for (const file of ALL_DOCS) {
    const text = readFileSync(file, 'utf8');
    it(`${file} restates no 30 minute gate cadence`, () => {
      expect(text, `${file} restates a conflicting cadence`).not.toMatch(CONFLICT);
    });
    it(`${file} links the cadence anchor when it mentions the cadence`, () => {
      if (MENTIONS.test(text)) expect(text, `${file} mentions cadence without a link`).toContain(LINK);
    });
  }
  for (const file of ALWAYS_LINK) {
    it(`${file} links ${LINK}`, () => {
      expect(readFileSync(file, 'utf8')).toContain(LINK);
    });
  }
});
