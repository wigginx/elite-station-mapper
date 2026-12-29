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
    eq(JSON.parse(a.w.localStorage.getItem('edme.layout')), { w: 320, off: true, p: null });
    a.$('sidetog').click(); ok(!a.$('app').classList.contains('off'));
    const b = app({ url: URL_, storage: { 'edme.layout': JSON.stringify({ w: 444, off: true }) } }); await b.sleep(150);
    eq(b.ev('sideWidth()'), 444); ok(b.$('app').classList.contains('off'), 'restored hidden'); eq(b.errors, []);
  });
  await test('the 3D view / plots divider resizes within limits, resets, and is remembered', async () => {
    const a = app({ url: URL_ }); await a.sleep(150); const v = a.$('vsplit'), h = () => a.ev('plotsHeight()');
    eq(h(), 0, 'starts at the automatic height'); ev(a, v, 'pointerdown', { clientY: 300 }); ev(a, v, 'pointermove', { clientY: -400 }); eq(h(), a.ev('Math.round(plotsMax())'), 'maximum');
    ev(a, v, 'pointermove', { clientY: 99999 }); eq(h(), 90, 'minimum'); ev(a, v, 'pointerup'); ok(a.w.localStorage.getItem('edme.layout').includes('"p":90'), 'saved');
    ev(a, v, 'dblclick'); eq(h(), 0); v.dispatchEvent(new a.w.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })); ok(h() > 0); eq(a.errors, []);
    const b = app({ url: URL_, storage: { 'edme.layout': JSON.stringify({ w: 320, off: false, p: 200 }) } }); await b.sleep(150); eq(b.ev('plotsHeight()'), 200);
  });
  await test('a collapsed panel keeps the show and help icons', async () => {
    const a = app({ url: URL_ }); await a.sleep(150); a.$('sidetog').click(); ok(a.$('app').classList.contains('off'));
    const cs = a.w.getComputedStyle(a.$('hb')); ok(a.$('brand').contains(a.$('hb')) && a.$('brand').contains(a.$('sidetog')), 'both icons live in the panel header'); a.$('hb').click(); ok(a.$('help').open, 'help opens from the collapsed panel');
  });
  await test('works without browser storage', async () => {
    const a = app(); await a.sleep(150); a.$('sidetog').click(); ok(a.$('app').classList.contains('off')); eq(a.errors, []);
  });
};
