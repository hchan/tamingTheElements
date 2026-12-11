---
status: done
priority: low
added: 2026-12-08
---
# Infra ssh 255 rule must be line-local

Goal: classifyInfraFailure counts ssh exit 255 only when ssh and the 255 exit are on the same (or the adjacent next) line, so a real red with a stray "ssh" elsewhere in the tail is not called infra.
