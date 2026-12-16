---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Audit evidence claims in done ideas from today

Goal: for the first 25 (alphabetical) `ideas/done/*-1216.md` files with `added: 2026-12-16`, check named shas (`git cat-file -t`), named paths (`git ls-files`) and that the slug has a merge on main (`git log main --oneline | grep <slug>`). No file needed an edit.

| Check | Result |
|---|---|
| Shas named in the 25 files (incl. 0ca887558, b6284cd, a19cf06, e01916a, 5f102155b, af91dc468) | all exist as commits |
| Slug in a merge subject on main | 24 of 25 have 2 matching subjects (implementation plus Merge) |
| followups-filing-1216 | no slug match on main (commit subjects are "File 2026-12-16 e2e follow-up ideas", effc5a00b); mq-runner.log shows "merged followups-filing-1216", so landed, not unlanded |
| Paths that are not tracked | `.scratch/*` and `.git/tte-gate/nightly-fix-report.md` (local-only evidence, expected); the four `../brainstorm/*.md` links in e2e-owed-runs-collector-1216 resolve (exist in ideas/brainstorm) |
| src/ui/ui-hud-3-mutation-probes.test.ts (depcruise-ui-hud-probe-fix-1216) | historical "cause" text for the file the fix moved; left as is |
| "Not merged" claims | none |

UNLANDED: none. Queue state: ~/claudetmp/mq.queue has no entry for any of the 25 slugs; every slug has runner-log lines showing it merged.

Audited files: brainstorm-shipped-audit, builder-check-depcruise, depcruise-input-ui-probe-fix, depcruise-ui-hud-probe-fix, doc-link-and-path-audit, docs-stale-claims-audit, docs-stale-claims-audit-2, dom-affected-builder-check, dom-core-suite-red-sweep, e2e-owed-runs-collector, e2e-remove-spec-retries, e2e-spec-retries-guard-fix, failing-first-proofs, followups-filing, idea-move-stale, known-red-drop-network-changed, known-red-nightly, known-red-records-audit, known-red-stale-check, known-red-timeout-fix, low-timeout-retries-test-fix, merge-queue-ratchet-test-update, mutation-probe-a11y-rest, mutation-probe-audio-platform, mutation-probe-ci-gate-pure (all `-1216`).
