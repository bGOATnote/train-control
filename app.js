/* Rory’s Metro game. Loaded by index.html; no inline scripts (see Content-Security-Policy). */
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
async function poll(force){if(LIVE.busy||!D||!window.GTFSRT)return;if(!force&&(document.hidden||!(view==='mapv'||view==='linev'||liveWanted())))return;LIVE.busy=true;
 try{const n=nowU(),keys=Object.keys(FEEDS);
  const res=await Promise.allSettled(keys.map(f=>fetch(MTA+f,{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error(r.status);return r.arrayBuffer()})));
  res.forEach((r,i)=>{if(r.status!=='fulfilled')return;try{const F=GTFSRT.parseFeed(r.value);if(F.ts&&Math.abs(n-F.ts)<600)LIVE.by[keys[i]]={at:n,ts:F.ts,trips:prep(F)}}catch(e){console.warn(e)}});
  const all=[];let old=n;for(const f of keys){const x=LIVE.by[f];if(x&&n-x.at<150){all.push(...x.trips);old=Math.min(old,x.ts)}}
  if(all.length){LIVE.trips=all;LIVE.at=n;LIVE.lag=n-old}
  if(n-LIVE.alAt>120){LIVE.alAt=n;try{const r=await fetch(MTA+'camsys%2Fsubway-alerts',{cache:'no-store'});if(r.ok){const F=GTFSRT.parseFeed(await r.arrayBuffer());LIVE.alerts=F.alerts.filter(a=>a.head&&(!a.per.length||a.per.some(([s0,e0])=>s0<=n&&(!e0||e0>=n))));markAlerts()}}catch(e){}}
 }catch(e){}finally{LIVE.busy=false;TC=null;dirty=true;tick()}}
setInterval(()=>poll(),30000);
function liveWanted(){return (RACE.on&&!RACE.res&&!RACE.none)||!!CAB.id}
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
 if(bdayOn()){mountCrest();if(!PROG.bday||store.get('tc-bday-seen','')!==today())setTimeout(openBday,250)}
}
function variants(r,dir){const c=D.can[r]||{};const ids=(c[dir]||c[dir==='0'?'1':'0']||[]).slice().sort((a,b)=>PAT[b].st.length-PAT[a].st.length);const keep=[];for(const pi of ids)if(!keep.some(k=>PAT[pi].st.every(x=>PAT[k].st.includes(x))))keep.push(pi);return keep}
function others(g,r){const out=[];for(const gi of CXG.get(GROUPS[g].cx))for(const x of GROUPS[gi].rs)if(x!==base(r)&&!out.includes(x))out.push(x);return ORDER.filter(x=>out.includes(x))}

/* ---------- header ---------- */
function setName(){$('#whoT').textContent='Rory’s Metro';const rk=rankOf(PROG.stars).name,t=me().team;$('#whoS').innerHTML=(t&&RT[t]?badge(t,16)+' ':'')+esc(name||'Tap to pick your player')+' · ★ '+PROG.stars+' · '+esc(rk)}
$('#who').onclick=()=>openSheet({type:'players',form:name||PL.list.length>1?null:'edit'});
$('#info').onclick=()=>openSheet({type:'info'});

/* ---------- tabs ---------- */
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>show(b.dataset.v));
function show(v){if(v!=='mapv'&&BL.on)endBuild();view=v;document.querySelectorAll('.view').forEach(x=>x.classList.toggle('on',x.id===v));document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-current',b.dataset.v===v));closeSheet();if(v==='mapv')dirty=true;if(v==='linev')tickLine(true);if(v==='mapv'||v==='linev')poll()}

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
 for(const r of order){cx.globalAlpha=F?(F===r?1:.16):BL.on?.3:1;cx.strokeStyle=lc(r);cx.lineWidth=lw;for(const pi of LINES[r]){cx.beginPath();PAT[pi].st.forEach((s,k)=>{const x=wx(ST[s])*S+TX,y=wy(ST[s])*S+TY;k?cx.lineTo(x,y):cx.moveTo(x,y)});cx.stroke()}}
 cx.globalAlpha=1;MAP.stp=[];
 if(MAP.study||BL.on){MAP.pts=[];if(BL.on)drawBuild(S,TX,TY,lw,false);drawStudy(S,TX,TY,z,W,H,F);if(BL.on)drawBuild(S,TX,TY,lw,true);return}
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
function tap(x,y){if(BL.on){buildTap(x,y);return}if(MAP.study){let bs=null,bd=24;for(const p of MAP.stp){const d=Math.hypot(p[0]-x,p[1]-y);if(d<bd){bd=d;bs=p}}if(bs){MAP.focus={gs:new Set([bs[2]])};openSheet({type:'sg',g:bs[2]})}else{closeSheet();MAP.focus=null}dirty=true;return}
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
function renderSpot(){const el=$('#spot');if(!el)return;const m=SP.m;if(!m||MAP.study||BL.on){el.hidden=true;return}el.hidden=false;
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
  <li><b>Subway games</b> (who stops here, what's next, mystery line, end of the line): reading station names and reasoning about his favorite system. Every question can be read aloud.</li>
  <li><b>Train race</b>: predicting with real arrival data, then checking; comparing how many stops each train makes</li>
  <li><b>Cab ride</b>: following a real train stop by stop, with announcements and transfers</li>
  <li><b>Build a line</b>: planning a route on a real map; counting stops, reading miles, naming boroughs</li>
  <li><b>Scooter Party</b>: planning a jump (which tricks fit the air time), practicing safely before the real ramp, adding up points</li>
  <li><b>Dispatcher</b> (age 9+): cause and effect; why late trains get later and how holding a train evens the gaps</li></ul>
  <h3>How it's built</h3><ul>
  <li>No ads, purchases, accounts or chat. Progress stays on this device.</li>
  <li>No countdown timers and no "come back" reminders. Games come in rounds of 10, then a natural place to stop.</li>
  <li>A wrong answer gets a gentle "try again", never a penalty. Stars come from first tries.</li>
  <li>Same layout every time; sound, motion and read-aloud can be turned off.</li>
  <li>Challenge mode is pass-the-phone on one device. Nothing goes online.</li>
  <li>Spotter missions (on the map) and ride missions (after each round) point him at real trains and real rides.</li></ul>
  <h3>Play together</h3><ul><li>Play Challenge with him. Grown-ups get Expert questions, so he can beat you.</li><li>Try the ride mission at the end of a round on your next trip.</li><li>On a real ride, have him predict the next stop, then check the live map.</li><li>Ask him to explain an answer to you. Teaching it back builds the skill.</li></ul>
  <h3>Where the facts come from</h3><p class="pcn">Trains, stations and routes come from the MTA's public data: the live train feed, the subway timetable, and the MTA Subway Stations list (which trains stop at each station on weekdays in the daytime). Questions use daytime service. Answers that are only true at night, on weekends or in rush hours are never offered as wrong choices. Train positions can be late or wrong; for a real trip, check the MTA.</p><p class="pcn">Land and water on the map: NYC Department of City Planning borough boundaries (NYC Open Data).</p><p class="note">Rory’s Metro is a free family game. It is not made, licensed or endorsed by the MTA.</p></div>`;
  $('#sheetB').querySelectorAll('.tg button').forEach(b=>b.onclick=()=>{const k=b.dataset.k;if(k==='sound'){SOUND=!SOUND;store.set('tc-sound',SOUND);if(!SOUND)hush()}else{PROG[k]=!PROG[k];saveProg();applyCalm()}b.setAttribute('aria-pressed',k==='sound'?SOUND:!!PROG[k])});
  $('#sheetB').querySelectorAll('[data-copy]').forEach(b=>b.onclick=async()=>{const p=PL.list.find(x=>x.id===b.dataset.copy);if(!p)return;const c=backupText(p),out=$('#codeOut'),msg=$('#codeMsg');askPersist();
   const ok=t=>{markBackup(p);msg.textContent=t;const row=b.closest('.prow');const bk=row&&row.querySelector('.bk');if(bk)bk.textContent=backupState(p)};
   if(navigator.share){try{await navigator.share({title:`Rory’s Metro save for ${p.name||'player'}`,text:c});ok(`Backed up ${p.name||'the player'}.`);return}catch(e){if(e&&e.name==='AbortError'){msg.textContent='Backup cancelled.';return}}}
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
  <div class="row">${view==='mapv'?`<button class="btn go" id="fol">${MAP.follow?'Stop following':'Follow this train'}</button>`:`<button class="btn go" id="onmap">Find on the map</button>`}<button class="btn" id="cabB">Ride in the cab</button><button class="btn" id="ride">Whole ${esc(sayName(T.rb))} line</button></div>`;
  $('#cabB').onclick=()=>openCab(SH.id);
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
function confetti(cs){const box=$('#cf');cs=cs||Object.keys(LINES).map(lc);for(let i=0;i<20;i++){const s=document.createElement('span');s.style.left=rnd(100)+'vw';s.style.background=pick(cs);s.style.animationDelay=(Math.random()*.4)+'s';box.appendChild(s);setTimeout(()=>s.remove(),2100)}}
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
const DEFP=()=>({stars:0,lines:[],level:1,calm:false,auto:false,stats:{},rounds:0,best:0,days:[],log:{},spot:0,brk:0,bday:false,race:0,raceok:0,dsp:0,dspb:0,bl:0,ml:[],skl:[],skb:0,skp:0,skm:[],skr:{}});
const newId=()=>'p'+Date.now().toString(36)+rnd(1296).toString(36);
function cleanProg(o){const d=Object.assign(DEFP(),o&&typeof o==='object'?o:{});d.stars=Math.min(1e6,Math.max(0,Math.floor(+d.stars||0)));d.lines=Array.isArray(d.lines)?d.lines.filter(x=>typeof x==='string'&&x.length<4):[];d.level=[1,2,3].includes(+d.level)?+d.level:1;d.calm=!!d.calm;d.auto=!!d.auto;
 d.stats=d.stats&&typeof d.stats==='object'?d.stats:{};for(const k of Object.keys(d.stats)){const v=d.stats[k];if(!SKILLS.includes(k)||!v||typeof v!=='object'){delete d.stats[k];continue}v.n=Math.max(0,+v.n||0);v.f=Math.max(0,+v.f||0);v.h=Array.isArray(v.h)?v.h.slice(-20).map(x=>x?1:0):[]}
 d.rounds=Math.max(0,+d.rounds||0);d.best=Math.min(10,Math.max(0,+d.best||0));d.days=Array.isArray(d.days)?d.days.filter(x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)).slice(-366):[];
 d.spot=int0(d.spot);d.brk=[0,2,3,5].includes(+d.brk)?+d.brk:0;
 d.skl=Array.isArray(d.skl)?[...new Set(d.skl.filter(k=>['bar','nof','can','whip','sup','360','flip'].includes(k)))]:[];d.skb=int0(d.skb);d.skp=int0(d.skp);{const K=['bar','nof','can','whip','sup','360','flip'];d.skm=Array.isArray(d.skm)?[...new Set(d.skm.filter(k=>K.includes(k)&&d.skl.includes(k)))]:[];const r=d.skr&&typeof d.skr==='object'&&!Array.isArray(d.skr)?d.skr:{};d.skr={};for(const k of K)if(r[k])d.skr[k]=Math.min(3,int0(r[k]))}
 d.bday=!!d.bday;d.race=int0(d.race);d.raceok=Math.min(d.race,int0(d.raceok));d.dsp=int0(d.dsp);d.dspb=Math.min(3,int0(d.dspb));d.bl=Math.min(5,int0(d.bl));
 d.ml=Array.isArray(d.ml)?d.ml.slice(0,6).map(x=>x&&typeof x==='object'&&Array.isArray(x.s)?{n:String(x.n||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,2)||'T',c:Math.min(7,int0(x.c)),s:[...new Set(x.s.filter(v=>typeof v==='string'&&/^[A-Z0-9]{1,6}$/.test(v)))].slice(0,60)}:null).filter(x=>x&&x.s.length>=2):[];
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
function storageNote(){if(standalone())return['ok',"Saved in the Rory’s Metro app on this device. It stays saved even if he doesn't play for weeks."];
 if(isIOS)return['warn',"He's playing in a browser tab on an iPhone or iPad (Safari and Chrome work the same way here). If the game isn't opened during about a week of browser use, the browser can erase his progress. Add it to the Home Screen and back it up."];
 if(isMacSafari)return['warn',"He's playing in Safari on a Mac. Safari can erase saved data for a site that hasn't been opened during about a week of use. Use Chrome on this computer, or back up after playing."];
 return['ok',PERSISTED?"Saved in this browser, and the browser has agreed to keep it. Clearing browsing data or using private/incognito mode would still erase it.":"Saved in this browser. Chrome rarely erases it on its own; clearing browsing data, private/incognito mode, or a new device would. Keep a backup."]}
function backupText(p){const pr=p.id===PL.active?PROG:p.prog;return `Rory’s Metro save for ${p.name||'player'} (★ ${pr.stars}, ${pr.lines.length} card${pr.lines.length===1?'':'s'}). To load it: open the game, tap the people icon (top right), paste this whole message in the box, tap Load.\n\n${encCode(p)}`}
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
 race:'<path d="M3 8h12M3 16h8"/><path d="m12 5 3 3-3 3M8 13l3 3-3 3"/><path d="M20 3v18"/>',
 cab:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M10 9 6.5 20M14 9l3.5 11M10.2 9h3.6M8.8 13h6.4M7.6 17h8.8"/>',
 build:'<circle cx="5" cy="18" r="2.2"/><circle cx="12" cy="10" r="2.2"/><circle cx="19" cy="6" r="2.2"/><path d="m6.6 16.4 3.8-4.6M14 9l3.1-1.9"/>',
 sk:'<circle cx="5.5" cy="18" r="2.5"/><circle cx="18.5" cy="18" r="2.5"/><path d="M5.5 18H16l1.6-13H15M15.5 5h5"/>',
 dsp:'<rect x="8" y="2" width="8" height="14" rx="3"/><circle cx="12" cy="6" r="1.4"/><circle cx="12" cy="11.5" r="1.4"/><path d="M12 16v5M8 21h8"/>',
 duel:'<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2.5 20c0-3.2 2.4-5.5 5.5-5.5s5.5 2.3 5.5 5.5M10.5 20c0-3.2 2.4-5.5 5.5-5.5s5.5 2.3 5.5 5.5"/>'};
const GAMES=[['mix','Surprise me!','Every kind of game','#b933ad','#fff'],['who','Who stops here?','Pick the trains','#da302a','#fff'],['next',"What's next?",'Name the next stop','#008737','#fff'],['which','Mystery line','4 stops, 1 train','#0039a6','#fff'],['end','End of the line','Find the last stop','#c64d13','#fff'],
 ['clock','Train clock','Time and minutes','#d6336c','#fff'],['compass','Which way?','North, south, east, west','#0a8190','#fff'],['count','Count the stops','Counting and minus','#6a4fc2','#fff'],['north','Uptown numbers','Bigger or smaller','#fccc0a','#1b1b1b'],['graph','Train graph','Live train counts','#6cbe45','#1b1b1b']];
const SKTILE=['sk','Scooter Party','Tricks in a warehouse skate park','#7a2fbf'];
const XG=[['race','Train race','Who gets there first?','#c2185b'],['cab','Cab ride','Ride a live train','#283593'],['build','Build a line','Draw your own','#00695c'],['dsp','Dispatcher','Keep trains spaced · 9+','#1b5e20']];
const LEVELS=[[1,'Easy','age 7'],[2,'Medium','age 8'],[3,'Expert','age 9+']];
const stars=n=>'★'.repeat(n);

/* ---------- games screen ---------- */
const RND={on:false,game:'mix',i:0,stars:0,first:0,q:null,tries:0,done:false,res:[]};
function renderGames(){if(RND.on)return RND.i>=10?renderSummary():renderQ();RACE.on=false;DSP.on=false;const rk=rankOf(PROG.stars),pct=rk.next?Math.round((PROG.stars-rk.at)/(rk.next[0]-rk.at)*100):100;
 const tm=me().team,tile=([k,t,s,c,tc],big,data)=>`<button class="gt${big?' big':''}" ${data}="${k}" style="--c:${c};--t:${tc||'#fff'}"><svg viewBox="0 0 24 24">${IC[k]}</svg><span>${t}<small>${s}</small></span></button>`;
 $('#qz').innerHTML=`${bdayBanner()}<button class="me" id="myprog">${tm&&RT[tm]?badge(tm,52):mascot('happy',52)}<div style="flex:1"><b>${esc(name?name+', ':'')}${esc(rk.name)}</b><div class="dim">★ ${PROG.stars} star${PROG.stars===1?'':'s'}${rk.next?` · ${rk.next[0]-PROG.stars} more to ${rk.next[1]}`:''}</div><div class="bar"><i style="width:${pct}%"></i></div></div><span class="go2">My progress ›</span></button>
 <div class="lvl" role="group" aria-label="Level">${LEVELS.map(([n,l,a])=>`<button data-l="${n}" aria-pressed="${PROG.level===n}">${stars(n)} ${l}<small>${a}</small></button>`).join('')}</div>
 <div class="tiles">${tile(GAMES[0],1,'data-g')}<button class="gt big" data-duel="1" id="duelB" style="--c:#4d5357;--t:#fff"><svg viewBox="0 0 24 24">${IC.duel}</svg><span>Challenge<small>2 players · pass the phone</small></span></button>
 <p class="tsec">Party</p>${tile(SKTILE,1,'data-x')}<p class="tsec">Live games</p>${XG.map(x=>tile(x,0,'data-x')).join('')}<p class="tsec">Quiz games</p>${GAMES.slice(1).map(x=>tile(x,0,'data-g')).join('')}</div>`;
 $('#qz .lvl').onclick=e=>{const b=e.target.closest('button');if(!b)return;PROG.level=+b.dataset.l;saveProg();renderGames()};
 $('#qz .tiles').onclick=e=>{const b=e.target.closest('.gt');if(!b)return;if(b.dataset.duel)return renderDuel();const x=b.dataset.x;if(x)return x==='sk'?openSkate():x==='race'?startRace():x==='cab'?renderCabPick():x==='build'?startBuild():renderDspPick();startRound(b.dataset.g)};
 const bb=$('#bdBan');if(bb)bb.onclick=openBday;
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
 html+=PROG.bday?`<p class="sub" style="margin-top:18px">Award</p>${bonusHTML()}`:'';
 el.innerHTML=html;const bc=$('#bonusC');if(bc)bc.onclick=openBday;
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
   say(`This is ${spoken(gname(g))}.`+(xs.length?` Transfer is available to the ${listT([...new Set(xs)])} train${xs.length>1?'s':''}.`:'')+(last?` This is the last stop on this train. Everyone please leave the train. Thank you for riding with ${name||'Rory’s Metro'}!`:''));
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
  return `<button class="sk" data-g="${k}"><span class="ic" style="--c:${c};--t:${tc}"><svg viewBox="0 0 24 24">${IC[k]}</svg></span><span class="nm2"><b>${ti}</b><small>${S?`${S.n} answered · ${h}% first try`:'Not played yet'} · tap to play</small><span class="bar"><i style="width:${h||0}%;background:${c}"></i></span></span></button>`}).join('');
 $('#qz').innerHTML=`<div class="rtop"><button class="back" id="pback">‹ Games</button></div>
 <div class="me" style="margin-top:12px">${t&&RT[t]?badge(t,52):mascot('happy',52)}<div style="flex:1"><b>${esc(name||'Player')} · ${esc(rk.name)}</b><div class="dim">★ ${PROG.stars} · ${rk.next?`${rk.next[0]-PROG.stars} more to ${rk.next[1]}`:'Top rank!'}</div><div class="bar"><i style="width:${pct}%"></i></div></div></div>
 <div class="score" style="margin-top:12px"><span class="pill">Days played <b>${PROG.days.length}</b></span><span class="pill">Rounds <b>${PROG.rounds}</b></span><span class="pill">Best round <b>${PROG.best}/10</b></span><span class="pill">Cards <b>${PROG.lines.length}/${rs.length}</b></span><span class="pill">Trains spotted <b>${PROG.spot}</b></span><span class="pill">Races called <b>${PROG.raceok}/${PROG.race}</b></span><span class="pill">Dispatcher best <b>${PROG.dspb?'★'.repeat(PROG.dspb):'–'}</b></span></div>
 <h3 class="sec">Skills</h3><div class="skills">${rows}</div>
 <h3 class="sec">Line cards</h3><div class="lgrid">${rs.map(r=>`<button class="${PROG.lines.includes(r)?'got':'nocard'}" data-r="${r}" aria-label="${esc(sayName(r))}${PROG.lines.includes(r)?', collected':', not yet'}">${badge(r,40)}</button>`).join('')}</div>
 <p class="cap" style="margin-top:10px;text-align:left">Drive a line to its last stop to win its card. Tap a line to drive it.</p>${PROG.bday?`<h3 class="sec">Awards</h3>${bonusHTML()}`:''}
 <h3 class="sec">My lines</h3><div id="myls">${myLinesHTML()}</div>`;
 const bc=$('#bonusC');if(bc)bc.onclick=openBday;
 $('#qz .skills').onclick=e=>{const b=e.target.closest('.sk[data-g]');if(b)startRound(b.dataset.g)};
 $('#myls').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.ed!=null)return startBuild(+b.dataset.ed);const i=+b.dataset.rm;if(b.dataset.arm!=='1'){b.dataset.arm='1';b.textContent='Tap again to remove';return}PROG.ml.splice(i,1);if(BL.edit===i){BL.edit=-1;BL.s=[]}else if(BL.edit>i)BL.edit--;saveProg();$('#myls').innerHTML=myLinesHTML()};
 $('#pback').onclick=()=>renderGames();
 $('#qz .lgrid').onclick=e=>{const b=e.target.closest('button');if(!b)return;DR.r=b.dataset.r;store.set('tc-drive',DR.r);DR.run=null;renderDrive();show('drivev')}}

/* ---------- round 5: birthday surprise, train race, cab ride, line builder, dispatcher ---------- */
const nStops=n=>`${n} stop${n===1?'':'s'}`;
const doorChime=()=>tone([[988,0,.16],[1319,.13,.16],[1760,.26,.5]],'sine',.2);

/* birthday: shows on launch through the end of the birthday month; the gold crest replays it any time */
const BDAY_END='2026-12-31';
const bdayOn=()=>today()<=BDAY_END;
function eagleCrest(sz,small){
 const f=(px,py,ang,L,w)=>{const a=ang*Math.PI/180,c=Math.cos(a),s=Math.sin(a),P=(x,y)=>(px+x*c-y*s).toFixed(1)+','+(py+x*s+y*c).toFixed(1);
  return `M${P(0,-w)}C${P(L*.42,-w*1.3)} ${P(L*.82,-w*.95)} ${P(L,0)}C${P(L*.82,w*.95)} ${P(L*.42,w*1.3)} ${P(0,w)}Z`};
 const wing=(px,m)=>{let o='';const A=[-188,-174,-160,-146,-132,-118,-104],Ls=[50,62,72,80,84,82,74];
  for(let i=0;i<A.length;i++)o+=`<path d="${f(px,98,m?180-A[i]:A[i],Ls[i],7.5)}" fill="url(#tcGold)"/>`;
  const B=[-176,-156,-136,-116],Bl=[40,48,50,46];for(let i=0;i<B.length;i++)o+=`<path d="${f(px,98,m?180-B[i]:B[i],Bl[i],10)}" fill="url(#tcGoldL)"/>`;return o};
 let tail='';[[62,34],[76,40],[90,44],[104,40],[118,34]].forEach(([a,l])=>tail+=`<path d="${f(100,146,a,l,7)}" fill="url(#tcGold)"/>`);
 return `<svg class="crest" viewBox="0 0 200 200" width="${sz}" height="${sz}" aria-hidden="true" focusable="false"><g stroke="#5c3a00" stroke-width="1.6" stroke-linejoin="round">${tail}${wing(84,0)}${wing(116,1)}
 <path d="M100 18l3.6 7.4 8.1 1.2-5.9 5.7 1.4 8.1-7.2-3.8-7.2 3.8 1.4-8.1-5.9-5.7 8.1-1.2Z" fill="url(#tcGold)"/>
 <path d="M111 84C112 70 112 52 104 43C97 36 87 37 81 43L71 46C67 48 67 53 70 56C72 54 75 53 79 53C83 57 87 59 90 62C91 70 91 77 89 84Z" fill="url(#tcGold)"/>
 <path d="M81 43L71 46C67 48 67 53 70 56C72 54 75 53 79 53Z" fill="#fff3c4"/>
 <path d="M104 44C109 41 115 41 120 44C115 45 112 47 110 50C114 49 118 50 121 53C116 53 112 55 109 58Z" fill="url(#tcGoldL)"/>
 <path d="M86 47.5L93 46.5" fill="none" stroke-width="2.2" stroke-linecap="round"/>
 <path d="M73 80H127V112C127 135 115 149 100 157C85 149 73 135 73 112Z" fill="url(#tcBg)" stroke="url(#tcGold)" stroke-width="5"/>
 <path d="M73 80H127V112C127 135 115 149 100 157C85 149 73 135 73 112Z" fill="url(#tcHolo)" stroke="none"/></g>
 <text x="101" y="141" text-anchor="middle" font-family="TCDisplay,TCSans,system-ui,sans-serif" font-style="italic" font-weight="800" font-size="66" fill="url(#tcGold)" stroke="#3d2700" stroke-width="2.4" paint-order="stroke">7</text>
 ${small?'':`<g stroke="#5c3a00" stroke-width="1.6" stroke-linejoin="round"><path d="M34 164H62V188H34L42 176Z M166 164H138V188H166L158 176Z" fill="#c8901a"/><path d="M48 160H152V182H48Z" fill="url(#tcGold)"/></g><text x="100" y="177" text-anchor="middle" font-family="TCSans,system-ui,sans-serif" font-weight="800" font-size="15" letter-spacing="4" fill="#3a2500">RORY</text>`}</svg>`}
const goldCard=mini=>`<div class="tcard gold${mini?' mini':''}"><div class="tc-top"><span>AWARD</span><b>★★★</b></div>${eagleCrest(mini?72:104,true)}<strong>Skate Party Award</strong><small>Happy 7th, Rory!<br>2026</small></div>`;
function openBday(){const el=$('#bday'),got=!!PROG.bday;
 el.innerHTML=`<div class="bd-in"><button class="ib bdx" id="bdX" aria-label="Close">×</button>
 <div class="bd-crest">${eagleCrest(230)}<i class="spk s1"></i><i class="spk s2"></i><i class="spk s3"></i><i class="spk s4"></i></div>
 <h2 id="bdT">Happy 7th Birthday, Rory!</h2>
 <p>Seven years old and already a subway expert.${got?'':` There’s a Skate Party Award waiting${name?' for '+esc(name):''}.`}</p>
 <div id="bdGift">${got?goldCard():''}</div>
 <div class="row" style="justify-content:center"><button class="btn go big" id="bdGo">${got?'Let’s ride!':'Open your gift'}</button></div></div>`;
 el.hidden=false;syncInert();store.set('tc-bday-seen',today());
 $('#bdX').onclick=closeBday;el.onkeydown=e=>{if(e.key==='Escape')closeBday()};
 $('#bdGo').onclick=()=>{if(PROG.bday)return closeBday();PROG.bday=true;addStars(7);
  $('#bdGift').innerHTML=goldCard()+'<p class="big2"><b class="gold">+7 ★</b></p>';$('#bdGo').textContent='Let’s ride!';yay();if(!calm())confetti(GOLDS);hush();say('You got the Skate Party Award and 7 stars. Happy seventh, Rory!');if(!DR.run)renderDrive()};
 if(!calm())confetti(GOLDS);hush();say('Happy seventh birthday, Rory!');$('#bdGo').focus()}
function syncInert(){const a=$('#app');if(a)a.inert=['#bday','#cabv','#skv'].some(q=>{const e=$(q);return e&&!e.hidden})}
const GOLDS=['#ffcf3a','#ffe485','#e0a21c','#fff6c8','#b07400'];
function closeBday(){$('#bday').hidden=true;syncInert();hush();if($('#bdBan'))renderGames()}
function mountCrest(){const c=$('.masc-h');if(!c||c.id==='crest')return;const b=document.createElement('button');b.className='masc-h bdc';b.id='crest';b.setAttribute('aria-label','Birthday surprise');b.innerHTML=eagleCrest(44,true);c.replaceWith(b);b.onclick=openBday}
const bdayBanner=()=>bdayOn()?`<button class="bdban" id="bdBan">${eagleCrest(56,true)}<span><b>Happy 7th birthday, Rory!</b><small>${PROG.bday?'See your Skate Party Award':'Open your birthday gift'}</small></span></button>`:'';
const bonusHTML=()=>PROG.bday?`<button class="bonus" id="bonusC">${goldCard(true)}<span><b>Skate Party Award</b>Happy 7th, Rory! Tap to see the surprise again.</span></button>`:'';

/* train race: two real trains heading to the same station; guess which gets there first */
const RACE={on:false,L:[]};
function findRace(maxEta,strict){const by=new Map(),fav=me().team;
 for(const T of trainsNow()){if(['SI','GS','FS','H'].includes(T.rb))continue;let Dt;try{Dt=details(T)}catch(e){continue}
  const up=Dt.up;for(let i=0;i<up.length;i++){const eta=up[i][1];if(eta>maxEta)break;if(eta<90)continue;const g=GOF[up[i][0]];let a=by.get(g);if(!a)by.set(g,a=[]);a.push({id:T.id,r:T.r,rb:T.rb,d:T.d,eta,i,dest:Dt.dest,live:!!Dt.live})}}
 let best=null,bs=-1e9;
 for(const[g,a]of by){if(a.length<2)continue;for(let x=0;x<a.length;x++)for(let y=x+1;y<a.length;y++){const A=a[x],B=a[y];
  if(A.id===B.id||A.d!==B.d||A.r===B.r||A.live!==B.live)continue;if(strict&&(Math.min(A.i,B.i)<1||A.i+B.i<3))continue;const df=Math.abs(A.eta-B.eta);if(df<30)continue;
  let s=Math.random()*3+(A.rb!==B.rb?3:0)+((A.i-B.i)*(A.eta-B.eta)<0?5:0)+(fav&&(A.rb===fav||B.rb===fav)?2:0)-Math.max(A.eta,B.eta)/120-(df>240?2:0);
  if(s>bs){bs=s;best={g,A,B}}}}
 return best}
function startRace(){hush();const R=findRace(420,1)||findRace(720,1)||findRace(720);Object.assign(RACE,{on:true,pick:null,res:null,none:!R,g:R?R.g:null,L:[]});
 if(R){const two=[R.A,R.B];if(Math.random()<.5)two.reverse();
  RACE.L=two.map(o=>{let up=[];try{up=details(findT(o.id)).up}catch(e){}const k=up.findIndex(u=>GOF[u[0]]===R.g);
   return{...o,e0:o.eta,eta:o.eta,prog:0,at:null,left:o.i,stops:up.slice(0,Math.max(0,k)).map(u=>Math.max(.03,Math.min(.95,u[1]/o.eta))),last:k===up.length-1,lost:false}})}
 renderRace();if(R&&PROG.auto)setTimeout(()=>{hush();say(raceSay())},250)}
const raceSay=()=>`Which train gets to ${spoken(gname(RACE.g))} first? `+RACE.L.map(L=>`The ${sayName(L.r)} train to ${spoken(L.dest)}, with ${nStops(L.i)} on the way.`).join(' Or, ');
function laneHTML(L,k){const R=RACE,x=RT[L.rb],won=R.res&&R.res.w===L,picked=R.pick===k,lock=R.pick!=null||!!R.res;
 return `<button class="lane${picked?' pk2':''}${won?' won':''}" data-k="${k}" aria-pressed="${picked}"${lock?' aria-disabled="true"':''} style="--lc:${lc(L.rb)}" aria-label="${esc(sayName(L.r))} train to ${esc(L.dest)}, ${nStops(L.i)} on the way">
 <span class="ln-h">${badge(L.r,40)}<span class="ln-t"><b>to ${esc(L.dest)}</b><small>${nStops(L.i)} on the way</small></span>${won?'<span class="wtag">Winner!</span>':picked?'<span class="ytag">Your pick</span>':''}</span>
 <span class="rtrk"><span class="rline"></span>${L.stops.map(v=>`<i class="rs${L.prog>=v?' past':''}" style="left:${(v*100).toFixed(1)}%"></i>`).join('')}<span class="rflag"></span><span class="rtn" style="left:${(L.prog*100).toFixed(1)}%"><span class="cv" style="--c:#${x[1]};--t:#${x[2]}">${esc(x[0])}</span></span></span>
 <span class="rleft">${L.at?'Arrived!':L.left>0?nStops(L.left)+' to go before the finish':'Next stop: the finish'}</span></button>`}
function renderRace(){const R=RACE;let body;
 if(R.none)body=`<div class="card"><div class="qhead">${signalSVG('wait',50)}<p class="qt">No race right now.</p></div><p class="pcn">A race needs two trains heading to the same station in the next few minutes. Try again in a minute.</p><div class="row"><button class="btn go big" id="rAgain">Look again</button></div></div>`;
 else{const q=R.res?(R.res.lost?'This race is off.':'Race over!'):R.pick==null?'Which train gets to the finish first? Tap one!':'Watch the race!';
  body=`<div class="card race" id="race"><button class="say" id="raceSay" aria-label="Read it to me">${SPK_ON}</button><div class="qhead">${signalSVG(R.res?'go':'wait',50)}<p class="qt">${q}</p></div>
  ${sign(gname(R.g),'Finish line')}<div class="lanes" id="lanes">${R.L.map(laneHTML).join('')}</div>
  <div class="fb${R.res&&R.res.right?' ok':''}" id="rfb" aria-live="polite">${R.res?esc(R.res.msg):''}</div><div id="rex">${R.res&&R.res.why?`<p class="expl">${esc(R.res.why)}</p>`:''}</div>
  <div class="row"${R.res?'':' hidden'}><button class="btn go big" id="rAgain">Race again</button><button class="btn big" id="rPick">Pick a game</button></div></div>
  <p class="note">${R.L.some(L=>L.live)?`From the live train feed${LIVE.lag>60?', which is running behind, so trains may be late':''}.`:'From the timetable (live feed not reachable).'} Real trains can be early or late.</p>`}
 $('#qz').innerHTML=`<div class="rtop"><button class="back" id="rBack">‹ Games</button><span class="dots"></span><span class="pill">★ <b>${PROG.stars}</b></span></div>${body}`;
 $('#rBack').onclick=()=>{hush();RACE.on=false;renderGames()};
 const a=$('#rAgain');if(a)a.onclick=startRace;const pg=$('#rPick');if(pg)pg.onclick=()=>{RACE.on=false;renderGames()};
 const sy=$('#raceSay');if(sy)sy.onclick=()=>{hush();const w=SOUND;SOUND=true;say(R.res?R.res.msg+' '+(R.res.why||''):raceSay());SOUND=w};
 const ln=$('#lanes');if(ln)ln.onclick=e=>{const b=e.target.closest('.lane');if(!b||R.pick!=null||R.res)return;R.pick=+b.dataset.k;const L=R.L[R.pick];renderRace();hush();say(`You picked the ${sayName(L.r)} train. Let's watch!`)}}
function tickRace(){const R=RACE;if(!R.on||R.none||R.res)return;const n=nowU();
 for(const L of R.L){if(L.at||L.lost)continue;const T=findT(L.id);
  if(!T){if(L.last||L.left<=1)L.at=n;else L.lost=true;continue}
  let Dt;try{Dt=details(T)}catch(e){continue}const k=Dt.up.findIndex(u=>GOF[u[0]]===R.g);
  if(k<0){if(L.left<=1||L.eta<=120)L.at=n;else L.lost=true;continue}
  const eta=Dt.up[k][1];L.left=k;L.eta=eta;if(k===0&&eta<=15){L.at=n;L.prog=1;continue}
  L.prog=Math.max(L.prog,Math.min(.97,1-eta/L.e0))}
 const done=R.L.filter(L=>L.at);
 if(done.length){const w=done.length===2&&done[0].at===done[1].at?(done[0].eta<=done[1].eta?done[0]:done[1]):done.sort((a,b)=>a.at-b.at)[0];w.prog=1;finishRace(w);return}
 if(R.L.some(L=>L.lost)){R.res={lost:true,msg:'One train changed its trip, so this race is off. Let’s find a new one!'};if(view==='quizv'&&$('#race'))renderRace();return}
 if(view==='quizv'&&$('#lanes'))R.L.forEach((L,k)=>{const b=$(`#lanes .lane[data-k="${k}"]`);if(!b)return;b.querySelector('.rtn').style.left=(L.prog*100).toFixed(1)+'%';
  b.querySelectorAll('.rs').forEach((el,j)=>el.classList.toggle('past',L.prog>=L.stops[j]));b.querySelector('.rleft').textContent=L.left>0?nStops(L.left)+' to go before the finish':'Next stop: the finish'})}
function finishRace(w){const R=RACE,lo=R.L.find(L=>L!==w),fin=gname(R.g),right=R.pick!=null&&R.L[R.pick]===w;
 PROG.race++;if(right)PROG.raceok++;
 const why=`On the way, the ${sayName(w.r)} made ${nStops(w.i)} and the ${sayName(lo.r)} made ${nStops(lo.i)}.`+(w.i<lo.i?' Fewer stops can mean a faster trip.':'');
 R.res={w,right,why,msg:`The ${sayName(w.r)} train got to ${fin} first!`+(right?' You called it! +2 ★':R.pick!=null?' Good guess. Try the next race!':'')};
 if(right){addStars(2);yay();if(!calm())confetti()}else{saveProg();chime()}
 if(view==='quizv'&&$('#race'))renderRace();if(view==='quizv'){hush();say(R.res.msg+' '+why)}else toast(`Race: the ${sayName(w.r)} won!`)}

/* cab ride: the view out the front window of a real train, with announcements */
const CAB={id:null,raf:0,off:0,spd:0,st:'',lt:0,info:'',it:0,end:false};
function cabUp(T){const Dt=details(T);let up=Dt.up;if(T.prev===T.next&&up.length&&up[0][0]===T.prev)up=up.slice(1);return{Dt,up}}
function openCab(id){const T=findT(id);if(!T)return;closeSheet();Object.assign(CAB,{id,st:'',end:false,off:0,spd:0,lt:0,info:'',it:0});
 const{Dt,up}=cabUp(T),el=$('#cabv');CAB.rb=T.rb;el.style.setProperty('--lc',lc(T.rb));
 el.innerHTML=`<div class="cab-top">${badge(T.r,44)}<div class="ct"><h2 id="cabT">to ${esc(Dt.dest)}</h2><p id="cabS"></p></div><button class="ib" id="cabSnd" aria-label="Sound ${SOUND?'off':'on'}">${SOUND?SPK_ON:SPK_OFF}</button><button class="ib" id="cabX" aria-label="Leave the cab">×</button></div>
 <div class="cab-win"><canvas id="cabcv" role="img" aria-label="The view out the front window of the train"></canvas></div><div class="cab-info" id="cabI" aria-live="polite"></div>`;
 el.hidden=false;syncInert();$('#cabX').onclick=closeCab;el.onkeydown=e=>{if(e.key==='Escape')closeCab()};
 $('#cabSnd').onclick=()=>{SOUND=!SOUND;store.set('tc-sound',SOUND);if(!SOUND)hush();const b=$('#cabSnd');b.innerHTML=SOUND?SPK_ON:SPK_OFF;b.setAttribute('aria-label','Sound '+(SOUND?'off':'on'))};
 hush();doorChime();const at=T.prev===T.next;say(`${at?`This is ${spoken(gname(GOF[T.prev]))}. `:''}This is ${art(T.r)} ${sayName(T.r)} train to ${spoken(Dt.dest)}.`+(up[0]?` The next stop is ${spoken(gname(GOF[up[0][0]]))}.`:''));
 $('#cabX').focus();poll(true);cancelAnimationFrame(CAB.raf);CAB.raf=requestAnimationFrame(cabLoop)}
function closeCab(){CAB.id=null;cancelAnimationFrame(CAB.raf);$('#cabv').hidden=true;syncInert();$('#cabv').innerHTML='';hush()}
function cabLoop(ts){if(!CAB.id)return;CAB.raf=requestAnimationFrame(cabLoop);const dt=CAB.lt?Math.min(.1,(ts-CAB.lt)/1000):0;CAB.lt=ts;if(CAB.end)return;
 const T=findT(CAB.id);if(!T)return cabEnd();
 const at=T.prev===T.next,key=(at?'at:'+T.prev:'mv:'+T.next),was=CAB.st;
 if(key!==was){CAB.st=key;if(was){const{up}=cabUp(T),nx=up[0]?spoken(gname(GOF[up[0][0]])):'';
   if(at){const g=GOF[T.prev],xs=others(g,T.r).filter(x=>x!=='SI').map(sayName),last=!up.length;doorChime();hush();say(`This is ${spoken(gname(g))}.`+(xs.length?` Transfer is available to the ${listT([...new Set(xs)])} train${xs.length>1?'s':''}.`:'')+(last?' This is the last stop on this train. Everyone please leave the train.':''))}
   else if(was.startsWith('at:')){doorChime();hush();say(`Stand clear of the closing doors, please.${nx?' The next stop is '+nx+'.':''}`)}
   else{const pg=+was.slice(3);hush();say(`This is ${spoken(gname(GOF[pg]))}.${nx?' The next stop is '+nx+'.':''}`)}}
  cabInfo(T,ts)}
 else if(ts-CAB.it>1500)cabInfo(T,ts);
 const tgt=at?0:(T.f>.78?Math.max(.12,(1-T.f)*4.5):1);CAB.spd+=(tgt-CAB.spd)*Math.min(1,dt*1.6);if(!calm())CAB.off+=CAB.spd*dt*16;
 drawCab(T,at)}
function cabInfo(T,ts){CAB.it=ts||0;const{Dt,up}=cabUp(T),at=T.prev===T.next,g=at?GOF[T.prev]:GOF[T.next],nx=at?null:up[0],xs=others(g,T.r);
 const tk=nx&&nx[2]?` · track ${esc(nx[2])}`:'',list=up.slice(at?0:1,at?6:7);
 const h=`<div class="sign"><small>${at?'Now at':'Next stop'}</small>${esc(gname(g))}</div>
 <p class="cab-m">${at?(up.length?'Doors open':'Last stop. Everyone off!'):`Arrives <em>${mins(nx?nx[1]:0)==='now'?'now':'in '+mins(nx[1])}</em>`}${tk}</p>
 ${xs.length?`<p class="cab-x">Transfer: ${xs.map(r=>badge(r,24)).join('')}</p>`:''}
 ${list.length?`<ol class="cab-up" aria-label="Coming up">${list.map(u=>`<li><i></i><span>${esc(gname(GOF[u[0]]))}</span><b>${mins(u[1])}</b></li>`).join('')}</ol>`:''}`;
 if(h!==CAB.info){CAB.info=h;$('#cabI').innerHTML=h}
 const s=$('#cabS');if(s)s.textContent=`${Dt.live?'Live':'Timetable'}${Dt.live&&LIVE.lag>60?' · may be late':''} · ${up.length?nStops(up.length)+' to go':'last stop'}`}
function cabEnd(){CAB.end=true;hush();say('This train finished its trip. Everyone off!');
 $('#cabI').innerHTML=`<div class="cab-end"><h2>This train finished its trip</h2><p>Everyone off! Pick another train to ride.</p><div class="row"><button class="btn go big" id="cabMore">Ride another train</button><button class="btn big" id="cabClose">Close</button></div></div>`;
 $('#cabMore').onclick=()=>{const r=CAB.rb;closeCab();show('quizv');renderCabPick(r)};$('#cabClose').onclick=closeCab}
function drawCab(T,at){const c=$('#cabcv');if(!c)return;CAB.rb=T.rb;const W=c.clientWidth,H=c.clientHeight,dpr=Math.min(2,devicePixelRatio||1);if(!W||!H)return;
 if(c.width!==Math.round(W*dpr)||c.height!==Math.round(H*dpr)){c.width=Math.round(W*dpr);c.height=Math.round(H*dpr)}
 const x=c.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);const vx=W/2,vy=H*.44,F=Math.min(W*.5,H*.62),Z0=.7;
 const P=(X,Y,Z)=>[vx+X*F/Z,vy+Y*F/Z];
 const poly=(pts,fill)=>{x.beginPath();pts.forEach((p,i)=>{const[a,b]=P(...p);i?x.lineTo(a,b):x.moveTo(a,b)});x.closePath();x.fillStyle=fill;x.fill()};
 const FL=1.6,CE=-2.3,WL=-2.6,FAR=70;
 x.fillStyle='#020306';x.fillRect(0,0,W,H);
 // platform: alongside when stopped; slides in from far away as the train slows for the next stop
 let pz=null;if(at)pz=Z0;else if(T.f>.62)pz=Z0+Math.pow((1-T.f)/.38,1.6)*55;
 const PE=1.85,PB=7.5,PT=.45,pEnd=pz==null?null:pz+80;
 // ceiling, left wall, floor
 poly([[WL,CE,Z0],[-WL,CE,Z0],[-WL,CE,FAR],[WL,CE,FAR]],'#151821');
 poly([[WL,CE,Z0],[WL,FL,Z0],[WL,FL,FAR],[WL,CE,FAR]],'#22252d');
 poly([[WL,FL,Z0],[2.6,FL,Z0],[2.6,FL,FAR],[WL,FL,FAR]],'#17181c');
 // right wall before the platform (or all the way when there is none)
 const rw=pz==null?FAR:Math.max(Z0,pz);if(rw>Z0)poly([[2.6,CE,Z0],[2.6,FL,Z0],[2.6,FL,rw],[2.6,CE,rw]],'#1d2028');
 if(pz!=null){const a=Math.max(Z0,pz),b=Math.min(FAR,pEnd);
  poly([[2.6,CE,a],[PB,CE,a],[PB,CE,b],[2.6,CE,b]],'#3a3d44');
  poly([[PB,CE,a],[PB,PT,a],[PB,PT,b],[PB,CE,b]],'#d9d2bd');
  poly([[PB,-1.25,a],[PB,-.85,a],[PB,-.85,b],[PB,-1.25,b]],lc(T.rb));
  poly([[PE,PT,a],[PB,PT,a],[PB,PT,b],[PE,PT,b]],'#7d8087');
  poly([[PE,PT,a],[PE+.38,PT,a],[PE+.38,PT,b],[PE,PT,b]],'#f2c200');
  poly([[PE,PT,a],[PE,FL,a],[PE,FL,b],[PE,PT,b]],'#2b2d33');
  for(let z=a+3;z<b;z+=6){poly([[3.3,PT,z],[3.55,PT,z],[3.55,CE,z],[3.3,CE,z]],'#2f4f8c');poly([[4.4,CE+.05,z-1.4],[5.2,CE+.05,z-1.4],[5.2,CE+.05,z+1.4],[4.4,CE+.05,z+1.4]],'#fffbe6')}
  const nm=gname(at?GOF[T.prev]:GOF[T.next]);
  for(const sz of[a+5,a+28]){if(sz>=b||sz>FAR)continue;const[x1,y1]=P(2.75,-1.95,sz),[x2,y2]=P(2.75,-1.35,sz),hh=y2-y1;if(hh<4)continue;
   x.font=`700 ${Math.max(6,hh*.62)}px TCSans,system-ui,sans-serif`;const tw=x.measureText(nm).width+hh*.8;x.fillStyle='#000';x.fillRect(x1-tw/2,y1,tw,hh);x.fillStyle='#fff';x.fillRect(x1-tw/2,y1,tw,Math.max(1,hh*.08));x.textAlign='center';x.fillText(nm,x1,y1+hh*.72);x.textAlign='start'}}
 x.fillStyle='#000';const[fx1,fy1]=P(WL,CE,FAR),[fx2,fy2]=P(2.6,FL,FAR);x.fillRect(fx1,fy1,fx2-fx1,fy2-fy1);
 // ties, rails, third rail (left side, away from the platform), wall lights, signals
 x.strokeStyle='#3b342c';for(let k=0;k<44;k++){const z=Z0+.2+k*.9-(CAB.off%.9);if(z>40)break;const[a1,b1]=P(-1.05,FL,z),[a2]=P(1.05,FL,z);x.lineWidth=Math.max(1,F/z*.14);x.beginPath();x.moveTo(a1,b1);x.lineTo(a2,b1);x.stroke()}
 for(const rx of[-.72,.72])poly([[rx-.045,FL-.06,Z0],[rx+.045,FL-.06,Z0],[rx+.045,FL-.06,FAR],[rx-.045,FL-.06,FAR]],'#aab3bd');
 poly([[-1.62,FL-.3,Z0],[-1.38,FL-.3,Z0],[-1.38,FL-.3,FAR],[-1.62,FL-.3,FAR]],'#5e5340');
 for(let k=0;k<12;k++){const z=Z0+1+k*7-(CAB.off%7);if(z>FAR)break;const r=Math.max(1,F/z*.1);for(const[lx,show]of[[WL+.05,1],[2.55,pz==null||z<pz]]){if(!show)continue;const[a,b]=P(lx,-1.1,z);x.fillStyle='#fff1c4';x.beginPath();x.arc(a,b,r,0,7);x.fill();x.fillStyle='#ffe9a033';x.beginPath();x.arc(a,b,r*3,0,7);x.fill()}}
 {const z=Z0+3+((40-(CAB.off%40))%40);if(z<FAR&&(pz==null||z<pz)){const[a,b]=P(2.3,.1,z),r=Math.max(1.5,F/z*.09);x.fillStyle='#0b0d10';x.fillRect(a-r*1.6,b-r*1.6,r*3.2,r*5.4);x.fillStyle=at?'#ff4b4b':'#2fe07c';x.beginPath();x.arc(a,b,r,0,7);x.fill()}}
 // the cab's front window
 x.strokeStyle='#0b0f1a';x.lineWidth=14;x.strokeRect(7,7,W-14,H-14);x.fillStyle=lc(T.rb);x.fillRect(0,0,W,5);
 const gl=x.createLinearGradient(0,0,W,H);gl.addColorStop(0,'#ffffff10');gl.addColorStop(.35,'#ffffff00');gl.addColorStop(.7,'#ffffff08');gl.addColorStop(1,'#ffffff00');x.fillStyle=gl;x.fillRect(0,0,W,H)}
function renderCabPick(r){const rs=ORDER.filter(x=>LINES[x]&&!['Z','SI'].includes(x));r=rs.includes(r)?r:rs.includes(me().team)?me().team:'A';
 const TT=trainsNow().filter(T=>T.rb===r).map(T=>{try{const{Dt,up}=cabUp(T);return{T,Dt,up}}catch(e){return null}}).filter(o=>o&&o.up.length>=3).sort((a,b)=>b.up.length-a.up.length).slice(0,6);
 $('#qz').innerHTML=`<div class="rtop"><button class="back" id="cpBack">‹ Games</button></div><div class="card"><div class="sh-h">${badge(r,48)}<div><h2>Cab ride</h2><p>Ride up front in a real train running right now.</p></div></div>
 <p class="fl">Pick a line</p><div class="lgrid sm" id="cpL">${rs.map(x=>`<button data-r="${x}" aria-pressed="${x===r}" aria-label="${esc(sayName(x))}">${badge(x,34)}</button>`).join('')}</div>
 <p class="fl">Pick a train</p><div class="dirs" id="cpT" style="margin-top:0">${TT.map(o=>`<button class="op" data-id="${esc(o.T.id)}">${badge(o.T.r,34)}<span class="ot"><b>to ${esc(o.Dt.dest)}</b><small>Next stop ${esc(gname(GOF[o.up[0][0]]))} · ${nStops(o.up.length)} to go</small></span></button>`).join('')||`<p class="pcn">No ${esc(sayName(r))} trains with a few stops left right now. Try another line.</p>`}</div></div>`;
 $('#cpBack').onclick=()=>renderGames();$('#cpL').onclick=e=>{const b=e.target.closest('button');if(b)renderCabPick(b.dataset.r)};
 $('#cpT').onclick=e=>{const b=e.target.closest('.op');if(b)openCab(b.dataset.id)}}

/* build your own line: tap stations on the real map */
const BCOL=[['#ffcf3a','#1b1b1b','Gold'],['#00b3a6','#1b1b1b','Teal'],['#ff4fd8','#1b1b1b','Pink'],['#41b6ff','#1b1b1b','Sky blue'],['#8ad53c','#1b1b1b','Green'],['#ff7a1a','#1b1b1b','Orange'],['#6a3fd8','#ffffff','Purple'],['#e9edf5','#1b1b1b','White']];
const BL={on:false,s:[],c:0,n:'T',edit:-1,msg:''};
const freeName=()=>['T','V','K','P','X','Y','U'].find(n=>!PROG.ml.some(l=>l.n===n))||'T';
const myBadge=(n,c,sz)=>`<span class="bd${n.length>1?' w':''}" style="--c:${BCOL[c][0]};--t:${BCOL[c][1]};--s:${sz}px">${esc(n)}</span>`;
const mlGroups=L=>L.s.map(id=>SIDX.get(id)).filter(v=>v!=null).map(v=>GOF[v]);
function miles(a,b){const R=3958.8,r=Math.PI/180,dl=(b.lat-a.lat)*r,dn=(b.lon-a.lon)*r,h=Math.sin(dl/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.sqrt(h))}
function buildStats(s){const bo=[],tx=new Set();let mi=0;
 s.forEach((g,k)=>{const st=ST[GROUPS[g].m[0]];if(st.boro&&!bo.includes(st.boro))bo.push(st.boro);for(const gi of CXG.get(GROUPS[g].cx)||[g])for(const r of GROUPS[gi].rs)tx.add(r);if(k)mi+=miles(ST[GROUPS[s[k-1]].m[0]],st)});
 return{n:s.length,tx:ORDER.filter(r=>tx.has(r)),bo:bo.map(b=>BORO[b]||b),mi}}
function startBuild(i){const L=i!=null?PROG.ml[i]:null;
 if(L){BL.s=mlGroups(L);BL.c=L.c;BL.n=L.n;BL.edit=i}else if(BL.edit>=0){BL.s=[];BL.c=0;BL.n=freeName();BL.edit=-1}else if(!BL.s.length)BL.n=freeName();
 BL.msg='';show('mapv');setStudy(false);setFilter(null);BL.on=true;$('#mapv').classList.add('building');$('#mtool').hidden=true;$('#spot').hidden=true;$('#hint').hidden=true;$('#fcard').hidden=true;
 MAP.focus={gs:new Set(BL.s)};renderBuild();if(BL.s.length>1)fitFocus(BL.s,$('#bcard').offsetHeight+30);else fitMap();dirty=true;hush();say('Tap stations to build your own line.')}
function endBuild(){BL.on=false;$('#mapv').classList.remove('building');MAP.focus=null;$('#bcard').hidden=true;$('#mtool').hidden=false;renderSpot();dirty=true}
function buildTap(x,y){let bs=null,bd=26;for(const p of MAP.stp){const d=Math.hypot(p[0]-x,p[1]-y);if(d<bd){bd=d;bs=p}}if(!bs)return;const g=bs[2];
 if(BL.s[BL.s.length-1]===g){BL.s.pop();BL.msg=`Took ${gname(g)} off.`}
 else if(BL.s.includes(g))BL.msg=`${gname(g)} is already on your line.`;
 else if(BL.s.length>=60)BL.msg='That’s 60 stops! Save your line.';
 else{BL.s.push(g);BL.msg='';hush();say(spoken(gname(g)))}
 MAP.focus={gs:new Set(BL.s)};renderBuild();dirty=true}
function renderBuild(){const el=$('#bcard'),S=buildStats(BL.s),n=BL.s.length;el.hidden=false;
 el.innerHTML=`<div class="bc-h"><span id="bPrev">${myBadge(BL.n||'?',BL.c,40)}</span><div class="bc-t"><b>${BL.edit>=0?'Your line':'Build your own line'}</b>${n?`<small>${esc(gname(BL.s[0]))+(n>1?' to '+esc(gname(BL.s[n-1])):'')}</small>`:''}</div><button class="ib" id="bX" aria-label="Done building">×</button></div>
 <p class="bc-s" aria-live="polite">${BL.msg?esc(BL.msg):n?`<b>${nStops(n)}</b>${n>1?` · <b>${S.mi.toFixed(1)} miles</b>`:''} · ${esc(S.bo.join(', '))}${n===1?'. Tap it again to take it off.':''}`:'Tap stations on the map to add stops.'}</p>
 ${S.tx.length?`<div class="bc-x"><span>Connects with</span>${S.tx.map(r=>badge(r,22)).join('')}</div>`:''}
 <div class="bc-e"><label for="bN">Name</label><input id="bN" class="inp" maxlength="2" value="${esc(BL.n)}" autocomplete="off" autocapitalize="characters" spellcheck="false"><div class="bcols" role="group" aria-label="Line color">${BCOL.map(([c,,l],k)=>`<button data-c="${k}" aria-pressed="${k===BL.c}" style="--c:${c}" aria-label="${l}"></button>`).join('')}</div></div>
 <div class="row"><button class="btn sm bc-sty" id="bSty" aria-expanded="${!!BL.sty}" aria-label="Name and color">Color</button><button class="btn sm" id="bU"${n?'':' disabled'}>Undo</button><button class="btn sm" id="bC"${n?'':' disabled'}>Clear</button><button class="btn sm go" id="bS"${n>=2?'':' disabled'}>Save</button></div>`;
 el.classList.toggle('sty',!!BL.sty);$('#bSty').onclick=()=>{BL.sty=!BL.sty;renderBuild()};
 $('#bX').onclick=()=>{hush();endBuild()};
 $('#bN').oninput=e=>{const v=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,2);if(e.target.value!==v)e.target.value=v;BL.n=v||'T';$('#bPrev').innerHTML=myBadge(BL.n,BL.c,40);dirty=true};
 el.querySelector('.bcols').onclick=e=>{const b=e.target.closest('button');if(!b)return;BL.c=+b.dataset.c;el.querySelectorAll('.bcols button').forEach(x=>x.setAttribute('aria-pressed',x===b));$('#bPrev').innerHTML=myBadge(BL.n,BL.c,40);dirty=true};
 $('#bU').onclick=()=>{BL.s.pop();BL.msg='';MAP.focus={gs:new Set(BL.s)};renderBuild();dirty=true};
 $('#bC').onclick=()=>{if($('#bC').dataset.arm!=='1'){$('#bC').dataset.arm='1';$('#bC').textContent='Tap again to clear';return}BL.s=[];BL.msg='';MAP.focus={gs:new Set()};renderBuild();dirty=true};
 $('#bS').onclick=()=>{if(BL.s.length<2)return;const L={n:BL.n||'T',c:BL.c,s:BL.s.map(g=>ST[GROUPS[g].m[0]].id)},isNew=!(BL.edit>=0&&PROG.ml[BL.edit]);
  if(!isNew)PROG.ml[BL.edit]=L;else{if(PROG.ml.length>=6){BL.msg='You have 6 lines. Remove one in My progress to save a new one.';renderBuild();return}PROG.ml.push(L);BL.edit=PROG.ml.length-1}
  const st=isNew&&PROG.bl<5;if(st)PROG.bl++;saveProg();yay();if(st){addStars(3);toast('Line saved! +3 ★')}else toast('Line saved!');BL.msg='Saved! Find it in My progress on the Games screen.';renderBuild()}}
function drawBuild(S,TX,TY,lw,top){const s=BL.s;if(!s.length)return;const[bg,fg]=BCOL[BL.c],pt=g=>{const st=ST[GROUPS[g].m[0]];return[wx(st)*S+TX,wy(st)*S+TY]};
 if(!top){if(s.length<2)return;cx.lineCap='round';cx.lineJoin='round';cx.beginPath();s.forEach((g,k)=>{const[x,y]=pt(g);k?cx.lineTo(x,y):cx.moveTo(x,y)});cx.strokeStyle='#fff';cx.lineWidth=lw*1.6+6;cx.stroke();cx.strokeStyle=bg;cx.lineWidth=lw*1.6+1;cx.stroke();return}
 const bs=28,nm=BL.n||'T';for(const g of s.length>1?[s[0],s[s.length-1]]:[s[0]]){const[x,y]=pt(g);const X=x-bs/2,Y=y-bs-12;cx.fillStyle='#fff';rr(X-2,Y-2,bs+4,bs+4,9);cx.fill();cx.fillStyle=bg;rr(X,Y,bs,bs,8);cx.fill();cx.fillStyle=fg;cx.font=`800 ${nm.length>1?13:17}px TCSans,system-ui,sans-serif`;cx.textAlign='center';cx.fillText(nm,x,Y+bs*.7);cx.textAlign='start'}}

/* dispatcher: keep the trains evenly spaced on a real line */
const DN=8,DROW=46,DTOT=10,DV=.45,DMIN=.75,DCROWD=12;
const DSP={on:false};
function renderDspPick(){const rs=ORDER.filter(r=>LINES[r]&&D.can[r]&&dspSeq(r).length>=DN);
 $('#qz').innerHTML=`<div class="rtop"><button class="back" id="dpBack">‹ Games</button></div><div class="card"><div class="sh-h">${signalSVG('go',52)}<div><h2>Dispatcher</h2><p>Hardest game · age 9+</p></div></div>
 <p class="pcn">You run a line from the control center. Send 10 trains and keep them spread out, so nobody waits too long and no train gets stuck behind another.</p>
 <p class="fl">Pick your line</p><div class="lgrid sm" id="dpL">${rs.map(r=>`<button data-r="${r}" aria-label="${esc(sayName(r))}">${badge(r,34)}</button>`).join('')}</div></div>`;
 $('#dpBack').onclick=()=>renderGames();$('#dpL').onclick=e=>{const b=e.target.closest('button');if(b)startDsp(b.dataset.r)}}
function dspSeq(r){const c=D.can[r]||{},pis=[...(c['1']||[]),...(c['0']||[])].sort((a,b)=>PAT[b].st.length-PAT[a].st.length);if(!pis.length)return[];const o=[];for(const g of gseq(pis[0]))if(o[o.length-1]!==g)o.push(g);return o}
function startDsp(r){const all=dspSeq(r),i=rnd(all.length-DN+1);
 Object.assign(DSP,{on:true,paused:false,done:false,r,seq:all.slice(i,i+DN),tr:[],wait:Array.from({length:DN},(_,k)=>k<DN-1?Math.random():0),lam:Array.from({length:DN},(_,k)=>k<DN-1?.4*(.7+Math.random()*.6):0),crowd:Array(DN).fill(false),sv:Array(DN).fill(false),sent:0,del:0,ce:0,be:0,slowIn:8+Math.random()*6,lt:0,shown:[]});
 renderDsp();cancelAnimationFrame(DSP.raf);DSP.raf=requestAnimationFrame(dspLoop);hush();say(`You're the dispatcher for the ${sayName(r)} train. Send ten trains. Keep them spread out. Tap a train to hold it at the next station.`)}
const PAUSE_SVG='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
function renderDsp(){const S=DSP,r=S.r;
 $('#qz').innerHTML=`<div class="rtop"><button class="back" id="dBack">‹ Games</button><span class="dots"></span><button class="back pz" id="dPause">${PAUSE_SVG}Pause</button></div>
 <div class="card"><div class="sh-h">${badge(r,44)}<div><h2>Dispatcher</h2><p>${esc(sayName(r))} trains to ${esc(gname(S.seq[DN-1]))}</p></div></div>
 <p class="pcn">Keep the trains spread out. Tap a train to hold it at the next station. Tap again to let it go.</p>
 <div class="row dsend"><button class="btn go big" id="dSend">Send a train</button></div><div class="dstat" id="dStat"></div>
 <div class="dsp" id="dsp" style="--lc:${lc(r)}">${S.seq.map((g,i)=>`<div class="drow${i===0?' first':''}${i===DN-1?' last':''}" id="dr${i}"><span class="trk"><span class="dot"></span></span><span class="nm">${esc(gname(g))}</span><span class="pax" id="px${i}"></span></div>`).join('')}<div class="dtr" id="dtr"></div></div></div>`;
 S.shown=[];S.tr.forEach(t=>t.el=null);
 $('#dBack').onclick=()=>{DSP.on=false;hush();renderGames()};
 $('#dPause').onclick=()=>{S.paused=!S.paused;$('#dPause').innerHTML=S.paused?'▶ Go':PAUSE_SVG+'Pause';say(S.paused?'Paused.':'')};
 $('#dSend').onclick=()=>{if(S.done||S.sent>=DTOT||S.tr.some(t=>t.p<DMIN))return;S.sent++;S.tr.push({k:S.sent,p:0,m:'dw',dw:1,hold:false,slow:0,blk:false,el:null});tone([[660,0,.12]],'triangle',.15);dspDraw()};
 $('#dtr').onclick=e=>{const b=e.target.closest('.tn');if(!b)return;const t=S.tr.find(x=>x.k===+b.dataset.k);if(!t)return;t.hold=!t.hold;tone([[t.hold?330:550,0,.12]],'triangle',.15);dspDraw()};
 dspDraw()}
function dspStep(dt){const S=DSP;
 const tail=S.sent>=DTOT?Math.min(DN,...S.tr.map(t=>t.p)):-1;for(let i=0;i<DN-1;i++){if(i<tail)continue;S.wait[i]+=S.lam[i]*dt;if(!S.crowd[i]&&S.sv[i]&&S.wait[i]>=DCROWD){S.crowd[i]=true;S.ce++;softBuzz()}else if(S.crowd[i]&&S.wait[i]<DCROWD-3)S.crowd[i]=false}
 S.slowIn-=dt;if(S.slowIn<=0){S.slowIn=9+Math.random()*8;const c=S.tr.filter(t=>t.m==='run'&&t.p>.5&&t.p<DN-1.5);if(c.length)pick(c).slow=3}
 const L=S.tr.slice().sort((a,b)=>b.p-a.p);
 L.forEach((t,ix)=>{const ah=ix?L[ix-1]:null;
  if(t.m==='dw'){const i=Math.round(t.p);S.sv[i]=true;if(i<DN-1&&S.wait[i]>0){t.dw+=S.wait[i]*.2;S.wait[i]=0}t.dw-=dt;if(t.dw<=0){if(i>=DN-1){t.m='out';S.del++;return}t.dw=0;if(!t.hold)t.m='run'}return}
  if(t.m!=='run')return;t.slow=Math.max(0,t.slow-dt);let np=t.p+DV*(t.slow>0?.35:1)*dt;
  if(ah&&ah.p-np<DMIN){np=Math.max(t.p,ah.p-DMIN);if(!t.blk){t.blk=true;S.be++}}else if(!ah||ah.p-np>DMIN+.25)t.blk=false;
  const ns=Math.floor(t.p+1e-6)+1;if(np>=ns){t.p=ns;t.m='dw';t.dw=1}else t.p=np});
 for(const t of S.tr)if(t.m==='out'&&t.el){t.el.remove();t.el=null}
 S.tr=S.tr.filter(t=>t.m!=='out')}
function dspDraw(){const S=DSP,box=$('#dtr');if(!box)return;const x=RT[S.r];
 for(const t of S.tr){if(!t.el||!t.el.isConnected){const b=document.createElement('button');b.className='tn dn';b.dataset.k=t.k;b.innerHTML=`<span class="cv" style="--c:#${x[1]};--t:#${x[2]}">${esc(x[0])}</span>`;box.appendChild(b);t.el=b}
  t.el.style.transform=`translate(0,${(t.p*DROW+DROW/2-22).toFixed(1)}px)`;t.el.classList.toggle('hold',t.hold);t.el.classList.toggle('slow',t.slow>0);
  const lab=`Train ${t.k}${t.hold?', holding. Tap to let it go':'. Tap to hold it at the next station'}`;if(t.el.getAttribute('aria-label')!==lab)t.el.setAttribute('aria-label',lab)}
 for(let i=0;i<DN;i++){const n=Math.floor(S.wait[i]),c=S.crowd[i],k=n+(c?'c':'');if(S.shown[i]===k)continue;S.shown[i]=k;const el=$('#px'+i);if(!el)continue;
  el.innerHTML=(n?'<i></i>'.repeat(Math.min(n,8))+(n>8?`+${n-8}`:''):'')+`<span class="vh">${i===DN-1?'Last stop':n+' waiting'}</span>`;$('#dr'+i).classList.toggle('crowd',c)}
 const st=`<span class="pill">Sent <b>${S.sent}/${DTOT}</b></span><span class="pill">Arrived <b>${S.del}</b></span><span class="pill">Bunched <b>${S.be}</b></span><span class="pill">Crowded <b>${S.ce}</b></span>`;const se=$('#dStat');if(se&&se.innerHTML!==st)se.innerHTML=st;
 const sb=$('#dSend');if(sb){const can=!S.done&&S.sent<DTOT&&!S.tr.some(t=>t.p<DMIN);sb.disabled=!can;const tx=S.sent>=DTOT?'All 10 trains sent':`Send train ${S.sent+1} of ${DTOT}`;if(sb.textContent!==tx)sb.textContent=tx}}
function dspLoop(ts){if(!DSP.on)return;DSP.raf=requestAnimationFrame(dspLoop);if(view!=='quizv'||!$('#dsp')){DSP.lt=0;return}
 const dt=DSP.lt?Math.min(.25,(ts-DSP.lt)/1000):0;DSP.lt=ts;if(DSP.paused||DSP.done)return;dspStep(dt);if(DSP.del>=DTOT)return dspEnd();dspDraw()}
function dspEnd(){const S=DSP;S.done=true;S.on=false;cancelAnimationFrame(S.raf);const pr=S.ce+S.be,st=pr<=2?3:pr<=5?2:1;PROG.dsp++;PROG.dspb=Math.max(PROG.dspb,st);addStars(st);yay();if(!calm())confetti();
 const msg=st===3?'Smooth service! The trains stayed spread out.':st===2?'Good dispatching! A few bumps along the way.':'All trains made it! Try holding trains to keep the gaps even.';
 $('#qz').innerHTML=`<div class="card sum">${signalSVG('go',80)}<h2>All 10 trains arrived!</h2><p class="big2">You earned <b class="gold">★ ${st}</b> star${st===1?'':'s'}</p><p class="dim">Bunched ${S.be} · Crowded ${S.ce}</p><p class="note2">${esc(msg)}</p>
 <p class="expl">When a train is late, more people are waiting for it, so it takes longer at each stop and gets even later. The train behind it catches up. Dispatchers hold the next train for a moment to keep the gaps even.</p>
 <div class="row" style="justify-content:center"><button class="btn go big" id="dAgain">Play again</button><button class="btn big" id="dLine">Pick another line</button><button class="btn big" id="dPick">Pick a game</button></div></div>`;
 $('#dAgain').onclick=()=>startDsp(S.r);$('#dLine').onclick=renderDspPick;$('#dPick').onclick=()=>renderGames();hush();say(`All ten trains arrived! You earned ${st} star${st===1?'':'s'}. ${msg}`)}

/* my lines and bonus card on the progress screen */
function myLinesHTML(){return PROG.ml.length?PROG.ml.map((L,i)=>{const gs=mlGroups(L);return `<div class="myl">${myBadge(L.n,L.c,40)}<span><b>${gs.length?esc(gname(gs[0]))+' to '+esc(gname(gs[gs.length-1])):'Line'}</b><small>${nStops(gs.length)}</small></span><button class="btn sm" data-ed="${i}">Open</button><button class="btn sm" data-rm="${i}">Remove</button></div>`}).join(''):'<p class="pcn">No lines yet. Tap Build a line on the Games screen.</p>'}

/* ---------- scooter party: tricks in a warehouse skate park, modeled on an indoor warehouse park in Baltimore ---------- */
// It takes skill: pop at the top of the jump, tap tricks in the air, finish them before landing.
// trick: key, name, air time it needs (s), points, how. Tricks unlock in this order.
const SKT=[['bar','Bar spin',.6,100,'Spin the handlebars all the way around'],['nof','No-footer',.6,150,'Both feet off the deck, then back on'],['can','Can-can',.7,150,'Swing one leg over to the side'],['whip','Tailwhip',.8,200,'Kick the deck all the way around'],['sup','Superman',.9,250,'Stretch out flat behind the bars'],['360','360',1,300,'Spin all the way around'],['flip','Backflip',1.4,500,'Flip all the way over backward']];
const SKZ=[['Small',1.3,.6,.8],['Medium',1.8,1,1.3],['Big',2.4,1.4,1.9]]; // jump: label, air time with a perfect pop (s), kicker height (m), extra height (m)
const SKB=Object.fromEntries(SKT.map(t=>[t[0],t]));
const SKRUNS=10,SKROLL=2.1,SKLAND=1.9,SKREPS=3,SKSTARS=[1000,3000,6000];
const SKPOP=[['perfect',.12,1,'Perfect pop!'],['good',.28,.8,'Good pop.']]; // timing window (s) around the lip, air factor
const SK={on:false};
// act the moment a finger touches (timing matters); the click that follows is ignored, so keyboard Enter still works
function skTap(el,fn){let pd=0;el.addEventListener('pointerdown',e=>{if(e.button)return;pd=Date.now();fn(e)});el.addEventListener('click',e=>{if(Date.now()-pd<700)return;fn(e)})}
function skName(q){if(!q.length)return 'Straight air';const k=q.join('+');return k==='whip+whip'?'Double whip':k==='whip+whip+whip'?'Triple whip':k==='bar+bar'?'Double bar spin':k==='bar+bar+bar'?'Triple bar spin':q.map(x=>SKB[x][1]).join(' + ')}
const SKICON='<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5.5" cy="18" r="2.5"/><circle cx="18.5" cy="18" r="2.5"/><path d="M5.5 18H16l1.6-13H15M15.5 5h5"/></svg>';
const skSizeOK=i=>i===0||PROG.skm.length>=(i===1?2:4);
const skNextI=()=>{const i=SKT.findIndex(t=>!PROG.skl.includes(t[0]));return i<0?null:i};
const skBlock=i=>SKT.slice(0,i).find(t=>!PROG.skm.includes(t[0]));
function skAvail(pit){const n=skNextI(),ok=new Set(PROG.skl);if(pit&&n!=null&&!skBlock(n))ok.add(SKT[n][0]);return SKT.map(t=>t[0]).filter(k=>ok.has(k))}
function skStatus(k){if(PROG.skm.includes(k))return 'Mastered';if(PROG.skl.includes(k))return 'Learned · land it on the ramp';const n=skNextI();
 if(n!=null&&SKT[n][0]===k){const b=skBlock(n);return b?`Locked · land ${b[1]} on the ramp first`:`Learning: ${PROG.skr[k]||0} of ${SKREPS} in the foam pit`}return 'Locked'}
function skHint(){if(SK.mode==='ramp')return PROG.skl.length?'Pop at the top of the jump, then tap your tricks in the air. Finish them before you land!':'Learn Bar spin in the foam pit first.';
 const n=skNextI();if(n==null)return 'You learned every trick! Show them off on the ramp.';const b=skBlock(n);
 return b?`Land ${b[1]} on the ramp to unlock ${SKT[n][1]}.`:`Learn ${SKT[n][1]}: land it ${SKREPS} times in the foam pit. Pop at the top, then tap ${SKT[n][1]} in the air.`}
function openSkate(){hush();const el=$('#skv');
 Object.assign(SK,{on:true,mode:PROG.skl.length?'ramp':'pit',size:0,ph:'ready',t:0,runs:0,score:0,top:0,lt:0,parts:[],pops:[],res:null,over:null,tricks:[],pop:null});
 el.innerHTML=`<div class="sk-top">${SKICON}<div class="ct"><h2 id="skH">Scooter Party</h2><p id="skS"></p></div><button class="ib" id="skSnd" aria-label="Sound ${SOUND?'off':'on'}">${SOUND?SPK_ON:SPK_OFF}</button><button class="ib" id="skX" aria-label="Leave the skate park">×</button></div>
 <div class="sk-win"><canvas id="skcv" role="img" aria-label="Side view of a warehouse skate park: a starting deck, a drop-in ramp, a jump, and the foam pit or the landing ramp"></canvas></div><div class="sk-pan" id="skP"></div>`;
 el.hidden=false;syncInert();$('#skX').onclick=closeSkate;
 el.onkeydown=e=>{if(e.key==='Escape')return closeSkate();if(SK.ph==='roll'&&(e.key===' '||e.key==='ArrowUp')){e.preventDefault();skPop()}else if(SK.ph==='air'&&/^[1-7]$/.test(e.key)){const k=skAvail(SK.runMode==='pit')[+e.key-1];if(k)skTrick(k)}};
 skTap($('#skcv'),()=>{if(SK.ph==='roll')skPop()});
 $('#skSnd').onclick=()=>{SOUND=!SOUND;store.set('tc-sound',SOUND);if(!SOUND)hush();const b=$('#skSnd');b.innerHTML=SOUND?SPK_ON:SPK_OFF;b.setAttribute('aria-label','Sound '+(SOUND?'off':'on'))};
 skPanel();$('#skX').focus();cancelAnimationFrame(SK.raf);SK.raf=requestAnimationFrame(skLoop);
 say(PROG.skl.length?'Welcome back to the scooter party! Pop at the top of the jump, then do your tricks.':'Welcome to the scooter party! Learn bar spin in the foam pit first. Tap pop at the top of the jump, then tap bar spin in the air.')}
function closeSkate(){SK.on=false;cancelAnimationFrame(SK.raf);$('#skv').hidden=true;syncInert();$('#skv').innerHTML='';hush();if($('#qz .tiles'))renderGames()}
function skPanel(){const P=$('#skP');if(!P)return;const pit=SK.mode==='pit',ph=SK.ph;
 $('#skS').textContent=pit&&ph==='ready'||SK.runMode==='pit'&&ph!=='ready'?'Foam pit practice':`Ramp · run ${Math.min(SK.runs+(ph!=='ready'?1:0),SKRUNS)} of ${SKRUNS} · ${SK.score.toLocaleString()} points`;
 P.onclick=null;
 if(SK.over!=null){const st=SK.over;
  P.innerHTML=st?`<div class="sk-sum"><h2>Skate Party Award!</h2>${goldCard(true)}<p class="big2">Happy 7th, Rory!</p><p class="big2"><b class="gold">${SK.score.toLocaleString()}</b> points · ★ ${st}${SK.newAward?' · +7 ★ award':''}</p><p class="dim">Best trick: ${esc(SK.top?SK.topN:'none yet')}${PROG.skb===SK.score?' · New best party!':''}</p>
  <div class="row" style="justify-content:center"><button class="btn go big" id="skNew">New party</button><button class="btn big" id="skBack">Back to Games</button></div></div>`
  :`<div class="sk-sum"><h2>Party’s over</h2><p class="big2"><b class="gold">${SK.score.toLocaleString()}</b> points · no stars this time</p><p class="note2">You need ${SKSTARS[0].toLocaleString()} points for a star. Practice in the foam pit, pop right at the top, and land more tricks.</p>
  <div class="row" style="justify-content:center"><button class="btn go big" id="skNew">Try again</button><button class="btn big" id="skPit">Foam pit</button><button class="btn big" id="skBack">Back to Games</button></div></div>`;
  $('#skNew').onclick=()=>{Object.assign(SK,{runs:0,score:0,top:0,over:null,res:null,ph:'ready',t:0,mode:'ramp'});skPanel()};$('#skBack').onclick=closeSkate;
  const sp=$('#skPit');if(sp)sp.onclick=()=>{Object.assign(SK,{runs:0,score:0,top:0,over:null,res:null,ph:'ready',t:0,mode:'pit'});skPanel()};return}
 if(ph==='roll'){P.innerHTML=`<p class="sk-tip">Tap POP right at the top of the jump!</p><div class="sk-meter" aria-hidden="true"><i class="zg"></i><i class="zp"></i><i class="mk" id="skMk"></i></div><button class="btn go big sk-pop" id="skPop">POP!</button>`;skTap($('#skPop'),skPop);return}
 if(ph==='air'||ph==='land'){const av=skAvail(SK.runMode==='pit');
  P.innerHTML=`<p class="sk-tip" id="skTip">${esc(SK.pop?SK.pop.msg:'')}${ph==='air'&&av.length?' Tap a trick!':''}</p><div class="sk-tr big">${av.map((k,i)=>`<button data-k="${k}"${ph==='land'?' disabled':''}><b>${SKB[k][1]}</b><small>key ${i+1}</small></button>`).join('')||'<span class="dim">No tricks yet. Learn Bar spin in the foam pit.</span>'}</div><p class="sk-msg" id="skMsg" aria-live="polite">${SK.res?esc(SK.res.msg):''}</p>`;
  P.querySelectorAll('button[data-k]').forEach(b=>skTap(b,()=>{if(!b.disabled)skTrick(b.dataset.k)}));return}
 P.innerHTML=`<div class="sk-row"><div class="seg" role="group" aria-label="Where to land">${[['pit','Foam pit'],['ramp','Ramp']].map(([m,l])=>`<button data-m="${m}" aria-pressed="${SK.mode===m}">${l}</button>`).join('')}</div><div class="seg" role="group" aria-label="Jump size">${SKZ.map((z,i)=>skSizeOK(i)?`<button data-z="${i}" aria-pressed="${SK.size===i}">${z[0]}</button>`:`<button data-z="${i}" aria-disabled="true" class="lk" aria-label="${z[0]}: locked. Master ${i===1?2:4} tricks to unlock">${z[0]} <span aria-hidden="true">· locked</span></button>`).join('')}</div></div>
 <p class="sk-msg" id="skMsg" aria-live="polite">${esc(SK.res?SK.res.msg:skHint())}</p>
 <div class="row sk-go"><button class="btn go big" id="skGo">${SK.ran?'Drop in again':'Drop in!'}</button></div>
 <div class="sk-list">${SKT.map(([k,n,,pts])=>{const m=PROG.skm.includes(k),l=PROG.skl.includes(k),cur=!l&&skAvail(true).includes(k);return `<button class="sk-it${m?' m':l?' l':cur?' cur':''}" data-info="${k}"><b>${n}${l?` <span class="pts">${pts}</span>`:''}</b><small>${esc(skStatus(k))}</small></button>`}).join('')}</div>`;
 P.onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.dataset.info){skInfo(b.dataset.info);return}
  if(b.dataset.z&&!skSizeOK(+b.dataset.z)){const i=+b.dataset.z,need=i===1?2:4,m=`The ${SKZ[i][0].toLowerCase()} jump opens when you master ${need} tricks. You have mastered ${PROG.skm.length}.`;SK.res={msg:m};skPanel();hush();say(m);return}
  if(b.dataset.m){SK.mode=b.dataset.m;SK.res=null;skPanel();return}
  if(b.dataset.z){SK.size=+b.dataset.z;skPanel();return}
  if(b.id==='skGo')skGo()}}
function skInfo(k){const[,n,d,pts,how]=SKB[k],st=skStatus(k),n0=skNextI(),cur=!PROG.skl.includes(k)&&skAvail(true).includes(k);let m;
 if(PROG.skm.includes(k))m=`${n}: ${how}. You mastered it! It scores ${pts} points on the ramp.`;
 else if(PROG.skl.includes(k))m=`${n}: ${how}. You learned it. Now land it on the ramp to master it.`;
 else if(cur){m=`${n}: ${how}. Learn it in the foam pit: ${PROG.skr[k]||0} of ${SKREPS} clean landings. Pop at the top, then tap ${n} in the air.`;if(SK.mode!=='pit')SK.mode='pit'}
 else{const b=n0!=null?skBlock(n0):null;m=`${n}: ${how}. It’s locked. `+(n0!=null&&SKT[n0][0]!==k?`Learn ${SKT[n0][1]} first.`:b?`Land ${b[1]} on the ramp first.`:'')}
 SK.res={msg:m};skPanel();hush();say(m)}
function skGo(){if(SK.ph!=='ready'||SK.over!=null)return;if(!skSizeOK(SK.size))SK.size=0;Object.assign(SK,{ran:true,ph:'roll',t:0,res:null,parts:[],pops:[],tricks:[],pop:null,runMode:SK.mode,runSize:SK.size,fit:true,short:false});skPanel();hush();say('Drop in!');tone([[392,0,.12],[523,.1,.16]],'triangle',.18);const b=$('#skPop');if(b)b.focus()}
function skPop(){if(SK.ph!=='roll'||SK.pop)return;const e=Math.abs(SK.t-SKROLL),w=SKPOP.find(p=>e<=p[1]);
 SK.pop=w?{q:w[0],f:w[2],msg:w[3]}:{q:'early',f:.5,msg:'Too early! Wait for the top of the jump.'};
 const b=$('#skPop');if(b){b.disabled=true;b.textContent=SK.pop.q==='early'?'Too early!':SK.pop.q==='perfect'?'Perfect!':'Good!'}
 tone(SK.pop.q==='perfect'?[[660,0,.08],[990,.06,.14]]:SK.pop.q==='good'?[[560,0,.12]]:[[220,0,.15]],'triangle',.18)}
function skTrick(k){if(SK.ph!=='air'||!skAvail(SK.runMode==='pit').includes(k))return;const tip=$('#skTip'),L=SK.tricks[SK.tricks.length-1];if(SK.tricks.length>=3){if(tip)tip.textContent='Three tricks is the most in one jump!';return}if(L&&SK.t<L.t0+SKB[L.k][2]){if(tip)tip.textContent=`Finish the ${SKB[L.k][1]} first!`;return}
 SK.tricks.push({k,t0:SK.t});tone([[700,0,.08]],'triangle',.12);if(SOUND){hush();say(SKB[k][1]+'!')}}
function skCourse(){const live=SK.ph==='roll'||SK.ph==='air'||SK.ph==='land',sz=live?SK.runSize:SK.size,z=SKZ[sz],hk=z[2],Lk=1.5*hk+.7,Lx=6+Lk,pit=(live?SK.runMode:SK.mode)==='pit',f=live&&SK.pop?SK.pop.f:1;
 const C={hk,Lk,Lx,Ly:hk,A:z[1]*f,H:z[3]*f,pit};
 if(pit){C.p0=Lx+.35;C.p1=Lx+8.5;C.Px=Lx+(2.6+sz*1.3)*f;C.Py=-.2;C.end=C.p1+5}
 else{C.top=Lx+1.2+sz*.8;C.len=2*hk+1.4;C.lend=C.top+C.len;C.end=C.lend+8;const ideal=C.top+C.len*.42;C.Px=Lx+(ideal-Lx)*f;C.Py=skY(C,C.Px)}
 return C}
const skY=(C,x)=>x<0?2.4:x<3.2?2.4*(1-x/3.2)**2:x<6?0:x<C.Lx?C.hk*((x-6)/C.Lk)**2:C.pit?0:x<C.top?C.hk:x<C.lend?C.hk*(1-(x-C.top)/C.len):0;
const skSlope=(C,x)=>{const e=.02;return Math.atan2(skY(C,x+e)-skY(C,x-e),2*e)};
function skStep(dt){if(!dt)return;SK.t+=dt;const C=skCourse();
 for(const p of SK.parts){p.vy-=9*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.r+=p.vr*dt;if(p.y<-.15&&p.vy<0){p.y=-.15;p.vy*=-.3;p.vx*=.6}}
 SK.pops=SK.pops.filter(p=>(p.t+=dt)<1.4);
 if(SK.ph==='roll'){const mk=$('#skMk');if(mk)mk.style.left=Math.min(100,SK.t/(SKROLL+.5)*100).toFixed(1)+'%';
  if(SK.t>=SKROLL+(SK.pop?0:SKPOP[0][1])){if(!SK.pop)SK.pop={q:'miss',f:.5,msg:'No pop! Tap POP at the top of the jump.'};SK.ph='air';SK.t=Math.max(0,SK.t-SKROLL);tone([[300,0,.08],[600,.05,.12]],'square',.06);skPanel()}}
 else if(SK.ph==='air'){SK.tricks.forEach(tr=>{if(!tr.done&&SK.t>=tr.t0+SKB[tr.k][2]){tr.done=1;SK.pops.push({txt:SKB[tr.k][1]+'!',t:0})}});
  if(SK.t>=C.A){SK.ph='land';SK.t=0;skLanded(C)}}
 else if(SK.ph==='land'&&SK.t>=SKLAND){SK.ph='ready';SK.t=0;if(SK.res&&SK.res.end)skEnd();skPanel();const g=$('#skGo')||$('#skNew');if(g)g.focus()}}
function skLanded(C){const A=C.A,done=SK.tricks.filter(t=>t.t0+SKB[t.k][2]<=A).map(t=>t.k),open=SK.tricks.find(t=>t.t0+SKB[t.k][2]>A),pit=C.pit;let msg,gain=0;
 SK.fit=!open;SK.short=!pit&&C.Px<C.top;
 if(pit){for(let i=0;i<26;i++)SK.parts.push({x:C.Px+(Math.random()-.5)*1.4,y:-.15,vx:(Math.random()-.3)*3,vy:2+Math.random()*4,r:Math.random()*6,vr:(Math.random()-.5)*12,c:pick(['#ffcf3a','#41b6ff','#ff4fd8','#8ad53c','#ffffff','#ff7a1a'])});tone([[140,0,.25]],'triangle',.2);
  if(open)msg=`Splash! The ${SKB[open.k][1]} wasn’t finished before you landed. Tap it sooner, or pop higher.`;
  else if(!done.length)msg=SK.pop.q==='perfect'||SK.pop.q==='good'?`${SK.pop.msg} Now tap a trick while you’re in the air!`:SK.pop.msg;
  else{const n=skNextI(),k=n!=null?SKT[n][0]:null;let learned=false,reps=0;
   if(k&&done.includes(k)&&skAvail(true).includes(k)){reps=PROG.skr[k]=Math.min(SKREPS,(PROG.skr[k]||0)+1);if(reps>=SKREPS){PROG.skl.push(k);learned=true;gain=1}}
   if(learned){addStars(1);yay();msg=`You learned ${SKB[k][1]}! +1 ★ Now land it on the ramp to master it.`}
   else if(reps){saveProg();chime();msg=`Clean ${SKB[k][1]}! ${reps} of ${SKREPS}. ${SKREPS-reps} more to learn it.`}
   else{chime();msg=`Nice ${skName(done)}! Practice is good. Ready for the ramp?`}}}
 else{SK.runs++;
  if(open){softBuzz();msg=`Bail! The ${SKB[open.k][1]} wasn’t finished when you landed. No points this run.`}
  else if(SK.short){softBuzz();msg=`Came up short on the table. ${SK.pop.q==='early'?'You popped too early.':'Pop right at the top of the jump!'} No points.`}
  else{const perfect=SK.pop.q==='perfect',base=done.length?done.reduce((a,k)=>a+SKB[k][3],0)*done.length:50,p=Math.round(base*(perfect?1.5:1));SK.score+=p;if(p>SK.top){SK.top=p;SK.topN=skName(done)}SK.pops.push({txt:'+'+p,t:0,big:1});yay();if(done.length>1&&!calm())confetti();
   const nm=[...new Set(done)].filter(k=>!PROG.skm.includes(k));nm.forEach(k=>PROG.skm.push(k));gain=nm.length;if(gain)addStars(gain);else saveProg();
   const n=skNextI();msg=`Landed it! ${skName(done)}${done.length>1?` · combo ×${done.length}`:''}${perfect?' · perfect pop ×1.5':''}: +${p} points.`+(gain?` You mastered ${listT(nm.map(k=>SKB[k][1]))}! +${gain} ★`+(n!=null&&!skBlock(n)?` ${SKT[n][1]} is unlocked in the foam pit.`:''):'')+([2,4].includes(PROG.skm.length)&&gain?` The ${PROG.skm.length===2?'medium':'big'} jump is open!`:'');
   tone([[180,0,.12]],'triangle',.2)}}
 SK.res={msg,end:!pit&&SK.runs>=SKRUNS};hush();say(msg);skPanel()}
function skEnd(){const st=SKSTARS.filter(v=>SK.score>=v).length;SK.over=st;SK.newAward=st>0&&!PROG.bday;if(SK.newAward)PROG.bday=true;PROG.skp=(PROG.skp||0)+1;PROG.skb=Math.max(PROG.skb,SK.score);
 if(st){addStars(st+(SK.newAward?7:0));yay();if(!calm())confetti(GOLDS);say(`Skate party award! Happy seventh, Rory! You scored ${SK.score} points and earned ${st} star${st>1?'s':''}.`+(SK.newAward?' The award adds 7 more stars.':''))}
 else{saveProg();say(`Party's over. ${SK.score} points. You need ${SKSTARS[0]} points for a star. Practice and try again!`)}}
// pose of the rider at this moment
function skPose(){const P={cr:0,lift:0,nof:0,can:0,sup:0,hands:0,bar:0,whip:0,turn:0,rot:0,run:0,off:0};
 if(SK.ph==='roll')P.cr=SK.t>SKROLL-.5?.6*Math.sin(Math.PI*Math.min(1,(SK.t-(SKROLL-.5))/.5)):.15;
 if(SK.ph==='air'||SK.ph==='land'&&!SK.fit){const T=SK.ph==='air'?SK.t:skCourse().A;for(const tr of SK.tricks){const k=tr.k,d=SKB[k][2];if(T>=tr.t0&&T<tr.t0+d){const p=(T-tr.t0)/d,s=Math.sin(Math.PI*p);
   if(k==='bar'){P.bar=p;P.hands=s}else if(k==='nof')P.nof=s;else if(k==='can')P.can=s;else if(k==='whip'){P.whip=p;P.lift=s}else if(k==='sup')P.sup=s;else if(k==='360')P.turn=p;else if(k==='flip'){P.rot=p;P.cr=.45*s}}}}
 if(SK.ph==='land'){if(SK.fit||SK.runMode==='pit')P.cr=Math.max(P.cr,.5*Math.max(0,1-SK.t/.45));else{P.off=1;P.run=SK.t}}
 return P}
function skRiderAt(C){// returns x, y, angle (radians, nose up positive)
 if(SK.ph==='roll'){const u=Math.min(1,SK.t/SKROLL),x=-1.2+(C.Lx+1.2)*u**1.7;return[x,skY(C,x),skSlope(C,x)]}
 if(SK.ph==='air'){const t=Math.min(1,SK.t/C.A),x=C.Lx+(C.Px-C.Lx)*t,y=C.Ly+(C.Py-C.Ly)*t+4*C.H*t*(1-t),sl=((C.Py-C.Ly)+4*C.H*(1-2*t))/(C.Px-C.Lx);return[x,y,Math.atan(sl)*.55]}
 if(SK.ph==='land'){const k=Math.min(1,SK.t/SKLAND),e=1-(1-k)**2;
  if(C.pit){const x=C.Px+.7*e;return[x,-.2-.55*Math.min(1,SK.t/.5),0]}
  const x=C.Px+(SK.fit?5.5:3)*e;return[x,skY(C,x),SK.fit?skSlope(C,x):0]}
 return[-1.2,2.4,0]}
// seeded decorations
function skRng(s){return()=>(s=(s*16807)%2147483647)/2147483647}
function skDraw(){const c=$('#skcv');if(!c)return;const W=c.clientWidth,H=c.clientHeight,dpr=Math.min(2,devicePixelRatio||1);if(!W||!H)return;
 if(c.width!==Math.round(W*dpr)||c.height!==Math.round(H*dpr)){c.width=Math.round(W*dpr);c.height=Math.round(H*dpr)}
 const x=c.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);const C=skCourse(),S=Math.min(W/10,H*.8/5.8),FY=H*.8,vis=W/S;
 const[rx,ry,ra]=skRiderAt(C);let cam=rx-vis*.36;cam=Math.max(-3.2,Math.min(C.end-vis+1,cam));SK.cam=cam;
 const X=(wx,f=1)=>(wx-cam*f)*S,Y=wy=>FY-wy*S,now=performance.now()/1000;
 // warehouse wall and ceiling (slower, so it feels far away)
 const bg=x.createLinearGradient(0,0,0,FY);bg.addColorStop(0,'#141a30');bg.addColorStop(1,'#2a3048');x.fillStyle=bg;x.fillRect(0,0,W,FY);
 x.strokeStyle='#ffffff0d';x.lineWidth=1;for(let wy=.4;wy<5.6;wy+=.4){x.beginPath();x.moveTo(0,Y(wy));x.lineTo(W,Y(wy));x.stroke()}
 const f=.5,b0=cam*f-4;
 for(let k=Math.floor(b0/3)*3;k<b0+vis+6;k+=3){const a=X(k,f),w=2*S;x.fillStyle='#31477a';x.fillRect(a,Y(5.2),w,.7*S);x.fillStyle='#5f7fbf55';x.fillRect(a+2,Y(5.2)+2,w-4,.7*S*.45);x.fillStyle='#141a30';for(let m=1;m<4;m++)x.fillRect(a+w*m/4-1,Y(5.2),2,.7*S)}
 x.strokeStyle='#4b5675';x.lineWidth=Math.max(1,S*.05);x.beginPath();for(let k=Math.floor(b0/1.5)*1.5;k<b0+vis+4;k+=1.5){x.moveTo(X(k,f),Y(5.6));x.lineTo(X(k+.75,f),Y(6.1));x.lineTo(X(k+1.5,f),Y(5.6))}x.stroke();
 {const r=skRng(7);for(let i=0;i<220;i++){const wx=r()*60-6,wy=5.35+r()*.8,a=X(wx,f);if(a<-10||a>W+10){r();continue}x.fillStyle=['#ff4fd8','#41b6ff','#ffcf3a','#8ad53c','#ff7a1a'][Math.floor(r()*5)]+'aa';x.beginPath();x.arc(a,Y(wy),S*(.03+r()*.05),0,7);x.fill()}}
 for(let k=Math.floor(b0/8)*8;k<b0+vis+9;k+=8){const a=X(k,f);x.fillStyle='#38435f';x.fillRect(a-S*.12,0,S*.24,FY);x.fillStyle='#4a5677';x.fillRect(a-S*.2,0,S*.06,FY);x.fillRect(a+S*.14,0,S*.06,FY)}
 // background ramps: pyramid moguls, the vert ramp, a mini ramp
 x.fillStyle='#3f3428';for(const k of[9,10.6,12.2]){x.beginPath();x.moveTo(X(k,f),Y(0));x.lineTo(X(k+.8,f),Y(.8));x.lineTo(X(k+1.6,f),Y(0));x.fill()}
 {const v=19;x.fillStyle='#46392a';x.fillRect(X(v,f),Y(3.4),7*S,3.4*S);
  x.fillStyle='#2a3048';x.beginPath();x.moveTo(X(v+.3,f),Y(3.4));for(let i=0;i<=24;i++){const a=Math.PI*i/24;x.lineTo(X(v+3.5-3.2*Math.cos(a),f),Y(3.4-3.1*Math.sin(a)))}x.lineTo(X(v+6.7,f),Y(3.4));x.closePath();x.fill();
  x.fillStyle='#9aa3b5';x.fillRect(X(v,f),Y(3.45),.35*S,.08*S);x.fillRect(X(v+6.65,f),Y(3.45),.35*S,.08*S)}
 x.fillStyle='#46392a';{const m=30;x.beginPath();x.moveTo(X(m,f),Y(1.2));x.quadraticCurveTo(X(m+1,f),Y(0),X(m+2.5,f),Y(0));x.quadraticCurveTo(X(m+4,f),Y(0),X(m+5,f),Y(1.2));x.lineTo(X(m+5,f),Y(0));x.lineTo(X(m,f),Y(0));x.closePath();x.fill()}
 // party: banner, DJ booth, string lights, balloons
 {const a=X(1.5,f),w=7*S;x.fillStyle='#ffcf3a';x.fillRect(a,Y(3.55),w,.65*S);x.fillStyle='#b07400';x.beginPath();x.moveTo(a,Y(3.55));x.lineTo(a-.4*S,Y(3.22));x.lineTo(a,Y(2.9));x.fill();x.beginPath();x.moveTo(a+w,Y(3.55));x.lineTo(a+w+.4*S,Y(3.22));x.lineTo(a+w,Y(2.9));x.fill();
  x.fillStyle='#1b1b1b';x.font=`800 italic ${Math.round(S*.42)}px TCDisplay,TCSans,system-ui,sans-serif`;x.textAlign='center';x.fillText('RORY’S SCOOTER PARTY',a+w/2,Y(3.07));x.textAlign='start'}
 {const d=X(14.5,f);x.fillStyle='#222839';x.fillRect(d,Y(1.1),2.4*S,1.1*S);x.fillStyle='#0d1020';for(const o of[-.9,2.5]){x.fillRect(d+o*S,Y(1.9),.8*S,1.9*S);x.fillStyle='#2f3650';x.beginPath();x.arc(d+(o+.4)*S,Y(1.35),.28*S,0,7);x.arc(d+(o+.4)*S,Y(.6),.22*S,0,7);x.fill();x.fillStyle='#0d1020'}
  x.fillStyle='#ffffffcc';x.font=`700 ${Math.round(S*.26)}px TCSans,system-ui,sans-serif`;x.textAlign='center';x.fillText('DJ',d+1.2*S,Y(.55));x.textAlign='start';
  for(let i=0;i<5;i++){x.fillStyle=['#ff4fd8','#41b6ff','#ffcf3a','#8ad53c','#ff7a1a'][(i+Math.floor(now*2))%5];x.fillRect(d+(.2+i*.42)*S,Y(1.05),.3*S,.12*S)}}
 x.lineWidth=1;for(let k=Math.floor(b0/8)*8;k<b0+vis+9;k+=8){const a=X(k,f),b=X(k+8,f);x.strokeStyle='#ffffff40';x.beginPath();x.moveTo(a,Y(4.7));x.quadraticCurveTo((a+b)/2,Y(3.95),b,Y(4.7));x.stroke();
  for(let i=1;i<16;i++){const u=i/16,px=a+(b-a)*u,py=(1-u)**2*Y(4.7)+2*u*(1-u)*Y(3.95)+u*u*Y(4.7);const on=calm()||((i+Math.floor(now*3))%4)!==0;x.fillStyle=on?['#ffcf3a','#ff4fd8','#41b6ff','#8ad53c'][i%4]:'#555';x.beginPath();x.arc(px,py+3,Math.max(2,S*.06),0,7);x.fill()}}
 for(const[bx,by,bc]of[[.5,2.5,'#ff4fd8'],[.85,2.75,'#ffcf3a'],[1.15,2.4,'#41b6ff'],[9.1,2.55,'#ffcf3a'],[9.45,2.8,'#8ad53c']]){const a=X(bx,f),bb=Y(by)+(calm()?0:Math.sin(now*1.5+bx)*2);x.strokeStyle='#ffffff66';x.beginPath();x.moveTo(a,bb+.25*S);x.lineTo(a+3,bb+.9*S);x.stroke();x.fillStyle=bc;x.beginPath();x.ellipse(a,bb,.2*S,.25*S,0,0,7);x.fill();x.fillStyle='#ffffff55';x.beginPath();x.arc(a-.07*S,bb-.08*S,.05*S,0,7);x.fill()}
 x.fillStyle='#ffffff1c';x.font=`800 italic ${Math.round(S*.62)}px TCDisplay,TCSans,system-ui,sans-serif`;x.fillText('CANTON · BALTIMORE',X(8.4,f),Y(1.75));
 // floor
 x.fillStyle='#565a68';x.fillRect(0,FY,W,H-FY);x.strokeStyle='#4a4e5b';x.lineWidth=1;for(let k=Math.floor(cam/3)*3;k<cam+vis+3;k+=3){x.beginPath();x.moveTo(X(k),FY);x.lineTo(X(k)-12,H);x.stroke()}
 // course: deck, drop-in, kicker, then the foam pit or the landing ramp
 const WOOD='#c99a5b',SIDE='#8a6436',EDGE='#5e4120',poly=pts=>{x.beginPath();pts.forEach(([a,b],i)=>i?x.lineTo(X(a),Y(b)):x.moveTo(X(a),Y(b)));x.closePath()};
 const surf=(a,b,fn,n=24)=>{const p=[];for(let i=0;i<=n;i++){const wx=a+(b-a)*i/n;p.push([wx,fn(wx)])}return p};
 poly([[-6,2.4],[0,2.4],[0,0],[-6,0]]);x.fillStyle=SIDE;x.fill();x.fillStyle=WOOD;x.fillRect(X(-6),Y(2.4),6*S,.1*S);
 x.strokeStyle='#ffffff10';for(let k=-5.5;k<0;k+=1.2){x.beginPath();x.moveTo(X(k),Y(2.3));x.lineTo(X(k),Y(0));x.stroke()}
 poly([...surf(0,3.2,w=>skY(C,w)),[3.2,0],[0,0]]);x.fillStyle=SIDE;x.fill();x.strokeStyle=WOOD;x.lineWidth=Math.max(2,S*.09);x.beginPath();surf(0,3.2,w=>skY(C,w)).forEach(([a,b],i)=>i?x.lineTo(X(a),Y(b)):x.moveTo(X(a),Y(b)));x.stroke();
 x.fillStyle='#b8c0cf';x.fillRect(X(-.08),Y(2.48),.16*S,.12*S);
 if(C.pit){poly([...surf(6,C.Lx,w=>skY(C,w)),[C.Lx,0]]);x.fillStyle=SIDE;x.fill();x.strokeStyle=WOOD;x.beginPath();surf(6,C.Lx,w=>skY(C,w)).forEach(([a,b],i)=>i?x.lineTo(X(a),Y(b)):x.moveTo(X(a),Y(b)));x.stroke();
  x.fillStyle='#1f3c8f';x.fillRect(X(C.p0)-.3*S,Y(.3),.3*S,H);x.fillRect(X(C.p1),Y(.3),.3*S,H);x.fillStyle='#2f56c4';x.fillRect(X(C.p0)-.3*S,Y(.3),.3*S,.08*S);x.fillRect(X(C.p1),Y(.3),.3*S,.08*S);
  const r=skRng(11),cs=['#ffcf3a','#41b6ff','#ff4fd8','#8ad53c','#ffffff','#ff7a1a'],q=.36;for(let wx=C.p0;wx<C.p1-.05;wx+=q)for(let wy=-.15;wy>-1.6;wy-=q){const j=(r()-.5)*.08;x.fillStyle=cs[Math.floor(r()*6)];x.save();x.translate(X(wx+q/2),Y(wy-q/2));x.rotate(j*4);x.fillRect(-q*S/2+1,-q*S/2+1,q*S-2,q*S-2);x.restore()}
  x.fillStyle='#ffffffcc';x.font=`800 ${Math.round(S*.3)}px TCSans,system-ui,sans-serif`;x.fillText('FOAM PIT',X(C.p0+.2),Y(.55))}
 else{const top=surf(6,C.Lx,w=>skY(C,w)).concat([[C.top,C.hk]],surf(C.top,C.lend,w=>skY(C,w),12));poly([...top,[C.lend,0],[6,0]]);x.fillStyle=SIDE;x.fill();x.strokeStyle=WOOD;x.beginPath();top.forEach(([a,b],i)=>i?x.lineTo(X(a),Y(b)):x.moveTo(X(a),Y(b)));x.stroke();
  x.strokeStyle='#ffffff14';x.lineWidth=1;for(let k=6.6;k<C.lend-.3;k+=1.2){x.beginPath();x.moveTo(X(k),Y(Math.max(0,skY(C,k)-.08)));x.lineTo(X(k),Y(0));x.stroke()}
  const q0=C.end-2.6;poly([...surf(q0,C.end,w=>2.4*((w-q0)/2.6)**2),[C.end,0]]);x.fillStyle=SIDE;x.fill();x.fillStyle='#b8c0cf';x.fillRect(X(C.end)-.1*S,Y(2.5),.16*S,.12*S)}
 x.lineWidth=1;
 if(SK.ph==='roll'&&!SK.pop){const k=(Math.sin(now*8)+1)/2,lx=X(C.Lx),ly=Y(C.hk);x.strokeStyle='#ffcf3a';x.lineWidth=3;x.globalAlpha=.5+.5*k;x.beginPath();x.arc(lx,ly,S*(.35+.15*k),0,7);x.stroke();x.fillStyle='#ffcf3a';x.font=`800 italic ${Math.round(S*.45)}px TCDisplay,TCSans,system-ui,sans-serif`;x.textAlign='center';x.fillText('POP!',lx,ly-S*.6);x.textAlign='start';x.globalAlpha=1;x.lineWidth=1}
 // rider and particles
 for(const p of SK.parts){x.save();x.translate(X(p.x),Y(p.y));x.rotate(p.r);x.fillStyle=p.c;x.fillRect(-.14*S,-.14*S,.28*S,.28*S);x.restore()}
 const P=skPose(),R=S*1.75;
 if(P.off){const k=Math.min(1,SK.t/SKLAND),sx=rx+1.4+2.2*(1-(1-k)**2);skScooter(x,X(sx),Y(skY(C,sx))-0,R,{bar:0,whip:0},-.35*Math.min(1,SK.t*2))}
 skRider(x,X(rx),Y(ry),ra,P,R,C.pit&&SK.ph==='land');
 if(C.pit&&SK.ph==='land'){const r=skRng(5),cs=['#ffcf3a','#41b6ff','#ff4fd8','#8ad53c','#ffffff'],q=.36;for(let wx=rx-1;wx<rx+1;wx+=q)for(let wy=-.12;wy>-1.8;wy-=q){x.fillStyle=cs[Math.floor(r()*5)];x.fillRect(X(wx)+1,Y(wy)+1,q*S-2,q*S-2)}}
 for(const p of SK.pops){const k=p.t/1.4;x.globalAlpha=1-k*k;x.fillStyle=p.big?'#ffcf3a':'#ffffff';x.strokeStyle='#0b1026';x.lineWidth=4;x.font=`800 italic ${Math.round((p.big?.75:.55)*S)}px TCDisplay,TCSans,system-ui,sans-serif`;x.textAlign='center';const ty=Y(ry)-1.9*R-k*40;x.strokeText(p.txt,X(rx),ty);x.fillText(p.txt,X(rx),ty);x.textAlign='start';x.globalAlpha=1}}
function skScooter(x,sx,sy,R,P,ang){x.save();x.translate(sx,sy);x.scale(R,-R);x.rotate(ang||0);skScooterParts(x,P);x.restore()}
function skScooterParts(x,P){const th=P.whip*2*Math.PI,cw=Math.cos(th),rear=.26-.54*cw;
 const wheel=(wx)=>{x.fillStyle='#f5f7fb';x.beginPath();x.arc(wx,.07,.07,0,7);x.fill();x.fillStyle='#2a2f3c';x.beginPath();x.arc(wx,.07,.03,0,7);x.fill()};
 wheel(.24);if(Math.abs(cw)>.2)wheel(.26-.5*cw);
 x.lineCap='round';x.strokeStyle='#1b1b1b';x.lineWidth=.05+.07*(1-Math.abs(cw));x.beginPath();x.moveTo(.26,.11);x.lineTo(rear,.11);x.stroke();x.strokeStyle='#ffcf3a';x.lineWidth=.018;x.beginPath();x.moveTo(.24,.135);x.lineTo(rear+.02*Math.sign(cw||1),.135);x.stroke();
 x.strokeStyle='#cfd6e6';x.lineWidth=.035;x.beginPath();x.moveTo(.25,.08);x.lineTo(.2,.86);x.stroke();
 const ph=P.bar*2*Math.PI,s=Math.sin(ph);x.lineWidth=.03;x.beginPath();x.moveTo(.2-.22*s,.86);x.lineTo(.2+.22*s,.86);x.stroke();x.fillStyle='#1b1b1b';for(const e of[-1,1]){x.beginPath();x.arc(.2+e*.22*s,.86,.03,0,7);x.fill()}}
function skIK(a,b,l1,l2,dir){const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.min(Math.hypot(dx,dy),l1+l2-.001)||.001,k=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-k*k)),mx=a[0]+k*dx/d,my=a[1]+k*dy/d;return[mx-dir*h*dy/d,my+dir*h*dx/d]}
function skRider(x,sx,sy,ang,P,R,sunk){x.save();x.translate(sx,sy);x.scale(R,-R);
 if(!P.off){x.rotate(ang);if(P.rot){x.translate(0,.6);x.rotate(P.rot*2*Math.PI);x.translate(0,-.6)}const tc=Math.cos(P.turn*2*Math.PI);if(P.turn)x.scale(Math.sign(tc)*Math.max(.08,Math.abs(tc)),1)}
 const lp=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k],cr=P.cr;
 let fR=[-.14,.135],fF=[.06,.135],hip=[-.05,.66-cr*.14],sh=[.05,1-cr*.12],hd=[.09,1.17-cr*.12],hand=[.2,.86];
 if(P.lift){fR=[fR[0],fR[1]+.24*P.lift];fF=[fF[0],fF[1]+.24*P.lift];hip=[hip[0],hip[1]+.08*P.lift]}
 if(P.nof){fR=lp(fR,[-.5,.42],P.nof);fF=lp(fF,[.4,.38],P.nof)}
 if(P.can)fF=lp(fF,[.42,.5],P.can);
 if(P.sup){fR=lp(fR,[-.8,.86],P.sup);fF=lp(fF,[-.68,.76],P.sup);hip=lp(hip,[-.36,.8],P.sup);sh=lp(sh,[.02,.93],P.sup);hd=lp(hd,[.13,1],P.sup)}
 if(P.hands)hand=lp(hand,[.12,1.04],P.hands);
 if(P.off){const ph=P.run*14,a=Math.min(1,P.run*1.2);fR=[-.1+.16*Math.sin(ph),.02+.09*Math.max(0,Math.cos(ph))];fF=[.05-.16*Math.sin(ph),.02+.09*Math.max(0,-Math.cos(ph))];hip=[-.02,.6];sh=[.06,.95];hd=[.1,1.12];hand=lp([.2,.86],[.3,.7],a)}
 else skScooterParts(x,P);
 const limb=(a,m,b,w,col)=>{x.strokeStyle=col;x.lineWidth=w;x.lineCap='round';x.lineJoin='round';x.beginPath();x.moveTo(...a);x.lineTo(...m);x.lineTo(...b);x.stroke()};
 const shirt=lc(me().team&&RT[me().team]?me().team:'A'),kR=skIK(hip,fR,.27,.27,1),kF=skIK(hip,fF,.27,.27,1),eB=skIK(sh,hand,.2,.2,-1);
 limb(hip,kR,fR,.1,'#1d2440');x.fillStyle='#ececec';x.fillRect(fR[0]-.05,fR[1]-.015,.12,.05);
 limb(sh,eB,[hand[0]-.03,hand[1]-.01],.08,shirt);
 x.strokeStyle=shirt;x.lineWidth=.22;x.lineCap='round';x.beginPath();x.moveTo(...hip);x.lineTo(sh[0],sh[1]-.04);x.stroke();
 limb(hip,kF,fF,.105,'#273152');x.fillStyle='#3a3a3a';x.beginPath();x.arc(kF[0]+.02,kF[1],.05,0,7);x.fill();x.fillStyle='#f5f7fb';x.fillRect(fF[0]-.05,fF[1]-.015,.13,.05);
 limb(sh,eB,hand,.085,shirt);x.fillStyle='#3a3a3a';x.beginPath();x.arc(eB[0],eB[1],.04,0,7);x.fill();x.fillStyle='#1b1b1b';x.beginPath();x.arc(hand[0],hand[1],.035,0,7);x.fill();
 x.fillStyle='#ffcf3a';x.beginPath();x.arc(hd[0],hd[1],.13,0,7);x.fill();x.fillStyle='#0b1026';x.beginPath();x.moveTo(hd[0]+.02,hd[1]+.02);x.lineTo(hd[0]+.14,hd[1]+.02);x.lineTo(hd[0]+.12,hd[1]-.09);x.lineTo(hd[0]+.02,hd[1]-.1);x.closePath();x.fill();
 x.strokeStyle='#b07400';x.lineWidth=.02;x.beginPath();x.arc(hd[0],hd[1],.13,Math.PI*.35,Math.PI*1.05);x.stroke();
 x.restore()}
function skLoop(ts){if(!SK.on)return;SK.raf=requestAnimationFrame(skLoop);const dt=SK.lt?Math.min(.05,(ts-SK.lt)/1000):0;SK.lt=ts;skStep(dt);skDraw()}


/* ---------- tick ---------- */
function tick(){$('#clock').textContent=CLK.format(new Date());const c=trainsNow().length,lv=liveOn();$('#count').textContent=lv?(LIVE.lag>60?`Live · ${c} trains · may be late`:`Live · ${c} trains`):`${c} trains · timetable`;$('.clk i').classList.toggle('sched',!lv);if(view==='linev')tickLine();if(SH&&(SH.type==='train'||SH.type==='stn'))renderSheet();if(RACE.on)tickRace()}

fetch('data.json').then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}).then(init).catch(e=>{$('#load').textContent='Could not load the timetable. Try reloading the page.';console.error(e)});
// Test hook: only under browser automation (navigator.webdriver), so the release checks can read game state.
if(navigator.webdriver)window.TC_TEST=Object.freeze({SP,MAP,RND,PROG,RACE,CAB,BL,DSP,SK,findRace,findT,details,trainsNow,openCab,get SIDX(){return SIDX},spotOK,decCode,encCode,me,today,BUILD,gseq,dest,base,get D(){return D},get PAT(){return PAT},get ST(){return ST},get GROUPS(){return GROUPS},get GOF(){return GOF},get LAND(){return LAND}});
}
