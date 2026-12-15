const normalizeText = (value) => String(value || '').normalize('NFKC').replace(/\s+/g, ' ').trim();
const normalizeKey = (value) => normalizeText(value).toLocaleLowerCase();
const count = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
};
const validFacebookPostUrl = (value) => {
  try {
    const url = new URL(String(value || ''));
    const host = url.hostname.toLocaleLowerCase().replace(/^(www|m)\./, '');
    return url.protocol === 'https:' && (host === 'facebook.com' || host.endsWith('.facebook.com')) ? url.toString() : '';
  } catch {
    return '';
  }
};

/**
 * Convert one Apify Facebook search row into the small, privacy-conscious
 * shape consumed by Brand Pulse. Non-Page authors and invalid links are ignored.
 */
export function normalizeBrandPost(row, candidateTopics = []) {
  if (!row || typeof row !== 'object') return null;
  const authorType = normalizeKey(row.authorType);
  const isPage = row.authorIsBusinessPage === true || authorType === 'page' || authorType === 'business_page';
  if (!isPage) return null;

  const url = validFacebookPostUrl(row.url || row.topLevelUrl);
  const author = normalizeText(row.authorName || row.pageName);
  const rawTopic = normalizeText(row.query);
  const topic = candidateTopics.find((candidate) => normalizeKey(candidate.query) === normalizeKey(rawTopic));
  if (!url || !author || !topic) return null;

  const created = new Date(row.createdAt || row.createdAtUnix || '');
  const createdAt = Number.isFinite(created.getTime())
    ? (typeof row.createdAtUnix === 'number' && row.createdAtUnix < 10_000_000_000
      ? new Date(row.createdAtUnix * 1000).toISOString()
      : created.toISOString())
    : '';

  const authorId = normalizeText(row.authorPageId || row.authorId);
  return {
    id: normalizeText(row.postId || row.id || url),
    topic: topic.query,
    author,
    authorId: authorId ? 'page:' + authorId : 'name:' + normalizeKey(author),
    url,
    text: normalizeText(row.text || row.title).slice(0, 1200),
    createdAt,
    reactions: count(row.reactionCount),
    comments: count(row.commentCount),
    shares: count(row.shareCount),
    postType: normalizeText(row.postType || 'post').toLocaleLowerCase(),
  };
}

/**
 * Aggregate normalized public Page posts against the candidate topic list.
 * Topics with no matching evidence remain visible with zero counts so the UI
 * can distinguish an unverified search spike from observed brand activity.
 */
export function aggregateBrandTopics(candidateTopics, rawPosts, options = {}) {
  const now = Number.isFinite(options.now) ? options.now : Date.now();
  const recentWindowHours = Number.isFinite(options.recentWindowHours) && options.recentWindowHours > 0
    ? options.recentWindowHours
    : 48;
  const maxExamples = Number.isFinite(options.maxExamples) && options.maxExamples > 0
    ? Math.floor(options.maxExamples)
    : 4;
  const candidates = [];
  const seenTopics = new Set();

  for (const candidate of Array.isArray(candidateTopics) ? candidateTopics : []) {
    const query = normalizeText(candidate?.query);
    const key = normalizeKey(query);
    if (!query || seenTopics.has(key)) continue;
    seenTopics.add(key);
    candidates.push({ id: normalizeText(candidate.id) || key, query, traffic: normalizeText(candidate.traffic) });
  }

  const posts = (Array.isArray(rawPosts) ? rawPosts : [])
    .map((post) => normalizeBrandPost(post, candidates))
    .filter(Boolean);
  const topics = candidates.map((candidate) => {
    const evidence = posts.filter((post) => post.topic === candidate.query);
    const brandIds = new Set(evidence.map((post) => post.authorId));
    const recentBoundary = now - recentWindowHours * 60 * 60 * 1000;
    const recentPostCount = evidence.filter((post) => {
      const timestamp = new Date(post.createdAt).getTime();
      return Number.isFinite(timestamp) && timestamp >= recentBoundary && timestamp <= now;
    }).length;
    const interactions = evidence.reduce((sum, post) => sum + post.reactions + post.comments + post.shares, 0);
    const examples = [...evidence]
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
        || (b.reactions + b.comments + b.shares) - (a.reactions + a.comments + a.shares))
      .slice(0, maxExamples);

    return {
      ...candidate,
      brandCount: brandIds.size,
      postCount: evidence.length,
      recentPostCount,
      interactions,
      evidenceStatus: evidence.length ? 'observed' : 'no-observed-posts',
      examples,
    };
  }).sort((a, b) => b.brandCount - a.brandCount
    || b.recentPostCount - a.recentPostCount
    || b.interactions - a.interactions
    || a.query.localeCompare(b.query));

  return {
    source: 'Google Trends + public Facebook Page search',
    fetchedAt: new Date(now).toISOString(),
    candidateCount: candidates.length,
    returnedPostCount: posts.length,
    topics,
  };
}

// Decode the small set of entities commonly found in page metadata and text.
function decodeHtml(value) {
  return String(value || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)));
}

function readAttributes(tag) {
  const attributes = {};
  for (const match of tag.matchAll(/([\w:-]+)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/g)) {
    attributes[match[1].toLocaleLowerCase()] = decodeHtml(match[2].replace(/^["']|["']$/g, ''));
  }
  return attributes;
}

function safeHttpUrl(value, baseUrl) {
  try {
    const url = new URL(value, baseUrl);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

function normalizeHex(value) {
  const raw = String(value || '').replace(/^#/, '');
  if (/^[\da-f]{3}$/i.test(raw)) return '#' + raw.split('').map((part) => part + part).join('').toUpperCase();
  if (/^[\da-f]{6}$/i.test(raw)) return '#' + raw.toUpperCase();
  if (/^[\da-f]{4}$/i.test(raw)) return '#' + raw.slice(0, 3).split('').map((part) => part + part).join('').toUpperCase();
  if (/^[\da-f]{8}$/i.test(raw)) return '#' + raw.slice(0, 6).toUpperCase();
  return '';
}

function colorsFromCss(css) {
  const counts = new Map();
  const declarations = String(css || '').matchAll(/(?:^|[;{])\s*((?:--[\w-]+)|(?:color|background(?:-color)?|border(?:-[\w-]+)?|outline-color|fill|stroke))\s*:\s*([^;}]+)/gi);
  for (const declaration of declarations) {
    const value = declaration[2];
    for (const match of value.matchAll(/#[\da-f]{3,8}\b/gi)) {
      const hex = normalizeHex(match[0]);
      if (hex) counts.set(hex, (counts.get(hex) || 0) + 1);
    }
    for (const match of value.matchAll(/rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/gi)) {
      const channels = match.slice(1, 4).map(Number);
      if (channels.every((channel) => channel >= 0 && channel <= 255)) {
        const hex = '#' + channels.map((channel) => channel.toString(16).padStart(2, '0')).join('').toUpperCase();
        counts.set(hex, (counts.get(hex) || 0) + 1);
      }
    }
  }
  return [...counts].map(([hex, occurrences]) => ({ hex, occurrences }))
    .sort((a, b) => b.occurrences - a.occurrences).slice(0, 12);
}

/**
 * Extract observable identity clues from HTML and CSS supplied by a trusted
 * server-side fetcher. This helper performs no network access itself.
 */
export function extractWebsiteBrandProfile({ html = '', cssTexts = [], sourceUrl = '' } = {}) {
  const page = String(html);
  const baseUrl = safeHttpUrl(sourceUrl, sourceUrl);
  const meta = {};
  for (const tag of page.match(/<meta\b[^>]*>/gi) || []) {
    const attrs = readAttributes(tag);
    const key = (attrs.property || attrs.name || '').toLocaleLowerCase();
    if (key && attrs.content) meta[key] = attrs.content;
  }
  const titleText = decodeHtml(page.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
  const title = meta['og:title'] || titleText;
  const description = meta.description || meta['og:description'] || '';
  const themeColor = normalizeHex(meta['theme-color']);
  const iconTag = (page.match(/<link\b[^>]*>/gi) || []).find((tag) => /\brel\s*=\s*["'][^"']*icon/i.test(tag));
  const iconAttributes = iconTag ? readAttributes(iconTag) : {};
  const imageUrl = safeHttpUrl(meta['og:image'] || iconAttributes.href || '', baseUrl);

  const inlineStyles = [...page.matchAll(/\bstyle\s*=\s*("[^"]*"|'[^']*')/gi)]
    .map((match) => match[1].slice(1, -1)).join(';');
  const styleBlocks = [...page.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)]
    .map((match) => match[1]).join('\n');
  const observedColors = colorsFromCss([page, inlineStyles, styleBlocks, ...(Array.isArray(cssTexts) ? cssTexts : [])].join('\n'));
  if (themeColor && !observedColors.some((color) => color.hex === themeColor)) observedColors.unshift({ hex: themeColor, occurrences: 1 });

  const pageSummaryText = decodeHtml(page
    .replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, 1600);

  return {
    sourceUrl: baseUrl,
    title: decodeHtml(title).slice(0, 200),
    description: decodeHtml(description).slice(0, 600),
    imageUrl,
    themeColor,
    observedColors: observedColors.slice(0, 12),
    pageSummaryText,
  };
}
