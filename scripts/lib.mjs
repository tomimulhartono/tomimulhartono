// Shared helpers for the profile SVG generators. No dependencies: Node 20+ (global fetch).

export const USER = process.env.PROFILE_USER || 'tomimulhartono';
const TOKEN = process.env.GITHUB_TOKEN || '';

export const C = {
  bg: '#080A0F',
  panel: '#0D1117',
  border: '#1F2937',
  grid: '#94A3B8',
  text: '#E2E8F0',
  dim: '#64748B',
  cyan: '#00E5FF',
  violet: '#8B5CF6',
  green: '#22C55E',
  amber: '#F59E0B',
  red: '#EF4444',
};

export const FONT_MONO = "'JetBrains Mono','SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace";

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export const fmt = (n) => Number(n).toLocaleString('en-US');

async function get(url, { json = false, auth = false } = {}) {
  const headers = { 'User-Agent': 'profile-svg-generator' };
  if (auth && TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
  if (json) headers.Accept = 'application/vnd.github+json';
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`);
  return json ? res.json() : res.text();
}

/** Contribution calendar from the public profile page: [{date, level, count, week, day}] */
export async function getContributions(user = USER) {
  const html = await get(`https://github.com/users/${user}/contributions`);
  const counts = new Map();
  for (const m of html.matchAll(/for="(contribution-day-component-\d+-\d+)"[^>]*>\s*(No|\d+) contributions?/g)) {
    counts.set(m[1], m[2] === 'No' ? 0 : Number(m[2]));
  }
  const days = [];
  for (const m of html.matchAll(/<td[^>]*?data-date="([\d-]+)"[^>]*?id="(contribution-day-component-(\d+)-(\d+))"[^>]*?data-level="(\d)"/g)) {
    const [, date, id, day, week, level] = m;
    days.push({ date, level: Number(level), count: counts.get(id) ?? 0, week: Number(week), day: Number(day) });
  }
  if (!days.length) throw new Error('No contribution cells parsed (GitHub markup changed?)');
  return days;
}

/** Public, non-fork repos with their language byte counts. */
export async function getRepos(user = USER) {
  const repos = (await get(`https://api.github.com/users/${user}/repos?per_page=100&type=owner`, { json: true, auth: true }))
    .filter((r) => !r.fork && r.name !== user);
  await Promise.all(
    repos.map(async (r) => {
      r.langs = await get(r.languages_url, { json: true, auth: true }).catch(() => ({}));
    }),
  );
  return repos;
}

export async function getIpsum() {
  return get('https://raw.githubusercontent.com/stamparm/ipsum/master/ipsum.txt');
}

/** Small deterministic hash so "blocked" cells stay stable between runs of the same day. */
export function hash(str) {
  let h = 2166136261;
  for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967295;
}

export const OWNER = 'Tomi Mulhartono';
export const OWNER_URL = 'https://github.com/tomimulhartono';

/** Copyright watermark: machine-readable metadata plus a small visible credit. */
export function copyrightMetadata(year = new Date().getUTCFullYear()) {
  return `
  <metadata>© ${year} ${esc(OWNER)} (${OWNER_URL}). All rights reserved. Not licensed for reuse.</metadata>`;
}

export function windowChrome(w, h, title) {
  return `${copyrightMetadata()}
  <rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="12" fill="${C.bg}" stroke="${C.border}"/>
  <path d="M0.5 36 H${w - 0.5}" stroke="${C.border}"/>
  <circle cx="22" cy="18" r="5.5" fill="#FF5F57"/><circle cx="40" cy="18" r="5.5" fill="#FEBC2E"/><circle cx="58" cy="18" r="5.5" fill="#28C840"/>
  <text x="${w / 2}" y="23" text-anchor="middle" class="mono" font-size="12" fill="${C.dim}">${esc(title)}</text>
  <text x="${w - 16}" y="22" text-anchor="end" font-family="${FONT_MONO}" font-size="10" fill="${C.dim}" fill-opacity="0.75">© ${esc(OWNER)}</text>`;
}
