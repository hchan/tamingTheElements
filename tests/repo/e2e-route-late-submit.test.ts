import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LATE_SUBMIT_HOUR, lateSubmitWarning } from '../../tools/ci/e2e-route';

const at = (h: number, m: number): Date => new Date(2026, 11, 9, h, m);

// idea e2e-route-late-submit-warn: warn (never refuse) when a full or flake submit may run past 23:00.
describe('lateSubmitWarning', () => {
  it('warns at 22:10 on the full lane', () => {
    expect(lateSubmitWarning('full', 'run', at(22, 10))).toMatch(/22:10.*past 23:00/);
  });
  it('warns on a flake kind', () => {
    expect(lateSubmitWarning('short', 'flake', at(22, 30))).toMatch(/past 23:00/);
  });
  it('is silent at 14:00', () => {
    expect(lateSubmitWarning('full', 'run', at(14, 0))).toBeUndefined();
  });
  it('never warns on a short lane', () => {
    expect(lateSubmitWarning('short', 'run', at(22, 50))).toBeUndefined();
  });
  it('honours the estimate and is silent once 23:00 has passed', () => {
    expect(lateSubmitWarning('full', 'run', at(22, 10), 50)).toBeUndefined();
    expect(lateSubmitWarning('full', 'run', at(23, 30))).toBeUndefined();
  });
});

describe('docs/TESTING.md late-submit note', () => {
  it('names the warning, not "no guard code"', () => {
    const doc = readFileSync('docs/TESTING.md', 'utf8');
    expect(doc).not.toContain('no guard code');
    expect(doc).toContain('lateSubmitWarning');
    expect(doc).toContain(`${String(LATE_SUBMIT_HOUR)}:00`);
  });
});
