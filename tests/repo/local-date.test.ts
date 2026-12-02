import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { localDate } from '../../tools/ci/local-date';
import { writeIdea } from '../../tools/ci/red-notices';

const oldTz = process.env.TZ;
afterEach(() => {
  if (oldTz === undefined) delete process.env.TZ;
  else process.env.TZ = oldTz;
});

describe('idea date stamps use the local calendar day', () => {
  it('2026-12-02T03:00Z is 2026-12-01 in America/Los_Angeles', () => {
    process.env.TZ = 'America/Los_Angeles';
    expect(localDate(new Date('2026-12-02T03:00:00Z'))).toBe('2026-12-01');
  });

  it('red-notices writeIdea stamps the local date', () => {
    process.env.TZ = 'America/Los_Angeles';
    const scratch = resolve(__dirname, '../../.scratch');
    mkdirSync(scratch, { recursive: true });
    const dir = mkdtempSync(join(scratch, 'localdate-'));
    try {
      const file = writeIdea({ id: 'rn1', at: '2026-12-02T03:00:00Z', sha: 'abc1234', failed: [], acked: false, redmain: false }, dir, new Date('2026-12-02T03:00:00Z'));
      expect(readFileSync(file, 'utf8')).toContain('added: 2026-12-01\n');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
