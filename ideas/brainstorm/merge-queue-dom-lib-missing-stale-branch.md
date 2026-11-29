---
status: idea
added: 2026-11-29
sim: no | size: S
---

# merge:queue typecheck fails with 440 missing-DOM-type errors on a stale branch

flow-split (3 files, no tsconfig change) was reverted twice (rc=7) with about 440 errors such as `Cannot find name 'Document'` and `Property 'clipboard' does not exist on type 'Navigator'`, while main typechecks clean. The branch forked 20 commits behind main; the builder's own worktree showed the same errors (`lib.dom.d.ts` not found under `node_modules/typescript/lib`; with TypeScript 7 the lib files live in the `@typescript/typescript-darwin-arm64` package).

Work: reproduce in a throwaway worktree of that branch (`git worktree add`, then `tsc -b`), find why the lib files are not resolved there (missing node_modules link, stale tsbuildinfo, or a pnpm store prune racing the merge), and make merge-queue/worktree setup detect it (clear error naming the cause instead of 440 TS lines, or reinstall/link). A test that fails without the fix.

Files: tools/ci/merge-queue.ts or the worktree-prep helper it calls, tests/repo (new test).

Acceptance: the cause is written here; a repo test pins the detection; merge:queue reports one line for this failure class.
