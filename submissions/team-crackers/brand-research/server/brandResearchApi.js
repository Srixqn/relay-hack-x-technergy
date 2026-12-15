import { inspectBrandWebsite } from './inspectBrandWebsite.js';

const CACHE_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 100;
const MAX_BODY_BYTES = 8_000;

function sendJson(response, status, payload) {
  response.statusCode = status;
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.end(JSON.stringify(payload));
}

async function readJsonBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) return { tooLarge: true };
    chunks.push(Buffer.from(chunk));
  }
  try {
    return { value: JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') };
  } catch {
    return { invalidJson: true };
  }
}

function isBadInputMessage(message) {
  return /valid website URL|public HTTP|standard HTTP|Private and local|public IP|hostname could not be resolved|embedded credentials/i.test(message);
}

/** Vite dev-server middleware for the Brand Research website form. */
export function brandResearchApi() {
  const cache = new Map();
  const inFlight = new Map();

  return {
    name: 'brand-research-api',
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const path = new URL(request.url || '/', 'http://localhost').pathname;
        if (path !== '/api/brand-research/website') return next();

        if (request.method !== 'POST') {
          response.setHeader('Allow', 'POST');
          return sendJson(response, 405, { error: 'Use POST to analyze a brand website.' });
        }
        if (!String(request.headers['content-type'] || '').toLowerCase().includes('application/json')) {
          return sendJson(response, 415, { error: 'Send the website URL as JSON.' });
        }

        const body = await readJsonBody(request);
        if (body.tooLarge) return sendJson(response, 413, { error: 'The website request is too large.' });
        if (body.invalidJson) return sendJson(response, 400, { error: 'The request body must be valid JSON.' });
        const rawUrl = typeof body.value?.url === 'string' ? body.value.url.trim() : '';
        if (!rawUrl || rawUrl.length > 2_000) {
          return sendJson(response, 400, { error: 'Enter a website URL under 2,000 characters.' });
        }

        let cacheKey;
        try {
          const normalizedUrl = new URL(rawUrl);
          normalizedUrl.hash = '';
          cacheKey = normalizedUrl.href;
        } catch {
          return sendJson(response, 400, { error: 'Enter a valid website URL.' });
        }

        const cached = cache.get(cacheKey);
        if (cached && Date.now() - cached.savedAt < CACHE_MS) {
          return sendJson(response, 200, { profile: cached.profile, cached: true });
        }

        try {
          let profile = inFlight.get(cacheKey);
          if (!profile) {
            profile = inspectBrandWebsite(rawUrl);
            inFlight.set(cacheKey, profile);
          }
          const result = await profile;
          cache.delete(cacheKey);
          cache.set(cacheKey, { profile: result, savedAt: Date.now() });
          while (cache.size > MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value);
          return sendJson(response, 200, { profile: result, cached: false });
        } catch (error) {
          return sendJson(response, isBadInputMessage(error.message || '') ? 400 : 502, {
            error: error.message || 'Could not inspect this website.',
          });
        } finally {
          inFlight.delete(cacheKey);
        }
      });
    },
  };
}
