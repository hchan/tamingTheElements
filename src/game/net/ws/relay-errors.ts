/** Relay ERROR codes, one named constant per row of docs/ONLINE-PROTOCOL.md section 7 (0x0001..0x000F). Close codes (1000, 4003, 4011) live in close-failure.ts. */
export const ERR_BAD_FRAME = 0x0001;
export const ERR_TOO_BIG = 0x0002;
export const ERR_VERSION_MISMATCH = 0x0003;
export const ERR_TICKET_INVALID = 0x0004;
export const ERR_BUSY = 0x0005;
export const ERR_NO_ROOM = 0x0006;
export const ERR_FULL = 0x0007;
export const ERR_FULL_HOUSE = 0x0008;
export const ERR_RATE_LIMITED = 0x0009;
export const ERR_SIM_MISMATCH = 0x000a;
export const ERR_RESTING = 0x000b;
export const ERR_INTERNAL = 0x000c;
export const ERR_CHAT_LIMIT = 0x000d;
export const ERR_CHAT_UNDELIVERED = 0x000e;
export const ERR_NO_REMATCH = 0x000f;
