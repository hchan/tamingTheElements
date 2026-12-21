---
status: done
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---

# e2e 30 min: deep trim of tests/e2e/online-result.spec.ts

Goal: 2.5 min solo or less (now about 4.75 min) without dropping assertions. Find where time goes, use fast-forward or manual-step hooks where assertions are about the result view, boot both peers in parallel, shorten matches.

## Outcome

Partial: 11%, short of the 30% bar. Kept the parallel boot of both peers (`tests/e2e/online-result.spec.ts`, no assertion dropped). PC solo runs, 6/6 passed each:

| Run | Wall | load1 avg | Job |
| --- | --- | --- | --- |
| Before | 5.2 min | 11.4 | raw-20261221-161406-short-523f39 |
| After (parallel boot) | 4.6 min | 10.5 | raw-20261221-162254-short-4013c7 |

Follow-up: every test pays about 30 s of fixed setup (the "Opponent gone" test needs about 30 ticks yet takes 28.7 s); not traced yet. Online lockstep has no fast-forward hook, it runs at 50 Hz real time.
