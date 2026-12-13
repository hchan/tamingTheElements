# Guide shows the Ember Moth for fire Trap when summons are on

status: done
added: 2026-12-10

`trapVariants(summons)` in src/ui/screens/guide-data.ts takes a flag defaulting to `DEFAULT_SIM_FLAGS.withSummons` (off). When on, the fire row uses TRAP_NAMES[5] / TRAP_DESCRIPTIONS[5] (Ember Moth); the other rows are unchanged. Tests in guide-data.test.ts. Part of summon-temporary-minions and the Help text item of signature-slot3-fiara.
