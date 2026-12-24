import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['index.html', 'sw.js', 'dist', 'shots', 'node_modules'] },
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
      },
    },
    rules: { 'no-unused-vars': ['error', { args: 'none' }], 'no-empty': ['error', { allowEmptyCatch: true }] },
  },
];
