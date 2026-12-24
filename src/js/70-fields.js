/* 70-fields.js: Field types, aliases, derived fields, and how fields are named in lists. */
let FD = {};     // type of each metadata field: num, dt, cat or txt
let CFV;         // the user's last explicit Color by choice
const AL={market_id:['marketId','marketid'],system_name:['systemName'],system_id64:['systemId64','sys.id64','systemAddress','system_address'],distance_to_arrival:['distanceToArrival'],update_time:['updateTime.information','updateTime','updated_at'],economy:['primaryEconomy','primary_economy'],second_economy:['secondEconomy','secondaryEconomy','secondary_economy'],controlling_faction:['controllingFaction.name','controllingFaction','controllingMinorFaction','controlling_minor_faction']},SO=[-49985,-40985,-24105];
const dv=v=>Date.parse(String(v).replace(' ','T').replace(/\+00$/,'Z'));
function scan(){const st={};FD={};for(const s of S)for(const k in s.m){const v=s.m[k],e=st[k]||(st[k]={n:0,nu:0,dt:0,u:new Set()});e.n++;if(typeof v==='string'&&/^\d{4}-\d\d-\d\d/.test(v))e.dt++;else if(v!==''&&!isNaN(+v)&&typeof v!=='boolean')e.nu++;if(e.u.size<=40)e.u.add(String(v))}
 for(const k in st){const e=st[k];FD[k]=e.dt>.9*e.n?'dt':e.nu>.9*e.n?'num':e.u.size<=40?'cat':'txt'}
 for(const id of['ff','cf']){const el=$(id);el.length=1;Object.keys(FD).sort().forEach(k=>{if(id==='cf'&&FD[k]==='txt')return;el.add(new Option(k+' ('+FD[k]+')',k))})}}
const mv=(s,k)=>FD[k]==='dt'?dv(s.m[k]):+s.m[k];
const fv=(k,v)=>!isFinite(v)?'':k.startsWith('m:')&&FD[k.slice(2)]==='dt'?new Date(v).toISOString().slice(0,10):Math.round(v).toLocaleString('en-US');
function defCf(){const cf=$('cf'),v=CFV!==undefined?CFV:'market_id',o=[...cf.options].find(q=>q.value==='market_id');if(o)o.textContent='Market ID';cf.value=[...cf.options].some(q=>q.value===v)?v:''}
function relabel(){[...pc.flatMap(o=>[o.s,o.ys]),$('yk')].forEach(sel=>[...sel.options].forEach(o=>{o.textContent=o.textContent.replace(/^(x: |y: |FSP ID vs |Market ID vs |ID vs )/,'')}))}
function plotVars(){const ks=Object.keys(FD).filter(k=>FD[k]==='num'||FD[k]==='dt').sort();[...pc.flatMap(o=>[o.s,o.ys]),$('yk')].forEach(s=>{const cur=s.value;[...s.options].filter(o=>o.value.startsWith('m:')).forEach(o=>o.remove());ks.forEach(k=>s.add(new Option(k+' (metadata)','m:'+k)));if([...s.options].some(o=>o.value===cur))s.value=cur})}
function alias(m){for(const c in AL)for(const a of AL[c])if(m[a]!=null&&m[a]!==''){if(m[c]==null||m[c]==='')m[c]=m[a];delete m[a]}}
function aliasLabels(){[...pc.flatMap(o=>[o.s,o.ys]),$('yk'),$('cf'),$('ff')].forEach(sel=>[...sel.options].forEach(o=>{const a=AL[o.value.replace(/^m:/,'')];if(a&&!o.textContent.includes(' = '))o.textContent+=' = '+a.slice(0,2).join(', ')}))}
function derive(L){const D=180/Math.PI;for(const s of L){const m=s.m,{x,y,z}=s,dx=x-25.2,dz=z-25900;alias(m);
 m['d.gal_r']=+Math.hypot(dx,dz).toFixed(1);m['d.gal_angle']=+(Math.atan2(dx,-dz)*D).toFixed(3);m['d.sol_elev']=+(Math.atan2(y,Math.hypot(x,z))*D).toFixed(2);
 if(y)m['d.x_over_y']=+(x/y).toFixed(4);if(z){m['d.x_over_z']=+(x/z).toFixed(4);m['d.y_over_z']=+(y/z).toFixed(4)}
 const f=[x,y,z].map((v,i)=>(v-SO[i])/1280),c=f.map(Math.floor);m['d.sector_x']=c[0];m['d.sector_y']=c[1];m['d.sector_z']=c[2];m['d.sector']=c.join(',');m['d.sector_edge_ly']=+(Math.min(...f.map((v,i)=>Math.min(v-c[i],1+c[i]-v)))*1280).toFixed(1);
 const q=decodeSystem(m.system_id64);if(q){m['d.mass_code']=q.mc;m['d.boxel_x']=q.xb;m['d.boxel_y']=q.yb;m['d.boxel_z']=q.zb;m['d.system_n2']=q.n2}
 if(s.id){let t=0,p=0,v=s.id;while(v%2===0){v/=2;t++}for(v=s.id;v;v=Math.floor(v/2))p+=v%2;m['d.id_trailing_zeros']=t;m['d.id_popcount']=p}}}
function refresh(){scan();defCf();plotVars();aliasLabels();relabel();update()}
function addDerived(name,fn){for(const s of S.concat(NM)){const v=fn(s);if(isFinite(v))s.m[name]=v;else delete s.m[name]}refresh()}
function applyAliases(){for(const l of $('alx').value.split('\n')){const[c,a]=l.split('=').map(t=>t&&t.trim());if(c&&a&&c!==a)(AL[c]=AL[c]||[]).push(a)}for(const s of S.concat(NM))alias(s.m);if(S.length)refresh()}
/** Split a system address into its parts (Stellar Forge layout, low bits first):
    mass code (3), z boxel (7-mc), z sector (7), y boxel (7-mc), y sector (6), x boxel (7-mc), x sector (7),
    sequence number (11+3*mc). Returns null if the value is missing or was rounded before we saw it. */
const ID64 = new Map();   // many stations share a system: decode each address once
function decodeSystem(v) { if (!ID64.has(v)) ID64.set(v, decodeId64(v)); return ID64.get(v); }
function decodeId64(v) {
  if (v == null || v === '' || (typeof v === 'number' && !Number.isSafeInteger(v))) return null;
  let take, mc;
  if (Number.isSafeInteger(+v)) {                      // exact as a number: plain arithmetic is much faster
    let n = +v; if (n < 0) return null;
    mc = n % 8; n = (n - mc) / 8;
    take = k => { const d = 2 ** k, r = n % d; n = (n - r) / d; return r; };
  } else {
    let n; try { n = BigInt(v); } catch (e) { return null; }
    mc = Number(n & 7n); n >>= 3n;
    take = k => { const r = Number(n & ((1n << BigInt(k)) - 1n)); n >>= BigInt(k); return r; };
  }
  const b = 7 - mc;
  const zb = take(b), zs = take(7), yb = take(b), ys = take(6), xb = take(b), xs = take(7), n2 = take(11 + 3 * mc);
  return { mc, xs, ys, zs, xb, yb, zb, n2 };
}
/** Fields that compare each Market ID with the others: they need all stations at once, unlike derive(). */
function allocationFields(A) {
  const L = A.filter(s => s.id).sort((a, b) => a.id - b.id), first = new Map(), count = new Map();
  for (const s of L) { if (!first.has(s.sy)) first.set(s.sy, s.id); count.set(s.sy, (count.get(s.sy) || 0) + 1); }
  L.forEach((s, i) => {
    s.m['d.market_rank'] = i;
    if (i) s.m['d.market_gap'] = s.id - L[i - 1].id; else delete s.m['d.market_gap'];
    s.m['d.market_offset_in_system'] = s.id - first.get(s.sy);
    s.m['d.stations_in_system'] = count.get(s.sy);
  });
}
