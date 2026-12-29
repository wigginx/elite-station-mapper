/* 71-filters.js: Which stations are shown: filtering, checkbox lists and Market ID bands. */
const on = { al: new Set(), ty: new Set() };   // allegiances and station types switched on
let FL = [];       // active metadata filters
let BS = null;     // sorted Market IDs, cached for the band list
function update(refit){
 N=Math.max(1,Math.min(7,+$('dg').value||4));M=10**N;
 const lo=+$('lo').value||0,hi=$('hi').value===''?Infinity:+$('hi').value,ml=+$('ml').value||0,mh=$('mh').value===''?Infinity:+$('mh').value,mm=+$('mm').value||0,mr=+$('mr').value||0;
 F=S.filter(s=>{if(!on.al.has(s.al)||!on.ty.has(s.ty))return 0;s.v=s.id%M;return s.v>=lo&&s.v<=hi&&s.id>=ml&&s.id<=mh&&(!mm||s.v%mm===mr)&&FL.every(f=>ok(s,f))});
 NV=NM.filter(s=>on.al.has(s.al)&&on.ty.has(s.ty)&&FL.every(f=>ok(s,f)));if(refit)fit();draw();prof();showSel()}
const ok=(s,f)=>{if(f.t==='mask')return((s.id&f.mask)>>>0)===f.val;const v=s.m[f.k];if(f.t==='cat')return f.set.has(String(v));if(f.t==='txt')return!f.q||String(v).toLowerCase().includes(f.q);const n=f.t==='dt'?dv(v):+v;return!isNaN(n)&&n>=f.lo&&n<=f.hi};
function chips(el,vals,set){el.innerHTML='';set.clear();const bx=[],bar=document.createElement('div'),mk=(t,v)=>{const b=document.createElement('button');b.textContent=t;b.onclick=()=>{bx.forEach(([i,x])=>{i.checked=v;v?set.add(x):set.delete(x)});update()};return b};bar.append(mk('all',true),' ',mk('none',false));el.append(bar);vals.forEach(v=>{set.add(v);const l=document.createElement('label'),i=document.createElement('input');i.type='checkbox';i.checked=true;i.onchange=()=>{i.checked?set.add(v):set.delete(v);update()};bx.push([i,v]);l.append(i,' '+v);el.append(l)})}
function bands(){const el=$('bd');el.length=1;if(!S.length)return;
 if(!BS||BS.n!==S.length){plotVars();BS={n:S.length,a:Float64Array.from(S,s=>s.id).sort()}}
 const a=BS.a,occ=b=>{let n=0,l=-1;for(let i=0;i<a.length;i++){const k=Math.floor(a[i]/b);if(k!==l){n++;l=k}}return n};
 let B=+$('bg').value;if(!(B>0)){B=1;search:for(let e=0;e<=13;e++)for(const m of[1,2,5]){B=m*10**e;if(occ(B)<=40)break search}}
 $('bg').placeholder='auto: '+B;const n=occ(B);
 if(n>5000){el.add(new Option(`Band size ${B} gives ${n} bands – increase it`,''));return}
 const f=v=>v.toLocaleString('en-US');let l=-1,c=0;const push=k=>{if(k!==-1)el.add(new Option(`${f(k*B)}–${f((k+1)*B-1)} (${c})`,k*B+','+((k+1)*B-1)))};
 for(let i=0;i<a.length;i++){const k=Math.floor(a[i]/B);if(k!==l){push(l);l=k;c=0}c++}push(l)}
/** Create the filter row for field k and register it. Does not refilter. */
function buildFilter(k) {
  const t = FD[k], f = { k, t, lo: -Infinity, hi: Infinity, q: '' }, d = document.createElement('div'), x = document.createElement('button');
  d.className = 'm'; x.textContent = '\u2715'; x.onclick = () => { FL = FL.filter(q => q !== f); d.remove(); update(); }; d.append(k + ' ', x);
  f.row = d;
  if (t === 'cat') { f.set = new Set(); const c = document.createElement('div'); c.className = 'ch'; chips(c, [...new Set(S.map(s => String(s.m[k])))].sort(), f.set); d.append(c); }
  else {
    const mk = w => {
      const i = document.createElement('input'); i.type = t === 'dt' ? 'date' : t === 'num' ? 'number' : 'text'; i.placeholder = t === 'txt' ? 'contains' : w === 'lo' ? 'from' : 'to';
      i.oninput = () => { const v = i.value; if (t === 'txt') f.q = v.toLowerCase(); else f[w] = v === '' ? (w === 'lo' ? -Infinity : Infinity) : (t === 'dt' ? dv(v) + (w === 'hi' ? 864e5 - 1 : 0) : +v); later('meta', update); };
      return i;
    };
    d.append(document.createElement('br'), mk('lo'), ' ', t === 'txt' ? '' : mk('hi'));
  }
  FL.push(f); $('fl').append(d);
  return f;
}
function addFieldFilter(e) { const k = e.target.value; e.target.value = ''; if (!k) return; buildFilter(k); update(); }
