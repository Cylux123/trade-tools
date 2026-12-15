// Builds app/www from the website pages: local fonts (works with no signal),
// the app home screen, and native.js for the iPhone features.
import {readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const app = join(dirname(fileURLToPath(import.meta.url)), '..');
const site = join(app, '..');
const www = join(app, 'www');
rmSync(www, {recursive: true, force: true});
mkdirSync(join(www, 'fonts'), {recursive: true});

const fontDir = join(app, 'node_modules/@fontsource/archivo/files');
let fontsCss = '';
for (const w of [400, 500, 700]) {
  const f = `archivo-latin-${w}-normal.woff2`;
  copyFileSync(join(fontDir, f), join(www, 'fonts', f));
  fontsCss += `@font-face{font-family:Archivo;font-style:normal;font-weight:${w};font-display:swap;src:url(fonts/${f}) format("woff2")}\n`;
}
writeFileSync(join(www, 'fonts.css'), fontsCss);

const fix = html => html
  .replace(/<link[^>]+fonts\.(googleapis|gstatic)\.com[^>]*>\s*/g, '')
  .replace('<meta name="viewport" content="width=device-width, initial-scale=1">', '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">')
  .replace('</head>', '<link rel="stylesheet" href="fonts.css">\n<link rel="stylesheet" href="app.css">\n<script src="store.js"></script>\n</head>')
  .replace('</body>', '<script src="app.js"></script>\n</body>');

for (const p of ['stud-wall-planner.html', 'site-tools.html']) {
  writeFileSync(join(www, p), fix(readFileSync(join(site, p), 'utf8')));
}
const shell = html => html.replace('</head>', '<link rel="stylesheet" href="app.css">\n</head>');
// App screens that are written for the app are copied as they are.
for (const f of ['index', 'tools', 'jobs', 'job', 'customers', 'business', 'profile', 'quote', 'invoice', 'cutlist', 'guide']) {
  const src = f === 'index' ? 'home.html' : f + '.html';
  let html = readFileSync(join(app, 'src', src), 'utf8');
  if (f === 'index') html = shell(html);
  writeFileSync(join(www, f + '.html'), html);
}
for (const f of ['app.js', 'app.css', 'store.js', 'art.js']) copyFileSync(join(app, 'src', f), join(www, f));
console.log('www built');
