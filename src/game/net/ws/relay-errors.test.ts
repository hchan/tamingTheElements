import { describe, expect, it } from 'vitest';
import * as E from './relay-errors';

describe('relay error codes (docs/ONLINE-PROTOCOL.md section 7)', () => {
  it('pins each value against the doc table', () => {
    expect({ ...E }).toEqual({
      ERR_BAD_FRAME: 1, ERR_TOO_BIG: 2, ERR_VERSION_MISMATCH: 3, ERR_TICKET_INVALID: 4, ERR_BUSY: 5, ERR_NO_ROOM: 6, ERR_FULL: 7,
      ERR_FULL_HOUSE: 8, ERR_RATE_LIMITED: 9, ERR_SIM_MISMATCH: 10, ERR_RESTING: 11, ERR_INTERNAL: 12, ERR_CHAT_LIMIT: 13,
      ERR_CHAT_UNDELIVERED: 14, ERR_NO_REMATCH: 15,
    });
  });
});
