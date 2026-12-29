import { MINIONS_ENABLED } from './arcade-minions';
import { abilityId, characterId } from './ids';
import type { AbilityId, CharacterId } from './ids';

/**
 * Display strings only (text.json); the sim never reads this module. The legacy spelling, grammar and double spaces are
 * corrected on purpose (KNOWN-BUGS `description-typos`); characters.test.ts lists every word changed from the fixture.
 */
export const CHARACTER_TEXT: ReadonlyMap<CharacterId, { readonly name: string; readonly description: string }> = new Map([
  [characterId('curomo'), { name: "Curomo", description: "A race of water serpents. They have rarely travelled above water, but have done so more frequently since the imbalance" }],
  [characterId('cyclonius'), { name: "Cyclonius", description: "A race of Wind creatures born as sons of the Air Titan. They are determined to make their lineage proud. However, their over-zealous ambitions have twisted their ideals for their quest for power and have caused them to slowly lose their sanity..." }],
  [characterId('dummy'), { name: "Dummy", description: "Dummy Target - not very useful in combat, but great in practice" }],
  [characterId('echo'), { name: "Echo", description: "A race of beings with no emotions. Though their life spans are short, they are known to travel many miles in their lifetime." }],
  [characterId('eternal-void'), { name: "Eternal Void", description: "Last Boss" }],
  [characterId('fiara'), { name: "Fiara", description: "A cousin of phoenixes. They are fierce but yet uphold truth and justice" }],
  [characterId('ishimi'), { name: "Ishimi", description: "One of the newer races in Pria. Although gross in nature, these slime-like creatures have developed a symbiotic relationship with the oceans and rivers in Pria" }],
  [characterId('lavax'), { name: "Lavax", description: "A race born in molten lava. They are good friends with rokcores, but would rather stay neutral over the battles in Pria" }],
  [characterId('morblass'), { name: "Morblass", description: "Little is known of this race. What is known is that they are guardians of the oceans in Pria" }],
  [characterId('pax'), { name: "Pax", description: "A race of rock creatures that were born in the center of Pria. They were once guardians of this planet, but having seen so much destruction over the millennia, their desire is now to rule Pria" }],
  [characterId('rokcore'), { name: "Rokcore", description: "A race of stone golems. They are the cousins of paxes, and they still believe in peace above everything else" }],
  [characterId('sindarosa'), { name: "Sindarosa", description: "A race of red dragons born in the depths of molten lava. They have little respect for mankind and are one of the first races born in Pria" }],
  [characterId('treenoc'), { name: "Treenoc", description: "An ancient race in Pria. These tree-like creatures hardly move, but when the imbalance first unfolded they were amongst the first races to notice it." }],
  [characterId('wispera'), { name: "Wispera", description: "Air creatures that neither sleep nor rest" }],
  // Roster-24 batch 1 (not in legacy text.json).
  [characterId('kindrel'), { name: "Kindrel", description: "A small ember-fox that darts through a fight, biting fast and throwing a ring of cinders all around." }],
  [characterId('nykra'), { name: "Nykra", description: "A water-horse of the dark tarns. It crashes in with its hooves and lashes with a long whip of kelp." }],
  [characterId('quarrak'), { name: "Quarrak", description: "A slow stone quadruped, huge and patient, that rolls boulders across the arena." }],
  [characterId('brazgor'), { name: "Brazgor", description: "A hulking forge-boar, slag-skinned and slow. It gores like a hammer and can harden its hide so that melee strikes hurt the attacker." }],
  [characterId('glimmaw'), { name: "Glimmaw", description: "An abyssal anglerfish that hangs lights in the dark and stuns whatever comes close with a flash." }],
  [characterId('durrok'), { name: "Durrok", description: "An armoured tusker of the deep tunnels. It lunges, gores and stomps the ground bristling." }],
  [characterId('zephra'), { name: "Zephra", description: "A tiny storm-wisp, quick as a spark, that pelts from afar and skitters out of reach." }],
  [characterId('ouroth'), { name: "Ouroth", description: "A coiled fire-wyrm of the old forges. It seizes foes in its length and hurls them away, or breathes a short gout of flame." }],
  [characterId('abyssor'), { name: "Abyssor", description: "A kraken from the lightless trench. Its long arms lash out and drag foes into its reach." }],
  [characterId('vortigal'), { name: "Vortigal", description: "A raptor of the high winds that dives from above and rakes wounds that keep on bleeding." }],
  [characterId('umbrel'), { name: "Umbrel", description: "A walking fungus of the deep caves. It spits festering spores and mends itself from the rot." }],
  [characterId('hyalia'), { name: "Hyalia", description: "A drifting jellyfish of the high winds. Its filaments sting and its bell pushes foes away." }],
]);

/** Ability display names; legacy text.json has no ability descriptions (all null). */
export const ABILITY_NAMES: ReadonlyMap<AbilityId, string> = new Map([
  [abilityId('adrenaline'), "Adrenaline"],
  [abilityId('capture'), "Capture"],
  [abilityId('chaos-bolt'), "Chaos Bolt"],
  [abilityId('chaos-orb'), "Chaos Orb"],
  [abilityId('circus-of-slime'), "Circus of Slime"],
  [abilityId('crimson-fire'), "Crimson Fire"],
  [abilityId('elemental-advantage-fire-cone'), "Elemental Advantage : Fire cone"],
  [abilityId('entangling-vines'), "Entangling Vines"],
  [abilityId('fade'), "Fade"],
  [abilityId('fire-blast'), "Fire Blast"],
  [abilityId('fire-dance'), "Fire Dance"],
  [abilityId('fire-heal'), "Fire Heal"],
  [abilityId('fireball'), "Fireball"],
  [abilityId('ground-shock'), "Ground Shock"],
  [abilityId('hurl-rock'), "Hurl Rock"],
  [abilityId('hurricane'), "Hurricane"],
  [abilityId('ice-blast'), "Ice Blast"],
  [abilityId('ice-shock'), "Ice Shock"],
  [abilityId('icicles'), "Icicles"],
  [abilityId('rock-armour'), "Rock Armour"],
  [abilityId('rock-pellet'), "Rock Pellet"],
  [abilityId('shards-of-ice'), "Shards of Ice"],
  [abilityId('slime-blast'), "Slime Blast"],
  [abilityId('sonar-blast'), "Sonar Blast"],
  [abilityId('steal-health'), "Steal Health"],
  [abilityId('stick'), "Stick"],
  [abilityId('strangling-branches'), "Strangling Branches"],
  [abilityId('tornado'), "Tornado"],
  [abilityId('translucent-flame'), "Translucent Flame"],
  [abilityId('wind-cone'), "Wind Cone"],
  [abilityId('ember-bite'), "Ember Bite"],
  [abilityId('cinder-spray'), "Cinder Spray"],
  [abilityId('hoof-crash'), "Hoof Crash"],
  [abilityId('kelp-lash'), "Kelp Lash"],
  [abilityId('boulder-roll'), "Boulder Roll"],
  [abilityId('stinging-filament'), "Stinging Filament"],
  [abilityId('bell-pulse'), "Bell Pulse"],
  [abilityId('forge-gore'), "Forge Gore"],
  [abilityId('molten-hide'), "Molten Hide"],
  [abilityId('lure-orb'), "Lure Orb"],
  [abilityId('abyss-flash'), "Abyss Flash"],
  [abilityId('tusk-gore'), "Tusk Gore"],
  [abilityId('bristle-stomp'), "Bristle Stomp"],
  [abilityId('static-mote'), "Static Mote"],
  [abilityId('skitter'), "Skitter"],
  [abilityId('wyrm-coil'), "Wyrm Coil"],
  [abilityId('scorch-breath'), "Scorch Breath"],
  [abilityId('tentacle-lash'), "Tentacle Lash"],
  [abilityId('abyssal-pull'), "Abyssal Pull"],
  [abilityId('stoop'), "Stoop"],
  [abilityId('talon-rake'), "Talon Rake"],
  [abilityId('spore-burst'), "Spore Burst"],
  [abilityId('mycelium-mend'), "Mycelium Mend"],
]);

/** Snag (FUN-DESIGN 2.20): the name and line of the rope throw on a hero's ARCADE_SNAG_SLOT (data/arcade.ts). */
export const SNAG_NAME = 'Snag';
export const SNAG_DESCRIPTION = 'Throws a rope that roots the foe for a moment: no walking, Dash, Charge or Run. Cleanse, the Sun, a Fire Bomb, Fireball, Crimson Fire or Fire Blast ends it early.';

/** Fire Blast close-range falloff (FUN-DESIGN 2.27): full damage for the first 0.4 s, then it fades to under half by 1.5 s. Shown in the hero panel and Help. */
export const FIRE_BLAST_NAME = 'Fire Blast';
export const FIRE_BLAST_FALLOFF = 'Hits hardest up close: the flame spreads wider at first, then fades to about half strength.';

/** Wispera's minion ability (data/arcade-minions.ts): its owner, its name and its one line. */
export const MOTE_SWARM_OWNER = 'wispera';
export const MOTE_SWARM_NAME = 'Mote Swarm';
const MOTE_SWARM_EFFECT = 'Costs 4 health: a swarm chases the foe for 3 s and drains up to 10 of their health into you, ending early if attacks deal it 10 damage (a Tidal Wave counts, most traps do not), they Cleanse while it is on them, or you are knocked out.';
/** Whether players may read of the Mote Swarm on her hero: the sim's own minion flag. */
export const MOTE_SWARM_SHOWN: boolean = MINIONS_ENABLED;

/** What fire ends a Puddle, a Gust, a Rime Urchin or a Gnarlroot (SNAG_FIRE_ABILITIES and the Fire Bomb blast; no other fire move does). */
const TRAP_FIRE = 'Fireball, Crimson Fire, Fire Blast or a Fire Bomb';

/** Traps (WP 39): the button word, and the name and line of each kind, indexed by `TrapKind` (data/arcade.ts; 0 = none). */
export const TRAP_WORD = 'Trap';
export const TRAP_NAMES: readonly string[] = ['', 'Fire Bomb', 'Puddle', 'Spike', 'Gust', 'Ember Moth', MOTE_SWARM_NAME];
export const TRAP_DESCRIPTIONS: readonly string[] = [
  '',
  'Plants a bomb ahead that arms after a moment, then blasts a foe who steps near, or blows up when its fuse runs out.',
  `Plants a puddle ahead that slows a foe walking through it. Dash through it. ${TRAP_FIRE} dries it up.`,
  'Plants a spike ahead that stabs a foe who steps on it, stunning longer than a normal hit.',
  `Plants a gust ahead that shoves a foe who steps near it far away. ${TRAP_FIRE} ends it.`,
  'Summons an ember moth that drifts to a foe and bursts on them, or fades when its time runs out.',
  MOTE_SWARM_EFFECT,
];

/**
 * Signature slot-3 traps (docs/design/signature-traps.md), by hero id: display name and one-line effect of each landed trap, shown in
 * the Guide only while the hero's flag is on (src/ui/screens/guide-data.ts). Display strings only, the sim never reads them.
 */
export const SIGNATURE_TRAP_TEXT: Readonly<Record<string, { readonly name: string; readonly effect: string }>> = {
  pax: { name: 'Grave Tusks', effect: 'Plants tusks that stab a foe who steps on them, stunning longer than a normal hit.' },
  curomo: { name: 'Brine Leech', effect: 'Plants a leech that creeps after a foe, latches on, slows them and drips health until it lets go. Costs a little health.' },
  sindarosa: { name: 'Ashen Maw', effect: 'Plants a maw that bites a foe who steps on it, rooting and burning them.' },
  lavax: { name: 'Lava Crack', effect: 'Plants a bomb that erupts, then leaves a lava pool that drains health from a foe standing in it.' },
  ishimi: { name: 'Bloat Slime', effect: 'Plants a slime that bursts on touch, slowing nearby foes and leaving a sticky floor.' },
  morblass: { name: 'Rime Urchin', effect: `Plants a frost urchin that jabs a foe who steps on it and stuns them briefly. ${TRAP_FIRE} melts it.` },
  echo: { name: 'Resonance Chime', effect: `Plants a chime that rings when a foe steps near, then again a second later and wider, hurting each time. ${TRAP_FIRE} ends it.` },
  rokcore: { name: 'Stone Shell', effect: 'Raises a shell that follows you and stops enemy shots until it breaks or 6 s pass. It deals no damage.' },
  cyclonius: { name: 'Dust Devil', effect: 'Releases a whirl that drifts at the foe and shoves them. Shots that hit it can break it.' },
  fiara: { name: 'Ember Flutter', effect: 'Releases a fluttering ember that chases the foe and bursts on them. A shot pops it early for less; a Water hero\'s shot puts it out. Costs a little health.' },
  treenoc: { name: 'Gnarlroot', effect: `Plants a sapling that whips a foe nearby and roots them on repeat hits. ${TRAP_FIRE} burns it down.` },
  [MOTE_SWARM_OWNER]: { name: MOTE_SWARM_NAME, effect: MOTE_SWARM_EFFECT },
};

/** Run Away (a ranged hero) and Run Towards (a melee hero), FUN-DESIGN 2.29: display strings only, the sim never reads them. */
export const RUN_AWAY_NAME = 'Run Away';
export const RUN_TOWARDS_NAME = 'Run Towards';
export const RUN_AWAY_DESCRIPTION = "Runs away from the foe for 3 s, still facing it. Move to stop early. Ready 5 s after it ends. If ready and not rooted, press while stunned to break free, but not from a Super's stun. A stun mid-run spends it. Let go of Guard to break free.";
export const RUN_TOWARDS_DESCRIPTION = "Runs at the foe for 3 s and sticks to it. Move to stop early. Ready 5 s after it ends. If ready and not rooted, press while stunned to break free, but not from a Super's stun. A stun mid-run spends it. Let go of Guard to break free.";
