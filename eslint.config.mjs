import anyConfig from 'eslint-config-any';

export default [
  ...anyConfig.react({
    rules: {
      // The project uses Vite with `moduleResolution: "bundler"`, so imports do not need
      // explicit file extensions.
      'import-x/extensions': 'off',
    },
  }),
];
