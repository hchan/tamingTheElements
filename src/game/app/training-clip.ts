import type { Command } from '../../core';
import { ClipRecorder } from './training-dummy';
import type { DummyMode } from './training-dummy';
import { applyClipSlotAction, effectiveDummyMode, EMPTY_CLIP_SLOT, type ClipSlot } from './training-panel-model';
import type { ClipRequest } from './training-panel-view';

interface ClipControllerHost {
  /** Shows the slot in the panel. */
  readonly showSlot: (slot: ClipSlot) => void;
  /** The mode the panel has chosen (before the no-clip fallback). */
  readonly chosenMode: () => DummyMode;
  /** The live session's reach, absent until it has loaded. */
  readonly session: () => { setClip(c: readonly Command[]): void; setMode(m: DummyMode): void } | undefined;
}

interface ClipController {
  request(req: ClipRequest): void;
  /** One command per sim tick of the practice player; a no-op unless recording; stops when the clip is full. */
  sample(cmd: Command): void;
  /** The mode to apply to the dummy given the slot (Playback needs a clip). */
  mode(chosen: DummyMode): DummyMode;
  /** Pushes the current clip and mode into the session; call when the session first appears (late load). */
  flush(): void;
}

/** Drives a ClipRecorder from the panel's clip rows and keeps the slot, the dummy's clip and its mode in step. */
export function createClipController(host: ClipControllerHost): ClipController {
  let slot: ClipSlot = EMPTY_CLIP_SLOT;
  let recorder: ClipRecorder | undefined;
  let current: readonly Command[] = [];
  const push = (): void => {
    const s = host.session();
    s?.setClip(current);
    s?.setMode(effectiveDummyMode(host.chosenMode(), slot));
  };
  const set = (next: ClipSlot, clip: readonly Command[]): void => {
    slot = next;
    current = clip;
    host.showSlot(slot);
    push();
  };
  const stop = (): void => {
    if (!recorder) return;
    const r = recorder;
    recorder = undefined;
    const next = applyClipSlotAction(slot, { type: 'stopRecording', ticks: r.length });
    set(next, next.phase === 'ready' ? r.clip() : []);
  };
  return {
    request(req) {
      if (req === 'record') {
        recorder = new ClipRecorder();
        const next = applyClipSlotAction(slot, { type: 'startRecording' });
        // The new recording replaces a ready clip at once: the dummy must not go on playing it.
        if (slot.phase === 'ready') set(next, []);
        else host.showSlot((slot = next));
      } else if (req === 'stop') {
        stop();
      } else {
        recorder = undefined;
        set(applyClipSlotAction(slot, { type: 'clear' }), []);
      }
    },
    sample(cmd) {
      if (!recorder) return;
      recorder.push(cmd);
      if (recorder.full) stop();
    },
    mode: (chosen) => effectiveDummyMode(chosen, slot),
    flush: push,
  };
}
