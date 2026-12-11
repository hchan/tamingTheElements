// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { MOVES_INTRO, heroMoves, movesBody } from './help-moves';
import { HERO_TILE_DONE_CLASS, tileDoneChip } from './hero-lesson';

describe('movesBody', () => {
  it('starts with the intro paragraph then one details per hero, in heroMoves order', () => {
    const nodes = movesBody() as HTMLElement[];
    expect(nodes[0]?.tagName).toBe('P');
    expect(nodes[0]?.textContent).toBe(MOVES_INTRO);
    const heroes = heroMoves();
    expect(nodes.length).toBe(heroes.length + 1);
    expect(nodes.slice(1).map((n) => n.dataset['hero'])).toEqual(heroes.map((h) => h.id));
  });

  it('writes each move as "name, kind" in lower case under a summary with the element', () => {
    const h = heroMoves()[0] as ReturnType<typeof heroMoves>[number];
    const d = (movesBody() as HTMLElement[])[1] as HTMLElement;
    expect(d.querySelector('summary')?.textContent).toBe(`${h.name} (${h.element})`);
    const items = [...d.querySelectorAll('dt')].map((dt) => dt.textContent);
    expect(items).toEqual(h.moves.map((m) => (m.name.toLowerCase() === m.kind.toLowerCase() ? m.name : `${m.name}, ${m.kind.toLowerCase()}`)));
  });
});

describe('tileDoneChip', () => {
  it('is a span with visible text "Done" (not colour alone)', () => {
    const c = tileDoneChip();
    expect(c.tagName).toBe('SPAN');
    expect(c.className).toBe(HERO_TILE_DONE_CLASS);
    expect(c.textContent).toBe('Done');
  });
});
