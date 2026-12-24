/* 74-plots.js: The three lower plots and their statistics. */
const YRM = {};      // cache of y ranges per variable
let PT = 0;          // timer for the delayed plot refresh
const pv=(s,k)=>k==='x'?s.x:k==='y'?s.y:k==='z'?s.z:k==='r'?Math.hypot(s.x,s.y,s.z):k==='rc'?Math.hypot(s.x-25.2,s.y+20.9,s.z-25900):k==='az'?Math.atan2(s.x,s.z)*180/Math.PI:k==='fsp'?s.v:k.startsWith('m:')?mv(s,k.slice(2)):s.id;
const pear=(A,B)=>{const n=A.length,ma=A.reduce((a,b)=>a+b,0)/n,mb=B.reduce((a,b)=>a+b,0)/n;let p=0,q=0,r=0;for(let i=0;i<n;i++){const da=A[i]-ma,db=B[i]-mb;p+=da*db;q+=da*da;r+=db*db}return p/Math.sqrt(q*r)};
function ringPlots(){const a=selIdx();pc.forEach(({c})=>{const x=c.getContext('2d');if(!c._snap||!c.hit)return;x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.drawImage(c._snap,0,0);for(const i of a){const px=c.hit.sx(c.hit.X[i]),py=c.hit.sy(yv(F[i],c._ym));if(isFinite(px)&&isFinite(py))ring(x,px,py)}})}
function pdata(){const CI=cidx(),mode=/cat|txt/.test(FD[$('cf').value])?'cyc':$('cm').value,z=Math.max(1,+$('ps').value*DPR*2/3);
 pc.forEach(({s:sel,c})=>{const W=c.width,H=c.height,k=sel.value;c._d=null;c.hit=null;if(!F.length||!W||!H)return;
  const X=F.map(s=>pv(s,k));let lo=1e18,hi=-1e18;X.forEach(a=>{if(isFinite(a)){lo=Math.min(lo,a);hi=Math.max(hi,a)}});if(lo>hi){lo=0;hi=1}
  const ym=c._ym,[Y0,Y1]=yr(ym),p=Math.max(34,6.5*Math.max(fv(ym,Y0).length,fv(ym,Y1).length)+8)*DPR,w=W-p-8*DPR,h=H-26*DPR,sx=a=>p+(a-lo)/(hi-lo||1)*w,sy=a=>6*DPR+h-(a-Y0)/(Y1-Y0||1)*h,n=F.length,A=new Float32Array(n),B=new Float32Array(n);
  for(let i=0;i<n;i++){A[i]=sx(X[i]);B[i]=sy(yv(F[i],ym))}
  const NB=40,sm=Array(NB).fill(0),cn=Array(NB).fill(0);X.forEach((a,i)=>{if(!isFinite(a))return;const b=Math.min(NB-1,(a-lo)/(hi-lo||1)*NB|0);const yy=yv(F[i],ym);if(isFinite(yy)){sm[b]+=yy;cn[b]++}});
  const img=document.createElement('canvas');img.width=W;img.height=H;img.getContext('2d').drawImage($('pk').value==='one'?raster(c,A,B,new Uint8Array(n),z,[hexRGB(cs('--ac'))],.7):raster(c,A,B,CI.a,z,LUTN(mode),.7),0,0);
  c._d={lo,hi,p,w,h,sx,sy,sm,cn,img,k,Y0,Y1,ym};c.hit={X,sx,sy}})}
function pcomp(){pc.forEach(({c})=>{const W=c.width,H=c.height,x=c.getContext('2d'),d=c._d,fg=cs('--fg');x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.fillStyle=cs('--cv');x.fillRect(0,0,W,H);if(!d){c._snap=null;return}
  const{lo,hi,p,w,h,sx,sy,sm,cn,img,k,Y0,Y1,ym}=d,G=+$('gr').value;
  if($('lg').checked&&G>0&&['x','y','z','r','rc'].includes(k)&&G/(hi-lo||1)*w>=6){x.globalAlpha=.3;x.strokeStyle=cs('--mut');x.lineWidth=1;x.beginPath();for(let v=Math.ceil(lo/G)*G;v<=hi;v+=G){x.moveTo(sx(v),6*DPR);x.lineTo(sx(v),6*DPR+h)}for(let i=1;i<10;i++){x.moveTo(p,sy(Y0+i*(Y1-Y0)/10));x.lineTo(p+w,sy(Y0+i*(Y1-Y0)/10))}x.stroke();x.globalAlpha=1}
  x.drawImage(img,0,0);
  if($('le').checked){x.strokeStyle=cs('--mut');x.lineWidth=1;x.setLineDash([4,4]);x.beginPath();x.moveTo(p,sy((Y0+Y1)/2));x.lineTo(p+w,sy((Y0+Y1)/2));x.stroke();x.setLineDash([])}
  if($('lm').checked){x.strokeStyle='#e8590c';x.lineWidth=2*DPR;x.beginPath();let st=0;sm.forEach((q,b)=>{if(cn[b]<3)return;const px=sx(lo+(b+.5)/sm.length*(hi-lo)),py=sy(q/cn[b]);st?x.lineTo(px,py):x.moveTo(px,py);st=1});x.stroke();x.lineWidth=1}
  x.fillStyle=fg;x.font=11*DPR+'px system-ui';x.fillText(fv(k,lo),p,H-6*DPR);x.textAlign='right';x.fillText(fv(k,hi),p+w,H-6*DPR);x.fillText(fv(ym,Y0),p-4*DPR,sy(Y0));x.fillText(fv(ym,Y1),p-4*DPR,sy(Y1)+10*DPR);x.textAlign='left';
  const s=c._sn||(c._sn=document.createElement('canvas'));s.width=W;s.height=H;s.getContext('2d').drawImage(c,0,0);c._snap=s});ringPlots()}
const yk=()=>$('yk').value,yv=(s,m=yk())=>pv(s,m),idName=()=>yk()==='fsp'?'FSP ID':'Market ID',fy=v=>Math.round(v).toLocaleString('en-US');
function prof(){relabel();pdata();pcomp();stats()}
function yr(m=yk()){if(m==='fsp')return[0,M];const c=YRM[m];if(c&&c.F===F)return c.r;let lo=1e18,hi=-1e18;for(const s of F){const v=pv(s,m);if(isFinite(v)){if(v<lo)lo=v;if(v>hi)hi=v}}if(lo>hi){lo=0;hi=1}return(YRM[m]={F,r:[lo,hi]}).r}
function stats(){if(!F.length){$('st').textContent='';return}const out=[],nmOf=m=>{const o=[...pc[0].ys.options].find(q=>q.value===m);return o?o.textContent:m},f2=v=>Math.abs(v)>=1000?fy(v):+v.toFixed(2);
 for(const m of new Set(pc.map(o=>o.c._ym))){const Yv=F.map(s=>yv(s,m)).filter(v=>isFinite(v)),[a,b]=yr(m),o=Array(20).fill(0);if(!Yv.length)continue;Yv.forEach(v=>o[Math.min(19,Math.max(0,(v-a)/(b-a||1)*20|0))]++);const e=Yv.length/20,chi=o.reduce((s,v)=>s+(v-e)**2/e,0),ys=F.map(s=>yv(s,m));
  out.push(`${nmOf(m)}: mean ${f2(Yv.reduce((s,v)=>s+v,0)/Yv.length)} (range midpoint ${f2((a+b)/2)})  chi²(19)=${chi.toFixed(1)}  Pearson r with `+['x','y','z','r','rc','az'].map(q=>q+' '+pear(F.map(s=>pv(s,q)),ys).toFixed(3)).join('  '))}
 $('st').textContent=`n=${F.length}\n`+out.join('\n')+'\nOrange line: mean y per slice of x; dashed: midpoint of the y range.'}
