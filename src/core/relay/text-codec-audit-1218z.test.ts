import { describe, expect, it } from "vitest";
import { decodeText, encodeText } from "./text-codec";

describe("text codec audit 1218z", () => {
  it("rejects non-ASCII characters whose low 7 bits look valid, and chars just outside the alphabet", () => {
    for (const bad of ["AAAé", "AAAŁ", "AAéA", "AAA@", "AAA[", "AAA`", "AAA{", "AAA,", "AAA.", "AAA:"]) {
      expect(decodeText(bad), bad).toBeUndefined();
    }
  });
  it("accepts every alphabet edge character and decodes exact bytes", () => {
    expect(decodeText("AAAA")).toEqual(Uint8Array.of(0, 0, 0));
    expect(decodeText("////")).toEqual(Uint8Array.of(255, 255, 255));
    expect(decodeText("zZ09")).toEqual(Uint8Array.of(205, 157, 61));
    expect(decodeText("QQ==")).toEqual(Uint8Array.of(0x41));
    expect(decodeText("QUI=")).toEqual(Uint8Array.of(0x41, 0x42));
  });
  it("pads encode output by remainder and rejects pad chars in the wrong quad slot", () => {
    expect(encodeText(Uint8Array.of(0x41))).toBe("QQ==");
    expect(encodeText(Uint8Array.of(0x41, 0x42))).toBe("QUI=");
    expect(encodeText(Uint8Array.of(0x41, 0x42, 0x43))).toBe("QUJD");
    for (const bad of ["Q=AA", "QQ=A", "=QQ=", "QUI=QUI=", "====", "QQ==QQ=="]) {
      expect(decodeText(bad), bad).toBeUndefined();
    }
  });
});
