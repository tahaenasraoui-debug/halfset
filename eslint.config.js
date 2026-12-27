// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'site/dist/*', 'site/static/*'],
  },
  {
    // Writing a file finishes later in Expo. Build 9 did not wait for it and saved empty maps and backups.
    files: ['src/**/*.ts', 'src/**/*.tsx'],
    rules: { 'no-restricted-syntax': ['error', { selector: 'ExpressionStatement > CallExpression[callee.property.name=/^(write|move)$/]', message: 'This finishes later. Await it, or use the one ending in Sync.' }] },
  },
  {
    // No React in here. The server's useCode() is not a hook.
    files: ['server/**', 'site/**', 'tools/**', 'test/**'],
    rules: { 'react-hooks/rules-of-hooks': 'off' },
  },
]);
