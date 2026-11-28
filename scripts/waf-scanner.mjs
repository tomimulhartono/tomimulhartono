// WAF Scanner: a firewall beam sweeps the contribution graph. Every day is a "request";
// days with commits are allowed traffic, a few deterministic cells get flagged and blocked.
import { C, FONT_MONO, esc, fmt, hash, windowChrome } from './lib.mjs';

const CELL = 12;
const GAP = 3;
const STEP = CELL + GAP;
const X0 = 60;
const Y0 = 78;
const DUR = 9; // seconds per sweep
const SWEEP_END = 0.82; // fraction of the cycle the beam takes to cross

const LEVEL_FILL = ['#111827', '#0E4F5C', '#0891B2', '#06B6D4', C.cyan];
const RULES = ['SQLi', 'XSS', 'RCE', 'LFI', 'BOT', 'SSRF', 'L7-DDOS', 'PATH-TRAV'];

export function renderWafScanner(days) {
  const weeks = Math.max(...days.map((d) => d.week)) + 1;
  const gridW = weeks * STEP - GAP;
  const W = X0 + gridW + 40;
  const H = 272;
  const today = days[days.length - 1].date;

  const cells = days.map((d) => {
    const blocked = d.count === 0 && hash(d.date + today) < 0.045;
    return { ...d, blocked, x: X0 + d.week * STEP, y: Y0 + d.day * STEP };
  });

  const blocked = cells.filter((c) => c.blocked);
  const allowed = cells.filter((c) => c.count > 0);
  const commits = cells.reduce((s, c) => s + c.count, 0);

  // When does the beam reach a column (as % of the cycle)?
  const reach = (x) => (((x - X0) / gridW) * SWEEP_END * 100).toFixed(2);

  const keyframes = [];
  const rects = cells
    .map((c, i) => {
      const base = LEVEL_FILL[c.level];
      const t = Number(reach(c.x));
      if (c.blocked) {
        const t1 = Math.min(t + 1.2, 99).toFixed(2);
        keyframes.push(
          `@keyframes b${i}{0%,${t}%{fill:${base}}${t1}%{fill:#FFF}${(Number(t1) + 1).toFixed(2)}%,96%{fill:${C.red}}100%{fill:${base}}}`,
        );
        return `<rect x="${c.x}" y="${c.y}" width="${CELL}" height="${CELL}" rx="2.5" fill="${base}" style="animation:b${i} ${DUR}s linear infinite"/>`;
      }
      if (c.count > 0) {
        const t1 = Math.min(t + 1.5, 99).toFixed(2);
        keyframes.push(
          `@keyframes a${i}{0%,${t}%{fill:${base}}${t1}%{fill:${C.green}}${Math.min(Number(t1) + 8, 99.5).toFixed(2)}%,100%{fill:${base}}}`,
        );
        return `<rect x="${c.x}" y="${c.y}" width="${CELL}" height="${CELL}" rx="2.5" fill="${base}" style="animation:a${i} ${DUR}s linear infinite"/>`;
      }
      return `<rect x="${c.x}" y="${c.y}" width="${CELL}" height="${CELL}" rx="2.5" fill="${base}"/>`;
    })
    .join('');

  // Labels that pop above blocked cells as the beam passes.
  let lastTagX = -1e9;
  const tags = blocked
    .filter((c) => (c.x - lastTagX >= 48 ? ((lastTagX = c.x), true) : false))
    .map((c, i) => {
      const t = Number(reach(c.x));
      const rule = RULES[Math.floor(hash(c.date) * RULES.length)];
      const name = `t${i}`;
      keyframes.push(
        `@keyframes ${name}{0%,${t}%{opacity:0}${(t + 1.5).toFixed(2)}%,${Math.min(t + 14, 95).toFixed(2)}%{opacity:1}${Math.min(t + 17, 98).toFixed(2)}%,100%{opacity:0}}`,
      );
      const tx = Math.min(Math.max(c.x + CELL / 2, X0 + 20), X0 + gridW - 20);
      return `<g style="animation:${name} ${DUR}s linear infinite" opacity="0">
        <text x="${tx}" y="${Y0 - 10}" text-anchor="middle" class="mono" font-size="9.5" font-weight="700" fill="${C.red}">${rule}</text>
        <path d="M${c.x + CELL / 2} ${Y0 - 6} V${c.y}" stroke="${C.red}" stroke-opacity=".5" stroke-dasharray="2 2"/>
      </g>`;
    })
    .join('');

  const months = [];
  let last = '';
  for (const c of cells.filter((c) => c.day === 0)) {
    const m = new Date(c.date + 'T00:00:00Z').toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
    if (m !== last) months.push(`<text x="${c.x}" y="${Y0 + 7 * STEP + 14}" class="mono" font-size="10" fill="${C.dim}">${m}</text>`);
    last = m;
  }

  const beamTravel = gridW + 20;
  keyframes.push(
    `@keyframes beam{0%{transform:translateX(0);opacity:0}3%{opacity:1}${SWEEP_END * 100}%{transform:translateX(${beamTravel}px);opacity:1}${SWEEP_END * 100 + 3}%,100%{transform:translateX(${beamTravel}px);opacity:0}}`,
  );

  const statY = H - 46;
  const stat = (x, label, value, color) => `
    <text x="${x}" y="${statY}" class="mono" font-size="10.5" fill="${C.dim}">${label}</text>
    <text x="${x}" y="${statY + 22}" class="mono" font-size="17" font-weight="700" fill="${color}">${value}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="WAF scanner sweeping the GitHub contribution graph">
  <title>WAF scanner: contribution traffic inspection</title>
  <defs>
    <linearGradient id="beamG" x1="0" x2="1">
      <stop offset="0" stop-color="${C.cyan}" stop-opacity="0"/>
      <stop offset=".85" stop-color="${C.cyan}" stop-opacity=".28"/>
      <stop offset="1" stop-color="${C.cyan}" stop-opacity=".95"/>
    </linearGradient>
    <style>
      .mono{font-family:${FONT_MONO}}
      .beam{animation:beam ${DUR}s cubic-bezier(.4,0,.6,1) infinite}
      .blink{animation:blink 1.2s step-end infinite}
      @keyframes blink{50%{opacity:0}}
      ${keyframes.join('\n      ')}
    </style>
  </defs>
  ${windowChrome(W, H, 'edge-waf :: inspecting contribution traffic')}
  <circle cx="${X0 + 4}" cy="54" r="4" fill="${C.green}" class="blink"/>
  <text x="${X0 + 14}" y="58" class="mono" font-size="11" fill="${C.text}">LIVE · ruleset owasp-crs + custom · mode=block</text>
  <text x="${W - 40}" y="58" text-anchor="end" class="mono" font-size="11" fill="${C.dim}">last sync ${esc(today)}</text>
  ${['Mon', 'Wed', 'Fri'].map((d, i) => `<text x="${X0 - 10}" y="${Y0 + (i * 2 + 1) * STEP + 10}" text-anchor="end" class="mono" font-size="9.5" fill="${C.dim}">${d}</text>`).join('')}
  ${rects}
  ${months.join('')}
  ${tags}
  <g class="beam">
    <rect x="${X0 - 70}" y="${Y0 - 4}" width="70" height="${7 * STEP + 5}" fill="url(#beamG)"/>
    <rect x="${X0 - 2}" y="${Y0 - 8}" width="2" height="${7 * STEP + 13}" fill="${C.cyan}"/>
  </g>
  <path d="M24 ${statY - 18} H${W - 24}" stroke="${C.border}"/>
  ${stat(40, 'requests inspected', fmt(cells.length), C.text)}
  ${stat(220, 'allowed (commit days)', fmt(allowed.length), C.green)}
  ${stat(420, 'contributions passed', fmt(commits), C.cyan)}
  ${stat(590, 'blocked by rule', fmt(blocked.length), C.red)}
  <g transform="translate(${W - 210} ${statY + 4})" class="mono" font-size="10" fill="${C.dim}">
    <rect width="10" height="10" rx="2" fill="${C.green}"/><text x="15" y="9">allow</text>
    <rect x="62" width="10" height="10" rx="2" fill="${C.red}"/><text x="77" y="9">block</text>
    <rect x="124" width="10" height="10" rx="2" fill="${LEVEL_FILL[0]}" stroke="${C.border}"/><text x="139" y="9">idle</text>
  </g>
</svg>`;
}
