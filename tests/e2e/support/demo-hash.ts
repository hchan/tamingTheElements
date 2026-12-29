/**
 * Sim hash after 50 manual ticks of the arena demo (no input). It must not depend on the viewport.
 * tests/repo/demo-hash.test.ts computes the same number in Node, so a sim change that moves it is red in the unit run
 * and not first in the nightly browser run. A new value needs a stated reason.
 * SIM 192 (3794805698): Run boost and Run stun break became default switches, and switches are part of the hash.
 */
export const HASH_AFTER_50 = 3794805698;
