import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CtlError, PROTO, parseReply, userToken } from '../../tools/gpu-queue/client';

const raw = (s: string, code = 0) => ({ code, stdout: Buffer.from(s, 'utf8') });

describe('parseReply', () => {
  it('returns the last JSON line, ignoring non-JSON noise', () => {
    const r = parseReply(raw(`banner\n{"proto":${String(PROTO)},"a":1}\nnoise\n{"proto":${String(PROTO)},"a":2}\n`));
    expect(r['a']).toBe(2);
  });

  it('throws CtlError on an empty reply', () => {
    expect(() => parseReply(raw('no json here\n'))).toThrow(CtlError);
  });

  it('throws CtlError code 97 on a protocol mismatch', () => {
    try {
      parseReply(raw(`{"proto":${String(PROTO + 1)}}`));
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(CtlError);
      expect((e as CtlError).code).toBe(97);
    }
  });
});

describe('userToken', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tte-token-'));

  it('prefers the trimmed env token', () => {
    expect(userToken({ TTE_JOBS_TOKEN: '  abc \n', TTE_JOBS_CONFIG_DIR: dir })).toBe('abc');
  });

  it('falls back to the token file, trimmed', () => {
    writeFileSync(join(dir, 'token'), 'filetok\n');
    expect(userToken({ TTE_JOBS_CONFIG_DIR: dir })).toBe('filetok');
  });

  it('returns undefined when the file is missing or blank', () => {
    expect(userToken({ TTE_JOBS_CONFIG_DIR: join(dir, 'nope') })).toBeUndefined();
    writeFileSync(join(dir, 'token'), '  \n');
    expect(userToken({ TTE_JOBS_CONFIG_DIR: dir })).toBeUndefined();
  });
});
