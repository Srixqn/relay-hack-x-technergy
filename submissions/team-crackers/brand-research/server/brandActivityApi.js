import { aggregateBrandTopics } from '../src/brandResearch.js';

const ALLOWED_REGIONS = new Set(['GLOBAL', 'NP', 'US', 'GB', 'IN', 'CA', 'AU', 'DE', 'FR', 'JP', 'BR']);
const MAX_TOPICS = 6;
const POSTS_PER_TOPIC = 8;
const CACHE_MS = 10 * 60 * 1000;
const MAX_BODY_BYTES = 2_000;

function sendJson(response, status, payload) {
  response.statusCode = status;
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.end(JSON.stringify(payload));
}

async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) return { tooLarge: true };
    chunks.push(Buffer.from(chunk));
  }
  try { return { value: JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') }; }
  catch { return { invalid: true }; }
}

function decodeXml(value) {
  return String(value || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
}

function xmlTag(block, tag) {
  return decodeXml(block.match(new RegExp('<' + tag + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + tag + '>', 'i'))?.[1] || '');
}

async function getCandidateTopics(geo) {
  const url = new URL('https://trends.google.com/trending/rss');
  if (geo !== 'GLOBAL') url.searchParams.set('geo', geo);
  const response = await fetch(url, {
    headers: { 'User-Agent': 'BrandResearch/0.1 (topic discovery)', Accept: 'application/rss+xml,application/xml,text/xml' },
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error('Google Trends returned HTTP ' + response.status + '.');
  const xml = await response.text();
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].map(([, block], index) => ({
    id: geo + '-' + index,
    query: xmlTag(block, 'title'),
    traffic: xmlTag(block, 'ht:approx_traffic'),
    trendUrl: xmlTag(block, 'link'),
  })).filter((item) => item.query);
  return items.slice(0, MAX_TOPICS);
}

/** Vite dev-server middleware for evidence-backed public Facebook activity. */
export function brandActivityApi(apiToken, actorId = 'automation_craft~facebook-search-scraper') {
  const cache = new Map();
  const inFlight = new Map();

  return {
    name: 'brand-research-activity-api',
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const path = new URL(request.url || '/', 'http://localhost').pathname;
        if (path === '/api/brand-research/activity/status') {
          if (request.method !== 'GET') return sendJson(response, 405, { error: 'Use GET for status.' });
          return sendJson(response, 200, { configured: Boolean(apiToken), actorId: actorId.replace('~', '/') });
        }
        if (path !== '/api/brand-research/activity') return next();
        if (request.method !== 'POST') {
          response.setHeader('Allow', 'POST');
          return sendJson(response, 405, { error: 'Use POST to discover brand activity.' });
        }
        if (!String(request.headers['content-type'] || '').toLowerCase().includes('application/json')) {
          return sendJson(response, 415, { error: 'Send the region as JSON.' });
        }
        if (!apiToken) return sendJson(response, 503, { error: 'Configure APIFY_API_TOKEN in the local environment to search public Facebook posts.' });

        const body = await readBody(request);
        if (body.tooLarge) return sendJson(response, 413, { error: 'The activity search request is too large.' });
        if (body.invalid) return sendJson(response, 400, { error: 'The request body must be valid JSON.' });
        const geo = String(body.value?.geo || 'NP').toUpperCase();
        if (!ALLOWED_REGIONS.has(geo)) return sendJson(response, 400, { error: 'Choose a supported region.' });

        const cached = cache.get(geo);
        if (cached && Date.now() - cached.savedAt < CACHE_MS) {
          return sendJson(response, 200, { ...cached.payload, cached: true });
        }

        let work = inFlight.get(geo);
        if (!work) {
          work = (async () => {
            const candidates = await getCandidateTopics(geo);
            if (!candidates.length) throw new Error('Google Trends returned no candidate topics for this region.');
            const endpoint = new URL('https://api.apify.com/v2/acts/' + actorId + '/run-sync-get-dataset-items');
            endpoint.search = new URLSearchParams({ timeout: '150', format: 'json', clean: 'true', limit: String(MAX_TOPICS * POSTS_PER_TOPIC + 20) }).toString();
            const actorResponse = await fetch(endpoint, {
              method: 'POST',
              headers: { Authorization: 'Bearer ' + apiToken, 'Content-Type': 'application/json' },
              body: JSON.stringify({
                searchQueries: candidates.map((item) => item.query),
                sortBy: 'recent',
                maxPostsPerQuery: POSTS_PER_TOPIC,
                maxPosts: MAX_TOPICS * POSTS_PER_TOPIC,
                startDate: '7 days',
                postSources: ['page', 'business_page'],
                includePersonalData: false,
                deepSearch: false,
                maxRunSeconds: 120,
              }),
              signal: AbortSignal.timeout(160_000),
            });
            const rows = await actorResponse.json().catch(() => ({}));
            if (!actorResponse.ok || !Array.isArray(rows)) {
              throw new Error(rows.error?.message || rows.message || 'Apify could not search public Facebook posts (HTTP ' + actorResponse.status + ').');
            }
            const summary = aggregateBrandTopics(candidates, rows, { recentWindowHours: 48, maxExamples: 4 });
            const payload = {
              ...summary,
              geo,
              source: 'Google Trends candidates + Apify public Facebook Page search',
              candidateCount: candidates.length,
              returnedPostCount: summary.returnedPostCount,
              cached: false,
              limits: { topics: MAX_TOPICS, postsPerTopic: POSTS_PER_TOPIC, days: 7, cacheMinutes: 10 },
            };
            return payload;
          })();
          inFlight.set(geo, work);
        }

        try {
          const payload = await work;
          cache.delete(geo);
          cache.set(geo, { payload, savedAt: Date.now() });
          while (cache.size > 20) cache.delete(cache.keys().next().value);
          return sendJson(response, 200, { ...payload, cached: false });
        } catch (error) {
          const timeout = error.name === 'TimeoutError' || error.name === 'AbortError';
          const status = timeout ? 504 : /Google Trends|Apify|public Facebook/i.test(error.message || '') ? 502 : 500;
          return sendJson(response, status, { error: timeout ? 'The public-post scan timed out. Try again later.' : error.message || 'Brand activity search failed.' });
        } finally {
          inFlight.delete(geo);
        }
      });
    },
  };
}
