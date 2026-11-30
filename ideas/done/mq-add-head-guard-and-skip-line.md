---
status: done
added: 2026-11-29
sim: no
size: S
---

# mq-add.sh: HEAD guard and own skip line

mq-add.sh prints nothing, so the coordinator reads mq-runner.log after each queue. Have it refuse when the main checkout is not on main (same guard as ef898aa73) and print the skip line itself for a branch already on main. Related: the HEAD guard exit 7 clashes with the mq log's rc 7 (reverted on a new red); give the guard a distinct code.
