import { describe, expect, it } from 'vitest';
import {
  CLOSE_NORMAL,
  closeCodeFor,
  ErrorCode,
  FrameType,
  MAX_SETUP_BYTES,
  MAX_SETUP_FRAME,
  PROTOCOL_VERSION,
} from './constants';

describe('relay wire constants', () => {
  it('closeCodeFor is 4000 plus the low byte of the error code', () => {
    expect(closeCodeFor(ErrorCode.badFrame)).toBe(4001);
    expect(closeCodeFor(ErrorCode.internal)).toBe(4012);
    expect(closeCodeFor(0x0105)).toBe(4005);
    expect(closeCodeFor(0xff)).toBe(4255);
  });

  it('every error close code is in the 4000-4255 private range and differs from a normal close', () => {
    for (const c of Object.values(ErrorCode)) {
      const w = closeCodeFor(c);
      expect(w).toBeGreaterThanOrEqual(4000);
      expect(w).toBeLessThanOrEqual(4255);
      expect(w).not.toBe(CLOSE_NORMAL);
    }
  });

  it('frame type bytes and error codes are unique', () => {
    const types = Object.values(FrameType);
    expect(new Set(types).size).toBe(types.length);
    const errs = Object.values(ErrorCode);
    expect(new Set(errs).size).toBe(errs.length);
  });

  it('pins the protocol version and a few frozen wire values', () => {
    expect(PROTOCOL_VERSION).toBe(3);
    expect(FrameType.hello).toBe(0x01);
    expect(FrameType.error).toBe(0x7f);
    expect(ErrorCode.versionMismatch).toBe(3);
  });

  it('the setup frame cap leaves room for a header around the setup payload', () => {
    expect(MAX_SETUP_FRAME).toBeGreaterThan(MAX_SETUP_BYTES);
  });
});
