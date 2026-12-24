import type Phaser from 'phaser';
import { LUMINANCE_SIM_ON, type RenderView } from '@core/index';
import { luminanceChipAt } from './luminance-chip';
import { styleCombatText } from './combat-text';
import { HUD_NOTICE } from './hud-depths';

/** The slice of a Phaser text the chip drives (a fake in tests). */
export interface ChipText {
  setText(s: string): unknown;
  setVisible(v: boolean): unknown;
  destroy(): void;
}

const CHIP_X = 640;
const CHIP_Y = 96;

function phaserText(scene: Phaser.Scene): ChipText {
  return styleCombatText(scene.add.text(CHIP_X, CHIP_Y, '', { fontSize: '20px' }), 'call')
    .setOrigin(0.5, 0)
    .setDepth(HUD_NOTICE)
    .setVisible(false);
}

/**
 * Mounts the day-phase chip on the Hud scene and drives it from the Arena: the phase follows the Arcade game clock (`gameTick`,
 * not `view.tick`), and the text and its listeners go with the Arena's shutdown, so a restart mounts a fresh one. Draws nothing
 * unless `enabled`. `makeText` is injectable for tests.
 */
export function mountLuminanceChip(arena: Phaser.Scene, hud: Phaser.Scene, view: Pick<RenderView, 'arcade'>, enabled: boolean = LUMINANCE_SIM_ON, makeText: (s: Phaser.Scene) => ChipText = phaserText): void {
  if (!enabled) return;
  const text = makeText(hud);
  let last = '';
  const draw = (): void => {
    const arcade = view.arcade();
    if (!arcade) return;
    const chip = luminanceChipAt(arcade.gameTick, true);
    text.setVisible(chip.visible);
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
