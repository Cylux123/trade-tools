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
  .replace('</head>', '<link rel="stylesheet" href="fonts.css">\n</head>')
  .replace('</body>', '<script src="native.js"></script>\n</body>');

for (const p of ['stud-wall-planner.html', 'site-tools.html']) {
  writeFileSync(join(www, p), fix(readFileSync(join(site, p), 'utf8')));
}
writeFileSync(join(www, 'index.html'), readFileSync(join(app, 'src/home.html'), 'utf8'));
copyFileSync(join(app, 'src/native.js'), join(www, 'native.js'));
console.log('www built');
