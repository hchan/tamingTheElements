---
status: done
added: 2026-12-17
priority: low
---

# Deployment and branching doc claims

Checked docs/DEPLOYMENT.md and docs/BRANCHING.md against ci.yml triggers, job names, package.json scripts and vite base. Fixed DEPLOYMENT.md drift (table said push to main; omitted push-slot dispatch and the long-gate sha; rollback said the push redeploys). Pinned by tests/repo/deployment-doc-claims.test.ts.
