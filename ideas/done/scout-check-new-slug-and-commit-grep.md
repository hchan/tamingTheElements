---
status: done
priority: medium
added: 2026-12-08
---

# scout:check: new-slug exit 13 is KEEP, and non-merge commit subjects count as known work

(a) A scout block whose pool line reads "exit 13 (new slug, no idea file)" is KEEP (no problem, not DROP): every fresh scout slug has no idea file yet.
(b) `readKnownWork` also reads non-merge subjects from `git log main -n 300`; a subject naming the slug gives VERIFY (drop-itch-build was closed by a non-merge subject).
