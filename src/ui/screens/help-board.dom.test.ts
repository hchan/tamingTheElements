// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BOARD_ROSTER, BOARD_SIZE, MAX_PER_ELEMENT, MAX_ROUNDS, NEXUS_HOLD_TURNS, ROUNDS_TO_WIN, TEAM_SIZE, powerPointsFor, reachOf,
} from '@core/index';
import { FORBIDDEN_WORDS_RE } from '../forbidden-words-testkit';
import { helpScreen } from './help';

afterEach(() => {
  document.body.replaceChildren();
});

/** Mounts Help and waits for the Board section's lazy body; returns the section. */
async function boardSection(): Promise<HTMLElement> {
  const root = document.createElement('div');
  document.body.append(root);
  helpScreen().mount(root);
  const section = document.getElementById('helpBoardHeading')?.closest('section');
  expect(section, 'Help has no Board section').toBeTruthy();
  await vi.waitFor(() => { expect(section?.querySelectorAll('li').length).toBeGreaterThan(0); }, { timeout: 5000 });
  return section as HTMLElement;
}

describe('Help: the Board section', () => {
  it('is a closed section with its own Jump to chip', async () => {
    const section = await boardSection();
    expect(section.querySelector('h2')?.textContent).toBe('The Board');
    expect(section.querySelector('details')?.hasAttribute('open')).toBe(false);
    const chip = [...document.querySelectorAll<HTMLButtonElement>('nav.helpJump button')].find((b) => b.textContent === 'The Board');
    expect(chip?.dataset['target']).toBe('helpBoardHeading');
    // The body sits between the summary and Back to top, like the other sections.
    expect(section.querySelector('details')?.lastElementChild?.classList.contains('helpTop')).toBe(true);
  });

  it('takes its numbers from the board constants', async () => {
    const text = (await boardSection()).textContent;
    const reaches = BOARD_ROSTER.map((h) => reachOf(h.speed));
    for (const phrase of [
      `${String(BOARD_SIZE)} by ${String(BOARD_SIZE)}`,
      `${String(TEAM_SIZE)} random heroes, ${String(MAX_PER_ELEMENT)} of each element`,
      `${String(Math.min(...reaches))} to ${String(Math.max(...reaches))} squares`,
      `Win ${String(ROUNDS_TO_WIN)} rounds`,
      `${String(powerPointsFor(1).length)} power points`,
      `end of ${String(NEXUS_HOLD_TURNS)} of your turns in a row`,
      `After ${String(MAX_ROUNDS)} rounds`,
    ]) expect(text).toContain(phrase);
  });

  it('covers switching on, contests, healing, endings and the controls in short plain lines', async () => {
    const section = await boardSection();
    const heads = [...section.querySelectorAll('h3')].map((h) => h.textContent);
    expect(heads).toEqual(['Start', 'Moving', 'Contests', 'Healing and power points', 'How a game ends', 'Board controls']);
    const text = section.textContent;
    for (const w of ['Tick Board on Versus', 'earth, water, air, fire', 'does not win', 'Backspace', 'WASD', 'left stick']) expect(text).toContain(w);
    expect(text).not.toMatch(FORBIDDEN_WORDS_RE);
    for (const li of section.querySelectorAll('li')) expect(li.textContent.length, li.textContent).toBeLessThanOrEqual(100);
  });

  it('says a game is kept on leaving, giving up asks first, the D-pad moves and a result card ends it', async () => {
    const lines = [...(await boardSection()).querySelectorAll('li')].map((li) => li.textContent);
    const line = (start: string): string => lines.find((l) => l.startsWith(start)) ?? '';
    expect(line('Tick Board on Versus')).toContain('need not pick heroes');
    expect(line('Esc')).toContain('drops a picked hero');
    expect(line('Esc')).toContain('the game is kept');
    expect(lines).toContain('Start the Board again to carry on.');
    expect(line('Backspace')).toContain('press it again');
    expect(line('Gamepad')).toContain('left stick or D-pad');
    expect(lines).toContain('A result card then offers a new game or the menu.');
  });
});
