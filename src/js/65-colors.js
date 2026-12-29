/* 65-colors.js: Colour scales, the colour index of each station, and the point rasteriser. */
const ST=['#5064e1','#2896c8','#28b996','#87d75a','#f5d028'].map(h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16)));
const LN = {};   // cache of numeric colour tables
let CC = null;   // cache of the colour index of each shown station
const GD={dark:['#5e9bff','#35b6d6','#3fc98b','#a6d94f','#f7d02c'],light:['#3a6fe0','#1f96c4','#1fa971','#8fb51e','#d9a400']},rgbHex=a=>'#'+a.map(v=>v.toString(16).padStart(2,'0')).join(''),isDark=()=>document.documentElement.dataset.theme?document.documentElement.dataset.theme==='dark':matchMedia('(prefers-color-scheme: dark)').matches;
let GC = false;   // true once the user has picked their own gradient colours
const LUT=m=>Array.from({length:256},(_,i)=>{const t=i/255;if(m==='cyc')return`hsl(${t*360},80%,55%)`;const p=t*4,j=Math.min(3,p|0),f=p-j,a=ST[j],b=ST[j+1];return`rgb(${a.map((v,n)=>v+(b[n]-v)*f|0)})`});
function cfn(){const k=$('cf').value,t=FD[k];
 if(!k){let lo=1e18,hi=-1e18;for(const s of F){lo=Math.min(lo,s.v);hi=Math.max(hi,s.v)}const f=s=>Math.round((s.v-lo)/(hi-lo||1)*255);f.lab=[String(lo),String(hi)];return f}
 const vv=s=>t==='dt'?dv(s.m[k]):t==='num'?+s.m[k]:String(s.m[k]);
 if(t==='cat'||t==='txt'){const u=[...new Set(F.map(vv))].sort(),ix=new Map(u.map((x,i)=>[x,i])),f=s=>Math.floor((ix.get(vv(s))+.5)/u.length*255);f.lab=[k,u.length+' values'];return f}
 const a=F.map(vv).filter(x=>!isNaN(x)).sort((p,q)=>p-q),lo=a[a.length*.02|0]??0,hi=a[Math.min(a.length-1,a.length*.98|0)]??1,fm=x=>t==='dt'?new Date(x).toISOString().slice(0,10):String(+x.toFixed(2)),f=s=>{const x=vv(s);return isNaN(x)?0:Math.max(0,Math.min(255,Math.round((x-lo)/(hi-lo||1)*255)))};f.lab=[k+' '+fm(lo),fm(hi)];return f}
function cidx(){const k=$('cf').value;if(CC&&CC.F===F&&CC.k===k)return CC;const f=cfn(),a=new Uint8Array(F.length);for(let i=0;i<F.length;i++)a[i]=f(F[i]);return CC={F,k,a,lab:f.lab}}
function LUTN(m){return LN[m]||(LN[m]=Array.from({length:256},(_,i)=>{const t=i/255;if(m==='cyc'){const h=Math.min(5.999,t*6),f=h%1,q=1-f;return[[1,f,0],[q,1,0],[0,1,f],[0,q,1],[f,0,1],[1,0,q]][h|0].map(v=>Math.round(255*(v*.72+.19)))}const p=t*4,j=Math.min(3,p|0),f=p-j,a=ST[j],b=ST[j+1];return a.map((v,n)=>v+(b[n]-v)*f|0)}))}
/** Pixels of a round dot of diameter z as [dx, dy, coverage] triples; dots of 2 px or less are squares. */
const DOTS = {};
function dotMask(z) {
  const key = z.toFixed(2); if (DOTS[key]) return DOTS[key];
  const o = [];
  if (z <= 2) { const k = Math.max(1, Math.round(z)); for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) o.push(x, y, 1); return DOTS[key] = { k, o }; }
  const k = Math.ceil(z) + 1, r = z / 2, c = k / 2;
  for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) {
    let n = 0; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const dx = x + (i + .5) / 4 - c, dy = y + (j + .5) / 4 - c; if (dx * dx + dy * dy <= r * r) n++; }
    if (n) o.push(x, y, n / 16);
  }
  return DOTS[key] = { k, o };
}
/** Draw the points into an off-screen canvas of c's size, in data order (later points on top). */
function raster(c, sx, sy, a, z, lut, al = 1) {
  const W = c.width, H = c.height; if (!W || !H) return document.createElement('canvas');
  let R = c._rb;
  if (!R || R.W !== W || R.H !== H) { const im = new ImageData(W, H), oc = document.createElement('canvas'); oc.width = W; oc.height = H; R = c._rb = { W, H, im, d32: new Uint32Array(im.data.buffer), oc, ox: oc.getContext('2d') }; }
  const d32 = R.d32, n = a.length, { k, o } = dotMask(z), half = k / 2, pk = lut.map(v => (v[2] << 16) | (v[1] << 8) | v[0]);
  d32.fill(0);
  for (let p = 0; p < n; p++) {
    const X = Math.round(sx[p] - half), Y0 = Math.round(sy[p] - half);
    if (!(X > -k && X < W && Y0 > -k && Y0 < H)) continue;          // also skips NaN
    const col = pk[a[p]];
    for (let q = 0; q < o.length; q += 3) {
      const x = X + o[q], y = Y0 + o[q + 1]; if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const i = y * W + x, cov = o[q + 2] * al;
      if (cov >= 1) { d32[i] = 0xff000000 | col; continue; }
      const dst = d32[i];
      if (!dst) { d32[i] = (((cov * 255 + .5) | 0) << 24) | col; continue; }
      const w = (dst >>> 24) / 255 * (1 - cov), oa = cov + w;
      d32[i] = (((oa * 255 + .5) | 0) << 24) | ((((col >>> 16) & 255) * cov + ((dst >>> 16) & 255) * w) / oa << 16) | ((((col >>> 8) & 255) * cov + ((dst >>> 8) & 255) * w) / oa << 8) | (((col & 255) * cov + (dst & 255) * w) / oa);
    }
  }
  R.ox.putImageData(R.im, 0, 0); return R.oc;
}
const hexRGB=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16));
function gset(h){ST.length=0;h.forEach(x=>ST.push(hexRGB(x)));for(const k in LN)delete LN[k]}
function gdef(){const d=GD[isDark()?'dark':'light'];gset(d);$('g0').value=d[0];$('g1').value=d[2];$('g2').value=d[4]}
function gcus(){const c=['g0','g1','g2'].map(i=>hexRGB($(i).value)),mx=(a,b)=>a.map((v,i)=>Math.round((v+b[i])/2));gset([c[0],mx(c[0],c[1]),c[1],mx(c[1],c[2]),c[2]].map(rgbHex));try{localStorage.setItem('edme.gradient',JSON.stringify(c.map(rgbHex)))}catch(e){}}
