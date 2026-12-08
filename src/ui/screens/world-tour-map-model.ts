/**
 * World Tour map model (sf-world-map-tour-model): pure grouping of a run's stage locations into element regions and the ordered
 * path to the boss. No DOM, no Phaser. Input is the per-stage location list (`buildTour(...).map(s => s.location)`), the 0-based
 * current stage and whether the tour is won; the last stage is the boss (the Void).
 */

export type StepStatus = 'cleared' | 'current' | 'locked';
/** A region is `partial` when some of its visits are cleared and the rest are still locked. */
export type RegionStatus = StepStatus | 'partial';

export interface MapRegion {
  readonly element: string;
  /** 0-based stage indices fought in this region, ascending. */
  readonly stages: readonly number[];
  readonly cleared: number;
  readonly status: RegionStatus;
  readonly boss: boolean;
}

export interface PathStep {
  readonly stage: number;
  readonly element: string;
  readonly status: StepStatus;
  readonly boss: boolean;
}

export interface WorldTourMap {
  /** Regions in order of first visit; the boss region is last. */
  readonly regions: readonly MapRegion[];
  /** One step per stage, in fight order, ending at the boss. */
  readonly path: readonly PathStep[];
  /** Stages left before the boss fight (0 when the boss is next or the tour is won). */
  readonly stagesToBoss: number;
  readonly nextStage: number | null;
}

const stepStatus = (i: number, stage: number, won: boolean): StepStatus =>
  won || i < stage ? 'cleared' : i === stage ? 'current' : 'locked';

export function worldTourMap(locations: readonly string[], stage: number, won: boolean): WorldTourMap {
  const last = locations.length - 1;
  const path = locations.map((element, i): PathStep => ({ stage: i, element, status: stepStatus(i, stage, won), boss: i === last }));
  const order: string[] = [];
  for (const p of path) if (!order.includes(p.element)) order.push(p.element);
  const regions = order.map((element): MapRegion => {
    const steps = path.filter((p) => p.element === element);
    const cleared = steps.filter((p) => p.status === 'cleared').length;
    const status: RegionStatus = steps.some((p) => p.status === 'current') ? 'current' : cleared === steps.length ? 'cleared' : cleared > 0 ? 'partial' : 'locked';
    return { element, stages: steps.map((p) => p.stage), cleared, status, boss: steps.some((p) => p.boss) };
  });
  const next = path.find((p) => p.status === 'current');
  return {
    regions,
    path,
    stagesToBoss: won || !next ? 0 : Math.max(0, last - next.stage),
    nextStage: next ? next.stage : null,
  };
}
