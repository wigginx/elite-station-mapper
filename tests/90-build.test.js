const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
module.exports = async () => {
  await test('the build writes a self-contained GitHub Pages site and touches only its own files', async () => {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'edme-'));
    try {
      fs.writeFileSync(path.join(out, 'keep.txt'), 'mine');
      execFileSync(process.execPath, ['build.js', '--out', out], { cwd: root });
      eq(fs.readdirSync(out).sort(), ['.nojekyll', 'EDME.html', 'FSP-ID_Explorer.html','index.html', 'keep.txt']);
      const page = fs.readFileSync(path.join(out, 'EDME.html'), 'utf8'), index = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
      ok(page.includes('<title>E:D MarketID Explorer</title>'), 'title');
      ok(!/<script[^>]*\ssrc=|<link[^>]*href=["']https?:|@import/i.test(page), 'no external scripts or styles');
      ok(!/\\u[0-9a-f]{4}/i.test(page.split('<dialog id="help">')[1].split('</dialog>')[0]), 'no literal \\u escapes in the Help text');
      ok(index.includes("location.replace('EDME.html' + location.search + location.hash)"), 'redirect keeps the #v= link');
      fs.rmSync(path.join(out, 'index.html'));
      execFileSync(process.execPath, ['build.js', '--out', out, '--no-index'], { cwd: root });
      ok(!fs.existsSync(path.join(out, 'index.html')), '--no-index');
    } finally { fs.rmSync(out, { recursive: true, force: true }); }
  });
};
