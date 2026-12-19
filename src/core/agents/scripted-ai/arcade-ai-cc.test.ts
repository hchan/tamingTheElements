import { describe, expect, it } from 'vitest';
import { CcKind, QUICK_RISE_WINDOW_TICKS } from '../../data/arcade';
import { Cmd } from '../../sim/commands';
import { AI_EASY, AI_HARD, AI_NORMAL, type ArcadeAiLevel } from './arcade-ai-knobs';
import { ccAvoidImmune, ccEscape } from './arcade-ai-cc';
import { FREE } from './arcade-test-kit';

const cc = (kind: number, age = 0) => ({ kind, left: 30, age });

describe('ccEscape', () => {
  it('does nothing without CC and never for Easy', () => {
    expect(ccEscape(AI_HARD, FREE)).toBe(-1);
    expect(ccEscape(AI_EASY, { ...FREE, selfCc: cc(CcKind.daze) })).toBe(-1);
    expect(ccEscape(AI_EASY, { ...FREE, selfCc: cc(CcKind.downed, 3) })).toBe(-1);
  });

  it('mashes primary out of a daze, then Hard alternates guard and Normal idles', () => {
    const dazed = (level: ArcadeAiLevel, prevCmd: number) => ccEscape(level, { ...FREE, prevCmd, selfCc: cc(CcKind.daze) });
    expect(dazed(AI_NORMAL, 0)).toBe(Cmd.primary);
    expect(dazed(AI_HARD, 0)).toBe(Cmd.primary);
    expect(dazed(AI_NORMAL, Cmd.primary)).toBe(0);
    expect(dazed(AI_HARD, Cmd.primary)).toBe(Cmd.guard);
  });

  it('presses dash when downed: Hard at once, Normal from the 2nd tick, not twice running', () => {
    const downed = (level: ArcadeAiLevel, age: number, prevCmd = 0) => ccEscape(level, { ...FREE, prevCmd, selfCc: cc(CcKind.downed, age) });
    expect(downed(AI_HARD, 0)).toBe(Cmd.dash);
    expect(downed(AI_NORMAL, 0)).toBe(-1);
    expect(downed(AI_NORMAL, 1)).toBe(-1);
    expect(downed(AI_NORMAL, 2)).toBe(Cmd.dash);
    expect(downed(AI_HARD, 0, Cmd.dash)).toBe(-1);
    expect(downed(AI_HARD, QUICK_RISE_WINDOW_TICKS)).toBe(Cmd.dash);
    expect(downed(AI_HARD, QUICK_RISE_WINDOW_TICKS + 1)).toBe(-1);
  });

  it('ignores other CC kinds', () => {
    expect(ccEscape(AI_HARD, { ...FREE, selfCc: cc(CcKind.iced) })).toBe(-1);
    expect(ccEscape(AI_HARD, { ...FREE, selfCc: cc(CcKind.silenced) })).toBe(-1);
  });
});

describe('ccAvoidImmune', () => {
  const both = [true, true] as const;
  const immuneTo = (kind: number) => 1 << kind;

  it('passes cmd through with no slot CC, no immunity or on Easy', () => {
    expect(ccAvoidImmune(AI_HARD, FREE, Cmd.primary, both)).toBe(Cmd.primary);
    expect(ccAvoidImmune(AI_HARD, { ...FREE, slotCc: [CcKind.daze, 0] }, Cmd.primary, both)).toBe(Cmd.primary);
    expect(ccAvoidImmune(AI_EASY, { ...FREE, slotCc: [CcKind.daze, 0], foeCcImmune: immuneTo(CcKind.daze) }, Cmd.primary, both)).toBe(Cmd.primary);
  });

  it('drops a pure-CC (daze) press on an immune foe', () => {
    const a = { ...FREE, slotCc: [CcKind.daze, 0] as const, foeCcImmune: immuneTo(CcKind.daze) };
    expect(ccAvoidImmune(AI_NORMAL, a, Cmd.primary | Cmd.up, both)).toBe(Cmd.up);
    expect(ccAvoidImmune(AI_HARD, a, Cmd.secondary, both)).toBe(Cmd.secondary); // slot 1 carries no CC
  });

  it('swaps a damaging wasted slot to the other when that is ready and not wasted', () => {
    const a = { ...FREE, slotCc: [CcKind.iced, 0] as const, foeCcImmune: immuneTo(CcKind.iced) };
    expect(ccAvoidImmune(AI_HARD, a, Cmd.primary, both)).toBe(Cmd.secondary);
    expect(ccAvoidImmune(AI_HARD, a, Cmd.primary, [true, false])).toBe(Cmd.primary);
  });

  it('keeps the press when the other slot is wasted too', () => {
    const a = { ...FREE, slotCc: [CcKind.iced, CcKind.iced] as const, foeCcImmune: immuneTo(CcKind.iced) };
    expect(ccAvoidImmune(AI_HARD, a, Cmd.primary, both)).toBe(Cmd.primary);
  });

  it('drops the pure-CC secondary press of an immune foe', () => {
    const a = { ...FREE, slotCc: [0, CcKind.daze] as const, foeCcImmune: immuneTo(CcKind.daze) };
    expect(ccAvoidImmune(AI_NORMAL, a, Cmd.secondary | Cmd.left, both)).toBe(Cmd.left);
  });
});
