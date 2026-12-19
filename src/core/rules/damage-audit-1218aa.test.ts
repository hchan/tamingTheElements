import { describe, expect, it } from "vitest";
import { CAPTURE_DAMAGE, computeDamage, computeHeal, damageDealt, ELEMENTAL_DAMAGE_MULT, ELEMENTAL_REDUCTION_MULT } from "./damage";

// water beats fire (adv), fire vs water (dis), fire vs earth (neutral)
describe("damage audit 1218aa", () => {
  it("constants are 1.25", () => {
    expect(ELEMENTAL_DAMAGE_MULT).toBe(1.25);
    expect(ELEMENTAL_REDUCTION_MULT).toBe(1.25);
  });
  it("neutral applies attacker mult then reduction pct", () => {
    expect(computeDamage({ base: 10, attackerMult: 2, attEl: "fire", defEl: "earth", defReductionPct: 50 })).toBe(10);
  });
  it("advantage multiplies by 1.25, disadvantage divides by 1.25", () => {
    expect(computeDamage({ base: 8, attackerMult: 1, attEl: "water", defEl: "fire", defReductionPct: 0 })).toBe(10);
    expect(computeDamage({ base: 8, attackerMult: 1, attEl: "fire", defEl: "water", defReductionPct: 0 })).toBe(6.4);
  });
  it("reduction applies after the element change", () => {
    expect(computeDamage({ base: 8, attackerMult: 1, attEl: "water", defEl: "fire", defReductionPct: 20 })).toBe(8);
  });
  it("capture damage bypasses every modifier", () => {
    expect(computeDamage({ base: CAPTURE_DAMAGE, attackerMult: 0.5, attEl: "fire", defEl: "water", defReductionPct: 90 })).toBe(CAPTURE_DAMAGE);
  });
  it("clamps negative to 0", () => {
    expect(computeDamage({ base: 10, attackerMult: 1, attEl: "fire", defEl: "earth", defReductionPct: 150 })).toBe(0);
    expect(computeDamage({ base: -5, attackerMult: 1, attEl: "fire", defEl: "earth", defReductionPct: 0 })).toBe(0);
  });
  it("damageDealt caps at current health", () => {
    expect(damageDealt(5, 9)).toBe(5);
    expect(damageDealt(9, 5)).toBe(5);
  });
  it("computeHeal scales by mult and caps at max", () => {
    expect(computeHeal(10, 4, 1.5, 100)).toBe(16);
    expect(computeHeal(95, 10, 1, 100)).toBe(100);
    expect(computeHeal(90, 5, 2, 100)).toBe(100);
  });
});
