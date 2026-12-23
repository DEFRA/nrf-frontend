import neostandard from 'neostandard'
import noSecrets from 'eslint-plugin-no-secrets'
import { nrfLintConfig } from '@defra/nrf-library/eslint'

// neostandard >= 0.14 merges the `ignores` option into its file-scoped config
// objects, which stops ESLint pruning ignored directories such as build
// output and coverage. A global ignore must be the lone key of a config
// object, so emit the gitignore-derived ignores separately.
const gitignoreIgnores = [...neostandard.resolveIgnoresFromGitignore()]

// The team's own rules and shared settings come from nrf-library. Existing
// violations are listed in eslint-suppressions.json, so only new code must
// comply. Run `npx eslint --prune-suppressions` after fixing some.
export default [
  { ignores: gitignoreIgnores },
  ...neostandard({
    env: ['node', 'vitest'],
    noJsx: true,
    noStyle: true
  }),
  {
    plugins: { 'no-secrets': noSecrets },
    rules: { 'no-secrets/no-secrets': ['error', { tolerance: 4.5 }] }
  },
  ...nrfLintConfig({ mocks: 'reset', routePaths: true })
]
