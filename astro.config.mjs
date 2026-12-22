// SPDX-License-Identifier: AGPL-3.0-or-later
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import { CSP_DIRECTIVES } from './src/config/csp.ts';

export default defineConfig({
  site: 'https://proxenos.xyz',
  security: { csp: { directives: [...CSP_DIRECTIVES] } },
  integrations: [react()],
  vite: { plugins: [tailwindcss()] },
});
