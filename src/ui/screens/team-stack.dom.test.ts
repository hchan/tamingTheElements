// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parsePick } from '../../game/app/arcade-pick';
import { rowLabel, teamStack } from './team-stack';
import type { StackRow, TeamStackProps } from './team-stack';

afterEach(() => {
  document.body.replaceChildren();
});

const pax = { id: 'pax', name: 'Pax', abilities: [{ mark: 'Q', title: 'Quake' }] };
const curomo = { id: 'curomo', name: 'Curomo' };

function make(rows: StackRow[], extra: Partial<TeamStackProps> = {}) {
  const onRowClick = vi.fn();
  const onRowRemove = vi.fn();
  const s = teamStack({
    side: 'P1',
    rows,
    aimed: false,
    ready: false,
    onRowClick,
    onRowRemove,
    ...extra,
  });
  document.body.append(s.el);
  return { s, onRowClick, onRowRemove };
}

function props(rows: StackRow[], extra: Partial<TeamStackProps> = {}): TeamStackProps {
  return {
    side: 'P1',
    rows,
    aimed: false,
    ready: false,
    onRowClick: vi.fn(),
    onRowRemove: vi.fn(),
    ...extra,
  };
}

const rows3: StackRow[] = [
  { state: 'mine', hero: pax, id: 'roster-player', pressed: true },
  { state: 'suggested', hero: curomo, id: 'roster-partner' },
  { state: 'empty', id: 'roster-partner2' },
];

function at<T>(list: ArrayLike<T>, i: number): T {
  const v = list[i];
  if (v === undefined) throw new Error(`missing item ${String(i)}`);
  return v;
}

function btn(s: { el: HTMLElement }, i: number): HTMLButtonElement {
  return at(s.el.querySelectorAll<HTMLButtonElement>('.tsRow'), i);
}

function key(target: Element, k: string, repeat = false): void {
  target.dispatchEvent(new KeyboardEvent('keydown', { key: k, repeat, bubbles: true, cancelable: true }));
}

describe('teamStack', () => {
  it('renders numbered rows with roles, ids and list roles', () => {
    const { s } = make(rows3);
    expect(s.el.querySelector('ul')?.getAttribute('role')).toBe('list');
    expect(s.el.querySelectorAll('[role=listitem]').length).toBe(3);
    const text = [...s.el.querySelectorAll('.tsRow')].map(
      (r) =>
        `${r.querySelector('.tsNum')?.textContent ?? ''} ${r.querySelector('.tsRole')?.textContent ?? ''}`,
    );
    expect(text).toEqual(['1 Starter', '2 Tag', '3 Tag']);
    expect(document.getElementById('roster-partner2')).not.toBeNull();
    expect(s.el.querySelectorAll('.rosterSlot').length).toBe(3);
    expect(s.el.querySelector('.vsAbilities .vsAbility')?.getAttribute('title')).toBe(s.el.querySelector('.vsAbilities .vsAbility')?.textContent);
  });

  it('labels mine, suggested and empty rows', () => {
    const { s } = make(rows3);
    const labels = [...s.el.querySelectorAll('.tsRow')].map((r) => r.getAttribute('title'));
    expect(labels).toEqual([
      'Remove Pax from slot 1 (Starter). Q Quake',
      'Slot 2, Tag, suggested Curomo',
      'Slot 3, Tag, empty',
    ]);
    expect(rowLabel(at(rows3, 1), 1)).toBe(labels[1]);
  });

  it('marks suggested rows with the word Suggested and a Remove affordance only on mine', () => {
    const { s } = make(rows3);
    const a = btn(s, 0);
    const b = btn(s, 1);
    expect(b.textContent).toContain('Suggested');
    expect(b.classList.contains('tsSuggested')).toBe(true);
    expect(b.querySelector('.tsRemove')).toBeNull();
    expect(a.textContent).toContain('Remove');
    expect(a.textContent).not.toContain('Suggested');
  });

  it('marks the one row the next pick fills with aria-current=step and a visible Next tag, never aria-pressed', () => {
    const { s } = make(rows3);
    expect(s.el.querySelectorAll('[aria-current=step]').length).toBe(1);
    expect(s.el.querySelectorAll('[aria-pressed]').length).toBe(0);
    const next = [...s.el.querySelectorAll<HTMLElement>('.tsNext')].filter((n) => !n.hidden);
    expect(next).toHaveLength(1);
    expect(next[0]?.textContent).toBe('Next');
    expect(next[0]?.closest('[aria-current=step]')).not.toBeNull();
  });

  it('names the group from the label prop', () => {
    const { s } = make(rows3);
    s.update(props(rows3, { side: 'You', label: 'Your heroes' }));
    expect(s.el.getAttribute('aria-label')).toBe('Your heroes');
  });

  it('shows Aimed and Ready as text and aria-current', () => {
    const { s } = make(rows3);
    expect(s.el.querySelector<HTMLElement>('.tsAim')?.hidden).toBe(true);
    expect(s.el.hasAttribute('aria-current')).toBe(false);
    s.update(props(rows3, { side: 'P2', aimed: true, ready: true }));
    expect(s.el.querySelector<HTMLElement>('.tsAim')?.hidden).toBe(false);
    expect(s.el.querySelector<HTMLElement>('.tsReady')?.hidden).toBe(false);
    expect(s.el.getAttribute('aria-current')).toBe('true');
    expect(s.el.getAttribute('aria-label')).toBe('P2 heroes, aimed, ready');
  });

  it('hides and disables hidden rows, and trims rows on update', () => {
    const first = at(rows3, 0);
    const { s } = make([first, { state: 'empty', hidden: true, id: 'x' }]);
    expect(at(s.el.querySelectorAll<HTMLLIElement>('.tsItem'), 1).hidden).toBe(true);
    expect(btn(s, 1).disabled).toBe(true);
    s.update(props([first]));
    expect(s.el.querySelectorAll('.tsItem').length).toBe(1);
  });

  it('sets the stats span title to its full text, also after an update', () => {
    const stats = 'HP 100 / Speed 5 / a very long stats line that the CSS ellipsis would clip';
    const { s } = make([{ state: 'mine', hero: { ...pax, stats }, id: 'a' }]);
    const span = (): Element => {
      const e = s.el.querySelector('.tsStats');
      if (!e) throw new Error('missing .tsStats');
      return e;
    };
    expect(span().textContent).toBe(stats);
    expect(span().getAttribute('title')).toBe(stats);
    s.update(props([{ state: 'mine', hero: { ...pax, stats: 'Other stats' }, id: 'a' }]));
    expect(span().getAttribute('title')).toBe('Other stats');
  });

  it('click calls onRowClick with the index; disabled rows do not', () => {
    const { s, onRowClick } = make([...rows3, { state: 'empty', hidden: true }]);
    btn(s, 1).click();
    expect(onRowClick).toHaveBeenCalledWith(1);
    btn(s, 3).click();
    expect(onRowClick).toHaveBeenCalledTimes(1);
  });

  it('Delete and Backspace on a focused mine row remove it; other rows ignore them', () => {
    const { s, onRowRemove } = make(rows3);
    key(btn(s, 0), 'Delete');
    key(btn(s, 0), 'Backspace');
    expect(onRowRemove).toHaveBeenCalledTimes(2);
    expect(onRowRemove).toHaveBeenLastCalledWith(0);
    key(btn(s, 1), 'Delete');
    key(btn(s, 2), 'Delete');
    expect(onRowRemove).toHaveBeenCalledTimes(2);
  });

  it('Delete auto-repeat on a focused mine row removes it only once', () => {
    const { s, onRowRemove } = make(rows3);
    key(btn(s, 0), 'Delete');
    key(btn(s, 0), 'Delete', true);
    key(btn(s, 0), 'Delete', true);
    expect(onRowRemove).toHaveBeenCalledTimes(1);
  });
});

describe('lock-in reveal', () => {
  // stub answers every query alike; getPrefs() reads the reduce query, so reduced = !motion ok
  const mm = (ok: boolean) => vi.stubGlobal('matchMedia', () => ({ matches: !ok }));
  const lockRows = (): StackRow[] => [
    { state: 'mine', hero: { ...pax, element: 'earth' }, id: 'a' },
    { state: 'empty', id: 'b' },
  ];
  const emptyRows = (): StackRow[] => [
    { state: 'empty', id: 'a' },
    { state: 'empty', id: 'b' },
  ];

  it('sets data-reveal on the newly locked slot only, with the animation class', () => {
    mm(true);
    const { s } = make(emptyRows());
    expect(btn(s, 0).dataset['reveal']).toBeUndefined();
    s.update(props(lockRows()));
    expect(btn(s, 0).dataset['reveal']).toBe('earth');
    expect(btn(s, 0).classList.contains('tsReveal')).toBe(true);
    expect(btn(s, 1).dataset['reveal']).toBeUndefined();
    s.update(props(emptyRows()));
    expect(btn(s, 0).dataset['reveal']).toBeUndefined();
    vi.unstubAllGlobals();
  });

  it('does not animate on first render and gives no animation class under reduced motion', () => {
    mm(false);
    const { s } = make(lockRows());
    expect(btn(s, 0).dataset['reveal']).toBeUndefined();
    s.update(props(emptyRows()));
    s.update(props(lockRows()));
    expect(btn(s, 0).dataset['reveal']).toBe('earth');
    expect(btn(s, 0).classList.contains('tsReveal')).toBe(false);
    vi.unstubAllGlobals();
  });
});

describe('assist chip', () => {
  it('draws the assist text only when the prop is set', () => {
    const { s } = make([{ state: 'mine', hero: { ...pax, assist: 'Assist: Anti-air' } }]);
    const chip = s.el.querySelector('.tsAssist');
    expect(chip?.textContent).toBe('Assist: Anti-air');
    s.update(props([{ state: 'mine', hero: pax }]));
    expect(s.el.querySelector<HTMLElement>('.tsAssist')?.hidden ?? true).toBe(true);
  });
});

describe('assist variant picker', () => {
  const hero = { ...pax, assist: 'Assist: Pressure', assistVariants: 2 };
  const pick = (s: { el: HTMLElement }) => s.el.querySelector<HTMLButtonElement>('.tsAssistPick') as HTMLButtonElement;

  it('is hidden while assists are off (no assist text)', () => {
    const { s } = make([{ state: 'mine', hero: { ...pax, assistVariants: 2 } }]);
    expect(s.el.querySelector('.tsAssistPick')).toBeNull();
  });
  it('shows the alpha label with an aria label', () => {
    const { s } = make([{ state: 'mine', hero }]);
    expect(pick(s).hidden).toBe(false);
    expect(pick(s).textContent).toContain('Assist Alpha: Pressure');
    expect(pick(s).getAttribute('aria-label')).toMatch(/Assist Alpha: Pressure.*left or right/);
    expect(pick(s).textContent).not.toMatch(/classic|arcade|ruleset|capture/i);
  });
  it('cycles with left and right arrows, wrapping', () => {
    const { s } = make([{ state: 'mine', hero }]);
    const key = (k: string) => pick(s).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    key('ArrowRight');
    expect(pick(s).textContent).toContain('Assist Beta:');
    key('ArrowRight');
    expect(pick(s).textContent).toContain('Assist Alpha:');
    key('ArrowLeft');
    expect(pick(s).textContent).toContain('Assist Beta:');
    expect(pick(s).getAttribute('aria-label')).toContain('Assist Beta:');
  });
  it('cycles on click and keeps the choice across updates', () => {
    const { s } = make([{ state: 'mine', hero }]);
    pick(s).click();
    s.update(props([{ state: 'mine', hero }]));
    expect(pick(s).textContent).toContain('Assist Beta:');
  });
});

describe('assist chip form fields', () => {
  const hero = { ...pax, assist: 'Assist: Pressure', assistVariants: 2 };
  it('submits the cycled variant under the row field name so parsePick reads it', () => {
    const rows: StackRow[] = [{ state: 'mine', hero }, { state: 'empty' }];
    const { s } = make(rows, { assistFields: ['assistLead', 'assistPartner'] });
    const form = document.createElement('form');
    form.append(s.el);
    const data = (): Record<string, string> => Object.fromEntries(new FormData(form)) as Record<string, string>;
    expect(data()).toMatchObject({ assistLead: '0', assistPartner: '0' });
    s.el.querySelector<HTMLButtonElement>('.tsAssistPick')?.click();
    expect(data()['assistLead']).toBe('1');
    const pick = parsePick({ ...data(), size: '2', player: 'pax', enemy: 'pax', level: 'normal' });
    expect(pick.assist).toEqual([1, 0]);
  });
});
