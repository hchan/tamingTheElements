---
status: done
added: 2026-11-30
sim: no
size: small
---

# mq-add derives the WP id from the idea file

`mq-add` takes the WP id as free text, which drifts from the idea slug. Derive it from the idea file (front matter or file name) and refuse a mismatch.
