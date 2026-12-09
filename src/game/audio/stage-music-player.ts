import { stepsFor, type MusicElement, type MusicNote } from './stage-music-score';

interface Param {
  value: number;
  setValueAtTime(v: number, t: number): unknown;
  exponentialRampToValueAtTime(v: number, t: number): unknown;
}
interface NodeLike {
  connect(dest: unknown): unknown;
  disconnect(): void;
}
export interface MusicOscillator extends NodeLike {
  type: string;
  frequency: Param;
  start(when?: number): void;
  stop(when?: number): void;
  onended?: (() => void) | null;
}
export interface MusicGain extends NodeLike {
  gain: Param;
}

/** The slice of AudioContext the player uses, so tests can inject a fake. */
export interface MusicContext {
  readonly currentTime: number;
  createGain(): MusicGain;
  createOscillator(): MusicOscillator;
}

/** The slice of AudioManager the player uses: its context, music bus and mute/unlock state. */
export interface MusicHost {
  readonly ctx: MusicContext;
  readonly buses: { readonly music: unknown };
  readonly muted: boolean;
  readonly isUnlocked: boolean;
}

/** How far ahead (seconds of audio clock) notes are scheduled on each tick. */
export const LOOKAHEAD_S = 0.5;
/** Per-voice level on the music bus. */
const VOICE_LEVEL = { bass: 0.18, pad: 0.1 } as const;
const WAVE = { bass: 'triangle', pad: 'sine' } as const;
const QUIET = 0.0001;
const ATTACK_S = 0.01;

/** Equal-tempered frequency of a MIDI note (view-side only; the sim never sees it). */
export function midiHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/**
 * Schedules the per-element stage score as oscillators on the AudioManager's music bus, so master gain, mute and the
 * music volume slider apply. Call `tick()` once per frame; notes starting inside the look-ahead window are scheduled
 * against the audio clock. While muted or still locked, the score clock keeps running but nothing is scheduled.
 */
export class StageMusicPlayer {
  private startAt = 0;
  private playedMs = 0;
  private running = false;
  private readonly live = new Set<{ osc: MusicOscillator; gain: MusicGain }>();

  constructor(
    private readonly host: MusicHost,
    readonly element: MusicElement,
  ) {}

  get isRunning(): boolean {
    return this.running;
  }

  /** Number of oscillators currently scheduled or sounding (test probe). */
  get liveNodes(): number {
    return this.live.size;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.startAt = this.host.ctx.currentTime;
    this.playedMs = 0;
  }

  tick(): void {
    if (!this.running) return;
    const toMs = Math.round((this.host.ctx.currentTime - this.startAt + LOOKAHEAD_S) * 1000);
    if (toMs <= this.playedMs) return;
    const audible = !this.host.muted && this.host.isUnlocked;
    if (audible) for (const n of stepsFor(this.element, this.playedMs, toMs)) this.schedule(n);
    this.playedMs = toMs;
  }

  /** Stops every scheduled note and the clock; `start()` begins again from the top. */
  stop(): void {
    this.running = false;
    const now = this.host.ctx.currentTime;
    for (const { osc, gain } of this.live) {
      try {
        osc.stop(now);
      } catch {
        // already ended
      }
      osc.disconnect();
      gain.disconnect();
    }
    this.live.clear();
  }

  dispose(): void {
    this.stop();
  }

  private schedule(n: MusicNote): void {
    const ctx = this.host.ctx;
    const t0 = this.startAt + n.startMs / 1000;
    const t1 = t0 + n.durMs / 1000;
    if (t1 <= ctx.currentTime) return; // ended during a stall (hidden tab): nothing left to hear
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = WAVE[n.voice];
    osc.frequency.value = midiHz(n.midi);
    gain.gain.value = QUIET;
    gain.gain.setValueAtTime(QUIET, t0);
    gain.gain.exponentialRampToValueAtTime(VOICE_LEVEL[n.voice], t0 + ATTACK_S);
    gain.gain.exponentialRampToValueAtTime(QUIET, t1);
    osc.connect(gain);
    gain.connect(this.host.buses.music);
    const entry = { osc, gain };
    this.live.add(entry);
    osc.onended = () => {
      this.live.delete(entry);
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(t0);
    osc.stop(t1);
  }
}
