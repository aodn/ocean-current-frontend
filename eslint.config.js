import { fixupConfigRules } from '@eslint/compat';
import js from '@eslint/js';
import { defineConfig, globalIgnores, includeIgnoreFile } from 'eslint/config';
import prettier from 'eslint-config-prettier/flat';
import importPlugin from 'eslint-plugin-import-x';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import react from 'eslint-plugin-react';
import hooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import * as tseslint from 'typescript-eslint';

export default defineConfig(
  includeIgnoreFile(import.meta.dirname + '/.gitignore'),
  globalIgnores(['public/', '.yarn/']),
  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    // lint and lint-staged opt in via CLI. The dev checker turns off no-console, making its directives look unused.
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    extends: [
      js.configs.recommended,
      // Remove the compatibility wrapper once eslint-plugin-react supports ESLint 10.
      ...fixupConfigRules([react.configs.flat.recommended, react.configs.flat['jsx-runtime']]),
      // The TypeScript import preset changes extension handling and disables import-x/named.
      importPlugin.flatConfigs.recommended,
      jsxA11y.flatConfigs.recommended,
      tseslint.configs.recommended,
      prettier,
    ],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { 'react-hooks': hooks },
    settings: {
      react: {
        version: 'detect',
      },
      'import-x/resolver': {
        typescript: true,
        node: {
          paths: ['src'],
          extensions: ['.js', '.jsx', '.ts', '.tsx'],
        },
      },
    },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      'no-unused-vars': 'off',
      'react/prop-types': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          ignoreRestSiblings: true,
        },
      ],
      quotes: ['error', 'single', { avoidEscape: true }],
      'no-undef': 'off',
      // The original import preset did not check for self-imports.
      'import-x/no-self-import': 'off',
      'import-x/order': [
        'warn',
        {
          'newlines-between': 'never',
          pathGroups: [
            {
              pattern: '@/**',
              group: 'parent',
              position: 'before',
            },
          ],
        },
      ],
      'import-x/newline-after-import': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: 'CallExpression[callee.property.name="toISOString"]',
          message: 'Avoid .toISOString() on dates — it converts to UTC. Use .format() instead.',
        },
        {
          selector: 'CallExpression[callee.property.name="toLocaleDateString"]',
          message: 'Avoid .toLocaleDateString() on dates. Use dayjs .format() instead.',
        },
      ],
      'no-console': ['warn', { allow: ['error', 'warn'] }],
      'max-len': [
        'warn',
        {
          code: 120,
          ignoreUrls: true,
          ignoreStrings: true,
          ignoreTemplateLiterals: true,
          ignoreRegExpLiterals: true,
          ignoreComments: true,
        },
      ],
    },
  },
);
