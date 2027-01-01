import js from '@eslint/js';
import { boundaries } from './scripts/lint/boundaries.mjs';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier/flat';
export default defineConfig([
  globalIgnores(['dist/**', 'coverage/**', '.vercel/**', '.pnpm-store/**', '.husky/_/**']),
  {
    files: ['**/*.{ts,mjs,js}'],
    extends: [js.configs.recommended],
    languageOptions: { ecmaVersion: 2024 },
    rules: {
      eqeqeq: 'error',
      'no-var': 'error',
      'prefer-const': 'error',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['**/*.{ts,mjs,js}'],
    ignores: ['web/**', 'scripts/guide/**'],
    languageOptions: { globals: globals.nodeBuiltin },
  },
  {
    files: ['web/**/*.js', 'scripts/guide/*.js'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['src/**/*.ts', 'web/**/*.js', 'api/**/*.js'],
    plugins: { project: { rules: { boundaries } } },
    rules: { 'project/boundaries': 'error' },
  },
  {
    files: ['src/**/*.ts'],
    extends: [tseslint.configs.recommended],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  prettier,
]);
