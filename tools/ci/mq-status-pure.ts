/** Durable status for a branch mq-add skips because it is 0 commits ahead of main: `merged` or `empty`, with shas. */
export interface ZeroAheadFacts {
  branchSha: string;
  mainSha: string;
  /** True when a merge commit on main has the branch tip as a parent (it was merged with --no-ff). */
  mergedIntoMain: boolean;
}
export interface MqStatus { branch: string; status: 'merged' | 'empty'; branchSha: string; mainSha: string }

export const zeroAheadStatus = (branch: string, f: ZeroAheadFacts): MqStatus =>
  ({ branch, status: f.mergedIntoMain ? 'merged' : 'empty', branchSha: f.branchSha, mainSha: f.mainSha });

/** File name under the status dir (`~/claudetmp/mq-status/` unless MQ_STATUS_DIR): injective: every char outside [A-Za-z0-9.-] (including `_`) becomes `_` + 4 hex digits. */
export const statusFileName = (branch: string): string => `${branch.replace(/[^A-Za-z0-9.-]/g, (c) => `_${c.charCodeAt(0).toString(16).padStart(4, '0')}`)}.status`;

export const statusText = (s: MqStatus): string => `${s.status} ${s.branch} branch=${s.branchSha} main=${s.mainSha}\n`;
