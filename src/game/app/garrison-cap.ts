import { SAVE_LIMITS, type MatchReport, type SaveV2 } from '@core/menu-index';

/** The match report plus the heroes Snagged into a full Garrison, who did not join. */
export type ResultReport = MatchReport & { readonly turnedAway?: MatchReport['captured'] };

/**
 * The rules add every Snagged hero, but a save over the limit is refused when read back (a backup is restored, or the
 * newest heroes are cut), so the ones past it are left out here. `size` is the Garrison before the match.
 */
export function capGarrison(size: number, result: { save: SaveV2; report: MatchReport }): { save: SaveV2; report: ResultReport } {
  const { save, report } = result;
  const room = Math.max(0, SAVE_LIMITS.garrisonMax - size);
  if (report.captured.length <= room) return result;
  return {
    save: { ...save, garrison: save.garrison.slice(0, size + room) },
    report: { ...report, captured: report.captured.slice(0, room), turnedAway: report.captured.slice(room) },
  };
}
