import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['index.html', 'dist', 'shots', 'node_modules'] },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.node, __TEST__: 'readonly', ui: 'readonly' },
    },
    rules: { 'no-unused-vars': ['error', { args: 'none' }], 'no-empty': ['error', { allowEmptyCatch: true }] },
  },
];
