import type Phaser from 'phaser';
import { type AssistTeamView } from '@core/index';
import { hudText } from './hud-ctx';
import { ceilSecs } from './stun-secs';
import { slimBar } from './slim-hud';

/**
 * Assist indicator (FUN-DESIGN 2.31b, dark behind flag yAssist): one short word line per team under the bar, read ONLY from
 * `assistView`. Words carry the state (never colour alone) and nothing moves, so reduced motion needs no variant. The view is
 * empty while the flag is off, so nothing is drawn.
 */

export type AssistState = 'ready' | 'cooling' | 'entering' | 'staying';

/** `AssistPhase` values (none 0, entering 1, staying 2), mirrored so the HUD does not import sim state. */
const PHASE_ENTERING = 1;
const PHASE_STAYING = 2;

export const ASSIST_CHIP_ALPHA = { ready: 1, cooling: 0.6, entering: 1, staying: 1 } as const;
const ASSIST_FONT_PX = 10;
const ASSIST_Y = 72;

export interface AssistChip {
  readonly team: number;
  readonly state: AssistState;
  readonly text: string;
}

/** The state of one team's view: the assistant calling wins over the cooldown. */
export function assistState(v: AssistTeamView): AssistState {
  if (v.phase === PHASE_ENTERING) return 'entering';
  if (v.phase === PHASE_STAYING) return 'staying';
  return v.readyIn > 0 ? 'cooling' : 'ready';
}

/** One chip per team in the view; [] for an empty view (the indicator hides). */
export function assistChips(view: readonly AssistTeamView[]): AssistChip[] {
  return view.map((v, team) => {
    const state = assistState(v);
    const text = state === 'ready' ? 'ASSIST ok' : state === 'cooling' ? `ASSIST ${String(ceilSecs(v.readyIn))}s` : state === 'entering' ? 'ASSIST IN' : 'ASSIST ON';
    return { team, state, text };
  });
}

/** One text per team: team 0 left-aligned at its bar's start, team 1 right-aligned at its bar's end (below the foe tray). */
export class AssistIndicator {
  private readonly texts: Phaser.GameObjects.Text[] = [];
  constructor(private readonly scene: Phaser.Scene) {}

  draw(view: readonly AssistTeamView[], highContrast: boolean): void {
    const chips = assistChips(view);
    for (const c of chips) {
      let t = this.texts[c.team];
      if (!t) {
        t = hudText(this.scene, ASSIST_FONT_PX).setOrigin(c.team === 0 ? 0 : 1, 0.5);
        this.texts[c.team] = t;
      }
      if (t.text !== c.text) t.setText(c.text);
      t.setColor(highContrast ? '#ffffff' : '#c8c0d8').setAlpha(ASSIST_CHIP_ALPHA[c.state]).setVisible(true)
        .setPosition(c.team === 0 ? slimBar(0).minX : slimBar(1).maxX, ASSIST_Y);
    }
    for (let i = chips.length; i < this.texts.length; i++) this.texts[i]?.setVisible(false);
  }
}
