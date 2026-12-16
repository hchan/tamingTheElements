---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Docs commands audit (2026-12-16)

Scanned README.md, docs/**/*.md and .claude/rules/*.md for `pnpm <script>` / `corepack pnpm <script>` mentions and `tools/...` paths
(script `.scratch/docs-commands-audit-1216/a.mjs`, checked against package.json scripts and `git ls-files`).

| Mention | File | Verdict |
| --- | --- | --- |
| `pnpm gpu:` (prefix) | several docs | prose for the gpu:* family; all 10 gpu:* scripts exist |
| `pnpm version/is/in/pinned/pack/audit` | README, CLAUDE-SETUP, TESTING, ADR 0001, RELAY-PACKAGE, SECURITY-GATES | pnpm builtins or English prose, not scripts |
| `tools/signal-relay/` | docs/WEBRTC-PLAN.md | page is marked Retired; history, left as is |
| `tools/gen/arcade-magic.ts` | docs/design/archon-magic.md | marked "(planned)"; left as is |

No doc edits were needed. Checked OK: 839 script and path mentions. CLAUDE.md: no stale mentions found.
