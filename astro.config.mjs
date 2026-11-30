import { defineConfig } from 'astro/config';

// Fully static output: deploys to Cloudflare Workers static assets / Pages as-is.
export default defineConfig({
  site: 'https://jagadeesh.theavni.studio',
  output: 'static',
  build: { inlineStylesheets: 'auto' },
  devToolbar: { enabled: false },
});
