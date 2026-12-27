import { describe, expect, it } from "vitest";
import { decodeFrame } from "./codec";
import {
  CLOSE_NORMAL, closeCodeFor, ErrorCode, FrameType, MAX_BATCH_FRAME, MAX_SETUP_BYTES, MAX_SETUP_FRAME,
  REORDER_LEAD_MAX, REORDER_HOLD_MAX, REORDER_SKIP_MS, DISCONNECT_GRACE_MS, RESTING_CLOSE_MS, MAX_QUEUE, MATCH_RECORD_TTL_MS,
} from "./constants";

describe("relay constants exact values (audit 1218ab)", () => {
  it("pins every frame type byte", () => {
    expect(FrameType).toEqual({
      hello: 1, welcome: 2, queueJoin: 16, queueLeave: 17, queueState: 18, roomCreate: 32, roomCreated: 33, roomJoin: 34,
      roomPeer: 35, lobbyList: 36, lobbyRows: 37, roomOpen: 38, roomLeave: 39, rematchOffer: 40, rematchNotice: 41, matchStart: 48, setup: 49, batch: 64, hash: 65, desync: 66, pause: 67, peerStatus: 68, result: 80,
      resultAck: 81, ping: 96, pong: 97, chat: 112, error: 127,
    });
  });
  it("pins every error code and its close code", () => {
    const codes = Object.values(ErrorCode);
    expect(codes).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 15]);
    expect(codes.map(closeCodeFor)).toEqual([4001, 4002, 4003, 4004, 4005, 4006, 4007, 4008, 4009, 4010, 4011, 4012, 4015]);
    expect(CLOSE_NORMAL).toBe(1000);
  });
  it("pins sizes and timing limits", () => {
    expect([MAX_SETUP_BYTES, MAX_SETUP_FRAME, MAX_BATCH_FRAME]).toEqual([401, 410, 305]);
    expect(MAX_SETUP_FRAME - MAX_SETUP_BYTES).toBe(9);
    expect([REORDER_LEAD_MAX, REORDER_HOLD_MAX, REORDER_SKIP_MS]).toEqual([512, 8, 40]);
    expect([DISCONNECT_GRACE_MS, RESTING_CLOSE_MS, MAX_QUEUE, MATCH_RECORD_TTL_MS]).toEqual([10000, 60000, 2000, 7200000]);
  });
  it("decodeFrame returns exact rejection reasons", () => {
    expect(decodeFrame(new Uint8Array(0))).toEqual({ ok: false, code: ErrorCode.badFrame, reason: "empty frame" });
    expect(decodeFrame(new Uint8Array([0xee]))).toEqual({ ok: false, code: ErrorCode.badFrame, reason: "unknown type" });
    expect(decodeFrame(new Uint8Array([FrameType.hello, 0]))).toEqual({ ok: false, code: ErrorCode.badFrame, reason: "wrong length" });
    expect(decodeFrame(new Uint8Array([FrameType.setup, 0, 0]))).toEqual({ ok: false, code: ErrorCode.badFrame, reason: "short setup" });
    expect(decodeFrame(new Uint8Array(MAX_SETUP_FRAME + 1).fill(0, 0).map((_, i) => (i === 0 ? FrameType.setup : 0)))).toEqual({ ok: false, code: ErrorCode.tooBig, reason: "frame too big" });
    expect(decodeFrame(new Uint8Array([FrameType.welcome]), "c2s")).toEqual({ ok: false, code: ErrorCode.badFrame, reason: "type not allowed in this direction" });
  });
});
