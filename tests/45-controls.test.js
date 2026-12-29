const { app, file, lines, data } = require('./harness');
const ready = async () => { const a = app(); await a.load(file('s.json', lines(data.spansh()))); a.size(); await a.sleep(100); return a; };
const input = (a, id, v) => { a.$(id).value = v; a.$(id).dispatchEvent(new a.w.Event('input', { bubbles: true })); };
module.exports = async () => {
  await test('every control under the 3D view redraws it without any canvas interaction', async () => {
    const a = await ready(); a.ev('window.__d=0;const o=drawNow;drawNow=function(){__d++;return o.apply(this,arguments)}');
    for (const [id, v] of [['ly', 'mean'], ['cm', 'cyc'], ['cf', ''], ['bs', '50'], ['mn', '2'], ['ps', '7']]) {
      const before = a.ev('__d'); input(a, id, v); await a.sleep(400); ok(a.ev('__d') > before, id + ' did not redraw');
    }
    input(a, 'ly', 'pt'); ok(!a.$('bs').disabled && !a.$('mn').disabled, 'bin controls stay usable');
    input(a, 'bs', '80'); await a.sleep(400); eq(a.$('ly').value, 'mean', 'changing a bin setting while on Points shows the bin layer'); eq(a.errors, []);
  });
  await test('typing refilters once, after a pause; snap views keep the centre', async () => {
    const a = await ready(); a.ev('window.__u=0;const o=update;update=function(){__u++;return o.apply(this,arguments)}');
    for (const v of ['1', '12', '128', '1280']) input(a, 'ml', v); eq(a.ev('__u'), 0, 'nothing while typing'); await a.sleep(700); eq(a.ev('__u'), 1);
    a.ev('Y.a=.6;Y.b=-.5;Y.cx=11;Y.cy=22;Y.cz=33'); a.w.document.querySelector('[data-v="1.5708,0"]').click(); eq(a.ev('[Y.cx,Y.cy,Y.cz]'), [11, 22, 33]);
  });
  await test('dialogs close from the corner button or a click outside', async () => {
    const a = await ready();
    for (const id of ['help', 'psd', 'shd', 'ad']) {
      const d = a.$(id); if (id === 'ad') a.ev('show("<p>x</p>")'); else d.showModal();
      d.querySelector('.dx').click(); ok(!d.open, id + ' corner button');
      d.showModal(); d.dispatchEvent(new a.w.MouseEvent('click', { bubbles: true, clientX: -5, clientY: -5 })); ok(!d.open, id + ' outside click');
      d.showModal(); d.dispatchEvent(new a.w.MouseEvent('click', { bubbles: true, clientX: 0, clientY: 0 })); ok(d.open, id + ' inside click must not close'); d.close();
    }
    ok(a.$('brand').contains(a.$('sidetog')), 'panel icon sits in the panel header'); eq(a.errors, []);
  });
  await test('dots are round and the scan uses the Market ID range when one is set', async () => {
    const a = await ready(); const m = a.ev("(()=>{const {k,o}=dotMask(6),g={};for(let i=0;i<o.length;i+=3)g[o[i]+','+o[i+1]]=o[i+2];return [g['0,0']||0,g[Math.floor(k/2)+','+Math.floor(k/2)],k]})()");
    eq(m[1], 1, 'centre solid'); ok(m[0] < .3, 'corner empty: ' + m[0]);
    eq(a.ev('psRanged()'), false); a.$('ml').value = 100; ok(a.ev('psRanged()'));
  });
};
