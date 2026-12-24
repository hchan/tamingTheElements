// The scripted, idle and team agents of the headless match runner (split from run-match.ts; pure move).
import { type Agent, type AgentState, type FighterView, stateRecord } from '../../src/core/agents/agent';
import { RandomBot } from '../../src/core/agents/random-bot';
import { ArcadeTactics } from '../../src/core/agents/scripted-ai/arcade';
import { ArcadeTactics as ArcadeTacticsV1 } from './arcade-ai-v1/arcade';
import { AI_EASY, AI_HARD, AI_NORMAL, type ArcadeAiLevel, type Style } from '../../src/core/agents/scripted-ai/arcade-ai';
import { type AttackAbility, AttackAgent } from '../../src/core/agents/scripted-ai/attack';
import { kitKindOf } from '../../src/core/agents/scripted-ai/index';
import type { AbilityDefB } from '../../src/core/data/abilities-b';
import { arcadePlayfield } from '../../src/core/data/arcade';
import { getCharacter } from '../../src/core/data/characters';
import { elementRelation } from '../../src/core/data/elements';
import { characterId } from '../../src/core/data/ids';
import type { AbilityDef } from '../../src/core/data/types';
import { Cmd, type Command, NO_COMMAND } from '../../src/core/sim/commands';
import { EntityFlag } from '../../src/core/sim/state';
import { DEFAULT_ARENA } from '../../src/core/sim/world';
import { ABILITY_DEFS } from '../../src/core/sim/systems/projectile';
import { assistCallOverride, hyperChainOverride } from './ai-knob-override';
import type { AgentKind } from './run-match-types';

/** `--no-traps`: the agent with the Trap command bit (Cmd.trap) cleared from every command it issues. */
export function withoutTraps(agent: Agent): Agent {
  return { id: agent.id, observe: (v, t) => agent.observe(v, t) & ~Cmd.trap, save: () => agent.save(), load: (x) => agent.load(x) };
}

const EXPLOSION = new Set(['ground-shock', 'hurricane']);
const FACING: readonly Command[] = [Cmd.up, Cmd.right, Cmd.down, Cmd.left];
const DIR_MASK = Cmd.up | Cmd.down | Cmd.left | Cmd.right;

function defOf(id: string | undefined): AbilityDef | undefined {
  return ABILITY_DEFS.find((d) => d.id === id);
}

function toAttack(def: AbilityDef | undefined): AttackAbility {
  const maxActive = def?.maxActive ?? 1;
  switch (def?.kind) {
    case 'range':
    case 'debuff':
      return { type: 'range', maxActive };
    case 'melee':
      return {
        type: 'melee',
        w: def.w ?? 0,
        h: def.h ?? 0,
        reach: (def as AbilityDefB).centred === true || EXPLOSION.has(def.id) ? 'explosion' : 'directional',
        maxActive,
      };
    case 'heal':
      return { type: 'heal', maxActive };
    default:
      return { type: 'other', maxActive };
  }
}

/** Pixel distance inside which an aligned opponent can hurt us (bullets cover ~8 px per tick). */
const THREAT_DX = 560;
const OMNI_DX = 400;
const HEAL_BELOW = 0.6;
/** Vertical offset (px) that keeps a melee chaser clear of bullets and the shooter's alignment test. */
const OFFSET_DY = 52;
const OFFSET_SLACK = 6;

/** Horizontal distance (px) under which the legacy melee range test passes (it compares dx with half a body), and where the dash starts. */
const MELEE_DX = 36;
const DASH_DX = 160;

/** Slots the scripted agent drives itself (self-cast kinds); the legacy-port AttackAgent only handles range, debuff and melee. */
function isSelfCast(def: AbilityDef | undefined): boolean {
  return def?.kind === 'buff' || def?.kind === 'heal' || def?.kind === 'omni';
}

/**
 * Whether a self-cast ability is worth using right now. Defensive buffs (armour, adrenaline, translucency) wait until the
 * opponent is lined up and close enough to hit us, so their short windows are not wasted; Fire Dance (speed) is used on
 * cooldown; heals below 60% health; omni fans when the opponent is within their reach.
 */
function wantsSelfCast(def: AbilityDef, self: { x: number; y: number; hp: number; maxHp: number }, opp: { x: number; y: number; h: number }): boolean {
  const dx = Math.abs(opp.x - self.x);
  const aligned = Math.abs(opp.y - self.y) <= opp.h / 2 || dx <= opp.h / 2;
  switch (def.kind) {
    case 'heal':
      return self.hp <= self.maxHp * HEAL_BELOW;
    case 'omni':
      return dx < OMNI_DX && aligned;
    case 'buff':
      return def.id === 'fire-dance' || (aligned && dx < THREAT_DX);
    default:
      return false;
  }
}

/**
 * Scripted opponent: the legacy attack decisions (AttackAgent) plus what the legacy movement port will later own:
 * melee races close the distance, shots carry a direction, and every slot is used: range, debuff and melee through the
 * AttackAgent, buffs, heals and omni fans through `wantsSelfCast`. In Arcade the core `ArcadeTactics` layer (defence,
 * spacing, combos, supers, weather; its level from `--ai-level`, its personality drawn per match unless given) edits the
 * result; in Classic it returns the command unchanged and draws nothing.
 */
export class ScriptedAI implements Agent {
  readonly id: string;
  private readonly attack: AttackAgent;
  private readonly defs: readonly (AbilityDef | undefined)[];
  private readonly melee: boolean;
  private readonly arcade: ArcadeTactics | ArcadeTacticsV1;

  /** `opponent` (its race) decides the weather rule; `aiLevel` 1..5 and `personality` are the Arcade knobs. */
  constructor(race: string, id = 'scripted', opponent = race, aiLevel = 3, personality?: Style, frozenV1 = false) {
    this.id = id;
    const me = getCharacter(characterId(race));
    this.defs = me.abilities.slice(0, 2).map((a) => defOf(a));
    const [primary, secondary] = this.defs.map(toAttack);
    this.attack = new AttackAgent(
      { primary: primary ?? { type: 'other', maxActive: 1 }, ...(secondary === undefined ? {} : { secondary }) },
      { id },
    );
    this.melee = this.defs.some((d) => d?.kind === 'melee');
    const unfavourable = elementRelation(me.element, getCharacter(characterId(opponent)).element) === 'dis';
    this.arcade = frozenV1 ? new ArcadeTacticsV1(arcadeLevel(aiLevel), personality, unfavourable) : new ArcadeTactics(arcadeLevel(aiLevel), personality, unfavourable, [kitKindOf(this.defs[0]), kitKindOf(this.defs[1])], undefined, undefined, undefined, undefined, undefined, assistCallOverride() ? true : undefined, hyperChainOverride() ? true : undefined);
  }

  /**
   * Melee approach. KNOWN-BUG:melee-range-axes makes the legacy attack decision accept a melee only within MELEE_DX
   * horizontally, so a melee race has to close right in. Far away it stays just off the opponent's firing line (bullets
   * fly along the shooter's axis and the legacy decision only fires when the target is within half a body of it), then
   * steps in line for the last DASH_DX. In Arcade only (`arcade`), the off-line side flips when the wall leaves no room for
   * the offset there (a dash can end against a wall, where pressing into it would pin the chaser; Classic is unchanged).
   */
  private chase(self: FighterView, opp: FighterView, arcade: boolean): Command {
    const dx = Math.abs(opp.x - self.x);
    const dy = opp.y - self.y;
    let cmd: Command = dx <= MELEE_DX ? NO_COMMAND : opp.x > self.x ? Cmd.right : Cmd.left;
    if (dx > DASH_DX) {
      const a = arcade ? arcadePlayfield() : DEFAULT_ARENA;
      const room = dy > 0 ? self.y - OFFSET_DY > a.y : self.y + self.h + OFFSET_DY < a.y + a.h;
      if (Math.abs(dy) < OFFSET_DY) cmd |= dy > 0 === (room || !arcade) ? Cmd.up : Cmd.down;
      else if (Math.abs(dy) > OFFSET_DY + OFFSET_SLACK) cmd |= dy > 0 ? Cmd.down : Cmd.up;
    } else if (Math.abs(dy) > OFFSET_SLACK) {
      cmd |= dy > 0 ? Cmd.down : Cmd.up;
    }
    return cmd;
  }

  /** The attack facing and the Arcade layer (with its stream) are remembered; the movement here is a pure function of the view. */
  save(): AgentState {
    return { attack: this.attack.save(), arcade: this.arcade.save() };
  }

  load(state: AgentState): void {
    const rec = stateRecord(state, this.id);
    this.attack.load(rec['attack'] ?? null);
    this.arcade.load(rec['arcade'] ?? null);
  }

  observe(view: Parameters<Agent['observe']>[0]): Command {
    let cmd = this.attack.observe(view);
    const self = view.self;
    const opp = view.opponent;
    if (self === undefined || opp === undefined || (self.flags & EntityFlag.frozen) !== 0) return cmd;
    const slotBits = [Cmd.primary, Cmd.secondary] as const;
    let shooting = false;
    this.defs.forEach((def, slot) => {
      const bit = slotBits[slot] ?? 0;
      if (def !== undefined && isSelfCast(def)) {
        cmd &= ~bit;
        if ((view.cooldowns[slot] ?? 0) === 0 && wantsSelfCast(def, self, opp)) cmd |= bit;
      } else if ((cmd & bit) !== 0) {
        shooting = true;
      }
    });
    if (this.melee) cmd |= this.chase(self, opp, view.arcade !== undefined);
    if (shooting && (cmd & DIR_MASK) === 0) cmd |= FACING[['n', 'e', 's', 'w'].indexOf(this.attack.direction)] ?? 0;
    const slot = this.defs.findIndex((d, i) => (d?.kind === 'range' || d?.kind === 'debuff') && (view.cooldowns[i] ?? 0) === 0);
    return this.arcade.apply(view, cmd, slotBits[slot] ?? 0);
  }
}

/** `--ai-level` 1..5 (Easy, Casual, Normal, Hard, WTF) to an ArcadeAiLevel: Casual plays Easy and WTF plays Hard. */
export function arcadeLevel(aiLevel: number): ArcadeAiLevel {
  return aiLevel <= 2 ? AI_EASY : aiLevel === 3 ? AI_NORMAL : AI_HARD;
}

/** `idle`: sends no command ever (a stationary foe for spacing probes, tools/sim/footsie-probe.ts). */
export class IdleAgent implements Agent {
  readonly id: string;
  constructor(id: string) {
    this.id = id;
  }
  observe(): Command {
    return 0;
  }
  save(): AgentState {
    return null;
  }
  load(): void {}
}

export function makeAgent(kind: AgentKind, race: string, opponent = race, aiLevel = 3, frozenV1 = false): Agent {
  if (kind === 'idle') return new IdleAgent(`idle:${race}`);
  return kind === 'random' ? new RandomBot(`random:${race}`) : new ScriptedAI(race, `scripted:${race}`, opponent, aiLevel, undefined, frozenV1);
}

/**
 * A team's agent for a multi-hero roster (`--team-size 2`, FUN-DESIGN 2.6): one agent per hero, built for that hero's
 * race, and the one whose hero is in play answers (entity ids follow roster order from `first`), so a tagged-in partner
 * is not played with the first hero's abilities. A tag drops the partner on the outgoing hero's spot, often off every
 * firing line, where the ranged bots (which only shoot along a shared axis and never walk to one) would stand idle for
 * good; so when its hero's agent sends nothing, the team bot steps onto the opponent's row. With one hero it is that
 * hero's agent itself (1v1 runs and baselines are unchanged).
 */
export function makeTeamAgent(kind: AgentKind, races: readonly string[], opponent: string, first: number, aiLevel = 3, frozenV1 = false): Agent {
  const heroes = races.map((r) => makeAgent(kind, r, opponent, aiLevel, frozenV1));
  const lead = heroes[0];
  if (lead === undefined) throw new RangeError('empty roster');
  if (heroes.length === 1) return lead;
  return {
    id: lead.id,
    observe: (view, tick) => {
      const cmd = (heroes[(view.self?.id ?? first) - first] ?? lead).observe(view, tick);
      const dy = (view.opponent?.y ?? 0) - (view.self?.y ?? 0);
      if (cmd !== NO_COMMAND || Math.abs(dy) <= (view.opponent?.h ?? 0) / 2) return cmd;
      return dy > 0 ? Cmd.down : Cmd.up;
    },
    save: () => heroes.map((h) => h.save()),
    load: (state) => {
      heroes.forEach((h, i) => {
        h.load(Array.isArray(state) ? ((state as readonly AgentState[])[i] ?? null) : null);
      });
    },
  };
}
