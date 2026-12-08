import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { PIP_R, PIP_Y, TIMER_X, pipPairCentre } from './round-announcer';
import { BANNER_BAND_COLOR } from './round-cards';
import { PIP_LABEL_GAP, drawPips, fillStrips, placePipLabel } from './round-parts';

type Call = [string, ...unknown[]];

function fakeGraphics(): { g: Phaser.GameObjects.Graphics; calls: Call[] } {
  const calls: Call[] = [];
  const g: Record<string, unknown> = {};
  for (const name of ['clear', 'fillStyle', 'fillCircle', 'strokeCircle', 'lineStyle', 'lineBetween', 'fillRect']) {
    g[name] = (...a: unknown[]): unknown => {
      calls.push([name, ...a]);
      return g;
    };
  }
  return { g: g as unknown as Phaser.GameObjects.Graphics, calls };
}

function fakeText(width: number): { t: Phaser.GameObjects.Text; state: { origin: [number, number]; pos: [number, number] } } {
  const state = { origin: [0, 0] as [number, number], pos: [0, 0] as [number, number] };
  const t = {
    width,
    setOrigin(x: number, y: number) { state.origin = [x, y]; return t; },
    setPosition(x: number, y: number) { state.pos = [x, y]; return t; },
  };
  return { t: t as unknown as Phaser.GameObjects.Text, state };
}

describe('round-parts', () => {
  it('fillStrips paints only the first n strips', () => {
    const { g, calls } = fakeGraphics();
    const strips = [{ x: 1, y: 2, w: 3, h: 4, a: 0.5 }, { x: 5, y: 6, w: 7, h: 8, a: 0.25 }];
    fillStrips(g, strips, 1);
    expect(calls).toEqual([['fillStyle', BANNER_BAND_COLOR, 0.5], ['fillRect', 1, 2, 3, 4]]);
  });

  it('drawPips draws a check only on won pips and recolours them in high contrast', () => {
    const none = fakeGraphics();
    drawPips(none.g, [0, 0], false);
    expect(none.calls.some((c) => c[0] === 'lineBetween')).toBe(false);
    const won = fakeGraphics();
    drawPips(won.g, [1, 0], false);
    expect(won.calls.filter((c) => c[0] === 'lineBetween')).toHaveLength(2);
    expect(won.calls.filter((c) => c[0] === 'fillStyle' && c[2] === 1)).toHaveLength(1);
    const hc = fakeGraphics();
    drawPips(hc.g, [1, 0], true);
    expect(hc.calls.some((c) => c[0] === 'fillStyle' && c[1] === 0xffffff && c[2] === 1)).toBe(true);
    expect(won.calls.some((c) => c[0] === 'fillStyle' && c[1] === 0xffffff)).toBe(false);
    expect(won.calls.filter((c) => c[0] === 'fillCircle').every((c) => c[2] === PIP_Y && c[3] === PIP_R)).toBe(true);
  });

  it('placePipLabel centres a narrow caption under its pips and hugs the timer for a wide one', () => {
    const narrow = fakeText(10);
    placePipLabel(narrow.t, 0);
    expect(narrow.state.origin).toEqual([0.5, 0]);
    expect(narrow.state.pos[0]).toBe(pipPairCentre(0));
    const wide = fakeText(100000);
    placePipLabel(wide.t, 0);
    expect(wide.state.origin).toEqual([1, 0]);
    expect(wide.state.pos[0]).toBe(TIMER_X - PIP_LABEL_GAP / 2);
    const wideRight = fakeText(100000);
    placePipLabel(wideRight.t, 1);
    expect(wideRight.state.origin).toEqual([0, 0]);
    expect(wideRight.state.pos[0]).toBe(TIMER_X + PIP_LABEL_GAP / 2);
  });
});
