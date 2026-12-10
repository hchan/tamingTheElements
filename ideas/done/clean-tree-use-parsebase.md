status: done
sim: no
size: S
added: 2026-12-08

Dedupe argv parsing in tools/ci: clean-tree-test.ts uses parseBase from changed-files, load-check.ts and pool-queue-depth.ts use flagValue from flag-arg instead of hand-written indexOf lookups. Behaviour-preserving.
