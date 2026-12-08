---
status: done
added: 2026-12-01
---
# nightly:diagnose: name an unreadable status file in the cause

`readJson` in tools/ci/nightly-diagnose.ts returned undefined for both a missing and a corrupt status file, so a corrupt file produced the cause "no nightly status". The cause now says `nightly status unreadable ... <file> (<parse error>)`; exit 20 is unchanged. sim: no, size: S.

Open follow-up: a corrupt status alone (before 05:00 or with origin moved) still yields exit 0; consider treating unreadable as needs-fix by itself.
