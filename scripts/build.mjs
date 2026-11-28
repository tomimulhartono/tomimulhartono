// Generates the animated profile SVGs into ./dist (pushed to the `output` branch by CI).
import { mkdir, writeFile } from 'node:fs/promises';
import { getContributions, getIpsum, getRepos } from './lib.mjs';
import { renderWafScanner } from './waf-scanner.mjs';
import { renderSocTerminal } from './soc-terminal.mjs';
import { renderThreatReport } from './threat-report.mjs';

const OUT = process.argv[2] || 'dist';
await mkdir(OUT, { recursive: true });

const [days, ipsum, repos] = await Promise.all([getContributions(), getIpsum(), getRepos()]);

const files = {
  'waf-scanner.svg': renderWafScanner(days),
  'soc-terminal.svg': renderSocTerminal(ipsum),
  'threat-report.svg': renderThreatReport(repos, days),
};

for (const [name, svg] of Object.entries(files)) {
  await writeFile(`${OUT}/${name}`, svg);
  console.log(`wrote ${OUT}/${name} (${(svg.length / 1024).toFixed(1)} KB)`);
}
