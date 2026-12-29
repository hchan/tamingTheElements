/**
 * The Arcade numbers table (FUN-DESIGN 2.13, WP-arcade-numbers): Arcade-only per-race life and damage, and Arcade
 * cooldown overrides. Sim data like src/core/data/arcade.ts (changing a value bumps SIM_VERSION); Classic never reads
 * an Arcade value (`cooldownTicksFor` hands Classic the legacy cooldown).
 */
import { SNAG_ABILITY, SNAG_COOLDOWN_TICKS } from '../data/arcade';
import type { AbilityDef } from '../data/types';

/**
 * Arcade numbers (FUN-DESIGN 2.13, WP-arcade-numbers): per race `[hpPm, damagePm]`: Arcade max HP in pm of the Classic
 * max health (floored at spawn) and the damage of its ability hits in pm (after the weather and before the combo scale;
 * the shared super is not scaled). Integers only; Classic never reads them. It lives here, under src/core/sim, and
 * not in data/arcade.ts: only the sim reads it, so it ships in the lazily loaded sim chunk, not the menu's core chunk.
 *
 * How they were set: every race starts at 4000 / 1000 (rounds of 40-50 s instead of about 12), then the Arcade round
 * robin (66 pairings x 8 seeds, Normal AI with a personality drawn per match) moved each race's "power" by
 * `(0.5 / winRate) ^ 0.6-0.8` per pass, split evenly between life and damage (sqrt each), so every race keeps the same
 * life-to-damage ratio of about 4 (`hpPm / damagePm`) and round length stays the same for every pairing. Win rates
 * before and after: docs/BALANCE.md "Arcade numbers". The rationale per race is the kit the AI can use, not a design
 * opinion: a high number is a weak kit, a low one a strong kit.
 */
export type ArcadeRaceNumbers = readonly [hpPm: number, damagePm: number];
/** Races outside the table (the dummy): the plain base life x4 and legacy damage. */
export const ARCADE_RACE_DEFAULT: ArcadeRaceNumbers = [4000, 1000];
export const ARCADE_RACE_NUMBERS: Readonly<Record<string, ArcadeRaceNumbers>> = {
  // Not a pick: the World Tour's final boss, alone against three heroes (FUN-DESIGN 2.18). 775 pm of its Classic 1000
  // life (775 HP at the Tour's 0 XP; 580 until SIM_VERSION 131 and 4000 before 25), legacy damage. Set with
  // tools/sim/boss-probe.ts so Normal AI heroes win about 47% (Easy 20%, Hard 94%; 96 matches each, main v130).
  'eternal-void': [775, 1000],
  // Ice Shock melee plus a 10 s fan: has to close in through fire. Re-fit in SIM_VERSION 27 (Snag replaced Shards of Ice; was [6140, 1420]) and in 30 (was [6300, 1560]: 86-88% Arcade win rate, now 60%; 6000/1250 -> 5800/1200 in 31).
  curomo: [7172, 1243], // SIM_VERSION 127 (was 6233; 1v1 life retune after the v126 push-apart, team life kept); SIM_VERSION 120 (was 5880/777; 1v1 life retune, team life kept); Re-fit in SIM_VERSION 114 (was [5420, 1243]; 35.9% 1v1, 33.2% 2v2: +8.5% life at every size)
  // Tornado stun into Wind Cone is the natural combo; near the legacy power. Re-fit in SIM_VERSION 31 (was [4490, 1010]); life 4800 -> 5000 in 37.
  cyclonius: [4896, 1072], // SIM_VERSION 120 (was 5264/905; 1v1 life retune, team life kept); SIM_VERSION 118 (was [5600, 1072]; 66.6% 1v1 after v117: -6% life, 2v2 810 -> 905 keeps team life); Re-fit in SIM_VERSION 111 (was [5600, 1100]; damage -2.5%)
  // Hurricane halves each hit and Fade only defends: one of the weakest kits (24% before). Snag replaced Fade; re-fit in SIM_VERSION 27 (was [6360, 1840]). Re-fit in SIM_VERSION 31 (was [5300, 1530]).
  echo: [8269, 1600], // SIM_VERSION 120 (was 7800/651; 1v1 life retune, team life kept); SIM_VERSION 118 (was [7464, 1600]; 38.6% 1v1 after v117, +4.5% life, 2v2 680 -> 651 keeps team life); Re-fit in SIM_VERSION 112 (was [7250, 1600]; life +3%, 2v2 700 -> 680 keeps team life); 108 (was [6750, 1600]; v104 stun shift)
  // Fireball starts at 0.25x and Fire Heal is a 40 s heal. Damage 1750 -> 1450 in SIM_VERSION 27 (the Snag heroes' lines fed her wins). Re-fit in SIM_VERSION 31 (was [5140, 1450]). Ranged since SIM_VERSION 69 (roster WP 0.4: no Charge, weather charge by casting): 50.0%, numbers kept. Re-fit in SIM_VERSION 99 (was [4210, 1373]; stun-immunity retune after v98).
  fiara: [4235, 1470], // Re-fit in SIM_VERSION 114 (was [4508, 1470]; 61.1% 1v1, -6.1% life, 2v2 682 -> 726 keeps team life)
  // Slime Blast 10 per 1.5 s, the lowest sustained damage in data.json. Life 6180 -> 6400 in SIM_VERSION 27. Re-fit in SIM_VERSION 69 (was [5000, 1420]: 38.6% once four heroes changed style in roster WP 0.4).
  ishimi: [5668, 1535], // SIM_VERSION 120 (was 5400/765; 1v1 life retune, team life kept); a 1.5x mid-size (data/size.ts) adds x1.225 life and x1.06 damage on top: 6400 / 1550 before size (5400 / 1480 was 62.5% in the Arcade tournament)
  // Crimson Fire is fast and wide: strong. Life 3320 -> 3500 in SIM_VERSION 27, 3500 -> 3900 in 36, 3900 -> 4000 in 37.
  lavax: [3680, 848], // Re-fit in SIM_VERSION 108 (was [4000, 870]; v104 stun shift); damage 870 -> 848 in SIM_VERSION 111
  // Icicles every 15 ticks plus the Ice Blast slow: strong. Re-fit in SIM_VERSION 31 (was [3370, 930]). Ranged since SIM_VERSION 69 (roster WP 0.4): 50.0%, numbers kept.
  morblass: [3600, 1092], // SIM_VERSION 120: -8% life tried (3313/915) moved it only -0.8 pp, reverted to v119; SIM_VERSION 118 (was [4080, 1092]; 67.9% 1v1 after v117: -11.8% life, 2v2 810 -> 842 keeps team life); Re-fit in SIM_VERSION 111 (was [4080, 1120]; damage -2.5%)
  // Ground Shock 25 per 3 s melee; Adrenaline helps it close (9% before, the weakest). Life 5870 -> 5300 in SIM_VERSION 27. Re-fit in SIM_VERSION 99 (was [4600, 1442]; stun-immunity retune after v98).
  pax: [4953, 1364], // SIM_VERSION 127 (was 5380; 1v1 life retune after the v126 push-apart, team life kept); SIM_VERSION 120 (was 4677/628; 1v1 life retune, team life kept); Re-fit in SIM_VERSION 112 (was [4540, 1364]; life +3%, 2v2 647 -> 628 keeps team life); 108 (was [4351, 1364]; v104 stun shift)
  // Rock Armour takes 75% off and Rock Pellet fires every 20 ticks: the strongest kit (87% before). Life 2470 -> 2600 in SIM_VERSION 37. Ranged since SIM_VERSION 69 (roster WP 0.4): 51.7%, numbers kept. Re-fit in SIM_VERSION 99 (was [1850, 640]; stun-immunity retune after v98).
  rokcore: [1787, 674], // SIM_VERSION 120 (was 1881/767; 1v1 life retune, team life kept); SIM_VERSION 118 (was [1949, 674]; 62.0% 1v1 after v117, -3.5% life, 2v2 740 -> 767 keeps team life); a 2x giant (data/size.ts) adds x1.45 life and x1.12 damage on top: 2600 / 690 before giants
  // Fire Blast 40 per 30 ticks (67/s) plus Translucent Flame: strong. Arcade falloff since SIM_VERSION 71 (FUN-DESIGN 2.27): full damage to about 257 px, 45% past about 600 px. Re-fit in SIM_VERSION 99 (was [2860, 724]; stun-immunity retune after v98).
  sindarosa: [2708, 760], // SIM_VERSION 118 (was [2806, 760]; 62.0% 1v1 after v117, -3.5% life, 2v2 785 -> 813 keeps team life); Re-fit in SIM_VERSION 114 (was [3001, 760]; 63.0% 1v1, abyssor-led 2v2 66.8%: -6.5% life at every size)
  // Snag (30 damage, 20-tick stun) replaced Entangling Vines and Strangling Branches is melee: weak in the AI's hands. Re-fit in SIM_VERSION 27 (was [8470, 1640]). Life 6050 -> 6215 in SIM_VERSION 86 (2v2 factor 714 -> 695 keeps its 2v2 and 3v3 life bit-identical). Re-fit in SIM_VERSION 99 (was [6215, 1180]; stun-immunity retune after v98).
  treenoc: [6987, 1253], // SIM_VERSION 185 (was 6789; +2.9% 1v1 life, team life kept: the computer-play change left him at 39.2% in 1v1, 42.5% after on his own pairings); SIM_VERSION 127 (was 6282; 1v1 life retune after the v126 push-apart, team life kept); SIM_VERSION 120 (was 6540/733; -3.9% life, team life kept; 6083/788 overshot to .427 in M1); Re-fit in SIM_VERSION 114 (was [6540, 1139]; 38.3% 1v1, +10% damage, not supers); SIM_VERSION 108 (was [5998, 1139]; v104 stun shift)
  // Snag replaced Sonar Blast (67/s), leaving Steal Health: life 3490 -> 7900, damage 800 -> 1400 in SIM_VERSION 27. Re-fit in SIM_VERSION 31 (was [7900, 1400]). Melee since SIM_VERSION 69 (roster WP 0.4: Charge, weather charge by walking): re-fit (was [7950, 1355], 57.4%). Life 7575 -> 7365 in SIM_VERSION 86 (2v2 factor 632 -> 650 keeps its 2v2 and 3v3 life bit-identical). Re-fit in SIM_VERSION 99 (was [7365, 1291]; stun-immunity retune after v98).
  wispera: [8347, 1198], // SIM_VERSION 127 (was 8028; 1v1 life retune after the v126 push-apart, team life kept); SIM_VERSION 120 (was 7041/658; 1v1 life retune, team life kept); Re-fit in SIM_VERSION 112 (was [6833, 1198]; life +3.04%, 2v2 710 -> 689 keeps team life 4851)
  // Roster-24 batch 1 (SIM_VERSION 72), fitted with tools/sim/low-races/mat.sh.
  kindrel: [8011, 1537], // SIM_VERSION 127 (was 7487; 1v1 life retune after the v126 push-apart, team life kept); SIM_VERSION 120 (was 6680/770; 1v1 life retune, team life kept); R2 round 3: 39% 1v1 at 6426 (life +4%, 2v2 800 -> 770); // SIM_VERSION 118 (was [6120, 1537]; 37.5% 1v1, 28.3% 2v2 after v117, +5% life, 2v2 730 -> 800)
  nykra: [7502, 1215], // SIM_VERSION 127 (was 6250; 1v1 life retune after the v126 push-apart, team life kept); SIM_VERSION 120 (was 5788/595; 1v1 life retune, team life kept); SIM_VERSION 118 (was [5435, 1215]; 35.1% 1v1 after v117, +6.5% life, 2v2 692 -> 595)
  quarrak: [3872, 760], // SIM_VERSION 192 (was 3796; 39.8% 1v1, +2% life, 2v2 612 -> 600 keeps team life); SIM_VERSION 120 (was 3515/675; 1v1 life retune, team life kept); Re-fit in SIM_VERSION 110 (was [3365, 760]; team life 2271 -> 2372 with 2v2 675 kept)
  hyalia: [6969, 2108], // SIM_VERSION 120 (was 7334/613; 1v1 life retune, team life kept); SIM_VERSION 118 (was [7600, 2108]; 62.4% 1v1, 64.4% 2v2 after v117, -3.5% life, 2v2 650 -> 613)
  // Roster-24 batch 2 (SIM_VERSION 73), provisional until fitted with tools/sim/low-races/mat.sh.
  brazgor: [5348, 850], // SIM_VERSION 127 (was 5942; 1v1 life retune after the v126 push-apart, team life kept); SIM_VERSION 120 (was 5600/400; 1v1 life retune, team life kept); SIM_VERSION 118 (was [4151, 727]; 16.8% 1v1 after v117: +35% life, +17% damage, 2v2 570 -> 400); SIM_VERSION 115 (was [4030, 727]; +3.0% life at every size); re-fit in SIM_VERSION 113 (was [4478, 727]; -10% life); SIM_VERSION 110 (was [4688, 727])
  glimmaw: [6335, 2027], // SIM_VERSION 127 (was 7200; 1v1 life retune after the v126 push-apart, team life kept); SIM_VERSION 118 (was [7531, 2027]; 65.8% 1v1 and 2v2 after v117, -4.4% life, 2v2 670 -> 617)
  durrok: [6528, 1058], // SIM_VERSION 127 (was 5532; 1v1 life retune after the v126 push-apart, team life kept); SIM_VERSION 120 (was 4892/630; 1v1 life retune, team life kept); Re-fit in SIM_VERSION 110 (was [4689, 1058]; 2v2 675 -> 647 keeps team life)
  zephra: [6100, 2423], // R2 round 3: 63% 1v1 at 6300 (life -3.2%, 2v2 889 -> 918); // R2 round 2: 65% at 6509, life -3.2% (2v2 860 -> 889 keeps team life); SIM_VERSION 118 (was [6745, 2423]; 62.4% 1v1 after v117, -3.5% life, 2v2 830 -> 860 keeps team life)
  // Roster-24 batch 3 (SIM_VERSION 74), provisional until fitted with tools/sim/low-races/mat.sh.
  ouroth: [7298, 1264], // SIM_VERSION 189 (was 7600; 60.6% 1v1 once the computer uses every move, -3.9% life, 2v2 483 -> 503 keeps team life); SIM_VERSION 127 (was 7312; 1v1 life retune after the v126 push-apart, team life kept); SIM_VERSION 120 (was 6650/552; 1v1 life retune, team life kept); R2 round 3: 40% 1v1 at 6423 (life +3.5%, 2v2 572 -> 552); // SIM_VERSION 118 (was [6031, 1264]; 35.3% 1v1 after v117, +6.5% life, 2v2 628 -> 572); Re-fit in SIM_VERSION 113 (was [6419, 1264]; 64.0% 1v1, -6% life, 2v2 590 -> 628 keeps team life)
  abyssor: [6109, 1020], // SIM_VERSION 127 (was 5707; 1v1 life retune after the v126 push-apart, team life kept);
  vortigal: [6860, 1476], // SIM_VERSION 127 (was 6598; 1v1 life retune after the v126 push-apart, team life kept); SIM_VERSION 120 (was 6110/650; 1v1 life retune, team life kept)
  umbrel: [8296, 2032],
};

/**
 * Tag team life (FUN-DESIGN 2.13, WP-arcade-2v2-tune): in a 2v2 roster a hero's life is its 1v1 `hpPm` times
 * ARCADE_2V2_LIFE_PM[race] per mille (ARCADE_2V2_LIFE_DEFAULT_PM for a race not in the table), since a team has two life
 * bars and a bench heal to get through. A 1v1 roster is untouched (exact). Team size 2 also multiplies by
 * `ARCADE_2V2_LIFE_SCALE_PM` (SIM_VERSION 78); 3v3 uses the table as is.
 */
export const ARCADE_2V2_LIFE_DEFAULT_PM = 600;
/**
 * 2v2 round-length scale (SIM_VERSION 78), per mille, on top of `ARCADE_2V2_LIFE_PM` for team size 2 only: the nightly
 * fun gate wants a 2v2 round median of 50-85 s; v77 measured 44.3 s, 1300 gives 62.2 s (8 seeds, legacy 12).
 * 3v3 uses the table as is (65 s already; 1300 would give 101 s and 29% time-overs). Life only: supers and guard drain
 * are unchanged.
 */
export const ARCADE_2V2_LIFE_SCALE_PM = 1300;
/**
 * 3v3 per-race life adjustment (SIM_VERSION 135), per mille, on top of `ARCADE_2V2_LIFE_PM` for team size 3 only (a race
 * not listed keeps 1000). 2v2 and 1v1 never read it. It narrows the 3v3 race spread (fun:gates, 16 seeds, .290-.761 at
 * SIM_VERSION 132) without touching the 2v2 table or scaling every 3v3 hero (a flat x1.3 gave a 100.8 s median).
 * The 3v3 tournament's line-ups are eight fixed trios (a hero, and the ones 8 and 16 places on in the roster), so a row
 * also moves the rates of the two heroes who share its trio. SIM_VERSION 192 re-fit these factors against that run
 * (every row but fiara's and vortigal's moved; docs/BALANCE.md "3v3 re-fit"). The brazgor, echo, ishimi, quarrak and
 * vortigal rows also offset that version's 2v2 life re-fit, so compare 3v3 life, not factors, with version 191.
 */
export const ARCADE_3V3_LIFE_ADJ_PM: Readonly<Record<string, number>> = {
  fiara: 1120,
  pax: 1048,
  lavax: 1218,
  wispera: 1035,
  sindarosa: 884,
  curomo: 958,
  ishimi: 1070,
  brazgor: 1052,
  vortigal: 957,
  echo: 1012,
  quarrak: 1010,
  rokcore: 898,
  cyclonius: 850,
  glimmaw: 850,
  treenoc: 1050,
  durrok: 1050,
  nykra: 1150,
  abyssor: 1150,
  hyalia: 988,
  umbrel: 988,
  morblass: 1015,
};
export const ARCADE_2V2_LIFE_PM: Readonly<Record<string, number>> = {
  curomo: 637, // SIM_VERSION 127 (was 733; 1v1 life retune, team life kept); SIM_VERSION 120 (was 777; 1v1 life retune, team life kept); 700 before SIM_VERSION 118 (2v2 32.6%); 740 before SIM_VERSION 101
  cyclonius: 973, // SIM_VERSION 120 (was 905; 1v1 life retune, team life kept); SIM_VERSION 118 (was 810; 1v1 life cut, 2v2 33.7% at 862); 770 before SIM_VERSION 86
  echo: 637, // SIM_VERSION 192 (was 614; 2v2 life re-fit for the faster Run and its stun break, 3v3 life re-fit after it, in ARCADE_3V3_LIFE_ADJ_PM); SIM_VERSION 120 (was 651; 1v1 life retune, team life kept); 680 before SIM_VERSION 118 (1v1 life +4.5%, team life kept); 700 before SIM_VERSION 112 (1v1 life +3%, team life unchanged); 661 before SIM_VERSION 109; 710 before SIM_VERSION 108 (1v1 life re-fit, team life unchanged); 680 before SIM_VERSION 101; 650 before SIM_VERSION 100
  fiara: 639, // 726 before SIM_VERSION 118 (2v2 67.9%); 682 before SIM_VERSION 114 (1v1 life cut, team life 3074 kept); 730 before SIM_VERSION 109; 700 before SIM_VERSION 69 (roster WP 0.4: ranged, so a fiara + sindarosa team is all ranged); 760 before SIM_VERSION 86
  ishimi: 697, // SIM_VERSION 192 (was 729; 2v2 life re-fit for the faster Run and its stun break, 3v3 life re-fit after it, in ARCADE_3V3_LIFE_ADJ_PM); SIM_VERSION 120 (was 765; 1v1 life retune, team life kept); round 3: 37% 2v2; // 630 before SIM_VERSION 118 (2v2 21.7%); 670 before SIM_VERSION 101; 720 before SIM_VERSION 86
  lavax: 780, // SIM_VERSION 132 (was 826; 2v2 life re-fit after the v124 stun retune and v126 push-apart, 16 seeds);  // 874 before SIM_VERSION 118 (2v2 60.9%); 804 before SIM_VERSION 108 (1v1 life re-fit, team life unchanged)
  morblass: 960, // SIM_VERSION 132 (was 842; 2v2 life re-fit after the v124 stun retune and v126 push-apart, 16 seeds);  // SIM_VERSION 120: 915 tried and reverted with its life (v119 value); SIM_VERSION 118 (was 810; 1v1 life cut, team life kept, 38% 2v2 at 817); 865 before SIM_VERSION 109; 881 before SIM_VERSION 69 (roster WP 0.4); 920 before SIM_VERSION 86
  pax: 580, // SIM_VERSION 132 (was 593; 2v2 life re-fit after the v124 stun retune and v126 push-apart, 16 seeds);  // SIM_VERSION 127 (was 546; 1v1 life retune, team life kept); SIM_VERSION 120 (was 628; 1v1 life retune, team life kept); 647 before SIM_VERSION 112 (1v1 life +3%, team life unchanged); 675 before SIM_VERSION 108 (1v1 life re-fit, team life unchanged); 660 before SIM_VERSION 100
  rokcore: 807, // SIM_VERSION 120 (was 767; 1v1 life retune, team life kept); 740 before SIM_VERSION 118 (1v1 life cut, team life kept); 670 before SIM_VERSION 69 (roster WP 0.4)
  sindarosa: 838, // round 3: 37% 2v2; // 785 before SIM_VERSION 118 (1v1 life cut, team life kept); 830 before SIM_VERSION 106; 800 before SIM_VERSION 101
  treenoc: 686, // SIM_VERSION 185 (was 706; 1v1 life retune, team life kept: 6987 x 686 = 4793); SIM_VERSION 127 (was 763; 1v1 life retune, team life kept); SIM_VERSION 120 (was 733; 6282 x 763 = 4793 exactly); 695 before SIM_VERSION 118 (2v2 39.7%); 720 before SIM_VERSION 116 (2v2/3v3 only: takes back the team-mode side of the v114 +10% damage); 785 before SIM_VERSION 108 (1v1 life re-fit, team life unchanged); 695 before SIM_VERSION 101; 714 before SIM_VERSION 86
  wispera: 570, // SIM_VERSION 132 (was 555; 2v2 life re-fit after the v124 stun retune and v126 push-apart, 16 seeds);  // SIM_VERSION 127 (was 577; 1v1 life retune, team life kept); SIM_VERSION 120 (was 658; 1v1 life retune, team life kept); 689 before SIM_VERSION 118 (2v2 60.3%); 710 before SIM_VERSION 112 (1v1 life +3.04%, team life unchanged); 690 before SIM_VERSION 101; 650 before SIM_VERSION 100; 632 before SIM_VERSION 86
  hyalia: 645, // SIM_VERSION 120 (was 613; 1v1 life retune, team life kept); 650 before SIM_VERSION 118 (2v2 64.4%)
  quarrak: 600, // SIM_VERSION 192 (was 640; 2v2 life cut for the faster Run and its stun break, 3v3 life re-fit after it, in ARCADE_3V3_LIFE_ADJ_PM; 612 until the same version's +2% 1v1 life, team life kept); SIM_VERSION 132 (was 625; 2v2 life re-fit after the v124 stun retune and v126 push-apart, 16 seeds);  // SIM_VERSION 120 (was 675; 1v1 life retune, team life kept); 725 before SIM_VERSION 102
  kindrel: 660, // SIM_VERSION 132 (was 642; 2v2 life re-fit after the v124 stun retune and v126 push-apart, 16 seeds);  // SIM_VERSION 127 (was 687; 1v1 life retune, team life kept); SIM_VERSION 120 (was 770; 1v1 life retune, team life kept); 730 before SIM_VERSION 118 (2v2 28.3%); 710 before SIM_VERSION 116 (kindrel-led 2v2 was the lowest entry); 755 before SIM_VERSION 103; 725 before 102; 650 before SIM_VERSION 90 (the lighter Ember Bite chain: 37.1% in 2v2 at 650, 59.7% at 780)
  nykra: 459, // SIM_VERSION 127 (was 551; 1v1 life retune, team life kept); SIM_VERSION 120 (was 595; 1v1 life retune, team life kept); 692 before SIM_VERSION 118 (1v1 life +6.5%, 2v2 62.5%); 655 before SIM_VERSION 109; 740 before SIM_VERSION 102
  brazgor: 405, // SIM_VERSION 192 (was 419; 2v2 life re-fit for the faster Run and its stun break, 3v3 life re-fit after it, in ARCADE_3V3_LIFE_ADJ_PM); SIM_VERSION 127 (was 377; 1v1 life retune, team life kept); SIM_VERSION 120 (was 400; 1v1 life retune, team life kept); SIM_VERSION 118 (was 570; 1v1 life +35%, team life 2912 at 2v2 after 520/570 rounds); 513 before SIM_VERSION 113; 490 before SIM_VERSION 110; 460 before SIM_VERSION 102
  glimmaw: 650, // SIM_VERSION 132 (was 682; 2v2 life re-fit after the v124 stun retune and v126 push-apart, 16 seeds);  // SIM_VERSION 127 (was 600; 1v1 life retune, team life kept); round 3: 60% 2v2; // 670 before SIM_VERSION 118 (2v2 68.2%, team life -8%)
  durrok: 490, // SIM_VERSION 132 (was 472; 2v2 life re-fit after the v124 stun retune and v126 push-apart, 16 seeds);  // SIM_VERSION 127 (was 557; 1v1 life retune, team life kept); SIM_VERSION 120 (was 630; 1v1 life retune, team life kept); round 3: 41% 2v2; // round 2: 59.8% 2v2 at 647; // 675 before SIM_VERSION 110; 625 before SIM_VERSION 109; 590 before SIM_VERSION 102
  zephra: 918, // 830 before SIM_VERSION 118 (1v1 life cut, team life kept); 760 before SIM_VERSION 102
  ouroth: 503, // SIM_VERSION 189 (was 483; 1v1 life cut, team life kept); SIM_VERSION 127 (was 502; 1v1 life retune, team life kept); SIM_VERSION 120 (was 552; 1v1 life retune, team life kept); 628 before SIM_VERSION 118 (1v1 life +6.5%); 590 before SIM_VERSION 113 (1v1 life cut, team life kept)
  abyssor: 420, // SIM_VERSION 132 (was 453; 2v2 life re-fit after the v124 stun retune and v126 push-apart, 16 seeds);  // SIM_VERSION 127 (was 485; 1v1 life retune, team life kept); round 2: 63% 2v2 at 510; // 560 before SIM_VERSION 118 (2v2 65.2%); 590 before SIM_VERSION 115 (abyssor-led 2v2 63.0%); 550 before SIM_VERSION 106; 475 before SIM_VERSION 103; 430 before 102
  vortigal: 605, // SIM_VERSION 192 (was 579; 2v2 life re-fit for the faster Run and its stun break, 3v3 life kept); SIM_VERSION 127 (was 602; 1v1 life retune, team life kept); SIM_VERSION 120 (was 650; 1v1 life retune, team life kept); 740 before SIM_VERSION 102; 665 before SIM_VERSION 94 (41.6% in 2v2)
  umbrel: 720, // SIM_VERSION 132 (was 660; 2v2 life re-fit after the v124 stun retune and v126 push-apart, 16 seeds); 
};
/**
 * Race life `hpPm` of `slug` for a roster of `size` heroes. A hero below 1x (data/size.ts SIZE_MIN..99) then gets
 * `sizeLifePm(size)` on top of this at spawn: linear below 1000 pm (x0.82 at size 60, x0.775 at SIZE_MIN), so a small
 * hero's `hpPm` must be fitted with that factor in mind.
 */
export function arcadeLifePm(hpPm: number, size: number, slug: string): number {
  if (size < 2) return hpPm;
  const team = Math.floor((hpPm * (ARCADE_2V2_LIFE_PM[slug] ?? ARCADE_2V2_LIFE_DEFAULT_PM)) / 1000);
  if (size === 2) return Math.floor((team * ARCADE_2V2_LIFE_SCALE_PM) / 1000);
  return size === 3 ? Math.floor((team * (ARCADE_3V3_LIFE_ADJ_PM[slug] ?? 1000)) / 1000) : team;
}

/**
 * Per-hero super damage pm (Arcade only; every other hero keeps the shared 1000, a super never takes `damagePm`).
 * Why morblass: 1v1 win rate .63 after SIM_VERSION 120, and life and `damagePm` are weak levers for it; its unscaled
 * Hailstorm wave is about half of its damage, so scaling the super is the direct lever. SIM_VERSION 122: 800
 * (MEASUREMENT: 900 two-block mean .572, 2v2 morblass-led .429; 800 two-block mean .538 (seed 1 .576, seed 41 .500),
 * 2v2 morblass-led .424; no other hero outside .40-.60, cross seed 1 .480, stalemates 5).
 * SIM_VERSION 189: 750, because the computer opponent now lands more hits (MEASUREMENT, 64 seeds, 1v1: 800 .603, 750 .579).
 */
export const ARCADE_SUPER_PM: Readonly<Record<string, number>> = { morblass: 750 };

/** Super damage pm of `slug`: its ARCADE_SUPER_PM row, else 1000. */
export function arcadeSuperPm(slug: string): number {
  return ARCADE_SUPER_PM[slug] ?? 1000;
}

/** The Arcade numbers of race `slug`: its ARCADE_RACE_NUMBERS row, else ARCADE_RACE_DEFAULT. */
export function arcadeRaceNumbers(slug: string): ArcadeRaceNumbers {
  return ARCADE_RACE_NUMBERS[slug] ?? ARCADE_RACE_DEFAULT;
}

/**
 * Arcade cooldown overrides in game ticks, by ability slug (FUN-DESIGN 2.13, WP-arcade-numbers); every other ability
 * keeps its legacy cooldown. Two pairs fired at the same cadence along the start row, so every shot met the other's
 * in a clash that destroyed both and the match stood still (every round-robin stalemate was in these pairs): Fireball
 * and Fire Blast (both 30 ticks, fire against fire) and Crimson Fire against Rock Pellet (both 20). A few ticks off
 * the cadence lets one shot in a few through. Entangling Vines is the Snag throw in Arcade (FUN-DESIGN 2.20).
 */
export const ARCADE_COOLDOWN_TICKS: Readonly<Partial<Record<string, number>>> = {
  fireball: 26, // 30 in Classic: off Fire Blast's 30
  'hurl-rock': 90, // 25 in Classic: Quarrak's sustained zoning, 500 ms is a pellet stream (roster-24 B1)
  'crimson-fire': 18, // 20 in Classic: off Rock Pellet's 20
  [SNAG_ABILITY]: SNAG_COOLDOWN_TICKS, // Snag (WP-snag)
  tornado: 350, // SIM_VERSION 117: a rarer stun (300 in Classic)
  'ice-blast': 350, // SIM_VERSION 117: a rarer freeze
  'wyrm-coil': 175, // SIM_VERSION 117: a rarer hold
};

/** The cooldown `def` books: its Arcade override in Arcade, else (and always in Classic) the legacy `cooldownTicks`. */
export function cooldownTicksFor(def: AbilityDef, arcade: boolean): number {
  return arcade ? (ARCADE_COOLDOWN_TICKS[def.id] ?? def.cooldownTicks) : def.cooldownTicks;
}

/**
 * Fire Blast falloff (FUN-DESIGN 2.27, Arcade only): the blast grows FIRE_BLAST_GROW_PX per axis per tick (centred) for
 * its first FIRE_BLAST_GROW_TICKS steps, keeps full damage for FIRE_BLAST_FULL_TICKS steps, then loses
 * FIRE_BLAST_DECAY_PM per tick down to FIRE_BLAST_FLOOR_PM. Integers only (DETERMINISM.md).
 */
export const FIRE_BLAST_ABILITY = 'fire-blast';
export const FIRE_BLAST_FULL_TICKS = 20;
export const FIRE_BLAST_DECAY_PM = 10;
export const FIRE_BLAST_FLOOR_PM = 450;
export const FIRE_BLAST_GROW_TICKS = 20;
export const FIRE_BLAST_GROW_PX = 2;
/** View only: the sprite alpha at the damage floor (1000 at full damage). */
export const FIRE_BLAST_ALPHA_FLOOR_PM = 350;

/** Fire Blast damage in pm of its spawn damage after `age` projectile steps (1000 up to FIRE_BLAST_FULL_TICKS). */
export function fireBlastFadePm(age: number): number {
  return falloffPm(FIRE_BLAST_FALLOFF_SPEC, age);
}

/** A distance falloff: full damage for `fullTicks` steps, then `decayPm` less per step down to `floorPm`. */
export interface FalloffSpec {
  readonly fullTicks: number;
  readonly decayPm: number;
  readonly floorPm: number;
}

const FIRE_BLAST_FALLOFF_SPEC: FalloffSpec = { fullTicks: FIRE_BLAST_FULL_TICKS, decayPm: FIRE_BLAST_DECAY_PM, floorPm: FIRE_BLAST_FLOOR_PM };

/** Damage in pm of spawn damage after `age` projectile steps under `spec` (1000 up to fullTicks). Integer math only. */
export function falloffPm(spec: FalloffSpec, age: number): number {
  if (age <= spec.fullTicks) return 1000;
  return Math.max(spec.floorPm, 1000 - spec.decayPm * (age - spec.fullTicks));
}

/**
 * Dark flag (no SIM_VERSION bump while false): per-ability-slug falloff table applied in Arcade by projectile.ts. Fire Blast
 * keeps its own growth and fade (fireBlastFadePm); Sonar and Fireball are untouched. One example entry.
 */
export const PROJECTILE_FALLOFF_ENABLED = false;
export const PROJECTILE_FALLOFF: Readonly<Record<string, FalloffSpec>> = {
  icicles: { fullTicks: 30, decayPm: 10, floorPm: 500 },
};

/** View only: sprite alpha in pm for a Fire Blast holding `hp` of its `base` damage (clash cuts fade it too). */
export function fireBlastAlphaPm(hp: number, base: number): number {
  const ratio = base > 0 ? Math.min(1000, Math.floor((hp * 1000) / base)) : 1000;
  const t = Math.max(0, ratio - FIRE_BLAST_FLOOR_PM);
  return FIRE_BLAST_ALPHA_FLOOR_PM + Math.floor(((1000 - FIRE_BLAST_ALPHA_FLOOR_PM) * t) / (1000 - FIRE_BLAST_FLOOR_PM));
}

/** View only: sprite alpha in pm for a table-falloff projectile holding `hp` of its `base` damage; the share runs spec.floorPm..1000 onto the alpha floor..1000. */
export function falloffAlphaPm(hp: number, base: number, spec: FalloffSpec): number {
  const ratio = base > 0 ? Math.min(1000, Math.floor((hp * 1000) / base)) : 1000;
  const span = 1000 - spec.floorPm;
  if (span <= 0) return 1000;
  const t = Math.max(0, ratio - spec.floorPm);
  return FIRE_BLAST_ALPHA_FLOOR_PM + Math.floor(((1000 - FIRE_BLAST_ALPHA_FLOOR_PM) * t) / span);
}

/**
 * Stage terrain rows (FUN-DESIGN 2.15, WP-arcade-terrain), all integers in per mille unless named. A hero of the stage's
 * own element standing on a patch (its centre inside): fire deals TERRAIN_FIRE_PM damage, water heals
 * TERRAIN_WATER_HEAL_PM of max HP every TERRAIN_WATER_EVERY game ticks (10 pm is 1 HP at the 100 HP reference), air moves
 * at TERRAIN_AIR_PM speed (not stacked with a dash: the dash sets its own, larger speed). Earth patches are rocks for the
 * other elements. TERRAIN_CAP_PM caps the total damage modifier of the element chart, weather and terrain together
 * (against the plain hit) and the speed modifier. A swap lands TERRAIN_TELEGRAPH_TICKS after the cast.
 */
export const TERRAIN_FIRE_PM = 2000;
export const TERRAIN_WATER_HEAL_PM = 10;
export const TERRAIN_WATER_EVERY = 50;
export const TERRAIN_AIR_PM = 2000;
export const TERRAIN_CAP_PM = 2500;
export const TERRAIN_TELEGRAPH_TICKS = 30;
/**
 * Slice B of archon-terrain-rules, built DARK: while TERRAIN_SLOW_ENABLED is false nothing changes. When on, a hero of
 * another element whose centre is on a water or air patch moves at TERRAIN_SLOW_PM speed (estimate, not measured).
 */
export const TERRAIN_SLOW_ENABLED = false;
/** Per-element halves of the slow, so water and air can ship separately (both dark; they replace TERRAIN_SLOW_ENABLED as the default of terrainSpeedPm, which is kept for tests). */
export const TERRAIN_WATER_SLOW_ENABLED = false;
export const TERRAIN_AIR_SLOW_ENABLED = false;
export const TERRAIN_SLOW_PM = 700;
/**
 * Slice C (fire half) of archon-terrain-rules, LIVE since SIM_VERSION 164 (false goes dark again). When
 * on, a hero of another element whose centre is on a fire patch in the fight gets the existing burning over-time status
 * (applyOt, burn rules unchanged; re-applied only once it is gone, so it never stacks from the patch).
 */
export const TERRAIN_FIRE_BURN_ENABLED = true;
/**
 * Patch layout: 3 to 5 patches (TERRAIN_COUNT_MIN + int(TERRAIN_COUNT_SPAN)), sides TERRAIN_SIDE_MIN + k * TERRAIN_SIDE_STEP
 * for k below TERRAIN_SIDE_STEPS, every patch at least one hero (TERRAIN_GAP) from the walls, from each other and from
 * every hero, spawn and projectile; TERRAIN_TRIES draws per patch (pair). The centre patch goes first, and a layout
 * below the minimum count is drawn again (TERRAIN_DRAWS times).
 */
export const TERRAIN_COUNT_MIN = 3;
export const TERRAIN_COUNT_SPAN = 3;
export const TERRAIN_SIDE_MIN = 80;
export const TERRAIN_SIDE_STEP = 20;
export const TERRAIN_SIDE_STEPS = 5;
export const TERRAIN_GAP = 80;
export const TERRAIN_TRIES = 64;
export const TERRAIN_DRAWS = 8;
/**
 * Siren stand-still (slice B of archon-special-piece-behaviours), built DARK: while STILL_CAST_ENABLED is false nothing
 * changes. When on, the caster of an ability with `stillCastTicks` (data field; Fire Blast first) cannot walk or start
 * a Dash for that many game ticks from the cast. STILL_CAST_TICKS is an estimate (not measured), 25 ticks = 0.5 s.
 */
export const STILL_CAST_ENABLED = false;
export { STILL_CAST_TICKS } from '../data/abilities-a';

/**
 * Cast-phase trace (training-frame-data-sim-cast-phase-slice), built DARK: while CAST_PHASE_TRACE_ENABLED is false
 * `castPhase` (sim/systems/arcade/cast-phase.ts) reports no phase and nothing else reads it. When on, it names the phase
 * (startup, active, recovery) a slot's last cast is in, from the cooldown booking, so Training can show true startup.
 */
export const CAST_PHASE_TRACE_ENABLED = false;
