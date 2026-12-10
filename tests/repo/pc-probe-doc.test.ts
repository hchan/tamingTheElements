import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PROBE_BACKOFF_MS, PROBE_TOTAL_MS } from '../../tools/ci/pc-probe';

const doc = readFileSync(resolve(__dirname, '../../docs/TESTING.md'), 'utf8');

describe('docs/TESTING.md pins the pc:probe backoff and budget', () => {
  it('names the try offsets from PROBE_BACKOFF_MS', () => {
    const secs = PROBE_BACKOFF_MS.map((ms) => ms / 1000);
    const head = secs.slice(0, -1).join(', ');
    const last = String(secs[secs.length - 1]);
    expect(doc).toContain(`${String(PROBE_BACKOFF_MS.length)} ssh tries at ${head} and ${last} s`);
  });

  it('names the total budget from PROBE_TOTAL_MS', () => {
    expect(doc).toContain(`${String(PROBE_TOTAL_MS / 1000)} s budget`);
  });
});
