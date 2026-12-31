// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Cmd, seedSfc32, World } from '../../core';
import { closeTraining, openTraining } from './training-page-testkit';
import { DRILLS } from './training-drills';
import { DUMMY_MODE_LABELS } from './training-panel-model';

vi.mock('../fx/aim-view', () => ({ mountAimIndicator: () => undefined }));
vi.mock('../fx/arena-pan', () => ({ mountArenaPan: () => undefined }));
vi.mock('../audio/arcade-audio', () => ({ mountArcadeAudio: () => undefined }));
vi.mock('../fx/hitbox-overlay', () => ({ mountHitboxOverlay: () => undefined }));
vi.mock('./replay-ghost', () => ({ ghostAgent: () => ({ id: 'ghost', observe: () => 0, save: () => null, load: () => undefined }) }));

afterEach(closeTraining);

const BUTTONS = ['reset', 'infiniteMeter', 'dummyMode', 'showHitboxes', 'showInputs', 'ghost', 'drillCycle', 'clipRecord', 'clipStop', 'clipClear'];

describe('Training under random panel presses and fight input', () => {
  it.each([1, 2, 3])('seed %i keeps the panel and the fight in step', async (seed) => {
    const rng = seedSfc32(seed, 'training-panel');
    const t = await openTraining(seed % 2 ? [{ id: 1, savedAt: 0, replay: { inputs: [[], []] } }] : []);
    const log: string[] = [];
    let recorded = 0;
    let recording = false;
    let clip = 0;
    for (let i = 0; i < 200; i++) {
      const roll = rng.int(10);
      if (roll < 4) {
        const id = rng.pick(BUTTONS);
        const b = t.row(id) as HTMLButtonElement | null;
        if (!b || b.disabled) continue;
        log.push(id);
        b.focus();
        b.click();
        if (id === 'clipRecord') { recording = true; recorded = 0; }
        if (id === 'clipStop') { recording = false; clip = recorded; }
        if (id === 'clipClear') { recording = false; clip = 0; }
        const where = `seed ${String(seed)}: ${log.slice(-12).join(' ')}`;
        expect(document.activeElement, where).not.toBe(document.body);
        if (id === 'reset') {
          expect(t.fight().world.state.world[World.tick], where).toBe(0);
          expect(t.text('frameData'), where).toBe('Last move: none');
        }
      } else if (roll === 4 && rng.int(2) === 0) {
        // Playback is one stop in six on the Dummy button: go there, so clips are re-recorded under it.
        t.choose('dummyMode', 'dummyMode', 'Dummy: Playback');
        log.push('playback');
      } else if (roll === 5 && rng.int(4) === 0) {
        log.push('restart');
        t.fight().launch.onRestart?.();
      } else {
        let cmd = 0;
        for (const bit of [Cmd.up, Cmd.down, Cmd.left, Cmd.right, Cmd.primary, Cmd.secondary, Cmd.guard, Cmd.dash]) if (rng.int(6) === 0) cmd |= bit;
        const n = 1 + rng.int(60);
        log.push(`run${String(n)}`);
        if (rng.int(3) === 0) t.fightFor(n * 4, () => { recorded += recording ? 1 : 0; return false; });
        else { t.run(n, cmd); recorded += recording ? n : 0; }
        if (recording && recorded >= 1500) { recording = false; clip = 1500; }
      }
      const where = `seed ${String(seed)}: ${log.slice(-12).join(' ')}`;
      const dummy = t.fight().launch.enemy as unknown as { getMode(): string };
      const row = t.text('dummyMode');
      const ghosted = !t.text('ghost').startsWith('Ghost: Off') && t.text('ghost') !== '' && !(t.row('ghost') as HTMLButtonElement).disabled;
      const chosen = (Object.entries(DUMMY_MODE_LABELS).sort((a, b) => b[1].length - a[1].length).find(([, l]) => row.startsWith(`Dummy: ${l}`)) as [string, string])[0];
      if (!ghosted) expect(dummy.getMode(), `${where} | ${row}`).toBe(chosen === 'playback' && row.includes('no clip') ? 'stand' : chosen);
      const drill = DRILLS.find((d) => t.text('drillStatus').startsWith(`${d.label}:`));
      expect(t.fight().launch.setup.flags.xTrainingHitStun, `${where} | ${t.text('drillStatus')}`).toBe(drill?.forceHitStun === true);
      if (drill) {
        expect(chosen, where).toBe(drill.dummy);
        expect(ghosted, where).toBe(false);
      }
      const clipLine = t.text('clipStatus');
      if (recording) expect(clipLine, where).toContain('recording');
      else expect(clipLine, where).toContain(clip === 0 ? 'none' : `${String(clip)}f`);
      expect(document.body.textContent, where).not.toMatch(/undefined|NaN|\[object|Infinity/);
    }
  });
});
