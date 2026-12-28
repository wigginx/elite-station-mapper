const { app } = require('./harness');
const URL_ = 'https://example.test/EDME.html';
const ev = (a, el, type, props = {}) => el.dispatchEvent(new a.w.MouseEvent(type, { bubbles: true, cancelable: true, ...props }));
module.exports = async () => {
  await test('the left panel resizes by dragging, stays within limits, and double-click resets', async () => {
    const a = app({ url: URL_ }); await a.sleep(150); const s = a.$('split'), w = () => a.ev('sideWidth()');
    eq(w(), 320);
    ev(a, s, 'pointerdown', { clientX: 320 }); ev(a, s, 'pointermove', { clientX: 507 }); eq(w(), 500);
    ev(a, s, 'pointermove', { clientX: 20 }); eq(w(), 240, 'minimum'); ev(a, s, 'pointermove', { clientX: 5000 }); eq(w(), a.ev('Math.round(sideMax())'), 'maximum');
    ev(a, s, 'pointerup'); ev(a, s, 'pointermove', { clientX: 300 }); eq(w(), a.ev('Math.round(sideMax())'), 'released: no longer follows');
    ev(a, s, 'dblclick'); eq(w(), 320);
    s.dispatchEvent(new a.w.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); eq(w(), 336); eq(a.errors, []);
  });
  await test('the panel can be hidden and shown, and the choice is remembered', async () => {
    const a = app({ url: URL_ }); await a.sleep(150);
    a.$('sidetog').click(); ok(a.$('app').classList.contains('off')); eq(a.$('sidetog').getAttribute('aria-pressed'), 'false');
    eq(JSON.parse(a.w.localStorage.getItem('edme.layout')), { w: 320, off: true });
    a.$('sidetog').click(); ok(!a.$('app').classList.contains('off'));
    const b = app({ url: URL_, storage: { 'edme.layout': JSON.stringify({ w: 444, off: true }) } }); await b.sleep(150);
    eq(b.ev('sideWidth()'), 444); ok(b.$('app').classList.contains('off'), 'restored hidden'); eq(b.errors, []);
  });
  await test('works without browser storage', async () => {
    const a = app(); await a.sleep(150); a.$('sidetog').click(); ok(a.$('app').classList.contains('off')); eq(a.errors, []);
  });
};
