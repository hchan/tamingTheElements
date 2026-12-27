import type Phaser from 'phaser';
import { LUMINANCE_SIM_ON, RoundPhase, type RenderView } from '@core/index';
import { luminanceChipAt } from './luminance-chip';
import { styleCombatText } from './combat-text';
import { HUD_NOTICE } from './hud-depths';
import { BAND_KEY } from './banner-lanes';

/** The slice of a Phaser text the chip drives (a fake in tests). */
export interface ChipText {
  setText(s: string): unknown;
  setVisible(v: boolean): unknown;
  destroy(): void;
}

/**
 * Right edge and top of the chip: the sky badge's row (y 146), left of the centre column. Above it are the timer block and the
 * join-in prompt (to y 148, x 580 to 700); the weather charge chip starts at x 567.
 */
const CHIP_RIGHT = 560;
const CHIP_Y = 146;

function phaserText(scene: Phaser.Scene): ChipText {
  return styleCombatText(scene.add.text(CHIP_RIGHT, CHIP_Y, '', { fontSize: '20px' }), 'call')
    .setOrigin(1, 0)
    .setDepth(HUD_NOTICE)
    .setVisible(false);
}

/**
 * Mounts the day-phase chip on the Hud scene and drives it from the Arena: the phase follows the match `seed` and the Arcade game
 * clock (`gameTick`, not `view.tick`), and the text and its listeners go with the Arena's shutdown, so a restart mounts a fresh one. Draws nothing
 * unless `enabled`. `makeText` is injectable for tests.
 */
export function mountLuminanceChip(arena: Phaser.Scene, hud: Phaser.Scene, view: Pick<RenderView, 'arcade'>, seed: number, enabled: boolean = LUMINANCE_SIM_ON, makeText: (s: Phaser.Scene) => ChipText = phaserText): void {
  if (!enabled) return;
  const text = makeText(hud);
  let last = '';
  const draw = (): void => {
    const arcade = view.arcade();
    if (!arcade) return;
    const chip = luminanceChipAt(arcade.gameTick, seed, true);
    // The round intro's name cards and the super banner's high band cover this row (as it does the weather badge): step aside for both.
    text.setVisible(chip.visible && arcade.phase !== RoundPhase.intro && hud.registry.get(BAND_KEY) !== true);
    if (chip.label !== last) {
      last = chip.label;
      text.setText(chip.label);
    }
  };
  const off = (): void => {
    arena.events.off('postupdate', draw).off('shutdown', off).off('destroy', off);
    text.destroy();
  };
  arena.events.on('postupdate', draw);
  arena.events.once('shutdown', off).once('destroy', off);
}
