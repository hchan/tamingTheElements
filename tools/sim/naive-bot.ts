// A passive "naive player" bot for balance probes (ideas/brainstorm/qa-r120-easy-bot-stun-lock.md): walks toward the foe
// (x then y) and holds the primary button; it never guards, dashes, dodges or uses the secondary. Read-only tooling.
import { Cmd, type Command } from '../../src/core/sim/commands';
import type { Agent, AgentState, ObservationView } from '../../src/core/agents/agent';

export class NaiveBot implements Agent {
  readonly id: string;
  constructor(id = 'naive') {
    this.id = id;
  }
  observe(view: ObservationView): Command {
    const self = view.self;
    const opp = view.opponent;
    if (self === undefined || opp === undefined) return Cmd.primary;
    let cmd: Command = Cmd.primary;
    if (Math.abs(opp.x - self.x) > 8) cmd |= opp.x > self.x ? Cmd.right : Cmd.left;
    if (Math.abs(opp.y - self.y) > 8) cmd |= opp.y > self.y ? Cmd.down : Cmd.up;
    return cmd;
  }
  save(): AgentState {
    return null;
  }
  load(): void {}
}
