/* Test harness: runs the built single-file app in jsdom with a no-op canvas. */
const { JSDOM } = require('jsdom'), fs = require('fs'), path = require('path');
const HTML = () => fs.readFileSync(path.join(__dirname, '..', 'dist', 'EDME.html'), 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));
function file(name, data) { const b = data instanceof Blob ? data : new Blob([typeof data === 'string' ? data : JSON.stringify(data)]); return Object.assign(b, { name, lastModified: 1 }); }
const lines = rows => '[\n' + rows.map(r => JSON.stringify(r)).join(',\n') + '\n]';
function app(opts = {}) {
  const errors = [], saved = [], dl = [];
  const dom = new JSDOM(opts.html || HTML(), { runScripts: 'dangerously', pretendToBeVisual: true, ...(opts.url ? { url: opts.url } : {}), beforeParse(w) {
    for (const [k, v] of Object.entries(opts.storage || {})) w.localStorage.setItem(k, v);
    w.HTMLCanvasElement.prototype.getContext = function () { return this._c || (this._c = new Proxy({}, { get: (t, k) => t[k] ?? (t[k] = () => ({ width: 0 })), set: (t, k, v) => (t[k] = v, true) })); };
    w.ImageData = class { constructor(W, H) { this.width = W; this.height = H; this.data = new Uint8ClampedArray(W * H * 4); } };
    for (const k of ['Blob', 'Response', 'TransformStream', 'CompressionStream', 'DecompressionStream', 'TextDecoderStream', 'TextEncoder', 'TextDecoder']) w[k] = globalThis[k];
    w.HTMLDialogElement.prototype.showModal = function () { this.open = true; }; w.HTMLDialogElement.prototype.close = function () { this.open = false; };
    w.ResizeObserver = class { observe() {} };
    w.matchMedia = () => ({ matches: !!opts.dark, addEventListener() {} });
    w.URL.createObjectURL = b => { dl.push(b); return 'blob:x'; }; w.URL.revokeObjectURL = () => {};
    w.HTMLAnchorElement.prototype.click = function () { dl.push('click:' + this.download); };
    if (opts.claude === 'ok') w.claude = { use: async () => ({ save: async o => { saved.push(o); } }) };
    else if (opts.claude === 'null') w.claude = { use: async () => null };
    w.addEventListener('error', e => errors.push(e.message));
  } });
  const w = dom.window, $ = i => w.document.getElementById(i);
  const a = { w, $, errors, saved, dl, ev: s => w.eval(s),
    sleep,
    async load(...files) {
      Object.defineProperty($('fi'), 'files', { value: files, configurable: true });
      $('lb').click(); await sleep(20);
      for (let i = 0; i < 600 && w.eval('LD.active'); i++) await sleep(50);
      return $('ms').textContent;
    },
    size(wd = 900, h = 600) { w.eval(`rs=function(){c3.width=${wd};c3.height=${h};pc.forEach(p=>{p.c.width=400;p.c.height=200})};rs();fit();prof()`); },
    S: () => w.eval('S.map(s=>s.id+":"+s.nm+"@"+s.sy).sort().join("|")'),
    NM: () => w.eval('NM.map(s=>s.nm+"@"+s.sy).sort().join("|")'),
  };
  return a;
}
/* Sample data shaped like the real dumps. */
const data = {
  edsmStations: () => [
    { id: 1, marketId: 100, type: 'Orbis Starport', name: 'Alpha', allegiance: 'Empire', systemId64: 5e12 + 1, systemName: 'SysA', updateTime: { information: '2024-01-01 00:00:00' } },
    { id: 2, marketId: 200, type: 'Coriolis Starport', name: 'Beta', allegiance: 'Federation', systemId64: 5e12 + 1, systemName: 'SysA' },
    { id: 3, marketId: 300, type: 'Outpost', name: 'Gamma', allegiance: 'Federation', systemId64: 5e12 + 2, systemName: 'SysB' },
    { id: 4, marketId: 400, type: 'Orbis Starport', name: 'Delta', allegiance: 'Federation', systemId64: 5e12 + 3, systemName: 'SysC' },
    { id: 5, marketId: null, type: 'Outpost', name: 'Zeta', allegiance: 'Federation', systemId64: 5e12 + 3, systemName: 'SysC' }],
  edsmSystems: () => [
    { id: 11, id64: 5e12 + 1, name: 'SysA', coords: { x: 10, y: 1, z: 5 }, allegiance: 'Federation', date: '2016-01-01 00:00:00', stations: [] },
    { id: 12, id64: 5e12 + 2, name: 'SysB', coords: { x: 20, y: 2, z: 6 }, stations: [] },
    { id: 13, id64: 5e12 + 3, name: 'SysC', coords: { x: 30, y: 3, z: 7 }, date: '2017-01-01 00:00:00', stations: [] }],
  spansh: () => [
    { market_id: 100, name: 'Alpha', type: 'Orbis Starport', allegiance: 'Federation', system_name: 'SysA', system_x: 10, system_y: 1, system_z: 5, extra_spansh: 'a' },
    { market_id: 200, name: 'Beta', type: 'Coriolis Starport', allegiance: 'Federation', system_name: 'SysA', system_x: 10, system_y: 1, system_z: 5 },
    { name: 'Gamma', type: 'Outpost', allegiance: 'Federation', system_name: 'SysB', system_x: 20, system_y: 2, system_z: 6, market_id: null }],
};
module.exports = { app, file, lines, sleep, data };
