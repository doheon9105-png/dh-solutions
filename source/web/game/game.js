'use strict';
/* 골목 대부 창업기. 그림과 소리는 모두 이 파일이 직접 그리고 만든 것입니다. 법령과 금리 값은 startup-db.json에서 읽습니다. */
(async()=>{
// ── 기본 도구
const $=s=>document.querySelector(s),T=16,SC=3,W=240,H=208,MW=28,MH=24,KEY='dh-startup-game-v1',SOUND='dh-startup-game-mute';
const cv=$('#cv'),g=cv.getContext('2d'),uiBox=$('#ui'),hooks={};
const el=(t,p={},...c)=>{const e=document.createElement(t);Object.assign(e,p);e.append(...c.filter(x=>x!=null));return e};
const won=n=>Math.round(n).toLocaleString('ko-KR')+'원';
const man=n=>{const a=Math.abs(n),e=Math.floor(a/1e8),m=Math.floor(a%1e8/1e4);return (n<0?'-':'')+[e?e+'억':'',m||!e?m.toLocaleString('ko-KR')+'만':''].filter(Boolean).join(' ')+'원'};
const pct=x=>(Math.round(x*1000)/10).toFixed(1)+'%';
let rnd=Math.random;const ri=(a,b)=>a+Math.floor(rnd()*(b-a+1)),pick=a=>a[Math.floor(rnd()*a.length)],chance=p=>rnd()<p;
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
let DB;
try{DB=await (await fetch('startup-db.json')).json()}catch(e){uiBox.append(el('div',{className:'box msg',textContent:'DB 파일(startup-db.json)을 읽지 못했습니다. 프로그램을 다시 열어 주세요.'}));return}
const R=DB.rules,MK=R.market,IT=Object.fromEntries(DB.items.map(i=>[i.id,i])),CAP=R.rate.maxAnnual,MIN=R.capital.personLender;

// ── 소리
let ac,mute=false;try{mute=localStorage.getItem(SOUND)==='1'}catch(e){}
function blip(f=520,d=.05,when=0){if(mute||hooks.ask)return;try{ac=ac||new AudioContext();const o=ac.createOscillator(),v=ac.createGain(),t=ac.currentTime+when;o.type='square';o.frequency.value=f;v.gain.setValueAtTime(.025,t);v.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(v).connect(ac.destination);o.start(t);o.stop(t+d)}catch(e){}}
const jingle=a=>a.forEach((f,i)=>blip(f,.12,i*.11));

// ── 상태
let S,busy=false,scene=null,onKey=null,panelKey=null;
class End extends Error{}
const date=(d=S.day)=>new Date(Date.UTC(2027,0,4)+d*864e5);
const ymd=(d=S.day)=>{const x=date(d);return `${x.getUTCFullYear()}.${x.getUTCMonth()+1}.${x.getUTCDate()}.`};
const dayOf=(y,m,d)=>Math.round((Date.UTC(y,m-1,d)-Date.UTC(2027,0,4))/864e5);
const newState=cap=>({v:1,day:0,x:5,y:7,dir:'down',cash:cap,invested:cap,start:cap,living:0,taken:0,debt:0,loans:[],nid:1,log:[],hist:[],
 books:{},fines:{},viol:[],strikes:0,stopUntil:-1,office:null,bond:null,edu:null,name:null,apply:null,reg:null,expire:null,biz:false,sign:false,rule:false,changeDue:null,
 ad:{budget:0,style:'ok'},leads:0,lastLoan:null,low:null,reports:{},eduTax:{},incTax:{},tempt:0,over:null,tips:{},cleared:false});
const book=(k,v)=>{const y=date().getUTCFullYear(),b=S.books[y]=S.books[y]||{};b[k]=(b[k]||0)+v};
const spend=(k,v,why)=>{S.cash-=v;book(k,v);if(why)log(`${why} ${won(v)} 지출`)};
const log=t=>{S.log.push({d:S.day,t});if(S.log.length>400)S.log.shift()};
const houseNet=l=>Math.max(0,(l.coll?l.coll.value*.8-l.coll.senior:0));
const live=l=>!['done','bad'].includes(l.st);
const worthOf=l=>!live(l)?0:l.st==='rehab'?l.bal*.35:l.miss>=3||l.st==='court'?(l.coll&&!l.collBad?Math.min(l.bal,houseNet(l)):l.bal*.5):l.bal;
const deposits=()=>(S.office?S.office.dep:0)+(S.bond==='cash'?R.bond.sido:0);
const worth=()=>S.cash+deposits()+S.loans.reduce((a,l)=>a+worthOf(l),0)-S.debt;
const open=()=>S.reg!=null&&S.biz;
const stopped=()=>S.stopUntil>S.day;
const sum=(k)=>Object.values(S.books).reduce((a,b)=>a+(b[k]||0),0);
const save=()=>{if(hooks.ask)return;try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const end=(type,title,text)=>{S.over={type,title,text};log(title);throw new End()};

// ── 화면 글상자
const low=$('#low'),small=matchMedia('(max-width:640px)');
const clearUI=()=>{uiBox.replaceChildren();low.replaceChildren();onKey=null};
function typeIn(n,t,done){if(still){n.textContent=t;return done(),()=>{}}let i=0,h=setInterval(()=>{i+=2;n.textContent=t.slice(0,i);if(i>=t.length){clearInterval(h);done()}},18);return()=>{clearInterval(h);n.textContent=t;done()}}
function infoBox(){if(!scene||!scene.info)return;const b=el('div',{className:'box info'});b.append(el('b',{textContent:scene.title}));if(scene.bar!=null){const k=el('div',{className:'bar'}),i=el('i');i.style.width=Math.max(0,scene.bar*100)+'%';k.append(i);b.append(...(small.matches?[k]:[el('div',{textContent:scene.barName}),k]))}if(small.matches){b.append(el('div',{textContent:scene.info.join(' · ')}));low.append(b)}else{for(const t of scene.info)b.append(el('div',{textContent:t}));uiBox.append(b)}}
async function say(text){if(hooks.say)return hooks.say(text);for(const t of String(text).split('\n\n'))await new Promise(ok=>{clearUI();infoBox();const m=el('div',{className:'box msg'});uiBox.append(m);let full=false;const fin=typeIn(m,t,()=>{full=true;m.classList.add('more')});const go=()=>{if(!full){fin();return}blip(660);clearUI();ok()};m.onclick=go;onKey=k=>{if(k==='a'||k==='b')go()}})}
async function ask(text,opts,o={}){
 opts=opts.filter(Boolean).map(x=>typeof x==='string'?{t:x}:x);
 if(hooks.ask)return hooks.ask(text,opts.map(x=>x.t),o);
 for(;;){const r=await new Promise(ok=>{clearUI();infoBox();const list=el('div',{className:'box opts'}),m=el('div',{className:'box msg',textContent:text});let cur=0;const bs=[];
  const all=[...opts,...(o.ref?[{t:'근거 보기',ref:1}]:[])];
  all.forEach((x,i)=>{const b=el('button',{className:x.ref?'ref':''},x.t,x.d?el('small',{textContent:x.d}):null);b.onclick=()=>{blip(700);clearUI();ok(x.ref?'ref':i)};bs.push(b);list.append(b)});
  const mark=()=>{bs.forEach((b,i)=>b.classList.toggle('on',i===cur));bs[cur].scrollIntoView({block:'nearest'})};
  uiBox.append(list,m);mark();
  onKey=k=>{if(k==='up'||k==='down'){cur=(cur+(k==='up'?-1:1)+bs.length)%bs.length;blip(440,.03);mark()}else if(k==='a')bs[cur].click();else if(k==='b'&&o.cancel!==false){blip(300);clearUI();ok(-1)}}});
  if(r==='ref'){await showItems('이 결정의 근거',o.ref);continue}return r}}
async function num(text,o){if(hooks.num)return hooks.num(text,o);return new Promise(ok=>{clearUI();infoBox();let v=o.val;const st=el('div',{className:'box step'}),b=el('b'),p=el('p'),mk=(t,f,c='')=>{const x=el('button',{textContent:t,className:c});x.onclick=f;return x};
 const up=()=>{b.textContent=o.fmt(v);p.textContent=o.note?o.note(v):''};const mv=d=>{v=Math.min(o.max,Math.max(o.min,Math.round((v+d*o.step)/o.step)*o.step));blip(440,.03);up()};
 const yes=()=>{blip(700);clearUI();ok(v)},no=()=>{clearUI();ok(null)};
 st.append(mk('−',()=>mv(-1)),b,mk('+',()=>mv(1)),p,mk('이대로 정하기',yes,'ok'),mk('취소',no,'no'));uiBox.append(st,el('div',{className:'box msg',textContent:text}));up();
 onKey=k=>({left:()=>mv(-1),right:()=>mv(1),up:()=>mv(5),down:()=>mv(-5),a:yes,b:no}[k]||(()=>{}))()})}

// ── 큰 화면(장부, DB)
function panel(title,build){if(hooks.ask)return Promise.resolve();return new Promise(ok=>{const p=$('#panel'),b=$('#pb');$('#pt').textContent=title;b.replaceChildren();p.hidden=false;b.scrollTop=0;const close=()=>{p.hidden=true;panelKey=null;b.replaceChildren();ok()};$('#px').onclick=close;panelKey=k=>{if(k==='b')close()};build(b,close);$('#px').focus()})}
function itemView(i){const d=el('div');d.append(el('h2',{textContent:i.title}),el('span',{className:'tag'+(i.status==='확인필요'?' q':i.status==='제안'?' s':''),textContent:i.status==='제안'?'의견':i.status}),el('p',{textContent:i.body}));
 if(i.applies&&i.applies.who&&!i.applies.who.includes('개인'))d.append(el('p',{},el('small',{textContent:'법인에 적용되는 내용입니다.'})));
 if(i.basis)d.append(el('p',{},el('small',{textContent:'근거: '+i.basis+' · 확인일 '+i.checked})));if(/^https:/.test(i.url||''))d.append(el('a',{href:i.url,target:'_blank',rel:'noopener noreferrer',textContent:'원문 열기'}));return d}
const showItems=(t,ids)=>panel(t,b=>ids.filter(i=>IT[i]).forEach(i=>b.append(itemView(IT[i]))));
const dbPanel=()=>panel('대부업 창업 DB',b=>{
 const q=el('input',{type:'search',id:'q',placeholder:'검색어 (예: 보증금, 연체이자)'}),s=el('select',{id:'sit'}),out=el('div');q.setAttribute('aria-label','DB 검색');s.setAttribute('aria-label','상황 고르기');
 s.append(el('option',{value:'',textContent:'상황으로 찾기'}),...DB.scenarios.map((x,i)=>el('option',{value:i,textContent:x.title})));
 const list=()=>{const w=q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);let r=s.value!==''?DB.scenarios[s.value].items.map(i=>IT[i]):DB.items.filter(i=>w.length||i.category!=='법조문');
  if(w.length)r=r.filter(i=>{const t=[i.title,i.body,i.category,i.basis,...i.tags].join(' ').toLowerCase();return w.every(x=>t.includes(x))});
  out.replaceChildren(el('p',{},el('small',{textContent:`${r.length}건 · 기준일 ${DB.asOf}`})),...r.slice(0,80).map(i=>{const x=el('button',{className:'it'},i.title,el('br'),el('small',{textContent:i.category+(i.stage?' · '+i.stage:'')}));x.onclick=()=>{const back=el('button',{className:'btn',textContent:'목록으로'});back.onclick=()=>{b.replaceChildren(q,s,out);list()};b.replaceChildren(back,itemView(i));b.scrollTop=0};return x}))};
 q.oninput=()=>{s.value='';list()};s.onchange=()=>{q.value='';list()};b.append(q,s,out);list()});
const row=(a,b)=>el('div',{className:'row'},el('span',{textContent:a}),el('b',{textContent:b}));
const ST={ok:'정상',late:'연체',court:'법원 절차',rehab:'개인회생',done:'완납',bad:'손실 처리'};
const stName=l=>ST[l.st]+(l.st==='late'?` ${l.miss}개월째`:'');
const ledger=()=>panel('장부',b=>{
 b.append(el('h2',{textContent:'내 돈'}),row('현금',won(S.cash)),row('맡긴 보증금',won(deposits())),row('빌려준 돈의 평가액',won(S.loans.reduce((a,l)=>a+worthOf(l),0))),row('빌린 돈',won(S.debt)),row('순자산',won(worth())),row('지금까지 넣은 돈',won(S.invested)),row('생활비로 꺼낸 돈',won(S.taken)));
 b.append(el('small',{textContent:'순자산은 현금 + 보증금 + 대출잔액 − 차입금입니다. 3개월 이상 연체는 절반, 개인회생은 35%로 낮춰 잡은 게임의 단순 계산입니다.'}));
 if(S.hist.length>1){const mx=Math.max(...S.hist.map(h=>h.nw));b.append(el('h2',{textContent:'월별 순자산'}));const c=el('div',{className:'chart'});for(const h of S.hist.slice(-36)){const i=el('i',{title:`${h.ym} ${won(h.nw)}`,className:h.nw<MIN?'low':''});i.style.height=Math.max(2,h.nw/mx*100)+'%';c.append(i)}b.append(c,el('small',{textContent:`${S.hist.slice(-36)[0].ym}부터 ${S.hist.at(-1).ym}까지. 주황색은 1억원에 못 미친 달입니다.`}))}
 b.append(el('h2',{textContent:'연도별 손익'}));for(const [y,k] of Object.entries(S.books)){b.append(row(y+'년 이자·수수료',won((k.int||0)+(k.fee||0))));for(const [n,t] of [['setup','등록 준비비'],['rent','월세·통신비'],['ad','광고비'],['court','법원 비용'],['interest','차입 이자'],['tax','세금'],['fine','과태료'],['refund','이자 반환'],['bad','떼인 돈']])if(k[n])b.append(row('　'+t,'−'+won(k[n])))}
 b.append(el('h2',{textContent:`손님 장부 (${S.loans.filter(live).length}건 진행 중)`}));if(!S.loans.length)b.append(el('p',{textContent:'아직 빌려준 돈이 없습니다.'}));
 for(const l of [...S.loans].reverse())b.append(row(`${l.name} · ${stName(l)}`,`${man(l.bal)} / 연 ${l.rate}%`));
 b.append(el('h2',{textContent:'기록'}));for(const x of S.log.slice(-60).reverse())b.append(row(ymd(x.d),x.t))});

// ── 금리 계산
const pay=(p,r,n)=>{const i=r/1200;return i?p*i/(1-(1+i)**-n):p/n};
function eff(net,m,n){let lo=0,hi=1;for(let k=0;k<60;k++){const i=(lo+hi)/2,pv=i?m*(1-(1+i)**-n)/i:m*n;pv>net?lo=i:hi=i}return lo*12}
const lateRate=r=>Math.min(r+R.rate.lateSpread*100,CAP*100);

// ── 마을
const B={'집':{x:2,y:2,w:5,c:'#5b7fa8'},'도서관':{x:8,y:2,w:5,c:'#7a5a9e'},'구청':{x:14,y:2,w:6,c:'#3f7d78'},'세무서':{x:21,y:2,w:5,c:'#8a6d3b'},'대부협회':{x:2,y:9,w:5,c:'#a8484a'},'부동산':{x:8,y:9,w:5,c:'#c9772f'},'은행':{x:14,y:9,w:6,c:'#35618f'},'내 사무실':{x:21,y:9,w:5,c:'#d0503a'},'법원':{x:2,y:16,w:5,c:'#6b6676'}};
const ALLEY={x:9,y:16,x2:25,y2:21},map=[];
for(let y=0;y<MH;y++){map.push([]);for(let x=0;x<MW;x++){let t='g';if(x<1||x>26||y<1||y>22)t='T';else if([6,7,13,14].includes(y)||[7,13,20].includes(x)&&y<15)t='p';else if(y===20&&x<9||x===7)t='p';else if(x>=ALLEY.x&&x<=ALLEY.x2&&y>=ALLEY.y&&y<=ALLEY.y2)t='w';else if((x*7+y*13)%17===0)t='f';map[y].push(t)}}
for(const b of Object.values(B))for(let y=b.y;y<b.y+4;y++)for(let x=b.x;x<b.x+b.w;x++)map[y][x]='B';
for(const [x,y] of [[13,18],[19,17],[16,20],[22,19],[10,21]])map[y][x]='T';
for(let x=2;x<6;x++)for(let y=21;y<23;y++)map[y][x]='~';
map[15][9]='S';
const door=b=>({x:b.x+(b.w>>1),y:b.y+3});
const NPC=[{id:'teacher',x:5,y:14,dir:'up',look:{h:'#4a3a2c',s:'#c95d7b',hair:1}},{id:'senior',x:20,y:14,dir:'down',look:{h:'#b9b3ac',s:'#40608a',gl:1}},{id:'clerk',x:15,y:7,dir:'down',look:{h:'#2b2230',s:'#3f7d78',hair:1}},{id:'shady',x:8,y:22,dir:'right',look:{h:'#1d1a22',s:'#2b2b33',gl:2}},{id:'owner',x:10,y:7,dir:'down',look:{h:'#6b3f22',s:'#e0a12e'}}];
const solid=(x,y)=>'TB~S'.includes(map[y]?.[x]??'T')||NPC.some(n=>n.x===x&&n.y===y);
// ── 그림
const q=(c,x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(Math.round(x*SC),Math.round(y*SC),Math.round(w*SC),Math.round(h*SC))};
const txt=(c,t,x,y,s,col,al='center')=>{c.font=`800 ${s*SC}px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif`;c.textAlign=al;c.textBaseline='middle';c.fillStyle=col;c.fillText(t,x*SC,y*SC)};
function tile(c,t,x,y,px,py){const G='#8fc16b';
 if(t==='p'){q(c,px,py,16,16,'#e6cfa0');if((x+y)%3===0){q(c,px+3,py+5,2,1,'#cdb07c');q(c,px+11,py+11,2,1,'#cdb07c')}return}
 q(c,px,py,16,16,G);if((x*5+y*3)%4===0){q(c,px+4,py+6,1,3,'#74a955');q(c,px+6,py+7,1,2,'#74a955')}
 if(t==='f'){for(const [a,b,k] of [[3,4,'#fff3c9'],[10,9,'#f2a0a8']]){q(c,px+a+1,py+b,1,3,k);q(c,px+a,py+b+1,3,1,k);q(c,px+a+1,py+b+1,1,1,'#e4a02e')}}
 if(t==='T'){q(c,px+6,py+10,4,6,'#6b4a33');q(c,px+1,py+1,14,10,'#2f6b4a');q(c,px+3,py-1,10,3,'#2f6b4a');q(c,px+3,py+1,7,4,'#4a8c5c');q(c,px+1,py+9,14,2,'#235238')}
 if(t==='w'){q(c,px,py,16,16,'#6aa558');for(const [a,b] of [[1,3],[6,6],[11,2],[3,10],[9,11]]){q(c,px+a,py+b+2,1,3,'#3d7a45');q(c,px+a+1,py+b,1,5,'#3d7a45');q(c,px+a+2,py+b+1,1,4,'#2c6138');q(c,px+a+3,py+b+3,1,2,'#3d7a45')}}
 if(t==='~'){q(c,px,py,16,16,'#4f9ec4');q(c,px+2,py+4,6,1,'#a9dcea');q(c,px+8,py+11,5,1,'#a9dcea')}
 if(t==='S'){q(c,px+7,py+9,2,6,'#6b4a33');q(c,px+1,py+2,14,8,'#8a5d3b');q(c,px+2,py+3,12,6,'#f2dfb3');q(c,px+4,py+5,8,1,'#8a5d3b')}}
const shade=(h,k)=>'#'+[1,3,5].map(i=>Math.max(0,Math.min(255,Math.round(parseInt(h.slice(i,i+2),16)*k))).toString(16).padStart(2,'0')).join('');
function house(c,n,b,ox,oy){const x=b.x*T-ox,y=b.y*T-oy,w=b.w*T,d=(b.w>>1)*T;q(c,x+3,y+62,w,3,'#6b9a52');
 q(c,x+2,y+26,w-4,38,'#f5ead2');q(c,x+2,y+56,w-4,8,'#d9c6a1');q(c,x+w-6,y+26,4,38,'#dccba9');
 q(c,x,y+8,w,20,b.c);q(c,x+3,y+4,w-6,5,shade(b.c,1.18));q(c,x,y+25,w,3,shade(b.c,.7));for(let i=6;i<w-4;i+=8)q(c,x+i,y+10,1,14,shade(b.c,.86));
 q(c,x+d,y+42,16,22,'#4a3324');q(c,x+d+1,y+43,14,21,'#8a5d3b');q(c,x+d+2,y+45,12,7,'#bfe3ec');q(c,x+d+11,y+55,2,2,'#ffd24a');
 for(const a of [8,w-22])if(Math.abs(a+7-(d+8))>14){q(c,x+a,y+38,14,12,'#4a3324');q(c,x+a+1,y+39,12,10,'#9fd4e6');q(c,x+a+6,y+39,1,10,'#4a3324');q(c,x+a+2,y+40,3,4,'#e6f8fb')}
 const sw=n.length*9+8;q(c,x+w/2-sw/2,y+27,sw,12,'#2a1f3d');q(c,x+w/2-sw/2+1,y+28,sw-2,10,'#fffaf0');txt(c,n,x+w/2,y+33.4,8,'#2a1f3d')}
const ground=document.createElement('canvas');ground.width=MW*T*SC;ground.height=MH*T*SC;{const c=ground.getContext('2d');for(let y=0;y<MH;y++)for(let x=0;x<MW;x++)tile(c,map[y][x],x,y,x*T,y*T);for(const [n,b] of Object.entries(B))house(c,n,b,0,0)}
function person(c,x,y,dir,step,k){const sk=k.skin||'#f3c9a0',o='#2a1f3d',s=k.s,h=k.h,l=step===1?1:0,r=step===2?1:0;y-=3;q(c,x+3,y+17,10,2,'rgba(30,40,30,.28)');
 q(c,x+5,y+14-l,2,4,o);q(c,x+9,y+14-r,2,4,o);q(c,x+3,y+9,10,6,o);q(c,x+4,y+9,8,5,s);q(c,x+4,y+12,8,2,shade(s,.8));q(c,x+3,y+10+l,1,3,sk);q(c,x+12,y+10+r,1,3,sk);
 q(c,x+3,y+1,10,9,o);q(c,x+4,y+2,8,7,sk);q(c,x+4,y+1,8,3,h);q(c,x+3,y+2,1,4,h);q(c,x+12,y+2,1,4,h);if(k.hair){q(c,x+3,y+3,1,7,h);q(c,x+12,y+3,1,7,h)}
 if(dir==='up'){q(c,x+4,y+2,8,6,h)}else if(dir==='down'){q(c,x+5,y+5,2,2,o);q(c,x+9,y+5,2,2,o);if(k.gl)q(c,x+4,y+5,8,k.gl===2?2:1,o)}else{const a=dir==='left'?5:10;q(c,x+a,y+5,1,2,o);q(c,dir==='left'?x+9:x+4,y+2,3,5,h)}}
function bust(c,x,y,s,k){const r=(a,b,w,h,col)=>q(c,x+a*s,y+b*s,w*s,h*s,col),o='#2a1f3d',sk=k.skin||'#f3c9a0';
 r(1,18,22,8,o);r(2,18,20,8,k.s);r(2,18,3,8,shade(k.s,.8));r(19,18,3,8,shade(k.s,.8));r(9,15,6,5,shade(sk,.85));r(9,18,6,2,'#fff');
 if(k.hair){r(3,4,18,15,o);r(4,4,16,14,k.h)}r(5,3,14,14,o);r(6,4,12,12,sk);r(16,6,2,9,shade(sk,.9));r(5,2,14,4,k.h);r(4,3,2,6,k.h);r(18,3,2,6,k.h);r(7,2,6,1,shade(k.h,1.4));
 r(8,9,2,3,o);r(14,9,2,3,o);r(8,9,1,1,'#fff');r(14,9,1,1,'#fff');r(7,7,4,1,k.h);r(13,7,4,1,k.h);r(10,13,4,1,k.mood==='bad'?o:'#b5483f');if(k.mood==='good')r(9,12,1,1,'#b5483f'),r(14,12,1,1,'#b5483f');
 if(k.gl){r(7,9,4,1,o);r(13,9,4,1,o);r(11,9,2,1,o);if(k.gl===2){r(7,9,4,3,o);r(13,9,4,3,o)}}if(k.old){r(7,12,1,1,shade(sk,.75));r(16,12,1,1,shade(sk,.75))}}
const LOOKS=()=>({h:pick(['#2b2230','#4a3324','#6b4a33','#1d1a22']),s:pick(['#c95d7b','#40608a','#3f7d78','#c9772f','#7a5a9e','#6d8a3c']),hair:chance(.5)?1:0,gl:chance(.25)?1:0,skin:pick(['#f3c9a0','#e8b78c','#f8d6b3'])});
let tm=0;const P={fx:5,fy:7,step:0,moving:null};
function drawScene(){const s=scene;
 if(s.bg==='desk'){q(g,0,0,W,H,'#cfe0d8');q(g,0,0,W,74,'#e9dcc0');for(let i=0;i<W;i+=24)q(g,i,0,1,74,'#dccba6');q(g,18,70,60,3,'#b79b6c');q(g,0,74,W,4,'#8a5d3b');q(g,142,10,86,58,'#4a3324');q(g,145,13,80,52,'#a9dcea');q(g,145,45,80,20,'#7fb56a');q(g,184,13,2,52,'#4a3324');q(g,0,112,W,96,'#9a6a42');q(g,0,112,W,5,'#b98457');
  bust(g,142,34,3.3,s.look);q(g,0,118,W,90,'#8a5d3b');q(g,0,116,W,4,'#c9966a');q(g,20,104,34,14,'#fff');q(g,22,107,26,1,'#8a8a9a');q(g,22,110,20,1,'#8a8a9a');q(g,22,113,24,1,'#8a8a9a');q(g,70,101,4,17,'#e4572e')}
 else if(s.bg==='phone'){q(g,0,0,W,H,'#35264e');q(g,0,120,W,88,'#241a38');for(let i=0;i<9;i++)q(g,i*28+4,16+(i*37)%50,2,2,'#8f7bb8');q(g,132,10,100,112,'#2a1f3d');q(g,136,14,92,104,'#8fb8c9');bust(g,142,36,3.2,s.look);for(let i=0;i<3;i++)if((tm>>4)%4>i)q(g,118-i*8,50-i*6,3,22+i*12,'#ffe08a');q(g,70,70,26,40,'#0f0b18');q(g,73,74,20,28,'#6fd3c0')}
 else{q(g,0,0,W,H,'#efe0c4');q(g,0,0,W,20,s.c||'#35618f');q(g,0,18,W,3,shade(s.c||'#35618f',.7));txt(g,s.sign||'',W/2,10,10,'#fff');for(let i=0;i<4;i++){q(g,12+i*20,34,14,34,'#b79b6c');q(g,14+i*20,36,10,14,['#e4572e','#3f7d78','#8a6bb8','#e0a12e'][i])}q(g,0,108,W,100,'#a9835a');bust(g,126,26,3.6,s.look);q(g,0,112,W,96,'#8a5d3b');q(g,0,110,W,5,'#d9a877');q(g,30,98,40,13,'#fff');q(g,34,102,28,1,'#999')}}
function frame(){tm++;requestAnimationFrame(frame);if(!S){drawTitle();return}
 stepMove();if(scene){drawScene();return}
 const cx=Math.max(0,Math.min(MW*T-W,P.fx*T+8-W/2)),cy=Math.max(0,Math.min(MH*T-H,P.fy*T+8-H/2));
 g.imageSmoothingEnabled=false;g.drawImage(ground,Math.round(cx*SC),Math.round(cy*SC),W*SC,H*SC,0,0,W*SC,H*SC);
 const k=next();if(k.at){const b=B[k.at],a=k.at==='상담 골목'?{x:17,y:17}:b?door(b):null;if(a){const ax=a.x*T-cx+4,ay=a.y*T-cy-(b?36:14)+(still?0:Math.sin(tm/12)*2);q(g,ax,ay,8,9,'#2a1f3d');q(g,ax+1,ay+1,6,7,'#e4572e');q(g,ax+3.5,ay+2,1.5,3,'#fff');q(g,ax+3.5,ay+6,1.5,1,'#fff')}}
 const me={h:'#3a2b22',s:'#e4572e'},all=[...NPC.map(n=>({x:n.x,y:n.y,f:()=>person(g,n.x*T-cx,n.y*T-cy,n.dir,0,n.look)})),{y:P.fy,f:()=>person(g,P.fx*T-cx,P.fy*T-cy,S.dir,P.step,me)}];
 all.sort((a,b)=>a.y-b.y).forEach(a=>a.f());
 if(map[Math.round(P.fy)]?.[Math.round(P.fx)]==='w'){const x=P.fx*T-cx,y=P.fy*T-cy;for(const a of [2,6,10])q(g,x+a,y+11,2,5,'#3d7a45')}
 if(flash>0){flash--;for(let i=0;i<13;i++)if((i+flash)%2)q(g,0,i*16,W*(1-flash/26),16,'#2a1f3d')}}
let flash=0;
function drawTitle(){q(g,0,0,W,H,'#f08a5d');q(g,0,0,W,50,'#6b4a8a');q(g,0,50,W,26,'#b85c7c');q(g,0,76,W,22,'#e4745e');q(g,164,54,34,34,'#ffe08a');for(let i=0;i<14;i++)q(g,(i*53)%W,6+(i*17)%40,1.5,1.5,'#ffe9c0');
 const ro=[[0,92,46],[40,80,38],[72,98,50],[118,86,34],[148,96,46],[190,82,50]];ro.forEach(([x,y,w],i)=>{q(g,x,y,w,130-y+80,i%2?'#3b2a52':'#4b3869');for(let a=5;a<w-6;a+=10)for(let b=y+8;b<126;b+=12)q(g,x+a,b,5,6,(a*b+i)%3?'#ffd27a':'#5b4680')});
 q(g,0,128,W,80,'#2a1f3d');q(g,0,128,W,3,'#e6cfa0');q(g,0,150,W,2,'#4b3869');person(g,60,112,'right',still?0:(tm>>3)%4===1?1:(tm>>3)%4===3?2:0,{h:'#3a2b22',s:'#e4572e'});
 txt(g,'골목 대부 창업기',W/2+1.2,33.2,23,'#2a1f3d');txt(g,'골목 대부 창업기',W/2,32,23,'#fffaf0')}
// ── 이동
const held=new Set();let steps=0;
function stepMove(){if(P.moving){const m=P.moving;m.t+=1/(hooks.ask?1:9);const t=Math.min(1,m.t);P.fx=m.x+(S.x-m.x)*t;P.fy=m.y+(S.y-m.y)*t;P.step=t<.5?(steps%2?1:2):0;if(t>=1){P.moving=null;arrive()}return}
 P.fx=S.x;P.fy=S.y;if(busy||onKey||panelKey)return;const k=[...held].at(-1);if(k)walk(k)}
const DIR={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
function walk(k){const [dx,dy]=DIR[k];S.dir=k;const x=S.x+dx,y=S.y+dy;if(k==='up')for(const [n,b] of Object.entries(B)){const d=door(b);if(d.x===x&&d.y===y){held.clear();enter(n);return}}
 if(solid(x,y)){P.step=0;return}P.moving={x:S.x,y:S.y,t:0};steps++;S.x=x;S.y=y}
function arrive(){if(map[S.y][S.x]==='w'&&chance(.14)&&!busy)run(()=>encounter())}
function front(){const [dx,dy]=DIR[S.dir],x=S.x+dx,y=S.y+dy,n=NPC.find(n=>n.x===x&&n.y===y);if(n)return run(()=>talk(n));if(map[y]?.[x]==='S')return run(()=>say('상담 골목\n풀숲 길을 걸으면 돈을 빌리려는 손님을 만납니다. 등록과 사업자등록을 마친 뒤에 오세요.'));if(map[y]?.[x]==='~')return run(()=>say('작은 연못입니다. 잔잔합니다.'))}
async function run(f){if(busy||S.over)return;busy=true;try{await f()}catch(e){if(!(e instanceof End)){console.error(e);scene=null;clearUI();await say('진행 중 오류가 생겼습니다. 마지막 저장 상태는 그대로입니다.\n'+e.message)}}finally{scene=null;clearUI();busy=false;hud()}
 if(S.over){save();await ending()}else save()}
const enter=n=>run(async()=>{blip(330,.08);const b=B[n];scene={bg:'room',c:b.c,sign:n,look:{h:'#2b2230',s:b.c,hair:b.x%4?1:0,gl:b.w===6?1:0}};if(n==='집'||n==='내 사무실')scene.look={h:'#3a2b22',s:'#e4572e'};await PLACE[n]()});
// ── 할 일 안내
function next(){if(!S||S.over)return{t:''};const c=date(),m=c.getUTCMonth()+1,y=c.getUTCFullYear();
 if(!S.reg){if(S.apply)return{t:`구청이 심사 중입니다. ${ymd(S.apply.day)} 결과가 나옵니다. 집에서 기다리세요.`,at:'집'};if(!S.edu||S.edu.done+183<S.day)return{t:'대부협회에서 창업 교육을 받으세요.',at:'대부협회'};if(!S.office)return{t:'부동산에서 사무실을 구하세요.',at:'부동산'};if(!S.bond)return{t:'대부협회에서 보증금이나 공제를 준비하세요.',at:'대부협회'};if(worth()<MIN)return{t:`순자산이 ${won(MIN-worth())} 모자랍니다. 은행에서 내 돈을 더 넣으세요.`,at:'은행'};return{t:'구청에 대부업 등록을 신청하세요.',at:'구청'}}
 if(!S.biz)return{t:'세무서에서 사업자등록을 하세요.',at:'세무서'};if(!S.sign||!S.rule)return{t:'내 사무실에서 게시물과 내부기준을 갖추세요.',at:'내 사무실'};if(S.changeDue)return{t:`${ymd(S.changeDue)}까지 구청에 변경등록을 하세요.`,at:'구청'};
 const rp=reportDue();if(rp)return{t:`${rp.by}까지 구청에 반기 보고서를 내세요.`,at:'구청'};if(taxDue('edu'))return{t:'3월 31일까지 세무서에 교육세를 신고하세요.',at:'세무서'};if(taxDue('inc'))return{t:'5월 31일까지 세무서에 종합소득세를 신고하세요.',at:'세무서'};
 if(renewOpen())return{t:`${ymd(S.expire-30)}까지 구청에 등록 갱신을 신청하세요.`,at:'구청'};if(worth()<MIN)return{t:'순자산이 1억원 아래입니다. 6개월 안에 채우세요.',at:'은행'};
 const l=S.loans.filter(x=>x.st==='late').length;if(l)return{t:`연체 ${l}건이 있습니다. 내 사무실에서 관리하세요.`,at:'내 사무실'};if(stopped())return{t:`${ymd(S.stopUntil)}까지 새 대출이 정지됐습니다.`,at:'집'};
 if(S.leads>0&&S.cash>2e6)return{t:`이번 달 상담 손님이 ${S.leads}명 남았습니다. 상담 골목으로 가세요.`,at:'상담 골목'};return{t:'집에서 쉬면 날짜가 지나갑니다. 사무실에서 광고도 정할 수 있습니다.',at:'집'}}
function reportDue(){const c=date(),m=c.getUTCMonth()+1,y=c.getUTCFullYear();let k,end;if(m===7){k=y+'-1';end=dayOf(y,7,1)}else if(m===1){k=(y-1)+'-2';end=dayOf(y,1,1)}else return null;return S.reg!=null&&S.reg<end&&!S.reports[k]?{k,by:m+'월 31일'}:null}
function taxDue(t){const c=date(),m=c.getUTCMonth()+1,y=c.getUTCFullYear()-1;if(!S.books[y]||!((S.books[y].int||0)+(S.books[y].fee||0)))return null;if(t==='edu')return m<=3&&S.eduTax[y]==null?y:null;return m===5&&S.incTax[y]==null?y:null}
const renewOpen=()=>S.expire!=null&&S.day>=S.expire-91&&S.day<=S.expire-30&&!S.renewed;
function hud(){if(!S){$('#date').textContent='';$('#cash').textContent='';$('#goal').textContent='';return}$('#date').textContent=ymd();$('#cash').textContent=man(S.cash);$('#goal').textContent=next().t;$('#goal').title=next().t}
// ── 세금
function profit(y){const b=S.books[y]||{};return (b.int||0)+(b.fee||0)-(b.setup||0)-(b.rent||0)-(b.ad||0)-(b.court||0)-(b.interest||0)-(b.refund||0)-(b.bad||0)}
function incomeTax(y){const base=Math.max(0,profit(y)-1500000);const t=R.tax.income,r=t.find(x=>base<=x[0])||t.at(-1);return Math.floor(Math.max(0,base*r[1]-r[2])*1.1)}
const eduTax=y=>Math.floor(((S.books[y].int||0)+(S.books[y].fee||0))*R.tax.education);

// ── 시간
async function pass(n){for(let i=0;i<n;i++){S.day++;
 if(S.edu&&S.edu.done===S.day)await say('교육을 마치고 이수증을 받았습니다. 이수증은 6개월 안에 등록 신청을 해야 쓸 수 있습니다.');
 if(S.apply&&S.day>=S.apply.day)await decide();
 if(date().getUTCDate()===1)await monthly();
 if(S.expire!=null&&S.day>=S.expire)await expire();}
 hud()}
async function decide(){const a=S.apply;S.apply=null;if(a.fail){log('등록 신청 반려');await say('구청에서 연락이 왔습니다. 등록 신청이 반려됐습니다.\n\n'+a.fail);return}
 S.reg=S.day;S.expire=dayOf(date().getUTCFullYear()+3,date().getUTCMonth()+1,date().getUTCDate());S.regYear=date().getUTCFullYear();log(`대부업 등록 완료 (${S.name})`);jingle([523,659,784,1046]);await say(`축하합니다. "${S.name}"의 대부업 등록증이 나왔습니다. 유효기간은 3년이고 ${ymd(S.expire)} 끝납니다.\n\n이제 세무서에서 사업자등록을 하세요.`)}
async function need(){while(S.cash<0){const k=await ask(`현금이 ${won(-S.cash)} 모자랍니다. 어떻게 할까요?`,[{t:'내 돈을 더 넣는다',d:'추가 출자로 기록됩니다'},{t:'여기서 접는다',d:'폐업하고 결과를 봅니다'}],{cancel:false});if(k===0){const v=Math.ceil((-S.cash+1e6)/1e6)*1e6;S.cash+=v;S.invested+=v;log(`추가 출자 ${won(v)}`)}else end('bankrupt','자금 부족으로 폐업','현금이 바닥나 더 버틸 수 없었습니다. 빌려준 돈은 장부에 남아 있어도 당장 쓸 수 있는 돈이 아닙니다.')}}
const FT={A:[2e6,5e6,1e7],B:[1e6,2.5e6,5e6],C:[5e6,1e7,2e7]};
async function fine(key,tier,why){const n=S.fines[key]=(S.fines[key]||0)+1,v=FT[tier][Math.min(n,3)-1];spend('fine',v);S.viol.push({d:S.day,t:why});log(`과태료 ${won(v)}: ${why}`);blip(160,.3);await say(`과태료 ${won(v)}을 냈습니다.\n사유: ${why} (${n}번째)`);await need();return n}
async function halt(days,why){S.stopUntil=Math.max(S.stopUntil,S.day+days);log(`영업정지: ${why}`);await say(`${ymd(S.stopUntil)}까지 새 대출을 할 수 없습니다. 이미 빌려준 돈은 계속 받을 수 있습니다.`)}
async function strike(why){S.strikes++;S.viol.push({d:S.day,t:why});log('중대 위반: '+why);blip(120,.4);if(S.strikes>=2)end('revoked','등록취소',`두 번째 중대 위반으로 등록이 취소됐습니다.\n사유: ${why}\n\n등록취소 후 5년 동안은 대표자가 될 수 없습니다.`);await say(`중대 위반이 적발됐습니다.\n${why}\n\n첫 번째라 영업 전부정지 6개월입니다. 한 번 더 걸리면 등록이 취소됩니다. 실제로는 징역이나 벌금도 따로 있습니다.`);await halt(182,why)}
function settle(l,amt){/* 받은 돈을 밀린 이자, 원금 순서로 */const i=Math.min(amt,l.arr),p=Math.min(amt-i,l.bal);l.arr-=i;l.bal-=p;l.paid+=i;S.cash+=i+p;book('int',i);if(l.bal<1){l.bal=0;l.st='done'}return i+p}
function writeOff(l,why){book('bad',l.bal);log(`${l.name} ${won(l.bal)} 손실 처리 (${why})`);l.lost=l.bal;l.bal=0;l.arr=0;l.st='bad'}
const owed=l=>l.arr+Math.min(l.bal,l.missP);
function cure(l){const v=owed(l);l.miss=0;l.missP=0;l.st='ok';l.cause=null;l.known=false;return settle(l,v)}
async function monthly(){const c=date(),m=c.getUTCMonth()+1,y=c.getUTCFullYear(),msg=[];let got=0,int0=sum('int');const before=S.cash;
 // 고정비
 if(S.office){spend('rent',S.office.rent);}if(S.reg!=null)spend('rent',50000);if(open()&&S.ad.budget&&!stopped())spend('ad',S.ad.budget);if(S.debt){const i=S.debt*.01;spend('interest',i)}if(S.living){S.cash-=S.living;S.taken+=S.living}
 // 대출
 for(const l of S.loans){if(!live(l))continue;const days=S.day-l.last;l.last=S.day;
  if(l.st==='rehab'){const v=Math.min(l.bal,l.orig*.01);l.bal-=v;S.cash+=v;got+=v;if(--l.left<=0||l.bal<1)writeOff(l,'개인회생 종료 후 면책');continue}
  const int=l.bal*l.rate/100*days/365;
  if(l.st==='court'){l.arr+=int;if(S.day>=l.court.end)await court(l);continue}
  if(l.st==='ok'){l.age++;const last=l.age>=l.term,pr=last?l.bal:Math.min(l.bal,Math.max(0,l.pay-int));
   if(chance(l.pd)){l.st='late';l.miss=1;l.arr=int;l.missP=pr;l.cause=l.kind==='fraud'?'gone':pick(['forget','forget','short','short','short','job','job']);msg.push(`${l.name} 연체 시작 (${man(int+pr)})`);log(`${l.name} 연체 시작`)}
   else{l.arr=int;if(chance(.012)&&!last){got+=settle(l,int+l.bal);msg.push(`${l.name} 중도 완납`);log(`${l.name} 중도 완납`)}else{got+=settle(l,int+pr);if(l.st==='done'){msg.push(`${l.name} 완납`);log(`${l.name} 완납`)}}}}
  else if(l.st==='late'){l.arr+=int+l.missP*(lateRate(l.rate)-l.rate)/100*days/365;
   if(chance({forget:.45,short:.18,job:.05,gone:0}[l.cause])){const v=cure(l);got+=v;msg.push(`${l.name} 밀린 돈 ${man(v)} 입금`);log(`${l.name} 연체 해소`)}
   else{l.miss++;l.missP=Math.min(l.bal,l.missP+Math.max(0,l.pay-int));
    if(l.cause!=='gone'&&!l.coll&&l.miss>=2&&chance(l.cause==='job'?.10:.04)){l.st='rehab';l.orig=l.bal;l.left=36;l.arr=0;msg.push(`${l.name} 개인회생 신청`);log(`${l.name} 개인회생 신청`);if(!S.tips.rehab){S.tips.rehab=1;await say(`${l.name} 손님이 개인회생을 신청했습니다. 이제 갚으라고 연락하면 안 되고 법원에 채권자로 참여해야 합니다. 게임에서는 3년 동안 매달 원금의 1%씩만 들어옵니다.`)}}
    else if(l.miss>12)writeOff(l,'1년 넘게 연체'),msg.push(`${l.name} 손실 처리`)}}}
 // 기한을 넘긴 신고
 if(m===8||m===2){const k=m===8?y+'-1':(y-1)+'-2',e=m===8?dayOf(y,7,1):dayOf(y,1,1);if(S.reg!=null&&S.reg<e&&!S.reports[k]){S.reports[k]='미제출';await fine('report','A','반기 보고서 미제출')}}
 if(m===4||m===6){const p=y-1,b=S.books[p],k=m===4?'eduTax':'incTax';if(b&&((b.int||0)+(b.fee||0))&&S[k][p]==null){const v=Math.ceil((m===4?eduTax(p):incomeTax(p))*1.2);S[k][p]=v;spend('tax',v);S.viol.push({d:S.day,t:(m===4?'교육세':'종합소득세')+' 기한 내 미신고'});log(`세금 ${won(v)} (가산세 포함)`);await say(`${m===4?'교육세':'종합소득세'} 신고 기한을 넘겼습니다. 무신고 가산세 20%를 더해 ${won(v)}을 냈습니다.`)}}
 if(S.changeDue&&S.day>S.changeDue){S.changeDue=null;await fine('change','B','변경등록 지연')}
 if(open())await risks();
 // 자본과 실적
 const nw=worth();if(S.reg!=null){if(nw<MIN){if(S.low==null){S.low=S.day;await say(`순자산이 ${won(nw)}으로 1억원 아래입니다.\n\n6개월 안에 다시 채우지 못하면 등록취소 사유가 됩니다. 은행에서 내 돈을 더 넣을 수 있습니다.`)}else if(S.day-S.low>183)end('capital','순자산 미달로 등록취소',`순자산이 6개월 넘게 1억원에 못 미쳤습니다. 지금 순자산은 ${won(nw)}입니다.\n\n떼인 돈과 월세, 생활비가 모두 순자산을 깎습니다.`)}else S.low=null;
  if(S.day-(S.lastLoan??S.reg)>183&&!S.loans.some(live))end('idle','영업실적 없음으로 등록취소','6개월 넘게 대출 실적이 없어 등록이 취소됐습니다.');
  if(S.day===S.expire-91||(S.day>S.expire-91&&!S.tips.renew)){S.tips.renew=1;await say(`등록 만료가 다가옵니다. ${ymd(S.expire-91)}부터 ${ymd(S.expire-30)} 사이에 구청에 갱신을 신청하세요. 교육 이수증도 새로 필요합니다.`)}}
 if(open())S.leads=3+(stopped()?0:S.ad.budget>=500000?6:S.ad.budget>=200000?3:0);
 const pm=date(S.day-1);S.hist.push({ym:`${pm.getUTCFullYear()}.${pm.getUTCMonth()+1}`,nw:worth(),cash:S.cash,int:sum('int')-int0});
 if(S.reg!=null||S.loans.length)await say(`${pm.getUTCMonth()+1}월 결산\n받은 돈 ${won(got)} (이자 ${won(sum('int')-int0)})\n현금 ${won(before)} → ${won(S.cash)}\n순자산 ${won(worth())}`+(msg.length?'\n\n'+msg.slice(0,6).join('\n')+(msg.length>6?`\n그 밖에 ${msg.length-6}건`:''):''));
 await need();hud()}
async function risks(){
 for(const l of S.loans){if(l.st==='bad')continue;
  if(l.over&&chance(.12)){const r=Math.min(l.paid,l.over);l.over=0;spend('refund',r);l.rate=Math.min(l.rate,20);await strike(`법정 상한 연 20%를 넘긴 이자 (${l.name}). 받은 초과분 ${won(r)}도 돌려줍니다.`)}
  else if(l.broker&&chance(.07)){l.broker=false;await strike(`미등록 중개업자를 거친 대출 (${l.name})`)}
  else if(l.sloppy&&chance(.03)){l.sloppy=false;const n=await fine('contract','A',`계약서 자필 기재 누락 (${l.name})`);await halt(n>1?182:91,'계약서 위반')}}
 if(S.ad.budget&&S.ad.style==='miss'&&chance(.15)){S.ad.style='ok';const n=await fine('ad','A','광고 필수사항 누락');await halt(n>1?182:91,'광고 위반')}
 if(S.ad.budget&&S.ad.style==='fake'&&chance(.25)){S.ad.style='ok';await strike('정부 지원 대출로 오인하게 하는 광고')}
 if(S.lent&&chance(.3)){S.lent=false;await strike('등록증을 남에게 빌려준 명의대여')}
 if(chance(.045)){const k=await ask('구청 점검반이 사무실에 왔습니다. 계약서 원본, 소득서류, 게시물을 보여 달라고 합니다.',[{t:'점검에 응한다'},{t:'돌려보낸다',d:'지금은 바쁘다고 거절합니다'}],{ref:['inspect','case-refuse','fine-table'],cancel:false});
  if(k===1){await fine('refuse','C','점검 거부');await halt(91,'점검 거부');return}
  const bad=[];if(!S.sign)bad.push(['sign','B','게시 의무 누락']);if(S.loans.some(l=>l.noDocs))bad.push(['docs','B','소득서류 미수령']);if(S.loans.some(l=>l.sloppy))bad.push(['contract','A','계약서 자필 기재 누락']);S.loans.forEach(l=>{l.noDocs=l.sloppy=false});
  if(!bad.length){log('구청 점검 통과');await say('서류와 게시물이 모두 갖춰져 있습니다. 지적 사항 없이 점검이 끝났습니다.')}for(const b of bad){await fine(...b);if(b[1]==='A')await halt(91,'계약서 위반')}}}
async function court(l){const c=l.court;
 if(c.type==='order'&&!c.sued&&chance(.25)){c.sued=true;c.end=S.day+90;const f=Math.round(stamp(l.bal)*.9)+56400;spend('court',f);await say(`${l.name} 손님이 지급명령에 이의를 냈습니다. 소송으로 넘어가 비용 ${won(f)}을 더 냈고 석 달쯤 걸립니다.`);return}
 if(c.type==='auction'){if(l.collBad){writeOff(l,'담보 무효');await say(`담보 명의자가 동의한 적이 없다고 다퉈 경매가 취소됐습니다. 남의 이름으로 된 담보는 본인에게 직접 확인해야 합니다.`);return}
  const ratio=.7+rnd()*.25,sale=l.coll.value*ratio,left=Math.max(0,sale*.985-l.coll.senior),want=l.bal+l.arr,v=Math.min(want,left);S.cash+=Math.min(c.cost,Math.max(0,left));const g0=settle(l,v);await say(`담보 집이 시세의 ${pct(ratio)}에 낙찰됐습니다. 선순위 ${man(l.coll.senior)}을 뺀 뒤 ${won(g0)}을 받았습니다.`);log(`${l.name} 경매로 ${won(g0)} 회수`);if(live(l))writeOff(l,'경매 후 잔액');return}
 const ok=chance({forget:.8,short:.6,job:.3,gone:.05}[l.cause||'short']);if(ok){const v=settle(l,(l.bal+l.arr)*(.5+rnd()*.5));log(`${l.name} 압류로 ${won(v)} 회수`);await say(`${l.name} 손님의 통장과 급여에서 ${won(v)}을 회수했습니다.`)}else await say(`판결은 받았지만 ${l.name} 손님 앞으로 된 재산이 없습니다. 이긴 재판도 돈이 되지 않을 수 있습니다.`);
 if(live(l))writeOff(l,'강제집행 후 잔액')}
async function expire(){if(!S.renewed)end('expired','등록 만료','갱신 신청 기한을 놓쳐 등록이 끝났습니다. 만료 3개월 전부터 1개월 전까지 신청해야 합니다.');S.renewed=false;S.tips.renew=0;S.expire=dayOf(date().getUTCFullYear()+3,date().getUTCMonth()+1,date().getUTCDate());S.cleared=true;jingle([523,659,784,1046,1318]);log('3년 등록 갱신 성공');await say('3년을 버티고 등록을 갱신했습니다. 목표 달성입니다.\n\n성적표를 확인하세요. 계속 운영할 수도 있습니다.');await report('3년 갱신 성공')}

// ── 상담 손님
const BASE=[.002,.003,.006,.010,.016,.022,.028,.035],OK2=[.9,.8,.6,.3,.12,.05,.02,.01],BANDLOW=[901,801,701,601,501,401,301,200],SUR='김이박최정강조윤장임한오서신권황안송류홍'.split('');
function customer(){const r=rnd(),b=r<.02?0:r<.07?1:r<.2?2:r<.45?3:r<.7?4:r<.86?5:r<.95?6:7,age=ri(21,74),income=ri(15,42)*1e5,dti=.05+rnd()*.55,coll=chance(.2)&&age>30,k=rnd(),kind=coll?(k<.25?'third':'plain'):k<.08?'fraud':k<.2?'broker':'plain';
 const look=LOOKS();if(age>58){look.h='#b9b3ac';look.old=1}const c={name:pick(SUR)+'○○',age,income,band:b,score:Math.min(950,BANDLOW[b]+ri(0,90)),dti,del:b<3?0:ri(0,b>4?3:1),kind,look,patience:4,purpose:pick(['병원비','가게 재료비','전세 이사비','카드값 막기','자녀 학비','차 수리비','밀린 월세']),seen:{}};
 if(coll){const v=ri(15,40)*1e7,s=Math.round(v*(.35+rnd()*.4)/1e7)*1e7;c.coll={value:v,senior:s};c.want=ri(2,6)*5e6}else c.want=pick([1,2,2,3,3,4,5,5,6,7,8,10])*1e6;
 const sv=MK.sectors.savings.rates[b],cd=MK.sectors.card.rates[b];c.alt=chance(OK2[b])?Math.min(19.9,Math.round((Math.min(sv??99,cd??99)+(rnd()*3-1.5))*10)/10):null;return c}
const risk=(c,m)=>c.kind==='fraud'?.35:Math.min(.3,BASE[c.band]*(1+Math.max(0,c.dti+m/c.income-.35)*3)*(1+c.del*.5)*(c.coll?.7:1));
function card(c){const s=c.seen,i=[`${c.age}세, ${c.purpose}`,`원하는 돈 ${man(c.want)}`];if(s.inc)i.push(`월소득 ${man(c.income)}`);if(s.cred){i.push(`신용점수 ${c.score}점, 연체이력 ${c.del}번`,`빚 갚는 돈이 소득의 ${Math.round(c.dti*100)}%`)}if(s.coll&&c.coll)i.push(`집 ${man(c.coll.value)}, 선순위 ${man(c.coll.senior)}`);scene.title=`${c.name} 손님`;scene.info=i;scene.bar=c.patience/4;scene.barName='인내심'}
async function encounter(forced){
 if(!forced&&open()&&S.leads<=0){if(!S.tips['q'+S.hist.length]){S.tips['q'+S.hist.length]=1;await say('이번 달 상담 손님은 모두 만났습니다. 사무실에서 광고를 정하거나 다음 달까지 기다리세요.')}return}
 const c=forced||customer();held.clear();blip(200,.2);flash=still||hooks.ask?0:24;if(flash)await new Promise(r=>setTimeout(r,420));scene={bg:'desk',look:c.look};card(c);
 if(!open()){if(!forced&&S.tips.early&&chance(.6)){scene=null;return}S.tips.early=1;const k=await ask(`손님: "${man(c.want)}만 급하게 빌려주세요. 등록증 같은 건 안 따질게요."\n\n아직 등록과 사업자등록이 끝나지 않았습니다.`,[{t:'등록이 끝나면 오시라고 한다'},{t:'지금 바로 빌려준다'}],{ref:['reg-need','lend-name'],cancel:false});if(k===1)end('illegal','무등록 영업','등록 없이 돈을 빌려줬습니다. 10년 이하 징역 또는 5억원 이하 벌금이고 이자는 한 푼도 받을 수 없습니다.\n\n급한 손님이 먼저 부탁해도 마찬가지입니다.');await say('잘 참았습니다. 등록증이 나온 뒤에 다시 만나세요.');return}
 if(stopped()){await say(`영업정지 기간이라 새 대출을 할 수 없습니다. ${ymd(S.stopUntil)}까지 기다리세요.`);return}
 S.leads--;if(!S.tips.consult){S.tips.consult=1;await say('첫 상담입니다. 확인할수록 손님의 사정을 알게 되지만 인내심이 줄어듭니다. 충분히 알아본 뒤 조건을 제시하세요.')}
 if(c.kind==='broker')await say(`손님: "아는 분이 여기 가 보라고 해서 왔어요. ${man(c.want)} 필요해요."`);else await say(`손님: "${c.purpose} 때문에 ${man(c.want)}이 필요해요."`);
 for(;;){card(c);if(c.patience<=0){await say('손님: "다른 데 알아볼게요."\n손님이 기다리다 떠났습니다.');await pass(1);return}
  const k=await ask('무엇을 할까요?',[{t:'소득 서류 받기',d:c.seen.inc?'확인함':'급여명세, 소득금액증명'},{t:'신용과 빚 확인',d:c.seen.cred?'확인함':'신용점수, 연체, 갚는 돈'},{t:'담보와 경로 확인',d:c.seen.coll?'확인함':'무엇을 맡기는지, 누구 소개인지'},{t:'조건 제시하기'},{t:'정중히 거절하기'}],{ref:['afford','fin-compete','illegal-broker','coll-own','pl-limit'],cancel:false});
  if(k===0){if(!c.seen.inc)c.patience--;c.seen.inc=1;card(c);await say(c.kind==='fraud'?`월소득 ${man(c.income)}이라는 급여명세를 받았습니다.\n${c.fr===undefined&&(c.fr=chance(.75))||c.fr?'그런데 회사 전화번호가 없는 번호이고 글씨체가 줄마다 다릅니다.':'서류는 깔끔해 보입니다.'}`:`월소득 ${man(c.income)}을 서류로 확인했습니다.`)}
  else if(k===1){if(!c.seen.cred)c.patience--;c.seen.cred=1;card(c);const b=MK.bands[c.band],s=MK.sectors;await say(`신용점수 ${c.score}점(${b})입니다. 다른 빚으로 매달 소득의 ${Math.round(c.dti*100)}%를 갚고 있습니다.\n\n이 점수대 평균금리는 은행 ${s.bank.rates[c.band]??'자료 없음'}%, 저축은행 ${s.savings.rates[c.band]??'자료 없음'}%입니다.\n(금융상품한눈에 ${MK.disclosed})\n\n${c.alt?`손님: "저축은행 한 곳에서 연 ${c.alt}%로 된다고는 했어요."`:'손님: "은행이랑 저축은행은 다 안 된대요."'}`)}
  else if(k===2){if(!c.seen.coll)c.patience--;c.seen.coll=1;card(c);if(c.kind==='broker')await say('손님: "소개해 준 분한테 수수료를 벌써 드렸어요. 등록된 중개업자인지는 몰라요."\n\n등록된 중개업체 목록에 없는 이름입니다.');else if(c.coll){await say(`담보는 시세 ${man(c.coll.value)}인 집이고 앞선 빚이 ${man(c.coll.senior)}입니다.\n\n시세의 80%에 낙찰된다면 내 몫으로 남는 돈은 ${man(Math.max(0,c.coll.value*.8-c.coll.senior))}입니다.`+(c.kind==='third'?'\n\n등기부를 보니 집 주인이 손님의 어머니입니다.':''));if(c.kind==='third'&&!c.asked){const a=await ask('집 주인에게 어떻게 확인할까요?',[{t:'어머니에게 직접 확인한다'},{t:'손님 말을 믿는다'}],{ref:['coll-own'],cancel:false});c.asked=a===0?(chance(.5)?'yes':'no'):'skip';if(a===0)await say(c.asked==='yes'?'어머니가 담보 제공에 동의한다고 확인해 주었습니다.':'어머니: "그런 얘기 들은 적 없어요."\n담보로 쓸 수 없습니다.');if(c.asked==='no')c.coll=null}}else await say('담보는 없습니다. 소개받은 중개업자 없이 직접 찾아왔습니다.')}
  else if(k===4){await say(c.kind==='fraud'||c.kind==='broker'?'거절했습니다. 잘한 결정입니다.':'손님을 돌려보냈습니다.');log(`${c.name} 상담 거절`);await pass(1);return}
  else if(k===3&&await offer(c))return}}
async function offer(c){
 const top=Math.floor(Math.min(S.cash,Math.max(c.want*1.5,3e6))/5e5)*5e5;if(top<5e5){await say('빌려줄 현금이 없습니다.');return false}
 const amt=await num('얼마를 빌려줄까요?',{val:Math.min(top,c.want),min:5e5,max:top,step:5e5,fmt:man,note:v=>v>worth()*.1?'내 순자산의 10%를 넘습니다. 한 사람에게 몰리면 위험합니다.':`빌려준 뒤 현금 ${man(S.cash-v)}`});if(amt==null)return false;
 const tk=await ask('몇 달에 나눠 갚게 할까요?',['12개월','24개월','36개월'],{ref:['afford']});if(tk<0)return false;const term=[12,24,36][tk];
 const rate=await num('연 이자율은 얼마로 할까요?',{val:18,min:5,max:24,step:.5,fmt:v=>'연 '+v.toFixed(1)+'%',note:v=>`매달 ${won(pay(amt,v,term))}`+(c.seen.inc?` (소득의 ${Math.round(pay(amt,v,term)/c.income*100)}%)`:'')+`\n대부업 평균 ${MK.lender.avg}%, 대형사 신용 ${MK.lender.bigCredit}%, 법정 상한 ${MK.lender.cap}%`+(v>20?'\n상한을 넘었습니다. 불법입니다.':'')});if(rate==null)return false;
 const fk=await ask('돈을 줄 때 수수료를 미리 뗄까요?',[{t:'떼지 않는다'},{t:'2%를 뗀다',d:won(amt*.02)},{t:'5%를 뗀다',d:won(amt*.05)}],{ref:['rate-pre','rate-exclude']});if(fk<0)return false;
 const fee=amt*[0,.02,.05][fk],m=pay(amt,rate,term),e=eff(amt-fee,m,term);
 if(e>CAP+.0005){const k=await ask(`손님이 실제로 받는 ${won(amt-fee)} 기준으로 계산하면 실제 이자율이 연 ${pct(e)}입니다. 법정 상한 20%를 넘습니다.`,[{t:'조건을 다시 정한다'},{t:'그대로 진행한다'}],{ref:['rate','rate-pre','rate-break']});if(k!==1)return false}
 const lim=c.age<=29||c.age>=70?R.noDocsLimit.age29orLess_70orMore:R.noDocsLimit.default;let noDocs=false;
 if(amt>lim&&!c.seen.inc){const k=await ask(`${c.age}세 손님에게 ${man(lim)}을 넘게 빌려주려면 소득 서류가 필요합니다. 아직 받지 않았습니다.`,[{t:'돌아가서 서류를 받는다'},{t:'서류 없이 진행한다'}],{ref:['afford','fine-table']});if(k!==1)return false;noDocs=true}
 if(c.seen.inc&&c.seen.cred&&c.dti+m/c.income>.6){const k=await ask(`이 대출까지 합치면 손님은 소득의 ${Math.round((c.dti+m/c.income)*100)}%를 빚 갚는 데 씁니다. 갚을 능력을 넘는 대출은 금지됩니다.`,[{t:'조건을 다시 정한다'},{t:'그대로 진행한다'}],{ref:['afford']});if(k!==1)return false}
 if(c.alt&&rate>c.alt+.5){c.patience-=2;card(c);await say(`손님: "저축은행이 연 ${c.alt}%인데 여기는 더 비싸네요."`);return false}
 if(amt<c.want*.5&&!chance(.4)){c.patience--;card(c);await say('손님: "그 돈으로는 부족해요."');return false}
 if(!chance(Math.min(.98,1-(rate-13.6)*.02))){c.patience--;card(c);await say('손님: "이자가 부담스러운데 조금만 낮춰 주세요."');return false}
 const ck=await ask('손님이 조건을 받아들였습니다. 계약서를 어떻게 쓸까요?',[{t:'손님이 직접 적고 설명한다',d:'금액, 이자율, 기간, 연체이자율을 자필로'},{t:'내가 대신 적고 서명만 받는다',d:'빨리 끝납니다'}],{ref:['contract','handwrite','contract-items','keep-docs'],cancel:false});
 const l={id:S.nid++,name:c.name,look:c.look,age0:c.age,kind:c.kind,prin:amt,bal:amt,rate,term,pay:m,age:0,start:S.day,last:S.day,st:'ok',miss:0,missP:0,arr:0,paid:0,pd:risk(c,m),coll:c.coll||null,collBad:c.kind==='third'&&c.asked!=='yes',score:c.score,calls:[],cause:null};
 if(e>CAP+.0005)l.over=Math.round(amt*(e-CAP)*term/24)+1;if(c.kind==='broker')l.broker=true;if(ck===1)l.sloppy=true;if(noDocs)l.noDocs=true;
 S.cash-=amt-fee;if(fee)book('fee',fee);S.loans.push(l);S.lastLoan=S.day;log(`${c.name}에게 ${won(amt)} 대출 (연 ${rate}%, ${term}개월)`);jingle([523,784]);await say(`${won(amt-fee)}을 보냈습니다. 매달 1일에 ${won(m)} 정도가 들어옵니다.`);await pass(1);return true}

// ── 연체 관리
const CALL={forget:'"아, 깜빡했네요. 바로 보낼게요."',short:'"월급이 늦어져서요. 조금만 기다려 주세요."',job:'"일을 그만두게 됐어요. 지금은 방법이 없네요."',gone:'없는 번호라는 안내가 나옵니다.'};
async function collect(l){scene={bg:'phone',look:{...l.look,mood:'bad'}};
 for(;;){if(l.st!=='late')return;l.calls=l.calls.filter(d=>S.day-d<7);scene.title=`${l.name} 연체 ${l.miss}개월째`;scene.info=[`밀린 돈 ${won(owed(l))}`,`남은 원금 ${man(l.bal)}`,`이번 7일 연락 ${l.calls.length}번 / ${R.collection.contactsPer7Days}번`];if(l.known)scene.info.push({forget:'사정: 깜빡함',short:'사정: 일시적 부족',job:'사정: 실직',gone:'사정: 연락 두절'}[l.cause]);scene.bar=null;
  const k=await ask('어떻게 할까요?',[{t:'낮에 전화한다',d:'하루가 지나갑니다'},{t:'밤 10시에 전화한다',d:'집에 있을 시간입니다'},{t:'가족에게 전화한다',d:'대신 갚아 달라고 합니다'},{t:'채무조정을 제안한다',d:'이자를 낮추고 기간을 늘립니다'},{t:'법원 절차를 밟는다',d:'3개월 이상 연체부터'},{t:'그만둔다'}],{ref:['col-7','col-time','col-family','col-who','workout','accel','order','small','rehab']});
  if(k===-1||k===5)return;
  if(k===0){if(l.calls.length>=R.collection.contactsPer7Days){const a=await ask('이미 7일 동안 7번 연락했습니다. 한 번 더 하면 추심총량제를 어깁니다.',['전화를 내려놓는다','그래도 전화한다'],{ref:['col-7']});if(a!==1)continue;if(chance(.5)){await fine('col7','C','7일 7회를 넘긴 추심 연락');continue}}
   l.calls.push(S.day);l.known=true;const n=l.calls.length;await say(`나: "${S.name}의 대표입니다. 이번 달 상환금 때문에 전화드렸습니다."\n\n${CALL[l.cause]}`);if(chance({forget:.8,short:.28,job:.05,gone:0}[l.cause]/Math.sqrt(n))){const v=cure(l);log(`${l.name} 연체 ${won(v)} 회수`);jingle([659,880]);await say(`밀린 돈 ${won(v)}이 들어왔습니다.`);await pass(1);return}await pass(1)}
  else if(k===1||k===2){l.calls.push(S.day);const a=await ask(k===1?'밤 9시부터 아침 8시 사이의 추심 연락은 불법입니다.':'가족에게 빚을 알리는 것은 불법입니다.',['하지 않는다','그래도 한다'],{ref:[k===1?'col-time':'col-family','stop-table']});if(a!==1){l.calls.pop();continue}
   if(chance(.35)){const v=cure(l);await say(`겁을 먹은 손님이 ${won(v)}을 보냈습니다. 하지만 통화가 녹음됐을 수 있습니다.`)}else await say('통화는 됐지만 돈은 들어오지 않았습니다.');if(chance(.55))await strike(k===1?'밤 시간 추심 연락':'가족에게 채무를 알린 추심');await pass(1);return}
  else if(k===3){const a=await ask('밀린 이자를 원금에 합치고 이자율을 3분의 1 낮춰 24개월로 다시 나눕니다. 받는 이자는 줄지만 회복할 가능성이 커집니다.',['제안한다','그만둔다'],{ref:['workout']});if(a!==0)continue;if(l.cause==='gone'){l.known=true;await say('연락이 닿지 않아 제안할 수 없습니다.');continue}if(l.cause==='job'&&chance(.4)){l.known=true;await say('손님: "소득이 없어서 그 조건도 어려워요."');await pass(3);continue}
   const r=Math.round(l.rate/3*2*10)/10;book('int',0);l.bal+=0;l.term=24;l.age=0;l.rate=r;const back=l.arr;l.arr=0;l.waived=back;l.pay=pay(l.bal,r,24);l.pd=Math.max(.008,l.pd*.8);l.miss=0;l.missP=0;l.st='ok';l.cause=null;l.known=false;log(`${l.name} 채무조정 (연 ${r}%, 24개월)`);await say(`합의했습니다. 밀린 이자 ${won(back)}은 받지 않기로 했고, 연 ${r}%로 매달 ${won(l.pay)}씩 갚습니다.`);await pass(3);return}
  else if(k===4){if(l.miss<3){await say('아직 이릅니다. 3개월 이상 연체되면 진행할 수 있습니다.');continue}if(await sue(l))return}}}
const stamp=v=>v<1e7?v*.005:v*.0045+5000;
async function sue(l){const v=l.bal+l.arr,a=Math.ceil(stamp(v)*.1*.9/100)*100+R.court.paymentOrderUnits*R.court.serviceUnit*2,b=Math.ceil(stamp(v)*.9/100)*100+R.court.smallClaimUnits*R.court.serviceUnit;
 const home=l.coll&&l.coll.value<=6e8;const k=await ask(`청구할 돈은 ${won(v)}입니다. 어떤 절차로 할까요?`,[{t:'지급명령',d:`비용 ${won(a)}, 두 달쯤. 이의하면 소송`},{t:'소액사건재판',d:`비용 ${won(b)}, 석 달 반쯤`},l.coll?{t:'담보 집 경매',d:`예납금 300만원(가정), ${home?'14개월쯤':'9개월쯤'}`}:null],{ref:['order','small','small-cost','house-auc','accel']});if(k<0)return false;
 if(k===1&&v>R.court.smallClaimMax){await say('3,000만원이 넘어 소액사건으로 할 수 없습니다.');return false}
 const n=await ask('남은 원금까지 한꺼번에 청구하려면 기한이익 상실을 먼저 알려야 합니다.',[{t:'등기우편으로 예고한다',d:'10영업일을 기다립니다'},{t:'예고 없이 바로 신청한다'}],{ref:['accel'],cancel:false});
 const cost=[a,b,3e6][k];if(S.cash<cost){await say('비용을 낼 현금이 모자랍니다.');return false}spend('court',cost);if(n===1){await say(`법원이 예고 통지가 없었다며 받아 주지 않았습니다. 비용 ${won(cost)}만 나갔습니다.`);log(`${l.name} 신청 각하`);return true}
 l.st='court';l.court={type:['order','small','auction'][k],end:S.day+14+[50,95,home?420:270][k],cost:k===2?cost:0};log(`${l.name} ${['지급명령','소액사건','경매'][k]} 신청`);await say('예고 통지를 보내고 법원에 신청했습니다. 결과가 나오면 월말 결산 때 알려 드립니다.');await pass(1);return true}

// ── 건물
async function loop(text,make){for(;;){const o=make().filter(Boolean),k=await ask(typeof text==='function'?text():text,[...o,'나가기'],{});if(k<0||k===o.length)return;if(await o[k].f()===true)return}}
const PLACE={
'집':()=>loop(()=>`${ymd()} 집입니다. 쉬면 날짜가 지나갑니다.`,()=>[{t:'하루 쉬기',f:()=>pass(1)},{t:'일주일 쉬기',f:()=>pass(7)},{t:'다음 달 1일까지 쉬기',d:'이자가 들어오고 월말 결산을 합니다',f:()=>{const c=date();return pass(dayOf(c.getUTCFullYear(),c.getUTCMonth()+2,1)-S.day)}},{t:'장부 보기',f:ledger}]),
'도서관':async()=>{await say('대부업 창업 DB를 찾아볼 수 있는 곳입니다.');await dbPanel()},
'대부협회':()=>loop('한국 대부 업계의 교육과 공제를 맡는 곳입니다.',()=>[
 {t:'대부업 교육 받기',d:`${won(R.fees.education)}, 2주`,f:async()=>{if(S.edu&&S.edu.done+183>=S.day&&!(renewOpen()&&S.edu.done<S.expire-183)){await say('이미 유효한 이수증이 있거나 교육 중입니다.');return}const k=await ask('온라인 강의와 집합교육을 듣습니다. 비용은 2025년 안내 기준이라 실제로는 협회에 확인해야 합니다.',['신청한다','나중에'],{ref:['edu','edu-cost']});if(k!==0)return;S.edu={done:S.day+14};spend('setup',R.fees.education,'대부업 교육비');await pass(14)}},
 S.bond?null:{t:'보증금 준비하기',d:'공제 가입 또는 1,000만원 예탁',f:async()=>{const k=await ask('손해배상 책임을 보장할 방법을 고르세요.',[{t:'협회 공제에 가입한다',d:`6년 공제료 ${won(R.bond.mutualFee6y)}, 돌려받지 못합니다`},{t:'1,000만원을 예탁한다',d:'내 돈으로 남지만 빌려줄 수 없습니다'}],{ref:['bond','bond-cost','bond-after']});if(k===0){S.bond='mutual';spend('setup',R.bond.mutualFee6y,'공제료');await say('공제증서를 받았습니다.')}else if(k===1){S.bond='cash';S.cash-=R.bond.sido;log('보증금 1,000만원 예탁');await say('예탁증서를 받았습니다.')}}},
 {t:'협회 가입 물어보기',f:()=>say('개인 시·도 등록은 협회 가입이 선택입니다. 법인은 가입해야 합니다.')}]),
'부동산':()=>loop(()=>S.office?`지금 사무실: ${S.office.name}`:'영업소로 쓸 사무실을 찾으시나요?',()=>{const mk=(name,dep,rent,fee,type,d)=>({t:name,d,f:async()=>{if(S.apply){await say('등록 심사 중에는 사무실을 바꿀 수 없습니다.');return}if(S.office&&S.office.type===type){await say('이미 쓰고 있는 사무실입니다.');return}const old=S.office?S.office.dep:0;if(S.cash+old<dep+fee){await say('현금이 모자랍니다.');return}const k=await ask(`${name}\n보증금 ${man(dep)}, 월세 ${man(rent)}, 중개보수와 잡비 ${man(fee)}\n\n계약할까요?`,['계약한다','다시 생각한다'],{ref:['office','office-share','office-sub','news-office']});if(k!==0)return;S.cash+=old-dep;S.office={name,dep,rent,type};spend('setup',fee,name+' 계약 비용');if(S.reg!=null){S.changeDue=S.day+15;await say('사무실을 옮겼습니다. 15일 안에 구청에 변경등록을 해야 합니다.')}else await say('계약했습니다. 등록 신청 때 임대차계약서를 냅니다.');await pass(1)}});
 return [mk('작은 상가 사무실',1e7,55e4,585e3,'ok','보증금 1,000만원, 월세 55만원, 1년'),mk('공유오피스 1인실',1e6,25e4,0,'share','보증금 100만원, 월세 25만원'),mk('우리 아파트 방 한 칸',0,0,0,'apt','돈이 들지 않습니다'),mk('3개월 단기 사무실',2e6,45e4,2e5,'short','보증금 200만원, 월세 45만원')]}),
'구청':()=>loop('지역경제과 대부업 담당 창구입니다.',()=>[
 S.reg==null&&!S.apply?{t:'대부업 등록 신청',f:apply}:null,S.apply?{t:'심사 상황 묻기',f:()=>say(`처리 기간은 14일입니다. ${ymd(S.apply.day)} 결과가 나옵니다.`)}:null,
 reportDue()?{t:'반기 보고서 내기',d:reportDue().by+'까지',f:async()=>{const r=reportDue();S.reports[r.k]='제출';log('반기 보고서 제출');await say(`대출잔액 ${won(S.loans.filter(live).reduce((a,l)=>a+l.bal,0))}, 거래자 ${S.loans.filter(live).length}명으로 보고서를 냈습니다.`);await pass(1)}}:null,
 S.changeDue?{t:'변경등록 하기',f:async()=>{if(S.office.type!=='ok'&&S.office.type!=='share'){await say('이 장소는 영업소로 인정되지 않습니다. 다른 사무실을 구해 오세요.');return}S.changeDue=null;log('변경등록');await say('바뀐 사무실로 등록 내용을 고쳤습니다.');await pass(1)}}:null,
 renewOpen()?{t:'등록 갱신 신청',d:`${ymd(S.expire-30)}까지`,f:renew}:null,
 {t:'무엇이 필요한지 묻기',f:()=>showItems('등록에 필요한 것',['cap-person','docs','edu','office','bond','name','fee','process-days'])},
 S.reg!=null?{t:'폐업 신고',f:async()=>{const k=await ask('폐업하면 3년 동안 다시 대표자가 될 수 없습니다. 정말 끝낼까요?',['계속 운영한다','폐업한다'],{ref:['close','bond-after']});if(k===1)end('closed','자진 폐업','폐업 신고를 하고 등록증을 돌려주었습니다. 남은 대출은 이자 한도와 추심 규제를 지키며 정리합니다.')}}:null]),
'세무서':()=>loop('민원봉사실입니다.',()=>[S.reg!=null&&!S.biz?{t:'사업자등록 신청',f:async()=>{S.biz=true;S.leads=3;log('사업자등록 완료');await pass(2);jingle([523,659,784]);await say('금융업으로 사업자등록증이 나왔습니다. 이제 영업할 수 있습니다.\n\n먼저 사무실에 게시물을 걸고, 오른쪽 아래 상담 골목에서 손님을 만나세요.')}}:null,
 taxDue('edu')!=null?{t:'교육세 신고',d:won(eduTax(taxDue('edu'))),f:async()=>{const y=taxDue('edu'),v=eduTax(y);S.eduTax[y]=v;spend('tax',v,`${y}년 교육세`);await say(`지난해 이자와 수수료의 0.5%인 ${won(v)}을 냈습니다.`)}}:null,
 taxDue('inc')!=null?{t:'종합소득세 신고',d:won(incomeTax(taxDue('inc'))),f:async()=>{const y=taxDue('inc'),v=incomeTax(y);S.incTax[y]=v;spend('tax',v,`${y}년 종합소득세`);await say(`${y}년 이익 ${won(profit(y))}에서 기본공제 150만원을 빼고 계산했습니다. 지방소득세까지 ${won(v)}입니다.\n\n다른 소득이 있으면 실제 세금은 더 많아집니다.`)}}:null,
 {t:'세금 일정 묻기',f:()=>showItems('세금 일정',['bizreg','tax-edu','tax-income','tax-rate','tax-bad'])}]),
'은행':()=>loop(()=>`현금 ${won(S.cash)}\n은행 1년 정기예금 평균은 연 ${MK.deposit.bank12m}%입니다.`,()=>[
 {t:'내 돈 더 넣기',d:`지금까지 ${man(S.invested)}`,f:async()=>{const v=await num('사업에 얼마를 더 넣을까요?',{val:Math.max(1e6,Math.ceil(Math.max(0,MIN-worth())/5e5)*5e5+5e5),min:5e5,max:1e8,step:5e5,fmt:man,note:x=>`넣은 뒤 순자산 ${won(worth()+x)}`});if(v){S.cash+=v;S.invested+=v;log(`추가 출자 ${won(v)}`)}}},
 {t:'생활비 정하기',d:S.living?`매달 ${man(S.living)}`:'지금은 꺼내지 않음',f:async()=>{const a=[0,1e6,15e5,25e5],k=await ask('이 사업에서 매달 생활비로 얼마를 꺼낼까요? 꺼낸 만큼 순자산이 줄어듭니다.',['꺼내지 않는다','100만원','150만원','250만원'],{ref:['cap-keep','pl-gross']});if(k>=0)S.living=a[k]}},
 open()?{t:'운영자금 빌리기',d:S.debt?`빌린 돈 ${man(S.debt)}`:'연 12% (게임 가정)',f:async()=>{const k=await ask('빌린 돈은 연 12%로 매달 이자만 냅니다. 소형 업체의 조달금리가 두 자릿수라는 보도를 바탕으로 한 가정입니다. 빌린 돈은 순자산을 늘려 주지 않습니다.',['1,000만원 빌린다',S.debt?'1,000만원 갚는다':'그만둔다'],{ref:['pl-borrow','risk-margin','asset-cap']});if(k===0){if(S.debt>=3e7){await say('은행: "더는 어렵습니다."');return}S.debt+=1e7;S.cash+=1e7;log('1,000만원 차입')}else if(k===1&&S.debt){if(S.cash<1e7){await say('현금이 모자랍니다.');return}S.debt-=1e7;S.cash-=1e7;log('1,000만원 상환')}}}:null,
 {t:'지금 금리 물어보기',f:()=>showItems('지금 시장 금리',['fin-bank','fin-savings','fin-card','fin-insurance','fin-lender','fin-compete','fin-deposit'])}]),
'내 사무실':async()=>{if(!S.office){await say('아직 사무실이 없습니다. 부동산에서 먼저 구하세요.');return}await loop(()=>`${S.name||S.office.name}\n${next().t}`,()=>[
 S.loans.some(l=>l.st==='late')?{t:`연체 관리 (${S.loans.filter(l=>l.st==='late').length}건)`,f:async()=>{const a=S.loans.filter(l=>l.st==='late'),k=await ask('누구에게 연락할까요?',a.map(l=>({t:l.name,d:`${l.miss}개월째, 밀린 돈 ${man(owed(l))}`})));if(k>=0){const s=scene;await collect(a[k]);scene=s}}}:null,
 {t:'장부 보기',f:ledger},
 S.reg!=null?{t:'광고 정하기',d:S.ad.budget?`매달 ${man(S.ad.budget)}`:'광고 없음',f:async()=>{const k=await ask('매달 광고비를 정하세요. 광고가 많으면 상담 손님이 늘어납니다.',[{t:'하지 않는다',d:'한 달 3명'},{t:'20만원',d:'한 달 6명'},{t:'50만원',d:'한 달 9명'}]);if(k<0)return;const b=[0,2e5,5e5][k];if(b){const t=await ask('광고 문구를 고르세요.',[{t:'상호, 등록번호, 이자율, 경고문구를 모두 넣는다'},{t:'"당일 입금, 누구나 가능"만 크게 쓴다'},{t:'"정부지원 서민대출 안내"라고 쓴다'}],{ref:['ad','ad-fake','risk-idtheft']});if(t<0)return;S.ad.style=['ok','miss','fake'][t]}S.ad.budget=b;log(`광고비 월 ${man(b)}`);await say(b?'다음 달 1일부터 광고비가 나가고 손님이 늘어납니다.':'광고를 멈췄습니다.')}}:null,
 S.reg!=null&&!S.sign?{t:'게시물 걸기',d:'등록증, 이자율, 등록번호',f:async()=>{S.sign=true;log('영업소 게시물 설치');await say('등록증과 이자율, 이자 계산 방법, 연체이자율, 등록번호를 손님이 보는 곳에 걸었습니다.')}}:null,
 S.reg!=null&&!S.rule?{t:'내부기준 만들기',d:'추심·채무조정 기준',f:async()=>{const k=await ask('개인채무자보호법에 따라 채권추심과 채무조정 내부기준을 만듭니다. 사흘이 걸립니다.',['만든다','나중에'],{ref:['inner-rule','workout']});if(k===0){S.rule=true;log('내부기준 마련');await pass(3)}}}:null])},
'법원':()=>loop('민사신청과 안내 창구입니다.',()=>[{t:'돈을 법으로 받는 방법',f:()=>showItems('법으로 받는 방법',['accel','order','small','small-cost','attach','house-auc'])},{t:'개인회생 안내',f:()=>showItems('개인회생',['rehab','risk-rehab','tax-bad'])},{t:'진행 중인 사건 보기',f:async()=>{const a=S.loans.filter(l=>l.st==='court');await say(a.length?a.map(l=>`${l.name}: ${ymd(l.court.end)} 이후 첫 결산 때 결과`).join('\n'):'진행 중인 사건이 없습니다. 신청은 내 사무실의 연체 관리에서 합니다.')}}])};
async function apply(){const who=await ask('어떤 형태로 등록하시겠어요?',[{t:'개인',d:'순자산 1억원 이상'},{t:'법인',d:'자기자본 3억원 이상'}],{ref:['who-choose','cap-person','cap-corp']});if(who<0)return;if(who===1){await say('법인은 자기자본 3억원과 설립등기, 협회 가입이 필요합니다. 이 게임은 개인 등록으로 진행합니다.');return}
 const miss=[];if(!S.edu||S.edu.done>S.day)miss.push('교육 이수증');else if(S.edu.done+183<S.day)miss.push('6개월 안의 교육 이수증 (기한 지남)');if(!S.office)miss.push('사무실 임대차계약서');if(!S.bond)miss.push('보증금 또는 공제 증서');if(worth()-R.fees.registrationMax<MIN)miss.push(`순자산 1억원 증명 (수수료를 빼면 ${won(worth()-R.fees.registrationMax)})`);
 if(miss.length){await say('담당자: "아직 부족한 서류가 있습니다."\n\n'+miss.map(x=>'· '+x).join('\n')+(worth()-R.fees.registrationMax<MIN?'\n\n준비하면서 쓴 교육비와 공제료, 중개보수만큼 1억원에서 줄었습니다. 은행에서 내 돈을 더 넣으세요.':''));return}
 const nm=['한결금융','한결대부','정부희망대출'],k=await ask('상호를 정하세요.',nm,{ref:['name','ad-fake']});if(k<0)return;S.name=nm[k];
 const fail=k===0?'상호에 "대부"가 들어 있지 않습니다. 대부업자는 상호에 "대부"를 넣어야 합니다.':k===2?'정부가 하는 대출로 오인하게 하고 "대부"도 들어 있지 않은 상호입니다.':S.office.type==='apt'?'아파트 같은 공동주택은 영업소로 쓸 수 없습니다.':S.office.type==='short'?'사무실을 6개월 이상 쓸 수 있는 권리가 없습니다.':S.office.type==='share'&&chance(.4)?'담당자가 공유오피스를 독립된 영업소로 보지 않았습니다. 지역마다 판단이 다를 수 있어 계약 전에 물어봐야 합니다. 다른 사무실을 구하세요.':null;
 spend('setup',R.fees.registrationMax,'등록 수수료');S.apply={day:S.day+R.processDays,fail};log(`대부업 등록 신청 (${S.name})`);await say('신청서를 접수했습니다. 처리 기간은 14일입니다. 집에서 쉬면서 기다리세요.')}
async function renew(){const miss=[];if(!S.edu||S.edu.done>S.day||S.edu.done+183<S.day)miss.push('6개월 안에 받은 교육 이수증');if(worth()-R.fees.registrationMax<MIN)miss.push(`순자산 1억원 (지금 ${won(worth())})`);if(S.office.type!=='ok'&&S.office.type!=='share')miss.push('영업소로 쓸 수 있는 사무실');if(miss.length){await say('담당자: "갱신하려면 이것이 필요합니다."\n\n'+miss.map(x=>'· '+x).join('\n'));return}spend('setup',R.fees.registrationMax,'갱신 수수료');S.renewed=true;log('등록 갱신 신청');await say(`갱신 신청을 마쳤습니다. ${ymd(S.expire)}까지 운영하면 3년 목표를 이룹니다.`);await pass(1)}
async function talk(n){const q={up:'down',down:'up',left:'right',right:'left'};n.dir=q[S.dir];const t={
 teacher:['교육 강사: "이수증은 받은 날부터 6개월 안에 써야 해요. 사무실을 너무 늦게 구하면 다시 들어야 합니다."',['edu']],
 senior:[pick(['선배 업자: "한 사람한테 순자산의 10%를 넘기지 마. 한 건만 떼여도 1억원이 깨져."','선배 업자: "연체됐다고 바로 법원에 가지 말고 낮에 한 번 전화해 봐. 절반은 깜빡한 거야."','선배 업자: "저축은행에서 거절당한 사람만 온다고 생각해. 금리보다 떼이는 돈이 더 무서워."']),['pl-limit','fin-compete','col-7']],
 clerk:['구청 직원: "1월과 7월에는 반기 보고서를 꼭 내세요. 안 내면 과태료 200만원입니다."',['report','change','renew']],
 owner:['분식집 주인: "우리 아들이 300만원 빌렸는데 서류를 안 받더라고. 300만원까지는 그래도 된대."',['afford','afford-7d']]}[n.id];
 if(t){await say(t[0]);const k=await ask('더 알아볼까요?',['DB에서 찾아본다','괜찮다']);if(k===0)await showItems('관련 내용',t[1]);return}
 if(S.reg==null||S.lent){await say('수상한 사람: "등록증 나오면 나 한번 찾아와. 좋은 얘기가 있어."');return}
 const k=await ask('수상한 사람: "등록증 사본만 빌려줘. 이름만 쓰는 거야. 300만원 줄게."',['거절한다','빌려준다'],{ref:['lend-name','stop-table'],cancel:false});if(k===1){S.cash+=3e6;S.lent=true;log('명의대여로 300만원 받음');await say('현금 300만원을 받았습니다. 마음이 편하지 않습니다.')}else await say('수상한 사람: "생각 바뀌면 말해."')}

// ── 결과
function result(){const nw=worth(),yrs=Math.max(1/12,S.day/365),gain=nw+S.taken-S.invested,dep=S.invested*((1+MK.deposit.bank12m/100)**yrs-1),n=S.loans.length,lost=S.loans.reduce((a,l)=>a+(l.lost||0),0),lent=S.loans.reduce((a,l)=>a+l.prin,0);
 const avg=lent?S.loans.reduce((a,l)=>a+l.prin*l.rate,0)/lent:0;return [['기간',`${ymd(0)} ~ ${ymd()}`],['넣은 돈',won(S.invested)],['지금 순자산',won(nw)],['생활비로 꺼낸 돈',won(S.taken)],['번 돈 (세후)',won(gain)],['연 수익률',pct(gain/S.invested/yrs)],[`같은 돈을 정기예금에 넣었다면 (세전 ${MK.deposit.bank12m}%)`,won(dep)],['빌려준 건수와 금액',`${n}건, ${man(lent)}`],['평균 대출금리','연 '+avg.toFixed(1)+'%'],['받은 이자·수수료',won(sum('int')+sum('fee'))],['떼인 돈',`${won(lost)} (${lent?pct(lost/lent):'0%'})`],['준비비·월세·광고비',won(sum('setup')+sum('rent')+sum('ad'))],['세금',won(sum('tax'))],['과태료와 이자 반환',won(sum('fine')+sum('refund'))],['위반',S.viol.length+'건']]}
const recText=title=>[`골목 대부 창업기 기록: ${title}`,...result().map(r=>r.join(': ')),'',`금리 기준: ${MK.source} ${MK.disclosed}, ${MK.checked} 조회. 대부업 평균 ${MK.lender.avg}% (${MK.lender.source})`,'',...S.viol.map(v=>`위반 ${ymd(v.d)} ${v.t}`),'','결정 기록',...S.log.map(x=>`${ymd(x.d)} ${x.t}`)].join('\n');
const report=title=>panel('성적표',b=>{b.append(el('h2',{textContent:title}));if(S.over)b.append(el('p',{textContent:S.over.text}));result().forEach(r=>b.append(row(...r)));const c=el('button',{className:'btn',textContent:'기록 복사하기'}),t=el('textarea',{readOnly:true,value:recText(title),id:'rec'});t.setAttribute('aria-label','플레이 기록');c.onclick=async()=>{try{await navigator.clipboard.writeText(t.value);c.textContent='복사했습니다'}catch(e){t.select();c.textContent='글을 선택했습니다. 복사하세요'}};b.append(c,el('p',{},el('small',{textContent:'이 기록을 붙여 주면 DB와 함께 장기 계획서를 쓰는 자료로 쓸 수 있습니다.'})),t)});
async function ending(){if(hooks.ask)return;await say(`${S.over.title}\n\n${S.over.text}`);await report(S.over.title);await title()}
const ASSUME='사실을 따른 것\n자본 요건, 이자 상한, 서류 기준, 과태료와 영업정지, 추심 규제, 법원 비용, 세율, 신고 기한은 DB에 있는 법령과 안내를 따릅니다. 신용점수별 금리는 금융감독원 금융상품한눈에의 2026년 12월 공시분을 회사별로 단순 평균한 값입니다.\n\n게임이 가정한 것\n손님의 수와 소득, 연체가 생길 확률, 저축은행 승인 확률, 채무자의 반응, 점검이 나올 확률, 월세와 중개보수, 통신비 월 5만원, 경매 예납금 300만원과 걸리는 기간, 개인회생 때 받는 돈, 차입금리 연 12%, 소득세 기본공제 150만원은 게임 진행을 위한 가정입니다. 실제 창업 계획에는 직접 확인한 값을 쓰세요.\n\n실제와 다르게 줄인 것\n형사처벌은 영업정지나 등록취소로 바꿔 보여 줍니다. 교육세 중간예납과 부가 신고는 넣지 않았습니다.';
async function menu(){await loop(()=>`${ymd()}\n${next().t}`,()=>[{t:'장부',f:ledger},{t:'DB 찾기',f:dbPanel},{t:'중간 성적표',f:()=>report('중간 점검')},{t:'도움말',f:()=>panel('도움말',b=>{b.append(el('h2',{textContent:'하는 법'}),el('p',{textContent:'마을을 걸어 건물 문으로 들어가면 일을 할 수 있습니다. 느낌표가 떠 있는 곳이 다음에 갈 곳입니다. 등록을 마치면 오른쪽 아래 상담 골목을 걸어 손님을 만납니다.\n매달 1일에 이자가 들어오고 월세가 나갑니다. 3년 뒤 등록을 갱신하면 성공입니다.\n결정할 때마다 "근거 보기"로 DB를 확인할 수 있습니다. 진행은 자동으로 저장됩니다.'}),el('h2',{textContent:'사실과 가정'}),el('p',{textContent:ASSUME}))})},{t:mute?'소리 켜기':'소리 끄기',f:async()=>{mute=!mute;try{localStorage.setItem(SOUND,mute?'1':'0')}catch(e){}}},{t:'처음 화면으로',d:'저장하고 나갑니다',f:async()=>{save();S.quit=true;return true}}])}
const openMenu=()=>run(menu).then(()=>{if(S&&S.quit){delete S.quit;save();title()}});
async function title(){busy=true;scene=null;S=null;hud();let old=null;try{old=JSON.parse(localStorage.getItem(KEY));if(!old||old.v!==1||old.over)old=null}catch(e){}
 for(;;){const o=[old?{t:'이어하기',d:`${man(old.cash)} 보유`}:null,{t:'새로 시작'},{t:'DB 찾기'}].filter(Boolean),k=await ask('자본금으로 대부업을 준비하고 3년을 버텨 보세요.',o,{cancel:false}),n=o[k].t;
  if(n==='DB 찾기'){await dbPanel();continue}if(n==='이어하기'){S=old;break}
  if(old){const a=await ask('저장된 진행이 지워집니다.',['그만둔다','새로 시작한다']);if(a!==1)continue}
  const c=await ask('시작 자본금을 고르세요.',[{t:'1억원',d:'개인 대부업의 최소 순자산'},{t:'1억 2,000만원'},{t:'1억 5,000만원'}],{ref:['cap-person','cap-buffer']});if(c<0)continue;S=newState([1e8,1.2e8,1.5e8][c]);log(`자본금 ${won(S.cash)}으로 시작`);break}
 P.fx=S.x;P.fy=S.y;P.moving=null;hud();if(!S.tips.intro){S.tips.intro=1;await say(`2027년 1월, ${won(S.cash)}을 들고 대부업을 시작하려고 합니다.\n\n돈을 빌려주기 전에 교육, 사무실, 보증금, 등록이 필요합니다. 느낌표가 떠 있는 건물로 가세요.`)}busy=false;save()}
// ── 입력
function key(k){if(panelKey){panelKey(k);return}if(onKey){onKey(k);return}if(busy||!S)return;if(k==='a')front();else if(k==='menu')openMenu()}
const KM={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right',Enter:'a',' ':'a',z:'a',Escape:'b',x:'b',Backspace:'b',m:'menu'};
addEventListener('keydown',e=>{const k=KM[e.key];if(!k)return;if(panelKey){if(e.key==='Escape')key('b');return}if(/^(A|INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName))return;e.preventDefault();if(DIR[k])held.add(k);if(!e.repeat||onKey&&DIR[k])key(k)});
addEventListener('keyup',e=>held.delete(KM[e.key]));addEventListener('blur',()=>held.clear());
let rep;for(const b of document.querySelectorAll('#pad button')){const k=b.dataset.k,off=()=>{held.delete(k);clearInterval(rep)};b.addEventListener('pointerdown',e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch(x){}clearInterval(rep);if(DIR[k]){held.clear();held.add(k);rep=setInterval(()=>{if(onKey)key(k)},220)}key(k)});for(const t of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(t,off);b.addEventListener('contextmenu',e=>e.preventDefault());b.addEventListener('click',e=>{if(e.detail===0)key(k)})}
addEventListener('pagehide',()=>{if(S&&!busy)save()});
window.DHGame={get S(){return S},set S(v){S=v},hooks,newState,enter,encounter,customer,worth,pass,run,next,ledger,report,eff,pay,collect,incomeTax,seed(n){let a=n;rnd=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}},rate:()=>MK,get busy(){return busy},act:n=>run(()=>PLACE[n]()),recText};
requestAnimationFrame(frame);if(!window.DHGameTest)title();
})();
