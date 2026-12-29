// The three scripted goldens of the SIM_VERSION 192 rules (arcade-rest-walls, arcade-top-wall, arcade-time-over), which
// no other golden reached: the rest rule on a hero above its cap, the wide shot fired point-blank into the left or top
// wall (and parried there), and the time-over score with the sudden-death round. All 1v1 or 2v2.
// tests/repo/arcade-rules-golden.test.ts pins the events that prove each script still reaches its rule.
import { characterId } from '../../src/core/data/ids';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import type { MatchSetup } from '../../src/core/sim/match';
import { SIM_VERSION } from '../../src/core/version';
import type { ArcadeScript } from './arcade-moves';
import { buildScript, Cmd, Track } from './arcade-script';

const { up, left, right, primary, secondary, guard, swap1 } = Cmd;

function rulesSetup(seed: number, p1: readonly string[], p2: readonly string[]): MatchSetup {
  const hero = (name: string) => ({ character: characterId(name), xp: 1 });
  return { simVersion: SIM_VERSION, seed, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1, p1: p1.map(hero), p2: p2.map(hero) };
}

/** A rest tick on a benched hero above its cap, then two point-blank filaments at the left wall (the second is parried). */
export function restWallScript(): ArcadeScript {
  const p1 = new Track();
  const p2 = new Track();
  p1.until(80);
  p2.until(80).step('walk up', left, 60);
  for (let i = 0; i < 6; i++) p2.tap('filament', primary, 1, 59);
  p1.until(p2.tick + 60).tap('tag out, hurt', swap1).wait(400).tap('tag back', swap1).wait(30);
  p1.tap('fire heal', primary, 1, 60).wait(150).tap('tag out above the rest cap', swap1).wait(60);
  // Left wall: pax stands on it, hyalia walks into him and fires while she still overlaps him.
  p1.step('pax to the left wall', left, 260);
  p2.until(p1.tick).step('hyalia walks into pax', left, 250).step('filament from on top of him', left | primary, 1);
  p2.step('stay on him', left, 78).step('filament into his guard', left | primary, 1).step('stay', left, 100);
  p1.until(p2.tick - 103).step('parry at the wall', guard, 4);
  return { file: 'arcade-rest-walls', setup: rulesSetup(0x192a, ['fiara', 'pax'], ['hyalia', 'lavax']), inputs: buildScript(p1, p2) };
}

/** A tall Crimson Fire straight up from a hero standing just under the top wall. */
export function topWallScript(): ArcadeScript {
  const p1 = new Track();
  const p2 = new Track();
  p1.until(80).step('to the top wall', up, 90).until(250).step('walk into him', right, 12);
  p2.until(80).step('to the top wall', up, 90).step('walk under the foe', left, 88);
  p2.step('crimson fire straight up', left | primary, 1).step('hold', 0, 40);
  return { file: 'arcade-top-wall', setup: rulesSetup(0x192e, ['zephra'], ['lavax']), inputs: buildScript(p1, p2) };
}

/** A round 1 time over that is a draw only when life is floored once per team, then a drawn round 2 and a drawn sudden death. */
export function timeOverScript(): ArcadeScript {
  const p1 = new Track();
  const p2 = new Track();
  p1.until(80);
  for (let i = 0; i < 2; i++) p1.tap('fireball at hyalia', secondary, 1, 89);
  p1.until(400).tap('tag to pax', swap1);
  p2.until(450);
  for (let i = 0; i < 2; i++) p2.tap('filament on pax', primary, 1, 89);
  p1.until(800).tap('tag back to fiara, pax rests', swap1);
  p2.until(850);
  for (let i = 0; i < 2; i++) p2.tap('filament on fiara', primary, 1, 89);
  // Fiara must get exactly 7 rest heals back before the round-1 time over (tick 4598): tag 75 ticks before it.
  p1.until(4523).tap('late tag, fiara rests a few beats', swap1);
  return { file: 'arcade-time-over', setup: rulesSetup(0x192c, ['fiara', 'pax'], ['hyalia', 'lavax']), inputs: buildScript(p1, p2, 11000) };
}

/** Every golden script of this file, in the order record-golden.ts writes them. */
export function rulesScripts(): ArcadeScript[] {
  return [restWallScript(), topWallScript(), timeOverScript()];
}
