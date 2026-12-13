import type { ScreenTable } from '@ui/router';
import { getRecordSetting } from '../platform/record-setting';
import { tester, type TesterSession } from '../platform/tester/session';
import { FlowState, flowScreens, type FlowCtx, type FlowDeps } from './flow-screens';

export { slugOf, toCoreSetup, toOutcome, enemyAgent } from './flow-helpers';
export { RETRY_SAVE_ID, CINEMATIC_ID, type FlowDeps } from './flow-screens';

/** Menu -> garrison -> battle -> results -> menu. Phaser is loaded only when a battle starts. */
export class AppFlow {
  private readonly ctx: FlowCtx;

  constructor(private readonly deps: FlowDeps) {
    this.ctx = {
      deps,
      state: new FlowState(),
      get session(): TesterSession {
        return deps.tester ?? tester;
      },
      seed: () => this.seed(),
      recording: () => this.recording(),
    };
  }

  /** Battle/opponent seed: `?seed=` in dev and test builds, else the clock. */
  private seed(): number {
    return this.deps.flags.seed ?? this.deps.now() >>> 0;
  }

  /** `?ff=record` (dev/test) or the "Record playtests" setting; off by default. */
  private recording(): boolean {
    return this.deps.flags.record || getRecordSetting();
  }

  screens(): ScreenTable {
    return flowScreens(this.ctx);
  }
}
