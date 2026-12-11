// SPDX-License-Identifier: AGPL-3.0-or-later
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://proxenos.xyz',
  security: { csp: true },
  integrations: [react()],
  vite: { plugins: [tailwindcss()] },
});
