import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'viz', 'coverage'] },
  ...tseslint.configs.recommended,
);
