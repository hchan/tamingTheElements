// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  // Only what the Arena, the Hud and their modules touch: the scene surface itself is the fake.
  function Scene(): void {}
  const Events = { SHUTDOWN: 'shutdown', DESTROY: 'destroy' };
  const Phaser = { WEBGL: 2, Scale: { FIT: 3, CENTER_BOTH: 4 }, Scene, Game: function Game(): void {}, Math: { Vector2: class { constructor(public x: number, public y: number) {} } }, Events: {}, Scenes: { Events }, GameObjects: { Text: function Text(): void {} }, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: { Events: { COMPLETE: 'complete' } }, Cameras: {}, Physics: {} };
  return { default: Phaser, ...Phaser };
});
const shared = vi.hoisted(() => ({ notified: [] as string[], settings: { reduceMotion: false, highContrast: false, showNumbers: true } }));
vi.mock('../platform/storage/notices', async (real) => ({ ...(await real<Record<string, unknown>>()), notify: (t: string) => { shared.notified.push(t); } }));
vi.mock('../platform/a11y/prefs', async (real) => ({ ...(await real<Record<string, unknown>>()), getPrefs: () => shared.settings }));
vi.mock('../platform/damage-numbers-setting', async (real) => ({ ...(await real<Record<string, unknown>>()), readDamageNumbers: () => shared.settings.showNumbers }));

import { MOMENTS, playMoment } from './random-fight-moments-testkit';
import { planFight, playFight } from './random-fight-testkit';

const { env, stdout } = (globalThis as unknown as { process: { env: Record<string, string | undefined>; stdout: { write: (s: string) => void } } }).process;
const SEEDS = env['FIGHT_SEEDS']?.split(',').map(Number) ?? [3]; // 2v2 with two local players
const FRAMES = Number(env['FIGHT_FRAMES'] ?? 1000); // the whole file in under 20 s

describe('the rare moments of a fight drawn with the HUD', () => {
  const said = new Map<string, string[]>();
  it.each(Object.entries(MOMENTS))('%s', async (name, moment) => {
    const r = await playMoment(moment, shared.settings);
    said.set(name, r.lines);
    if (env['FIGHT_LOG']) stdout.write(`MOMENT ${name}\n${JSON.stringify(r.seen, null, 1)}\n${JSON.stringify(r.lines)}\n`);
    expect(r.missed).toEqual([]);
    expect(r.problems).toEqual([]);
    expect(shared.notified).toEqual([]);
  }, 240_000);

  // Core fault (rules/round.ts): sudden death starts on floor(10% of max life), so the time-out compares rounding
  // remainders (58/588 is 98 per mille, 71/717 is 99). Delete `.fails` with the fix.
  it.fails('an untouched sudden death is drawn, not lost', () => {
    expect(said.get('tiedTimeOut')?.join(' ')).toContain('The match ended in a draw.');
  });
});

describe('random fights drawn with the HUD', () => {
  it('show, say and play only what the fight holds', async () => {
    const found: string[] = [];
    const seen = { kinds: new Set<number>(), words: new Set<string>(), atFight: new Set<string>(), ended: 0 };
    for (const seed of SEEDS) {
      const plan = planFight(seed);
      const r = await playFight(plan, shared.settings, FRAMES);
      for (const [what, where] of r.problems) found.push(`seed ${String(seed)}: ${what} @ ${where}`);
      if (env['FIGHT_LOG']) stdout.write(`FIGHT ${String(seed)} ${String(r.ticks)} ${String(r.ended)} ${String(r.rounds)} ${JSON.stringify([...r.problems])}\n`);
      for (const k of r.kinds) seen.kinds.add(k);
      for (const w of r.words) seen.words.add(w);
      for (const w of r.wordsAtFight) seen.atFight.add(w.replace(/\d+/g, '#'));
      if (r.ended) seen.ended++;
    }
    if (env['FIGHT_LOG']) stdout.write(`ENDED ${String(seen.ended)}\nKINDS ${[...seen.kinds].sort((a, b) => a - b).join()}\nWORDS ${JSON.stringify([...seen.words].sort())}\nATFIGHT ${JSON.stringify([...seen.atFight].sort())}\n`);
    expect(shared.notified).toEqual([]);
    expect(found).toEqual([]);
  }, 600_000);
});
