import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderTrace, TRACE_PATH } from '../../tools/gen/gen-frame-trace';

describe('training frame trace table', () => {
  it('matches a fresh headless measurement (regenerate: pnpm exec tsx tools/gen/gen-frame-trace.ts)', () => {
    expect(readFileSync(TRACE_PATH, 'utf8')).toBe(renderTrace());
  });
});
