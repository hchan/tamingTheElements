// @vitest-environment happy-dom
// A stored pick with a word no dropdown offers must not leave that dropdown blank after the reload.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_UI_FLAGS } from '../platform/flags';

vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('../boot/phaser-config', () => ({ createGame: () => ({ destroy: () => undefined, events: { once: () => undefined } }) }));

const NAMES = ['player', 'partner', 'partner2', 'enemy', 'enemyPartner', 'enemyPartner2', 'size', 'level', 'handicap', 'stage', 'mode', 'hero1', 'hero2', 'hero3'];

/**
 * Words a dropdown was set to that it does not offer: each leaves it blank in a browser. Watched at the setter, because
 * happy-dom does not blank a dropdown the way a browser does.
 */
function watchSelects(): string[] {
  const proto = HTMLSelectElement.prototype;
  const real = Object.getOwnPropertyDescriptor(proto, 'value') as Required<Pick<PropertyDescriptor, 'get' | 'set'>>;
  const bad: string[] = [];
  vi.spyOn(proto, 'value', 'set').mockImplementation(function (this: HTMLSelectElement, v: string) {
    if (![...this.options].some((o) => o.value === v)) bad.push(`${this.name || this.id}=${v}`);
    real.set.call(this, v);
  });
  return bad;
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('a stored pick with a word no dropdown offers', () => {
  it('blanks no dropdown on the Versus and World Tour pickers, also when Who plays changes back', async () => {
    const values = { ...Object.fromEntries(NAMES.map((n) => [n, 'nobody'])), mode: 'local' };
    sessionStorage.setItem('tte.keptPick', JSON.stringify([['versus', { values, mine: [], soloSize: 'nobody' }], ['tour', { values, mine: [] }]]));
    const bad = watchSelects();
    const [versus, cards] = await Promise.all([import('./arcade-versus'), import('./tour-cards')]);
    const host = document.body.appendChild(document.createElement('div'));
    versus.mountArcade(host, { flags: DEFAULT_UI_FLAGS, now: () => 1, navigate: () => undefined, replays: { add: () => Promise.resolve() } });
    document.body.appendChild(cards.pickCard(() => undefined));
    const mode = host.querySelector<HTMLSelectElement>('#arcadeMode');
    expect(mode?.value).toBe('local');
    if (mode) mode.value = 'ai';
    mode?.dispatchEvent(new Event('change', { bubbles: true }));
    expect(bad).toEqual([]);
    versus.unmountArcade();
  }, 60_000);
});
