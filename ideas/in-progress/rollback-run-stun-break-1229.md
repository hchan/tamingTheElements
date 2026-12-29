---
status: in-progress
added: 2026-12-29
priority: high
size: M
sim: no
---
# Do Run boost and the Run stun break stay in step and cue once under rollback?

SIM 192 turned both on by default. Check two online players under rollback: equal per-tick hashes against a straight run of
the confirmed inputs, and picture and sound cues (BREAK FREE, run trail, dash sound) exactly once, neither doubled nor lost.
Client or net faults are fixed with a failing test; sim-rule faults are only reported.
