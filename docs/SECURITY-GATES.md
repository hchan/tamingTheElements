# Security and quality gates

| Gate | Workflow | Blocking | Notes |
|---|---|---|---|
| CodeQL (`javascript-typescript`, `security-and-quality`) | `codeql.yml` | Report in Security tab | weekly (Monday cron) and manual dispatch, not on push or PR. Scans `src`, `tools`, `tests`. Only the analyze job has `security-events: write`. |
| Secret scan (gitleaks 8.30.1, pinned binary + sha256) | `secrets.yml` | Yes | Weekly (Monday cron) and manual dispatch, not on push or PR. Full history and working tree, always `--redact`. |
| Dependency audit (`pnpm audit --prod`, OSV-Scanner on the lockfile) | `osv.yml` | No (`continue-on-error`) | Weekly (Monday cron) and manual dispatch. |
| Coverage floors for `src/core`, `src/ui` and `src/game` | `ci.yml` job `coverage` | Yes | `pnpm test:coverage`; report uploaded as artifact `coverage-report`. |
| SBOM (CycloneDX, production deps) | `sbom.yml` | No | Weekly, on release, manual. Artifact `sbom-cyclonedx`. Local: `pnpm sbom`. |

## Secret scan baseline

Git history contains plaintext credentials for the legacy login filter (see [SECURITY.md](../SECURITY.md)). They are
baselined in `.gitleaksignore` by fingerprint (`commit:file:rule:line`, no values) so the scan is green today but fails on
any new finding in new commits or in the tree. Rules:

- Never add a fingerprint for a new finding. Remove the secret and rotate it instead.
- Never print scanner output without `--redact`, and never paste raw reports.
- Regenerating the baseline: run `gitleaks git --redact --report-format json --report-path <scratch file>` and copy only the
  `Fingerprint` field.

## Dependency audit policy

Non-blocking while the lockfile is young. Triage findings in the run summary: high or critical in a production dependency
that is reachable gets a fix or pin within 7 days; otherwise note it in the PR. Move the job to blocking (remove
`continue-on-error`) once a clean run is the norm.

## Coverage policy

Thresholds live in `vitest.config.ts` (`coverage.thresholds`), one floor set per scope. Floors are the measured value minus
about 3 to 5 points (measured values are in the config comments):

- `src/core/**`: lines 92, functions 91, branches 69, statements 91 (measured 95.5, 94.9, 72.9, 94.0).
- `src/ui/**`: lines 91, functions 85, branches 75, statements 90 (measured 95.7, 89.3, 80.2, 94.0).
- `src/game/**`: lines 66, functions 66, branches 61, statements 65 (measured 70.9, 71.1, 66.1, 69.5).

Raise them when coverage improves; lowering needs a stated reason in the PR.

## Repository settings (owner steps, not done by these workflows)

Enable code scanning and private vulnerability reporting, and require the `Secrets`, `CodeQL` and `CI` checks on `main`.
