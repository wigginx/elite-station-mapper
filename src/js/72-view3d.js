/* 72-view3d.js: The 3D view: camera, projection, drawing, grids and pivot. */
const Y = { a: 0, b: -Math.PI / 2, sc: 1, fs: 1, cx: 0, cy: 0, cz: 0 };   // camera: yaw, pitch, scale, fit scale, pivot
let GI = null;      // galaxy image, if one is loaded
let dr = null;      // pointer drag in progress
let rq = 0, PP = null;   // redraw scheduled / projected-position cache
const PL = { on: false, z: 1, F: null, ox: 0, oy: 0 };   // polar view state
function cam(){const W=c3.width,H=c3.height,ca=Math.cos(Y.a),sa=Math.sin(Y.a),cb=Math.cos(Y.b),sb=Math.sin(Y.b);return{W,H,ca,sa,cb,sb,pr:(x,y,z)=>{const X=x-Y.cx,Z=z-Y.cz,x1=X*ca+Z*sa,z1=Z*ca-X*sa,y1=y-Y.cy;return[W/2+x1*Y.sc,H/2-(y1*cb-z1*sb)*Y.sc]}}}
function fit(){if(!F.length)return;const a=[1e9,1e9,1e9],b=[-1e9,-1e9,-1e9];for(const s of F){const p=[s.x,s.y,s.z];for(let i=0;i<3;i++){a[i]=Math.min(a[i],p[i]);b[i]=Math.max(b[i],p[i])}}Y.cx=(a[0]+b[0])/2;Y.cy=(a[1]+b[1])/2;Y.cz=(a[2]+b[2])/2;const dd=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])||1;Y.fs=Y.sc=Math.min(c3.width,c3.height)/dd*.95;const m=dd/10,e=10**Math.floor(Math.log10(m)),f=m/e;$('gr').value=(f<1.5?1:f<3.5?2:f<7.5?5:10)*e;Y.g=[Y.cx,Y.cy,Y.cz]}
function drawNow(){const{W,H,ca,sa,cb,sb,pr}=cam(),x=c3.getContext('2d'),fg=cs('--fg');x.setTransform(1,0,0,1,0,0);x.fillStyle=cs('--cv');x.fillRect(0,0,W,H);x.font=12*DPR+'px system-ui';
 if(!F.length){x.fillStyle=fg;x.fillText(S.length?'No stations match the filters.':'Load a station dump to begin.',16*DPR,24*DPR);return}
 if(GI&&$('gs').checked){const[x0,x1,z0,z1]=$('ge').value.split(',').map(Number),A=pr(x0,0,z1),B=pr(x1,0,z1),C=pr(x0,0,z0),iw=GI.width,ih=GI.height;x.save();x.globalAlpha=.55;x.setTransform((B[0]-A[0])/iw,(B[1]-A[1])/iw,(C[0]-A[0])/ih,(C[1]-A[1])/ih,A[0],A[1]);x.drawImage(GI,0,0);x.restore()}
 const L=$('ly').value,cf=$('cf').value,lut=LUT(cf&&/cat|txt/.test(FD[cf])?'cyc':$('cm').value),CI=cidx();let lab=CI.lab;grid(x,cam());
 if(L==='pt'){const P=proj(cam());x.drawImage(raster(c3,P.sx,P.sy,CI.a,+$('ps').value*DPR,LUTN(cf&&/cat|txt/.test(FD[cf])?'cyc':$('cm').value)),0,0)}
 else{const b=+$('bs').value||500,mn=+$('mn').value||1,B=new Map();
  {const P=proj(cam());for(let i=0;i<F.length;i++){const s=F[i],ix=Math.floor((P.sx[i]-W/2)/Y.sc/b),iy=Math.floor((H/2-P.sy[i])/Y.sc/b),q=ix*1048576+iy;let e=B.get(q);if(!e)B.set(q,e={ix,iy,n:0,a:0,s2:0});e.n++;e.a+=s.v;e.s2+=s.v*s.v}}
  const E=[...B.values()].filter(e=>e.n>=mn||L==='dn');let lo=1e18,hi=-1e18;E.forEach(e=>{const m=e.a/e.n;e.t=L==='mean'?m:L==='sd'?Math.sqrt(Math.max(0,e.s2/e.n-m*m)):e.n;lo=Math.min(lo,e.t);hi=Math.max(hi,e.t)});
  E.forEach(e=>{x.fillStyle=lut[Math.round((e.t-lo)/(hi-lo||1)*255)];x.fillRect(W/2+e.ix*b*Y.sc,H/2-(e.iy+1)*b*Y.sc,b*Y.sc+1,b*Y.sc+1)});
  {const px=b*Y.sc/DPR;x.fillStyle=fg;x.fillText(`bins of ${b} ly are ${px<10?px.toFixed(1):Math.round(px)} px on screen${px<3?`: too small to tell apart (zoom in, or try ${Math.ceil(4*DPR/Y.sc)} ly)`:''}`,12*DPR,34*DPR)}
  lab=[(L==='mean'?'mean ID ':L==='sd'?'ID spread ':'stations ')+lo.toFixed(0),hi.toFixed(0)]}
 x.fillStyle=fg;[['Sol',0,0,0],['Sgr A*',25.2,-20.9,25899.97]].forEach(([n,a,b,c])=>{const p=pr(a,b,c);x.fillText('◎ '+n,p[0]-5*DPR,p[1]+4*DPR)});
 const o=[48*DPR,H-48*DPR];[['X',1,0,0],['Y',0,1,0],['Z',0,0,1]].forEach(([n,a,b,c])=>{const z1=c*ca-a*sa,e=[o[0]+(a*ca+c*sa)*32*DPR,o[1]-(b*cb-z1*sb)*32*DPR];x.strokeStyle=fg;x.beginPath();x.moveTo(o[0],o[1]);x.lineTo(e[0],e[1]);x.stroke();x.fillText(n,e[0]+3*DPR,e[1])});
 if($('sn').checked)for(const s of NV){const p=pr(s.x,s.y,s.z);x.fillStyle='#fff';x.strokeStyle='#222';x.lineWidth=DPR;x.fillRect(p[0]-3*DPR,p[1]-3*DPR,6*DPR,6*DPR);x.strokeRect(p[0]-3*DPR,p[1]-3*DPR,6*DPR,6*DPR)}
rings3d(x,cam());secGrid(x,cam());
 const gw=140*DPR,gx=W-gw-12*DPR,gy=H-20*DPR;lut.forEach((c,i)=>{x.fillStyle=c;x.fillRect(gx+i*gw/256,gy,gw/256+1,8*DPR)});x.fillStyle=fg;x.textAlign='right';x.fillText(lab[0],gx+gw/2,gy-3*DPR);x.fillText(lab[1],gx+gw,gy-3*DPR);x.textAlign='left'}
function rs(){for(const c of[c3,...pc.map(p=>p.c)]){c.width=Math.round(c.clientWidth*DPR);c.height=Math.round(c.clientHeight*DPR)}}
function draw(){if(!rq){rq=1;requestAnimationFrame(()=>{rq=0;drawNow();if(PL.on)polar()})}}
function proj(c){const n=F.length;if(!PP||PP.F!==F){const x=new Float64Array(n),y=new Float64Array(n),z=new Float64Array(n);for(let i=0;i<n;i++){x[i]=F[i].x;y[i]=F[i].y;z[i]=F[i].z}PP={F,x,y,z,sx:new Float32Array(n),sy:new Float32Array(n)}}
 const{W,H,ca,sa,cb,sb}=c,sc=Y.sc,P=PP;for(let i=0;i<n;i++){const X=P.x[i]-Y.cx,Z=P.z[i]-Y.cz,x1=X*ca+Z*sa,z1=Z*ca-X*sa,y1=P.y[i]-Y.cy;P.sx[i]=W/2+x1*sc;P.sy[i]=H/2-(y1*cb-z1*sb)*sc}return P}
function grid(x,c){const G=+$('gr').value;if(!(G>0)||G*Y.sc<6)return;const{W,H,ca,sa,cb,sb,pr}=c,d=[Math.abs(sa*cb),Math.abs(sb),Math.abs(ca*cb)],R=Math.hypot(W,H)/2/Y.sc*1.2,C=[Y.cx,Y.cy,Y.cz];
 x.lineWidth=1;x.strokeStyle=cs('--mut');
 [[0,[1,2]],[1,[0,2]],[2,[0,1]]].forEach(([n,[p,q]])=>{const al=.4*d[n];if(al<.03)return;const pt=(a,b)=>{const v=[0,0,0];v[n]=(Y.g||C)[n];v[p]=a;v[q]=b;return pr(v[0],v[1],v[2])};x.globalAlpha=al;x.beginPath();
  for(let i=Math.floor((C[p]-R)/G);i<=Math.ceil((C[p]+R)/G);i++){const a=pt(i*G,C[q]-R),b=pt(i*G,C[q]+R);x.moveTo(a[0],a[1]);x.lineTo(b[0],b[1])}
  for(let i=Math.floor((C[q]-R)/G);i<=Math.ceil((C[q]+R)/G);i++){const a=pt(C[p]-R,i*G),b=pt(C[p]+R,i*G);x.moveTo(a[0],a[1]);x.lineTo(b[0],b[1])}x.stroke()});
 x.globalAlpha=1;x.fillStyle=cs('--mut');x.fillText(`grid ${G} ly`,12*DPR,18*DPR)}
function rings3d(x,c){if(!SEL)return;x.globalAlpha=1;for(const i of selIdx()){const p=c.pr(F[i].x,F[i].y,F[i].z);ring(x,p[0],p[1])}if($('sn').checked)for(const s of NV)if(isSel(s)){const p=c.pr(s.x,s.y,s.z);ring(x,p[0],p[1])}}
function anchor(){const c=cam(),P=proj(c),{W,H,ca,sa,cb,sb}=c;let s=0,n=0;for(let i=0;i<F.length;i++){const u=P.sx[i],v=P.sy[i];if(u<0||u>W||v<0||v>H)continue;s+=(P.y[i]-Y.cy)*sb+((P.z[i]-Y.cz)*ca-(P.x[i]-Y.cx)*sa)*cb;n++}
 if(!n)return;const d=s/n;Y.cx+=-sa*cb*d;Y.cy+=sb*d;Y.cz+=ca*cb*d}
function secGrid(x,c){if(!$('sg')||!$('sg').checked||1280*Y.sc<8)return;const R=Math.hypot(c.W,c.H)/2/Y.sc*1.2,y=Y.g?Y.g[1]:Y.cy,ln=(a,b)=>{x.moveTo(a[0],a[1]);x.lineTo(b[0],b[1])};x.strokeStyle='#e8590c';x.globalAlpha=.6;x.lineWidth=1;x.beginPath();
 for(let i=Math.floor((Y.cx-R-SO[0])/1280);i<=Math.ceil((Y.cx+R-SO[0])/1280);i++){const X=SO[0]+i*1280;ln(c.pr(X,y,Y.cz-R),c.pr(X,y,Y.cz+R))}
 for(let i=Math.floor((Y.cz-R-SO[2])/1280);i<=Math.ceil((Y.cz+R-SO[2])/1280);i++){const Z=SO[2]+i*1280;ln(c.pr(Y.cx-R,y,Z),c.pr(Y.cx+R,y,Z))}x.stroke();x.globalAlpha=1}
function dragView(e){if(!dr)return tip(e);const dx=e.clientX-dr[0],dy=e.clientY-dr[1];dr[0]=e.clientX;dr[1]=e.clientY;
 if(dr[2]){const{ca,sa,cb,sb}=cam(),k=DPR/Y.sc;Y.cx+=-ca*dx*k+sa*sb*dy*k;Y.cy+=cb*dy*k;Y.cz+=-sa*dx*k-ca*sb*dy*k}else{Y.a+=dx*.008;Y.b=Math.max(-Math.PI/2,Math.min(Math.PI/2,Y.b+dy*.008))}draw()}
