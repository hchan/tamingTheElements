---
status: done
added: 2026-11-30
sim: no
size: small
---

# deploy-pages scratch dir should be overridable

`tools/ci/deploy-pages.ts` (line ~122) hard-codes `~/claudetmp/gh-pages-*` for the throwaway orphan commit. Let an env var (for example `TTE_DEPLOY_SCRATCH`) override it, defaulting to the worktree `.scratch/`, then update docs/DEPLOYMENT.md. Split out of claudetmp-docs-balance-deployment-paths (docs-only WP).
