import { describe, expect, it } from "vitest";
import type { AbilityDef } from "../data/types";
import { describeAbility, renderAbilityDescription } from "./describe";

const mk = (o: Record<string, unknown>): AbilityDef => ({ id: "x", cooldownMs: 500, maxActive: 2, ...o }) as unknown as AbilityDef;

describe("describeAbility audit (1218w)", () => {
  it("melee and omni carry damage but no speed or maxActive", () => {
    expect(describeAbility(mk({ kind: "melee", damage: 10, speed: 3 }), 0)).toEqual({ type: "Melee", damage: 10, cooldownMs: 500 });
    expect(describeAbility(mk({ kind: "omni", damage: 10 }), 0)).toEqual({ type: "Range Omni-directional", damage: 10, cooldownMs: 500 });
  });
  it("ranged keeps speed and maxActive, and capture or debuff are Range", () => {
    expect(describeAbility(mk({ kind: "ranged", damage: 4, speed: 7 }), 0)).toEqual({ type: "Range", damage: 4, speed: 7, maxActive: 2, cooldownMs: 500 });
    expect(describeAbility(mk({ kind: "debuff" }), 0).type).toBe("Range");
    expect(describeAbility(mk({ kind: "capture" }), 0)).toMatchObject({ type: "Range", fixed: "Caputures an opponent" });
  });
  it("heal scales by level and floors, damage scales and floors", () => {
    expect(describeAbility(mk({ kind: "heal", heal: 10, damage: 99 }), 5)).toEqual({ type: "Heal", heal: 16, cooldownMs: 500 });
    expect(describeAbility(mk({ kind: "melee", damage: 10 }), 1).damage).toBe(11);
    expect(describeAbility(mk({ kind: "melee", damage: 15 }), 1).damage).toBe(16);
    expect(describeAbility(mk({ kind: "heal", heal: 15 }), 1).heal).toBe(16);
  });
  it("buff reads speedDelta and damageDecreasePercentage only for buffs", () => {
    const b = describeAbility(mk({ kind: "buff", speedDelta: -2, damageDecreasePercentage: 30, durationMs: 900 }), 0);
    expect(b).toEqual({ type: "Buff", speedDelta: -2, damageDecreasePct: 30, durationMs: 900, cooldownMs: 500 });
    expect(describeAbility(mk({ kind: "melee", speedDelta: 1, damageDecreasePercentage: 5 }), 0)).toEqual({ type: "Melee", cooldownMs: 500 });
  });
  it("additional comes from the table for set A ids, own text wins", () => {
    expect(describeAbility(mk({ id: "tornado", kind: "ranged" }), 0).additional).toBe("Will stun the opponent");
    expect(describeAbility(mk({ id: "tornado", kind: "ranged", description: "mine" }), 0).additional).toBe("mine");
    expect(describeAbility(mk({ id: "nope", kind: "ranged" }), 0).additional).toBeUndefined();
  });
  it("renders every line in legacy order with the sign split on speedDelta", () => {
    const full = renderAbilityDescription({ type: "Buff", damage: 1, heal: 2, speed: 3, maxActive: 4, speedDelta: -5, damageDecreasePct: 6, durationMs: 7, cooldownMs: 8, additional: "z" });
    expect(full).toBe("Type : Buff<br/>Damage : 1<br/>Heal : 2<br/>Projectile Speed : 3<br/>Max projectiles active : 4<br/>Reduce Opponent" + String.fromCharCode(39) + "s speed : 5<br/>Damage Taken Reduced By : 6%<br/>Duration : 7ms <br/>Cooldown : 8ms <br/>Addtional info : z<br/>");
    expect(renderAbilityDescription({ type: "Buff", speedDelta: 0, cooldownMs: 1 })).toContain("Speed Increase : 0<br/>");
    expect(renderAbilityDescription({ type: "Buff", speedDelta: 3, cooldownMs: 1 })).toContain("Speed Increase : 3<br/>");
    expect(renderAbilityDescription({ type: "Heal", fixed: "F", cooldownMs: 1 })).toBe("F");
  });
});
