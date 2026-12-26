import js from '@eslint/js';
import globals from 'globals';

/** Limits that keep the code easy to read. Whoever runs into one splits the thing into parts that make sense on their own */
const READABLE = {
  'max-lines': ['error', 400],
  'max-lines-per-function': ['error', { max: 150, skipBlankLines: true, skipComments: true }],
  complexity: ['error', 20],
  'max-depth': ['error', 4],
  'max-params': ['error', 5],
};

export default [
  { ignores: ['index.html', 'sw.js', 'shots', 'src/globals.d.ts', 'apps/web', 'apps/desktop/dist'] },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node,
        __TEST__: 'readonly',
        ui: 'readonly',
        __VERSION__: 'readonly',
        __FILES__: 'readonly',
        __MAPS__: 'readonly',
      },
    },
    rules: {
      'no-unused-vars': ['error', { args: 'none' }],
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-shadow': 'error',
      'no-sequences': 'error',
      'no-var': 'error',
      'prefer-const': 'error',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
    },
  },
  { files: ['src/**'], rules: READABLE },
  { files: ['src/data/**'], rules: { 'max-lines': ['error', 520] } }, // tables may be longer
  { files: ['test/**', 'lab/**'], rules: { 'max-lines': ['error', 520], 'no-shadow': 'off', 'no-sequences': 'off' } },
];
