// SPDX-License-Identifier: AGPL-3.0-or-later
// The security policy in every page (a <meta> tag). Astro adds script-src and style-src with its hashes.
// public/_headers repeats what a header can: there, default-src would block Astro's hashed inline scripts.
export const CSP_DIRECTIVES = [
  "default-src 'self'",
  "connect-src 'self'",
  "img-src 'self'",
  "base-uri 'self'",
  "form-action 'none'",
  "object-src 'none'",
] as const;
