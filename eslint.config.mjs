import {defineConfig, globalIgnores} from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {settings: {next: {rootDir: 'apps/web/'},react:{version:'19.3.1'}}},
  {
    rules: {
      // Browser preference hydration intentionally reads storage after SSR.
      'react-hooks/set-state-in-effect': 'off'
    }
  },
  globalIgnores(['**/.next/**', '**/node_modules/**', '**/next-env.d.ts', '**/.turbo/**', 'playwright-report/**', 'test-results/**'])
]);
