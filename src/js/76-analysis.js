/* 76-analysis.js: Analysis tools: bit fields and the analysis dialog. */
const OPS={'÷':(a,b)=>a/b,'×':(a,b)=>a*b,'+':(a,b)=>a+b,'−':(a,b)=>a-b,'mod':(a,b)=>((a%b)+b)%b,'atan2°':(a,b)=>Math.atan2(a,b)*180/Math.PI,'hypot':(a,b)=>Math.hypot(a,b),'AND':(a,b)=>Number(BigInt(Math.trunc(a))&BigInt(Math.trunc(b))),'XOR':(a,b)=>Number(BigInt(Math.trunc(a))^BigInt(Math.trunc(b))),'>>':(a,b)=>Math.floor(a/2**b)};
const DEFS = [];   // derived fields the user created, so a shared view can recreate them
const defKey = o => JSON.stringify(o);
function remember(o) { if (!DEFS.some(d => defKey(d) === defKey(o))) DEFS.push(o); }
function bitField(lo, w) { const name = `d.bits_${lo}_${lo + w - 1}`; CFV = name; remember({ kind: 'bits', lo, w }); addDerived(name, s => s.id ? Math.floor(s.id / 2 ** lo) % 2 ** w : NaN); return 'm:' + name; }
const show=h=>{ad.innerHTML='<button class=dx title=Close aria-label=Close>\u00d7</button>'+h+'<p><button id=adx>Close</button></p>';$('adx').onclick=()=>ad.close();if(!ad.open)ad.showModal()};
const pairGet = (s, k) => k === 'fsp' ? (s.id ? s.id % M : NaN) : k === 'mk' ? (s.id || NaN) : pv(s, k);
const keyName = k => String(k).replace(/^m:(d\.)?/, '');
/** Create the derived field "A op B" (B may be a number). Returns its plot key. */
function makePairField(a, op, b, n) {
  const name = `d.${keyName(a)} ${op} ${b === '#' ? n : keyName(b)}`;
  remember({ kind: 'pair', a, op, b, n: b === '#' ? n : null });
  addDerived(name, s => { const p = pairGet(s, a), q = b === '#' ? n : pairGet(s, b); return isFinite(p) && isFinite(q) ? OPS[op](p, q) : NaN; });
  return 'm:' + name;
}
function addPairField() { const a = $('da').value, b = $('db').value, op = $('dop').value, n = $('dn').value === '' ? NaN : +$('dn').value; if (!S.length || (b === '#' && isNaN(n))) return; makePairField(a, op, b, n); }
function applyBitPattern(){const t=$('bp').value.replace(/\s/g,'').toLowerCase();FL=FL.filter(f=>f.t!=='mask');if(/^[01x]{1,32}$/.test(t)){let mask=0,val=0;[...t].reverse().forEach((c,i)=>{if(c!=='x')mask+=2**i;if(c==='1')val+=2**i});FL.push({t:'mask',mask,val})}else if(t)$('bp').value='use only 0, 1, x';update()}
function bitMap(){if(!F.length)return;let max=0;for(const s of F)max=Math.max(max,s.id);const nb=Math.floor(Math.log2(max))+1,n=F.length,V=[['X',s=>s.x],['Y',s=>s.y],['Z',s=>s.z],['Sol distance',s=>Math.hypot(s.x,s.y,s.z)],['Galactic angle',s=>s.m['d.gal_angle']]];
 const ones=Array(nb).fill(0),res=V.map(([nm,f])=>{const a=F.map(f),mu=a.reduce((p,q)=>p+q,0)/n,sd=Math.sqrt(a.reduce((p,q)=>p+(q-mu)**2,0)/n)||1,sum=Array(nb).fill(0);ones.fill(0);for(let i=0;i<n;i++){const id=F[i].id;for(let b=0;b<nb;b++)if(Math.floor(id/2**b)%2){sum[b]+=a[i];ones[b]++}}return[nm,sum.map((v,b)=>{const p=ones[b]/n;return p>0&&p<1?(v/ones[b]-mu)/sd*Math.sqrt(p/(1-p)):0})]});
 const bits=[...Array(nb).keys()].reverse(),cell=(b,v,t)=>`<td data-b=${b} style='background:rgba(${v<0?'40,120,255':'240,90,30'},${Math.min(1,Math.abs(v))})' title='bit ${b}: ${t}'>${t}</td>`;
 show(`<h3>Market ID bit map (${n} stations)</h3><p class=m>Top row: share of stations with the bit set (color shows bias from 50%). Other rows: correlation r between the bit and position. Noise level is about ±${(3/Math.sqrt(n)).toFixed(3)}; color saturates at |r| = 0.25. Click a cell to color by that bit.</p><table><tr><th>bit</th>${bits.map(b=>`<th>${b}</th>`).join('')}</tr><tr><th>% set</th>${bits.map(b=>cell(b,(ones[b]/n-.5)*2,Math.round(100*ones[b]/n))).join('')}</tr>${res.map(([nm,r])=>`<tr><th>${nm}</th>${bits.map(b=>cell(b,r[b]*4,r[b].toFixed(2).replace('0.','.'))).join('')}</tr>`).join('')}</table>`)}
function blockTable(){if(!F.length)return;const B=+$('bg').value||+($('bg').placeholder.split(': ')[1])||1e6,G=new Map();for(const s of F){const k=Math.floor(s.id/B);let e=G.get(k);if(!e)G.set(k,e={n:0,sec:new Set(),lo:[1e9,1e9,1e9],hi:[-1e9,-1e9,-1e9]});e.n++;e.sec.add(s.m['d.sector']);[s.x,s.y,s.z].forEach((v,i)=>{if(v<e.lo[i])e.lo[i]=v;if(v>e.hi[i])e.hi[i]=v})}
 const ks=[...G.keys()].sort((a,b)=>a-b),f=v=>Math.round(v).toLocaleString('en-US');
 show(`<h3>Market ID blocks of ${f(B)}</h3><p class=m>A block confined to few sectors or a narrow range on one axis suggests IDs were allocated spatially. Click a row to filter to that block.${ks.length>1000?` Showing the first 1000 of ${ks.length}; raise Band size to see all.`:''}</p><table><tr><th>block start</th><th>stations</th><th>sectors</th><th>X range</th><th>Y range</th><th>Z range</th></tr>${ks.slice(0,1000).map(k=>{const e=G.get(k);return `<tr data-r=${k*B},${(k+1)*B-1}><td>${f(k*B)}</td><td>${e.n}</td><td>${e.sec.size}</td>${[0,1,2].map(i=>`<td>${f(e.lo[i])} to ${f(e.hi[i])}</td>`).join('')}</tr>`}).join('')}</table>`)}
function analysisClick(e){const b=e.target.closest('[data-b]'),r=e.target.closest('[data-r]');if(b){ad.close();bitField(+b.dataset.b,1)}else if(r){const[lo,hi]=r.dataset.r.split(',');$('ml').value=lo;$('mh').value=hi;ad.close();update()}}
