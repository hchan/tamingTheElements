import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PRECHECK_FAILING_MAX, PRECHECK_TAIL_LINES, PRECHECK_TIMEOUT_MS } from '../../tools/ci/nightly-precheck';

const read = (p: string): string => readFileSync(p, 'utf8');
const testing = read('docs/TESTING.md');
const flow = read('docs/PROCESS-FLOW.md');

const minutes = PRECHECK_TIMEOUT_MS / 60_000;
const checks: { name: string; text: string; phrase: string }[] = [
  { name: 'TESTING.md tail lines', text: testing, phrase: `last ${String(PRECHECK_TAIL_LINES)} output lines` },
  { name: 'TESTING.md timeout', text: testing, phrase: `${String(minutes)} min cap` },
  { name: 'TESTING.md failing max', text: testing, phrase: `at most ${String(PRECHECK_FAILING_MAX)})` },
  { name: 'PROCESS-FLOW.md timeout', text: flow, phrase: `${String(minutes)} min cap` },
];

describe('23:00 precheck numbers quoted in docs match tools/ci/nightly-precheck.ts', () => {
  for (const c of checks) {
    it(`${c.name}: "${c.phrase}"`, () => {
      expect(c.text).toContain(c.phrase);
    });
  }

  it('negative: an edited doc phrase is detected', () => {
    const edited = testing.replace(`last ${String(PRECHECK_TAIL_LINES)} output lines`, `last ${String(PRECHECK_TAIL_LINES + 1)} output lines`);
    expect(edited).not.toContain(`last ${String(PRECHECK_TAIL_LINES)} output lines`);
  });
});
