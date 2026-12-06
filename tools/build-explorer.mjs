import { readdir, readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { args, cli, inside, isMain, json, string, writeOutput } from './shared.mjs';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const sandboxPolicy = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; ' +
  'script-src \'unsafe-inline\'; style-src \'unsafe-inline\' data:; img-src data: blob:; ' +
  'font-src data:; media-src data: blob:; base-uri \'none\'; form-action \'none\'">';

const styles = `
:root{color-scheme:light dark;font:14px/1.5 system-ui;--canvas:#f5f5f5;--panel:#fff;--fg:#202020;--muted:#555;--line:#dedede;--selected:#dedede}
:root[data-theme=light]{color-scheme:light}
:root[data-theme=dark]{color-scheme:dark;--canvas:#171717;--panel:#242424;--fg:#f2f2f2;--muted:#bcbcbc;--line:#464646;--selected:#505050}
@media(prefers-color-scheme:dark){:root:not([data-theme]){--canvas:#171717;--panel:#242424;--fg:#f2f2f2;--muted:#bcbcbc;--line:#464646;--selected:#505050}}
body{margin:0;background:var(--canvas);color:var(--fg)}
main{max-width:1600px;margin:auto;padding:clamp(16px,4vw,48px)}
h1{font-size:clamp(24px,3vw,36px);letter-spacing:-.04em;margin:0}h2{font-size:16px;margin:0}
p{white-space:pre-line;margin:6px 0;color:var(--muted)}[hidden]{display:none!important}
.toolbar,.choices,.swatches{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.toolbar{margin:22px 0}.toolbar div{display:flex;gap:2px;padding:3px;background:var(--panel);border:1px solid var(--line);border-radius:24px}
button,textarea{font:inherit;color:inherit;background:var(--panel);border:1px solid var(--line)}
button{cursor:pointer;border-radius:20px;min-height:36px;padding:0 14px}button:hover,button[aria-pressed=true]{background:var(--selected)}
:focus-visible{outline:2px solid #6999ff;outline-offset:2px}
#candidates{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:16px;margin-top:12px}
#candidates[data-layout=focus]{grid-template-columns:minmax(0,1fr)}
article,footer{background:var(--panel);border:1px solid var(--line);border-radius:24px;padding:16px;min-width:0}
article:has(iframe:focus){outline:2px solid #6999ff}
.viewport{overflow:auto;margin-top:12px;border:1px solid var(--line);border-radius:16px;background:var(--canvas)}
iframe{display:block;width:var(--preview-width,1440px);height:var(--preview-height,900px);margin:auto;border:0;background:#fff}
[data-size=mobile]{--preview-width:390px;--preview-height:844px}
.swatches span{display:inline-flex;align-items:center;gap:4px;color:var(--muted);font-size:12px}
.swatches i{width:16px;height:16px;border-radius:50%;background:var(--swatch);border:1px solid var(--line)}
footer{margin-top:16px}textarea{display:block;box-sizing:border-box;width:100%;border-radius:16px;padding:10px;margin:8px 0;resize:vertical}output{margin-left:8px}
`;

const script = `
const panel = document.querySelector('#candidates');
const controls = document.querySelectorAll('[data-group]');
const choices = [...document.querySelectorAll('[data-choice]')];
let selected = choices[0];
function render() {
  for (const button of choices) {
    const active = button === selected;
    button.setAttribute('aria-pressed', active);
    document.getElementById(button.dataset.choice).hidden = panel.dataset.layout === 'focus' && !active;
  }
}
for (const button of controls) button.addEventListener('click', () => {
  const { group, value } = button.dataset;
  (group === 'theme' ? document.documentElement : panel).dataset[group] = value;
  for (const peer of controls) if (peer.dataset.group === group) peer.setAttribute('aria-pressed', peer === button);
  render();
});
for (const button of choices) button.addEventListener('click', () => {
  selected = button;
  render();
});
document.querySelector('#copy').addEventListener('click', async () => {
  const feedback = document.querySelector('#feedback').value.trim();
  const result = document.querySelector('#result');
  const text = document.querySelector('h1').textContent + '\\nSelected: ' + selected.textContent +
    (feedback ? '\\nFeedback: ' + feedback : '');
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const field = document.createElement('textarea');
    field.value = text;
    result.replaceChildren(field);
    field.select();
    if (!document.execCommand('copy')) {
      field.setAttribute('aria-label', 'Decision text. Press your copy shortcut.');
      return;
    }
  }
  result.textContent = 'Copied';
});
render();
`;

export async function buildExplorer({ input, out, title, brief, workspace }) {
  if (!input || !out) throw new Error('Supply --input and --out');
  const source = path.resolve(input);
  const isDirectory = (await stat(source)).isDirectory();
  const root = await realpath(isDirectory ? source : path.dirname(source));
  const output = path.resolve(out);
  const manifest = await inside(root, isDirectory ? 'manifest.json' : path.basename(source));
  let listing;
  try {
    listing = JSON.parse(await readFile(manifest, 'utf8'));
  } catch (error) {
    if (!isDirectory || error.code !== 'ENOENT') throw error;
    listing = { candidates: (await readdir(root, { withFileTypes: true }))
      .filter(entry => entry.isFile() && /\.html$/i.test(entry.name) && path.join(root, entry.name) !== output)
      .map(entry => ({ file: entry.name })).sort((a, b) => a.file.localeCompare(b.file)) };
  }
  if (!Array.isArray(listing?.candidates) || !listing.candidates.length) throw new Error('No explorer candidates');
  const cards = [];
  const buttons = [];
  for (const [index, candidate] of listing.candidates.entries()) {
    const file = await inside(root, candidate.file);
    if (!/\.html?$/i.test(file) || file === output) throw new Error('Candidates must be distinct HTML inputs');
    if (workspace) await inside(workspace, file);
    const body = (await readFile(file, 'utf8')).replace(/^\s*<!doctype[^>]*>/i, '');
    const label = escape(candidate.title ?? candidate.name ?? path.basename(file, path.extname(file)));
    const key = 'direction-' + (index + 1);
    const colors = Array.isArray(candidate.palette) ? candidate.palette.filter(color =>
      typeof color === 'string' && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(color)) : [];
    buttons.push(`<button type="button" data-choice="${key}" aria-controls="${key}" aria-pressed="false">${label}</button>`);
    cards.push(`<article id="${key}"><h2>${label}</h2><p>${escape(candidate.description ?? candidate.direction)}</p>
      <div class="swatches">${colors.map(color => `<span><i style="--swatch:${color}"></i>${color}</span>`).join('')}</div>
      <div class="viewport"><iframe loading="lazy" sandbox="allow-scripts" title="${label}"
        srcdoc="${escape('<!doctype html>' + sandboxPolicy + body)}"></iframe></div></article>`);
  }
  const heading = escape(title ?? listing.title ?? 'Style explorer');
  const groups = [
    ['layout', [['grid', 'Grid'], ['focus', 'Focus']]],
    ['size', [['desktop', '1440 px'], ['mobile', '390 px']]],
    ['theme', [['light', 'Light'], ['dark', 'Dark']]],
  ].map(([group, values]) => `<div role="group" aria-label="${group}">${values.map(([value, label], index) =>
    `<button type="button" data-group="${group}" data-value="${value}" aria-pressed="${group !== 'theme' && index === 0}">${label}</button>`).join('')}</div>`).join('');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${heading}</title><style>${styles}</style></head>
<body><main><header><h1>${heading}</h1><p>${escape(brief ?? listing.brief)}</p></header>
<div class="toolbar">${groups}</div>
<nav class="choices" aria-label="Select a direction">${buttons.join('')}</nav>
<section id="candidates" data-layout="grid" data-size="desktop" aria-label="Candidate previews">${cards.join('')}</section>
<footer><label for="feedback">Feedback on the selected direction</label><textarea id="feedback" rows="3"></textarea>
<button id="copy" type="button">Copy decision</button><output id="result" aria-live="polite"></output></footer>
</main><script>${script}</script></body></html>`;
  await writeOutput(output, html);
  return { out: output, candidateCount: cards.length };
}

if (isMain(import.meta.url)) await cli(async () => {
  const { values } = args({ input: string, out: string, title: string, brief: string });
  process.stdout.write(json(await buildExplorer(values)));
});
