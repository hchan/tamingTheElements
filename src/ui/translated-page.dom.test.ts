// @vitest-environment happy-dom
// The browser's "Translate this page" swaps every text node for <font><font>other words</font></font> (translator-kit.ts).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPadNav, SETTLE_MS } from './pad-nav';
import { isTranslated, translatePage } from './translator-kit';
import { guideContent } from './screens/guide';
import { helpScreen } from './screens/help';
import { heroGrid, heroPanel } from './screens/hero-panel';
import { keyBindingsScreen } from './screens/key-bindings';
import { teamStack } from './screens/team-stack';
import { tourCardView, tourSplashView } from './screens/tour';
import { tutorialOverlay } from './screens/tutorial-overlay';

const B = 1;
const must = <T>(v: T | null | undefined): T => {
  if (v === null || v === undefined) throw new Error('missing');
  return v;
};
const mount = <T extends Element>(node: T): T => {
  document.body.append(node);
  return node;
};
const words = (root: ParentNode, selector: string): string[] => [...root.querySelectorAll(selector)].map((n) => n.textContent);
/** Every match reads the same after translation as before it. */
const keptAsWritten = (root: ParentNode, selector: string): void => {
  const before = words(root, selector);
  expect(before.length, selector).toBeGreaterThan(0);
  translatePage();
  expect(words(root, selector)).toEqual(before);
};

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'getGamepads');
  document.body.replaceChildren();
});

describe('a translated page with a gamepad', () => {
  it('keeps B away from a fight that is still downloading', () => {
    let down: number[] = [];
    const buttons = () => Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: 0 }));
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true,
      value: () => [{ index: 0, connected: true, axes: [0, 0], buttons: buttons() }],
    });
    const poll = createPadNav(document);
    const battle = document.createElement('div');
    battle.id = 'battle';
    const heading = document.createElement('h1');
    heading.textContent = 'Loading...';
    battle.append(heading);
    mount(battle);
    const escapes = vi.fn();
    document.body.addEventListener('keydown', (e) => { if (e.key === 'Escape') escapes(); });
    poll(16);
    translatePage();
    poll(32);
    down = [B];
    poll(32 + SETTLE_MS);
    down = [];
    poll(48 + SETTLE_MS);
    expect(escapes).not.toHaveBeenCalled();
  });

  it('does not rewrite the splash skip line every frame', () => {
    let frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f));
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [] });
    const frame = (): void => {
      const due = frames;
      frames = [];
      for (const f of due) f(0);
    };
    const side = { who: 'You', name: 'Fiara (fire)', element: 'fire' };
    const icon = () => document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const page = mount(tourSplashView('Stage 1 of 9', side, { ...side, who: 'Opponent' }, icon));
    frame();
    translatePage();
    frame();
    expect(isTranslated(page.lastElementChild)).toBe(true);
  });
});

describe('a translated practice card', () => {
  it('rewrites a line only when its words change', () => {
    const overlay = tutorialOverlay({ onSkip: () => undefined, reducedMotion: true });
    mount(overlay.root);
    const lesson = (title: string) => ({ title, prompt: 'Press the key.' }) as Parameters<typeof overlay.setLesson>[0];
    overlay.setLesson(lesson('Walk'), 0, 3);
    overlay.setPadHint('Pad: press A.');
    translatePage();
    overlay.setLesson(lesson('Walk'), 0, 3);
    overlay.setPadHint('Pad: press A.');
    const lines = [...overlay.root.querySelectorAll('#tutorialPad, h2, h3, p')];
    expect(lines.length).toBeGreaterThanOrEqual(3);
    expect(lines.map(isTranslated)).toEqual(lines.map(() => true));
    overlay.setLesson(lesson('Attack'), 1, 3);
    expect(overlay.root.textContent).toContain('Attack');
    expect(overlay.root.textContent).toContain('2 of 3');
    translatePage();
    overlay.showDone('Well done.');
    expect(overlay.root.textContent).toContain('Well done.');
    expect(overlay.root.textContent).toContain('Practice complete');
  });
});

describe('key names on a translated page', () => {
  it('stay as written on Help, while the words around them translate', () => {
    const root = mount(document.createElement('div'));
    const help = helpScreen();
    help.mount(root);
    keptAsWritten(root, 'kbd');
    expect(isTranslated(root.querySelector('h1'))).toBe(true);
    help.unmount();
  });

  it('stay as written on the Guide', () => {
    const root = mount(document.createElement('div'));
    const guide = guideContent();
    guide.mount(root);
    keptAsWritten(root, '.guideCommon .guideKey');
    keptAsWritten(root, '.guideCommon .guideCardName');
    guide.unmount();
  });

  it('stay as written on a World Tour card', () => {
    const card = mount(tourCardView({
      id: 'card', heading: 'Keys', lines: [], actions: [],
      facts: [{ key: 'keys', label: 'Keys', rows: [[{ keys: ['Space', 'J'], action: 'attack' }]] }],
    }));
    keptAsWritten(card, 'kbd');
  });

  it('stay as written on Key Bindings, and the capture prompt still translates', () => {
    const root = mount(document.createElement('div'));
    const screen = keyBindingsScreen();
    screen.mount(root);
    const fixed = must([...root.querySelectorAll('table')].at(-1));
    const bound = (): string[] => [...root.querySelectorAll('button[id^="bind-"]')].map((b) => b.textContent).filter((t) => !t.endsWith('None'));
    const before = bound();
    translatePage();
    expect(bound()).toEqual(before);
    expect(fixed.textContent).toContain('ESCAPE');
    expect(fixed.textContent).not.toContain('~ESCAPE');
    const button = must(root.querySelector<HTMLButtonElement>('#bind-dash-0'));
    button.click();
    translatePage();
    expect(isTranslated(button)).toBe(true);
    screen.unmount();
  });
});

describe('hero and ability names on a translated page', () => {
  it('stay as written in the hero grid and the hero panel', () => {
    const { grid } = heroGrid({ races: ['fiara', 'treenoc'] as never });
    mount(grid);
    keptAsWritten(grid, '.heroTileName');
    const panel = heroPanel();
    mount(panel.node);
    panel.show('fiara' as never);
    keptAsWritten(panel.node, '.heroName');
    keptAsWritten(panel.node, '.heroAbility b');
    keptAsWritten(panel.node, '.heroKey');
  });

  it('stay as written on the team list', () => {
    const stack = teamStack({
      side: 'P1', aimed: false, ready: false, onRowClick: () => undefined, onRowRemove: () => undefined,
      rows: [{ state: 'mine', hero: { id: 'fiara', name: 'Fiara' }, id: 'a' }],
    });
    mount(stack.el);
    keptAsWritten(stack.el, '.tsName');
  });
});
