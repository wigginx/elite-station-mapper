#!/usr/bin/env node
/* Build the deployable site:  node build.js [--out <dir>] [--no-index]
     <out>/EDME.html    the whole app: template, styles, Help and scripts inlined (no external requests)
     <out>/index.html   sends visitors of the site root to EDME.html, keeping a shared #v= link intact
     <out>/.nojekyll    tells GitHub Pages to publish the files as they are
   The default output folder, dist/, is emptied first. Any other folder only gets these files overwritten.
   Sources: src/template.html, src/styles.css, src/help.html and every src/js/*.js in filename order. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = __dirname, args = process.argv.slice(2);
const APP = 'E:D MarketID Explorer', MAIN = 'EDME.html';
const outArg = args.indexOf('--out');
if (outArg >= 0 && !args[outArg + 1]) { console.error('--out needs a folder name'); process.exit(1); }
const outDir = path.resolve(root, outArg >= 0 ? args[outArg + 1] : 'dist');
const jsDir = path.join(root, 'src', 'js');
const part = f => fs.readFileSync(path.join(root, 'src', f), 'utf8');

// Optional built-in galaxy map: assets/galaxy.(png|jpg|webp), with assets/galaxy.json {"extents":[x0,x1,z0,z1]} in light years.
let galaxy = '';
const assets = path.join(root, 'assets');
const img = fs.existsSync(assets) && fs.readdirSync(assets).find(f => /^galaxy\.(png|jpe?g|webp)$/i.test(f));
if (img) {
  const meta = path.join(assets, 'galaxy.json');
  const extents = fs.existsSync(meta) ? JSON.parse(fs.readFileSync(meta, 'utf8')).extents : null;
  const type = /png$/i.test(img) ? 'png' : /webp$/i.test(img) ? 'webp' : 'jpeg';
  galaxy = `const BUILTIN_GALAXY = ${JSON.stringify({ src: `data:image/${type};base64,` + fs.readFileSync(path.join(assets, img)).toString('base64'), extents })};\n`;
}
const files = fs.readdirSync(jsDir).filter(f => f.endsWith('.js')).sort();
const js = galaxy + files.map(f => `/* ===== ${f} ===== */\n` + fs.readFileSync(path.join(jsDir, f), 'utf8')).join('\n');
if (js.includes('</script')) throw new Error('a module contains "</script", which would end the inline script early');
new vm.Script(js, { filename: 'bundle.js' });   // fails the build on a syntax error or a duplicate top-level declaration
const tpl = part('template.html');
for (const marker of ['/*STYLES*/', '<!--HELP-->', '/*SCRIPT*/']) if (!tpl.includes(marker)) throw new Error('template.html has no ' + marker + ' marker');
const page = tpl.replace('/*STYLES*/', () => part('styles.css')).replace('<!--HELP-->', () => part('help.html')).replace('/*SCRIPT*/', () => js);

if (outDir === path.join(root, 'dist')) fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, MAIN), page);
const written = [MAIN];
if (!args.includes('--no-index')) {
  fs.writeFileSync(path.join(outDir, 'index.html'), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${APP}</title>
<noscript><meta http-equiv="refresh" content="0; url=${MAIN}"></noscript>
<script>location.replace('${MAIN}' + location.search + location.hash);</script></head>
<body><p><a href="${MAIN}">${APP}</a></p></body></html>
`);
  written.push('index.html');
}
  fs.writeFileSync(path.join(outDir, 'FSP-ID_Explorer.html'), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${APP}</title>
<noscript><meta http-equiv="refresh" content="0; url=${MAIN}"></noscript>
<script>location.replace('${MAIN}' + location.search + location.hash);</script></head>
<body><p><a href="${MAIN}">${APP}</a></p></body></html>
`);
  written.push('FSP-ID_Explorer.html');
fs.writeFileSync(path.join(outDir, '.nojekyll'), '');
written.push('.nojekyll');
console.log(`built ${path.relative(root, outDir) || '.'}/: ${written.join(', ')} (${files.length} modules, ${(fs.statSync(path.join(outDir, MAIN)).size / 1024).toFixed(0)} KB)`);
