// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import type { CharacterId } from '@core/index';
import { rosterView } from './roster-view';

afterEach(() => {
  document.body.replaceChildren();
});

const RACES = ['sindarosa', 'lavax', 'rokcore', 'curomo', 'pax'] as CharacterId[];

function select(value: string): HTMLSelectElement {
  const s = document.createElement('select');
  for (const v of ['', 'ai', ...RACES]) {
    const o = document.createElement('option');
    o.value = v;
    s.append(o);
  }
  s.value = value;
  return s;
}

function setup(over: { mine?: readonly string[]; values?: Record<string, string>; open?: number } = {}) {
  const partner = select(over.values?.['partner'] ?? 'pax');
  const fields = { mode: select('ai'), player: select(over.values?.['player'] ?? 'sindarosa'), partner, enemy: select('rokcore') };
  const size = (n: number): void => {
    partner.disabled = n === 1;
  };
  size(over.open ?? 2);
  const view = rosterView({
    races: RACES,
    fields: () => fields,
    sides: [['player', 'partner'], ['enemy']],
    changed: () => undefined,
    fight: () => undefined,
    ...(over.mine ? { mine: over.mine } : {}),
  });
  document.body.append(view.node);
  view.refresh();
  const resize = (n: number): void => {
    size(n);
    view.refresh();
  };
  const tile = (hero: string): void => {
    view.node.querySelector<HTMLButtonElement>(`.heroTile[data-hero="${hero}"]`)?.click();
  };
  const partnerRow = (): string => view.node.querySelector('#roster-partner')?.textContent ?? '';
  return { view, fields, resize, tile, partnerRow };
}

describe('a chosen partner across a smaller team', () => {
  it("is still the player's own when the bigger size comes back", () => {
    const { view, fields, resize, tile, partnerRow } = setup();
    tile('lavax');
    tile('curomo');
    expect(partnerRow()).not.toContain('Suggested');
    resize(1);
    expect(view.mine()).toEqual(['player', 'partner']);
    resize(2);
    expect(fields.partner.value).toBe('curomo');
    expect(partnerRow()).not.toContain('Suggested');
  });

  it("is still the player's own in a picker built again after a smaller fight", () => {
    const { view, resize, partnerRow } = setup({ mine: ['player', 'partner'], values: { player: 'lavax', partner: 'curomo' }, open: 1 });
    expect(view.mine()).toEqual(['player', 'partner']);
    resize(2);
    expect(partnerRow()).not.toContain('Suggested');
  });

  it('leaves a partner the player never chose as a suggestion', () => {
    const { view, resize, tile, partnerRow } = setup();
    tile('lavax');
    resize(1);
    resize(2);
    expect(view.mine()).toEqual(['player']);
    expect(partnerRow()).toContain('Suggested');
  });

  it('does not double a hero the player moved to the first slot meanwhile', () => {
    const { view, fields, resize, tile, partnerRow } = setup();
    tile('lavax');
    tile('curomo');
    resize(1);
    view.node.querySelector<HTMLElement>('#roster-player')?.click();
    tile('curomo');
    resize(2);
    expect(fields.partner.value).not.toBe('curomo');
    expect(partnerRow()).toContain('Suggested');
    expect(view.mine()).toEqual(['player']);
  });
});
