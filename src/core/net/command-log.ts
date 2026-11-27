/** Most ticks the log keeps (about 22 minutes of play; a longer match just stops being logged). */
const COMMAND_LOG_CAP = 65536;

/** Command pair fed to the sim at each tick, by tick (re-simulation overwrites predicted entries); evidence for a desync report. */
export class CommandLog {
  readonly data: [number[], number[]] = [[], []];

  record(t: number, cmds: readonly [number, number]): void {
    if (t >= COMMAND_LOG_CAP) return;
    this.data[0][t] = cmds[0];
    this.data[1][t] = cmds[1];
  }
}
