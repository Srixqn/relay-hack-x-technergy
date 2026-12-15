import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { brandResearchApi } from './server/brandResearchApi.js';
import { brandActivityApi } from './server/brandActivityApi.js';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiToken = env.APIFY_API_TOKEN || '';
  const actorId = (env.APIFY_ACTOR_ID || 'automation_craft~facebook-search-scraper').replace('/', '~');
  return {
    plugins: [react(), brandResearchApi(), brandActivityApi(apiToken, actorId)],
    css: { postcss: { plugins: [] } },
    server: { host: '127.0.0.1', port: 5183, strictPort: true },
  };
});
