// SPDX-License-Identifier: AGPL-3.0-or-later
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import { CSP_DIRECTIVES } from './src/config/csp.ts';

// The oldest syntax we write: Safari 12 also covers iOS 13, the oldest version we support. See docs/browser-support.md.
const TARGET = 'safari12';
// Astro 7 sets the browser build to 'esnext' whatever build.target says; this hook runs after that.
const olderBrowsers = {
  name: 'older-browsers',
  configEnvironment: (name) => (name === 'client' ? { build: { target: TARGET } } : undefined),
};

export default defineConfig({
  site: 'https://proxenos.xyz',
  security: { csp: { directives: [...CSP_DIRECTIVES] } },
  integrations: [react()],
  vite: { plugins: [tailwindcss(), olderBrowsers], build: { target: TARGET } },
});
