import { describe, expect, it } from 'vitest';
import { REMATCH_CAP_BIT, decodeRematchNotice, encodeRematchOffer, rematchSupported } from './rematch-protocol';

describe('rematch protocol', () => {
  it('offer and withdraw are two bytes', () => {
    expect([...encodeRematchOffer(true)]).toEqual([0x28, 1]);
    expect([...encodeRematchOffer(false)]).toEqual([0x28, 0]);
  });
  it('notices 0 to 2 decode; notice 3, wrong type and wrong length do not', () => {
    expect(decodeRematchNotice(Uint8Array.of(0x29, 0))).toBe('peerOffered');
    expect(decodeRematchNotice(Uint8Array.of(0x29, 1))).toBe('peerWithdrew');
    expect(decodeRematchNotice(Uint8Array.of(0x29, 2))).toBe('peerLeft');
    expect(decodeRematchNotice(Uint8Array.of(0x29, 3))).toBeUndefined();
    expect(decodeRematchNotice(Uint8Array.of(0x28, 0))).toBeUndefined();
    expect(decodeRematchNotice(Uint8Array.of(0x29))).toBeUndefined();
    expect(decodeRematchNotice(Uint8Array.of(0x29, 0, 0))).toBeUndefined();
  });
  it('caps bit 2 only', () => {
    expect(REMATCH_CAP_BIT).toBe(4);
    expect(rematchSupported(4)).toBe(true);
    expect(rematchSupported(7)).toBe(true);
    expect(rematchSupported(3)).toBe(false);
    expect(rematchSupported(0)).toBe(false);
  });
});
