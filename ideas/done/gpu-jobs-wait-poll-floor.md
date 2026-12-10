---
status: done
priority: low
added: 2026-12-08
---
# jobs wait: clamp TTE_JOBS_POLL_MS to POLL_MS_FLOOR

Goal: a poll value below POLL_MS_FLOOR is raised to the floor so wait() never polls the PC nonstop.
