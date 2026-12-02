import globals from 'globals';

// Prüft die Oberfläche (src/) auf fehlende Namen, doppelte Deklarationen und ähnliche Fehler.
export default [
  {
    files: ['src/**/*.js'],
    ignores: ['src/fonts/**', 'src/assets/**'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: { ...globals.browser } },
    rules: { 'no-undef': 'error', 'no-redeclare': 'error', 'no-dupe-keys': 'error', 'no-import-assign': 'error', 'no-const-assign': 'error', 'no-unreachable': 'warn', 'no-dupe-args': 'error' },
  },
  {
    files: ['main.js', 'preload.js', 'tray-icons.js', 'updater.js', 'tools/**/*.js'],
    ignores: ['tools/ui-regress.js'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'commonjs', globals: { ...globals.node } },
    rules: { 'no-undef': 'error', 'no-redeclare': 'error', 'no-const-assign': 'error' },
  },
  {
    files: ['tools/ui-regress.js'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'script', globals: { ...globals.browser } },
    rules: { 'no-undef': 'error' },
  },
];
