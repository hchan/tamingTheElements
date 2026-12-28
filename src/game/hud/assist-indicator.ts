import type Phaser from 'phaser';
import { type AssistTeamView } from '@core/index';
import { hudText } from './hud-ctx';
import { ceilSecs } from './stun-secs';
import { slimBar } from './slim-hud';
import { ASSIST_KEY, assistFromHeld } from '../input/key-map';
import { codeLabel, type Bindings } from '../platform/input/bindings';
import { padUsed } from '../platform/input/pad-used';
import { ASSIST_OWNER_KEY, type AssistOwner } from './assist-owner';

/**
 * Assist indicator (FUN-DESIGN 2.31b, dark behind flag yAssist): one short word line per team under the bar, read ONLY from
 * `assistView`. Words carry the state (never colour alone) and nothing moves, so reduced motion needs no variant. The view is
 * empty while the flag is off, so nothing is drawn. The live player's own chip also names what calls the partner; the
 * computer's chip never does.
 */

type AssistState = 'ready' | 'cooling' | 'entering' | 'staying' | 'down';

/** `AssistPhase` values (none 0, entering 1, staying 2), mirrored so the HUD does not import sim state. */
const PHASE_ENTERING = 1;
const PHASE_STAYING = 2;

export const ASSIST_CHIP_ALPHA = { ready: 1, cooling: 0.6, entering: 1, staying: 1, down: 0.6 } as const;
const ASSIST_FONT_PX = 10;
const ASSIST_Y = 80;

interface AssistChip {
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

/**
 * What calls the assist, in words: G only while the keyboard agent reads it (no action is bound to it), the stick flick once a
 * pad is in use (as the pause hint). '' when there is nothing to name.
 */
export function assistKeys(bindings: Bindings, pad: boolean): string {
  const key = assistFromHeld(bindings, new Set([ASSIST_KEY]), true) === 0 ? '' : codeLabel(ASSIST_KEY);
  return [key, pad ? 'flick right stick' : ''].filter(Boolean).join(' or ');
}

/**
 * One chip per team in the view; [] for an empty view (the indicator hides). `own` is the live player's team and `assistKeys`.
 * A team whose `partnerUp` is false (no living partner: the sim refuses every call) reads NO ASSIST unless one is still out.
 */
export function assistChips(view: readonly AssistTeamView[], own?: { readonly team: number; readonly keys: string }, partnerUp: readonly boolean[] = []): AssistChip[] {
  return view.map((v, team) => {
    const called = assistState(v);
    const state: AssistState = partnerUp[team] === false && v.phase !== PHASE_ENTERING && v.phase !== PHASE_STAYING ? 'down' : called;
    const text = state === 'down' ? 'NO ASSIST' : state === 'ready' ? 'ASSIST ok' : state === 'cooling' ? `ASSIST ${String(ceilSecs(v.readyIn))}s` : state === 'entering' ? 'ASSIST IN' : 'ASSIST ON';
    const keys = own?.team === team && state !== 'down' ? own.keys : '';
    return { team, state, text: keys === '' ? text : `${text} · ${keys}` };
  });
}

/** One text per team: team 0 left-aligned at its bar's start, team 1 right-aligned at its bar's end (below the foe tray). */
export class AssistIndicator {
  private readonly texts: Phaser.GameObjects.Text[] = [];
  constructor(private readonly scene: Phaser.Scene) {}

  draw(view: readonly AssistTeamView[], highContrast: boolean, partnerUp?: readonly boolean[]): void {
    const owner = view.length > 0 ? (this.scene.registry.get(ASSIST_OWNER_KEY) as AssistOwner | undefined) : undefined;
    const chips = assistChips(view, owner && { team: owner.team, keys: assistKeys(owner.bindings(), padUsed()) }, partnerUp);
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
