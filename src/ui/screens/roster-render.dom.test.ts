import { describe, expect, it } from 'vitest';
import { CHARACTERS, getCharacter, type CharacterId } from '@core/index';
import { createTeam } from './pick-model';
import { renderTiles, sideNameOf, stackRows, tagRows, VS_CURSORS_CLASS, VS_FLAGS_CLASS, type RenderView } from './roster-render';
import type { TeamStack } from './team-stack';

const IDS = CHARACTERS.slice(0, 3).map((c): CharacterId => c.id);

function view(over: Partial<RenderView> = {}): RenderView {
  const tiles = IDS.map(() => {
    const t = document.createElement('button');
    t.innerHTML = `<span class="${VS_FLAGS_CLASS}"></span><span class="${VS_CURSORS_CLASS}"></span>`;
    return t;
  });
  const stack = (): TeamStack => ({ el: document.createElement('div') }) as unknown as TeamStack;
  return {
    o: { sides: [['a0', 'a1'], ['b0', 'b1']] },
    teams: [createTeam(2), createTeam(2)],
    cursor: [0, 1], aim: 0, focus: 0, order: IDS, tiles, stacks: [stack(), stack()],
    ...over,
  };
}

describe('roster-render', () => {
  it('names sides by mode', () => {
    expect(sideNameOf(true, 1)).toBe('Player 2');
    expect(sideNameOf(false, 0)).toBe('You');
    expect(sideNameOf(false, 1)).toBe('The computer');
  });

  it('builds stack rows: empty target, mine, suggested, hidden', () => {
    const v = view();
    v.teams[0].slots[1] = { hero: IDS[0] as string, mine: false };
    const rows = stackRows(v, 0);
    expect(rows[0]).toEqual({ state: 'empty', id: 'roster-a0', pressed: true });
    expect(rows[1]?.state).toBe('suggested');
    v.teams[0].slots[1] = { hero: IDS[0] as string, mine: true };
    expect(stackRows(v, 0)[1]?.state).toBe('mine');
    const small = view({ o: { sides: [['a0', 'a1', 'a2'], []], rowId: (n) => `x-${n}` } });
    expect(stackRows(small, 0)[2]).toEqual({ state: 'empty', id: 'x-a2', hidden: true });
    expect(stackRows(view({ aim: 1 }), 0)[0]?.pressed).toBe(false);
  });

  it('renders chips and cursors', () => {
    const v = view();
    v.teams[0].slots[0] = { hero: IDS[0] as string, mine: true };
    renderTiles(v, false);
    const t0 = v.tiles[0] as HTMLElement;
    expect(t0.querySelector(`.${VS_FLAGS_CLASS}`)?.textContent).toContain('You 1');
    expect(t0.getAttribute('aria-pressed')).toBe('true');
    expect(t0.getAttribute('aria-current')).toBe('true');
    expect(t0.querySelector(`.${VS_CURSORS_CLASS}`)?.textContent).toBe('');
    const t1 = v.tiles[1] as HTMLElement;
    expect(t1.getAttribute('aria-pressed')).toBe('false');
    expect(t1.hasAttribute('aria-current')).toBe(false);
    expect(t1.classList.contains('vsCursor2')).toBe(false);
    expect(t1.querySelector(`.${VS_CURSORS_CLASS}`)?.textContent).toBe('');
    v.teams[1].slots[0] = { hero: IDS[1] as string, mine: true };
    renderTiles(v, true);
    expect(t1.querySelector(`.${VS_FLAGS_CLASS}`)?.textContent).toContain('P2 1');
    expect(t0.querySelector(`.${VS_FLAGS_CLASS}`)?.textContent).toContain('P1 1');
    expect(t1.classList.contains('vsCursor2')).toBe(true);
    expect(t1.querySelector(`.${VS_CURSORS_CLASS}`)?.textContent).toBe('');
  });

  it('tags filled rows with the hero element', () => {
    const v = view();
    const btn = document.createElement('button');
    btn.id = 'roster-a0';
    (v.stacks[0] as unknown as { el: HTMLElement }).el.append(btn);
    v.teams[0].slots[0] = { hero: IDS[0] as string, mine: true };
    tagRows(v);
    expect(btn.dataset['element']).toBe(getCharacter(IDS[0] as CharacterId).element);
    v.teams[0].slots[0] = null;
    tagRows(v);
    expect(btn.dataset['element']).toBeUndefined();
  });
});

describe('roster-render assist chip', () => {
  const picked = (size: 1 | 2, fields: boolean): RenderView => {
    const v = view({
      teams: [createTeam(size), createTeam(size)],
      o: { sides: [['a0', 'a1'], ['b0', 'b1']], ...(fields ? { assistFields: ['assistLead', 'assistPartner'] } : {}) },
    });
    v.teams[0].slots[0] = { hero: IDS[0] as string, mine: true };
    v.teams[1].slots[0] = { hero: IDS[1] as string, mine: true };
    return v;
  };
  it('names the assist on Player 1\'s side of a Versus team fight', () => {
    expect(stackRows(picked(2, true), 0)[0]?.hero?.assist).toMatch(/^Assist: /);
  });
  it.each([
    ['in 1v1', 1, true, 0, false],
    ['on the computer side', 2, true, 1, false],
    ['in local two-player', 2, true, 0, true],
    ['where no variant is read (World Tour)', 2, false, 0, false],
  ] as const)('shows no assist text %s', (_, size, fields, side, local) => {
    const hero = stackRows(picked(size, fields), side, local)[0]?.hero;
    expect(hero).toBeDefined();
    expect(hero?.assist).toBeUndefined();
  });
});
