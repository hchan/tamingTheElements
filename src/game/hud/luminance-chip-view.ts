import type Phaser from 'phaser';
import { LUMINANCE_SIM_ON } from '@core/index';
import { luminanceChipAt } from './luminance-chip';
import { styleCombatText } from './combat-text';
import { HUD_NOTICE } from './hud-depths';

/** The slice of a Phaser text the chip drives (a fake in tests). */
export interface ChipText {
  setText(s: string): unknown;
  setVisible(v: boolean): unknown;
  destroy(): void;
}

/** Arena HUD hook for the luminance chip; `mountLuminanceChip` returns undefined (nothing drawn) while the sim flag is off. */
export interface LuminanceChipHook {
  update(tick: number): void;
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

/** Mounts the chip text; returns undefined (draws nothing) unless `enabled`. `makeText` is injectable for tests. */
export function mountLuminanceChip(scene: Phaser.Scene, enabled: boolean = LUMINANCE_SIM_ON, makeText: (s: Phaser.Scene) => ChipText = phaserText): LuminanceChipHook | undefined {
  if (!enabled) return undefined;
  const text = makeText(scene);
  let last = '';
  return {
    update(tick: number): void {
      const chip = luminanceChipAt(tick, true);
      text.setVisible(chip.visible);
      if (chip.label !== last) {
        last = chip.label;
        text.setText(chip.label);
      }
    },
    destroy(): void {
      text.destroy();
    },
  };
}
