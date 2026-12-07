// URL of the Cloudflare Worker that proxies the AI assistant to Gemini.
// See worker/README.md for how to deploy it and get this URL.
//
// While this is empty the assistant falls back to its built-in scripted
// answers, so the app keeps working before the Worker exists.
export const AI_PROXY_URL = '';

// URL of the admin Worker (content from /admin/ and site sign-in).
// See admin-worker/README.md. Put the deployed workers.dev URL in
// PRODUCTION_ADMIN_API_URL. While it is empty the live site shows only its
// built-in content and no sign-in button, exactly as before.
//
// On your own computer (localhost) the app talks to `npx wrangler dev`
// automatically, so local testing needs no edits here.
const PRODUCTION_ADMIN_API_URL = 'https://edunavigator-admin.edunavigator-uz.workers.dev';

const isLocalhost =
  typeof window !== 'undefined' &&
  !!window.location &&
  /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname);

export const ADMIN_API_URL = isLocalhost ? 'http://localhost:8787' : PRODUCTION_ADMIN_API_URL;
