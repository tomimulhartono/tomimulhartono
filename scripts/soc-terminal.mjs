// SOC terminal: replays a threat-intel ingest of the real IPsum feed (stamparm/ipsum) as an animated shell.
import { C, FONT_MONO, esc, fmt, windowChrome } from './lib.mjs';

const DUR = 16; // seconds per loop

export function parseIpsum(txt) {
  const updated = (txt.match(/# Last update:\s*(.+)/) || [])[1]?.trim() ?? 'unknown';
  const rows = [];
  for (const line of txt.split('\n')) {
    if (!line || line.startsWith('#')) continue;
    const [ip, n] = line.trim().split(/\s+/);
    if (ip && n) rows.push({ ip, lists: Number(n) });
  }
  const hist = new Map();
  for (const r of rows) hist.set(r.lists, (hist.get(r.lists) || 0) + 1);
  return { updated, rows, hist };
}

const mask = (ip) => ip.replace(/\.\d+$/, '.xxx');

export function renderSocTerminal(txt) {
  const { updated, rows, hist } = parseIpsum(txt);
  const top = rows.slice(0, 5); // feed is sorted by list count, desc
  const maxLists = rows.reduce((m, r) => Math.max(m, r.lists), 0);
  const highConf = rows.filter((r) => r.lists >= 3).length;

  const histRows = [...hist.entries()].sort((a, b) => b[0] - a[0]);
  const histMax = Math.max(...histRows.map(([, n]) => n));

  // Each entry: [kind, content]. kind: cmd | ok | out | raw(html)
  const L = [];
  L.push(['cmd', 'soc@blue-team:~$ ./ingest --feed ipsum --min-lists 1']);
  L.push(['ok', `feed timestamp ........ ${updated}`]);
  L.push(['ok', `indicators loaded ..... ${fmt(rows.length)} IPv4`]);
  L.push(['ok', `high confidence (3+) .. ${fmt(highConf)} → candidate blocklist`]);
  L.push(['cmd', 'soc@blue-team:~$ ./top-offenders --limit 5 --mask']);
  for (const r of top) {
    const bar = '█'.repeat(Math.round((r.lists / maxLists) * 14)).padEnd(14, '░');
    L.push(['raw', `<tspan fill="${C.amber}">  ${esc(mask(r.ip).padEnd(17))}</tspan><tspan fill="${C.red}">${bar}</tspan><tspan fill="${C.dim}">  ${r.lists} lists</tspan>`]);
  }
  L.push(['cmd', 'soc@blue-team:~$ ./histogram --by lists']);
  for (const [lists, n] of histRows) {
    const bar = '▇'.repeat(Math.max(1, Math.round((Math.log10(n + 1) / Math.log10(histMax + 1)) * 22)));
    L.push(['raw', `<tspan fill="${C.dim}">  ${String(lists).padStart(2)} lists │ </tspan><tspan fill="${C.violet}">${bar}</tspan><tspan fill="${C.text}"> ${fmt(n)}</tspan>`]);
  }

  const lineH = 19;
  const W = 860;
  const H = 70 + (L.length + 1) * lineH + 14;
  const reveal = 0.72; // all lines visible by 72% of the loop
  const css = [];

  const lines = L.map(([kind, body], i) => {
    const t = ((i / L.length) * reveal * 100).toFixed(2);
    css.push(`.l${i}{animation:l${i} ${DUR}s steps(1,end) infinite}@keyframes l${i}{0%,${t}%{opacity:0}${(Number(t) + 0.01).toFixed(2)}%,97%{opacity:1}100%{opacity:0}}`);
    let content;
    if (kind === 'cmd') {
      const [prompt, cmd] = body.split('$ ');
      content = `<tspan fill="${C.green}">${esc(prompt)}$</tspan><tspan fill="${C.text}"> ${esc(cmd)}</tspan>`;
    } else if (kind === 'ok') {
      content = `<tspan fill="${C.cyan}">  [+] </tspan><tspan fill="${C.text}">${esc(body)}</tspan>`;
    } else content = body;
    return `<text x="24" y="${66 + i * lineH}" class="mono l${i}" font-size="12.5" xml:space="preserve" opacity="0">${content}</text>`;
  }).join('\n  ');

  const caretY = 66 + L.length * lineH;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Terminal replaying a threat intelligence feed ingest">
  <title>SOC terminal: IPsum threat intel feed</title>
  <defs><style>
    .mono{font-family:${FONT_MONO}}
    .caret{animation:blink 1s step-end infinite}@keyframes blink{50%{opacity:0}}
    ${css.join('\n    ')}
  </style></defs>
  ${windowChrome(W, H, 'soc@blue-team: ~/threat-intel')}
  ${lines}
  <text x="24" y="${caretY}" class="mono" font-size="12.5"><tspan fill="${C.green}">soc@blue-team:~$</tspan><tspan class="caret" fill="${C.cyan}"> █</tspan></text>
  <text x="${W - 20}" y="${H - 12}" text-anchor="end" class="mono" font-size="10" fill="${C.dim}">source: github.com/stamparm/ipsum · refreshed daily via GitHub Actions</text>
</svg>`;
}
