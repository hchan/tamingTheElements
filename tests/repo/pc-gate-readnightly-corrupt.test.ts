import { describe, expect, it } from 'vitest';
import { NIGHTLY_CORRUPT_MAX_AGE_MS, readNightly, type NightlyIo } from '../../tools/ci/pc-gate';

const NOW = 1_800_000_000_000;
function io(content: string | null, ageMs = 0): { io: NightlyIo; warns: string[] } {
  const warns: string[] = [];
  return {
    warns,
    io: {
      read: () => { if (content === null) throw Object.assign(new Error('no such file'), { code: 'ENOENT' }); return content; },
      mtimeMs: () => NOW - ageMs,
      now: () => NOW,
      warn: (s) => warns.push(s),
    },
  };
}

describe('readNightly corrupt status', () => {
  it('missing file is idle and silent', () => {
    const t = io(null);
    expect(readNightly('/d', t.io)).toBe('idle');
    expect(t.warns).toEqual([]);
  });
  it('corrupt and fresh is pending with one warning naming the file', () => {
    const t = io('{"state":"pend', 60_000);
    expect(readNightly('/d', t.io)).toBe('pending');
    expect(t.warns).toHaveLength(1);
    expect(t.warns[0]).toContain('nightly-status.json');
  });
  it('corrupt and older than 12 h is idle with a warning', () => {
    const t = io('garbage', NIGHTLY_CORRUPT_MAX_AGE_MS + 1);
    expect(readNightly('/d', t.io)).toBe('idle');
    expect(t.warns).toHaveLength(1);
  });
  it('valid files are unchanged and silent', () => {
    const p = io('{"state":"pending"}');
    expect(readNightly('/d', p.io)).toBe('pending');
    const i = io('{"state":"done"}');
    expect(readNightly('/d', i.io)).toBe('idle');
    expect(p.warns.concat(i.warns)).toEqual([]);
  });
});
