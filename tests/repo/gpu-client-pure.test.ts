import { describe, expect, it } from 'vitest';
import { CtlError, parseReply, PROTO, tokenLine, type Ctx } from '../../tools/gpu-queue/client';

const ctx = (admin?: string): Ctx => ({ token: 'tok', admin }) as unknown as Ctx;

describe('gpu-queue client pure helpers', () => {
  it('tokenLine adds the admin token only when asked and present', () => {
    expect(tokenLine(ctx('adm'))).toBe('tok');
    expect(tokenLine(ctx('adm'), true)).toBe('tok adm');
    expect(tokenLine(ctx(), true)).toBe('tok');
  });

  it('parseReply takes the last JSON line and ignores noise', () => {
    const stdout = Buffer.from(`banner\n{"proto":${String(PROTO)},"a":1}\nnoise\n{"proto":${String(PROTO)},"a":2}\n`);
    expect(parseReply({ code: 0, stdout })).toEqual({ proto: PROTO, a: 2 });
  });

  it('parseReply rejects empty output and a protocol mismatch', () => {
    expect(() => parseReply({ code: 0, stdout: Buffer.from('no json\n') })).toThrow(CtlError);
    expect(() => parseReply({ code: 0, stdout: Buffer.from('{"proto":999}\n') })).toThrow(/protocol 999/);
  });
});
