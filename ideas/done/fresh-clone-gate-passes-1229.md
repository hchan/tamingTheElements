---
status: done
added: 2026-12-29
priority: medium
---

# gate:commit passes on a clean machine

The fresh-clone trial (`fresh-clone-readme-tried-1229`) found 4 test failures in 3 files with an empty HOME and a
PATH of Node and system tools only.

## Goal

Find each cause, fix it without hiding any test where its tool exists, and run the gate stages the trial never reached.

## Outcome

Each file was rerun on its own in the clean environment, and each cause read from its output.

- `gpu-ctl-py` and `gpu-queue-raw-client` had one cause. `ctl.py`'s `run-raw` calls `os.waitid`, which macOS's own
  `python3` (3.9) lacks, so it crashed with `AttributeError`. In the raw-client tests the job then never finished, and
  `waitRaw` polled until the 240 s timeout. `ctl.py` is unchanged. The 13 Python tests and 2 client tests that execute a
  raw job now skip with a printed reason when the feature is missing, and run where it exists.
- `disk-guard-finished-agents`: tier 4 ran `pip3 cache purge`, and pip 21.2.4 (Apple's) exits 1 with
  `ERROR: No matching packages` on an empty cache, so the guard counted a failed action. This was a fault in
  `tools/ci/disk-guard.sh`, now fixed; `tests/repo/disk-guard-exit-status.test.ts` covers it with a stub pip.
- The README says which `python3` runs everything.

In the clean environment afterwards: the three files pass, and the stages the trial never reached pass too
(`depcruise`, `test:dom` 3462 tests, `test:legacy` 10 tests, `build`, `size:check`, plus `typecheck`). `gate:commit`
itself was not rerun end to end.

Not tried: the PC, Linux, Windows, browser runs, a clone from the public remote itself.
