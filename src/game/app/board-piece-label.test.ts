import { describe, expect, it } from 'vitest';
import { BOARD_ROSTER, newBoard } from '../../core';
import { BAND_COLORS, boardDrawList } from './board-draw';
import { layoutBoard } from './board-layout';
import { elementRingColor, heroAbbrev, heroPortrait, labelColor, pieceLabels, tokenText } from './board-piece-label';

describe('board piece labels', () => {
  it('abbreviations are unique across the roster and 3 letters', () => {
    const labels = BOARD_ROSTER.map((h) => heroAbbrev(h.id));
    expect(new Set(labels).size).toBe(BOARD_ROSTER.length);
    for (const l of labels) expect(l).toMatch(/^[A-Z]{3}$/);
  });

  it('text contrasts with the side colour', () => {
    expect(labelColor(0)).toBe('#24202c');
    expect(labelColor(1)).toBe('#f2e6c8');
  });

  it('ring colour is the element colour', () => {
    expect(elementRingColor('fire')).toBe(BAND_COLORS.fire);
    expect(elementRingColor('water')).toBe(BAND_COLORS.water);
  });

  it('one label per drawn piece, centred on its cell, with the hero element ring', () => {
    const state = newBoard(7);
    const items = boardDrawList(layoutBoard(1280, 720), state);
    const pieceItems = items.filter((i) => i.kind === 'piece');
    const labels = pieceLabels(items, state.pieces);
    expect(labels).toHaveLength(pieceItems.length);
    expect(labels.length).toBe(16);
    for (const l of labels) {
      const p = state.pieces.find((q) => q.id === l.pieceId);
      expect(l.text).toBe(heroAbbrev(p?.hero.id ?? ''));
      expect(l.ring).toBe(BAND_COLORS[p?.hero.element ?? 'void']);
    }
  });

  it('sizes the shield up to match the round token, and the picked piece up again', () => {
    const state = newBoard(7);
    const items = boardDrawList(layoutBoard(720, 720), state);
    const [one, two] = [0, 1].map((side) => state.pieces.find((p) => p.side === side)?.id ?? -1);
    const size = (selected: number, id: number | undefined): number => pieceLabels(items, state.pieces, selected).find((l) => l.pieceId === id)?.size ?? 0;
    expect(size(-1, one)).toBeCloseTo(72);
    expect(size(-1, two)).toBeCloseTo(72 * 1.07);
    expect(size(one ?? -1, one)).toBeCloseTo(72 * 1.08);
    expect(size(one ?? -1, two)).toBeCloseTo(72 * 1.07);
  });

  it('every roster hero has a portrait key, and the three letters show only when its art is missing', () => {
    const state = newBoard(7);
    const base = state.pieces[0];
    if (base === undefined) throw new Error('no piece');
    const items = boardDrawList(layoutBoard(1280, 720), { pieces: [base] });
    expect(BOARD_ROSTER).toHaveLength(24);
    for (const hero of BOARD_ROSTER) {
      const [label] = pieceLabels(items, [{ ...base, hero }]);
      if (label === undefined) throw new Error('no label');
      expect(label.portrait).toBe(`map:${hero.id}Large`);
      expect(heroPortrait(hero.id)?.url).toBe(`img/map/${hero.id}Large.png`);
      expect(tokenText(label, () => true)).toBe('');
      expect(tokenText(label, () => false)).toBe(heroAbbrev(hero.id));
    }
    expect(heroPortrait('nobody')).toBeUndefined();
  });
});
