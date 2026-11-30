/**
 * Online rematch frames 0x28-0x29 (docs/ONLINE-PROTOCOL.md 4c), pure encode/decode. Capability-gated: WELCOME caps bit 2.
 * With the cap clear the relay closes 4001 on 0x28, so a client must never send it then.
 */
export const REMATCH_OFFER_TYPE = 0x28;
export const REMATCH_NOTICE_TYPE = 0x29;
/** WELCOME caps bit 2 (value 4): the relay offers rematch. Bit 0 is chat, bit 1 the lobby. */
export const REMATCH_CAP_BIT = 4;
/** ERROR code: not paired with an ended match any more. Untagged (detail 0), the link stays up. */
export const REMATCH_NO_REMATCH = 0x000f;
/** The relay allows 1 REMATCH_OFFER per second per connection (ERROR 9, link stays up); a withdraw counts too. */
export const REMATCH_OFFER_MIN_GAP_MS = 1000;

export type RematchNotice = 'peerOffered' | 'peerWithdrew' | 'peerLeft';
const NOTICES: readonly RematchNotice[] = ['peerOffered', 'peerWithdrew', 'peerLeft'];

/** True when WELCOME `caps` offers rematch. */
export function rematchSupported(caps: number): boolean { return (caps & REMATCH_CAP_BIT) !== 0; }

/** REMATCH_OFFER (2 bytes): `offer` true = offer, false = withdraw. */
export function encodeRematchOffer(offer: boolean): Uint8Array { return Uint8Array.of(REMATCH_OFFER_TYPE, offer ? 1 : 0); }

/** REMATCH_NOTICE (2 bytes, event 0 to 2). `undefined` for any other length, type or event (there is no notice 3). */
export function decodeRematchNotice(b: Uint8Array): RematchNotice | undefined {
  if (b.length !== 2 || b[0] !== REMATCH_NOTICE_TYPE) return undefined;
  return NOTICES[b[1] as number];
}
