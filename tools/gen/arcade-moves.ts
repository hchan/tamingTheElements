// The scripted Arcade goldens (WP-arcade-move-golden): hand-authored inputs (no AI) that reach every Arcade mechanic, so
// the cross-browser determinism gate and the hash checkpoints cover dash, guard, parry, super, weather and the rounds.
// `tests/repo/arcade-moves-coverage.test.ts` replays the committed files and asserts from the event stream that each
// mechanic still fires; `pnpm golden:record --ruleset arcade` writes them. Tuning notes: a segment starts with `home`,
// which puts both fighters on known spots, so the segments do not depend on each other; the offsets inside a segment
// (cast tick to hit tick, dash press to the blast's arrival) were measured with a trace of the sim, and the coverage
// test fails loudly when a sim change moves them.
import { ARCADE_ARENA_WIDTH } from '../../src/core/data/arcade';
import { ARENA_WIDTH } from '../../src/core/data/chapters';
import { characterId } from '../../src/core/data/ids';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import { ReplayRecorder } from '../../src/core/replay/recorder';
import type { ReplayFile } from '../../src/core/replay/format';
import { createMatch, type MatchSetup } from '../../src/core/sim/match';
import { step } from '../../src/core/sim/step';
import { SIM_VERSION } from '../../src/core/version';
import { buildScript, Cmd, Track } from './arcade-script';

export interface ArcadeScript {
  /** Fixture name under tests/fixtures/replays/ (without `.replay.json`). */
  readonly file: string;
  readonly setup: MatchSetup;
  readonly inputs: readonly [number[], number[]];
}

/** Records a script: steps the match with its inputs and returns the replay with its hash checkpoints. */
export function recordArcadeScript(script: ArcadeScript): ReplayFile {
  const world = createMatch(script.setup);
  const rec = new ReplayRecorder(script.setup);
  const [in0, in1] = script.inputs;
  for (let t = 0; t < in0.length; t++) {
    const cmds = [in0[t] ?? 0, in1[t] ?? 0] as const;
    rec.record(world, cmds);
    step(world, cmds);
  }
  return rec.finish(world);
}

const ARCADE_FLAGS = { ...DEFAULT_SIM_FLAGS, rulesetArcade: true };
const { up, down, left, right, primary, secondary, dash, guard, super: sup, weather, swap1, swap2, charge, trap, elemental, cleanse, run } = Cmd;

/**
 * Ticks p2 walks back in from the right wall of the wide Arcade arena (WP 38d, 1920 px) so the pair stands as it did
 * on the old 1280 arena: the 640 extra px at the speed of every hero `home` moves (7 px per tick), rounded up.
 */
const WIDE_STEP_IN = Math.ceil((ARCADE_ARENA_WIDTH - ARENA_WIDTH) / 7);

/**
 * Both players to known spots, so a segment does not depend on what the one before it did: p1 goes to the top wall and
 * back down `rows` ticks (31 is the start row, 0 stays at the top; p2 always returns to the start row), then p1 goes to
 * the left wall and walks `walk` ticks toward p2, while p2 goes to the right wall and steps back in WIDE_STEP_IN ticks
 * (so p2 stands where the old 1280 arena's right wall was, in the same number of ticks). Nobody needs to turn: with no
 * diagonal held, a hero's aim and facing follow the foe (FUN-DESIGN 2.22). Returns the tick at which both are in place.
 */
const BACKWARD_WALL_EXTRA = 140;
export function home(p1: Track, p2: Track, at: number, walk: number, rows = 31, gap = 25): number {
  // Walking away from the foe runs at half speed (SIM_VERSION 67), so the wall legs take BACKWARD_WALL_EXTRA more ticks: start
  // that much earlier (`at` stays the tick the segment used to be in place) but at least 60 ticks after the tracks' last input (a cast's recovery must be over before the wall legs).
  const from = Math.max(at - BACKWARD_WALL_EXTRA, Math.max(p1.tick, p2.tick) + gap);
  p1.until(from);
  p2.until(from);
  if (rows >= 0) { // rows -1: both are already on the start row, so skip the up-and-down legs
    p1.step('p1 to the top wall', up, 50).step('p1 back down', down, rows);
    p2.step('p2 to the top wall', up, 50).step('p2 back down', down, 31);
  }
  p1.step('p1 to the left wall', left, 280).step('p1 walks in', right, walk);
  p2.step('p2 to the right wall', right, 280 + walk - WIDE_STEP_IN).step('p2 steps in', left, WIDE_STEP_IN);
  return Math.max(p1.tick, p2.tick);
}

/**
 * WP-arcade-numbers timings: cones in each beat-down, when round 2 and round 3 start their segments (each after the
 * round before ended), and the round 2 guard (held while GUARD_BLASTS come; about 15 blocked blasts break it).
 */
const BEAT_ROUND_1 = 15;
const BEAT_ROUND_3 = 11;
/**
 * Weather power (WP-arcade-weather-charge): the weather needs a full charge, and a Fire Blast adds WEATHER_CHARGE_CAST,
 * so segment C starts CHARGE_SHIFT ticks late and p2 first fires CHARGE_BLASTS blasts away from p1 (aim held
 * up-right: a held diagonal overrides the auto-face, so they fly off the top right corner and never reach p1); every later segment moves by the same shift.
 */
const CHARGE_SHIFT = 1300;
const CHARGE_BLASTS = 35;
const ROUND_2 = 3800 + CHARGE_SHIFT;
const ROUND_3 = 8600 + CHARGE_SHIFT;
const GUARD_HOLD = 1700; // SIM_VERSION 71 (Fire Blast falloff): was 800
const GUARD_BLASTS = 40; // SIM_VERSION 71 (Fire Blast falloff): was 17
/** Cone spacing in a beat-down: past the light hit-stun (32) plus its hit-stop, so each cone is a fresh 1-hit combo. */
const BEAT_EVERY = 40;

/** Both players home at `at`, then p1 fires `n` single cones at p2 on the right wall. Returns the tick after the last. */
function beatDown(p1: Track, p2: Track, at: number, n: number): number {
  const h = home(p1, p2, at, 100);
  p1.until(h);
  for (let i = 0; i < n; i++) p1.tap('beat-down cone', secondary, 1, BEAT_EVERY - 1);
  return p1.tick;
}

function movesScript(): ArcadeScript {
  const setup: MatchSetup = {
    simVersion: SIM_VERSION, seed: 0xa4c0df, flags: ARCADE_FLAGS, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('cyclonius'), xp: 5 }],
    p2: [{ character: characterId('sindarosa'), xp: 1 }],
  };
  const p1 = new Track();
  const p2 = new Track();
  // Segment A: a buffered cast (the cone is pressed while the dash recovery still blocks it, and fires when it ends).
  p1.until(100).step('walk', right, 40);
  p1.wait(10).step('dash right', right | dash, 1).wait(12).tap('buffered cone', secondary);
  // Segment B: combo (tornado stun, then three cones inside it: hits 2 to 4 are scaled).
  let h = home(p1, p2, 260, 100);
  p1.until(h).tap('tornado', primary, 1, 6);
  for (let i = 0; i < 3; i++) p1.tap('cone', secondary, 1, 19);
  // Charge: p2 fires blasts up-right from the right wall until its weather charge is full.
  p2.until(720).step('p2 to the right wall', right, 140);
  for (let i = 0; i < CHARGE_BLASTS; i++) p2.tap('charge blast', primary | up | right, 1, 30);
  // Segment C: counter hit (p2 calls its weather, and its recovery is when p1's cone lands).
  h = home(p1, p2, 720 + CHARGE_SHIFT, 100);
  p1.until(h + 10).tap('cone', secondary);
  p2.until(h + 57).tap('sun', weather);
  // Segment D: dash with a perfect dodge (p2's fire blast passes through p1's invulnerable dash ticks).
  h = home(p1, p2, 1130 + CHARGE_SHIFT, 100);
  p2.until(h + 10).tap('fire blast', primary);
  // h + 50: p1 dashes toward the blast; the dash curve (SIM_VERSION 66) front-loads the distance, so the dasher only
  // overlaps the blast during its invulnerable ticks for presses in a narrow window (SIM_VERSION 71, Fire Blast
  // falloff: the growing box moves that window to about h + 40..55).
  p1.until(h + 50).tap('dash right', right | dash);
  // SIM_VERSION 71 (Fire Blast falloff): the blast now lands the tick after the dash ends and stuns p1, so let the stun end before the next home().
  p1.until(h + 130);
  // Beat-down (WP-arcade-numbers: Arcade lives are about 4x the hits now): single cones a stun apart, so p2 is low
  // enough that the last cones KO it (the parry moved to round 3 in SIM_VERSION 99).
  h = beatDown(p1, p2, 1700 + CHARGE_SHIFT, BEAT_ROUND_1);
  // SIM_VERSION 99: sindarosa has about 5% more life, so the beat-down itself finishes p2 and the parry (segment E) moved to the start of round 3.
  // Round 2: p1 holds guard while p2 shoots: chip damage, then the guard breaks. p2 then wins on time over.
  h = home(p1, p2, ROUND_2, 100);
  p1.until(h).step('hold guard', guard, GUARD_HOLD);
  p2.until(h + 10);
  for (let i = 0; i < GUARD_BLASTS; i++) p2.tap('fire blast', primary, 1, 35);
  // Segment F (WP-arcade-weather-charge: moved here, so round 1 fits the timer): 8-way aim (p1 stands up on the top
  // wall and shoots down-right at p2: a diagonal hit).
  h = home(p1, p2, Math.max(p1.tick, p2.tick) + 60, 138, 0);
  p1.until(h).step('aim down-right', right | down, 1).tap('diagonal cone', secondary);
  // Round 3: p1 carries its meter over, wears p2 down, scores a combo and a cone, then spends a bar on the super that
  // finishes p2.
  // Segment E: parry (p1 taps guard as the blast arrives and it is reflected; round 3 start, p2 at full life).
  h = home(p1, p2, ROUND_3, 100, -1, 90);
  p2.until(h + 10).tap('fire blast', primary);
  p1.until(h + 55).tap('parry', guard);
  h = beatDown(p1, p2, h + 60, BEAT_ROUND_3);
  h = home(p1, p2, h + 60, 100);
  p1.until(h).tap('tornado', primary, 1, 6);
  for (let i = 0; i < 3; i++) p1.tap('cone', secondary, 1, 19);
  p1.until(h + 110).tap('cone', secondary);
  // Eye of the Storm's 480 px box needs p2 within 280 px (centre to centre): walk in 250 px first.
  p1.until(h + 120).step('walk in for the vortex', right, 50);
  p1.until(h + 175).tap('super', sup);
  p1.until(h + 520);
  return { file: 'arcade-moves', setup, inputs: buildScript(p1, p2) };
}

/**
 * Weather: the caster's element picks the weather, so one match calls all five by swapping heroes (the weather is ready
 * per character, and each hero casts once). Sun, rain, sandstorm, gale, eclipse.
 */
const WALK_RUN = 66;
/** Ticks to wait after a weather cast before a tag (the cast recovery is 16 ticks) or the next move. */
const WEATHER_RECOVERY = 20;
/** The terrain swap telegraph (TERRAIN_TELEGRAPH_TICKS) plus a margin, then the walk over the rock and the cones at it. */
const TELEGRAPH_WAIT = 40;
const ROCK_WALK = 80;
const ROCK_SHOTS = 3;
/** WP 38d (1920 px arena): Curomo's walk onto the right-hand water patch, and Pax's walk before the charge. */
const WATER_VISIT = 40;
const CHARGE_CLOSE_IN = 220;

function weatherScript(): ArcadeScript {
  const setup: MatchSetup = {
    simVersion: SIM_VERSION, seed: 0x5ea7e6, flags: ARCADE_FLAGS, chapter: 1, difficulty: 1,
    p1: [
      { character: characterId('fiara'), xp: 1 }, // fire
      { character: characterId('pax'), xp: 1 }, // earth
      { character: characterId('eternal-void'), xp: 1 }, // void
    ],
    p2: [
      { character: characterId('curomo'), xp: 1 }, // water
      { character: characterId('cyclonius'), xp: 1 }, // air
    ],
  };
  const p1 = new Track();
  const p2 = new Track();
  // Weather power: fire, earth and void walk the charge up (melee-class heroes gain it by walking; a lap of four runs
  // of WALK_RUN ticks returns to the start spot), and the cast follows once it is full.
  const lap = (p: Track, at: number, out: number, back: number, runs = 4): void => {
    p.until(at);
    for (let i = 0; i < runs; i++) p.step('walk', i % 2 === 0 ? out : back, i % 2 === 0 ? WALK_RUN : WALK_RUN * 2); // `out` is toward the foe; the way back runs at half speed (SIM_VERSION 67)
  };
  lap(p1, 100, right, left);
  p1.tap('sun (fire)', weather).wait(WEATHER_RECOVERY).tap('swap to earth', swap1);
  lap(p1, p1.tick, right, left);
  p1.tap('sandstorm (earth)', weather);
  lap(p1, p1.tick, right, left, 6); // the sandstorm's rocks block some steps (no charge), so the void lap is longer
  p1.wait(WEATHER_RECOVERY).tap('swap to void', swap2).wait(30).tap('eclipse (void)', weather);
  lap(p2, 110, left, right);
  p2.tap('rain (water)', weather).wait(WEATHER_RECOVERY);
  // WP 38d: on the wide arena the water stage's patches lie off Curomo's lap, so it visits the right-hand one.
  p2.step('onto the water patch', right, WATER_VISIT).step('back from the patch', left, WATER_VISIT);
  lap(p2, p2.tick, left, right);
  p2.tap('swap to air', swap1);
  const e = p1.tick;
  // A hit under the eclipse: the void bolt crosses the arena and lands with the weather's damage factor.
  p1.until(e + 24).tap('chaos bolt', primary);
  // Elemental clash (WP-arcade-clash): shots fired on the same row meet in the middle. Void against air cancels (both
  // destroyed); then fire (Fiara's Fireball) beats air (the cone), loses half the cone's damage and flies on to land.
  p1.until(e + 180).tap('chaos bolt', primary);
  p2.until(e + 180).tap('cone', secondary);
  p1.until(e + 280).tap('swap to fire', swap1).until(e + 300).tap('fireball', secondary);
  p2.until(e + 300).tap('cone', secondary);
  // SIM_VERSION 157 (air divert live): the gale comes after the two clashes, so the void bolt and the fireball do not
  // bend in an air patch on their way to the cone; its telegraph ends before the second sandstorm.
  p2.until(e + 340).tap('gale (air)', weather);
  p1.until(e + 480);
  // Stage terrain (WP-arcade-terrain): the stage is water from the seed, fire after the sun, air after the gale. Rokcore
  // charges up again and calls the sandstorm: the stage turns to earth after the telegraph (the patches become rocks).
  // Rokcore walks over a rock (`patchEntered`) while Cyclonius' cones, fired along the row, stop at the centre rock.
  p1.tap('swap to earth', swap1);
  p1.step('to the left wall', left, 280); // out of the middle band, so the new layout has room for rocks
  p1.step('back in to the old wall spot', right, WIDE_STEP_IN / 2); // WP 38d: as far from the centre as on the 1280 arena
  lap(p1, p1.tick, right, left);
  p1.tap('sandstorm again', weather).wait(TELEGRAPH_WAIT);
  p1.step('walk over the rock', right, ROCK_WALK).step('walk back', left, ROCK_WALK);
  for (let i = 0; i < ROCK_SHOTS; i++) p2.until(p1.tick - ROCK_WALK * 2 + 10 + i * 25).tap('cone at the rock', secondary);
  p1.until(p1.tick + 60);
  // Charge (WP-arcade-charge): Pax (melee) charges east along the row at Cyclonius, who stands on the right.
  p1.step('close in', right, CHARGE_CLOSE_IN).tap('charge', right | charge, 1, 1).wait(300);
  return { file: 'arcade-weather', setup, inputs: buildScript(p1, p2) };
}

/**
 * Tag script timings: Fire Blast spacing in the beat-down (past its cooldown and the heavy hit-stun, so each is a fresh
 * hit), the tag after the Tornado (its entrance Fire Blast lands inside the Tornado's 60-tick stun), the blasts that KO
 * both p2 heroes, and when round 2's segment starts (after round 1's KO and round end).
 */
const BLAST_EVERY = 50;
const TAG_AFTER_TORNADO = 30;
const TAG_BLASTS = 30; // SIM_VERSION 71 (Fire Blast falloff): was 10
const TAG_ROUND_2 = 1400;

/**
 * Tag team (WP-arcade-tag), 2v2; p1 deals 5x (difficulty 0.2: Rokcore is a 1.45x-life giant) so the KOs come quickly. Round 1: Cyclonius' Tornado
 * stuns Rokcore, and the tag brings Sindarosa in at Cyclonius' spot with an entrance Fire Blast that lands inside the
 * stun (the tag combo); then blasts KO Rokcore, so Fiara enters (the KO entrance, with her entrance Fire Heal), and more
 * KO her: the round ends only then. Round 2 resets both heroes of each side; Rokcore's pellets hurt Cyclonius, who tags
 * out and recovers red life on the bench.
 */
function tagScript(): ArcadeScript {
  const setup: MatchSetup = {
    simVersion: SIM_VERSION, seed: 0x7a9, flags: ARCADE_FLAGS, chapter: 1, difficulty: 0.2,
    p1: [{ character: characterId('cyclonius'), xp: 1 }, { character: characterId('sindarosa'), xp: 1 }],
    p2: [{ character: characterId('rokcore'), xp: 1 }, { character: characterId('fiara'), xp: 1 }],
  };
  const p1 = new Track();
  const p2 = new Track();
  let h = home(p1, p2, 100, 100);
  p1.until(h).tap('tornado', primary, 1, TAG_AFTER_TORNADO).tap('tag in sindarosa', swap1);
  p1.until(h + 120);
  for (let i = 0; i < TAG_BLASTS; i++) p1.tap('fire blast', primary, 1, BLAST_EVERY - 1);
  h = home(p1, p2, TAG_ROUND_2, 100);
  p2.until(h);
  for (let i = 0; i < 4; i++) p2.tap('rock pellet', secondary, 1, BLAST_EVERY - 1);
  p1.until(p2.tick + 100).tap('tag out', swap1);
  // Sindarosa, tagged in, spends the meter round 1 built on her Hellfire Lance (the 200 px beam).
  p1.until(p2.tick + 200).tap('hellfire lance', sup);
  p1.until(p2.tick + 400);
  return { file: 'arcade-tag', setup, inputs: buildScript(p1, p2) };
}

/** 3v3 script timings: ticks between tags (past TAG_COOLDOWN_TICKS) and the Fire Blasts that KO the three p2 heroes. */
const TAG3_EVERY = 160;
const TAG3_BLASTS = 55; // SIM_VERSION 71 (Fire Blast falloff): was 18

/**
 * Tag team 3v3 (WP-arcade-3v3); p1 deals 4x. Tag 2 brings the third hero (Curomo) in, Tag 1 then brings the first
 * living bench hero in roster order (Cyclonius), and Tag 1 again the other (Sindarosa). Her blasts KO Rokcore, Fiara
 * enters (a KO entrance), then Pax (the last hero's entrance); the round ends only when all three are down.
 */
function tag3Script(): ArcadeScript {
  const setup: MatchSetup = {
    simVersion: SIM_VERSION, seed: 0x3a3, flags: ARCADE_FLAGS, chapter: 1, difficulty: 0.25,
    p1: [
      { character: characterId('cyclonius'), xp: 1 },
      { character: characterId('sindarosa'), xp: 1 },
      { character: characterId('curomo'), xp: 1 },
    ],
    p2: [
      { character: characterId('rokcore'), xp: 1 },
      { character: characterId('fiara'), xp: 1 },
      { character: characterId('pax'), xp: 1 },
    ],
  };
  const p1 = new Track();
  const p2 = new Track();
  const h = home(p1, p2, 100, 100);
  p1.until(h).tap('tag 2: curomo', swap2).wait(TAG3_EVERY).tap('tag 1: cyclonius', swap1);
  p1.wait(TAG3_EVERY).tap('tag 1: sindarosa', swap1).wait(TAG3_EVERY);
  for (let i = 0; i < TAG3_BLASTS; i++) p1.tap('fire blast', primary, 1, BLAST_EVERY - 1);
  p1.wait(300);
  return { file: 'arcade-tag3', setup, inputs: buildScript(p1, p2) };
}

/** Traps script timings: ticks after the plant before the foe walks in (past TRAP_ARM_TICKS), and the walk in. */
const TRAP_WALK_AT = 40;
const TRAP_WALK = 90;

/**
 * Traps (WP 39, 39e): one of each kind fires on a foe. p1 tags through Fiara, Nykra (a water hero with the plain Puddle: Curomo's is the Brine Leech since SIM_VERSION 165) and Treenoc, plants each hero's trap
 * between the pair, and Vortigal walks into it: a Fire Bomb hit, a Puddle slow (the Puddle stays and times out), a
 * Spike hit and stun. Vortigal's Gust shoves Treenoc, who walks into it, and Fiara's Fireball douses the next one.
 */
function trapsScript(): ArcadeScript {
  const setup: MatchSetup = {
    simVersion: SIM_VERSION, seed: 0x7a95, flags: ARCADE_FLAGS, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('fiara'), xp: 1 }, { character: characterId('nykra'), xp: 1 }, { character: characterId('treenoc'), xp: 1 }],
    p2: [{ character: characterId('vortigal'), xp: 1 }, { character: characterId('umbrel'), xp: 1 }], // air, speed 7, plain Gust (Cyclonius's is the Dust Devil since SIM_VERSION 169)
  };
  const p1 = new Track();
  const p2 = new Track();
  const walkIn = (p: Track, at: number, dir: number, ticks = TRAP_WALK): void => void p.until(at + TRAP_WALK_AT).step('walk into the trap', dir, ticks);
  let h = home(p1, p2, 100, 100);
  p1.until(h).tap('fire bomb', trap);
  walkIn(p2, h, left);
  h = home(p1, p2, Math.max(p1.tick, p2.tick) + 20, 100);
  p1.until(h).tap('tag 1: nykra', swap1).wait(20).tap('puddle', trap);
  walkIn(p2, h + 22, left);
  h = home(p1, p2, Math.max(p1.tick, p2.tick) + 20, 100);
  p1.until(h).tap('tag 2: treenoc', swap2).wait(20).tap('spike', trap);
  walkIn(p2, h + 22, left);
  h = home(p1, p2, Math.max(p1.tick, p2.tick) + 20, 100);
  p2.until(h).tap('gust', trap);
  walkIn(p1, h, right);
  h = home(p1, p2, Math.max(p1.tick, p2.tick, h + 500) + 20, 100);
  p2.until(h).tap('gust to douse', trap);
  p1.until(h).tap('tag 1: fiara', swap1).wait(20).step('line up with the foe (hero push-apart moved the rows, SIM_VERSION 126)', down, 5).wait(10).tap('fireball', secondary).wait(60);
  h = home(p1, p2, Math.max(p1.tick, p2.tick) + 20, 100);
  p2.until(h).tap('tag 1: umbrel', swap1).wait(20).tap('spike', trap); // a plain Spike for the coverage test: Treenoc's is the Gnarlroot sapling since SIM_VERSION 175
  walkIn(p1, h + 22, right);
  return { file: 'arcade-traps', setup, inputs: buildScript(p1, p2) };
}

/** Elemental script timings: the Fire Blasts thrown under Ember, and game ticks past the buff's end (ELEMENTAL_TICKS 250). */
const ELEM_BLASTS = 4;
const ELEM_EXPIRE = 300;

/**
 * Elemental ability (FUN-DESIGN 2.24): one cast of each kind. Sindarosa calls Ember and blasts Rokcore, who answers with
 * Stoneskin; both buffs run out. p2 tags in Morblass, p1 tags in Curomo; Morblass's Ice Blast slows Curomo, who Cleanses
 * it. p1 then tags in Cyclonius, who calls Gale and walks in.
 */
function elementalScript(): ArcadeScript {
  const setup: MatchSetup = {
    simVersion: SIM_VERSION, seed: 0xe1e, flags: ARCADE_FLAGS, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('sindarosa'), xp: 1 }, { character: characterId('curomo'), xp: 1 }, { character: characterId('cyclonius'), xp: 1 }],
    p2: [{ character: characterId('treenoc'), xp: 1 }, { character: characterId('morblass'), xp: 1 }, { character: characterId('pax'), xp: 1 }],
  };
  const p1 = new Track();
  const p2 = new Track();
  let h = home(p1, p2, 100, 100);
  p1.until(h).tap('ember', elemental, 1, 9);
  for (let i = 0; i < ELEM_BLASTS; i++) p1.tap('fire blast', primary, 1, BLAST_EVERY - 1);
  p2.until(h + 60).tap('stoneskin', elemental);
  p1.until(h + ELEM_EXPIRE);
  h = home(p1, p2, Math.max(p1.tick, p2.tick) + 20, 100);
  p1.until(h).tap('tag 1: curomo', swap1);
  p2.until(h).tap('tag 1: morblass', swap1).wait(40).tap('ice blast', primary);
  p1.until(p2.tick + 60).tap('cleanse', elemental).wait(100).tap('tag 2: cyclonius', swap2).wait(TAG3_EVERY);
  p1.tap('gale', elemental).step('walk in', right, 40).wait(ELEM_EXPIRE);
  return { file: 'arcade-elemental', setup, inputs: buildScript(p1, p2) };
}

/** Crowd-control script flags: Arcade with `withCrowdControl` on (every other golden keeps it off). */
const CC_FLAGS = { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withCrowdControl: true };

/**
 * Crowd control (FUN-DESIGN 2.27, flag withCrowdControl): p1 tags through Cyclonius, Pax and Morblass against Sindarosa.
 * Cyclonius' Tornado dazes and a cone breaks it; Pax's Ground Shock knocks down and Sindarosa quick-rises; Morblass' Ice
 * Blast chills and an Icicles hit ices, then a hit shatters it. Sindarosa calls Ember and a Fire Blast silences Morblass,
 * who Cleanses it. Each segment starts at `home`, so the offsets were measured with a trace of the sim.
 */
function ccScript(): ArcadeScript {
  const setup: MatchSetup = {
    simVersion: SIM_VERSION, seed: 0xcc5, flags: CC_FLAGS, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('cyclonius'), xp: 1 }, { character: characterId('pax'), xp: 1 }, { character: characterId('morblass'), xp: 1 }],
    p2: [{ character: characterId('sindarosa'), xp: 1 }],
  };
  const p1 = new Track();
  const p2 = new Track();
  // Daze: Tornado, then a cone after the grace breaks it.
  let h = home(p1, p2, 100, 100);
  p1.until(h).tap('tornado', primary, 1, 20).tap('cone', secondary, 1, 40);
  // Knockdown: tag in Pax (his entrance attack lands first); Ground Shock; the foe dashes in the quick-rise window.
  p1.until(Math.max(p1.tick, p2.tick) + 40).tap('tag 1: pax', swap1).wait(120);
  h = home(p1, p2, Math.max(p1.tick, p2.tick) + 40, 140);
  p1.until(h).step('pax closes in', right, 78);
  const shock = p1.tick;
  p1.tap('ground shock', secondary, 1, 40);
  p2.until(shock + 5).tap('quick rise', dash, 1, 40);
  // Ice: tag in Morblass; Ice Blast chills, Icicles ice, a second Icicles shatters.
  p1.until(Math.max(p1.tick, p2.tick) + 40).tap('tag 2: morblass', swap2).wait(120);
  h = home(p1, p2, Math.max(p1.tick, p2.tick) + 40, 100);
  p1.until(h).tap('ice blast', primary, 1, 40).tap('icicles', secondary, 1, 30).tap('icicles', secondary, 1, 30).tap('icicles', secondary, 1, 40);
  // Silence: Ember, then a Fire Blast on Morblass; Morblass Cleanses.
  h = home(p1, p2, Math.max(p1.tick, p2.tick) + 150, 100);
  p2.until(h).tap('ember', elemental, 1, 9).tap('fire blast', primary, 1, 40);
  p1.until(p2.tick + 55).tap('cleanse', cleanse).wait(100);
  return { file: 'arcade-cc', setup, inputs: buildScript(p1, p2) };
}

const OT_FLAGS = { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withOverTime: true };

/**
 * Over-time statuses (flag withOverTime, OT5): Ishimi's Slime Blast venoms Fiara, whose Fire Heal then mends at half strength;
 * p1 then tags in Lavax, whose Crimson Fire stacks burning (pulses), and Fiara Cleanses it.
 * Each segment starts at `home`; the offsets were measured with a trace of the sim.
 */
function otScript(): ArcadeScript {
  const setup: MatchSetup = {
    simVersion: SIM_VERSION, seed: 0x07a, flags: OT_FLAGS, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('ishimi'), xp: 1 }, { character: characterId('lavax'), xp: 1 }],
    p2: [{ character: characterId('fiara'), xp: 1 }],
  };
  const p1 = new Track();
  const p2 = new Track();
  // Venom and mending: Slime Blast venoms Fiara, whose Fire Heal then mends at half strength (once her hit-stun is over).
  let h = home(p1, p2, 100, 100);
  p1.until(h).tap('slime blast', secondary, 1, 40);
  p2.until(p1.tick + 60).tap('fire heal', primary, 1, 40).wait(280);
  // Burn: tag in Lavax; three Crimson Fires stack burning, the pulses tick, then Fiara Cleanses.
  p1.until(Math.max(p1.tick, p2.tick) + 40).tap('tag 1: lavax', swap1).wait(120);
  h = home(p1, p2, Math.max(p1.tick, p2.tick) + 40, 100);
  p1.until(h).tap('crimson fire', primary, 1, 25).tap('crimson fire', primary, 1, 25).tap('crimson fire', primary, 1, 25);
  p2.until(p1.tick + 91).tap('cleanse', cleanse).wait(60);
  p1.until(p2.tick + 150);
  return { file: 'arcade-ot', setup, inputs: buildScript(p1, p2) };
}

/**
 * Run Away / Run Towards (FUN-DESIGN 2.29, RUN-2): Fiara (ranged) runs away and Pax (melee) runs towards, each run is
 * stopped by a second press, a direction press and the 250-tick end, with the cooldown counted from the end.
 */
function runScript(): ArcadeScript {
  const setup: MatchSetup = {
    simVersion: SIM_VERSION, seed: 0x2a9, flags: ARCADE_FLAGS, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('fiara'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
  const p1 = new Track();
  const p2 = new Track();
  const h = home(p1, p2, 100, 100);
  p1.until(h).tap('p1 run away', run, 1, 100).tap('p1 run stops (second press)', run, 1, 1);
  p2.until(h).tap('p2 run towards', run, 1, 30).step('p2 direction press breaks it', up, 6).wait(1);
  p1.until(h + 480).tap('p1 run away again (cooldown over)', run, 1, 260); // the full 250 ticks
  p2.until(h + 480).tap('p2 run towards again', run, 1, 260);
  p1.until(p2.tick + 20);
  return { file: 'arcade-run', setup, inputs: buildScript(p1, p2) };
}

export function arcadeScripts(): ArcadeScript[] {
  return [movesScript(), weatherScript(), tagScript(), tag3Script(), trapsScript(), elementalScript(), ccScript(), otScript(), runScript()];
}
