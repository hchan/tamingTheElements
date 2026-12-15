// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ARCADE_INTRO_ID, ARCADE_STAGE_HINT_ID, ARCADE_TEAM_HINT_ID, arcadePickView, raceLabel, select, VERSUS_INTRO_AI, VERSUS_INTRO_LOCAL, type PickValues } from './arcade-versus';
import { change, mount, sel } from './arcade-versus-kit';
import type { CharacterId } from '@core/index';

afterEach(() => {
  document.body.replaceChildren();
});

describe('select / raceLabel', () => {
  it('builds a labelled select with id arcade<Name> and the current value selected', () => {
    document.body.append(
      select(
        'size',
        'Team',
        [
          { value: '1', label: '1v1' },
          { value: '2', label: '2v2' },
        ],
        '2',
      ),
    );
    expect(sel('arcadeSize').value).toBe('2');
    expect(document.querySelector('label[for="arcadeSize"]')?.textContent).toBe('Team');
  });
  it('raceLabel names the element in words', () => {
    expect(raceLabel('sindarosa' as CharacterId)).toMatch(/\(.+\)$/);
  });
});

describe('arcadePickView (DOM)', () => {
  it('the Team choices are role=radio inside a radiogroup, so getByRole(radio, 2v2 tag team) finds them (QA r28)', () => {
    mount();
    // (happy-dom leaves option.label empty, so the visible names are asserted in e2e/menu-phone-row.spec.ts)
    const team = document.querySelector('[role="radiogroup"] [role="radio"][data-value="2"]');
    expect(team?.tagName).toBe('BUTTON');
    expect(team?.closest('[role="radiogroup"]')).not.toBeNull();
  });
  it('shows the 1v1 form: partners disabled, level enabled, local help hidden', () => {
    mount();
    expect(sel('arcadePartner').disabled).toBe(true);
    expect(sel('arcadePartner2').disabled).toBe(true);
    expect(sel('arcadeEnemyPartner').disabled).toBe(true);
    expect(sel('arcadeLevel').disabled).toBe(false);
    expect(document.getElementById('arcadeLocalHelp')?.hidden).toBe(true);
    expect(document.querySelector('label[for="arcadeEnemy"]')?.textContent).toBe('AI race');
  });

  it('has a Who plays choice before the roster, one options row, a collapsed key sheet and no Online link', () => {
    mount();
    expect(document.querySelector('label[for="arcadeMode"]')?.textContent).toBe('Who plays');
    const mode = sel('arcadeMode').closest('.vsControl') as HTMLElement;
    const opts = document.getElementById('arcadeOptsRow') as HTMLElement;
    const roster = document.querySelector('.rosterPick') as HTMLElement;
    expect(mode.compareDocumentPosition(roster) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect([...opts.querySelectorAll('select')].map((s) => s.id)).toEqual(['arcadeSize', 'arcadeLevel', 'arcadeHandicap', 'arcadeStage']);
    expect(opts.contains(mode)).toBe(false);
    // One grid holds all four rows (Who plays first), so CSS can align them as two columns with one label width.
    const grid = document.getElementById('arcadeOptsGrid') as HTMLElement;
    expect(grid.classList.contains('vsOptGrid')).toBe(true);
    expect([...grid.querySelectorAll('select')].map((s) => s.id)).toEqual(['arcadeMode', 'arcadeSize', 'arcadeLevel', 'arcadeHandicap', 'arcadeStage']);
    const help = document.getElementById('arcadeLocalHelp') as HTMLDetailsElement;
    expect(help.tagName).toBe('DETAILS');
    expect(help.open).toBe(false);
    expect(document.getElementById('arcadeOnlineLink')).toBeNull();
    expect(document.getElementById('arcadePick')?.textContent).not.toMatch(/Classic|Arcade|ruleset|Capture/);
  });

  it('says in one line that same-screen play is not online, and follows the Who plays choice', () => {
    mount();
    const intro = (): string => document.getElementById(ARCADE_INTRO_ID)?.textContent ?? '';
    expect(intro()).toMatch(/Fight the computer/);
    expect(intro()).toMatch(/use Online/);
    change(sel('arcadeMode'), 'local');
    expect(intro()).toMatch(/^Two players, same screen/);
    expect(intro()).toMatch(/another computer, use Online/);
  });

  it('explains the lower tag-team life only for 2v2 and 3v3', () => {
    mount();
    const h = (): HTMLElement | null => document.getElementById(ARCADE_TEAM_HINT_ID);
    expect(h()?.hidden).toBe(true);
    change(sel('arcadeSize'), '2');
    expect(h()?.hidden).toBe(false);
    expect(h()?.textContent).toMatch(/bench heals/);
  });

  it('keeps the option hints to one short line each (Versus trim)', () => {
    mount();
    change(sel('arcadeSize'), '2');
    for (const id of [ARCADE_STAGE_HINT_ID, ARCADE_TEAM_HINT_ID]) {
      expect((document.getElementById(id)?.textContent ?? 'x'.repeat(999)).length).toBeLessThanOrEqual(90);
    }
  });

  it('keeps the always-visible arena hint to 40 characters or fewer (Versus density)', () => {
    mount();
    expect((document.getElementById(ARCADE_STAGE_HINT_ID)?.textContent ?? 'x'.repeat(99)).length).toBeLessThanOrEqual(40);
  });

  it('keeps the team hint short enough to sit clear of the Fight bar at 1280x720 (idea-b67)', () => {
    mount();
    change(sel('arcadeSize'), '2');
    expect((document.getElementById(ARCADE_TEAM_HINT_ID)?.textContent ?? '').length).toBeLessThanOrEqual(60);
  });

  it('Team size enables the partner(s): 2v2 the partner only, 3v3 both', () => {
    mount();
    change(sel('arcadeSize'), '2');
    expect(sel('arcadePartner').disabled).toBe(false);
    expect(sel('arcadePartner2').disabled).toBe(true);
    change(sel('arcadeSize'), '3');
    expect(sel('arcadePartner2').disabled).toBe(false);
  });

  it('choosing two players relabels, defaults to 3v3, hides the AI level and shows the key help and Player 2 rows', () => {
    mount();
    change(sel('arcadeMode'), 'local');
    expect(sel('arcadeSize').value).toBe('3');
    expect(sel('arcadeLevel').disabled).toBe(true);
    expect(sel('arcadeEnemyPartner').disabled).toBe(false);
    expect(sel('arcadeEnemyPartner2').disabled).toBe(false);
    expect(document.getElementById('arcadeLocalHelp')?.hidden).toBe(false);
    expect(document.querySelector('label[for="arcadeEnemy"]')?.textContent).toBe('Player 2 hero 1');
    expect(document.querySelector('label[for="arcadePlayer"]')?.textContent).toBe(
      'Player 1 hero 1',
    );
    expect(sel('arcadeEnemyPartner').closest<HTMLElement>('.settingsOption')?.style.display).toBe(
      '',
    );
    change(sel('arcadeMode'), 'ai');
    expect(sel('arcadeEnemyPartner').closest<HTMLElement>('.settingsOption')?.style.display).toBe(
      'none',
    );
  });

  // happy-dom's FormData includes disabled controls (browsers omit them), so "left out of the form data" is covered by e2e;
  // here the disabled flags (checked above) are what drive it.
  it('submit calls onStart with the picked values and prevents the page navigation', () => {
    const onStart = vi.fn();
    const page = mount(onStart);
    const ev = new Event('submit', { cancelable: true });
    page.querySelector('form')?.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(onStart.mock.calls[0]?.[0]).toMatchObject({
      player: 'sindarosa',
      enemy: 'rokcore',
      level: '2',
      size: '1',
      mode: 'ai',
    });
  });

  it('offers an Arena choice (Random first) that submits with the form and is click operable', () => {
    const onStart = vi.fn();
    const page = mount(onStart);
    const group = page.querySelector('label[for="arcadeStage"]')?.closest('.settingsOption');
    expect(group?.textContent).toMatch(/Random.*Fire.*Water.*Earth.*Air/);
    expect(sel('arcadeStage').value).toBe('');
    const water = [...(group?.querySelectorAll<HTMLButtonElement>('.vsSegment') ?? [])].find(
      (b) => b.dataset['value'] === 'water',
    );
    water?.click();
    expect(water?.getAttribute('aria-checked')).toBe('true');
    page.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
    expect(onStart.mock.calls[0]?.[0]).toMatchObject({ stage: 'water' });
  });

  it('shows the remembered stage and never uses the banned words', () => {
    const page = mount(vi.fn(), { stage: 'air' });
    expect(sel('arcadeStage').value).toBe('air');
    expect(page.textContent).not.toMatch(/Classic|Arcade|ruleset|Capture/);
  });

  it('says the arena is kept from last time only while it is still the remembered one', () => {
    mount(vi.fn(), { stage: 'air' });
    const hint = (): string => document.getElementById(ARCADE_STAGE_HINT_ID)?.textContent ?? '';
    expect(hint()).toMatch(/Kept from last time/);
    change(sel('arcadeStage'), 'fire');
    expect(hint()).not.toMatch(/Kept from last time/);
  });

  it('submit with 3v3 carries both partners', () => {
    const onStart = vi.fn();
    const page = mount(onStart);
    change(sel('arcadeSize'), '3');
    change(sel('arcadePartner'), 'rokcore');
    change(sel('arcadePartner2'), 'lavax');
    page.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
    const v = onStart.mock.calls[0]?.[0] as PickValues;
    expect(v.partner).toBe('rokcore');
    expect(v.partner2).toBe('lavax');
  });

  it('changing a slot select moves the detail pane to that hero (A8)', () => {
    document.body.append(
      arcadePickView({
        races: ['sindarosa', 'rokcore', 'lavax'] as CharacterId[],
        levels: [{ value: '1', label: 'Level 1' }],
        current: { player: 'sindarosa', enemy: 'rokcore', level: '1', size: '1', mode: 'ai' },
        onStart: vi.fn(),
      }),
    );
    const s = document.getElementById('arcadePlayer') as HTMLSelectElement;
    s.value = 'lavax';
    s.dispatchEvent(new Event('change', { bubbles: true }));
    expect(document.querySelector('.heroPanel .heroName')?.textContent).toBe('Lavax');
  });
});

describe('Versus intro line (menu-cleanup)', () => {
  it('is one short line per mode, points to Online, and uses no mode words', () => {
    mount();
    const intro = (): string => document.getElementById(ARCADE_INTRO_ID)?.textContent ?? '';
    expect(intro()).toBe(VERSUS_INTRO_AI);
    change(sel('arcadeMode'), 'local');
    expect(intro()).toBe(VERSUS_INTRO_LOCAL);
    for (const t of [VERSUS_INTRO_AI, VERSUS_INTRO_LOCAL]) {
      expect(t.length).toBeLessThanOrEqual(80);
      expect(t).toContain('Online');
      expect(t).not.toMatch(/classic|arcade|ruleset|capture/i);
    }
  });
});

describe('Versus handicap choice', () => {
  it('offers Even / You up / Foe up, defaults to Even, and sends the pick', () => {
    const onStart = vi.fn();
    const page = mount(onStart);
    const h = sel('arcadeHandicap');
    expect([...h.options].map((o) => o.textContent)).toEqual(['Even', 'You up', 'Foe up']);
    expect(h.value).toBe('even');
    change(h, 'player-up');
    page.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(onStart).toHaveBeenCalledWith(expect.objectContaining({ handicap: 'player-up' }));
  });
});

describe('Versus pick best captions', () => {
  const pick = (extra: Record<string, unknown>): HTMLElement => {
    document.body.replaceChildren();
    const page = arcadePickView({
      races: ['sindarosa', 'rokcore', 'lavax'] as CharacterId[],
      levels: [{ value: '2', label: 'Level 2' }],
      current: { player: 'sindarosa', enemy: 'rokcore', level: '2', size: '1', mode: 'ai' },
      onStart: () => undefined,
      onDaily: () => undefined,
      onSurvival: () => undefined,
      ...extra,
    });
    document.body.append(page);
    return page;
  };
  const text = (id: string): string | undefined => document.getElementById(id)?.textContent ?? undefined;
  it('shows both captions and links them to their buttons', () => {
    pick({ dailyBest: 'No result yet today.', survivalBest: 'Best: 3 wins' });
    expect(text('arcadeDailyBest')).toBe('No result yet today.');
    expect(text('arcadeSurvivalBest')).toBe('Best: 3 wins');
    expect(sel('arcadeDaily').getAttribute('aria-describedby')).toBe('arcadeDailyBest');
    expect(sel('arcadeSurvival').getAttribute('aria-describedby')).toBe('arcadeSurvivalBest');
  });
  it('keeps each caption in the same group as its own button, directly after it', () => {
    pick({ dailyBest: 'No result yet today.', survivalBest: 'Best: 3 wins' });
    for (const [btn, cap] of [['arcadeDaily', 'arcadeDailyBest'], ['arcadeSurvival', 'arcadeSurvivalBest']] as const) {
      const b = sel(btn);
      expect(b.nextElementSibling?.id).toBe(cap);
      expect(b.parentElement?.children.length).toBe(2);
    }
    expect(sel('arcadeDaily').parentElement).not.toBe(sel('arcadeSurvival').parentElement);
  });
  it('renders no caption without the props', () => {
    pick({});
    expect(document.getElementById('arcadeDailyBest')).toBeNull();
    expect(document.getElementById('arcadeSurvivalBest')).toBeNull();
    expect(sel('arcadeDaily').hasAttribute('aria-describedby')).toBe(false);
  });
});
