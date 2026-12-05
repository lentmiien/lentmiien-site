const { createHash } = require('node:crypto');

const READ = 'hardware.watch.read';
const MANAGE = 'hardware.watch.manage';
const ROLE_BUNDLES = { admin: [READ, MANAGE], family: [], user: [] };
const MODEL = 'qwen3.8:27b-vllm';
const DAY = 24 * 60 * 60 * 1000;
const POLL_MS = DAY / 2;
const MAX_SOURCES = 32;
const FEED_ITEMS = 60;
const QUEUE_LIMIT = 2500;
const ACTIVE_REPORT_STATES = ['queued', 'processing', 'submitting', 'gateway_queued', 'gateway_running', 'analyzed'];
const WATCH = 'hardware-watch';
const STAGES = ['rumored', 'leaked', 'announced', 'released', 'available', 'benchmarked'];
const TYPES = ['GPU', 'CPU', 'Accelerator', 'Memory', 'Server', 'Workstation', 'Interconnect', 'Storage', 'Other'];
const KINDS = ['official', 'technical', 'news', 'analysis'];
const SPECS = {
  marketSegment: ['Market segment'],
  architecture: ['Architecture'],
  memoryGB: ['Memory capacity', 'GB'],
  memoryType: ['Memory type'],
  bandwidthGBs: ['Memory bandwidth', 'GB/s'],
  powerW: ['Rated power', 'W'],
  interface: ['Interface'],
  launchPriceUSD: ['Launch price', 'USD'],
  releaseDate: ['Release window'],
  linuxSupport: ['Linux support'],
};
const defaultRules = () => ({
  enabled: false, minScore: 90, minMemoryGB: null,
  stages: ['announced', 'released', 'available'], types: [...TYPES],
});
const seeds = [
  ['NVIDIA Newsroom', 'https://nvidianews.nvidia.com/rss.xml', 'official'],
  ['AMD Newsroom', 'https://newsroom.amd.com/rss.xml', 'official'],
  ['AMD Press Releases', 'https://ir.amd.com/news-events/press-releases/rss', 'official'],
  ['Intel Press Releases', 'https://www.intc.com/news-events/press-releases/rss', 'official'],
  ['AMD ROCm Blog', 'https://rocm.blogs.amd.com/blog/atom.xml', 'technical'],
  ['TechPowerUp', 'https://www.techpowerup.com/rss/news', 'news'],
  ['ServeTheHome', 'https://www.servethehome.com/feed/', 'news'],
  ['Phoronix', 'https://www.phoronix.com/rss.php', 'news'],
  ["Tom's Hardware", 'https://www.tomshardware.com/feeds.xml', 'news'],
  ['HPCwire', 'https://www.hpcwire.com/feed/', 'news'],
  ['Chips and Cheese', 'https://chipsandcheese.com/feed', 'analysis'],
  ['SK hynix', 'https://news.skhynix.com/feed/', 'official'],
  ['Samsung Semiconductor', 'https://news.samsung.com/global/category/products/semiconductors/feed', 'official'],
];

function nextMonday(date) {
  const result = new Date(date);
  result.setUTCHours(0, 0, 0, 0);
  const daysSinceMonday = (result.getUTCDay() + 6) % 7;
  result.setUTCDate(result.getUTCDate() + 7 - daysSinceMonday);
  return result;
}

function hash(value) {
  return createHash('sha256').update(value).digest('hex');
}

module.exports = { READ, MANAGE, ROLE_BUNDLES, MODEL, DAY, POLL_MS, MAX_SOURCES, FEED_ITEMS,
  QUEUE_LIMIT, ACTIVE_REPORT_STATES, WATCH, STAGES, TYPES, KINDS, SPECS, defaultRules, seeds, nextMonday, hash };
