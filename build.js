#!/usr/bin/env node
/* Build the single-file app: src/template.html with every src/js/*.js (in filename order) inlined. */
const fs = require('fs'), path = require('path');
const root = __dirname, jsDir = path.join(root, 'src', 'js');
const files = fs.readdirSync(jsDir).filter(f => f.endsWith('.js')).sort();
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
const js = galaxy + files.map(f => `/* ===== ${f} ===== */\n` + fs.readFileSync(path.join(jsDir, f), 'utf8')).join('\n');
if (js.includes('</script')) throw new Error('a module contains "</script", which would end the inline script early');
new (require('vm').Script)(js, { filename: 'bundle.js' });   // fails the build on a syntax error or a duplicate top-level declaration
const tpl = fs.readFileSync(path.join(root, 'src', 'template.html'), 'utf8');
if (!tpl.includes('/*SCRIPT*/')) throw new Error('template.html has no /*SCRIPT*/ marker');
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const out = path.join(root, 'dist', 'FSP-ID_Explorer.html');
const part = f => fs.readFileSync(path.join(root, 'src', f), 'utf8');
fs.writeFileSync(out, tpl.replace('/*STYLES*/', () => part('styles.css')).replace('<!--HELP-->', () => part('help.html')).replace('/*SCRIPT*/', () => js));
console.log(`built ${out} from ${files.length} modules (${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);
