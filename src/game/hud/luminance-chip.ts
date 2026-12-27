import { LUMINANCE_FAVOURS, LUMINANCE_PHASES, LUMINANCE_SIM_ON, luminancePhaseIndexAt, type Element, type LuminancePhase } from '@core/index';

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

/** "Noon: Fire favoured" for phase `index` of `LUMINANCE_PHASES`; undefined for no such phase. */
export function luminancePhaseLabel(index: number): string | undefined {
  const phase = LUMINANCE_PHASES[index];
  if (phase === undefined) return undefined;
  const favours = LUMINANCE_FAVOURS[phase];
  return `${PHASE_NAME[phase]}: ${ELEMENT_NAME[favours] ?? favours} favoured`;
}

/** The chip at game tick `tick` of the match with `seed`: the phase the sim's damage reads. */
export function luminanceChipAt(tick: number, seed: number, enabled: boolean = LUMINANCE_SIM_ON): LuminanceChipView {
  if (!enabled) return { visible: false, label: '', favours: null };
  const index = luminancePhaseIndexAt(tick, seed);
  return { visible: true, label: luminancePhaseLabel(index) ?? '', favours: LUMINANCE_FAVOURS[LUMINANCE_PHASES[index] ?? 'dawn'] };
}
