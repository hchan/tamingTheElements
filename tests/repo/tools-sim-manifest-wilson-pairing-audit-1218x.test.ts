import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MANIFEST_PATH, type LegacyManifest } from "../../tools/assets/extract-legacy-manifest";
import { runPairing, wilson95 } from "../../tools/sim/run-match";

describe("legacy manifest exact counts (audit 1218x)", () => {
  const m = JSON.parse(readFileSync(MANIFEST_PATH, "utf8")) as LegacyManifest;
  it("pins map sprite, background and sound totals", () => {
    expect(Object.keys(m.mapSprites)).toHaveLength(59);
    expect(Object.keys(m.backgrounds).sort()).toEqual(["air", "earth", "fire", "risingSun", "stars", "void", "water"]);
    expect(m.sounds).toHaveLength(40);
    expect(m.sounds[0]).toEqual({ id: "adrenaline", url: "snd/adrenaline.ogg" });
  });
});

describe("wilson95 exact values (audit 1218x)", () => {
  it.each([[0, 10, 0, 0.27754], [10, 10, 0.72246, 1], [50, 100, 0.40383, 0.59617], [3, 4, 0.30064, 0.95441]])("%i of %i", (k, n, lo, hi) => {
    const [l, h] = wilson95(k, n);
    expect(l).toBeCloseTo(lo, 4);
    expect(h).toBeCloseTo(hi, 4);
  });
});

describe("runPairing exact summary (audit 1218x)", () => {
  it("fiara vs pax scripted, seed 7, four seeds", () => {
    const { summary: s } = runPairing({ level: 3, difficulty: 1, seed: 7, a: "fiara", b: "pax", agents: ["scripted", "scripted"], seeds: 4 } as never);
    expect([s.matches, s.winsA, s.winsB, s.draws, s.meanTicks]).toEqual([4, 0, 4, 0, 899]);
    expect(s.winRateCI95).toEqual([0, 0.49]);
    expect(s.endReasons).toEqual({ ko: 4, timeout: 0, stalemate: 0 });
    expect(s.damageByAbility.fireball).toBeCloseTo(655.924, 3);
    expect(s.damageByAbility["melee-or-status"]).toBeCloseTo(745.24, 3);
    expect(s.damageShare).toEqual({ fireball: 0.468, "melee-or-status": 0.532 });
  });
});
