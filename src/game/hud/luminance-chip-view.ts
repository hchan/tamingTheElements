import type Phaser from 'phaser';
import { LUMINANCE_SIM_ON, RoundPhase, type RenderView } from '@core/index';
import { publishAvoidSlot } from '../fx/hazard-look';
import { HUD_AVOID_KEY, type HudRect } from './arcade-hud';
import { luminanceChipAt } from './luminance-chip';
import { styleCombatText } from './combat-text';
import { HUD_NOTICE } from './hud-depths';
import { BAND_KEY } from './banner-lanes';

/** The slice of a Phaser text the chip drives (a fake in tests). */
export interface ChipText {
  readonly width: number;
  readonly height: number;
  setText(s: string): unknown;
  setVisible(v: boolean): unknown;
  destroy(): void;
}

/**
 * Right edge and top of the chip: left of the centre column, on rows the sky badge (y 128 to 155, centred, SKY_BADGE_TOP in
 * weather-paint.ts) also uses. Above are the timer block and the join-in prompt (to y 148, x 580 to 700); the weather charge
 * chip starts at x 567. The widest sky word ("SKY SANDSTORM") starts the badge at x 544, so the chip ends before it
 * (sky-badge-place.test.ts).
 */
const CHIP_RIGHT = 540;
const CHIP_Y = 146;
/** The chip's slot of HUD_AVOID_KEY (0 is the terrain badge, 1 the hazard chip, 2 the tutorial card). */
const CHIP_AVOID_SLOT = 3;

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
  const box = { x: 0, y: CHIP_Y, w: 0, h: 0 };
  // The combo counter floats over its victim and can cross this row: it steers clear of the boxes published here.
  const avoid = (rect: HudRect | undefined): void => {
    let all = hud.registry.get(HUD_AVOID_KEY) as HudRect[][] | undefined;
    if (!all) hud.registry.set(HUD_AVOID_KEY, (all = []));
    publishAvoidSlot(all, CHIP_AVOID_SLOT, rect);
  };
  const draw = (): void => {
    const arcade = view.arcade();
    if (!arcade) return;
    const chip = luminanceChipAt(arcade.gameTick, seed, true);
    // The round intro's name cards and the super banner's high band cover this row (as it does the weather badge): step aside for both.
    const shown = chip.visible && arcade.phase !== RoundPhase.intro && hud.registry.get(BAND_KEY) !== true;
    text.setVisible(shown);
    if (chip.label !== last) {
      last = chip.label;
      text.setText(chip.label);
    }
    box.x = CHIP_RIGHT - text.width;
    box.w = text.width;
    box.h = text.height;
    avoid(shown ? box : undefined);
  };
  const off = (): void => {
    arena.events.off('postupdate', draw).off('shutdown', off).off('destroy', off);
    text.destroy();
    avoid(undefined);
  };
  arena.events.on('postupdate', draw);
  arena.events.once('shutdown', off).once('destroy', off);
}
