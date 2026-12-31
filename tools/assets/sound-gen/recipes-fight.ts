// Recipes for the fight sounds in public/assets/snd/: elemental casts, hits and movement.
import { glide, perc, swell, type Mix } from './dsp';

export type Recipe = (m: Mix) => void;

/** Burning air: a low roar under a sweeping hiss, with sparks. */
export const fire = (m: Mix, from: number, to: number, sparks: number): void => {
  m.noise({ env: swell(0.12, 0.5), filter: { type: 'lp', f: glide(from, to), q: 1.2 } });
  m.noise({ gain: 0.45, env: swell(0.25, 0.6), filter: { type: 'bp', f: glide(to * 2, from * 2), q: 1 } });
  m.grains(sparks, { len: 0.008, lo: 1500, hi: 6000, gain: 1.4 });
};

/** Glass and frost: inharmonic bell partials that each die at their own speed. */
export const glass = (m: Mix, t: number, base: number, gain: number): void => {
  [1, 2.76, 5.4, 8.93].forEach((r, i) => {
    m.tone(base * r, { t, gain: gain / (i + 1), env: perc(0.004, 6 + i * 4) });
  });
};

/** Stone: a falling low sine, a dull knock of noise and a few splinters. */
export const thud = (m: Mix, t: number, f: number, gain: number): void => {
  m.tone(glide(f * 2.2, f * 0.6), { t, d: 0.3, gain, env: perc(0.01, 6) });
  m.noise({ t, d: 0.18, gain: gain * 0.9, env: perc(0.01, 7), filter: { type: 'lp', f: glide(2200, 250) } });
  m.grains(14, { t, d: 0.12, len: 0.006, lo: 700, hi: 2800, gain: gain * 0.7 });
};

/** Wood under strain: stick-slip pulses through narrow resonances. */
export const creak = (m: Mix, f: number): void => {
  for (const [r, g] of [[1, 1], [2.3, 0.6], [3.9, 0.35]] as const) {
    m.tone(glide(38, 85), { wave: 'saw', gain: g * 3, env: swell(0.08, 0.3), filter: { type: 'bp', f: glide(f * r, f * r * 1.5), q: 14 } });
  }
  m.grains(18, { len: 0.004, lo: 900, hi: 3000, gain: 0.7 });
};

/** Wind: two wandering band-passed noise layers. */
export const wind = (m: Mix, lo: number, hi: number): void => {
  const gust = (u: number): number => lo + (hi - lo) * Math.sin(Math.PI * u) * (0.8 + 0.2 * Math.sin(u * 37));
  m.noise({ env: swell(0.3, 0.45), filter: { type: 'bp', f: gust, q: 3 } });
  m.noise({ gain: 0.6, env: swell(0.2, 0.5), filter: { type: 'lp', f: (u) => gust(u) * 0.7, q: 2 } });
};

/** A charged beam: two detuned oscillators diving in pitch. */
const beam = (m: Mix, from: number, to: number): void => {
  m.tone(glide(from, to), { wave: 'saw', gain: 0.6, env: swell(0.02, 0.6), filter: { type: 'lp', f: glide(from * 5, to * 3), q: 3 } });
  m.tone(glide(from * 1.51, to * 1.49), { wave: 'square', gain: 0.25, env: perc(0.02, 3) });
  m.noise({ gain: 0.3, env: perc(0.01, 8), filter: { type: 'bp', f: from * 3, q: 2 } });
};

/** Wet bursts: short rising bubbles over a muddy splat. */
export const slime = (m: Mix, bubbles: number): void => {
  m.noise({ d: m.seconds * 0.6, env: perc(0.02, 5), filter: { type: 'lp', f: glide(1600, 200), q: 4 } });
  for (let i = 0; i < bubbles; i++) {
    const f = m.range(130, 520);
    const t = m.range(0, m.seconds * 0.75);
    m.tone(glide(f, f * 2.4), { t, d: Math.min(0.09, m.seconds - t), gain: 0.55, env: perc(0.15, 4) });
  }
};

export const FIGHT_RECIPES = {
  chaosBolt: (m) => {
    m.tone((u) => 420 * (1 - 0.7 * u) * (1 + 0.35 * Math.sin(u * 190)), { wave: 'saw', gain: 0.6, env: perc(0.03, 3), filter: { type: 'lp', f: glide(5000, 500), q: 3 } });
    m.noise({ gain: 0.7, env: perc(0.01, 5), filter: { type: 'bp', f: glide(3000, 300), q: 2 } });
  },
  chaosOrb: (m) => {
    for (const f of [110, 116.5, 155.6]) m.tone((u) => f * (1 + 0.02 * Math.sin(u * 60)), { wave: 'saw', gain: 0.3, env: swell(0.35, 0.3), filter: { type: 'lp', f: glide(400, 1800), q: 5 } });
    m.tone(glide(660, 1320), { gain: 0.15, env: swell(0.6, 0.3) });
  },
  circusOfSlime: (m) => {
    slime(m, 14);
  },
  slimeBlast: (m) => {
    slime(m, 5);
  },
  crimsonFire: (m) => {
    fire(m, 2600, 500, 22);
  },
  fireBreath: (m) => {
    fire(m, 500, 1800, 30);
  },
  fireCone: (m) => {
    fire(m, 3200, 700, 36);
  },
  flame: (m) => {
    fire(m, 900, 1600, 14);
  },
  fireDance: (m) => {
    m.noise({ gain: 0.35, env: swell(0.05, 0.2), filter: { type: 'lp', f: (u) => 500 + 260 * Math.sin(u * 44), q: 1 } });
    m.grains(520, { len: 0.007, lo: 1200, hi: 6000, gain: 0.7, env: swell(0.05, 0.15) });
    // A war-drum pulse with a gust of flame on every bar.
    for (let i = 0; i < 16; i++) thud(m, i * 0.6, i % 4 === 0 ? 62 : 90, i % 4 === 0 ? 0.8 : 0.35);
    for (let i = 0; i < 4; i++) m.noise({ t: i * 2.4 + 0.2, d: 1.1, gain: 0.5, env: swell(0.5, 0.45), filter: { type: 'bp', f: glide(400, 2400), q: 1.5 } });
  },
  fireHeal: (m) => {
    fire(m, 700, 1200, 20);
    [220, 277.2, 329.6, 440].forEach((f, i) => {
      m.tone(f, { t: i * 0.18, gain: 0.35, env: swell(0.2, 0.55) });
    });
  },
  freezing: (m) => {
    m.noise({ gain: 0.6, env: swell(0.1, 0.5), filter: { type: 'hp', f: glide(2000, 6500) } });
    m.grains(34, { len: 0.005, lo: 3500, hi: 9000, gain: 0.9, q: 8 });
    glass(m, 0.05, 1240, 0.3);
  },
  iceBlast: (m) => {
    m.noise({ d: 0.35, env: perc(0.01, 6), filter: { type: 'hp', f: 2500 } });
    thud(m, 0, 110, 0.6);
    for (let i = 0; i < 9; i++) glass(m, m.range(0, 0.45), m.range(900, 2600), 0.22);
  },
  iceShard: (m) => {
    for (let i = 0; i < 5; i++) glass(m, i * 0.11, m.range(1100, 2400), 0.4);
    m.noise({ gain: 0.25, env: perc(0.02, 4), filter: { type: 'bp', f: glide(7000, 2500), q: 2 } });
  },
  iceShock: (m) => {
    glass(m, 0, 880, 0.7);
    glass(m, 0.04, 1320, 0.5);
    m.tone(glide(3000, 180), { wave: 'square', gain: 0.2, env: perc(0.01, 5) });
    m.grains(30, { len: 0.004, lo: 2500, hi: 8000, gain: 0.8, env: perc(0.02, 3) });
  },
  hurricane: (m) => {
    wind(m, 180, 1100);
    m.noise({ gain: 0.5, env: swell(0.3, 0.4), filter: { type: 'lp', f: 160, q: 2 } });
    m.tone((u) => 520 + 180 * Math.sin(u * 23), { gain: 0.06, env: swell(0.3, 0.4) });
  },
  whoosh: (m) => {
    wind(m, 250, 2600);
  },
  rockArmour: (m) => {
    for (let i = 0; i < 4; i++) thud(m, i * 0.17, 75 + i * 12, 0.6 + i * 0.12);
    m.grains(60, { len: 0.012, lo: 250, hi: 1400, gain: 0.6, env: swell(0.3, 0.3) });
  },
  rockBullet: (m) => {
    m.noise({ d: 0.12, gain: 0.5, env: swell(0.6, 0.2), filter: { type: 'bp', f: glide(500, 1800), q: 2 } });
    thud(m, 0.1, 95, 1);
  },
  rockPellet: (m) => {
    for (let i = 0; i < 4; i++) thud(m, i * 0.16 + m.range(0, 0.04), m.range(130, 210), 0.7);
  },
  entanglingVines: (m) => {
    creak(m, 520);
  },
  stranglingBranches: (m) => {
    creak(m, 330);
    m.noise({ gain: 0.25, env: swell(0.2, 0.4), filter: { type: 'bp', f: 3500, q: 1.5 } });
  },
  stick: (m) => {
    m.noise({ env: perc(0.05, 7), filter: { type: 'bp', f: 2100, q: 3 } });
    m.tone(glide(900, 300), { gain: 0.6, env: perc(0.05, 6) });
  },
  laser1: (m) => {
    beam(m, 1100, 180);
  },
  laser2: (m) => {
    beam(m, 1900, 420);
  },
  sonarBlast: (m) => {
    for (let i = 0; i < 3; i++) m.tone(glide(880, 760), { t: i * 0.22, d: 0.4, gain: 0.8 / (i + 1), env: perc(0.02, 5) });
    m.tone(glide(180, 60), { d: 0.5, gain: 0.5, env: perc(0.02, 4) });
    m.echo(0.13, 0.4);
  },
  damage: (m) => {
    m.noise({ env: perc(0.04, 6), filter: { type: 'lp', f: glide(2600, 400), q: 1.5 } });
    m.tone(glide(220, 70), { env: perc(0.02, 4) });
  },
} satisfies Record<string, Recipe>;
