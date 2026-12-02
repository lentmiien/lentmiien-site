const dns = require('node:dns');
const { isIP } = require('node:net');
const axios = require('axios');
const { XMLParser, XMLValidator } = require('fast-xml-parser');
const sanitizeHtml = require('sanitize-html');
const { isPublicIPv4 } = require('../connectivityProbe');
const { FEED_ITEMS, hash } = require('./definitions');

const BYTE_LIMIT = 6 * 1024 * 1024;
const TIMEOUT = 15000;
const redirects = new Set([301, 302, 303, 307, 308]);
const keywords = /\b(gpus?|cpus?|apu|vram|hbm\w*|gddr\w*|ddr[3456]\w*|dram|sodimm|lpddr\w*|memory|bandwidth|epyc|xeon|ryzen|threadripper|geforce|radeon|instinct|rocm|cuda|nvidia|amd|intel|hynix|accelerators?|processors?|motherboards?|workstations?|servers?|inference|chips?|chiplets?|interconnects?|infiniband|ethernet|nvlink|pcie|cxl|ssds?|mini[- ]?pc|soc|npu|tpu)\b/i;
const parser = new XMLParser({
  ignoreAttributes: false, removeNSPrefix: true, parseTagValue: false, maxNestedTags: 64,
});
class FeedError extends Error {}

function publicUrl(raw, { article = false, base } = {}) {
  if (typeof raw !== 'string' || !raw.trim() || raw.length > 2048 || /[\x00-\x20\\]/u.test(raw.trim())) return null;
  try {
    const url = new URL(raw.trim(), base);
    if (url.protocol !== 'https:' && !(article && url.protocol === 'http:')) return null;
    if (url.username || url.password || url.port || isIP(url.hostname)
      || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/i.test(url.hostname)
      || /\.(?:localhost|local|internal|lan|home|test|invalid|onion)$/.test(url.hostname)) return null;
    url.hash = '';
    if (article) {
      for (const key of [...url.searchParams.keys()]) {
        if (/^(?:utm_.*|fbclid|gclid)$/i.test(key)) url.searchParams.delete(key);
      }
    }
    return url.href.length <= 2048 ? url.href : null;
  } catch { return null; }
}

// The HTTP socket uses the address we checked. TLS still verifies the publisher hostname.
function publicLookup(hostname, options, callback) {
  dns.resolve4(hostname, (error, addresses) => {
    if (error) return callback(error);
    if (!addresses?.length || !addresses.every(isPublicIPv4)) return callback(new FeedError('unsafe_address'));
    return callback(null, options.all ? [{ address: addresses[0], family: 4 }] : addresses[0], 4);
  });
}

function plainText(value, max) {
  const raw = typeof value === 'string' ? value : value?.['#text'];
  if (typeof raw !== 'string') return '';
  return sanitizeHtml(raw.slice(0, 24000), { allowedTags: [], allowedAttributes: {} })
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    .replace(/[\s\u0000-\u001f]+/gu, ' ').trim().slice(0, max);
}

function entries(value) {
  return value == null || value === '' ? [] : Array.isArray(value) ? value : [value];
}

function parseFeed(xml, base) {
  if (typeof xml !== 'string' || Buffer.byteLength(xml) > BYTE_LIMIT || /<!\s*(?:doctype|entity)\b/i.test(xml)
    || XMLValidator.validate(xml) !== true) throw new FeedError('invalid_xml');
  let doc;
  try { doc = parser.parse(xml); } catch { throw new FeedError('invalid_xml'); }
  const channel = doc.rss?.channel ?? doc.RDF;
  if (channel === undefined && doc.feed === undefined) throw new FeedError('not_a_feed');
  const feedBase = publicUrl((channel || doc.feed)?.['@_base'], { article: true, base }) || base;
  const reports = new Map();
  for (const item of entries(channel?.item ?? doc.feed?.entry).slice(0, FEED_ITEMS)) {
    if (!item || typeof item !== 'object') continue;
    const link = entries(item.link).find(link => typeof link === 'string' || !link?.['@_rel'] || link['@_rel'] === 'alternate');
    const rawLink = typeof link === 'string' ? link : link?.['@_href'] || link?.['#text'];
    const guid = typeof item.guid === 'string' ? item.guid : item.guid?.['#text'];
    const itemBase = publicUrl(item['@_base'], { article: true, base: feedBase }) || feedBase;
    const url = rawLink ? publicUrl(rawLink, { article: true, base: itemBase }) : publicUrl(guid, { article: true });
    const title = plainText(item.title, 360);
    if (!url || !title) continue;
    const excerpt = plainText(item.description || item.summary || item.content || item.encoded, 3500);
    const published = Date.parse(item.pubDate || item.published || item.date || item.updated);
    reports.set(url, { _id: hash(url), url, title, excerpt, publishedAt: Number.isFinite(published) ? new Date(published) : null,
      relevant: keywords.test(title + ' ' + excerpt) });
  }
  return [...reports.values()];
}

function validator(value) {
  return typeof value === 'string' && value.length <= 512 && /^[\x20-\x7e]+$/.test(value) ? value : null;
}

async function fetchFeed(source, { client = axios, signal } = {}) {
  const deadline = AbortSignal.timeout(TIMEOUT);
  const abort = signal ? AbortSignal.any([deadline, signal]) : deadline;
  let url = publicUrl(source.url);
  const validatorUrl = source.validatorUrl || url;
  for (let hop = 0; hop <= 2; hop++) {
    if (!url) throw new FeedError('unsafe_url');
    const headers = { Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml', 'User-Agent': 'HardwareWatch/1.0' };
    if (url === validatorUrl && validator(source.etag)) headers['If-None-Match'] = source.etag;
    if (url === validatorUrl && validator(source.modified)) headers['If-Modified-Since'] = source.modified;
    const response = await client.get(url, {
      headers, lookup: publicLookup, family: 4, proxy: false, maxRedirects: 0, httpsAgent: false,
      timeout: TIMEOUT, signal: abort, maxContentLength: BYTE_LIMIT, responseType: 'text',
      transformResponse: [body => body], validateStatus: () => true,
    });
    if (response.status === 304) {
      if (!headers['If-None-Match'] && !headers['If-Modified-Since']) throw new FeedError('unexpected_304');
      return { unchanged: true };
    }
    if (redirects.has(response.status)) {
      url = publicUrl(response.headers.location, { base: url });
      continue;
    }
    if (response.status !== 200) throw new FeedError('http_' + response.status);
    return { articles: parseFeed(response.data, url), validatorUrl: url, etag: validator(response.headers.etag),
      modified: validator(response.headers['last-modified']) };
  }
  throw new FeedError('redirect_limit');
}

module.exports = { FeedError, publicUrl, publicLookup, parseFeed, fetchFeed, BYTE_LIMIT };
