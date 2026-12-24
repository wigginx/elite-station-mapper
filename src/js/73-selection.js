/* 73-selection.js: Hover, click, selection rings, the balloon and the details box. */
let SEL = null, SX = null;   // current selection and its cached indices
let BL = [], SL = [];        // stations listed in the balloon / details box
function selIdx(){if(!SEL)return[];if(SX&&SX.F===F&&SX.s===SEL)return SX.a;const a=[];for(let i=0;i<F.length;i++)if(isSel(F[i]))a.push(i);SX={F,s:SEL,a};return a}
function ring(x,px,py){for(const[w,c]of[[4,'#fff'],[2,'#e00000']]){x.lineWidth=w*DPR;x.strokeStyle=c;x.beginPath();x.arc(px,py,7*DPR,0,6.2832);x.stroke()}}
function setSel(n){SEL=n;$('sel').textContent=n?`Selected: ${n.k?n.nm+' in '+n.sy:n.sy+' (all its stations)'} (Esc clears)`:'';draw();ringPlots();showSel()}
const desc=s=>`${s.nm} (${s.sy}) · ${s.id?'ID '+String(s.v).padStart(N,'0')+' · market '+s.id:'no Market ID'} · ${s.al}`;
function balloon(e,L){if(!L.length){bl.style.display='none';return}const m=new Map();L.forEach(s=>{const a=m.get(s.sy)||[];a.push(s);m.set(s.sy,a)});
 const rows=[...m].slice(0,25).map(([n,a])=>`<b data-s=${encodeURIComponent(n).replace(/'/g,'%27')} style='cursor:pointer;text-decoration:underline'>${hx(n)}</b>: `+a.map(s=>`<i data-k=${encodeURIComponent(skey(s)).replace(/'/g,'%27')} style='cursor:pointer'>${hx(s.nm)}</i> (${s.id?'ID '+String(s.v).padStart(N,'0'):'no Market ID'})`).join(', ')).join('<br>');
 BL=L;bl.innerHTML=`${L.length} stations in ${m.size} systems (click a system or a station to select it)<br>${rows}${m.size>25?`<br>…and ${m.size-25} more systems`:''}`;bl.style.display='block';
 bl.style.left=Math.max(4,Math.min(e.clientX+12,innerWidth-bl.offsetWidth-8))+'px';bl.style.top=Math.max(4,Math.min(e.clientY+12,innerHeight-bl.offsetHeight-8))+'px'}
function pick(e){const r=c3.getBoundingClientRect(),px=(e.clientX-r.left)*DPR,py=(e.clientY-r.top)*DPR,c=cam(),{pr,W,H}=c,b=+$('bs').value||500,ix=Math.floor((px-W/2)/Y.sc/b),iy=Math.floor((H/2-py)/Y.sc/b),pt=$('ly').value==='pt',P=proj(c),h=[];
 const test=(s,u,v)=>{const d=Math.hypot(u-px,v-py);if(pt?d<8*DPR:Math.floor((u-W/2)/Y.sc/b)===ix&&Math.floor((H/2-v)/Y.sc/b)===iy)h.push([d,s])};
 for(let i=0;i<F.length;i++)test(F[i],P.sx[i],P.sy[i]);if($('sn').checked)for(const s of NV){const p=pr(s.x,s.y,s.z);test(s,p[0],p[1])}
 h.sort((a,b)=>a[0]-b[0]);const L=h.map(q=>q[1]);setSel(L.length?selOf(L[0]):null);balloon(e,L)}
function near(c,e,r){const q=c.getBoundingClientRect(),px=(e.clientX-q.left)*DPR,py=(e.clientY-q.top)*DPR,h=c.hit,o=[];if(h)for(let i=0;i<F.length;i++){const d=Math.hypot(h.sx(h.X[i])-px,h.sy(yv(F[i],c._ym))-py);if(d<r*DPR)o.push([d,F[i]])}o.sort((a,b)=>a[0]-b[0]);return o.map(q=>q[1])}
function tip(e){const r=c3.getBoundingClientRect(),px=(e.clientX-r.left)*DPR,py=(e.clientY-r.top)*DPR,c=cam(),P=proj(c);let best=null,bd=(12*DPR)**2;
 for(let i=0;i<F.length;i++){const dx=P.sx[i]-px,dy=P.sy[i]-py,d=dx*dx+dy*dy;if(d<bd){bd=d;best=F[i]}}
 if($('sn').checked)for(const s of NV){const p=c.pr(s.x,s.y,s.z),dx=p[0]-px,dy=p[1]-py,d=dx*dx+dy*dy;if(d<bd){bd=d;best=s}}
 const cf=$('cf').value;$('rd').textContent=best?desc(best)+(cf?` · ${cf}=${best.m[cf]}`:'')+` · x=${best.x.toFixed(0)} y=${best.y.toFixed(0)} z=${best.z.toFixed(0)}`:'Drag: rotate · Shift/right-drag: pan · wheel: zoom · click: select · double-click: reset view'}
const skey=s=>s.id||s.sy+'|'+s.nm,selOf=s=>({k:skey(s),sy:s.sy,nm:s.nm}),isSel=s=>SEL&&(SEL.k?skey(s)===SEL.k:s.sy===SEL.sy);
const enc=k=>encodeURIComponent(k).replace(/'/g,'%27'),row=(k,v)=>`<tr><td>${hx(k)}</td><td>${hx(v)}</td></tr>`,tbl=o=>'<table>'+Object.keys(o).sort().map(k=>row(k,o[k])).join('')+'</table>';
function stHTML(s,open){const m=s.m||{},sk=Object.keys(m).filter(k=>k.startsWith('sys.')),tk=Object.keys(m).filter(k=>!k.startsWith('sys.')),pk=ks=>Object.fromEntries(ks.map(k=>[k,m[k]]));
 const id=[['Station',s.nm],['System',s.sy],['Allegiance',s.al],['Type',s.ty],['Market ID',s.id||'(none)'],['FSP ID ('+N+' digits)',s.id?String(s.id%M).padStart(N,'0'):'—'],['FSP at 3 / 4 / 5 digits',s.id?[3,4,5].map(n=>String(s.id%10**n).padStart(n,'0')).join(' / '):'—'],['Position x, y, z (ly)',[s.x,s.y,s.z].map(v=>+(+v).toFixed(2)).join(', ')],['Distance from Sol (ly)',Math.hypot(s.x,s.y,s.z).toFixed(1)]].map(([k,v])=>row(k,v)).join('');
 return `<details${open?' open':''}><summary><b>${hx(s.nm)}</b> · ${s.id?'market '+s.id:'no Market ID'}</summary><table>${id}</table><details><summary>Station fields (${tk.length})</summary>${tbl(pk(tk))}</details><details><summary>System fields (${sk.length})</summary>${tbl(pk(sk))}</details></details>`}
function showSel(){const b=$('sdb');if(!SEL){SL=[];b.innerHTML="<span class=m>Nothing selected. Click a point in any display and its full metadata appears here.</span>";return}
 const sys=S.concat(NM).filter(s=>s.sy===SEL.sy);SL=sys;if(!sys.length){b.innerHTML='<span class=m>The selection is not in the loaded data.</span>';return}
 const sel=SEL.k?sys.find(s=>skey(s)===SEL.k):null;
 if(SEL.k&&sel){const o=sys.filter(s=>s!==sel);b.innerHTML=`<div>Station in <b>${hx(SEL.sy)}</b></div>`+stHTML(sel,true)+(o.length?`<details><summary>Other stations in this system (${o.length})</summary>${o.map(s=>`<div><i data-k=${enc(skey(s))}>${hx(s.nm)}</i> · ${s.id?'market '+s.id:'no Market ID'}</div>`).join('')}</details>`:'')}
 else b.innerHTML=`<div>System <b>${hx(SEL.sy)}</b> · ${sys.length} station${sys.length>1?'s':''}</div>`+sys.map((s,i)=>stHTML(s,i===0)).join('')}
function balloonClick(e){const t=e.target.closest('b[data-s]'),u=e.target.closest('i[data-k]');if(t)setSel({k:null,sy:decodeURIComponent(t.dataset.s),nm:null});else if(u){const s=BL.find(q=>String(skey(q))===decodeURIComponent(u.dataset.k));if(s)setSel(selOf(s))}}
function detailsClick(e){const u=e.target.closest('i[data-k]');if(u){const s=SL.find(q=>String(skey(q))===decodeURIComponent(u.dataset.k));if(s)setSel(selOf(s))}}
async function copySelection(){const l=SEL?(SEL.k?SL.filter(s=>skey(s)===SEL.k):SL):[];if(!l.length)return;const t=JSON.stringify(l.map(({k,v,...r})=>r),null,1);
 try{await navigator.clipboard.writeText(t);$('sc').textContent='Copied'}catch(e){$('sdb').insertAdjacentHTML('afterbegin',`<textarea readonly rows=6>${hx(t)}</textarea>`)}setTimeout(()=>$('sc').textContent='Copy JSON',1500)}
