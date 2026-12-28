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
function raster(c,sx,sy,a,z,lut,al=1){const W=c.width,H=c.height;if(!W||!H)return document.createElement('canvas');let R=c._rb;
 if(!R||R.W!==W||R.H!==H){const im=new ImageData(W,H),oc=document.createElement('canvas');oc.width=W;oc.height=H;R=c._rb={W,H,im,d:im.data,d32:new Uint32Array(im.data.buffer),oc,ox:oc.getContext('2d')}}
 const{d,d32}=R,n=a.length,sp=[];d32.fill(0);
 if(z<=2.5){const s=Math.max(1,Math.round(z)),o=-(s>>1);for(let j=0;j<s;j++)sp.push([o+j,o,o+s-1])}else{const r=z/2,R2=r*r-.5,m=Math.ceil(r);for(let j=-m;j<=m;j++){const t=R2-j*j;if(t>=0){const w=Math.floor(Math.sqrt(t));sp.push([j,-w,w])}}}
 const pk=lut.map(v=>(255<<24)|(v[2]<<16)|(v[1]<<8)|v[0]);
 for(let p=0;p<n;p++){const X=Math.round(sx[p]),Y0=Math.round(sy[p]),k=a[p],col=pk[k],v=lut[k];
  for(let q=0;q<sp.length;q++){const y=Y0+sp[q][0];if(y<0||y>=H)continue;const xs=Math.max(0,X+sp[q][1]),xe=Math.min(W-1,X+sp[q][2]),b=y*W;
   if(al>=1){for(let x=xs;x<=xe;x++)d32[b+x]=col}
   else for(let x=xs;x<=xe;x++){const i=(b+x)*4,da=d[i+3]/255,oa=al+da*(1-al),w=da*(1-al);d[i]=(v[0]*al+d[i]*w)/oa;d[i+1]=(v[1]*al+d[i+1]*w)/oa;d[i+2]=(v[2]*al+d[i+2]*w)/oa;d[i+3]=oa*255}}}
 R.ox.putImageData(R.im,0,0);return R.oc}
const hexRGB=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16));
function gset(h){ST.length=0;h.forEach(x=>ST.push(hexRGB(x)));for(const k in LN)delete LN[k]}
function gdef(){const d=GD[isDark()?'dark':'light'];gset(d);$('g0').value=d[0];$('g1').value=d[2];$('g2').value=d[4]}
function gcus(){const c=['g0','g1','g2'].map(i=>hexRGB($(i).value)),mx=(a,b)=>a.map((v,i)=>Math.round((v+b[i])/2));gset([c[0],mx(c[0],c[1]),c[1],mx(c[1],c[2]),c[2]].map(rgbHex));try{localStorage.setItem('edme.gradient',JSON.stringify(c.map(rgbHex)))}catch(e){}}
