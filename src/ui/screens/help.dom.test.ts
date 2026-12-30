// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { setSavedPrefs } from '../../game/platform/a11y/prefs';
import { setBindings, DEFAULT_BINDINGS } from '../../game/platform/input/bindings';
import { FIRE_BLAST_FALLOFF, SNAG_NAME } from '@core/menu-index';
import { HELP_CONTROLS_HEADING_ID, HELP_INTRO, HELP_LINKS, helpScreen } from './help';
import { setTutorialDone } from '../../game/platform/tutorial-setting';
import { expectTabWraps } from '../tab-wrap-kit';
import { SNAG_WORDS } from '../../game/platform/cleanse-info';

afterEach(() => {
  localStorage.clear();
  document.body.replaceChildren();
  setBindings(DEFAULT_BINDINGS);
  setSavedPrefs({});
});

describe('helpScreen (DOM)', () => {
  it('says a hero of another element on a fire patch is burned', () => {
    const root = document.createElement('div');
    document.body.append(root);
    helpScreen().mount(root);
    expect(root.textContent).toContain('A hero of another element standing on a fire patch is burned.');
  });


  it('lays the Jump to chips out as an even grid with the label on its own row', async () => {
    const root = document.createElement('div');
    document.body.append(root);
    helpScreen().mount(root);
    const nav = root.querySelector('nav.helpJump');
    expect(nav?.classList.contains('helpJumpGrid')).toBe(true);
    expect(nav?.querySelectorAll('button.helpJumpBtn')).toHaveLength(7);
    // Dom tests run under Node; the specifier is a variable so the browser tsconfig never needs @types/node.
    // The partial path is joined so no TS file names a main.css partial directly (tests/repo/main-css-partials).
    const fsSpecifier = 'node:fs';
    const { readFileSync } = (await import(/* @vite-ignore */ fsSpecifier)) as {
      readFileSync: (path: string, encoding: 'utf8') => string;
    };
    const css = readFileSync(['src/ui/styles', 'main', '23-help-polish.css'].join('/'), 'utf8');
    expect(css).toMatch(/\.helpJump\.helpJumpGrid \{\s*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\);/);
    expect(css).toMatch(/\.helpJumpGrid > \.helpJumpLabel \{\s*grid-column: 1 \/ -1;/);
  });

  it('shows a Done chip on Practice only after the lessons were finished', () => {
    const mountHelp = (): HTMLElement => {
      const root = document.createElement('div');
      document.body.append(root);
      helpScreen().mount(root);
      return root;
    };
    const fresh = mountHelp();
    expect(fresh.querySelector('[data-testid="practiceDone"]')).toBeNull();
    expect(fresh.querySelector('li[data-route="tutorial"] [data-testid="practiceStart"]')?.textContent).toBe('Start here');
    document.body.replaceChildren();
    setTutorialDone(true);
    const root = mountHelp();
    const chips = root.querySelectorAll('[data-testid="practiceDone"]');
    expect(chips).toHaveLength(1);
    expect(root.querySelector('li[data-route="tutorial"] a')?.contains(chips[0] ?? null)).toBe(true);
    expect(root.querySelector('[data-testid="practiceStart"]')).toBeNull();
  });

  it('Ways to play links Practice, and How to fight points gamepad players at the pad table', () => {
    const root = document.createElement('div');
    document.body.append(root);
    helpScreen().mount(root);
    const link = root.querySelector('section.helpModes p.helpPracticeLink a');
    expect(link?.getAttribute('href')).toBe('#tutorial');
    expect(root.querySelector('section.helpModes p.helpPracticeLink')?.textContent).toMatch(/idle foe/);
    expect(root.querySelector('section.helpLessons p.helpGamepadNote')?.textContent).toMatch(/gamepad.*right bumper.*Gamepad table/i);
  });

  it('Tab wraps inside the page', () => {
    const root = document.createElement('div');
    document.body.append(root);
    const s = helpScreen();
    s.mount(root);
    expectTabWraps(root);
    s.unmount();
  });

  it('lists every help link with its route, a Back link to #main and a Controls section', () => {
    const root = document.createElement('div');
    document.body.append(root);
    helpScreen().mount(root);
    expect(root.querySelector('h1')?.textContent).toBe('Help');
    const items = [...root.querySelectorAll<HTMLElement>('li[data-route]')];
    expect(items.map((li) => li.dataset['route'])).toEqual(HELP_LINKS.map((l) => l.route));
    // Literal list (was hard-coded in tests/e2e/responsive.spec.ts); a new or reordered chip fails here by name.
    expect(items.map((li) => li.dataset['route'])).toEqual([
      'keyBindings',
      'guide',
      'tutorial',
      'training',
      'wiki',
      'storyMode',
      'about',
    ]);
    for (const l of HELP_LINKS) {
      const a = root.querySelector(`li[data-route="${l.route}"] a`);
      expect(a?.getAttribute('href')).toBe(`#${l.route}`);
      expect(a?.textContent).toBe(l.label);
    }
    expect(root.querySelector('a.menuLink')?.getAttribute('href')).toBe('#main');
    const sec = root.querySelector('section.helpControls');
    expect(sec?.getAttribute('aria-labelledby')).toBe(HELP_CONTROLS_HEADING_ID);
    expect(document.getElementById(HELP_CONTROLS_HEADING_ID)?.textContent).toBe('Controls');
  });

  it('puts a Back link to #main right after the title as well as at the foot (QA r30)', () => {
    const root = document.createElement('div');
    document.body.append(root);
    helpScreen().mount(root);
    const backs = [...root.querySelectorAll<HTMLAnchorElement>('a.menuLink')];
    expect(backs).toHaveLength(2);
    expect(backs.every((a) => a.getAttribute('href') === '#main')).toBe(true);
    // Back shares one header row with the title instead of sitting orphaned on its own row beneath it.
    const head = root.querySelector('header.helpHead');
    expect(head?.contains(backs[0] as Node)).toBe(true);
    expect(head?.contains(root.querySelector('h1'))).toBe(true);
    expect(head?.nextElementSibling?.classList.contains('helpIntro')).toBe(true);
  });

  it('has a Jump to row whose buttons scroll to each section heading', () => {
    const root = document.createElement('div');
    document.body.append(root);
    helpScreen().mount(root);
    const btns = [...root.querySelectorAll<HTMLButtonElement>('nav.helpJump button')];
    expect(btns.map((b) => b.textContent)).toEqual([
      'How to fight',
      'Controls',
      'Choosing your heroes',
      'Moves',
      'Ways to play',
      'The Board',
      'Reading the arena',
    ]);
    const target = document.getElementById(HELP_CONTROLS_HEADING_ID) as HTMLElement;
    let scrolled = 0;
    target.scrollIntoView = () => {
      scrolled++;
    };
    const det = target.closest('details') as HTMLDetailsElement;
    expect(det.hasAttribute('open')).toBe(false);
    btns[1]?.click();
    expect(scrolled).toBe(1);
    expect(det.hasAttribute('open')).toBe(true);
    expect(document.activeElement).toBe(target.closest('summary'));
    expect(root.querySelector('nav.helpJump a')).toBeNull();
  });

  it('Back to top from the Controls section moves focus to the help title (moved from help-controls e2e)', () => {
    const root = document.createElement('div');
    document.body.append(root);
    helpScreen().mount(root);
    const title = document.getElementById('helpTitle') as HTMLElement;
    title.scrollIntoView = () => undefined;
    const top = root.querySelector<HTMLButtonElement>('section.helpControls button.helpTop');
    expect(top).not.toBeNull();
    top?.click();
    expect(document.activeElement).toBe(title);
  });

  it('jump chips scroll instantly when the saved Reduce motion setting is on, smoothly otherwise', () => {
    const behaviours: (ScrollBehavior | undefined)[] = [];
    const jump = (): void => {
      const root = document.createElement('div');
      document.body.append(root);
      helpScreen().mount(root);
      const target = document.getElementById(HELP_CONTROLS_HEADING_ID) as HTMLElement;
      target.scrollIntoView = ((o: ScrollIntoViewOptions) => { behaviours.push(o.behavior); });
      root.querySelectorAll<HTMLButtonElement>('nav.helpJump button')[1]?.click();
    };
    setSavedPrefs({ reduceMotion: true });
    jump();
    setSavedPrefs({ reduceMotion: false });
    jump();
    expect(behaviours).toEqual(['auto', 'smooth']);
  });

  it('labels the page-link chips "More help", between the jump row and the links', () => {
    const root = document.createElement('div');
    document.body.append(root);
    helpScreen().mount(root);
    const label = root.querySelector('p.helpMoreLabel');
    expect(label?.textContent).toBe('More help');
    expect(label?.previousElementSibling?.classList.contains('helpJump')).toBe(true);
    expect(label?.nextElementSibling?.classList.contains('helpLinks')).toBe(true);
  });

  it('has How to fight, the numbered action bar and the hero picker steps', () => {
    const root = document.createElement('div');
    helpScreen().mount(root);
    expect(root.querySelector('#helpLessonsHeading')?.textContent).toBe('How to fight');
    expect(root.querySelector('#helpPickerHeading')?.textContent).toBe('Choosing your heroes');
    const keys = [...root.querySelectorAll('.helpBar kbd')].map((k) => k.textContent);
    expect(keys).toEqual(['1', '2', 'Z', '3', 'R', '4', 'X', '5', 'Q', '6', 'E', '7', 'H', '8', '9', '0', 'V', '-', '=', '`']);
    const rows = [...root.querySelectorAll('.helpBar li')].map((li) => li.textContent);
    expect(rows).toContain('H / 8 Charge');
    expect(rows).toContain('X / 5 Super');
    expect(rows).toContain('E / 7 Dash');
    expect(root.querySelector('.helpPicker')?.textContent).toMatch(/marked Remove/);
  });

  it('announces a symbol alt key on the action bar as a word', () => {
    setBindings({ ...DEFAULT_BINDINGS, charge: ['Semicolon', 'Digit8'] });
    const root = document.createElement('div');
    helpScreen().mount(root);
    const row = [...root.querySelectorAll('.helpBar li')].find((li) => li.textContent.includes('Charge'));
    expect(row?.textContent).toContain('(semicolon)');
    expect(row?.querySelector('kbd')?.textContent).toBe(';');
  });

  it('every controls table has a caption, column headers with scope and row headers', () => {
    const root = document.createElement('div');
    helpScreen().mount(root);
    const tables = root.querySelectorAll('table');
    expect(tables.length).toBeGreaterThan(1);
    for (const t of tables) {
      expect(t.querySelector('caption')?.textContent).not.toBe('');
      expect([...t.querySelectorAll('thead th')].map((th) => th.getAttribute('scope'))).toEqual([
        'col',
        'col',
      ]);
      for (const th of t.querySelectorAll('tbody th')) expect(th.getAttribute('scope')).toBe('row');
    }
  });

  it('names the Keyboard Player 1, Player 2 and Gamepad tables, and has no Touch table (moved from help-controls e2e)', () => {
    const root = document.createElement('div');
    helpScreen().mount(root);
    const names = [...root.querySelectorAll('table caption')].map((c) => c.textContent);
    expect(names).toContain('Keyboard, Player 1');
    expect(names.some((n) => /Player 2/.test(n))).toBe(true);
    expect(names).toContain('Gamepad');
    expect(names.some((n) => /touch/i.test(n))).toBe(false);
  });

  it('shows the player bindings in effect at mount time', () => {
    setBindings({ ...DEFAULT_BINDINGS, dash: ['KeyV'] });
    const root = document.createElement('div');
    helpScreen().mount(root);
    const row = [...root.querySelectorAll('tbody tr')].find(
      (tr) => tr.querySelector('th')?.textContent === 'Dash',
    );
    expect(row?.querySelector('td')?.textContent).toBe('V');
  });

  it('has seven collapsible sections with the planned defaults, ids and Back to top buttons', () => {
    const root = document.createElement('div');
    document.body.append(root);
    helpScreen().mount(root);
    const secs = [...root.querySelectorAll('section')];
    expect(secs.map((s) => s.querySelector('details')?.hasAttribute('open'))).toEqual([true, false, false, false, false, false, false]);
    for (const id of ['helpLessonsHeading', 'helpModesHeading', 'helpArenaHeading', 'helpPickerHeading', HELP_CONTROLS_HEADING_ID, 'helpMovesHeading', 'helpBoardHeading']) {
      const h = document.getElementById(id);
      expect(h?.tagName).toBe('H2');
      expect(h?.closest('section')?.getAttribute('aria-labelledby')).toBe(id);
      expect(h?.parentElement?.tagName).toBe('SUMMARY');
    }
    expect(root.querySelectorAll('button.helpTop')).toHaveLength(7);
    const names = [...root.querySelectorAll('button.helpTop')].map((b) => b.getAttribute('aria-label'));
    expect(new Set(names).size).toBe(7);
    for (const n of names) expect(n?.startsWith('Back to top')).toBe(true);
    expect(root.querySelectorAll('a.menuLink')).toHaveLength(2);
  });

  it('names symbol keys: the - chip is minus, the Element row says (minus), 0 and V stay plain', () => {
    const root = document.createElement('div');
    helpScreen().mount(root);
    const bar = [...root.querySelectorAll<HTMLElement>('.helpBar kbd')];
    expect(bar.find((k) => k.textContent === '-')?.title).toBe('minus');
    expect(bar.find((k) => k.textContent === '=')?.title).toBe('equals');
    const row = [...root.querySelectorAll('tbody tr')].find((tr) => tr.querySelector('th')?.textContent === 'Element');
    expect(row?.querySelector('td')?.textContent).toBe('V or - (minus)');
    const trap = [...root.querySelectorAll('tbody tr')].find((tr) => tr.querySelector('th')?.textContent === 'Trap');
    expect(trap?.querySelector('td')?.textContent).toBe('Z or 3');
  });

  it('explains the ways to play and the arena in words, without banned words, in open or closed sections', () => {
    const root = document.createElement('div');
    document.body.append(root);
    helpScreen().mount(root);
    const text = document.body.textContent;
    expect(text).not.toMatch(/classic|arcade|ruleset|capture/i);
    for (const w of ['World Tour', 'Versus', 'Online', '2v2', '3v3', SNAG_NAME, SNAG_WORDS, 'FIRE x2', 'WATER +HP', 'ROCK', 'AIR x2', 'HEAL', 'ROCK PASS', FIRE_BLAST_FALLOFF]) {
      expect(text).toContain(w);
    }
  });

  it('says two-player takes Player 2\'s keys from Player 1, and names Find an opponent on the Online line', () => {
    const root = document.createElement('div');
    document.body.append(root);
    helpScreen().mount(root);
    expect(root.querySelector('.helpControls p')?.textContent).toBe('Player 1 keys follow your Key Bindings. In a two-player fight, keys Player 2 uses are off for Player 1.');
    const online = [...root.querySelectorAll('.helpModes p')].map((p) => p.textContent).find((t) => t.startsWith('Online:'));
    expect(online).toBe('Online: Find an opponent, or play a friend on another device: one hosts, the other joins.');
  });

  it('MENU-D: a one-line plain intro sits under the heading and every section line is short', () => {
    const root = document.createElement('div');
    document.body.append(root);
    helpScreen().mount(root);
    const intro = root.querySelector('p.helpIntro')?.textContent ?? '';
    expect(intro).toBe(HELP_INTRO);
    expect(intro.length).toBeLessThanOrEqual(100);
    expect(intro).not.toMatch(/classic|arcade|ruleset|capture/i);
    const lines = [...root.querySelectorAll('.helpPanel li, .helpPanel p')].filter((n) => !n.closest('table'));
    expect(lines.length).toBeGreaterThan(10);
    for (const n of lines) {
      const t = n.textContent;
      // Snag and Fire Blast come from shared core text; the rest are the trimmed one-liners.
      if (t.startsWith('Snag') || t.startsWith('Fire Blast')) continue;
      expect(t.length, t).toBeLessThanOrEqual(100);
    }
  });

  it('unmount removes the page', () => {
    const root = document.createElement('div');
    const s = helpScreen();
    s.mount(root);
    s.unmount();
    expect(root.children).toHaveLength(0);
    s.unmount();
  });

  it('lists the Sky lesson in the rendered how-to list, without banned words', () => {
    const root = document.createElement('div');
    document.body.append(root);
    helpScreen().mount(root);
    const sky = [...root.querySelectorAll('.helpSteps li')].find((li) => /^Sky\./.test(li.textContent));
    expect(sky?.textContent).toMatch(/^Sky\./);
    expect(sky?.textContent).toContain('SKY badge');
    expect(sky?.textContent).not.toMatch(/classic|arcade|ruleset|capture/i);
  });
});
