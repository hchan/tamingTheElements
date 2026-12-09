import { describe, expect, it } from 'vitest';
import { waitExit } from '../../tools/gpu-queue/jobs';
import { CtlError, KNOWN_STATES, UNKNOWN_STATE_POLLS, finalExit, nextOffset, unknownStreak, parseReply, PROTO, tokenLine, type Ctx } from '../../tools/gpu-queue/client';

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

  it('finalExit: a failed job without a numeric rc is lost (93), not red (1)', () => {
    expect(finalExit('failed', undefined)).toBe(93);
    expect(finalExit('failed', null)).toBe(93);
    expect(finalExit('failed', 1)).toBe(1);
    expect(finalExit('done', undefined)).toBe(0);
    expect(finalExit('lost', 0)).toBe(93);
    expect(finalExit('cancelled', undefined)).toBe(130);
  });

  it('gpu:wait exit: failed without rc is 93, failed with rc keeps it, never 0', () => {
    expect(waitExit('failed', undefined)).toBe(93);
    expect(waitExit('failed', 1)).toBe(1);
    expect(waitExit('failed', 0)).toBe(1);
    expect(waitExit('done', undefined)).toBe(0);
    expect(waitExit('lost', undefined)).toBe(93);
    expect(waitExit('cancelled', undefined)).toBe(130);
  });
});

describe('nextOffset', () => {
  it('accepts an integer at or past prev', () => {
    expect(nextOffset(7, 3)).toBe(7);
    expect(nextOffset(3, 3)).toBe(3);
  });
  it('keeps prev for a string, NaN, negative, fractional, missing or backwards value', () => {
    for (const bad of ['9', Number.NaN, -1, 1.5, undefined, null, 2, Infinity]) expect(nextOffset(bad, 3)).toBe(3);
  });
});

describe('unknownStreak', () => {
  it('counts consecutive unrecognised states and resets on a known one', () => {
    let n = 0;
    n = unknownStreak('unknown', n);
    n = unknownStreak('undefined', n);
    expect(n).toBe(2);
    expect(unknownStreak('running', n)).toBe(0);
  });
  it('treats queued, running, cancelling and every final state as known', () => {
    for (const s of ['queued', 'running', 'cancelling', 'done', 'failed', 'cancelled', 'lost']) expect(KNOWN_STATES.has(s)).toBe(true);
    expect(UNKNOWN_STATE_POLLS).toBeGreaterThan(1);
  });
});
