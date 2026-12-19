import { describe, expect, it } from "vitest";
import { encodeFrame } from "./codec";
import { LoopbackSender } from "./loopback";
import { encodeText } from "./text-codec";

describe("LoopbackSender audit 1218z", () => {
  it("framesFor skips client-to-server-only frames (direction is s2c)", () => {
    const s = new LoopbackSender();
    s.send("a", encodeText(encodeFrame({ t: "ping", nonce: 5 })));
    s.send("a", encodeText(encodeFrame({ t: "pong", nonce: 6 })));
    expect(s.framesFor("a")).toEqual([{ t: "pong", nonce: 6 }]);
  });
  it("release routes each held frame to its own connection and a later listen replaces the old listener", () => {
    const s = new LoopbackSender();
    const a: string[] = [];
    const b: string[] = [];
    const a2: string[] = [];
    s.listen("a", (t) => a.push(t));
    s.listen("b", (t) => b.push(t));
    s.hold();
    s.send("a", "1");
    s.send("b", "2");
    s.release();
    expect(a).toEqual(["1"]);
    expect(b).toEqual(["2"]);
    s.listen("a", (t) => a2.push(t));
    s.send("a", "3");
    expect(a).toEqual(["1"]);
    expect(a2).toEqual(["3"]);
  });
  it("release without hold delivers nothing; held frames are still recorded in sent and clear leaves the queue alone", () => {
    const s = new LoopbackSender();
    const got: string[] = [];
    s.listen("a", (t) => got.push(t));
    s.release();
    expect(got).toEqual([]);
    s.hold();
    s.send("a", "x");
    expect(s.sent).toEqual([{ conn: "a", data: "x" }]);
    s.clear();
    s.release();
    expect(got).toEqual(["x"]);
    s.send("a", "y");
    expect(got).toEqual(["x", "y"]);
  });
});
