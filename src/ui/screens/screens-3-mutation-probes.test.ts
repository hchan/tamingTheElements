import { describe, expect, it } from 'vitest';
import { KIND_MARKS, KIND_WORDS } from './hero-abilities';
import { moveNoteText } from './help-hero-moves';
import { quoteIndex } from './win-quotes';
import { worldTourMap } from './world-tour-map-model';

// Gaps found by hand mutation (mutation-probe-scenes-ui-misc-1216).
describe('win-quotes quoteIndex', () => {
  it('pins exact FNV-1a outputs, so a changed offset basis is noticed (saved wins must show the same quote)', () => {
    expect([quoteIndex('Fiara', 7, 1000), quoteIndex('Fiara', 8, 1000), quoteIndex('loss', 0, 1000), quoteIndex('', 0, 1000003)]).toEqual([731, 778, 518, 696099]);
  });
});

describe('worldTourMap', () => {
  it('a region with no cleared visit is locked, not partial', () => {
    const m = worldTourMap(['water', 'fire', 'air', 'void'], 1, false);
    expect(m.regions.map((r) => r.status)).toEqual(['cleared', 'current', 'locked', 'locked']);
  });
});

describe('hero-abilities tables', () => {
  it('pins every kind word and mark', () => {
    expect(KIND_WORDS).toEqual({ range: 'Ranged', omni: 'All round', melee: 'Melee', buff: 'Buff', debuff: 'Debuff', heal: 'Heal', capture: 'Snag' });
    expect(KIND_MARKS).toEqual({ range: '➤', omni: '✺', melee: '⚔', buff: '▲', debuff: '▼', heal: '✚', capture: '⌇' });
  });
});

describe('moveNoteText', () => {
  it('joins line and tip with " Try: " and drops the Try part when there is no tip', () => {
    expect(moveNoteText({ name: 'n', kind: 'k', line: 'Does a thing.', tip: 'do it' })).toBe('Does a thing. Try: do it');
    expect(moveNoteText({ name: 'n', kind: 'k', line: 'Does a thing.', tip: '' })).toBe('Does a thing.');
    expect(moveNoteText({ name: 'n', kind: 'k', line: '', tip: 'do it' })).toBe('');
  });
});
