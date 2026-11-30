/**
 * Pure per-element stage music score (data only). No Web Audio, no Phaser, no assets.
 * Time is integer milliseconds; a step is an eighth note. `stepsFor` lists the notes
 * whose start falls in [fromMs, toMs); the pattern loops forever.
 */
export type MusicElement = 'fire' | 'water' | 'air' | 'earth' | 'void';
export type MusicVoice = 'bass' | 'pad';

export interface MusicNote {
  readonly voice: MusicVoice;
  /** Absolute start in ms from the start of the score (integer). */
  readonly startMs: number;
  /** Duration in ms (integer, at least 1). */
  readonly durMs: number;
  /** MIDI note number. */
  readonly midi: number;
}

interface Score {
  readonly bpm: number;
  /** Semitone offsets from the root, one octave. */
  readonly scale: readonly number[];
  readonly rootMidi: number;
  /** Per bar, 8 eighth-note steps: scale degree (may exceed the scale length = next octave) or -1 for rest. */
  readonly bass: readonly (readonly number[])[];
  readonly pad: readonly (readonly number[])[];
}

export const STEPS_PER_BAR = 8;

const R = -1;

export const SCORES: Readonly<Record<MusicElement, Score>> = {
  fire: {
    bpm: 126,
    scale: [0, 1, 4, 5, 7, 8, 10], // phrygian dominant
    rootMidi: 33,
    bass: [
      [0, R, 0, R, 0, R, 2, 0],
      [0, R, 0, R, 3, R, 2, R],
    ],
    pad: [
      [7, R, R, R, 9, R, R, R],
      [10, R, R, R, 9, R, R, R],
    ],
  },
  water: {
    bpm: 76,
    scale: [0, 2, 3, 5, 7, 8, 10], // aeolian
    rootMidi: 38,
    bass: [
      [0, R, R, R, 4, R, R, R],
      [5, R, R, R, 3, R, R, R],
    ],
    pad: [
      [7, R, R, R, R, R, 9, R],
      [8, R, R, R, R, R, 7, R],
    ],
  },
  air: {
    bpm: 110,
    scale: [0, 2, 4, 7, 9], // major pentatonic
    rootMidi: 43,
    bass: [
      [0, R, R, 2, R, R, 3, R],
      [4, R, R, 3, R, R, 2, R],
    ],
    pad: [
      [5, R, 7, R, 8, R, 7, R],
      [9, R, 8, R, 7, R, 5, R],
    ],
  },
  earth: {
    bpm: 90,
    scale: [0, 2, 3, 5, 7, 9, 10], // dorian
    rootMidi: 31,
    bass: [
      [0, R, R, 0, R, R, 0, R],
      [3, R, R, 3, R, R, 2, R],
    ],
    pad: [
      [4, R, R, R, R, R, R, R],
      [5, R, R, R, 6, R, R, R],
    ],
  },
  void: {
    bpm: 72,
    scale: [0, 1, 3, 6, 7, 9], // dissonant
    rootMidi: 36,
    bass: [
      [0, R, R, R, R, R, 1, R],
      [3, R, R, R, R, R, R, R],
      [0, R, R, R, 4, R, R, R],
      [2, R, R, R, R, R, R, R],
    ],
    pad: [
      [6, R, R, R, R, R, R, R],
      [7, R, R, R, R, R, R, R],
      [8, R, R, R, R, R, R, R],
      [7, R, R, R, R, R, R, R],
    ],
  },
};

export const MUSIC_ELEMENTS: readonly MusicElement[] = ['fire', 'water', 'air', 'earth', 'void'];

function degreeToMidi(score: Score, degree: number): number {
  const n = score.scale.length;
  const oct = Math.floor(degree / n);
  return score.rootMidi + oct * 12 + (score.scale[degree - oct * n] as number);
}

/** Steps in one full loop of the score. */
export function loopSteps(element: MusicElement): number {
  return SCORES[element].bass.length * STEPS_PER_BAR;
}

/** Loop length in ms (integer: ceil of the exact length, so every loop is identical). */
export function loopMs(element: MusicElement): number {
  return Math.ceil((loopSteps(element) * 30000) / SCORES[element].bpm);
}

/**
 * Start of step `i` in ms (integer). Computed per loop (loop index * loopMs + offset inside the
 * loop) so every repeat is the same pattern shifted by exactly loopMs: no rounding drift.
 */
export function stepStartMs(element: MusicElement, step: number): number {
  const len = loopSteps(element);
  const loop = Math.floor(step / len);
  const pos = step - loop * len;
  return loop * loopMs(element) + Math.floor((pos * 30000) / SCORES[element].bpm);
}

/** Notes starting in [fromMs, toMs). Pure; the pattern repeats seamlessly. */
export function stepsFor(element: MusicElement, fromMs: number, toMs: number): MusicNote[] {
  const score = SCORES[element];
  const out: MusicNote[] = [];
  if (!(toMs > fromMs)) return out;
  const len = loopSteps(element);
  let step = Math.max(0, Math.floor((Math.max(0, fromMs) * score.bpm) / 30000) - len);
  for (; ; step++) {
    const start = stepStartMs(element, step);
    if (start >= toMs) break;
    if (start < fromMs) continue;
    const pos = step % len;
    const bar = Math.floor(pos / STEPS_PER_BAR);
    const col = pos % STEPS_PER_BAR;
    const bd = (score.bass[bar] as readonly number[])[col] as number;
    if (bd !== R) {
      out.push({
        voice: 'bass',
        startMs: start,
        durMs: stepStartMs(element, step + 1) - start,
        midi: degreeToMidi(score, bd),
      });
    }
    const pd = (score.pad[bar] as readonly number[])[col] as number;
    if (pd !== R) {
      // Pads ring until the next pad note or the bar end, whichever is first.
      let span = 1;
      while (col + span < STEPS_PER_BAR && (score.pad[bar] as readonly number[])[col + span] === R) span++;
      out.push({
        voice: 'pad',
        startMs: start,
        durMs: stepStartMs(element, step + span) - start,
        midi: degreeToMidi(score, pd),
      });
    }
  }
  return out;
}
