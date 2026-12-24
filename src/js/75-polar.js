/* 75-polar.js: The polar view. */
function polarOn(v){PL.on=v;$('cp').style.display=v?'block':'none';$('pq').style.display=v?'block':'none';pbt.textContent=v?'Back to 3D':'Polar view';if(v)for(const[id,k,t,d]of[['pa','@b','bearing from centre','@b'],['pr','@d','distance from centre','mk']]){const e=$(id),cur=e.value||d;e.length=0;e.add(new Option(t,k));[...pc[0].ys.options].forEach(o=>e.add(new Option(o.textContent,o.value)));e.value=cur}draw()}
const pctr=()=>({x:+$('pcx').value||0,y:+$('pcy').value||0,z:+$('pcz').value||0}),paxes=()=>{const p=$('pp').value;return[p==='zy'?'z':'x',p==='xz'?'z':'y']};
function polar(){const cp=$('cp'),DW=Math.round(cp.clientWidth*DPR),DH=Math.round(cp.clientHeight*DPR);if(!DW||!DH)return;if(cp.width!==DW||cp.height!==DH){cp.width=DW;cp.height=DH}
 const x=cp.getContext('2d'),W=cp.width,H=cp.height,fg=cs('--fg'),n=F.length;x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.fillStyle=cs('--cv');x.fillRect(0,0,W,H);x.font=12*DPR+'px system-ui';x.fillStyle=fg;
 if(!n){x.fillText('No stations to show.',16*DPR,24*DPR);return}
 const C=pctr(),[A,B]=paxes(),ak=$('pa').value,rk=$('pr').value,T=2*Math.PI,ang=new Float64Array(n),rad=new Float64Array(n);let alo=1e18,ahi=-1e18,lo=1e18,hi=-1e18;
 for(let i=0;i<n;i++){const s=F[i],du=s[A]-C[A],dv=s[B]-C[B],a=ak==='@b'?Math.atan2(du,dv):pv(s,ak),r=rk==='@d'?Math.hypot(du,dv):pv(s,rk);ang[i]=a;rad[i]=r;if(a<alo)alo=a;if(a>ahi)ahi=a;if(r<lo)lo=r;if(r>hi)hi=r}
 if(ak==='fsp'){alo=0;ahi=M}if(rk==='fsp'){lo=0;hi=M}if(rk==='@d')lo=0;if(ak!=='@b')for(let i=0;i<n;i++)ang[i]=(ang[i]-alo)/(ahi-alo||1)*T;
 const R=(Math.min(W,H)/2-24*DPR)*PL.z,h=rk==='@d'?0:.08,rr=v=>R*(h+(1-h)*(v-lo)/(hi-lo||1)),at=(r,t)=>[W/2+r*Math.sin(t),H/2-r*Math.cos(t)];
 x.strokeStyle=cs('--mut');x.lineWidth=1;x.globalAlpha=.35;for(let k=1;k<=4;k++){x.beginPath();x.arc(W/2,H/2,R*(h+(1-h)*k/4),0,T);x.stroke()}for(let d=0;d<12;d++){const p=at(R,d*T/12);x.beginPath();x.moveTo(W/2,H/2);x.lineTo(p[0],p[1]);x.stroke()}x.globalAlpha=1;
 const sx=new Float32Array(n),sy=new Float32Array(n);for(let i=0;i<n;i++){const r=rr(rad[i]);sx[i]=W/2+r*Math.sin(ang[i]);sy[i]=H/2-r*Math.cos(ang[i])}
 const cf=$('cf').value;x.drawImage(raster(cp,sx,sy,cidx().a,Math.max(1,+$('ps').value*DPR*2/3),LUTN(/cat|txt/.test(FD[cf])?'cyc':$('cm').value),.7),0,0);
 const sm=Array(72).fill(0),cn=Array(72).fill(0);let m=0,sc=0,ss=0,sv=0;for(let i=0;i<n;i++){const v=rad[i],t=ang[i];if(!isFinite(v)||!isFinite(t))continue;const b=Math.floor((t/T+1)%1*72)%72;sm[b]+=v;cn[b]++;m++;sc+=Math.cos(t);ss+=Math.sin(t);sv+=v}
 let cc=0,cq=0,qq=0,cv=0,qv=0,vv=0;for(let i=0;i<n;i++){const v=rad[i],t=ang[i];if(!isFinite(v)||!isFinite(t))continue;const c=Math.cos(t)-sc/m,q=Math.sin(t)-ss/m,d=v-sv/m;cc+=c*c;cq+=c*q;qq+=q*q;cv+=c*d;qv+=q*d;vv+=d*d}
 if($('pm').checked){x.strokeStyle='#e8590c';x.lineWidth=2*DPR;x.beginPath();let on=0;for(let b=0;b<=72;b++){const k=b%72;if(cn[k]<5){on=0;continue}const p=at(rr(sm[k]/cn[k]),(k+.5)/72*T);on?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]);on=1}x.stroke();x.lineWidth=1}
 const det=cc*qq-cq*cq,bc=det?(cv*qq-qv*cq)/det:0,bs=det?(qv*cc-cv*cq)/det:0,r2=vv?Math.max(0,(bc*cv+bs*qv)/vv):0;
 x.fillStyle=fg;x.textAlign='center';const lab=ak==='@b'?['+'+B.toUpperCase(),'+'+A.toUpperCase(),'−'+B.toUpperCase(),'−'+A.toUpperCase()]:[0,1,2,3].map(k=>fv(ak,alo+(ahi-alo)*k/4));lab.forEach((t,k)=>{const p=at(R+14*DPR,k*T/4);x.fillText(t,p[0],p[1]+4*DPR)});x.textAlign='left';
 for(let k=1;k<=4;k++){const p=at(R*(h+(1-h)*k/4),T/24);x.fillText(fv(rk,lo+(hi-lo)*k/4),p[0]+2*DPR,p[1])}
 x.fillText(`n=${m}  angular dipole r=${Math.sqrt(r2).toFixed(3)}, radius highest toward ${((Math.atan2(bs,bc)*180/Math.PI+360)%360).toFixed(0)}° (noise about ${(2.5/Math.sqrt(m||1)).toFixed(3)})`,10*DPR,18*DPR);
 if($('sn').checked&&ak==='@b'&&rk==='@d')for(const s of NV){const p=at(rr(Math.hypot(s[A]-C[A],s[B]-C[B])),Math.atan2(s[A]-C[A],s[B]-C[B]));x.fillStyle='#fff';x.strokeStyle='#222';x.fillRect(p[0]-3*DPR,p[1]-3*DPR,6*DPR,6*DPR);x.strokeRect(p[0]-3*DPR,p[1]-3*DPR,6*DPR,6*DPR)}
 for(const i of selIdx())ring(x,sx[i],sy[i]);PL.sx=sx;PL.sy=sy;PL.F=F}
const pnear=(e,r)=>{const q=$('cp').getBoundingClientRect(),px=(e.clientX-q.left)*DPR,py=(e.clientY-q.top)*DPR,o=[];if(PL.F===F)for(let i=0;i<F.length;i++){const d=Math.hypot(PL.sx[i]-px,PL.sy[i]-py);if(d<r*DPR)o.push([d,F[i]])}return o.sort((a,b)=>a[0]-b[0]).map(q=>q[1])};
function choosePolarCentre(){const v=$('pc0').value;let p=v==='sol'?[0,0,0]:v==='sga'?[25.2,-20.9,25899.97]:v==='view'?[Y.cx,Y.cy,Y.cz]:null;if(v==='sel'&&SEL){const s=S.concat(NM).find(q=>SEL.k?skey(q)===SEL.k:q.sy===SEL.sy);if(s)p=[s.x,s.y,s.z]}if(p)['pcx','pcy','pcz'].forEach((id,i)=>{$(id).value=+p[i].toFixed(2)});draw()}
function savePolarFields(){if(!S.length)return;const C=pctr(),[A,B]=paxes();for(const s of S.concat(NM)){s.m['d.polar_r']=+Math.hypot(s[A]-C[A],s[B]-C[B]).toFixed(2);s.m['d.polar_angle']=+(Math.atan2(s[A]-C[A],s[B]-C[B])*180/Math.PI).toFixed(3)}refresh()}
