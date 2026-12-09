import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Le contenu est en français : les apostrophes typographiques (’) sont
      // utilisées partout, la règle ne sert à rien ici.
      'react/no-unescaped-entities': 'off',
      // L'hydratation depuis localStorage se fait forcément par un effet :
      // le serveur ne connaît pas l'état stocké. La bascule vers
      // useSyncExternalStore est prévue, mais la règle bloque le build CI
      // pour un motif volontaire et testé (npm run smoke).
      'react-hooks/set-state-in-effect': 'off',
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    // Assets générés
    'public/icons/**',
  ]),
])

export default eslintConfig
