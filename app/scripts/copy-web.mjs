// Builds app/www from the website pages: local fonts (works with no signal),
// the app home screen, and native.js for the iPhone features.
import {readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync, existsSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const app = join(dirname(fileURLToPath(import.meta.url)), '..');
const site = join(app, '..');
const www = join(app, 'www');
rmSync(www, {recursive: true, force: true});
mkdirSync(join(www, 'fonts'), {recursive: true});

const fonts = [['archivo', 'Archivo', [400, 500, 700]], ['inter', 'Inter', [400, 500, 600, 700]], ['barlow', 'Barlow', [500, 600, 700]],
  ['barlow-condensed', 'Barlow Condensed', [600, 700]], ['space-grotesk', 'Space Grotesk', [500, 700]], ['ibm-plex-mono', 'IBM Plex Mono', [500, 600]],
  ['atkinson-hyperlegible', 'Atkinson Hyperlegible', [400, 700]], ['work-sans', 'Work Sans', [400, 500, 600, 700]], ['dm-sans', 'DM Sans', [400, 500, 600, 700]]];
let fontsCss = '';
for (const [pkg, family, weights] of fonts) {
  for (const w of weights) {
    const f = `${pkg}-latin-${w}-normal.woff2`;
    copyFileSync(join(app, 'node_modules/@fontsource', pkg, 'files', f), join(www, 'fonts', f));
    fontsCss += `@font-face{font-family:"${family}";font-style:normal;font-weight:${w};font-display:swap;src:url(fonts/${f}) format("woff2")}\n`;
  }
}
writeFileSync(join(www, 'fonts.css'), fontsCss);

/* Content Security Policy for every page in the app: only this app's own files, plus the sign-in server when one is set up. */
const cfg = readFileSync(join(app, 'src', 'config.js'), 'utf8'), su = (cfg.match(/supabaseUrl:\s*'(https:\/\/[^']+)'/) || [])[1] || '';
const origin = su ? new URL(su).origin : '';
const CSP = `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'${origin ? ' ' + origin : ''}; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'`;
const secure = html => process.env.TT_NO_CSP ? html.replace(/<meta[^>]+Content-Security-Policy[^>]*>\s*/g, '') : html.replace(/<meta[^>]+Content-Security-Policy[^>]*>\s*/g, '').replace('<head>', `<head>\n<meta http-equiv="Content-Security-Policy" content="${CSP}">\n<meta name="referrer" content="no-referrer">`);
const fix = html => html
  .replace(/<link[^>]+fonts\.(googleapis|gstatic)\.com[^>]*>\s*/g, '')
  .replace(/<link[^>]+fonts\/archivo\.css[^>]*>\s*/g, '')
  .replace('<meta name="viewport" content="width=device-width, initial-scale=1">', '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">')
  .replace('</head>', '<link rel="stylesheet" href="fonts.css">\n<link rel="stylesheet" href="app.css">\n<script src="store.js"></script>\n</head>')
  .replace('</body>', '<script src="app.js"></script>\n</body>');

for (const p of ['stud-wall-planner.html', 'site-tools.html']) {
  writeFileSync(join(www, p), secure(fix(readFileSync(join(site, p), 'utf8'))));
}
for (const f of ['privacy.html', 'terms.html']) if (existsSync(join(site, f))) writeFileSync(join(www, f), secure(readFileSync(join(site, f), 'utf8').replace('fonts/archivo.css', 'fonts.css')));
const shell = html => html.replace('</head>', '<link rel="stylesheet" href="app.css">\n</head>');
// App screens that are written for the app are copied as they are.
for (const f of ['index', 'tools', 'jobs', 'job', 'customers', 'business', 'profile', 'quote', 'invoice', 'cutlist', 'calc', 'guide', 'welcome', 'extra', 'receipt', 'prices', 'setup', 'pro', 'proof', 'expenses', 'insights', 'quarterly']) {
  const src = f === 'index' ? 'home.html' : f + '.html';
  let html = readFileSync(join(app, 'src', src), 'utf8');
  if (f === 'index') html = shell(html);
  writeFileSync(join(www, f + '.html'), secure(html));
}
for (const f of ['app.js', 'app.css', 'store.js', 'art.js', 'config.js', 'auth.js', 'calcs.js']) copyFileSync(join(app, 'src', f), join(www, f));
console.log('www built');
