import { describe, expect, it } from 'vitest';
import { chatFrameFor, chatLineIn, classifyInbound, jitteredMs, nextChatSeq, redialIsFinal, BACKOFF_MS, IDLE_GRACE_MS, MATCH_GRACE_MS } from './online-client-parts';
import { CHAT_MAX_BYTES } from './chat-rules';
import { decodeChat } from './chat-wire';
import { ERR_BAD_FRAME } from './relay-errors';

describe('timings', () => {
  it('keeps the match grace shorter than the idle grace and a 0-first ladder', () => {
    expect(MATCH_GRACE_MS).toBeLessThan(IDLE_GRACE_MS);
    expect(BACKOFF_MS[0]).toBe(0);
  });
});

describe('chat helpers', () => {
  it('wraps the u8 seq', () => {
    expect(nextChatSeq(0)).toBe(1);
    expect(nextChatSeq(255)).toBe(0);
  });
  it('encodes a valid line and refuses an over-long one', () => {
    const f = chatFrameFor(7, 3, 'hi');
    expect(f).toBeInstanceOf(Uint8Array);
    const d = f && decodeChat(f);
    expect(d?.match).toBe(7);
    expect(d?.seq).toBe(3);
    expect(chatFrameFor(7, 3, 'a'.repeat(CHAT_MAX_BYTES + 1))).toBeUndefined();
  });
  it('accepts a peer line only for the running match', () => {
    const f = chatFrameFor(7, 9, 'yo');
    expect(f && chatLineIn(f, 7)).toEqual({ seq: 9, text: 'yo' });
    expect(f && chatLineIn(f, 8)).toBeUndefined();
    expect(f && chatLineIn(f, undefined)).toBeUndefined();
  });
});

describe('classifyInbound', () => {
  it('treats undefined and unknown bytes as match traffic', () => {
    expect(classifyInbound(undefined)).toEqual({ k: 'match' });
    expect(classifyInbound(Uint8Array.of(0xee, 1, 2))).toEqual({ k: 'match' });
  });
});

describe('redialIsFinal', () => {
  it('retries network, server and bad-response failures', () => {
    expect(redialIsFinal({ kind: 'network' })).toBe(false);
    expect(redialIsFinal({ kind: 'bad-response' })).toBe(false);
    expect(redialIsFinal({ kind: 'server', code: ERR_BAD_FRAME, retryAfterSec: 0, status: 500 })).toBe(false);
  });
  it('stops on 401, update-needed and resting', () => {
    expect(redialIsFinal({ kind: 'server', code: ERR_BAD_FRAME, retryAfterSec: 0, status: 401 })).toBe(true);
    expect(redialIsFinal({ kind: 'update-needed' })).toBe(true);
    expect(redialIsFinal({ kind: 'resting', retryAfterSec: 5 })).toBe(true);
  });
});

describe('jitteredMs', () => {
  it('adds up to 25 percent', () => {
    expect(jitteredMs(1000, 0)).toBe(1000);
    expect(jitteredMs(1000, 0.5)).toBe(1125);
    expect(jitteredMs(1000, 0.999)).toBe(1250);
  });
});
