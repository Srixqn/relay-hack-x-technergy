import { lookup as dnsLookup } from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import { extractWebsiteBrandProfile } from '../src/brandResearch.js';

const MAX_REDIRECTS = 3;
const MAX_HTML_BYTES = 1_000_000;
const MAX_CSS_BYTES = 250_000;
const MAX_STYLESHEETS = 5;
const TIMEOUT_MS = 8000;

function ipv4Number(address) {
  return address.split('.').reduce((value, octet) => (value * 256 + Number(octet)) >>> 0, 0);
}

function inCidr(address, base, bits) {
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
  return (ipv4Number(address) & mask) === (ipv4Number(base) & mask);
}

function isPublicAddress(address) {
  if (net.isIPv4(address)) {
    const blocked = [
      ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
      ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24],
      ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16],
      ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24],
      ['224.0.0.0', 4], ['240.0.0.0', 4],
    ];
    return !blocked.some(([base, bits]) => inCidr(address, base, bits));
  }
  if (net.isIPv6(address)) {
    const normalized = address.toLowerCase().split('%')[0];
    const firstHextet = parseInt(normalized.split(':')[0] || '0', 16);
    return firstHextet >= 0x2000 && firstHextet < 0x4000
      && !normalized.startsWith('2001:db8:')
      && !normalized.startsWith('2002:');
  }
  return false;
}

async function resolvePublicUrl(rawUrl) {
  let url;
  try { url = new URL(rawUrl); } catch { throw new Error('Enter a valid website URL.'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Use a public HTTP or HTTPS website URL without embedded credentials.');
  }
  if (url.port && !['80', '443'].includes(url.port)) {
    throw new Error('For safety, website analysis only follows standard HTTP and HTTPS ports.');
  }
  const hostname = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local')) {
    throw new Error('Private and local addresses cannot be analyzed.');
  }
  let addresses;
  if (net.isIP(hostname)) addresses = [{ address: hostname, family: net.isIP(hostname) }];
  else {
    try { addresses = await dnsLookup(hostname, { all: true, verbatim: true }); }
    catch { throw new Error('The website hostname could not be resolved.'); }
  }
  if (!addresses.length || addresses.some((entry) => !isPublicAddress(entry.address))) {
    throw new Error('The website must resolve only to public IP addresses.');
  }
  return { url, hostname, address: addresses[0].address, family: addresses[0].family };
}

function getResponse(url, resolved, maxBytes) {
  return new Promise((resolve, reject) => {
    const transport = url.protocol === 'https:' ? https : http;
    const { address, family } = resolved;
    const request = transport.request({
      protocol: url.protocol,
      hostname: resolved.hostname,
      port: url.port || (url.protocol === 'https:' ? 443 : 80),
      path: url.pathname + url.search,
      method: 'GET',
      agent: false,
      family,
      lookup: (_hostname, _options, callback) => callback(null, address, family),
      ...(url.protocol === 'https:' && !net.isIP(resolved.hostname) ? { servername: resolved.hostname } : {}),
      headers: {
        'User-Agent': 'BrandResearch/0.1 (website identity inspection)',
        Accept: 'text/html,application/xhtml+xml,text/css;q=0.9',
      },
    }, (response) => {
      const chunks = [];
      let size = 0;
      response.on('data', (chunk) => {
        size += chunk.length;
        if (size > maxBytes) {
          request.destroy(new Error('The website response exceeds the size limit.'));
          return;
        }
        chunks.push(chunk);
      });
      response.on('end', () => resolve({
        status: response.statusCode || 0,
        headers: response.headers,
        body: Buffer.concat(chunks).toString('utf8'),
      }));
      response.on('error', reject);
    });
    request.setTimeout(TIMEOUT_MS, () => request.destroy(new Error('The website took too long to respond.')));
    request.on('error', reject);
    request.end();
  });
}

async function requestPublicText(rawUrl, maxBytes, redirects = 0, previousProtocol = '') {
  const resolved = await resolvePublicUrl(rawUrl);
  if (previousProtocol === 'https:' && resolved.url.protocol !== 'https:') {
    throw new Error('The website redirected from HTTPS to insecure HTTP.');
  }
  const response = await getResponse(resolved.url, resolved, maxBytes);
  if ([301, 302, 303, 307, 308].includes(response.status)) {
    if (redirects >= MAX_REDIRECTS) throw new Error('The website redirected too many times.');
    const location = response.headers.location;
    if (!location) throw new Error('The website returned a redirect without a destination.');
    return requestPublicText(new URL(location, resolved.url).href, maxBytes, redirects + 1, resolved.url.protocol);
  }
  if (response.status < 200 || response.status >= 300) {
    throw new Error('The website returned HTTP ' + response.status + '.');
  }
  return { text: response.body, contentType: String(response.headers['content-type'] || ''), finalUrl: resolved.url.href };
}

function tagAttributes(tag) {
  const attributes = {};
  for (const match of tag.matchAll(/([\w:-]+)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/g)) {
    attributes[match[1].toLowerCase()] = match[2].replace(/^["']|["']$/g, '');
  }
  return attributes;
}

function stylesheetUrls(html, baseUrl) {
  const found = [];
  for (const tag of String(html).match(/<link\b[^>]*>/gi) || []) {
    const attributes = tagAttributes(tag);
    if (!String(attributes.rel || '').toLowerCase().split(/\s+/).includes('stylesheet') || !attributes.href) continue;
    try {
      const url = new URL(attributes.href.replace(/&amp;/g, '&'), baseUrl);
      if (['http:', 'https:'].includes(url.protocol) && !found.includes(url.href)) found.push(url.href);
    } catch { /* Ignore malformed stylesheet links. */ }
    if (found.length >= MAX_STYLESHEETS) break;
  }
  return found;
}

/**
 * Safely fetch a public brand website and a few linked stylesheets, then
 * extract the identity clues visible in that source. No cookies or auth sent.
 */
export async function inspectBrandWebsite(rawUrl) {
  const page = await requestPublicText(rawUrl, MAX_HTML_BYTES);
  if (!/text\/html|application\/xhtml\+xml/i.test(page.contentType)) {
    throw new Error('The link did not return an HTML page.');
  }
  const cssUrls = stylesheetUrls(page.text, page.finalUrl);
  const cssResults = await Promise.all(cssUrls.map(async (cssUrl) => {
    try {
      const result = await requestPublicText(cssUrl, MAX_CSS_BYTES);
      return /text\/css/i.test(result.contentType) ? result.text : '';
    } catch {
      return '';
    }
  }));
  const cssTexts = cssResults.filter(Boolean);
  return {
    ...extractWebsiteBrandProfile({ html: page.text, cssTexts, sourceUrl: page.finalUrl }),
    stylesheetsRead: cssTexts.length,
    fetchedAt: new Date().toISOString(),
  };
}
