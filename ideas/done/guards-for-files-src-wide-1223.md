---
status: done
priority: low
added: 2026-12-23
---

# Run src-wide repo guards for any src change

## Problem

Main went red on 2026-12-23: moved dom tests contained `styles/main/`, forbidden by tests/repo/main-css-partials.test.ts, but guards-for-files did not select that guard for the diff.

## Proposed fix

HYGIENE_GUARDS in tools/ci/guards-for-files.ts maps any `src/**/*.ts` to the guards that walk all of src (SRC_WIDE list), and `src/**/*.dom.test.ts` to dom-no-real-sleeps.

## Test

tests/repo/guards-for-files-hygiene.test.ts: a diff touching only src/ui/screens/foo.dom.test.ts selects main-css-partials.

## Outcome

Done; guard list: main-css-partials, no-console-log-in-src, lint-suppression-reason, blank-target-rel, dialog-role-aria, reduce-motion-source-guard, waapi-reduce-motion-guard, src-idea-paths, dom-no-real-sleeps (dom tests).
