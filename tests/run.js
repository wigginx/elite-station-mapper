/* Minimal runner: node tests/run.js [name-filter] */
const fs = require('fs'), path = require('path');
let pass = 0, fail = 0; const only = process.argv[2];
globalThis.test = async (name, fn) => {
  if (only && !name.includes(only)) return;
  try { await fn(); pass++; console.log('  ok   ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n       ') : e)); }
};
globalThis.eq = (a, b, msg) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((msg || 'not equal') + `\n       expected ${JSON.stringify(b)}\n       got      ${JSON.stringify(a)}`); };
globalThis.ok = (c, msg) => { if (!c) throw new Error(msg || 'assertion failed'); };
(async () => {
  for (const f of fs.readdirSync(__dirname).filter(f => f.endsWith('.test.js')).sort()) { console.log(f); await require(path.join(__dirname, f))(); }
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
