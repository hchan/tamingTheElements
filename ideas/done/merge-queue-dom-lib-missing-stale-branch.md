---
status: done
added: 2026-11-29
sim: no | size: S
---

# merge:queue typecheck fails with 440 missing-DOM-type errors

flow-split was reverted twice by merge:queue (rc=7) with about 440 errors such as `Cannot find name 'Document'` and `Property 'clipboard' does not exist on type 'Navigator'`, while main typechecked clean.

## Cause (corrected)

Not a stale branch, a missing `lib.dom.d.ts` or a pnpm store problem (the first hypothesis was wrong). A file under `tests/**` imported DOM-dependent `src/game` code. `tests/**` is typechecked by `tsconfig.node.json` (`lib: ["ES2023"]`, no DOM), so the imported modules were pulled into the node project and every DOM global in them became an error.

## Fix

The test moved under `src/` (`src/game/app/flow-reexports.test.ts`), which `tsconfig.app.json` checks with the DOM lib.

## Guard

`tests/repo/no-dom-imports-in-tests.test.ts` lists every `src/game` and `src/ui` module that non-e2e `tests/**` files import and fails on any not on a short allowlist of modules checked to be DOM-free. A new test needing DOM code goes under `src/`; a pure module may be added to the allowlist.
