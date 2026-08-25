import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    rules: {
      // Flags the standard "start loading -> fetch -> set data" effect body
      // (React's own docs use this exact shape) as an error. There's no
      // clean rewrite for the common "refetch when a filter/id changes"
      // case without adopting a data-fetching library, so this rule creates
      // noise without a real fix available — downgrade instead of touching
      // every fetch-on-mount component in the app.
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
])
