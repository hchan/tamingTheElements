---
status: done
added: 2026-12-29
priority: high
size: small
sim: no
class: bug
---
# Two browser specs were red on SIM 192

## Goal

`responsive.spec.ts` and `help-controls.spec.ts` failed on every attempt on the PC with SIM 192 on main.

## Cause

- The arena demo's hash after 50 ticks moved from 1799425776 to 3794805698. SIM 192 turned Run boost and the Run stun
  break on by default, and the switches are part of the hash. In Node, both off gives the old number and both on gives the new one.
- The Help page is 2120 to 2140 px tall, over the 2100 limit: its text grew on purpose (stun break, what rooted heroes cannot do).

## Outcome

- The expected hash lives in `tests/e2e/support/demo-hash.ts`, and `tests/repo/demo-hash.test.ts` computes it from the sim
  in Node, so the next sim change that moves it is red in the unit run.
- The Help limit is 2200 px, with the reason next to it.
