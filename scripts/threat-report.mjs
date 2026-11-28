// Threat Report: GitHub stats styled as a SOC posture card (self-hosted, no third-party stats service).
import { C, FONT_MONO, esc, fmt, windowChrome } from './lib.mjs';

const LANG_COLORS = ['#00E5FF', '#8B5CF6', '#22C55E', '#F59E0B', '#EF4444', '#EC4899'];

export function renderThreatReport(repos, days) {
  const stars = repos.reduce((s, r) => s + r.stargazers_count, 0);
  const forks = repos.reduce((s, r) => s + r.forks_count, 0);
  const commits = days.reduce((s, d) => s + d.count, 0);
  const active = days.filter((d) => d.count > 0).length;

  // Current streak (ending today or yesterday).
  let streak = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].count > 0) streak++;
    else if (i === days.length - 1) continue;
    else break;
  }

  const bytes = {};
  const MARKUP = new Set(['CSS', 'SCSS', 'Less', 'HTML']); // mostly vendored theme assets
  for (const r of repos) for (const [k, v] of Object.entries(r.langs || {})) if (!MARKUP.has(k)) bytes[k] = (bytes[k] || 0) + v;
  const total = Object.values(bytes).reduce((a, b) => a + b, 0) || 1;
  const langs = Object.entries(bytes).sort((a, b) => b[1] - a[1]).slice(0, 6);

  const W = 860;
  const H = 250;
  const metrics = [
    ['assets (public repos)', fmt(repos.length), C.cyan],
    ['contributions / 1y', fmt(commits), C.green],
    ['active days / 1y', fmt(active), C.violet],
    ['current streak', `${streak}d`, C.amber],
    ['stars', fmt(stars), C.text],
    ['forks', fmt(forks), C.text],
  ];

  const metricSvg = metrics
    .map(([label, value, color], i) => {
      const x = 32 + (i % 2) * 190;
      const y = 78 + Math.floor(i / 2) * 52;
      return `<g class="fade" style="animation-delay:${i * 0.12}s">
      <text x="${x}" y="${y}" class="mono" font-size="10.5" fill="${C.dim}">${esc(label)}</text>
      <text x="${x}" y="${y + 24}" class="mono" font-size="20" font-weight="700" fill="${color}">${esc(value)}</text></g>`;
    })
    .join('');

  // Language exposure: stacked bar + legend.
  const bx = 440;
  const bw = W - bx - 32;
  let acc = 0;
  const seg = langs
    .map(([, v], i) => {
      const w = (v / total) * bw;
      const r = `<rect x="${(bx + acc).toFixed(1)}" y="88" width="${w.toFixed(1)}" height="10" fill="${LANG_COLORS[i]}"/>`;
      acc += w;
      return r;
    })
    .join('');
  const legend = langs
    .map(([name, v], i) => {
      const x = bx + (i % 2) * (bw / 2);
      const y = 126 + Math.floor(i / 2) * 26;
      return `<circle cx="${x + 5}" cy="${y - 4}" r="5" fill="${LANG_COLORS[i]}"/>
      <text x="${x + 16}" y="${y}" class="mono" font-size="12" fill="${C.text}">${esc(name)} <tspan fill="${C.dim}">${((v / total) * 100).toFixed(1)}%</tspan></text>`;
    })
    .join('');

  const now = new Date().toISOString().slice(0, 10);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="GitHub statistics styled as a security posture report">
  <title>Threat report: GitHub stats</title>
  <defs>
    <clipPath id="bar"><rect x="${bx}" y="88" width="${bw}" height="10" rx="5"/></clipPath>
    <style>
      .mono{font-family:${FONT_MONO}}
      .fade{opacity:0;animation:fade .6s ease-out forwards}
      @keyframes fade{to{opacity:1}}
      .grow{transform-origin:${bx}px 0;transform:scaleX(0);animation:grow 1.4s .3s cubic-bezier(.2,.8,.2,1) forwards}
      @keyframes grow{to{transform:scaleX(1)}}
    </style>
  </defs>
  ${windowChrome(W, H, `posture-report --subject ${'@'}tomimulhartono --period 365d`)}
  <text x="32" y="58" class="mono" font-size="11" font-weight="700" fill="${C.cyan}">▌ ACTIVITY</text>
  <text x="${bx}" y="58" class="mono" font-size="11" font-weight="700" fill="${C.violet}">▌ LANGUAGE EXPOSURE</text>
  <path d="M410 50 V${H - 40}" stroke="${C.border}"/>
  ${metricSvg}
  <rect x="${bx}" y="88" width="${bw}" height="10" rx="5" fill="#111827"/>
  <g clip-path="url(#bar)"><g class="grow">${seg}</g></g>
  ${legend}
  <text x="32" y="${H - 14}" class="mono" font-size="10" fill="${C.dim}">status: <tspan fill="${C.green}">NOMINAL</tspan> · generated ${now} · excludes forks, private repos &amp; CSS/HTML</text>
</svg>`;
}
