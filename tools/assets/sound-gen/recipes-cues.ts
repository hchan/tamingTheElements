// Recipes for the match cues in public/assets/snd/ (stylised voices, fanfares) and the sampled elemental cues in public/assets/audio/.
import { glide, perc, swell, type Env, type Mix } from './dsp';
import { creak, fire, glass, slime, thud, wind, type Recipe } from './recipes-fight';

/** A dark brass note with a bell an octave up. */
const horn = (m: Mix, t: number, d: number, f: number, gain: number): void => {
  for (const detune of [0.997, 1.003]) {
    m.tone(f * detune, { t, d, wave: 'saw', gain: gain * 0.5, env: swell(0.08, 0.35), filter: { type: 'lp', f: glide(f * 6, f * 2.5), q: 1 } });
  }
  m.tone(f * 2, { t, d, gain: gain * 0.2, env: perc(0.02, 3) });
};

/** A shimmer of rising or falling tones for swaps, fades and healing. */
const shimmer = (m: Mix, from: number, to: number, env: Env): void => {
  for (const r of [1, 1.5, 2.01]) m.tone(glide(from * r, to * r), { gain: 0.3 / r, env });
  m.noise({ gain: 0.25, env, filter: { type: 'bp', f: glide(from * 4, to * 4), q: 4 } });
};

export const CUE_RECIPES = {
  // Heartbeat that quickens under a rising edge.
  adrenaline: (m) => {
    for (const t of [0, 0.16, 0.45, 0.59, 0.82, 0.93]) thud(m, t, 58, 0.8);
    m.tone(glide(150, 600), { wave: 'saw', gain: 0.18, env: swell(0.8, 0.15), filter: { type: 'lp', f: glide(400, 2500), q: 4 } });
  },
  board_room_applause: (m) => {
    m.grains(1100, { len: 0.012, lo: 800, hi: 3200, gain: 0.8, q: 1.5, env: swell(0.12, 0.45) });
    m.noise({ gain: 0.06, env: swell(0.15, 0.45), filter: { type: 'bp', f: 1500, q: 0.7 } });
  },
  candy_dish_lid: (m) => {
    glass(m, 0, 1480, 0.7);
    glass(m, 0.22, 1975, 0.45);
    glass(m, 0.33, 1760, 0.2);
  },
  capture: (m) => {
    m.noise({ d: 0.5, gain: 0.6, env: swell(0.8, 0.15), filter: { type: 'bp', f: glide(300, 3200), q: 3 } });
    thud(m, 0.48, 80, 0.9);
    glass(m, 0.5, 660, 0.45);
  },
  death: (m) => {
    // A last breath over a sinking drone and a far bell.
    for (const f of [55, 82.4, 87.3]) m.tone(glide(f, f * 0.7), { wave: 'saw', gain: 0.35, env: swell(0.1, 0.7), filter: { type: 'lp', f: glide(900, 140), q: 2 } });
    m.noise({ d: 4.5, gain: 0.55, env: swell(0.4, 0.55), filter: { type: 'bp', f: glide(1100, 260), q: 2.5 } });
    for (const t of [0.1, 3.2]) glass(m, t, 146.8, 0.45);
    m.echo(0.31, 0.45, 1400);
  },
  door_knock_3x: (m) => {
    for (const t of [0, 0.28, 0.56]) {
      thud(m, t, 120, 0.9);
      m.tone(310, { t, d: 0.12, gain: 0.35, env: perc(0.02, 8) });
    }
  },
  evilLaugh: (m) => {
    // "Ha ha ha": a saw through vowel resonances, each syllable a little lower.
    for (let i = 0; i < 6; i++) {
      const t = i * 0.25;
      const f = 150 - i * 9;
      for (const [formant, g] of [[730, 1], [1090, 0.6], [2440, 0.2]] as const) {
        m.tone(glide(f * 1.18, f * 0.85), { t, d: i === 5 ? 0.45 : 0.18, wave: 'saw', gain: g * 2, env: swell(0.12, 0.6), filter: { type: 'bp', f: formant, q: 8 } });
      }
      m.noise({ t, d: 0.06, gain: 0.25, env: swell(0.4, 0.5), filter: { type: 'bp', f: 1200, q: 2 } });
    }
    m.echo(0.11, 0.3, 1800);
  },
  fade: (m) => {
    shimmer(m, 620, 210, swell(0.15, 0.7));
  },
  fadeIn: (m) => {
    shimmer(m, 160, 640, swell(0.75, 0.12));
  },
  fadeOut: (m) => {
    shimmer(m, 700, 260, perc(0.05, 3));
  },
  stealHealth: (m) => {
    shimmer(m, 190, 520, swell(0.5, 0.3));
    for (const t of [0.05, 0.3]) thud(m, t, 55, 0.5);
  },
  swap: (m) => {
    wind(m, 300, 2200);
    shimmer(m, 330, 660, swell(0.3, 0.5));
  },
  victory: (m) => {
    for (const [t, f] of [[0, 196], [0.3, 261.6], [0.6, 329.6]] as const) horn(m, t, 0.34, f, 0.8);
    for (const f of [196, 261.6, 329.6, 392]) horn(m, 0.9, 2, f, 0.45);
    thud(m, 0.9, 65, 0.8);
    glass(m, 0.9, 784, 0.2);
    m.echo(0.17, 0.3);
  },

  // Sampled elemental cues: a hit and a Cleanse for each element.
  sfx_fire_hit: (m) => {
    fire(m, 4200, 350, 28);
    thud(m, 0, 90, 0.6);
  },
  sfx_water_hit: (m) => {
    slime(m, 9);
    m.noise({ d: 0.4, gain: 0.6, env: perc(0.02, 5), filter: { type: 'bp', f: glide(3500, 700), q: 1.2 } });
  },
  sfx_air_hit: (m) => {
    wind(m, 500, 3800);
    m.noise({ d: 0.1, gain: 1.2, env: perc(0.05, 6), filter: { type: 'hp', f: 1800 } });
  },
  sfx_earth_hit: (m) => {
    thud(m, 0, 72, 1);
    m.grains(40, { d: 0.45, len: 0.012, lo: 250, hi: 1500, gain: 0.55, env: perc(0.02, 3) });
  },
  sfx_fire_cleanse: (m) => {
    fire(m, 400, 3000, 26);
    for (const [i, f] of [392, 523.3, 659.3].entries()) m.tone(f, { t: 0.15 + i * 0.14, gain: 0.3, env: swell(0.15, 0.6) });
  },
  sfx_water_cleanse: (m) => {
    for (let i = 0; i < 12; i++) {
      const f = 420 + i * 75 + m.range(-30, 30);
      m.tone(glide(f, f * 1.6), { t: i * 0.06, d: 0.22, gain: 0.45, env: perc(0.1, 4) });
    }
    m.noise({ gain: 0.2, env: swell(0.3, 0.5), filter: { type: 'bp', f: glide(900, 2600), q: 1.5 } });
  },
  sfx_air_cleanse: (m) => {
    wind(m, 600, 4200);
    for (const [i, f] of [880, 1174.7, 1318.5, 1760].entries()) glass(m, 0.12 + i * 0.13, f, 0.16);
  },
  sfx_earth_cleanse: (m) => {
    creak(m, 420);
    for (const f of [110, 165, 220]) m.tone(f, { gain: 0.35, env: swell(0.35, 0.45) });
    thud(m, 0.55, 80, 0.55);
    m.echo(0.09, 0.3);
  },
} satisfies Record<string, Recipe>;
