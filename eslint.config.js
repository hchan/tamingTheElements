import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import { readFileSync } from 'node:fs';
import tseslint from 'typescript-eslint';

// Files that still hold a function over 120 code lines (tools/ci/size-grandfather.json, pinned by
// tests/repo/file-size.test.ts). Shrink the file, then delete its entry; never add one.
const longFunctionFiles = JSON.parse(
  readFileSync(new URL('./tools/ci/size-grandfather.json', import.meta.url), 'utf8'),
).longFunctionFiles;

/**
 * Core purity bans (docs: DETERMINISM.md). Messages start with the banned name so the
 * fixture test can assert each ban fires. Flat config replaces rule options rather than merging
 * them, so the full lists live in this single block.
 */
const bannedGlobals = [
  'Date',
  'performance',
  'window',
  'document',
  'setTimeout',
  'setInterval',
  'requestAnimationFrame',
  'crypto',
  'fetch',
  'localStorage',
  'navigator',
  // Escape hatches to the banned names above, and host-dependent or GC-dependent behaviour.
  'globalThis',
  'self',
  'global',
  'Intl',
  'WeakRef',
  'FinalizationRegistry',
  'queueMicrotask',
  'Reflect',
].map((name) => ({ name, message: `${name} is banned in src/core (determinism).` }));

/** The only Math members core may touch: exactly specified by IEEE 754 / ECMAScript. */
const allowedMath = ['sqrt', 'floor', 'ceil', 'round', 'trunc', 'abs', 'min', 'max', 'fround', 'imul', 'sign', 'clz32'];

/** Formatting and locale-aware comparison: host-locale dependent, and never sim logic. */
const bannedMembers = [
  'toFixed',
  'toPrecision',
  'toExponential',
  'toLocaleString',
  'toLocaleUpperCase',
  'toLocaleLowerCase',
  'localeCompare',
];

const bannedMath = [
  'random',
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'atan2',
  'sinh',
  'cosh',
  'tanh',
  'exp',
  'expm1',
  'log',
  'log1p',
  'log2',
  'log10',
  'pow',
  'cbrt',
  'hypot',
].map((property) => ({
  object: 'Math',
  property,
  message: `Math.${property} is banned in src/core (determinism).`,
}));

const bannedProperties = [
  ...bannedMath,
  { object: 'Date', property: 'now', message: 'Date.now is banned in src/core (determinism).' },
];

const bannedSyntax = [
  { selector: "BinaryExpression[operator='**']", message: '** is banned in src/core (use LUTs).' },
  {
    selector: "AssignmentExpression[operator='**=']",
    message: '**= is banned in src/core (use LUTs).',
  },
  {
    selector: "NewExpression[callee.name='Date']",
    message: 'new Date is banned in src/core (determinism).',
  },
  ...bannedMembers.flatMap((name) => [
    {
      selector: `MemberExpression[property.name='${name}']`,
      message: `${name} is banned in src/core (no locale or formatting in logic).`,
    },
    {
      selector: `MemberExpression[computed=true][property.value='${name}']`,
      message: `${name} is banned in src/core (no locale or formatting in logic).`,
    },
  ]),
  {
    selector: "MemberExpression[computed=true][object.name='Math']",
    message: 'Math[...] is banned in src/core (computed access bypasses the Math bans).',
  },
  {
    selector: `MemberExpression[computed=false][object.name='Math']:not([property.name=/^(${allowedMath.join('|')})$/])`,
    message: `Math member is banned in src/core (allowed: ${allowedMath.join(' ')}).`,
  },
  {
    selector: "Identifier[name='Math']:not(MemberExpression > Identifier.object)",
    message: 'Math as a value is banned in src/core (aliasing bypasses the Math bans).',
  },
  {
    selector: "CallExpression[arguments.length=0][callee.property.name=/^(sort|toSorted)$/]",
    message: 'sort() without a comparator is banned in src/core (pass a total comparator).',
  },
  { selector: 'AwaitExpression', message: 'await is banned in src/core (the step is synchronous).' },
  { selector: 'ForOfStatement[await=true]', message: 'await is banned in src/core (the step is synchronous).' },
  { selector: ':function[async=true]', message: 'async functions are banned in src/core (the step is synchronous).' },
];

const bannedImports = {
  paths: [
    { name: 'phaser', message: 'phaser is banned in src/core.' },
    { name: 'node:*', message: 'node:* is banned in src/core.' },
  ],
  patterns: [
    { group: ['phaser/*'], message: 'phaser is banned in src/core.' },
    { group: ['@game/*'], message: '@game/* is banned in src/core.' },
    { group: ['@ui/*'], message: '@ui/* is banned in src/core.' },
    { group: ['@testing/*'], message: '@testing/* is banned in src/core.' },
    { group: ['node:*'], message: 'node:* is banned in src/core.' },
    {
      group: ['**/game/**', '**/ui/**', '**/testing/**'],
      message: 'relative paths escaping core are banned in src/core.',
    },
  ],
};

export default tseslint.config(
  {
    ignores: [
      '.claude/worktrees/**', // other agents' worktrees; .claude/hooks/*.mjs is linted (tools block below)
      '.claude/workflows/**',
      '.claude/hooks/*.d.mts',
      '.scratch/**',
      '**/dist/**',
      'dist-pages/**',
      'dist-itch/**',
      'coverage/**',
      'node_modules/**',
      '.oracle/**',
      'imgWorkArea/**',
      'visio/**',
      'docs/**',
      'tests/lint/fixtures/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  {
    files: ['**/*.js', '**/*.cjs'],
    languageOptions: {
      ...tseslint.configs.disableTypeChecked.languageOptions,
      globals: globals.node,
    },
    rules: tseslint.configs.disableTypeChecked.rules,
  },
  {
    // tools/: untyped-lint (no type info; tools are outside tsconfig) with noisy rules relaxed.
    files: ['tools/**/*.ts', 'tools/**/*.mts', 'tools/**/*.mjs', 'tools/**/*.cjs', '.claude/hooks/**/*.mjs'],
    languageOptions: {
      ...tseslint.configs.disableTypeChecked.languageOptions,
      globals: { ...globals.node, ...globals.browser },
    },
    rules: {
      ...tseslint.configs.disableTypeChecked.rules,
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
      '@typescript-eslint/restrict-template-expressions': 'off',
      'no-console': 'off',
      '@typescript-eslint/no-require-imports': 'off', // .cjs helpers run on the GPU PC without a transpiler
      'no-useless-assignment': 'off', // try/catch defaults read clearer in scripts
      '@typescript-eslint/no-dynamic-delete': 'off',
    },
  },
  {
    files: ['src/game/**/*.ts', 'src/ui/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['@core/*/**'], message: 'Import core only through @core/index.' },
          ],
        },
      ],
    },
  },
  {
    files: ['src/game/**/*.ts', 'src/ui/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      'max-lines-per-function': ['error', { max: 120, skipBlankLines: true, skipComments: true }],
    },
  },
  // Flat config rejects an empty `files` array, so the grandfather block exists only while the list has entries.
  ...(longFunctionFiles.length > 0 ? [{ files: longFunctionFiles, rules: { 'max-lines-per-function': 'off' } }] : []),
  {
    files: ['src/core/**/*.ts', 'tests/lint/fixtures/*.core.ts'],
    rules: {
      'no-restricted-globals': ['error', ...bannedGlobals],
      'no-restricted-properties': ['error', ...bannedProperties],
      'no-restricted-syntax': ['error', ...bannedSyntax],
      'no-restricted-imports': ['error', bannedImports],
    },
  },
  {
    // The relay never simulates: the sync-step ban (no async/await) protects the sim, so it is lifted here only. Every determinism
    // ban (Date, Math.random, trig, globals, imports) stays on.
    files: ['src/core/relay/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...bannedSyntax.filter(
          (r) => !['AwaitExpression', 'ForOfStatement[await=true]', ':function[async=true]'].includes(r.selector),
        ),
      ],
    },
  },
  prettier,
);
