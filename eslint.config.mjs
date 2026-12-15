import anyConfig from 'eslint-config-any';

export default [
  ...anyConfig.react({
    rules: {
      // The project uses Vite with `moduleResolution: "bundler"`, so imports do not need
      // explicit file extensions.
      'import-x/extensions': 'off',
    },
  }),
  {
    files: ['**/*.test.{ts,tsx}', 'src/test/**/*.{ts,tsx}'],
    rules: {
      // Test helpers and callbacks do not benefit from explicit return types.
      '@typescript-eslint/explicit-function-return-type': 'off',
    },
  },
];
