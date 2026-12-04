/* Train Control game. Loaded by index.html; no inline scripts (see Content-Security-Policy). */
{
const $=(s,r=document)=>r.querySelector(s);
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const ALIAS={'6X':'6','7X':'7','FX':'F'};
const base=r=>ALIAS[r]||r;
const ORDER=['1','2','3','4','5','6','7','A','C','E','B','D','F','M','G','J','Z','L','N','Q','R','W','GS','FS','H','SI'];
const QR=['1','2','3','4','5','6','7','A','C','E','B','D','F','M','G','J','L','N','Q','R','W'];
const CAP={GS:'42 St',FS:'Franklin',H:'Rockaway',SI:'Staten Is'};
const ROW=50;
let D,ST,PAT,RT,GROUPS=[],GOF=[],CXG=new Map(),LINES={},LSET={};
let view='mapv',name=store.get('tc-name',''),SOUND=store.get('tc-sound',true);
const rnd=n=>Math.floor(Math.random()*n),pick=a=>a[rnd(a.length)];
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};

function badge(r,sz=30){const b=base(r),x=RT[b]||RT[r];const lab=b==='SI'?'SIR':x[0];return `<span class="bd${r!==b?' ex':''}${lab.length>1?' w':''}" style="--c:#${x[1]};--t:#${x[2]};--s:${sz}px">${esc(lab)}</span>`}
const sayName=r=>{const b=base(r);return b==='GS'||b==='FS'||b==='H'?'S shuttle':b==='SI'?'Staten Island Railway':RT[b][0]};
const lc=r=>'#'+RT[base(r)][1];
const art=r=>{const n=sayName(r);return /^[AEFHILMNORSX]$/.test(n)||/^S shuttle/.test(n)?'an':'a'};
const SPK='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4Z"/>',SPK_ON=SPK+'<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',SPK_OFF=SPK+'<path d="m17 9 5 6m0-6-5 6"/></svg>';

/* ---------- time ---------- */
const FMT=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric',hourCycle:'h23'});
const CLK=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit'});
function ny(){const p={};for(const x of FMT.formatToParts(new Date()))p[x.type]=x.value;let h=+p.hour;if(h===24)h=0;return{y:+p.year,m:+p.month,d:+p.day,t:h*3600+(+p.minute)*60+(+p.second)+(Date.now()%1000)/1000}}
function svc(y,m,d){const dt=new Date(Date.UTC(y,m-1,d));const k=''+dt.getUTCFullYear()+String(dt.getUTCMonth()+1).padStart(2,'0')+String(dt.getUTCDate()).padStart(2,'0');if(D.cal[k])return D.cal[k];const w=dt.getUTCDay();return w===0?'Sunday':w===6?'Saturday':'Weekday'}
const CACHE={};
function tripsOf(s){if(CACHE[s])return CACHE[s];const out=[];for(const row of D.tr[s]||[]){const pi=row[0],ds=row[1],dd=row[2],P=PAT[pi];const med=P.off[P.off.length-1]||1;let a=0;ds.forEach((d,j)=>{a+=d;const tot=Math.max(1,med+(dd?dd[j]:0));out.push({p:pi,s:a*30,e:(a+tot)*30,k:tot/med,id:s.slice(0,2)+out.length})})}return CACHE[s]=out}
let ACT=[],actAt=-1e9,actKey='';
function active(){const n=ny(),key=n.y+'-'+n.m+'-'+n.d;if(key!==actKey||Math.abs(n.t-actAt)>5){actKey=key;actAt=n.t;ACT=windowTrips(n,n.t-60,n.t+60)}return{list:ACT,t:n.t}}
function windowTrips(n,a,b){const L=[];for(const t of tripsOf(svc(n.y,n.m,n.d)))if(t.s<=b&&t.e>=a)L.push({...t,sh:0});for(const t of tripsOf(svc(n.y,n.m,n.d-1)))if(t.e>86400&&t.s-86400<=b&&t.e-86400>=a)L.push({...t,sh:-86400,id:'y'+t.id});return L}
function pos(tr,t){const o=PAT[tr.p].off,rel=(t-tr.s-tr.sh)/30/tr.k;if(rel<0||rel>o[o.length-1])return null;let lo=0,hi=o.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(o[m]<=rel)lo=m;else hi=m}const sp=o[hi]-o[lo];return{i:lo,j:hi,f:sp>0?Math.min(1,Math.max(0,(rel-o[lo])/sp)):0}}
const atStop=(tr,i)=>tr.s+tr.sh+PAT[tr.p].off[i]*30*tr.k;
const mins=s=>s<45?'now':Math.round(s/60)+' min';
const dest=P=>GROUPS[GOF[P.st[P.st.length-1]]].name;

/* ---------- live feed ---------- */
const MTA='https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/';
const FEEDS={'nyct%2Fgtfs':['1','2','3','4','5','6','7','GS'],'nyct%2Fgtfs-ace':['A','C','E','H','FS'],'nyct%2Fgtfs-bdfm':['B','D','F','M'],'nyct%2Fgtfs-g':['G'],'nyct%2Fgtfs-jz':['J','Z'],'nyct%2Fgtfs-l':['L'],'nyct%2Fgtfs-nqrw':['N','Q','R','W'],'nyct%2Fgtfs-si':['SI']};
const LIVE={by:{},trips:[],at:0,lag:0,alerts:[],alAt:0,busy:false};
const SIDX=new Map(),PREV=new Map();
const nowU=()=>Date.now()/1000;
const liveOn=()=>LIVE.trips.length>0&&nowU()-LIVE.at<150;
function routeOf(r){if(!r)return null;if(RT[r])return r;if(r==='SS'||r==='SIR')return'SI';if(/^\dX$/.test(r)&&RT[r[0]])return r[0];return null}
function staleRoutes(){const n=nowU(),s=new Set();for(const[f,rs]of Object.entries(FEEDS)){const x=LIVE.by[f];if(!x||n-x.at>=150)rs.forEach(r=>s.add(r))}return s}
function prevOf(r,d,nx,fo){const key=r+'|'+d+'|'+nx+'|'+fo;if(PREV.has(key))return PREV.get(key);let res=null;const rb=base(r);
 const tests=[P=>P.rb===rb&&P.d===d,P=>P.d===d];
 outer:for(const ok of tests)for(const need of fo==null?[false]:[true,false])for(const P of PAT){if(!ok(P))continue;const st=P.st;for(let k=1;k<st.length;k++)if(st[k]===nx&&(!need||st[k+1]===fo)){res={p:st[k-1],run:Math.max(60,(P.off[k]-P.off[k-1])*30)};break outer}}
 PREV.set(key,res);return res}
function prep(F){const out=[],tday=ny().t;
 for(const t of F.trips){const r=routeOf(t.r);if(!r||!t.stu.length)continue;const up=[];
  for(const u of t.stu){const i=SIDX.get(u.s.replace(/[NS]$/,''));if(i==null)continue;const a=u.a||u.d,dd=u.d||u.a;if(!a)continue;if(up.length&&up[up.length-1].s===i)continue;up.push({s:i,a,d:Math.max(a,dd),tk:u.tk})}
  if(!up.length)continue;const s0=t.stu[0].s,dir=/S$/.test(s0)?1:/N$/.test(s0)?0:(t.dir===3?1:0);
  let dif=tday-parseInt(t.id,10)*.6;if(dif<-43200)dif+=86400;if(dif>43200)dif-=86400;
  const pv=prevOf(r,dir,up[0].s,up[1]?up[1].s:null);
  out.push({id:t.id,r,rb:base(r),d:dir,up,asg:t.asg,veh:!!F.veh.get(t.id),started:!(dif<-60),prev0:pv?pv.p:null,run0:pv?pv.run:90})}
 return out}
function liveTrains(){const n=nowU(),T=[];
 for(const Lt of LIVE.trips){const up=Lt.up;let k=0;while(k<up.length&&up[k].d<n-5)k++;if(k>=up.length)continue;const u=up[k],o={id:Lt.id,r:Lt.r,rb:Lt.rb,d:Lt.d,L:Lt,k};
  if(u.a<=n){T.push({...o,prev:u.s,next:u.s,f:0});continue}
  const eta=u.a-n;
  if(k===0&&(!Lt.started||Lt.prev0==null)){if((Lt.veh||Lt.asg)&&eta<240)T.push({...o,prev:u.s,next:u.s,f:0});continue}
  const prev=k>0?up[k-1].s:Lt.prev0,run=k>0?Math.max(30,u.a-up[k-1].d):Lt.run0;
  if(eta>run){if(k===0&&eta>run+300)continue;T.push({...o,prev,next:prev,f:0});continue}
  T.push({...o,prev,next:u.s,f:Math.min(1,Math.max(0,1-eta/run))})}
 return T}
function schedTrains(only){const {list,t}=active(),T=[];for(const tr of list){const P=PAT[tr.p];if(only&&!only.has(P.rb))continue;const q=pos(tr,t);if(!q)continue;T.push({id:tr.id,r:P.r,rb:P.rb,d:P.d,prev:P.st[q.i],next:P.st[q.j],f:q.f,S:tr,q})}return T}
let TC=null,TCat=-1;
function trainsNow(){const n=performance.now();if(TC&&n-TCat<40)return TC;if(liveOn()){const st=staleRoutes();TC=liveTrains();if(st.size)TC=TC.concat(schedTrains(st))}else TC=schedTrains();TCat=n;return TC}
function details(T){if(T.L){const n=nowU(),U=T.L.up;return{live:true,up:U.slice(T.k).map(u=>[u.s,u.a-n,u.tk]),dest:GROUPS[GOF[U[U.length-1].s]].name}}
 const P=PAT[T.S.p],{t}=active(),j=T.q.j;return{up:P.st.slice(j).map((s,i)=>[s,atStop(T.S,j+i)-t,'']),dest:dest(P)}}
function alertsFor(r){return LIVE.alerts.filter(a=>a.rs.some(x=>{const y=x==='S'?null:routeOf(x);return y&&base(y)===r}))}
function markAlerts(){document.querySelectorAll('#mapChips .ch,#lineChips .ch').forEach(c=>c.classList.toggle('al',!!c.dataset.r&&alertsFor(c.dataset.r).length>0));renderAlPill()}
async function poll(force){if(LIVE.busy||!D||!window.GTFSRT)return;if(!force&&(document.hidden||!(view==='mapv'||view==='linev')))return;LIVE.busy=true;
 try{const n=nowU(),keys=Object.keys(FEEDS);
  const res=await Promise.allSettled(keys.map(f=>fetch(MTA+f,{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error(r.status);return r.arrayBuffer()})));
  res.forEach((r,i)=>{if(r.status!=='fulfilled')return;try{const F=GTFSRT.parseFeed(r.value);if(F.ts&&Math.abs(n-F.ts)<600)LIVE.by[keys[i]]={at:n,ts:F.ts,trips:prep(F)}}catch(e){console.warn(e)}});
  const all=[];let old=n;for(const f of keys){const x=LIVE.by[f];if(x&&n-x.at<150){all.push(...x.trips);old=Math.min(old,x.ts)}}
  if(all.length){LIVE.trips=all;LIVE.at=n;LIVE.lag=n-old}
  if(n-LIVE.alAt>120){LIVE.alAt=n;try{const r=await fetch(MTA+'camsys%2Fsubway-alerts',{cache:'no-store'});if(r.ok){const F=GTFSRT.parseFeed(await r.arrayBuffer());LIVE.alerts=F.alerts.filter(a=>a.head&&(!a.per.length||a.per.some(([s0,e0])=>s0<=n&&(!e0||e0>=n))));markAlerts()}}catch(e){}}
 }catch(e){}finally{LIVE.busy=false;TC=null;dirty=true;tick()}}
setInterval(()=>poll(),30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()});

/* ---------- setup ---------- */
function init(d){
 D=d;RT=d.rt;
 ST=d.st.map(s=>({name:s[0],lat:s[1]/1e5,lon:s[2]/1e5,cx:s[3],id:s[4],boro:s[5]||''}));
 PAT=d.pat.map(p=>({r:p[0],rb:base(p[0]),d:p[1],st:p[2],off:p[3]}));
 const GK=new Map();
 ST.forEach((s,i)=>{const k=s.cx+'|'+s.name;let g=GK.get(k);if(g==null){g=GROUPS.length;GK.set(k,g);GROUPS.push({name:s.name,m:[],rs:new Set(),cx:s.cx})}GROUPS[g].m.push(i);GOF[i]=g;(d.sv[i]||[]).forEach(r=>GROUPS[g].rs.add(r))});
 GROUPS.forEach((g,i)=>{g.rs=ORDER.filter(r=>g.rs.has(r));if(!CXG.has(g.cx))CXG.set(g.cx,[]);CXG.get(g.cx).push(i)});
 for(const r of ORDER)if(d.can[r]){LINES[r]=variants(r,'0');LSET[r]=new Set(LINES[r].flatMap(pi=>PAT[pi].st))}
 ST.forEach((x,i)=>SIDX.set(x.id,i));try{navigator.storage&&navigator.storage.persisted&&navigator.storage.persisted().then(v=>{PERSISTED=v;if(!v)askPersist()}).catch(()=>{})}catch(e){}
 applyCalm();setName();buildChips();fitMap();renderLine();renderGames();renderDrive();
 $('#load').remove();tick();setInterval(tick,1000);requestAnimationFrame(loop);
 poll(true);
 if(PL.list.length>1)setTimeout(()=>openSheet({type:'players'}),300);
 else if(!name&&!PROG.stars&&!PROG.rounds&&!store.get('tc-welcome',0)){store.set('tc-welcome',1);setTimeout(()=>openSheet({type:'players',form:'edit',welcome:1}),300)}
 setTimeout(newSpot,600);loadLand();
}
function variants(r,dir){const c=D.can[r]||{};const ids=(c[dir]||c[dir==='0'?'1':'0']||[]).slice().sort((a,b)=>PAT[b].st.length-PAT[a].st.length);const keep=[];for(const pi of ids)if(!keep.some(k=>PAT[pi].st.every(x=>PAT[k].st.includes(x))))keep.push(pi);return keep}
function others(g,r){const out=[];for(const gi of CXG.get(GROUPS[g].cx))for(const x of GROUPS[gi].rs)if(x!==base(r)&&!out.includes(x))out.push(x);return ORDER.filter(x=>out.includes(x))}

/* ---------- header ---------- */
function setName(){$('#whoT').textContent='Train Control';const rk=rankOf(PROG.stars).name,t=me().team;$('#whoS').innerHTML=(t&&RT[t]?badge(t,16)+' ':'')+esc(name||'Tap to pick your player')+' · ★ '+PROG.stars+' · '+esc(rk)}
$('#who').onclick=()=>openSheet({type:'players',form:name||PL.list.length>1?null:'edit'});
$('#info').onclick=()=>openSheet({type:'info'});

/* ---------- tabs ---------- */
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>show(b.dataset.v));
function show(v){view=v;document.querySelectorAll('.view').forEach(x=>x.classList.toggle('on',x.id===v));document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-current',b.dataset.v===v));closeSheet();if(v==='mapv')dirty=true;if(v==='linev')tickLine(true);if(v==='mapv'||v==='linev')poll()}

/* ---------- chips ---------- */
function chip(r,pressed){return `<button class="ch" data-r="${r}" aria-pressed="${pressed}" aria-label="${esc(sayName(r))} ${CAP[r]?esc(CAP[r]):''}">${badge(r,34)}${CAP[r]?'<small>'+CAP[r]+'</small>':''}</button>`}
function buildChips(){
 const rs=ORDER.filter(r=>LINES[r]);
 $('#mapChips').innerHTML=`<button class="ch" data-r="" aria-pressed="true"><span class="all">All</span></button>`+rs.map(r=>chip(r,false)).join('');
 $('#mapChips').onclick=e=>{const b=e.target.closest('.ch');if(!b)return;MAP.filter=b.dataset.r||null;$('#mapChips').querySelectorAll('.ch').forEach(x=>x.setAttribute('aria-pressed',x===b));MAP.follow=false;closeSheet();if(MAP.filter)fitTo(LINES[MAP.filter].flatMap(pi=>PAT[pi].st));else fitMap();if(MAP.study&&MAP.filter){MAP.focus=null;openSheet({type:'ln',r:MAP.filter})}dirty=true};
 $('#lineChips').innerHTML=rs.map(r=>chip(r,r===LV.r)).join('');
 $('#lineChips').onclick=e=>{const b=e.target.closest('.ch');if(!b)return;LV.r=b.dataset.r;LV.v=0;store.set('tc-line',LV.r);renderLine()};
 markAlerts();
}

/* ---------- map ---------- */
const MAP={s:1,tx:0,ty:0,fit:1,sel:null,follow:false,filter:null,pts:[],stp:[],study:false,focus:null};
const cv=$('#cv'),cx=cv.getContext('2d');let dirty=true,last=0;
const K=Math.cos(40.75*Math.PI/180);
const wx=s=>(s.lon+74)*K*100,wy=s=>(41-s.lat)*100;
function bbox(ids){let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const i of ids){const x=wx(ST[i]),y=wy(ST[i]);a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)}return[a,b,c,d]}
function fitTo(ids,pad=.86,top=118,bot=0){const W=cv.clientWidth||360,H=(cv.clientHeight||600)-top-bot;const[a,b,c,d]=bbox(ids);const s=Math.min(W/Math.max(c-a,.5),H/Math.max(d-b,.5))*pad;MAP.s=s;MAP.tx=W/2-(a+c)/2*s;MAP.ty=top+H/2-(b+d)/2*s}
function fitMap(){fitTo(ST.map((s,i)=>i).filter(i=>ST[i].lon>-74.05));MAP.fit=MAP.s}
function zoomAt(x,y,f){const ns=Math.min(MAP.fit*60,Math.max(MAP.fit*.5,MAP.s*f));const X=(x-MAP.tx)/MAP.s,Y=(y-MAP.ty)/MAP.s;MAP.s=ns;MAP.tx=x-X*ns;MAP.ty=y-Y*ns;dirty=true}
function drawMap(){
 const W=cv.clientWidth,H=cv.clientHeight,dpr=Math.min(3,devicePixelRatio||1);if(!W||!H)return;
 if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr)}
 cx.setTransform(dpr,0,0,dpr,0,0);cx.clearRect(0,0,W,H);
 const z=MAP.s/MAP.fit,lw=Math.max(2.5,Math.min(8,2.6*Math.sqrt(z))),S=MAP.s,TX=MAP.tx,TY=MAP.ty,F=MAP.filter;
 cx.lineCap='round';cx.lineJoin='round';drawLand(S,TX,TY,z,W,H);
 const order=Object.keys(LINES).sort((a,b)=>(a===F)-(b===F));
 for(const r of order){cx.globalAlpha=F&&F!==r?.16:1;cx.strokeStyle=lc(r);cx.lineWidth=lw;for(const pi of LINES[r]){cx.beginPath();PAT[pi].st.forEach((s,k)=>{const x=wx(ST[s])*S+TX,y=wy(ST[s])*S+TY;k?cx.lineTo(x,y):cx.moveTo(x,y)});cx.stroke()}}
 cx.globalAlpha=1;MAP.stp=[];
 if(MAP.study){MAP.pts=[];drawStudy(S,TX,TY,z,W,H,F);return}
 if(z>1.5){const seen=new Set(),rr=Math.min(6,1.6+z*.35);cx.lineWidth=1.8;cx.font=`800 ${z>5?14:12}px TCSans,system-ui,sans-serif`;
  ST.forEach((s,i)=>{const x=wx(s)*S+TX,y=wy(s)*S+TY;if(x<-40||y<-20||x>W+40||y>H+20)return;const g=GOF[i];if(F&&!LSET[F].has(i))return;MAP.stp.push([x,y,g]);cx.fillStyle='#111a33';cx.strokeStyle='#fff';cx.beginPath();cx.arc(x,y,rr,0,7);cx.fill();cx.stroke();if(z>3.2&&!seen.has(g)){seen.add(g);cx.fillStyle='#111a33';cx.lineWidth=4;cx.strokeStyle='#111a33';cx.strokeText(s.name,x+rr+5,y+4);cx.fillStyle='#e9edf5';cx.fillText(s.name,x+rr+5,y+4);cx.lineWidth=1.8}})}
 const TT=trainsNow();MAP.pts=[];let sel=null;
 const R=Math.max(4.5,Math.min(13,3.6*Math.sqrt(z)));
 for(const T of TT){if(F&&T.rb!==F)continue;const a=ST[T.prev],b=ST[T.next];
  const ax=wx(a),ay=wy(a),bx=wx(b),by=wy(b);let X=(ax+(bx-ax)*T.f)*S+TX,Y=(ay+(by-ay)*T.f)*S+TY;const dx=bx-ax,dy=by-ay,Ln=Math.hypot(dx,dy);if(Ln>0){const o=lw*.9;X+=-dy/Ln*o;Y+=dx/Ln*o}
  if(T.id===MAP.sel)sel=[X,Y,T];if(X<-20||Y<-20||X>W+20||Y>H+20)continue;MAP.pts.push([X,Y,T,Ln>0?Math.atan2(dy,dx):(T.d===0?-Math.PI/2:Math.PI/2)])}
 if(MAP.follow&&sel){MAP.tx+=W/2-sel[0];MAP.ty+=H*(SH?.32:.5)-sel[1]}
 for(const[X,Y,T,ang]of MAP.pts){const x=RT[T.rb];cx.fillStyle='#'+x[1];cx.strokeStyle='#fff';
  if(R<6.5){cx.lineWidth=1.6;cx.beginPath();cx.arc(X,Y,R,0,7);cx.fill();cx.stroke();continue}
  const Lc=R*2.8,Wc=R*1.6;cx.save();cx.translate(X,Y);cx.rotate(ang);cx.lineWidth=2;rr(-Lc/2,-Wc/2,Lc,Wc,Wc*.42);cx.fill();cx.stroke();
  cx.fillStyle='#dff0ff';for(const f of[-.28,0,.28]){rr(f*Lc-Wc*.16,-Wc*.3,Wc*.32,Wc*.32,2);cx.fill()}cx.fillStyle='#ffe28a';cx.beginPath();cx.arc(Lc/2-2.5,0,Math.max(1.6,R*.18),0,7);cx.fill();cx.restore();
  if(R>=9.5){const bs=R*1.2;cx.fillStyle='#'+x[1];rr(X-bs/2,Y-bs/2,bs,bs,bs*.3);cx.fill();cx.fillStyle='#'+x[2];cx.font=`700 ${Math.round(R*1.05)}px TCSans,system-ui,sans-serif`;cx.textAlign='center';cx.fillText(T.rb==='SI'?'SIR':x[0],X,Y+R*.38);cx.textAlign='start'}}
 if(sel){const[X,Y]=sel;cx.strokeStyle='#ffcf3a';cx.lineWidth=3;cx.beginPath();cx.arc(X,Y,R+7,0,7);cx.stroke()}
}
function rr(x,y,w,h,r){cx.beginPath();cx.moveTo(x+r,y);cx.arcTo(x+w,y,x+w,y+h,r);cx.arcTo(x+w,y+h,x,y+h,r);cx.arcTo(x,y+h,x,y,r);cx.arcTo(x,y,x+w,y,r);cx.closePath()}
function loop(ts){if(view==='mapv'&&(dirty||ts-last>(MAP.s/MAP.fit>2.5||MAP.follow?50:180))){drawMap();dirty=false;last=ts}requestAnimationFrame(loop)}
new ResizeObserver(()=>{dirty=true}).observe(cv);
{const P=new Map();let g=null,moved=0;
 const xy=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
 cv.addEventListener('pointerdown',e=>{try{cv.setPointerCapture(e.pointerId)}catch(_){}P.set(e.pointerId,xy(e));if(P.size===1){moved=0;g={x:P.get(e.pointerId)[0],y:P.get(e.pointerId)[1],tx:MAP.tx,ty:MAP.ty}}else if(P.size===2){const[a,b]=[...P.values()];g={pin:Math.hypot(a[0]-b[0],a[1]-b[1])||1,s:MAP.s,mx:(a[0]+b[0])/2,my:(a[1]+b[1])/2,tx:MAP.tx,ty:MAP.ty};moved=99}});
 cv.addEventListener('pointermove',e=>{if(!P.has(e.pointerId)||!g)return;P.set(e.pointerId,xy(e));
  if(P.size>=2&&g.pin){const[a,b]=[...P.values()];const d=Math.hypot(a[0]-b[0],a[1]-b[1]);const ns=Math.min(MAP.fit*60,Math.max(MAP.fit*.5,g.s*d/g.pin));const X=(g.mx-g.tx)/g.s,Y=(g.my-g.ty)/g.s;const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;MAP.s=ns;MAP.tx=mx-X*ns;MAP.ty=my-Y*ns;MAP.follow=false;dirty=true}
  else if(P.size===1&&!g.pin){const[x,y]=P.get(e.pointerId);const dx=x-g.x,dy=y-g.y;moved=Math.max(moved,Math.hypot(dx,dy));if(moved>7){MAP.tx=g.tx+dx;MAP.ty=g.ty+dy;MAP.follow=false;dirty=true}}});
 const end=e=>{if(!P.has(e.pointerId))return;const p=P.get(e.pointerId);P.delete(e.pointerId);if(P.size===0){if(moved<=7&&e.type==='pointerup')tap(p[0],p[1]);g=null}else if(P.size===1){const[q]=[...P.values()];g={x:q[0],y:q[1],tx:MAP.tx,ty:MAP.ty};moved=99}};
 cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);
 cv.addEventListener('wheel',e=>{e.preventDefault();const[x,y]=xy(e);zoomAt(x,y,Math.exp(-e.deltaY*.0018))},{passive:false});
}
function tap(x,y){if(MAP.study){let bs=null,bd=24;for(const p of MAP.stp){const d=Math.hypot(p[0]-x,p[1]-y);if(d<bd){bd=d;bs=p}}if(bs){MAP.focus={gs:new Set([bs[2]])};openSheet({type:'sg',g:bs[2]})}else{closeSheet();MAP.focus=null}dirty=true;return}
 let best=null,bd=26;for(const p of MAP.pts){const d=Math.hypot(p[0]-x,p[1]-y);if(d<bd){bd=d;best=p}}
 $('#hint').hidden=true;
 if(best){spotTap(best[2]);MAP.sel=best[2].id;openSheet({type:'train',id:best[2].id});dirty=true;return}
 let bs=null;bd=20;for(const p of MAP.stp){const d=Math.hypot(p[0]-x,p[1]-y);if(d<bd){bd=d;bs=p}}
 if(bs){openSheet({type:'stn',g:bs[2]});return}
 MAP.sel=null;MAP.follow=false;closeSheet();dirty=true}
$('#cmp').onclick=()=>{hush();const w=SOUND;SOUND=true;say('North is up. South is down. East is to the right. West is to the left.');SOUND=w};
$('#zin').onclick=()=>zoomAt(cv.clientWidth/2,cv.clientHeight/2,1.6);
$('#zout').onclick=()=>zoomAt(cv.clientWidth/2,cv.clientHeight/2,1/1.6);
$('#zfit').onclick=()=>{MAP.follow=false;if(MAP.filter)fitTo(LINES[MAP.filter].flatMap(pi=>PAT[pi].st));else fitMap();dirty=true};

/* ---------- land: borough shapes to scale (NYC DCP), drawn as raised tiles ---------- */
let LAND=null;
const BORO={M:'Manhattan',K:'Brooklyn',Q:'Queens',X:'The Bronx',S:'Staten Island'};
const LANDC={M:'#26345e',K:'#233157',Q:'#212e53',X:'#25335b',S:'#202c4f'};
// [text, lat, lon, rotation degrees, kind]  kind: b borough, w water, o outside the city (not drawn)
const GEO_LABELS=[['MANHATTAN',40.778,-73.967,-61,'b'],['BROOKLYN',40.645,-73.945,0,'b'],['QUEENS',40.715,-73.82,0,'b'],['THE BRONX',40.852,-73.866,0,'b'],['STATEN ISLAND',40.58,-74.15,0,'b'],
 ['Hudson River',40.79,-73.988,-62,'w'],['East River',40.738,-73.968,-75,'w'],['Upper New York Bay',40.665,-74.045,0,'w'],['Jamaica Bay',40.612,-73.835,0,'w'],['Atlantic Ocean',40.545,-73.98,0,'w'],
 ['New Jersey',40.735,-74.11,0,'o'],['Nassau County',40.70,-73.66,0,'o'],['Westchester',40.925,-73.845,0,'o']];
function loadLand(){fetch('land.json').then(r=>r.ok?r.json():null).then(j=>{if(!j||!Array.isArray(j.b))return;
 LAND=j.b.map(([name,code,polys])=>({name,code,polys:polys.map(f=>{const o=[];let x=f[0],y=f[1];o.push([wx({lon:x/1e5}),wy({lat:y/1e5})]);for(let i=2;i+1<f.length;i+=2){x+=f[i];y+=f[i+1];o.push([wx({lon:x/1e5}),wy({lat:y/1e5})])}return o})}));dirty=true}).catch(()=>{})}
function landPath(p,S,TX,TY,dy){cx.beginPath();for(let k=0;k<p.length;k++){const X=p[k][0]*S+TX,Y=p[k][1]*S+TY+dy;k?cx.lineTo(X,Y):cx.moveTo(X,Y)}cx.closePath()}
function drawLand(S,TX,TY,z,W,H){if(!LAND)return;const dep=Math.max(3,Math.min(14,2.4*Math.sqrt(z)));
 cx.fillStyle='#070c1c';for(const b of LAND)for(const p of b.polys){landPath(p,S,TX,TY,dep);cx.fill()}
 for(const b of LAND){cx.fillStyle=LANDC[b.code]||'#223056';for(const p of b.polys){landPath(p,S,TX,TY,0);cx.fill()}}
 cx.strokeStyle='#ffffff14';cx.lineWidth=1;for(const b of LAND)for(const p of b.polys){landPath(p,S,TX,TY,0);cx.stroke()}
 if(z>2.6)return;
 for(const[t,la,lo,rot,k]of GEO_LABELS){const X=wx({lon:lo})*S+TX,Y=wy({lat:la})*S+TY;if(X<-200||Y<-50||X>W+200||Y>H+50)continue;
  cx.save();cx.translate(X,Y);cx.rotate(rot*Math.PI/180);cx.textAlign='center';
  if(k==='b'){cx.font='800 13px TCSans,system-ui,sans-serif';cx.fillStyle='#9fb0dacc';cx.letterSpacing='2px'}else if(k==='w'){cx.font='italic 400 13px TCSans,system-ui,sans-serif';cx.fillStyle='#7d93c9cc'}else{cx.font='600 12px TCSans,system-ui,sans-serif';cx.fillStyle='#8390b0aa'}
  cx.fillText(t,0,4);cx.restore();cx.letterSpacing='0px'}
 cx.textAlign='start'}

/* ---------- study map: every station, its name, its daytime trains ---------- */
function setStudy(on){MAP.study=!!on;$('#mLive').setAttribute('aria-pressed',!on);$('#mStudy').setAttribute('aria-pressed',!!on);$('#msearch').hidden=!on;$('#mq').value='';$('#mres').innerHTML='';
 if(!on){MAP.focus=null;$('#fcard').hidden=true}MAP.sel=null;MAP.follow=false;closeSheet();$('#hint').hidden=true;renderSpot();dirty=true}
function drawStudy(S,TX,TY,z,W,H,F){const rad=Math.max(2.6,Math.min(7,1.8+z*.45)),fg=MAP.focus&&MAP.focus.gs,lab=[];
 ST.forEach((s,i)=>{const x=wx(s)*S+TX,y=wy(s)*S+TY;if(x<-40||y<-20||x>W+40||y>H+20)return;if(F&&!LSET[F].has(i))return;const g=GOF[i],big=GROUPS[g].rs.length>1||(CXG.get(GROUPS[g].cx)||[]).length>1;
  MAP.stp.push([x,y,g]);cx.fillStyle=big?'#fff':'#111a33';cx.strokeStyle=big?'#111a33':'#fff';cx.lineWidth=big?2:1.6;cx.beginPath();cx.arc(x,y,big?rad+1:rad,0,7);cx.fill();cx.stroke();
  lab.push([x,y,g,(fg&&fg.has(g)?1000:0)+GROUPS[g].rs.length*2+(big?3:0),big?rad+1:rad])});
 if(fg){cx.strokeStyle='#ffcf3a';cx.lineWidth=3;for(const[x,y,g,,r]of lab)if(fg.has(g)){cx.beginPath();cx.arc(x,y,r+6,0,7);cx.stroke()}}
 const all=z>2.2||!!F;if(!all&&!fg)return;
 lab.sort((a,b)=>b[3]-a[3]);const fs=z>6?15:13,boxes=[],seen=new Set();cx.font=`700 ${fs}px TCSans,system-ui,sans-serif`;let n=0;
 for(const[x,y,g,,r]of lab){if(seen.has(g)||n>160)continue;const isF=!!(fg&&fg.has(g));if(!all&&!isF)continue;const t=GROUPS[g].name,w=cx.measureText(t).width;let pl=null;
  for(const dx of[r+7,-(r+7)-w]){const b=[x+dx-3,y-fs/2-4,w+6,fs+8];if(b[0]<2||b[0]+b[2]>W-2)continue;if(!isF&&boxes.some(c=>b[0]<c[0]+c[2]&&c[0]<b[0]+b[2]&&b[1]<c[1]+c[3]&&c[1]<b[1]+b[3]))continue;pl=b;break}
  if(!pl)continue;seen.add(g);boxes.push(pl);n++;
  if(isF){cx.fillStyle='#ffcf3a';rr(pl[0],pl[1],pl[2],pl[3],6);cx.fill();cx.fillStyle='#1b1b1b';cx.fillText(t,pl[0]+3,y+fs*.36)}
  else{cx.lineWidth=4;cx.strokeStyle='#111a33';cx.strokeText(t,pl[0]+3,y+fs*.36);cx.fillStyle='#e9edf5';cx.fillText(t,pl[0]+3,y+fs*.36)}}}
function groupIds(gs){return [...gs].flatMap(g=>GROUPS[g].m)}
function fitFocus(gs,bot){const W=cv.clientWidth||360;fitTo(groupIds(gs),.78,118,bot);const lim=MAP.fit*(gs.length===1?14:9);if(MAP.s>lim){const k=lim;const X=(W/2-MAP.tx)/MAP.s,Y=((118+((cv.clientHeight||600)-bot))/2-MAP.ty)/MAP.s;MAP.s=k;MAP.tx=W/2-X*k;MAP.ty=(118+((cv.clientHeight||600)-bot))/2-Y*k}dirty=true}
function setFilter(r){MAP.filter=r||null;$('#mapChips').querySelectorAll('.ch').forEach(x=>x.setAttribute('aria-pressed',(x.dataset.r||'')===(r||'')))}
function focusStation(g){MAP.focus={gs:new Set([g])};$('#fcard').hidden=true;fitFocus([g],(cv.clientHeight||600)*.6);openSheet({type:'sg',g})}
function showOnMap(q){const f=q.focus;if(!f)return;show('mapv');setStudy(true);MAP.focus={gs:new Set(f.gs)};setFilter(f.r?base(f.r):null);
 const card=$('#fcard'),txt=q.ty==='who'?`${q.explain}${q.ans.map(sayName).join(', ')}.`:q.explain;
 card.innerHTML=`<div class="sp-h"><span class="sp-k">Check it on the map</span><button class="ib" id="fcX" aria-label="Close">×</button></div><p>${esc(txt)}</p><div class="row"><button class="btn sm" id="fcMore">${f.sheet&&f.sheet.type==='ln'?'Whole line':'Station details'}</button><button class="btn sm go" id="fcBack">Back to the question</button></div>`;
 card.hidden=false;fitFocus(f.gs,card.offsetHeight+40);
 $('#fcX').onclick=()=>{card.hidden=true};$('#fcBack').onclick=()=>show('quizv');
 $('#fcMore').onclick=()=>{card.hidden=true;if(f.sheet)openSheet(f.sheet)};say(txt)}
function canonAt(r,g){const out=[];for(const d of['0','1'])for(const pi of((D.can[r]||{})[d]||[])){const sq=gseq(pi),k=sq.indexOf(g);if(k<0)continue;const de=dest(PAT[pi]);if(!out.some(o=>o.dest===de&&o.next===(k+1<sq.length?sq[k+1]:-1)))out.push({dest:de,next:k+1<sq.length?sq[k+1]:-1,prev:k>0?sq[k-1]:-1})}return out}
function renderSG(g){const G=GROUPS[g],b=BORO[ST[G.m[0]].boro]||'',other=[];for(const gi of CXG.get(G.cx)||[])for(const x of GROUPS[gi].rs)if(!G.rs.includes(x)&&!other.includes(x))other.push(x);
 const rows=G.rs.map(r=>{const c=canonAt(r,g);const lines=c.length?c.map(o=>o.next<0?`<p>Last stop for trains from <b>${esc(gname(o.prev))}</b></p>`:`<p>To <b>${esc(o.dest)}</b>: next stop <b>${esc(gname(o.next))}</b></p>`).join(''):'<p>Stops here only part of the day.</p>';
  return `<div class="sgr">${badge(r,36)}<div class="sgt">${lines}</div><button class="btn sm" data-line="${r}" aria-label="All ${esc(sayName(r))} stops">Line</button></div>`}).join('');
 setB(`<div class="sh-h">${sign(G.name,b)}</div><h3>Trains that stop here on weekdays in the daytime</h3>${rows||'<p class="pcn">No daytime trains.</p>'}${other.length?`<h3>Also in this station</h3><div class="score">${other.map(x=>badge(x,30)).join('')}</div>`:''}`);
 $('#sheetB').querySelectorAll('[data-line]').forEach(x=>x.onclick=()=>{const r=x.dataset.line;setFilter(base(r));MAP.focus=null;fitTo(LINES[base(r)]?LINES[base(r)].flatMap(pi=>PAT[pi].st):G.m);openSheet({type:'ln',r})})}
function renderLN(r){const c=D.can[r]||{},pis=(c['1']||c['0']||[]).slice().sort((a,b)=>gseq(b).length-gseq(a).length);if(!pis.length){setB('<p class="pcn">No stop list for this line.</p>');return}
 const main=gseq(pis[0]),li=g=>{const tx=GROUPS[g].rs.filter(x=>base(x)!==base(r));return `<li style="--lc:${lc(r)}"><button class="lst" data-g="${g}"><i></i><span>${esc(gname(g))}</span><span class="tx">${tx.map(x=>badge(x,20)).join('')}</span></button></li>`};
 let br='';for(const pi of pis.slice(1)){const s2=gseq(pi);let k=0;while(k<s2.length&&k<main.length&&s2[k]===main[k])k++;if(k>=s2.length)continue;br+=`<h3>Some trains go to ${esc(gname(s2[s2.length-1]))}</h3><p class="pcn">${k?`After ${esc(gname(s2[k-1]))}:`:'From the start:'}</p><ol class="lnl">${s2.slice(k).map(li).join('')}</ol>`}
 setB(`<div class="sh-h">${badge(r,48)}<div><h2>${esc(sayName(r))} train</h2><p>${esc(gname(main[0]))} to ${esc(gname(main[main.length-1]))} · ${main.length} stops in the daytime</p></div></div><ol class="lnl">${main.map(li).join('')}</ol>${br}`);
 $('#sheetB').querySelectorAll('.lst').forEach(x=>x.onclick=()=>focusStation(+x.dataset.g))}
function findStations(t){t=t.toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();if(!t)return[];const seen=new Set(),hit=[];
 GROUPS.forEach((G,g)=>{const n=G.name.toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ');if(!n.includes(t)||seen.has(G.name+'|'+G.cx))return;seen.add(G.name+'|'+G.cx);hit.push([n.startsWith(t)?0:n.split(' ').some(w=>w.startsWith(t))?1:2,g])});
 return hit.sort((a,b)=>a[0]-b[0]||GROUPS[a[1]].name.localeCompare(GROUPS[b[1]].name)).slice(0,6).map(x=>x[1])}
$('#mLive').onclick=()=>setStudy(false);$('#mStudy').onclick=()=>setStudy(true);
$('#mq').oninput=()=>{const r=findStations($('#mq').value);$('#mres').innerHTML=r.map(g=>`<button class="mr" data-g="${g}">${esc(GROUPS[g].name)}<span>${GROUPS[g].rs.map(x=>badge(x,18)).join('')}</span></button>`).join('')||($('#mq').value.trim()?'<p class="pcn">No station with that name.</p>':'')};
$('#mres').onclick=e=>{const b=e.target.closest('.mr');if(!b)return;$('#mq').value='';$('#mres').innerHTML='';$('#mq').blur();focusStation(+b.dataset.g)};

/* ---------- spotter missions (find a real train on the live map) ---------- */
const SP={m:null,msg:''};
function spotOK(T,m){if(!T||!m||T.rb!==m.rb)return false;try{return details(T).dest===m.dest}catch(e){return false}}
function newSpot(){const TT=trainsNow().filter(T=>T.rb!=='SI'),fav=me().team;let pool=TT;
 if(fav&&Math.random()<.4){const f=TT.filter(T=>T.rb===fav);if(f.length)pool=f}
 for(let k=0;k<12&&pool.length;k++){const T=pick(pool);let d='';try{d=details(T).dest}catch(e){}
  if(d&&!(SP.m&&SP.m.rb===T.rb&&SP.m.dest===d)){SP.m={rb:T.rb,dest:d};SP.msg='';renderSpot();return}}
 SP.m=null;renderSpot()}
const spotSay=()=>`Spotter mission. Find ${art(SP.m.rb)} ${sayName(SP.m.rb)} train going to ${spoken(SP.m.dest)}. Tap it on the map!`;
function renderSpot(){const el=$('#spot');if(!el)return;const m=SP.m;if(!m||MAP.study){el.hidden=true;return}el.hidden=false;
 const h=$('#hint');if(h)h.hidden=true;
 el.innerHTML=`<div class="sp-h"><span class="sp-k">Spotter mission</span><button class="ib" id="spSay" aria-label="Read the mission to me">${SPK_ON}</button><button class="ib" id="spShow" aria-label="Show only ${esc(sayName(m.rb))} trains on the map"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h18l-7 8v6l-4-2v-4Z"/></svg></button><button class="ib" id="spNew" aria-label="New mission">↻</button></div><p>Find ${art(m.rb)} ${badge(m.rb,26)} train going to <b>${esc(m.dest)}</b>. Tap it!</p><p class="sp-f" aria-live="polite">${esc(SP.msg)}</p>`;
 $('#spSay').onclick=()=>{hush();const w=SOUND;SOUND=true;say(spotSay());SOUND=w};
 $('#spShow').onclick=()=>{const c=document.querySelector(`#mapChips .ch[data-r="${m.rb}"]`);if(c)c.click()};
 $('#spNew').onclick=()=>newSpot()}
function spotTap(T){const m=SP.m;if(!m)return;
 if(spotOK(T,m)){SP.m=null;PROG.spot++;dayLog().s++;markDay();addStars(2);yay();if(!calm())confetti();toast('You spotted it! +2 ★');renderSpot();setTimeout(newSpot,3500);return}
 let d='';try{d=details(T).dest}catch(e){}
 SP.msg=`That's ${art(T.rb)} ${sayName(T.rb)} train${d?' to '+d:''}. Keep looking!`;
 if(!trainsNow().some(x=>spotOK(x,m))){SP.msg="Those trains finished their trips. Here's a new mission.";setTimeout(newSpot,1800)}
 renderSpot()}

/* ---------- sheet ---------- */
let SH=null;
function openSheet(o){SH=o;shLast='';$('#sheet').hidden=false;renderSheet();$('#sheet').scrollTop=0}
function closeSheet(){SH=null;$('#sheet').hidden=true;if(MAP.sel){MAP.sel=null;MAP.follow=false;dirty=true}document.querySelectorAll('.tn.sel').forEach(e=>e.classList.remove('sel'))}
$('#sheetX').onclick=closeSheet;
function findT(id){return trainsNow().find(x=>x.id===id)}
let shLast='';
function setB(h){if(h!==shLast){shLast=h;$('#sheetB').innerHTML=h;return true}return false}
function richAlert(t){return esc(t).replace(/\[([A-Z0-9]{1,3})\]/g,(m,x)=>{const y=x==='S'?'GS':x==='SIR'?'SI':routeOf(x);return y&&RT[base(y)]?badge(y,22):m}).replace(/\n+/g,'<br>')}
function renderSheet(){if(SH&&SH.type==='sg'){renderSG(SH.g);return}if(SH&&SH.type==='ln'){renderLN(SH.r);return}
if(!SH)return;const B={set innerHTML(h){setB(h)}};
 if(SH.type==='players'){renderPlayers();return}
 if(SH.type==='info'){const tg=(k,l,sub)=>`<div class="tg"><span>${l}${sub?`<small class="dim" style="display:block;font-weight:500">${sub}</small>`:''}</span><button data-k="${k}" aria-pressed="${k==='sound'?SOUND:!!PROG[k]}" aria-label="${l}"></button></div>`;
  B.innerHTML=`<div class="pc"><div class="sh-h">${mascot('happy',48)}<div><h2>Grown-ups corner</h2><p>${liveOn()?`<b class="lv">LIVE</b> trains from the MTA feed, updated every 30 seconds.${LIVE.lag>60?` The feed is ${Math.round(LIVE.lag/60)} min behind, so trains may not be where they really are.`:''}`:'Trains from the timetable (live feed not reachable right now)'}</p></div></div>
  <h3>This week: ${esc(name||'this player')}</h3>${weekHTML()}${PL.list.length>1?'<p class="pcn">Switch players (tap the name at the top) to see another week.</p>':''}
  <h3>Players and saving</h3>${(()=>{const[k,t]=storageNote();return `<p class="stbox ${k}">${esc(t)}</p>`})()}<p class="pcn">Progress saves after every answer. Each player has their own stars, cards, level and settings.</p>
  ${PL.list.map(p=>{const pr=p.id===PL.active?PROG:p.prog;return `<div class="prow"><span><b>${esc(p.name||'New player')}</b><small class="dim">★ ${pr.stars} · ${pr.lines.length} card${pr.lines.length===1?'':'s'} · ${pr.days.length} day${pr.days.length===1?'':'s'} played${p.last?` · last played ${new Date(p.last).toLocaleDateString()}`:''}</small><small class="bk">${esc(backupState(p))}</small></span><span class="pbtn"><button class="btn sm go" data-copy="${p.id}">Back up</button>${PL.list.length>1?`<button class="btn sm" data-del="${p.id}">Remove</button>`:''}</span></div>`}).join('')}
  <p class="pcn"><b>Back up</b> sends his save to you (text it or email it to yourself). To pick up on any device or browser, open the game there and paste that message here.</p>
  <div class="loadc"><input id="codeIn" class="inp" placeholder="Paste a save code" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="btn go" id="codeGo">Load</button></div><p class="pcn" id="codeMsg" aria-live="polite"></p><textarea id="codeOut" class="inp" rows="3" readonly hidden></textarea>
  <p class="pcn"><b>Best setup if he plays now and then:</b> on iPhone or iPad, open the game in Safari, tap Share, then Add to Home Screen, and always open it from that icon. On Android, open it in Chrome, tap the ⋮ menu, then Add to Home screen or Install app. On iPhone and iPad the Home Screen app keeps its own save, separate from Safari, so move existing progress into it with a backup. On Android it shares Chrome's save.</p>
  <h3>Settings</h3>${tg('auto','Read questions out loud','Good for early readers')}${tg('sound','Sounds and announcements')}${tg('calm','Calm mode','Less motion, no confetti')}
  <p class="fl2">Suggest a break after this many rounds in a day<small class="dim">The end-of-round screen says it's a good place to stop. Nothing locks.</small></p><div class="lvl brk" role="group" aria-label="Suggest a break after">${[[0,'Off'],[2,'2'],[3,'3'],[5,'5']].map(([n,l])=>`<button data-b="${n}" aria-pressed="${PROG.brk===n}">${l}${n?'<small>rounds</small>':''}</button>`).join('')}</div>
  <div class="lvl" style="margin-top:12px">${LEVELS.map(([n,l,a])=>`<button data-l="${n}" aria-pressed="${PROG.level===n}">${stars(n)} ${l}<small>${a}</small></button>`).join('')}</div>
  <h3>What the games practice</h3><ul>
  <li><b>Train clock</b>: telling time to 5 minutes on a clock face (Easy, grade 2 standard 2.MD.C.7); minutes and elapsed time from real arrival and ride times (Medium/Expert, grade 3 standard 3.MD.A.1)</li>
  <li><b>Which way?</b>: compass rose and north/south/east/west on a real route map; northeast, southwest and the rest at Expert (grade 2–3 map skills)</li>
  <li><b>Uptown numbers</b>: comparing 2- and 3-digit numbers with street numbers (2.NBT.A.4)</li>
  <li><b>Count the stops</b>: counting on, with a picture of the stops at Easy</li>
  <li><b>Train graph</b>: reading a bar graph of trains running right now; most/fewest, how many more, how many in all (2.MD.D.10, 3.MD.B.3)</li>
  <li><b>Subway games</b> (who stops here, what's next, mystery line, end of the line): reading station names and reasoning about his favorite system. Every question can be read aloud.</li></ul>
  <h3>How it's built</h3><ul>
  <li>No ads, purchases, accounts or chat. Progress stays on this device.</li>
  <li>No countdown timers and no "come back" reminders. Games come in rounds of 10, then a natural place to stop.</li>
  <li>A wrong answer gets a gentle "try again", never a penalty. Stars come from first tries.</li>
  <li>Same layout every time; sound, motion and read-aloud can be turned off.</li>
  <li>Challenge mode is pass-the-phone on one device. Nothing goes online.</li>
  <li>Spotter missions (on the map) and ride missions (after each round) point him at real trains and real rides.</li></ul>
  <h3>Play together</h3><ul><li>Play Challenge with him. Grown-ups get Expert questions, so he can beat you.</li><li>Try the ride mission at the end of a round on your next trip.</li><li>On a real ride, have him predict the next stop, then check the live map.</li><li>Ask him to explain an answer to you. Teaching it back builds the skill.</li></ul>
  <h3>Where the facts come from</h3><p class="pcn">Trains, stations and routes come from the MTA's public data: the live train feed, the subway timetable, and the MTA Subway Stations list (which trains stop at each station on weekdays in the daytime). Questions use daytime service. Answers that are only true at night, on weekends or in rush hours are never offered as wrong choices. Train positions can be late or wrong; for a real trip, check the MTA.</p><p class="pcn">Land and water on the map: NYC Department of City Planning borough boundaries (NYC Open Data).</p><p class="note">Train Control is a free family game. It is not made, licensed or endorsed by the MTA.</p></div>`;
  $('#sheetB').querySelectorAll('.tg button').forEach(b=>b.onclick=()=>{const k=b.dataset.k;if(k==='sound'){SOUND=!SOUND;store.set('tc-sound',SOUND);if(!SOUND)hush()}else{PROG[k]=!PROG[k];saveProg();applyCalm()}b.setAttribute('aria-pressed',k==='sound'?SOUND:!!PROG[k])});
  $('#sheetB').querySelectorAll('[data-copy]').forEach(b=>b.onclick=async()=>{const p=PL.list.find(x=>x.id===b.dataset.copy);if(!p)return;const c=backupText(p),out=$('#codeOut'),msg=$('#codeMsg');askPersist();
   const ok=t=>{markBackup(p);msg.textContent=t;const row=b.closest('.prow');const bk=row&&row.querySelector('.bk');if(bk)bk.textContent=backupState(p)};
   if(navigator.share){try{await navigator.share({title:`Train Control save for ${p.name||'player'}`,text:c});ok(`Backed up ${p.name||'the player'}.`);return}catch(e){if(e&&e.name==='AbortError'){msg.textContent='Backup cancelled.';return}}}
   try{await navigator.clipboard.writeText(c);ok(`Copied ${p.name||'the player'}'s backup. Paste it into a text or email to yourself.`)}catch(e){out.value=c;out.hidden=false;out.select();msg.textContent='Copy the text below and send it to yourself.';markBackup(p)}});
  $('#sheetB').querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{if(b.dataset.arm!=='1'){b.dataset.arm='1';b.textContent='Tap again to remove';return}const id=b.dataset.del;if(PL.list.length<2)return;if(id===PL.active)switchPlayer(PL.list.find(x=>x.id!==id).id);PL.list=PL.list.filter(x=>x.id!==id);store.set('tc-players',PL);setName();openSheet({type:'info'})});
  $('#codeGo').onclick=()=>{const msg=$('#codeMsg');try{const o=loadCode($('#codeIn').value);msg.textContent=`Loaded ${o.name||'player'}: ★ ${o.prog.stars}, ${o.prog.lines.length} cards.`;setTimeout(()=>openSheet({type:'info'}),1200)}catch(e){msg.textContent="That code didn't work. Check that the whole code was pasted."}};
  $('#sheetB .brk').onclick=e=>{const b=e.target.closest('button');if(!b)return;PROG.brk=+b.dataset.b;saveProg();$('#sheetB .brk').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b))};
  $('#sheetB .lvl:not(.brk)').onclick=e=>{const b=e.target.closest('button');if(!b)return;PROG.level=+b.dataset.l;saveProg();$('#sheetB .lvl:not(.brk)').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));if(!RND.on)renderGames()};
  return}
 if(SH.type==='alerts'){const al=alertsFor(SH.r);B.innerHTML=`<div class="sh-h">${badge(SH.r,48)}<div><h2>Service changes</h2><p>${al.length} right now</p></div></div>${al.map(a=>`<div class="al-i">${a.type?`<small>${esc(a.type)}</small>`:''}<p>${richAlert(a.head)}</p></div>`).join('')||'<p class="then">Good service. No changes right now.</p>'}`;return}
 if(SH.type==='train'){const T=findT(SH.id);if(!T){B.innerHTML=`<div class="sh-h"><h2>That train finished its trip</h2></div><p class="then">It reached the last stop. Pick another one!</p>`;return}
  const Dt=details(T),up=Dt.up;if(!up.length){B.innerHTML='<div class="sh-h"><h2>Train is at the end of the line</h2></div>';return}
  const nx=up[0],here=nx[1]<=15,nm=esc(gname(GOF[nx[0]])),tk=nx[2]?` <span class="tk">track ${esc(nx[2])}</span>`:'';
  const then=up.slice(1,4).map(u=>esc(gname(GOF[u[0]])));const ex=T.r!==T.rb?' express':'';
  B.innerHTML=`<div class="sh-h">${badge(T.r,56)}<div><h2>to ${esc(Dt.dest)}</h2><p>${esc(sayName(T.r))}${ex} train · ${Dt.live?'<b class="lv">LIVE</b>':'timetable'} · ${up.length===1?'last stop next':up.length+' stops to go'}</p></div></div>
  <p class="big">${here?`At ${nm} <em>now</em>`:`Next stop: ${nm} <em>${mins(nx[1])}</em>`}${tk}</p>
  ${then.length?`<p class="then">Then ${then.join(' → ')}${up.length>4?' …':''}</p>`:'<p class="then">That is the last stop.</p>'}
  <div class="row">${view==='mapv'?`<button class="btn go" id="fol">${MAP.follow?'Stop following':'Follow this train'}</button>`:`<button class="btn go" id="onmap">Find on the map</button>`}<button class="btn" id="ride">Whole ${esc(sayName(T.rb))} line</button></div>`;
  const f=$('#fol');if(f)f.onclick=()=>{MAP.follow=!MAP.follow;if(MAP.follow&&MAP.s/MAP.fit<3)zoomAt(cv.clientWidth/2,cv.clientHeight/2,3*MAP.fit/MAP.s);dirty=true;renderSheet()};
  const m=$('#onmap');if(m)m.onclick=()=>{const id=SH.id;show('mapv');MAP.filter=null;$('#mapChips').querySelectorAll('.ch').forEach(x=>x.setAttribute('aria-pressed',x.dataset.r===''));MAP.sel=id;MAP.follow=true;if(MAP.s/MAP.fit<3.5)MAP.s=MAP.fit*3.5;openSheet({type:'train',id});dirty=true};
  $('#ride').onclick=()=>{const rb=LINES[T.rb]?T.rb:LV.r;LV.r=rb;LV.v=Math.max(0,(LINES[rb]||[]).findIndex(pi=>PAT[pi].st.includes(T.next)));const id=SH.id;show('linev');renderLine();LV.sel=id;tickLine(true);openSheet({type:'train',id})};
  return}
 if(SH.type==='stn'){const g=GROUPS[SH.g],set=new Set(g.m),out=[],lv=liveOn();
  if(lv){const n=nowU();for(const Lt of LIVE.trips){const u=Lt.up;for(let i=0;i<u.length-1;i++)if(set.has(u[i].s)&&u[i].a>=n-20&&u[i].a<=n+1800)out.push([u[i].a-n,Lt.r,gname(GOF[u[u.length-1].s])])}}
  if(!lv||staleRoutes().size){const n=ny(),t=n.t,st=staleRoutes();for(const tr of windowTrips(n,t-30,t+1800)){const P=PAT[tr.p];if(lv&&!st.has(P.rb))continue;P.st.forEach((s,i)=>{if(set.has(s)&&i<P.st.length-1){const at=atStop(tr,i);if(at>=t-20&&at<=t+1800)out.push([at-t,P.r,dest(P)])}})}}
  out.sort((a,b)=>a[0]-b[0]);const xs=others(SH.g,'');const tf=xs.filter(r=>!g.rs.includes(r));
  B.innerHTML=`<div class="sh-h"><div><h2>${esc(g.name)}</h2><p>Daytime trains here</p></div></div><div class="lines">${g.rs.map(r=>badge(r,34)).join('')||'<span class="then">No daytime trains</span>'}</div>
  ${tf.length?`<p class="then">Transfer to ${tf.map(r=>badge(r,22)).join(' ')} in the same station</p>`:''}
  <p class="big" style="margin-top:16px">Coming next ${lv?'<b class="lv">LIVE</b>':''}</p><ul class="arr">${out.slice(0,7).map(([w,r,d])=>`<li>${badge(r,28)}<span class="tx">to ${esc(d)}</span><b>${mins(w)}</b></li>`).join('')||'<li><span class="tx">No trains in the next 30 minutes</span></li>'}</ul>`}
}

/* ---------- line view ---------- */
const LV={r:store.get('tc-line','A'),v:0,rows:[],rowOf:new Map(),els:new Map(),sel:null};
function renderLine(){
 if(!LINES[LV.r])LV.r='A';const r=LV.r,vs=LINES[r];if(LV.v>=vs.length)LV.v=0;const P=PAT[vs[LV.v]];
 $('#lineChips').querySelectorAll('.ch').forEach(x=>{x.setAttribute('aria-pressed',x.dataset.r===r);if(x.dataset.r===r)x.scrollIntoView({block:'nearest',inline:'center'})});
 const rows=P.st.slice().reverse();LV.rows=rows;LV.rowOf=new Map(rows.map((s,i)=>[s,i]));
 const top=GROUPS[GOF[rows[0]]].name,bot=GROUPS[GOF[rows[rows.length-1]]].name;
 const sameStart=vs.every(pi=>PAT[pi].st[0]===PAT[vs[0]].st[0]);const vl=vs.map((pi,i)=>{const p=PAT[pi];const lab=sameStart?dest(p):gname(GOF[p.st[0]]);return `<button data-i="${i}" aria-pressed="${i===LV.v}">${esc(lab)}</button>`}).join('');
 $('#lvHead').innerHTML=`<div class="lv-h">${badge(r,44)}<div><h2>${esc(RT[r][3])}</h2><p id="lvCount">${rows.length} stations</p></div></div><div id="lvAl"></div>${vs.length>1?`<div class="vars">${vl}</div>`:''}<div class="legend"><span>▲ to <b>${esc(top)}</b></span><span>▼ to <b>${esc(bot)}</b></span></div>`;
 const vv=$('#lvHead .vars');if(vv)vv.onclick=e=>{const b=e.target.closest('button');if(!b)return;LV.v=+b.dataset.i;renderLine()};
 const st=$('#strip');st.style.setProperty('--lc',lc(r));
 st.innerHTML=rows.map((s,i)=>{const g=GOF[s],xs=others(g,r);return `<button class="st${i===0?' first':''}${i===rows.length-1?' last':''}" data-g="${g}"><span class="trk"><span class="dot"></span></span><span class="nm">${esc(GROUPS[g].name)}</span><span class="xf">${xs.map(x=>badge(x,20)).join('')}</span></button>`}).join('')+'<div class="trains" id="trains"></div>';
 LV.els=new Map();renderAlPill();
 st.onclick=e=>{const tb=e.target.closest('.tn');if(tb){LV.sel=tb.dataset.id;document.querySelectorAll('.tn').forEach(x=>x.classList.toggle('sel',x===tb));openSheet({type:'train',id:tb.dataset.id});return}const b=e.target.closest('.st');if(b)openSheet({type:'stn',g:+b.dataset.g})};
 tickLine(true);
}
function tickLine(force){if(view!=='linev'&&!force)return;const box=$('#trains');if(!box)return;const seen=new Set(),place=[];let up=0,dn=0;
 for(const T of trainsNow()){if(T.rb!==LV.r)continue;const a=LV.rowOf.get(T.prev),b=LV.rowOf.get(T.next);if(a==null||b==null)continue;
  const y=a+(b-a)*T.f,isUp=T.d===0;isUp?up++:dn++;seen.add(T.id);let el=LV.els.get(T.id);
  if(!el){el=document.createElement('button');el.className='tn new '+(isUp?'up':'dn');el.dataset.id=T.id;el.setAttribute('aria-label',sayName(T.r)+' train');{const x=RT[T.rb];el.innerHTML=`<span class="cv" style="--c:#${x[1]};--t:#${x[2]}">${esc(T.rb==='SI'?'SIR':x[0])}</span>`}box.appendChild(el);LV.els.set(T.id,el);requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.remove('new')))}
  el.classList.toggle('sel',T.id===LV.sel);place.push([isUp,y*ROW+ROW/2-21,el])}
 for(const side of[true,false]){let last=-1e9;for(const[u,py,el]of place.filter(x=>x[0]===side).sort((a,b)=>a[1]-b[1])){const yy=Math.max(py,last+48);last=yy;el.style.transform=`translate(${side?9:43}px,${yy}px)`}}
 for(const[id,el]of LV.els)if(!seen.has(id)){el.remove();LV.els.delete(id)}
 const c=$('#lvCount');if(c)c.textContent=`${LV.rows.length} stops · ${up+dn} trains ${liveOn()&&!staleRoutes().has(LV.r)?'live':'now (timetable)'}`}
function renderAlPill(){const el=$('#lvAl');if(!el)return;const n=alertsFor(LV.r).length;el.innerHTML=n?`<button class="alb" id="alb">${n} service change${n>1?'s':''}</button>`:'';const b=$('#alb');if(b)b.onclick=()=>openSheet({type:'alerts',r:LV.r})}


/* ---------- speech + sound ---------- */
function ord(n){const v=n%100;return n+(v>=11&&v<=13?'th':({1:'st',2:'nd',3:'rd'}[n%10]||'th'))}
function spoken(s){return s.replace(/\bSt George\b/,'Saint George').replace(/Wash Sq/,'Washington Square').replace(/\b(\d+)-(\d+)(?= Sts\b)/g,(_,a,b)=>ord(+a)+' to '+ord(+b)).replace(/\b(\d+)(?= (St|Sts|Av|Avs|Dr|Rd|Pl)\b)/g,(_,a)=>ord(+a)).replace(/\bE (?=\d)/g,'East ').replace(/\bW (?=\d)/g,'West ')
 .replace(/\bSts\b/g,'Streets').replace(/\bSt\b/g,'Street').replace(/\bAvs\b/g,'Avenues').replace(/\bAv\b/g,'Avenue').replace(/\bSq\b/g,'Square').replace(/\bBlvd\b/g,'Boulevard').replace(/\bPkwy\b/g,'Parkway').replace(/\bHts\b/g,'Heights').replace(/\bCtr\b/g,'Center').replace(/\bHwy\b/g,'Highway').replace(/\bTpke\b/g,'Turnpike').replace(/\bRd\b/g,'Road').replace(/\bPl\b/g,'Place').replace(/\bDr\b/g,'Drive').replace(/\bLn\b/g,'Lane').replace(/\bPk\b/g,'Park').replace(/\bJct\b/g,'Junction').replace(/[-/]/g,', ')}
function say(txt){if(!SOUND)return;try{const u=new SpeechSynthesisUtterance(txt);u.rate=.95;u.lang='en-US';speechSynthesis.speak(u)}catch(e){}}
function hush(){try{speechSynthesis.cancel()}catch(e){}}
let AC;
function tone(notes,type='sine',vol=.28){if(!SOUND)return;try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();const t0=AC.currentTime;for(const[f,d,len]of notes){const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(.0001,t0+d);g.gain.exponentialRampToValueAtTime(vol,t0+d+.02);g.gain.exponentialRampToValueAtTime(.0001,t0+d+len);o.connect(g).connect(AC.destination);o.start(t0+d);o.stop(t0+d+len+.05)}}catch(e){}}
const chime=()=>tone([[740,0,.55],[587,.33,.7]]),yay=()=>tone([[523,0,.18],[659,.12,.18],[784,.24,.35]],'triangle',.25),buzz=()=>tone([[150,0,.3]],'square',.08);
function confetti(){const box=$('#cf'),cs=Object.keys(LINES).map(lc);for(let i=0;i<20;i++){const s=document.createElement('span');s.style.left=rnd(100)+'vw';s.style.background=pick(cs);s.style.animationDelay=(Math.random()*.4)+'s';box.appendChild(s);setTimeout(()=>s.remove(),2100)}}
const listT=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+(a.length>2?',':'')+' and '+a[a.length-1];

/* ---------- games ---------- */
const qRoutes=()=>QR.filter(r=>D.mid.includes(r)&&D.can[r]);
const gseq=pi=>PAT[pi].st.map(s=>GOF[s]);
const gname=g=>GROUPS[g].name;
// Every pattern the route ever runs (nights, rush hours, weekends): facts true at those times
// are never offered as wrong answers, so a rider who knows them is never marked wrong.
function anyNext(r,d,g){const o=new Set();for(const P of PAT){if(P.rb!==base(r)||String(P.d)!==String(d))continue;const s=P.st.map(x=>GOF[x]);for(let k=0;k+1<s.length;k++)if(s[k]===g&&s[k+1]!==g)o.add(gname(s[k+1]))}return o}
function anyDest(r,d){return new Set(PAT.filter(P=>P.rb===base(r)&&String(P.d)===String(d)).map(P=>dest(P)))}
function nextOptions(r,d,pi,i,need,easy){const P=PAT[pi],g=GOF[P.st[i]],right=gname(GOF[P.st[i+1]]),also=anyNext(r,d,g);const c=[];
 if(!easy)for(const r2 of GROUPS[g].rs){if(r2===r)continue;for(const p2 of(D.can[r2]||{})[d]||[]){const s=gseq(p2),k=s.indexOf(g);if(k>=0&&k+1<s.length)c.push(gname(s[k+1]))}}
 if(i+2<P.st.length)c.push(gname(GOF[P.st[i+2]]));if(i>0)c.push(gname(GOF[P.st[i-1]]));
 shuffle(P.st.map(s=>gname(GOF[s]))).forEach(x=>c.push(x));
 const here=gname(g),out=[];for(const x of c)if(x!==right&&x!==here&&!also.has(x)&&!out.includes(x))out.push(x);
 return shuffle([right,...out.slice(0,need)]).map(x=>({t:x,ok:x===right}))}
/* ---------- progress, stars, ranks ---------- */
const SKILLS=['who','next','which','end','clock','compass','count','north','graph'];
const int0=x=>Math.max(0,Math.floor(+x||0));
const DEFP=()=>({stars:0,lines:[],level:1,calm:false,auto:false,stats:{},rounds:0,best:0,days:[],log:{},spot:0,brk:0});
const newId=()=>'p'+Date.now().toString(36)+rnd(1296).toString(36);
function cleanProg(o){const d=Object.assign(DEFP(),o&&typeof o==='object'?o:{});d.stars=Math.max(0,Math.floor(+d.stars||0));d.lines=Array.isArray(d.lines)?d.lines.filter(x=>typeof x==='string'&&x.length<4):[];d.level=[1,2,3].includes(+d.level)?+d.level:1;d.calm=!!d.calm;d.auto=!!d.auto;
 d.stats=d.stats&&typeof d.stats==='object'?d.stats:{};for(const k of Object.keys(d.stats)){const v=d.stats[k];if(!SKILLS.includes(k)||!v||typeof v!=='object'){delete d.stats[k];continue}v.n=Math.max(0,+v.n||0);v.f=Math.max(0,+v.f||0);v.h=Array.isArray(v.h)?v.h.slice(-20).map(x=>x?1:0):[]}
 d.rounds=Math.max(0,+d.rounds||0);d.best=Math.min(10,Math.max(0,+d.best||0));d.days=Array.isArray(d.days)?d.days.filter(x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)).slice(-366):[];
 d.spot=int0(d.spot);d.brk=[0,2,3,5].includes(+d.brk)?+d.brk:0;
 const lg={};if(d.log&&typeof d.log==='object'&&!Array.isArray(d.log))for(const k of Object.keys(d.log).filter(k=>/^\d{4}-\d\d-\d\d$/.test(k)).sort().slice(-40)){const v=d.log[k]&&typeof d.log[k]==='object'?d.log[k]:{},q={};if(v.q&&typeof v.q==='object')for(const g of SKILLS){const a=v.q[g];if(Array.isArray(a)){const n=int0(a[0]);q[g]=[n,Math.min(n,int0(a[1]))]}}lg[k]={r:int0(v.r),q,c:int0(v.c),s:int0(v.s),d:int0(v.d)}}d.log=lg;
 const keep=DEFP();for(const k of Object.keys(d))if(!(k in keep))delete d[k];return d}
const PL=(()=>{let d=store.get('tc-players',null);if(!d||!Array.isArray(d.list)||!d.list.length){const id=newId();d={active:id,list:[{id,name:store.get('tc-name',''),team:'',prog:store.get('tc-prog',{})}]}}
 d.list.forEach(p=>{p.prog=cleanProg(p.prog);p.name=String(p.name||'').slice(0,16);p.team=typeof p.team==='string'?p.team:''});if(!d.list.some(p=>p.id===d.active))d.active=d.list[0].id;store.set('tc-players',d);return d})();
const me=()=>PL.list.find(p=>p.id===PL.active);
const PROG=me().prog;
name=me().name;
function saveProg(){const p=me();p.prog=PROG;p.name=name;p.last=Date.now();store.set('tc-players',PL)}
function switchPlayer(id){const cur=me();cur.prog=JSON.parse(JSON.stringify(PROG));const nx=PL.list.find(p=>p.id===id);if(!nx)return;PL.active=id;for(const k of Object.keys(PROG))delete PROG[k];Object.assign(PROG,cleanProg(nx.prog));nx.prog=PROG;name=nx.name;saveProg();RND.on=false;DR.run=null;applyCalm();setName();renderGames();renderDrive()}
function today(){const n=ny();return n.y+'-'+pad2(n.m)+'-'+pad2(n.d)}
function markDay(){const d=today();if(!PROG.days.includes(d)){PROG.days.push(d);if(PROG.days.length>366)PROG.days.shift()}}
function dayLog(){const k=today();let v=PROG.log[k];if(!v){v=PROG.log[k]={r:0,q:{},c:0,s:0,d:0};const ks=Object.keys(PROG.log).sort();while(ks.length>40)delete PROG.log[ks.shift()]}return v}
const CODEP='TC1-';
function encCode(p){return CODEP+btoa(unescape(encodeURIComponent(JSON.stringify({id:p.id,name:p.name,team:p.team,prog:p.id===PL.active?PROG:p.prog})))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function decCode(s){const m=/TC1-[A-Za-z0-9_-]+/.exec(String(s).replace(/\s+/g,''));if(!m)throw new Error('prefix');s=m[0];let b=s.slice(CODEP.length).replace(/-/g,'+').replace(/_/g,'/');while(b.length%4)b+='=';const o=JSON.parse(decodeURIComponent(escape(atob(b))));if(!o||typeof o!=='object'||typeof o.id!=='string'||!o.prog)throw new Error('shape');return{id:o.id.slice(0,40),name:String(o.name||'').slice(0,16),team:typeof o.team==='string'&&RT[o.team]?o.team:'',prog:cleanProg(o.prog)}}
const UA=navigator.userAgent;
const isIOS=/iPad|iPhone|iPod/.test(UA)||(/Macintosh/.test(UA)&&navigator.maxTouchPoints>1);
const isMacSafari=!isIOS&&/Macintosh/.test(UA)&&/Safari/.test(UA)&&!/Chrome|Chromium|Edg|Firefox/.test(UA);
const standalone=()=>{try{return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true}catch(e){return false}};
let PERSISTED=null;
function askPersist(){try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().then(v=>{PERSISTED=v}).catch(()=>{})}catch(e){}}
function storageNote(){if(standalone())return['ok',"Saved in the Train Control app on this device. It stays saved even if he doesn't play for weeks."];
 if(isIOS)return['warn',"He's playing in a browser tab on an iPhone or iPad (Safari and Chrome work the same way here). If the game isn't opened during about a week of browser use, the browser can erase his progress. Add it to the Home Screen and back it up."];
 if(isMacSafari)return['warn',"He's playing in Safari on a Mac. Safari can erase saved data for a site that hasn't been opened during about a week of use. Use Chrome on this computer, or back up after playing."];
 return['ok',PERSISTED?"Saved in this browser, and the browser has agreed to keep it. Clearing browsing data or using private/incognito mode would still erase it.":"Saved in this browser. Chrome rarely erases it on its own; clearing browsing data, private/incognito mode, or a new device would. Keep a backup."]}
function backupText(p){const pr=p.id===PL.active?PROG:p.prog;return `Train Control save for ${p.name||'player'} (★ ${pr.stars}, ${pr.lines.length} card${pr.lines.length===1?'':'s'}). To load it: open the game, tap the people icon (top right), paste this whole message in the box, tap Load.\n\n${encCode(p)}`}
function markBackup(p){const pr=p.id===PL.active?PROG:p.prog;p.backup={at:Date.now(),stars:pr.stars,q:Object.values(pr.stats).reduce((a,v)=>a+(v.n||0),0)};store.set('tc-players',PL)}
function backupState(p){const pr=p.id===PL.active?PROG:p.prog,q=Object.values(pr.stats).reduce((a,v)=>a+(v.n||0),0);if(!p.backup)return q||pr.stars?'Not backed up yet':'Nothing to back up yet';const d=new Date(p.backup.at).toLocaleDateString();return(pr.stars!==p.backup.stars||q!==p.backup.q)?`Backed up ${d} · new progress since then`:`Backed up ${d}`}
function loadCode(str){const o=decCode(str);const ex=PL.list.find(p=>p.id===o.id);
 if(!ex&&PL.list.length===1&&!name&&!PROG.stars&&!PROG.rounds&&!PROG.lines.length){PL.list=[o];PL.active=o.id;for(const k of Object.keys(PROG))delete PROG[k];Object.assign(PROG,o.prog);o.prog=PROG;name=o.name;saveProg();applyCalm();setName();renderGames();renderDrive();return o}
 if(ex){ex.name=o.name;ex.team=o.team;if(ex.id===PL.active){for(const k of Object.keys(PROG))delete PROG[k];Object.assign(PROG,o.prog);name=o.name;saveProg();applyCalm();setName();renderGames();renderDrive()}else{ex.prog=o.prog;store.set('tc-players',PL)}}
 else{PL.list.push(o);store.set('tc-players',PL)}return o}
const RANKS=[[0,'Rider'],[20,'Conductor'],[60,'Train Operator'],[120,'Dispatcher'],[250,'Rail Control Chief']];
function rankOf(s){let i=0;for(let k=0;k<RANKS.length;k++)if(s>=RANKS[k][0])i=k;return{name:RANKS[i][1],at:RANKS[i][0],next:RANKS[i+1]||null}}
function addStars(n){const b=rankOf(PROG.stars).name;PROG.stars+=n;saveProg();setName();const a=rankOf(PROG.stars).name;if(a!==b)setTimeout(()=>toast('New rank: '+a+'!'),900)}
function toast(t){const el=document.createElement('div');el.className='toast';el.innerHTML=mascot('happy',44)+`<b>${esc(t)}</b>`;document.body.appendChild(el);say(t);setTimeout(()=>el.remove(),3400)}
const calm=()=>PROG.calm||matchMedia('(prefers-reduced-motion: reduce)').matches;
function applyCalm(){document.body.classList.toggle('calm',!!PROG.calm)}
function mascot(mood,sz){sz=sz||40;return `<svg class="masc emb" viewBox="0 0 64 64" width="${sz}" height="${sz}" aria-hidden="true"><path d="M32 2.5 58.5 10v24.5C58.5 50 46 58.5 32 62 18 58.5 5.5 50 5.5 34.5V10Z" fill="url(#tcBg)"/><path d="M32 2.5 58.5 10v24.5C58.5 50 46 58.5 32 62 18 58.5 5.5 50 5.5 34.5V10Z" fill="url(#tcHolo)"/><g clip-path="url(#tcClip)"><path d="M3 27h13M1 33h12M4 39h9M48 27h13M51 33h12M51 39h9" stroke="#7fe3ff" stroke-width="2.4" stroke-linecap="round"/><path d="M23 63 28.5 50M41 63 35.5 50M24.5 58h15M26.5 54h11" stroke="#8e9abd" stroke-width="1.8" stroke-linecap="round"/><circle cx="23.5" cy="43" r="8" fill="url(#tcLamp)"/><circle cx="40.5" cy="43" r="8" fill="url(#tcLamp)"/><path d="M20 18.5Q20 13 25.5 13h13Q44 13 44 18.5L45.6 46q0 3-3 3H21.4q-3 0-3-3Z" fill="url(#tcBody)" stroke="#091030" stroke-width="1.6" stroke-linejoin="round"/><rect x="25" y="15.3" width="14" height="4.4" rx="1.2" fill="#091030"/><rect x="26.6" y="16.6" width="10.8" height="1.8" rx=".9" fill="#ffb23f"/><path d="M21.6 22h20.8l.8 11H20.8Z" fill="#0f1b42"/><path d="M24.4 22h5.2l-5 11h-3.6Z" fill="#6f9bff" opacity=".5"/><rect x="19.4" y="35.6" width="25.2" height="3.4" fill="#ffcf3a"/><circle cx="23.6" cy="43" r="2.5" fill="#fff"/><circle cx="40.4" cy="43" r="2.5" fill="#fff"/><rect x="21.2" y="46.4" width="21.6" height="2.6" rx="1" fill="#091030"/></g><path d="M32 2.5 58.5 10v24.5C58.5 50 46 58.5 32 62 18 58.5 5.5 50 5.5 34.5V10Z" fill="none" stroke="url(#tcRim)" stroke-width="3.4" stroke-linejoin="round"/></svg>`}
function signalSVG(st,sz){sz=sz||46;const L=[[14,"#ff4b4b",0],[29,"#ffc21a",st==="wait"],[44,"#2fe07c",st==="go"]];return `<svg class="masc sig" viewBox="0 0 40 64" width="${Math.round(sz*40/64)}" height="${sz}" aria-hidden="true"><rect x="5" y="2" width="30" height="54" rx="9" fill="#0b1026" stroke="url(#tcRim)" stroke-width="2.6"/><rect x="17.5" y="56" width="5" height="8" fill="#5f6a8c"/>${L.map(([y,c,on])=>`<circle cx="20" cy="${y}" r="7.2" fill="${on?c:"#1d2546"}"/>${on?`<circle cx="20" cy="${y}" r="11" fill="${c}" opacity=".25"/>`:""}`).join("")}</svg>`}
const softBuzz=()=>tone([[220,0,.18]],'triangle',.12);

/* ---------- helpers for the learning games ---------- */
const pad2=n=>String(n).padStart(2,'0');
function fmtT(min){min=((Math.round(min)%1440)+1440)%1440;const h=Math.floor(min/60),m=min%60;return `${(h+11)%12+1}:${pad2(m)} ${h<12?'a.m.':'p.m.'}`}
function nowMin(){return Math.floor(ny().t/60)}
function clockSVG(min,sz){sz=sz||150;const h=Math.floor(min/60)%12,m=min%60,ha=(h+m/60)*30*Math.PI/180,ma=m*6*Math.PI/180;let t='';
 for(let i=0;i<60;i++){const a=i*6*Math.PI/180,r1=i%5?44.5:42;t+=`<line x1="${(50+r1*Math.sin(a)).toFixed(2)}" y1="${(50-r1*Math.cos(a)).toFixed(2)}" x2="${(50+47*Math.sin(a)).toFixed(2)}" y2="${(50-47*Math.cos(a)).toFixed(2)}" stroke="#22305a" stroke-width="${i%5?.7:1.8}"/>`}
 for(let i=1;i<=12;i++){const a=i*30*Math.PI/180;t+=`<text x="${(50+35*Math.sin(a)).toFixed(2)}" y="${(50-35*Math.cos(a)+4.2).toFixed(2)}" text-anchor="middle" font-size="12" font-weight="700" font-family="TCSans,system-ui,sans-serif" fill="#22305a">${i}</text>`}
 return `<svg viewBox="0 0 100 100" width="${sz}" height="${sz}" role="img" aria-label="Clock"><circle cx="50" cy="50" r="49" fill="#fff" stroke="#ffcf3a" stroke-width="3"/>${t}<line x1="50" y1="50" x2="${(50+21*Math.sin(ha)).toFixed(2)}" y2="${(50-21*Math.cos(ha)).toFixed(2)}" stroke="#22305a" stroke-width="5" stroke-linecap="round"/><line x1="50" y1="50" x2="${(50+33*Math.sin(ma)).toFixed(2)}" y2="${(50-33*Math.cos(ma)).toFixed(2)}" stroke="#e6261f" stroke-width="3.2" stroke-linecap="round"/><circle cx="50" cy="50" r="3.2" fill="#22305a"/></svg>`}
function stationArrivals(g,win){const set=new Set(GROUPS[g].m),out=[],lv=liveOn();
 if(lv){const n=nowU();for(const Lt of LIVE.trips){const u=Lt.up;for(let i=0;i<u.length-1;i++)if(set.has(u[i].s)&&u[i].a>=n-20&&u[i].a<=n+win)out.push([u[i].a-n,Lt.r,gname(GOF[u[u.length-1].s])])}}
 const st=lv?staleRoutes():null;if(!lv||st.size){const n=ny(),t=n.t;for(const tr of windowTrips(n,t-30,t+win)){const P=PAT[tr.p];if(lv&&!st.has(P.rb))continue;P.st.forEach((s,i)=>{if(set.has(s)&&i<P.st.length-1){const at=atStop(tr,i);if(at>=t-20&&at<=t+win)out.push([at-t,P.r,dest(P)])}})}}
 return out.sort((a,b)=>a[0]-b[0])}
const DIRW={N:'North',S:'South',E:'East',W:'West',NE:'Northeast',NW:'Northwest',SE:'Southeast',SW:'Southwest'};
function heading(a,b){const dx=(ST[b].lon-ST[a].lon)*K,dy=ST[b].lat-ST[a].lat;return{dx,dy,ang:(Math.atan2(dx,dy)*180/Math.PI+360)%360}}
function dir4(h){const ax=Math.abs(h.dx),ay=Math.abs(h.dy);if(ay>=1.7*ax)return h.dy>0?'N':'S';if(ax>=1.7*ay)return h.dx>0?'E':'W';return null}
function dir8(h){const nm=['N','NE','E','SE','S','SW','W','NW'],k=Math.round(h.ang/45)%8,off=Math.abs(((h.ang-k*45)+540)%360-180);return off<=14?nm[k]:null}
function miniMap(P,mode){const ids=P.st,W=240,H=220,pd=26;const xs=ids.map(i=>wx(ST[i])),ys=ids.map(i=>wy(ST[i]));const a=Math.min(...xs),b=Math.min(...ys),c=Math.max(...xs),d=Math.max(...ys);const s=Math.min((W-2*pd)/Math.max(c-a,.01),(H-2*pd)/Math.max(d-b,.01));const ox=(W-(c-a)*s)/2,oy=(H-(d-b)*s)/2;
 const pt=i=>[(wx(ST[i])-a)*s+ox,(wy(ST[i])-b)*s+oy];const pts=ids.map(pt);const col=lc(P.r);let arrows='';
 if(mode==='arrow')for(const f of[.3,.6,.85]){const k=Math.min(pts.length-2,Math.floor(f*(pts.length-1)));const[x1,y1]=pts[k],[x2,y2]=pts[k+1];const an=Math.atan2(y2-y1,x2-x1)*180/Math.PI;arrows+=`<g transform="translate(${((x1+x2)/2).toFixed(1)},${((y1+y2)/2).toFixed(1)}) rotate(${an.toFixed(1)})"><path d="M-7,-8 L7,0 L-7,8 Z" fill="#fff" stroke="#0c1430" stroke-width="1.5"/></g>`}
 const[sx,sy]=pts[0],[ex,ey]=pts[pts.length-1];
 return `<svg class="minimap" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Map of the route"><polyline points="${pts.map(p=>p.map(v=>v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>${arrows}<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="8" fill="#fff" stroke="#0c1430" stroke-width="2"/><path transform="translate(${ex.toFixed(1)},${ey.toFixed(1)})" d="M0,-12 L3.5,-3.8 12,-3.8 5.2,1.6 7.6,10 0,5 -7.6,10 -5.2,1.6 -12,-3.8 -3.5,-3.8Z" fill="#ffcf3a" stroke="#0c1430" stroke-width="1.5"/><g transform="translate(${W-26},36)"><circle r="17" fill="#0c1430" stroke="#ffffff55"/><path d="M0,-13 L4,0 L0,13 L-4,0Z" fill="#fff"/><path d="M0,-13 L4,0 L-4,0Z" fill="#ff5a5f"/><text y="-20" text-anchor="middle" font-size="11" font-weight="700" fill="#fff" font-family="TCSans,system-ui,sans-serif">N</text></g></svg>`}
let NUMS=null;
function numStations(){if(NUMS)return NUMS;const seen=new Map();ST.forEach(s=>{const m=/^(\d+) St\b/.exec(s.name);if(!m||s.boro!=='M')return;const n=+m[1];if(!seen.has(n))seen.set(n,{n,lat:s.lat,g:GOF[ST.indexOf(s)],name:s.name.replace(/-.*/,'')})});NUMS=[...seen.values()];return NUMS}
const sign=(t,sub)=>`<div class="sign">${sub?`<small>${esc(sub)}</small>`:''}${esc(t)}</div>`;
const uniq=a=>[...new Set(a)];
function numOpts(right,cands,n){const o=[right];for(const c of shuffle(cands.slice()))if(c>0&&!o.includes(c)&&o.length<n)o.push(c);return shuffle(o)}

/* ---------- question builders ---------- */
function bWho(L){let g,t=0;const ok=n=>L===1?n>=1&&n<=2:L===2?n>=2&&n<=4:n>=4;do{g=rnd(GROUPS.length);t++}while(t<800&&(!GROUPS[g].rs.length||GROUPS[g].rs.includes('SI')||!ok(GROUPS[g].rs.length)));
 const ans=uniq(GROUPS[g].rs.map(r=>['GS','FS','H'].includes(r)?'S':r));
 return{ty:'who',focus:{gs:[g],sheet:{type:'sg',g}},multi:true,ans,q:'Which trains stop here on weekdays in the daytime? Tap all of them!',say:`Which trains stop at ${spoken(gname(g))} on weekdays in the daytime? Tap all of them.`,vis:sign(gname(g),'Station'),explain:`At ${gname(g)}: `,explainB:ans}}
function bNext(L){const r=pick(qRoutes()),d=pick(['0','1']),pi=pick(D.can[r][d]),P=PAT[pi],i=rnd(P.st.length-1);const o=nextOptions(r,d,pi,i,L===3?3:2,L===1);const right=o.find(x=>x.ok).t;
 return{ty:'next',r,focus:{r,d,gs:[GOF[P.st[i]],GOF[P.st[i+1]]],sheet:{type:'sg',g:GOF[P.st[i]]}},q:`In the daytime, you're on ${art(r)} ${sayName(r)} train to ${dest(P)}. What's the next stop?`,say:`In the daytime, you're on ${art(r)} ${sayName(r)} train to ${spoken(dest(P))}. You are at ${spoken(gname(GOF[P.st[i]]))}. What's the next stop?`,vis:sign(gname(GOF[P.st[i]]),'You are at'),opts:o.map(x=>({h:esc(x.t),ok:x.ok,s:x.t})),explain:`After ${gname(GOF[P.st[i]])} comes ${right}.`}}
function bWhich(L){const rs=qRoutes(),r=pick(rs),pi=pick(D.can[r]['0']),s=gseq(pi);if(s.length<5)return bWhich(L);const i=rnd(s.length-3),seq=s.slice(i,i+4);
 const has=(a,b)=>{for(let k=0;k+b.length<=a.length;k++)if(b.every((x,j)=>a[k+j]===x))return true;return false};const set=new Set();
 for(const r2 of Object.keys(D.can))for(const d of['0','1'])for(const p2 of D.can[r2][d]||[]){const s2=gseq(p2);if(has(s2,seq)||has(s2,seq.slice().reverse()))set.add(base(r2))}
 const ever=new Set(set);PAT.forEach((P2,p2)=>{const s2=gseq(p2);if(has(s2,seq)||has(s2,seq.slice().reverse()))ever.add(P2.rb)});
 const near=shuffle(rs.filter(x=>!ever.has(x)&&seq.some(g=>GROUPS[g].rs.includes(x)))),far=shuffle(rs.filter(x=>!ever.has(x)&&!near.includes(x)));
 const n=L===1?3:4,pool=L===1?[...far,...near]:[...near,...far],opts=shuffle([r,...pool.slice(0,n-1)]);const also=[...set].filter(x=>x!==r&&QR.includes(x));
 return{ty:'which',focus:{r,gs:seq,sheet:{type:'ln',r}},grid:true,q:'Which train makes these 4 stops in a row in the daytime?',say:'Which train makes these four stops in a row in the daytime? '+seq.map(g=>spoken(gname(g))).join(', then '),vis:`<div class="mini">${seq.map(g=>`<div>${esc(gname(g))}</div>`).join('')}</div>`,opts:opts.map(x=>({h:badge(x,54),ok:set.has(x),s:sayName(x),id:x})),explain:also.length?`The ${listT([r,...also].map(sayName))} all stop there in a row.`:`It's the ${sayName(r)}.`}}
function bEnd(L){const rs=qRoutes(),r=pick(rs),d=pick(['0','1']),pis=D.can[r][d],pi=pick(pis),P=PAT[pi],from=gname(GOF[P.st[0]]),ok=uniq(pis.map(p=>dest(PAT[p]))),ever=anyDest(r,d);
 const pool=[];for(const r2 of rs)for(const dd of['0','1'])for(const p2 of D.can[r2][dd]||[]){const n=dest(PAT[p2]);if(!ok.includes(n)&&!ever.has(n)&&n!==from&&!pool.includes(n))pool.push(n)}
 const opts=shuffle([dest(P),...shuffle(pool).slice(0,L===1?2:3)]);
 return{ty:'end',r,focus:{r,d,gs:[GOF[P.st[0]],...pis.map(p=>GOF[PAT[p].st[PAT[p].st.length-1]])],sheet:{type:'ln',r}},q:`In the daytime, ${art(r)} ${sayName(r)} train leaves ${from}. Where is the end of the line?`,say:`In the daytime, ${art(r)} ${sayName(r)} train leaves ${spoken(from)}. Where is the end of the line?`,vis:'',opts:opts.map(x=>({h:esc(x),ok:ok.includes(x),s:x})),explain:`In the daytime, ${sayName(r)} trains from ${from} go all the way to ${listT(ok)}.`}}
function bClock(L){
 if(L===1){const h=1+rnd(12),m=5*rnd(12),min=h*60+m,lab=x=>{const hh=Math.floor(x/60)%12||12;return `${hh}:${pad2(x%60)}`};const c=[min+5,min-5,min+60,min-60];const sw=m/5,hs=(sw||12)*60+(h%12)*5;if(hs!==min)c.unshift(hs);
  const o=[lab(min)];for(const x of c){const s=lab(((x%720)+720)%720);if(!o.includes(s)&&o.length<4)o.push(s)}
  return{ty:'clock',q:'What time does the station clock show?',say:'What time does the station clock show?',vis:clockSVG(min,170),opts:shuffle(o).map(x=>({h:x,ok:x===lab(min),s:x})),explain:`${m===0?`The short hand points to ${h}`:m<30?`The short hand is just past ${h}`:`The short hand is between ${h} and ${h%12+1}`}. The long hand points to ${m?m/5:12}, which means ${m} minutes. So it's ${lab(min)}.`}}
 const now=nowMin();
 if(L===2){const gs=shuffle(GROUPS.map((g,i)=>i).filter(i=>GROUPS[i].rs.length>=2)).slice(0,40);for(const g of gs){const a=stationArrivals(g,1500).filter(x=>x[0]>=150);if(!a.length)continue;const[w,r,dd]=a[0],wait=Math.max(2,Math.round(w/60)),ans=now+wait;
   const o=numOpts(ans,[ans+1,ans-1,ans+2,ans-2,ans+5,ans-5,ans+10],4).map(fmtT);
   return{ty:'clock',focus:{r,gs:[g],sheet:{type:'sg',g}},q:`It's ${fmtT(now)}. The next ${sayName(r)} train to ${dd} comes to ${gname(g)} in ${wait} minutes. What time will it get there?`,say:`It's ${fmtT(now)}. The next ${sayName(r)} train comes to ${spoken(gname(g))} in ${wait} minutes. What time will it get there?`,vis:`<div class="clk2">${clockSVG(now,120)}<div>${badge(r,40)}<b>${wait} min</b></div></div>`,opts:o.map(x=>({h:x,ok:x===fmtT(ans),s:x})),explain:`${fmtT(now)} plus ${wait} minutes is ${fmtT(ans)}.`}}}
 for(let t=0;t<60;t++){const r=pick(qRoutes()),d=pick(['0','1']),pi=pick(D.can[r][d]),P=PAT[pi];const i=rnd(P.st.length-2),j=i+1+rnd(P.st.length-1-i);const ride=Math.round((P.off[j]-P.off[i])*30/60);if(ride<12||ride>55)continue;const ans=now+ride,cross=Math.floor(ans/60)!==Math.floor(now/60);
  const c=[ans+10,ans-10,ans+5,ans-5,ans+1];if(cross)c.unshift(ans-60);const o=numOpts(ans,c,4).map(fmtT);
  return{ty:'clock',focus:{r,d,gs:[GOF[P.st[i]],GOF[P.st[j]]],sheet:{type:'ln',r}},q:`You get on the ${sayName(r)} at ${gname(GOF[P.st[i]])} at ${fmtT(now)}. The ride to ${gname(GOF[P.st[j]])} takes ${ride} minutes. What time do you get there?`,say:`You get on the ${sayName(r)} at ${spoken(gname(GOF[P.st[i]]))} at ${fmtT(now)}. The ride to ${spoken(gname(GOF[P.st[j]]))} takes ${ride} minutes. What time do you get there?`,vis:`<div class="clk2">${clockSVG(now,120)}<div>${badge(r,40)}<b>${ride} min ride</b></div></div>`,opts:o.map(x=>({h:x,ok:x===fmtT(ans),s:x})),explain:`${fmtT(now)} plus ${ride} minutes is ${fmtT(ans)}.${cross?' The hour changed on the way!':''}`}}
 return bClock(1)}
function bCompass(L){for(let t=0;t<200;t++){const r=pick(qRoutes()),d=pick(['0','1']),pi=pick(D.can[r][d]),P=PAT[pi];const h=heading(P.st[0],P.st[P.st.length-1]);const ans=L===3?dir8(h):dir4(h);if(!ans||(L===3&&ans.length===1&&Math.random()<.6))continue;
  const keys=L===3?['NW','N','NE','W','','E','SW','S','SE']:['','N','','W','','E','','S',''];
  return{ty:'compass',focus:{r,d,gs:[GOF[P.st[0]],GOF[P.st[P.st.length-1]]],sheet:{type:'ln',r}},compass:keys,q:`This ${sayName(r)} train goes from ${gname(GOF[P.st[0]])} to ${dest(P)}. Which way is it going?`,say:`This ${sayName(r)} train goes from ${spoken(gname(GOF[P.st[0]]))} to ${spoken(dest(P))}. ${L===1?'Follow the arrows.':'Look at the star.'} Which way is it going?`,vis:`${miniMap(P,L===1?'arrow':'star')}<p class="cap">${L===1?'Follow the arrows':'The white dot is the start. The star is the end.'}</p>`,opts:keys.map(k=>k?{h:k,ok:k===ans,s:DIRW[k],k}:null),explain:`${dest(P)} is to the ${DIRW[ans].toLowerCase()} of ${gname(GOF[P.st[0]])}. ${ans==='N'?'On a map, north is up.':ans==='S'?'On a map, south is down.':ans==='E'?'On a map, east is to the right.':ans==='W'?'On a map, west is to the left.':'It goes two ways at once: '+DIRW[ans].toLowerCase()+'.'}`}}
 return bNext(L)}
function bCount(L){const lo=L===1?2:L===2?4:9,hi=L===1?4:L===2?9:18;for(let t=0;t<100;t++){const r=pick(qRoutes()),d=pick(['0','1']),P=PAT[pick(D.can[r][d])];const k=lo+rnd(hi-lo+1);if(P.st.length<=k+1)continue;const i=rnd(P.st.length-k),j=i+k;const nm=x=>gname(GOF[P.st[x]]);const g0=GOF[P.st[i]],g1=GOF[P.st[j]];if(D.can[r][d].some(p2=>{const s2=gseq(p2),a=s2.indexOf(g0),b=s2.indexOf(g1);return a>=0&&b>=0&&b-a!==k}))continue;
  const path=P.st.slice(i,j+1).map(s=>gname(GOF[s]));const o=numOpts(k,[k+1,k-1,k+2,k-2],L===1?3:4);
  return{ty:'count',focus:{r,d,gs:P.st.slice(i,j+1).map(x=>GOF[x]),sheet:{type:'ln',r}},q:`In the daytime, you ride the ${sayName(r)} from ${nm(i)}. How many stops until ${nm(j)}?`,say:`In the daytime, you ride the ${sayName(r)} from ${spoken(nm(i))}. How many stops until ${spoken(nm(j))}?`,vis:L===1?`<div class="mini cnt" style="--lc:${lc(r)}">${path.map((p,x)=>`<div class="${x===0?'st0':x===path.length-1?'st1':''}">${esc(p)}</div>`).join('')}</div>`:`<div class="pair">${sign(nm(i),'Start')}<span class="arrowd">↓</span>${sign(nm(j),'Get off')}</div>`,grid:true,opts:o.map(x=>({h:`<span class="num">${x}</span>`,ok:x===k,s:String(x)})),explain:k<=6?`${path.join(' → ')}. That's ${k} stops.`:`From ${nm(i)} to ${nm(j)} is ${k} stops.`}}
 return bNext(L)}
function bNorth(L){const N=numStations(),n=L===1?2:L===2?3:4;for(let t=0;t<200;t++){const p=shuffle(N.slice()).slice(0,n);const ns=p.map(x=>x.n);if(new Set(ns).size<n)continue;if(L===1&&Math.abs(ns[0]-ns[1])<20)continue;
  const up=L<3||Math.random()<.5,best=p.reduce((a,b)=>(up?b.n>a.n:b.n<a.n)?b:a);const byLat=p.reduce((a,b)=>(up?b.lat>a.lat:b.lat<a.lat)?b:a);if(byLat!==best)continue;
  const sorted=p.slice().sort((a,b)=>a.n-b.n);
  return{ty:'north',focus:{gs:p.map(x=>x.g)},q:`In Manhattan, which stop is farthest ${up?'uptown (north)':'downtown (south)'}?`,say:`In Manhattan, which stop is farthest ${up?'uptown, north':'downtown, south'}? `+p.map(x=>spoken(x.name)).join(', or '),vis:'',grid:n<=2,opts:p.map(x=>({h:esc(x.name),ok:x===best,s:x.name})),explain:`Street numbers get bigger as you go uptown. ${sorted.map(x=>x.n).join(' < ')}, so ${best.name} is farthest ${up?'uptown':'downtown'}.`}}
 return bNext(L)}
function bGraph(L){const cnt={};for(const T of trainsNow())if(QR.includes(T.rb))cnt[T.rb]=(cnt[T.rb]||0)+1;const lines=Object.keys(cnt).filter(r=>cnt[r]>0);if(lines.length<4)return bNext(L);
 for(let t=0;t<80;t++){const k=L===3?4:3,pk=shuffle(lines.slice()).slice(0,k);const v=pk.map(r=>cnt[r]);if(new Set(v).size<k)continue;const mx=Math.max(...v);
  const bars=`<div class="bars">${pk.map(r=>`<div>${badge(r,36)}<span class="b" style="--c:${lc(r)};width:${Math.max(6,cnt[r]/mx*100)}%"></span><b>${cnt[r]}</b></div>`).join('')}</div><p class="cap">${liveOn()?'Trains running right now (live)':'Trains running right now'}</p>`;
  if(L===1){const most=Math.random()<.7,ans=pk.reduce((a,b)=>(most?cnt[b]>cnt[a]:cnt[b]<cnt[a])?b:a);return{ty:'graph',grid:true,q:`Which line has the ${most?'most':'fewest'} trains running right now?`,say:`Look at the graph. Which line has the ${most?'most':'fewest'} trains running right now?`,vis:bars,opts:pk.map(r=>({h:badge(r,54),ok:r===ans,s:sayName(r)})),explain:`The ${sayName(ans)} has ${cnt[ans]} trains. That's the ${most?'longest':'shortest'} bar.`}}
  if(L===2){const[a,b]=pk.slice(0,2).sort((x,y)=>cnt[y]-cnt[x]),df=cnt[a]-cnt[b];return{ty:'graph',grid:true,q:`How many more ${sayName(a)} trains than ${sayName(b)} trains are running?`,say:`How many more ${sayName(a)} trains than ${sayName(b)} trains are running right now?`,vis:bars,opts:numOpts(df,[df+1,df-1,df+2,df+10,cnt[a]+cnt[b]],4).map(x=>({h:`<span class="num">${x}</span>`,ok:x===df,s:String(x)})),explain:`${cnt[a]} − ${cnt[b]} = ${df}`}}
  const sum=v.reduce((a,b)=>a+b,0);return{ty:'graph',grid:true,q:'How many trains are running on these 4 lines in all?',say:'How many trains are running on these four lines in all?',vis:bars,opts:numOpts(sum,[sum+10,sum-10,sum+1,sum-1,sum+2],4).map(x=>({h:`<span class="num">${x}</span>`,ok:x===sum,s:String(x)})),explain:`${v.join(' + ')} = ${sum}`}}
 return bNext(L)}
const BUILD={who:bWho,next:bNext,which:bWhich,end:bEnd,clock:bClock,compass:bCompass,count:bCount,north:bNorth,graph:bGraph};
const IC={
 mix:'<path d="M4 7h3c4 0 6 10 10 10h3M4 17h3c4 0 6-10 10-10h3M18 4l3 3-3 3M18 14l3 3-3 3"/>',
 who:'<rect x="3" y="4" width="18" height="10" rx="3"/><circle cx="8" cy="9" r="2"/><circle cx="13" cy="9" r="2"/><path d="M12 14v7M8 21h8"/>',
 next:'<circle cx="5" cy="12" r="2.5"/><circle cx="19" cy="12" r="2.5"/><path d="M8 12h7M12 8.5l3.5 3.5-3.5 3.5"/>',
 which:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01"/>',
 end:'<path d="M6 21V4M6 4h11l-2.5 4L17 12H6"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 compass:'<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/>',
 count:'<path d="M3 12h18"/><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/><path d="M5 6v2M12 6v2M19 6v2"/>',
 north:'<path d="M12 21V4M6 10l6-6 6 6"/><path d="M4 21h16"/>',
 graph:'<path d="M4 20V10M10 20V5M16 20v-7M21 20H3"/>',
 duel:'<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2.5 20c0-3.2 2.4-5.5 5.5-5.5s5.5 2.3 5.5 5.5M10.5 20c0-3.2 2.4-5.5 5.5-5.5s5.5 2.3 5.5 5.5"/>'};
const GAMES=[['mix','Surprise me!','Every kind of game','#b933ad','#fff'],['who','Who stops here?','Pick the trains','#da302a','#fff'],['next',"What's next?",'Name the next stop','#008737','#fff'],['which','Mystery line','4 stops, 1 train','#0039a6','#fff'],['end','End of the line','Find the last stop','#c64d13','#fff'],
 ['clock','Train clock','Time and minutes','#d6336c','#fff'],['compass','Which way?','North, south, east, west','#0a8190','#fff'],['count','Count the stops','Counting and minus','#6a4fc2','#fff'],['north','Uptown numbers','Bigger or smaller','#fccc0a','#1b1b1b'],['graph','Train graph','Live train counts','#6cbe45','#1b1b1b']];
const LEVELS=[[1,'Easy','age 7'],[2,'Medium','age 8'],[3,'Expert','age 9+']];
const stars=n=>'★'.repeat(n);

/* ---------- games screen ---------- */
const RND={on:false,game:'mix',i:0,stars:0,first:0,q:null,tries:0,done:false,res:[]};
function renderGames(){if(RND.on)return RND.i>=10?renderSummary():renderQ();const rk=rankOf(PROG.stars),pct=rk.next?Math.round((PROG.stars-rk.at)/(rk.next[0]-rk.at)*100):100;
 const tm=me().team;$('#qz').innerHTML=`<button class="me" id="myprog">${tm&&RT[tm]?badge(tm,52):mascot('happy',52)}<div style="flex:1"><b>${esc(name?name+', ':'')}${esc(rk.name)}</b><div class="dim">★ ${PROG.stars} star${PROG.stars===1?'':'s'}${rk.next?` · ${rk.next[0]-PROG.stars} more to ${rk.next[1]}`:''}</div><div class="bar"><i style="width:${pct}%"></i></div></div><span class="go2">My progress ›</span></button>
 <div class="lvl" role="group" aria-label="Level">${LEVELS.map(([n,l,a])=>`<button data-l="${n}" aria-pressed="${PROG.level===n}">${stars(n)} ${l}<small>${a}</small></button>`).join('')}</div>
 <div class="tiles">${GAMES.map(([k,t,s,c,tc],i)=>`<button class="gt${i===0?' big':''}" data-g="${k}" style="--c:${c};--t:${tc}"><svg viewBox="0 0 24 24">${IC[k]}</svg><span>${t}<small>${s}</small></span></button>`+(i===0?`<button class="gt big" data-duel="1" id="duelB" style="--c:#4d5357;--t:#fff"><svg viewBox="0 0 24 24">${IC.duel}</svg><span>Challenge<small>2 players · pass the phone</small></span></button>`:'')).join('')}</div>`;
 $('#qz .lvl').onclick=e=>{const b=e.target.closest('button');if(!b)return;PROG.level=+b.dataset.l;saveProg();renderGames()};
 $('#qz .tiles').onclick=e=>{const b=e.target.closest('.gt');if(!b)return;if(b.dataset.duel)return renderDuel();startRound(b.dataset.g)};
 $('#myprog').onclick=()=>renderProgress()}
// Pause: the question stays as it is underneath; stars already earned are saved.
function pauseRound(){hush();if($('#pz'))return;const DU=RND.duel,n=RND.i+(RND.done?1:0),d=document.createElement('div');d.className='pzbg';d.id='pz';
 d.innerHTML=`<div class="pzc" role="dialog" aria-modal="true" aria-labelledby="pzT"><h2 id="pzT">Paused</h2><p>${DU?'Challenge paused.':`You've answered ${n} of 10. Your stars are saved.`}</p>
 <div class="pzb"><button class="btn go big" id="pzGo">Keep playing</button><button class="btn big" id="qback">${DU?'End the challenge':'Pick another game'}</button><button class="btn big" id="pzMap">Watch live trains</button></div></div>`;
 $('#quizv').appendChild(d);const end=()=>{d.remove();RND.on=false;renderGames()},go=()=>{d.remove();$('#qpause')&&$('#qpause').focus()};
 $('#pzGo').onclick=go;$('#qback').onclick=end;$('#pzMap').onclick=()=>{end();show('mapv')};
 d.onclick=e=>{if(e.target===d)go()};d.onkeydown=e=>{if(e.key==='Escape')go()};$('#pzGo').focus();say(DU?'Challenge paused.':'Paused.')}
function startRound(g){Object.assign(RND,{on:true,game:g,i:0,stars:0,first:0,res:[],counted:false,duel:null,mk:null});newQ()}
function renderDuel(){const ot=PL.list.filter(p=>p.id!==PL.active),lv=n=>`${stars(n)} ${LEVELS[n-1][1]}`;
 $('#qz').innerHTML=`<div class="rtop"><button class="back" id="dback">‹ Games</button></div>
 <div class="card"><div class="sh-h">${mascot('happy',48)}<div><h2>Challenge</h2><p>Take turns and pass the phone. A point for every first-try answer.</p></div></div>
 <p class="qt" style="margin-top:16px">Who is playing against ${esc(name||'you')}?</p>
 <div class="dirs" id="dopp"><button class="op" data-o=""><span class="tico" aria-hidden="true">★</span><span class="ot"><b>A grown-up</b><small>Gets ${lv(3)} questions</small></span></button>${ot.map(p=>`<button class="op" data-o="${esc(p.id)}">${p.team&&RT[p.team]?badge(p.team,34):mascot('happy',34)}<span class="ot"><b>${esc(p.name||'Player')}</b><small>${lv(p.prog.level)} questions</small></span></button>`).join('')}</div>
 <p class="pcn" style="margin-top:14px">${esc(name||'You')} gets ${lv(PROG.level)} questions.${ot.length?'':' Cousins can play too: tap your name at the top to add them.'}</p></div>`;
 $('#dback').onclick=()=>renderGames();
 $('#dopp').onclick=e=>{const b=e.target.closest('.op');if(!b)return;startDuel(b.dataset.o||null)}}
function startDuel(oid){const o=oid?PL.list.find(x=>x.id===oid&&x.id!==PL.active):null;
 Object.assign(RND,{on:true,game:'mix',i:0,stars:0,first:0,res:[],counted:false,mk:null,duel:{oid:o?o.id:null,p:[{id:PL.active,name:name||'Player 1',lv:PROG.level,sc:0,team:me().team},o?{id:o.id,name:o.name||'Player 2',lv:o.prog.level,sc:0,team:o.team}:{id:null,name:'Grown-up',lv:3,sc:0,team:''}]}});newQ()}
const duelScore=()=>RND.duel.p.map(x=>`${esc(x.name)} <b>${x.sc}</b>`).join(' · ');
function turnBar(){const k=RND.i%2,c=RND.duel.p[k];return `<div class="turn t${k}">${c.team&&RT[c.team]?badge(c.team,36):`<span class="tico" aria-hidden="true">${k+1}</span>`}<span class="tn2"><b>${esc(c.name)}'s turn</b><small>${stars(c.lv)} ${LEVELS[c.lv-1][1]}</small></span><span class="dsc" id="dsc">${duelScore()}</span></div>`}
function newQ(){const k=RND.game==='mix'?pick(SKILLS):RND.game,lv=RND.duel?RND.duel.p[RND.i%2].lv:PROG.level;let q;try{q=BUILD[k](lv)}catch(e){console.warn(e);q=bNext(lv)}RND.q=q;RND.tries=0;RND.done=false;q.pick=new Set();renderQ();const turn=RND.duel?RND.duel.p[RND.i%2].name+"'s turn. ":'';if(PROG.auto)setTimeout(()=>{hush();say(turn+q.say)},250);else if(turn)say(turn);const v=$('.qz');if(v)v.scrollTop=0}
function renderQ(){const q=RND.q;let ops;
 if(q.multi)ops=`<div class="grid" id="pks">${[...QR,'S'].map(r=>`<button class="pk" data-r="${r}" aria-pressed="${q.pick.has(r)}" aria-label="${esc(sayName(r==='S'?'GS':r))}">${badge(r==='S'?'GS':r,36)}</button>`).join('')}</div><div class="row"><button class="btn go big" id="chk">Check!</button></div>`;
 else if(q.compass)ops=`<div class="compass-opts${q.compass[0]?' c8':''}">${q.compass.map((k,i)=>k?`<button class="op" data-i="${i}" aria-label="${DIRW[k]}">${k}</button>`:i===4?`<span class="mid">${roseSVG(54)}</span>`:'<span></span>').join('')}</div>`;
 else ops=`<div class="${q.grid?'ops4':'opts'}">${q.opts.map((o,i)=>`<button class="op" data-i="${i}" aria-label="${esc(o.s)}">${o.h}</button>`).join('')}</div>`;
 $('#qz').innerHTML=`<div class="rtop"><button class="back pz" id="qpause" aria-haspopup="dialog"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>Pause</button><div class="dots">${Array.from({length:10},(_,i)=>`<i class="${i<RND.i?(RND.res[i]?'ok':'tr'):i===RND.i?'cur':''}"></i>`).join('')}</div>${RND.duel?'':`<span class="pill">★ <b>${RND.stars}</b></span>`}</div>
 ${RND.duel?turnBar():''}<div class="card"><button class="say" id="sayq" aria-label="Read it to me">${SPK_ON}</button><div class="qhead">${signalSVG(RND.done?'go':'wait',50)}<p class="qt">${esc(q.q)}</p></div><div class="vis">${q.vis||''}</div>${ops}<div class="fb" id="fb" aria-live="polite"></div><div id="ex"></div><div class="row" id="nextRow" hidden>${q.focus?'<button class="btn big" id="onMapQ">See it on the map</button>':''}<button class="btn go big" id="nextQ">${RND.i>=9?'Finish round':RND.duel?'Pass to '+esc(RND.duel.p[(RND.i+1)%2].name):'Next'} ›</button></div></div>`;
 $('#qpause').onclick=()=>pauseRound();
 $('#sayq').onclick=()=>{hush();const w=SOUND;SOUND=true;say(q.say);SOUND=w};
 $('#nextQ').onclick=()=>{hush();RND.i++;if(RND.i>=10)renderSummary();else newQ()};
 const om=$('#onMapQ');if(om)om.onclick=()=>{hush();showOnMap(q)};
 if(q.multi){$('#pks').onclick=e=>{const b=e.target.closest('.pk');if(!b||RND.done)return;const r=b.dataset.r;q.pick.has(r)?q.pick.delete(r):q.pick.add(r);b.setAttribute('aria-pressed',q.pick.has(r))};
  $('#chk').onclick=()=>{if(RND.done)return;const ok=q.ans.length===q.pick.size&&q.ans.every(r=>q.pick.has(r));document.querySelectorAll('#pks .pk').forEach(b=>{const r=b.dataset.r,a=q.ans.includes(r),p=q.pick.has(r);b.classList.add(a&&p?'ok':p?'no':a?'miss':'x')});$('#chk').hidden=true;finish(ok)}}
 else document.querySelectorAll('#qz .op').forEach(b=>b.onclick=()=>{if(RND.done)return;const o=q.opts[+b.dataset.i];RND.tries++;
  if(o.ok){b.classList.add('ok');finish(RND.tries===1)}else{b.classList.add('no');b.disabled=true;softBuzz();const fb=$('#fb');fb.className='fb no';fb.innerHTML=`<span>${pick(['Almost! Try another one.','Not that one. Try again!','Good try! Pick another.'])}</span>`}})}
function finish(first){RND.done=true;RND.res[RND.i]=first;const q=RND.q,DU=RND.duel,cur=DU?DU.p[RND.i%2]:null,mine=!DU||cur.id===PL.active,st=first?(DU?cur.lv:PROG.level):0;
 if(mine){const S=PROG.stats[q.ty]||(PROG.stats[q.ty]={n:0,f:0,h:[]});S.n++;if(first)S.f++;S.h.push(first?1:0);if(S.h.length>20)S.h.shift();if(SKILLS.includes(q.ty)){const a=dayLog().q,x=a[q.ty]||(a[q.ty]=[0,0]);x[0]++;if(first)x[1]++}markDay();saveProg();if(!finish.p){finish.p=1;askPersist()}}
 if(st){if(DU)cur.sc++;if(mine){RND.stars+=st;RND.first++;addStars(st)}else if(cur.id){const o=PL.list.find(x=>x.id===cur.id);if(o){o.prog.stars+=st;store.set('tc-players',PL)}}yay();if(!calm()&&Math.random()<.4)confetti()}else chime();
 document.querySelectorAll('#qz .op').forEach(x=>x.disabled=true);const m=$('.qhead .masc');if(m)m.outerHTML=signalSVG('go',50);
 const fb=$('#fb');fb.className='fb '+(first||!q.multi?'ok':'no');fb.innerHTML=first?`${pick(['Yes!','Correct!','You got it!','Nailed it!','Expert move!'])} <span class="star-pop">${DU?'+1 point':'★'.repeat(st)}</span>`:q.multi?'Good try!':'You got it!';
 $('#ex').innerHTML=`<p class="expl">${esc(q.explain)}${q.explainB?q.explainB.map(r=>badge(r==='S'?'GS':r,26)).join(' '):''}</p>`;
 $('#nextRow').hidden=false;if(DU){const e=$('#dsc');if(e)e.innerHTML=duelScore()}else document.querySelector('.rtop .pill b').textContent=RND.stars;const d=document.querySelectorAll('.dots i')[RND.i];if(d)d.className=first?'ok':'tr';
 if(PROG.auto)say(q.explain);$('#nextQ').focus({preventScroll:true})}
const MISSION={who:'At your next station, find the sign that lists which trains stop there. Does it match the game?',
 next:'On your next ride, say the next stop out loud before the announcement does.',
 which:'Find a subway map in a station. Pick 4 stops on one line and ask a grown-up to guess the line.',
 end:'On a subway map, trace a line with your finger all the way to its last stop.',
 clock:'Find a countdown clock on a platform. How many minutes until the next train? Watch to see if it comes on time.',
 compass:'Above ground, find which way is north with a grown-up. In Manhattan, uptown is about north.',
 count:'Before your next ride, guess how many stops it will be. Then count them.',
 north:'On a walk, read the street numbers. Are they getting bigger or smaller?',
 graph:'Open the Lines screen with a grown-up. Which line has the most trains running right now?'};
const TIP={who:'At a station, read the sign together that lists which trains stop there.',
 next:'On a ride, take turns calling out the next stop before the announcement.',
 which:'Name 4 stops on one line and let him guess the line, then switch roles.',
 end:'Trace a line on a subway map together, all the way to its last stop.',
 clock:'Read platform countdown clocks together: how many minutes until the next train, and what time will it come?',
 compass:'Above ground, find north together (in Manhattan, uptown is about north).',
 count:'Before a ride, both guess how many stops it will be, then count them together.',
 north:'On walks, read street numbers together: are they getting bigger or smaller?',
 graph:'On the Lines screen, compare two lines: which has more trains running, and how many more?'};
function renderSummary(){const g=GAMES.find(x=>x[0]===RND.game),DU=RND.duel,L=dayLog();
 if(!RND.counted){RND.counted=true;PROG.rounds++;L.r++;if(!DU)PROG.best=Math.max(PROG.best,RND.first);markDay();saveProg()}
 if(!RND.mk)RND.mk=SKILLS.includes(RND.game)?RND.game:(RND.q&&SKILLS.includes(RND.q.ty)?RND.q.ty:pick(SKILLS));
 const brk=!!PROG.brk&&L.r>=PROG.brk,up=!DU&&!brk&&RND.first>=9&&PROG.level<3;let head,btns,spk;
 if(DU){const[a,b]=DU.p,w=a.sc>b.sc?a:b.sc>a.sc?b:null;
  head=`<h2>${w?esc(w.name)+' wins!':"It's a tie!"}</h2><p class="big2">${esc(a.name)} <b class="gold">${a.sc}</b> · ${esc(b.name)} <b class="gold">${b.sc}</b></p><p class="dim">A point for every first-try answer.${RND.stars?` ${esc(a.name)} earned ★ ${RND.stars}.`:''}</p>`;
  spk=(w?w.name+' wins!':"It's a tie!")+` ${a.name} ${a.sc}, ${b.name} ${b.sc}.`;
  btns=`<button class="btn go big" id="again">Rematch</button><button class="btn big" id="pickG">Pick a game</button>`}
 else{head=`<h2>Round complete!</h2><p class="big2">You earned <b class="gold">★ ${RND.stars}</b> star${RND.stars===1?'':'s'}</p><p class="dim">${RND.first} of 10 right on the first try</p>`;
  spk=`Round complete! You earned ${RND.stars} star${RND.stars===1?'':'s'}.`;
  btns=up?`<button class="btn go big" id="lvup">Try ${stars(PROG.level+1)} ${LEVELS[PROG.level][1]} questions</button><button class="btn big" id="again">Same level again</button><button class="btn big" id="pickG">Pick a game</button>`
   :`<button class="btn go big" id="again">Play ${esc(g?g[1].replace(/!$/,''):'again')} again</button><button class="btn big" id="pickG">Pick a game</button><button class="btn big" id="toMap">Watch live trains</button>`}
 if(brk)btns=`<button class="btn go big" id="pickG">Done for now</button><button class="btn big" id="again">One more round</button>`;
 $('#qz').innerHTML=`<div class="card sum">${mascot('happy',96)}${head}<div class="dots" style="margin:10px 0">${RND.res.map(x=>`<i class="${x?'ok':'tr'}"></i>`).join('')}</div>
 ${up?`<p class="note2">${RND.first} of 10 on the first try. Ready for harder questions?</p>`:''}${brk?`<p class="note2">That's ${L.r} rounds today. Great place to stop!</p>`:''}
 <div class="mission"><span class="mi" aria-hidden="true"><svg viewBox="0 0 24 24">${IC[RND.mk]}</svg></span><div class="mt"><b>Ride mission</b><p>${esc(MISSION[RND.mk])}</p></div><button class="ib" id="sayM" aria-label="Read the ride mission to me">${SPK_ON}</button></div>
 <div class="row" style="justify-content:center">${btns}</div></div>`;
 say(spk+(brk?' Great place to stop!':''));if(!calm())confetti();
 $('#again').onclick=()=>DU?startDuel(DU.oid):startRound(RND.game);$('#pickG').onclick=()=>{RND.on=false;renderGames()};
 const tm=$('#toMap');if(tm)tm.onclick=()=>{RND.on=false;renderGames();show('mapv')};
 const lu=$('#lvup');if(lu)lu.onclick=()=>{PROG.level=Math.min(3,PROG.level+1);saveProg();startRound(RND.game)};
 $('#sayM').onclick=()=>{hush();const w=SOUND;SOUND=true;say('Ride mission. '+MISSION[RND.mk]);SOUND=w}}
function roseSVG(sz){return `<svg viewBox="-30 -30 60 60" width="${sz}" height="${sz}" aria-hidden="true"><circle r="27" fill="#0c1430" stroke="#ffffff55" stroke-width="1.5"/><path d="M0,-22 L5,0 L0,22 L-5,0Z" fill="#fff"/><path d="M-22,0 L0,-5 L22,0 L0,5Z" fill="#9fb0d8"/><path d="M0,-22 L5,0 L-5,0Z" fill="#ff5a5f"/><circle r="3" fill="#0c1430"/></svg>`}

/* ---------- drive ---------- */
const DR={r:store.get('tc-drive',null),run:null};
function renderDrive(){const el=$('#dv');
 if(DR.run)return renderCab();
 const rs=ORDER.filter(r=>LINES[r]&&r!=='Z');
 const got=rs.filter(r=>PROG.lines.includes(r)).length;let html=`<div class="me">${mascot('happy',52)}<div style="flex:1"><b>Drive a train</b><div class="dim">Pick a line. Call out every stop in order. Finish a line to win its collector card!</div></div></div><p class="sub" style="margin-top:14px">Card collection: <b class="gold">${got} of ${rs.length}</b> lines</p><div class="lgrid" id="lg">${rs.map(r=>`<button data-r="${r}" class="${PROG.lines.includes(r)?'got':''}" aria-pressed="${r===DR.r}" aria-label="${esc(sayName(r))}${PROG.lines.includes(r)?', card collected':''}">${badge(r,44)}</button>`).join('')}</div>`;
 if(DR.r){const ps=[...variants(DR.r,'0'),...variants(DR.r,'1')];html+=`<p class="sub" style="margin-top:18px">Which way?</p><div class="dirs">${ps.map(pi=>`<button class="op" data-p="${pi}">${badge(DR.r,34)}<span>${esc(gname(GOF[PAT[pi].st[0]]))} → <b>${esc(dest(PAT[pi]))}</b></span></button>`).join('')}</div>`}
 el.innerHTML=html;
 $('#lg').onclick=e=>{const b=e.target.closest('button');if(!b)return;DR.r=b.dataset.r;store.set('tc-drive',DR.r);renderDrive();const d=$('.dirs');if(d)d.scrollIntoView({behavior:'smooth',block:'nearest'})};
 el.querySelectorAll('.dirs .op').forEach(b=>b.onclick=()=>startRun(+b.dataset.p))}
function startRun(pi){DR.run={pi,i:0,miss:0,t0:Date.now(),busy:false};hush();chime();const P=PAT[pi];say(`This is ${spoken(gname(GOF[P.st[0]]))}. This is ${art(P.r)} ${sayName(P.r)} train to ${spoken(dest(P))}.`);renderCab()}
function renderCab(){const R=DR.run,P=PAT[R.pi],n=P.st.length,el=$('#dv');el.style.setProperty('--lc',lc(P.r));
 if(R.i>=n-1){const secs=Math.round((Date.now()-R.t0)/1000);el.innerHTML=`<div class="res">${R.sticker?'<p class="gold big2">New card!</p>':''}<div class="tcard" style="--c:${lc(P.rb)}"><div class="tc-top"><span>LINE CARD</span><b>${'★'.repeat(n>=40?3:n>=25?2:1)}</b></div>${badge(P.rb,84)}<strong>${esc(RT[P.rb][3])}</strong><small>${n} stations<br>${esc(gname(GOF[P.st[0]]))} to ${esc(dest(P))}</small></div><h2>Last stop!</h2><p class="big2"><b class="gold">+5 ★</b></p><p class="sub">You drove the ${esc(sayName(P.r))} from ${esc(gname(GOF[P.st[0]]))} to ${esc(dest(P))}.</p><div class="stats"><span class="pill">Stops <b>${n-1}</b></span><span class="pill">Oopses <b>${R.miss}</b></span><span class="pill">Time <b>${Math.floor(secs/60)}:${String(secs%60).padStart(2,'0')}</b></span></div><div class="row" style="justify-content:center"><button class="btn go" id="back">Drive back</button><button class="btn" id="pickL">Pick another line</button></div></div>`;
  $('#back').onclick=()=>{const g0=GOF[P.st[n-1]];const opp=variants(P.rb,String(1-P.d)).find(p=>GOF[PAT[p].st[0]]===g0)??variants(P.rb,String(1-P.d))[0];startRun(opp)};
  $('#pickL').onclick=()=>{DR.run=null;renderDrive()};return}
 if(!R.opts)R.opts=nextOptions(P.rb,String(P.d),R.pi,R.i,2,PROG.level===1);
 el.innerHTML=`<div class="cab-h">${badge(P.r,52)}<div><h2>to ${esc(dest(P))}</h2><p>Stop ${R.i+1} of ${n} · oopses ${R.miss}</p></div><button class="ib" id="snd" aria-label="Sound ${SOUND?'off':'on'}">${SOUND?SPK_ON:SPK_OFF}</button><button class="ib" id="quit" aria-label="Stop driving">×</button></div>
 <div class="scene"><div class="car${R.arr?' in':''}" id="car">${trainIMG(P.r)}</div></div>
 <div class="prog" id="prog">${P.st.map((s,k)=>`<i class="${k<R.i?'done':k===R.i?'now done':''}" title="${esc(gname(GOF[s]))}"></i>`).join('')}</div>
 <div class="sign"><small>Now at</small>${esc(gname(GOF[P.st[R.i]]))}</div><p class="qt" style="margin-top:16px">Next stop?</p>
 <div class="opts">${R.opts.map((o,k)=>`<button class="op" data-k="${k}">${esc(o.t)}</button>`).join('')}</div>`;
 const now=$('#prog .now');if(now)now.scrollIntoView({block:'nearest',inline:'center'});
 $('#snd').onclick=()=>{SOUND=!SOUND;store.set('tc-sound',SOUND);if(!SOUND)hush();renderCab()};
 $('#quit').onclick=()=>{hush();DR.run=null;renderDrive()};
 el.querySelectorAll('.opts .op').forEach(b=>b.onclick=()=>{if(R.busy)return;const o=R.opts[+b.dataset.k];
  if(!o.ok){R.miss++;b.classList.add('no');b.disabled=true;buzz();return}
  R.busy=true;b.classList.add('ok');hush();chime();say('Stand clear of the closing doors, please.');setTimeout(()=>{const c=$('#car');if(c)c.classList.add('go')},450);
  setTimeout(()=>{R.i++;R.opts=null;R.busy=false;R.arr=true;const g=GOF[P.st[R.i]],last=R.i>=n-1,xs=others(g,P.r).filter(x=>x!=='SI').map(sayName);
   say(`This is ${spoken(gname(g))}.`+(xs.length?` Transfer is available to the ${listT([...new Set(xs)])} train${xs.length>1?'s':''}.`:'')+(last?` This is the last stop on this train. Everyone please leave the train. Thank you for riding with ${name||'Train Control'}!`:''));
   if(last){yay();if(!calm())confetti();const isNew=!PROG.lines.includes(P.rb);if(isNew)PROG.lines.push(P.rb);const L=dayLog();L.d++;if(isNew)L.c++;markDay();R.sticker=isNew;addStars(5)}renderCab();R.arr=false},1700)})}
// 3D train rendered in Blender (tools/blender_train.py); the route sign is drawn on top so every line can use it.
function trainIMG(r){const b=base(r);return `<div class="t3d"><img src="img/train.webp" alt="" width="320" height="60" decoding="async"><span class="rsign">${badge(b,18)}</span></div>`}


/* ---------- players ---------- */
function renderPlayers(){const S=SH,el=$('#sheetB');shLast='';
 if(S.form){const p=S.form==='new'?{name:'',team:''}:me(),tm=S.team!=null?S.team:(p.team||''),nm=S.nm!=null?S.nm:p.name;
  el.innerHTML=`<div class="sh-h">${mascot('happy',44)}<div><h2>${S.welcome?'Welcome aboard!':S.form==='new'?'New player':'Your player'}</h2><p>${S.welcome?"Who's running the trains? Type your name and pick your favorite line.":'Your name and your favorite line'}</p></div></div>
  <label class="fl" for="pn">Name</label><input id="pn" class="inp" maxlength="16" autocomplete="off" value="${esc(nm)}" placeholder="First name">
  <p class="fl">Favorite line</p><div class="lgrid sm" id="pteam">${ORDER.filter(r=>LINES[r]&&r!=='Z').map(r=>`<button data-r="${r}" aria-pressed="${r===tm}" aria-label="${esc(sayName(r))}">${badge(r,34)}</button>`).join('')}</div>
  <div class="row"><button class="btn go big" id="psave">Save</button><button class="btn big" id="pcancel">${S.welcome?'Later':'Back'}</button></div>`;
  $('#pteam').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.team=b.dataset.r;S.nm=$('#pn').value;renderPlayers()};
  $('#pcancel').onclick=()=>{if(S.welcome)return closeSheet();S.form=null;S.team=null;S.nm=null;renderPlayers()};
  $('#psave').onclick=()=>{const v=$('#pn').value.trim().slice(0,16);if(!v){$('#pn').focus();return}
   if(S.form==='new'){const id=newId();PL.list.push({id,name:v,team:tm,prog:DEFP()});store.set('tc-players',PL);switchPlayer(id)}else{name=v;me().team=tm;saveProg();setName();renderGames()}
   closeSheet();say(`Hi ${v}!`)};
  if(!nm)setTimeout(()=>{const i=$('#pn');if(i)i.focus()},80);return}
 el.innerHTML=`<div class="sh-h">${mascot('happy',44)}<div><h2>Who's playing?</h2><p>Each player has their own stars, cards and level.</p></div></div>
 <div class="plist">${PL.list.map(p=>{const pr=p.id===PL.active?PROG:p.prog;return `<button class="pl${p.id===PL.active?' on':''}" data-id="${p.id}">${p.team&&RT[p.team]?badge(p.team,42):mascot('happy',42)}<span class="pt"><b>${esc(p.name||'New player')}</b><small>★ ${pr.stars} · ${esc(rankOf(pr.stars).name)} · ${pr.lines.length} card${pr.lines.length===1?'':'s'}</small></span>${p.id===PL.active?'<i>Playing</i>':''}</button>`}).join('')}</div>
 <div class="row"><button class="btn go big" id="padd">+ Add player</button><button class="btn big" id="pedit">Edit ${esc(name||'player')}</button></div>`;
 el.querySelector('.plist').onclick=e=>{const b=e.target.closest('.pl');if(!b)return;if(b.dataset.id!==PL.active)switchPlayer(b.dataset.id);closeSheet();if(name)say(`Hi ${name}!`)};
 $('#padd').onclick=()=>{S.form='new';S.team=null;S.nm=null;renderPlayers()};
 $('#pedit').onclick=()=>{S.form='edit';S.team=null;S.nm=null;renderPlayers()}}
function weekRep(){const o={days:0,r:0,n:0,f:0,q:{},c:0,s:0,d:0},[y,m,dd]=today().split('-').map(Number);
 for(let i=0;i<7;i++){const k=new Date(Date.UTC(y,m-1,dd-i)).toISOString().slice(0,10),v=PROG.log[k];if(!v)continue;
  if(v.r||v.c||v.s||v.d||Object.keys(v.q).length)o.days++;o.r+=v.r;o.c+=v.c;o.s+=v.s;o.d+=v.d;
  for(const g of Object.keys(v.q)){const a=o.q[g]||(o.q[g]=[0,0]);a[0]+=v.q[g][0];a[1]+=v.q[g][1];o.n+=v.q[g][0];o.f+=v.q[g][1]}}
 return o}
function weekHTML(){const w=weekRep();if(!w.days)return '<p class="pcn">No games played in the last 7 days.</p>';
 const gn=k=>(GAMES.find(x=>x[0]===k)||[0,k])[1].replace(/[?!]$/,''),pc=x=>Math.round(x*100)+'% first try';
 const sk=Object.entries(w.q).filter(([,a])=>a[0]>=5).map(([k,a])=>[k,a[1]/a[0]]).sort((a,b)=>b[1]-a[1]);
 const best=sk.find(([,x])=>x>=.7),low=sk.slice().reverse().find(([k,x])=>x<.8&&(!best||k!==best[0]));
 return `<div class="score"><span class="pill">Days <b>${w.days} of 7</b></span><span class="pill">Rounds <b>${w.r}</b></span><span class="pill">Questions <b>${w.n}</b></span>${w.n?`<span class="pill">First try <b>${Math.round(w.f/w.n*100)}%</b></span>`:''}</div>
 ${best?`<p class="pcn"><b>Doing well:</b> ${esc(gn(best[0]))} (${pc(best[1])}).</p>`:''}${low?`<p class="pcn"><b>Practice together:</b> ${esc(gn(low[0]))} (${pc(low[1])}). ${esc(TIP[low[0]])}</p>`:''}
 ${sk.length?'':'<p class="pcn">Not enough answers yet to show strengths. A game needs 5 answers this week.</p>'}
 ${w.d||w.s?`<p class="pcn">Also: ${w.d} line${w.d===1?'':'s'} driven to the end${w.c?` (${w.c} new card${w.c===1?'':'s'})`:''}, ${w.s} train${w.s===1?'':'s'} spotted on the live map.</p>`:''}`}
function renderProgress(){const rk=rankOf(PROG.stars),pct=rk.next?Math.round((PROG.stars-rk.at)/(rk.next[0]-rk.at)*100):100,rs=ORDER.filter(r=>LINES[r]&&r!=='Z'),t=me().team;
 const rows=GAMES.slice(1).map(([k,ti,su,c,tc])=>{const S=PROG.stats[k],h=S&&S.h.length?Math.round(S.h.reduce((a,b)=>a+b,0)/S.h.length*100):null;
  return `<div class="sk"><span class="ic" style="--c:${c};--t:${tc}"><svg viewBox="0 0 24 24">${IC[k]}</svg></span><span class="nm2"><b>${ti}</b><small>${S?`${S.n} answered · ${h}% first try`:'Not played yet'}</small><span class="bar"><i style="width:${h||0}%;background:${c}"></i></span></span></div>`}).join('');
 $('#qz').innerHTML=`<div class="rtop"><button class="back" id="pback">‹ Games</button></div>
 <div class="me" style="margin-top:12px">${t&&RT[t]?badge(t,52):mascot('happy',52)}<div style="flex:1"><b>${esc(name||'Player')} · ${esc(rk.name)}</b><div class="dim">★ ${PROG.stars} · ${rk.next?`${rk.next[0]-PROG.stars} more to ${rk.next[1]}`:'Top rank!'}</div><div class="bar"><i style="width:${pct}%"></i></div></div></div>
 <div class="score" style="margin-top:12px"><span class="pill">Days played <b>${PROG.days.length}</b></span><span class="pill">Rounds <b>${PROG.rounds}</b></span><span class="pill">Best round <b>${PROG.best}/10</b></span><span class="pill">Cards <b>${PROG.lines.length}/${rs.length}</b></span><span class="pill">Trains spotted <b>${PROG.spot}</b></span></div>
 <h3 class="sec">Skills</h3><div class="skills">${rows}</div>
 <h3 class="sec">Line cards</h3><div class="lgrid">${rs.map(r=>`<button class="${PROG.lines.includes(r)?'got':'nocard'}" data-r="${r}" aria-label="${esc(sayName(r))}${PROG.lines.includes(r)?', collected':', not yet'}">${badge(r,40)}</button>`).join('')}</div>
 <p class="cap" style="margin-top:10px;text-align:left">Drive a line to its last stop to win its card. Tap a line to drive it.</p>`;
 $('#pback').onclick=()=>renderGames();
 $('#qz .lgrid').onclick=e=>{const b=e.target.closest('button');if(!b)return;DR.r=b.dataset.r;store.set('tc-drive',DR.r);DR.run=null;renderDrive();show('drivev')}}

/* ---------- tick ---------- */
function tick(){$('#clock').textContent=CLK.format(new Date());const c=trainsNow().length,lv=liveOn();$('#count').textContent=lv?(LIVE.lag>60?`Live · ${c} trains · may be late`:`Live · ${c} trains`):`${c} trains · timetable`;$('.clk i').classList.toggle('sched',!lv);if(view==='linev')tickLine();if(SH&&(SH.type==='train'||SH.type==='stn'))renderSheet()}

fetch('data.json').then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}).then(init).catch(e=>{$('#load').textContent='Could not load the timetable. Try reloading the page.';console.error(e)});
// Test hook: only under browser automation (navigator.webdriver), so the release checks can read game state.
if(navigator.webdriver)window.TC_TEST=Object.freeze({SP,MAP,RND,PROG,spotOK,decCode,encCode,me,today,BUILD,gseq,dest,base,get D(){return D},get PAT(){return PAT},get ST(){return ST},get GROUPS(){return GROUPS},get GOF(){return GOF},get LAND(){return LAND}});
}
