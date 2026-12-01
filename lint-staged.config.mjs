export default {
  // Both tools skip generated files via their own config's ignorePatterns.
  // --no-error-on-unmatched-pattern keeps a batch of only-ignored files (a staged
  // *.gen.d.ts) from failing the hook with "no files matched".
  // Globs are disjoint so oxlint --fix and oxfmt never mutate the same file concurrently.
  "*.{ts,tsx,js,mjs,cjs}": ["oxlint --fix --no-error-on-unmatched-pattern", "oxfmt --no-error-on-unmatched-pattern"],
  "*.{json,yaml,yml,md,html,css,less}": "oxfmt --no-error-on-unmatched-pattern",
};
