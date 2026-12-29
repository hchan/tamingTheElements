// @vitest-environment happy-dom
// The Versus setup says only what the match does (versus-results-truth-check-1224).
import { describe, expect, it, vi } from 'vitest';
import { createMatch } from '@core/index';
import { ARCADE_CHANGE_ID } from '@ui/screens/arcade-versus-results';
import { arcadeVersusScreen } from './arcade-versus';
import type { ArcadePick } from './arcade-pick';
import { clearBoardRun, newBoardRun } from './board-run';
import { keepBoardRun } from './board-save';
import { browserTourStorage } from './tour-store';
import { flush } from './flow-kit';
import { ctx, deps, h, installArcadeHooks, lastOpts, result, setSel, submit } from './arcade-versus-test-helpers';

vi.mock('../boot/webgl-check', async () => (await import('./arcade-versus-test-helpers')).webglMock());
vi.mock('../boot/phaser-config', async () => (await import('./arcade-versus-test-helpers')).phaserConfigMock());
vi.mock('./arcade-setup', async () => (await import('./arcade-versus-test-helpers')).arcadeSetupMock());

installArcadeHooks();

const q = (sel: string): HTMLElement => ctx.host.querySelector(sel) as HTMLElement;
const text = (sel: string): string => q(sel).textContent;
const value = (sel: string): string => (q(sel) as HTMLSelectElement).value;
const open = (): void => {
  arcadeVersusScreen(deps()).mount(ctx.host);
};
const tile = (hero: string): void => {
  q(`.heroTile[data-hero="${hero}"]`).click();
};
const rowHero = (field: string): string | undefined => q(`#roster-${field}`).dataset['hero'];
/** Submits the picker and returns the pick the match was built from. */
const fight = async (): Promise<ArcadePick> => {
  const before = h.launches.length;
  submit();
  await vi.waitFor(() => { expect(h.launches.length).toBe(before + 1); });
  return h.launches.at(-1)?.pick as ArcadePick;
};
/** The max HP the sim gives the first hero of each side for `pick`. */
const matchLife = async (pick: ArcadePick): Promise<[number, number]> => {
  const { arcadeSetup } = await vi.importActual<typeof import('./arcade-setup')>('./arcade-setup');
  const setup = arcadeSetup(pick, 1);
  const w = createMatch(setup);
  return [w.state.maxHp[0] ?? 0, w.state.maxHp[setup.p1.length] ?? 0];
};
const shownLife = (field: string): number => Number(/HP (\d+)/.exec(text(`#roster-${field} .tsStats`))?.[1]);

describe('team rows match the team that fights', () => {
  it.each([
    ['2', 'pax', ['player', 'partner']],
    ['3', 'curomo', ['player', 'partner', 'partner2']],
  ])('size %s after picking %s as the starter suggests no hero twice', async (size, hero, fields) => {
    open();
    setSel('arcadeSize', '1');
    tile(hero);
    setSel('arcadeSize', size);
    const shown = fields.map(rowHero);
    expect(new Set(shown).size).toBe(fields.length);
    const pick = await fight();
    expect([pick.player, pick.partner, pick.partner2].slice(0, fields.length)).toEqual(shown);
  });

  it("Player 2's suggested bench never repeats Player 2's own pick", async () => {
    open();
    setSel('arcadeMode', 'local');
    setSel('arcadeSize', '1');
    q('#roster-enemy').click(); // aim Player 2
    tile('pax');
    setSel('arcadeSize', '2');
    const shown = ['enemy', 'enemyPartner'].map(rowHero);
    expect(new Set(shown).size).toBe(2);
    const pick = await fight();
    expect([pick.enemy, ...(pick.enemyBench ?? [])]).toEqual(shown);
  });
});

describe('the HP on the picker is the HP in the match', () => {
  it.each(['even', 'player-up', 'enemy-up'])('handicap %s, both sides and the hero panel', async (handicap) => {
    open();
    setSel('arcadeMode', 'ai');
    setSel('arcadeSize', '1');
    tile('rokcore');
    setSel('arcadeHandicap', handicap);
    const mine = shownLife('player');
    const theirs = shownLife('enemy');
    const panel = Number(text('.heroStats dd'));
    const pick = await fight();
    expect(mine).toBe((await matchLife(pick))[0]);
    expect(theirs).toBe((await matchLife(pick))[1]);
    expect(panel).toBe(mine);
  });
});

describe('the computer team', () => {
  it('says the computer draws its partners in a tag team against it, and not between two players', () => {
    open();
    setSel('arcadeMode', 'ai');
    setSel('arcadeSize', '2');
    expect(text('#arcadeTeamHint')).toContain('The computer draws its partners');
    expect(text('#arcadeTeamHint').length).toBeLessThanOrEqual(60);
    setSel('arcadeMode', 'local');
    expect(text('#arcadeTeamHint')).not.toContain('computer');
  });
});

describe('the Board toggle', () => {
  const tick = (): void => { q('#boardToggle').click(); };

  it('with a saved unfinished game says it resumes, not that the choices count', () => {
    keepBoardRun({ ...newBoardRun(5), level: 'hard' }, browserTourStorage());
    open();
    tick();
    expect(text('#boardToggleSub')).toContain('saved');
    expect(text('#boardToggleSub')).toContain('Hard');
    expect(text('#boardToggleSub')).not.toContain('Random heroes');
    expect(ctx.host.textContent).not.toContain('Only the AI level still counts');
    expect(q('#arcadeLevel').closest('.settingsOption')?.hasAttribute('data-locked')).toBe(true);
    window.localStorage.clear();
  });

  it('with a game the browser would not keep says it resumes, without calling it saved', () => {
    const real = Object.getOwnPropertyDescriptor(globalThis, 'localStorage') as PropertyDescriptor;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get: () => {
        throw new DOMException('The operation is insecure.', 'SecurityError');
      },
    });
    try {
      keepBoardRun({ ...newBoardRun(5), level: 'hard' }, browserTourStorage());
      open();
      tick();
      expect(text('#boardToggleSub')).toBe('Your game resumes (Hard AI)');
    } finally {
      clearBoardRun(undefined);
      Object.defineProperty(globalThis, 'localStorage', real);
    }
  });

  it('without a saved game offers a new one at the chosen AI level', () => {
    window.localStorage.clear();
    open();
    tick();
    expect(text('#boardToggleSub')).toContain('Random heroes');
    expect(ctx.host.textContent).toContain('Only the AI level still counts');
    expect(q('#arcadeLevel').closest('.settingsOption')?.hasAttribute('data-locked')).toBe(false);
  });
});

describe('a two-player match does not forget the computer settings', () => {
  const finish = async (pick: ArcadePick): Promise<void> => {
    await flush();
    lastOpts().onResult(result({ pick }));
    q(`#${ARCADE_CHANGE_ID}`).click();
  };

  it('AI level and handicap are back after Change fighters', async () => {
    // Browsers leave disabled controls out of form data; happy-dom does not, so do it here.
    const Base = window.FormData;
    vi.stubGlobal('FormData', class extends Base {
      constructor(form: HTMLFormElement) {
        super(form);
        for (const e of form.querySelectorAll<HTMLSelectElement>('select:disabled')) this.delete(e.name);
      }
    });
    open();
    setSel('arcadeMode', 'ai');
    setSel('arcadeSize', '1');
    setSel('arcadeLevel', 'hard');
    setSel('arcadeHandicap', 'player-up');
    await finish(await fight());
    setSel('arcadeMode', 'local');
    const duel = await fight();
    expect(duel.handicap).toBeUndefined(); // the two-player fight itself stays even
    await finish(duel);
    setSel('arcadeMode', 'ai');
    expect(value('#arcadeLevel')).toBe('hard');
    expect(value('#arcadeHandicap')).toBe('player-up');
    vi.unstubAllGlobals();
  });
});
