const fs = require('node:fs');
const path = require('node:path');

// ESLint 8 doesn't read .gitignore. `ignorePatterns` uses the same syntax, so pass its lines through.
// TODO: when upgrading to flat config, replace this with `includeIgnoreFile` from `eslint/config`:
// https://eslint.org/docs/latest/use/configure/ignore#include-gitignore-files
const gitignorePatterns = fs.readFileSync(path.join(__dirname, '.gitignore'), 'utf8').split(/\r?\n/);

module.exports = {
  ignorePatterns: [...gitignorePatterns, 'public/'],
  env: {
    browser: true,
    es2021: true,
    node: true,
  },
  extends: [
    'eslint:recommended',
    'plugin:react/recommended',
    'plugin:react-hooks/recommended',
    'plugin:import/recommended',
    'plugin:jsx-a11y/recommended',
    'plugin:@typescript-eslint/recommended',
    'prettier',
  ],
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaFeatures: {
      jsx: true,
    },
    ecmaVersion: 12,
    sourceType: 'module',
  },
  settings: {
    react: {
      version: 'detect',
    },
    'import/resolver': {
      typescript: true,
      node: {
        paths: ['src'],
        extensions: ['.js', '.jsx', '.ts', '.tsx'],
      },
    },
  },
  rules: {
    'react/react-in-jsx-scope': 'off',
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
    'import/order': [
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
    'import/newline-after-import': 'error',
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
};
