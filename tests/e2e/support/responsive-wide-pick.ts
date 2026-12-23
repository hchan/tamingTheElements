import { pickDaySubset, responsiveFull } from './day-subset';
import { WIDE_VIEWPORTS, type Vp } from './responsive-viewports';

/** Two of the six wide widths per UTC day (all six within 3 days); all of them with TTE_E2E_RESPONSIVE_FULL=1 or SHOT_DIR. */
export function responsiveWideViewports(
  nowMs: number,
  env: Readonly<Record<string, string | undefined>>,
): readonly Vp[] {
  return pickDaySubset(WIDE_VIEWPORTS, { nowMs, perDay: 2, full: responsiveFull(env) });
}
