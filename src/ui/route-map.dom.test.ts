// @vitest-environment happy-dom
// The route map (unreachable-screens-audit-1224): every route is linked from the main menu, directly or through another
// linked screen, or is listed below with the reason it is not. A new screen that nothing links to fails here.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ROUTE_NAMES, defaultScreens, resolveRoute, type ScreenTable } from './router';
import { MENU_ITEMS } from './screens/main-menu';
import { fakeStore, flush } from './screens/settings-kit';
import { settingsScreen } from './screens/settings';

const NOT_LINKED_FROM_MENU: Readonly<Record<string, string>> = {
  main: 'the menu itself, the start of the walk',
  newGame: 'old story game: no entry since the menu became World Tour, Versus, Online, Settings, Help',
  garrison: 'old story game: linked only from its own screens (results, objectives)',
  currentObjectives: 'old story game: linked from its battle results',
  battleground: 'old story game: the objectives screen passes through it to the garrison',
  loading: 'old story game: the battle itself, entered from the garrison',
  victory: 'old story game: the results of a battle',
  defeat: 'old story game: lost battles show on the results route, nothing opens this one',
  character: 'nothing links it: it needs the id of a hero in an old story save',
  race: 'nothing links it: its numbers are the old story ones, not the Versus ones',
  exit: 'empty page with a Back link, typed address only',
  gameMaster: 'development and test builds only',
};

let container: HTMLElement;

beforeEach(() => {
  localStorage.clear();
  window.location.hash = '';
  container = document.createElement('div');
  document.body.append(container);
});

afterEach(() => {
  document.body.replaceChildren();
});

/** Mounts every screen found, starting with the menu entries, and follows its links. */
async function walk(): Promise<{ reached: Set<string>; dead: string[] }> {
  const screens: ScreenTable = { ...defaultScreens(), settings: () => settingsScreen(fakeStore()) };
  const queue = MENU_ITEMS.map((i) => i.route) as (keyof ScreenTable)[];
  const reached = new Set<string>(queue);
  const dead: string[] = [];
  for (let name = queue.shift(); name !== undefined; name = queue.shift()) {
    const screen = screens[name](null);
    screen.mount(container);
    await flush();
    for (const a of container.querySelectorAll('a[href^="#"]')) {
      const href = a.getAttribute('href') ?? '';
      const to = resolveRoute(href).name;
      if (to === 'main') {
        if (href !== '#main') dead.push(`${name}: ${href}`);
      } else if (!reached.has(to)) {
        reached.add(to);
        queue.push(to);
      }
    }
    screen.unmount();
    container.replaceChildren();
  }
  return { reached, dead };
}

describe('route map', () => {
  it('every route is linked from the main menu or listed with a reason', async () => {
    const { reached } = await walk();
    const listed = Object.keys(NOT_LINKED_FROM_MENU);
    expect(listed.filter((r) => reached.has(r)), 'listed as not linked, but a link leads there').toEqual([]);
    expect([...reached, ...listed].sort()).toEqual([...ROUTE_NAMES].sort());
  });

  it('no link on a screen reachable from the menu is dead', async () => {
    expect((await walk()).dead).toEqual([]);
  });
});
