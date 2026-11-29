---
status: done
added: 2026-11-28
---

# Nightly fix: say why a claude call failed

The 2026-11-29 02:00 fix job stopped with `claude failed (exit 1); stopping, nothing is recorded`: the `why` (last 2 lines of stderr+stdout) was empty, so the cause was invisible and the night was NOT PUSHED.

## Findings (2026-11-28)

- By day the same invocation shape works: `claude` with `claudeArgs` and `claudeEnv(process.env)` and a trivial prompt exits 0 with `ok`. Budget exhaustion and max-turns both exit 1 but print `Error: ...` on stdout, so those are not the silent case.
- The launchd plist (collect job) sets HOME and a long PATH that includes `~/.local/bin` (where `claude` lives); no auth variable is set there. The auth preflight (`reply ok`) passed that night, since the loop got as far as a round.
- Stderr carries CLI warnings (`Permission deny rule ...: Write(...) is not matched by file permission checks, only Edit(path) rules are`) for the `Write(...)` deny rules in `DENY_RULES`; they are noise for the reason line, and the Write rules are covered by the Edit rules.
- Cause of the silent exit 1 not provable after the fact (both streams empty, or the group-run helper's JSON line unparsable so the fallback path returned status 1 with its raw streams). Not reproduced.

## Change

- `claudeFailureWhy`: skips deny-rule warnings; with no other output says so, with empty-stream facts, the args (no prompt) and the `which claude` path.
- `claudeFailureFile`: full redacted stderr and stdout of each failed attempt go to `nightly-fix-claude-fail-<round>.txt` in the status dir.
- Test: `tests/repo/nightly-fix-claude-failure.test.ts`.

## Follow-ups

- If the silent failure repeats, read the new file first; consider dropping the `Write(...)` deny rules (the CLI says Edit rules cover them).

## Findings: already shipped

Merged as 574f8b226 (6e7e6e911). Verified 2026-11-29.
