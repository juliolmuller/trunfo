import anyConfig from 'eslint-config-any';

export default [
  {
    ignores: [
      'dist/',
      'dev-dist/',
      'coverage/',
      'playwright-report/',
      'test-results/',
      '.emulator-data/',
    ],
  },
  ...anyConfig.react({
    rules: {
      // The project uses Vite with `moduleResolution: "bundler"`, so imports do not need
      // explicit file extensions.
      'import-x/extensions': 'off',
    },
  }),
  {
    files: ['**/*.test.{ts,tsx}', 'src/test/**/*.{ts,tsx}', 'e2e/**/*.ts'],
    rules: {
      // Test helpers and callbacks do not benefit from explicit return types.
      '@typescript-eslint/explicit-function-return-type': 'off',
    },
  },
];
