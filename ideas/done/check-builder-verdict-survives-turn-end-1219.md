---
status: done
added: 2026-12-18
sim: no
priority: high
---

# check:builder PC verdict survives the builder's turn end

Observed 2026-12-18 evening: five builders (mq-add lint, pool-launch brief, minion strike, mq-add guard, magic math) ran `check:builder --pc-only`, ended their turn while the job was queued (PC unit lane 7 deep, about 1 h), and the wrapper died with exit 143 (SIGTERM). The PC jobs kept running, but nobody collected the verdict: no `gate ran on:` line, no mq-add on green. The coordinator had to find each job id in the builder's log and watch `gpu:list --all` by hand.

Fix: when `check:builder` submits a PC job, append `<job id> <branch> <sha> <merge subject?>` to a ledger (e.g. `tte-gate/builder-gates.jsonl`), and have `coord:tick` (or `pc:gate tick`) collect every finished job in that ledger. It should print `PASS <branch>` or `FAIL <branch> <first failing test>`, and on PASS run mq-add when a subject is recorded. The wrapper itself can stay as it is.

Test: a ledger row whose fake job reports done/fail is collected once and printed with the failing test; a done/pass row triggers the mq-add stub; an unfinished row is left alone.
