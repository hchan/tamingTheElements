/** True when every changed file is an evidence or progress note under ideas/in-progress or ideas/done (no code, no brainstorm moves): merge:queue skips the rc=19 idea-not-moved refusal for it. */
export const isEvidenceOnly = (files: readonly string[]): boolean => files.length > 0 && files.every((f) => /^ideas\/(in-progress|done)\/[^/]+\.md$/.test(f));
