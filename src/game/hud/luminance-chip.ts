import { LUMINANCE_FAVOURS, LUMINANCE_SIM_ON, luminancePhaseAt, type Element, type LuminancePhase } from '@core/index';

/** Pure view-model of the arena luminance chip. Mounted by luminance-chip-view.ts; hidden while the sim flag is off. */
export interface LuminanceChipView {
  readonly visible: boolean;
  readonly label: string;
  readonly favours: Element | null;
}

const PHASE_NAME: Readonly<Record<LuminancePhase, string>> = {
  dawn: 'Dawn',
  morning: 'Morning',
  noon: 'Noon',
  afternoon: 'Afternoon',
  dusk: 'Dusk',
  evening: 'Evening',
  midnight: 'Midnight',
  smallHours: 'Small hours',
};

const ELEMENT_NAME: Readonly<Record<string, string>> = { fire: 'Fire', water: 'Water', air: 'Air', earth: 'Earth', void: 'Void' };

export function luminanceChipAt(tick: number, enabled: boolean = LUMINANCE_SIM_ON): LuminanceChipView {
  if (!enabled) return { visible: false, label: '', favours: null };
  const phase = luminancePhaseAt(tick);
  const favours = LUMINANCE_FAVOURS[phase];
  return { visible: true, label: `${PHASE_NAME[phase]}: ${ELEMENT_NAME[favours] ?? favours} favoured`, favours };
}
