'use strict';
/* 골목 대부 창업기. 그림과 소리는 모두 이 파일이 직접 그리고 만든 것입니다. 법령과 금리 값은 startup-db.json에서 읽습니다. */
(async()=>{
// ── 기본 도구
const $=s=>document.querySelector(s),T=16,SC=4,W=240,H=208,MW=28,MH=24,KEY='dh-startup-game-v1',SOUND='dh-startup-game-mute';
const cv=$('#cv'),g=(cv.width=W*SC,cv.height=H*SC,cv.getContext('2d')),uiBox=$('#ui'),hooks={};
const el=(t,p={},...c)=>{const e=document.createElement(t);Object.assign(e,p);e.append(...c.filter(x=>x!=null));return e};
const won=n=>Math.round(n).toLocaleString('ko-KR')+'원';
const man=n=>{const a=Math.abs(n),e=Math.floor(a/1e8),m=Math.floor(a%1e8/1e4);return (n<0?'-':'')+[e?e+'억':'',m||!e?m.toLocaleString('ko-KR')+'만':''].filter(Boolean).join(' ')+'원'};
const pct=x=>(Math.round(x*1000)/10).toFixed(1)+'%';
let rnd=Math.random;const ri=(a,b)=>a+Math.floor(rnd()*(b-a+1)),pick=a=>a[Math.floor(rnd()*a.length)],chance=p=>rnd()<p;
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
let DB;
try{DB=await (await fetch('startup-db.json')).json()}catch(e){uiBox.append(el('div',{className:'box msg',textContent:'DB 파일(startup-db.json)을 읽지 못했습니다. 프로그램을 다시 열어 주세요.'}));return}
const R=DB.rules,MK=R.market,IT=Object.fromEntries(DB.items.map(i=>[i.id,i])),CAP=R.rate.maxAnnual,MIN=R.capital.personLender,RL=R.real;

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
const houseNet=l=>Math.max(0,(l.coll?l.coll.value*RL.auctionRatio-l.coll.senior:0));
const live=l=>!['done','bad'].includes(l.st);
const worthOf=l=>!live(l)?0:l.st==='rehab'?l.bal*.9:l.st==='garn'?l.bal*.7:l.miss>=3||l.st==='court'?(l.coll&&!l.collBad?Math.min(l.bal,houseNet(l)):l.bal*.5):l.bal;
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
function infoBox(){if(!scene||!scene.info)return;const b=el('div',{className:'box info'});b.append(el('b',{textContent:scene.title}));if(scene.bar!=null){const k=el('div',{className:'bar'}),i=el('i');i.style.width=Math.max(0,scene.bar*100)+'%';k.append(i);b.append(...(small.matches?[k]:[el('div',{textContent:scene.barName}),k]))}if(small.matches){b.append(el('div',{textContent:scene.info.join(' · ')}));low.append(b)}else{b.append(el('div',{textContent:scene.info.join(' · ')}));uiBox.append(b)}}
const autoMood=(t,s)=>/부담|비싸|부족|어려워|방법이 없|안 된대|급하게/.test(t)?'worry':/다른 데 알아|그런 얘기 들은/.test(t)?'angry':/번호이고 글씨체|동의한 적/.test(t)?'shock':/보낼게요|축하|감사/.test(t)?'smile':s.bg==='phone'?'worry':s.bg==='desk'?'normal':'';
async function say(text,mood){if(hush)return;if(hooks.say)return hooks.say(text);for(const t of String(text).split('\n\n'))await new Promise(ok=>{clearUI();infoBox();const mt=/^([^:"\n]{1,9}): "/.exec(t),who=mt&&mt[1],m=el('div',{className:'box msg'}),sp=el('span'),L=scene&&scene.look;if(scene&&who&&VOICE[who]&&!(who==='비서'&&scene.bg!=='office'))scene.look={...VOICE[who]};if(scene&&scene.look)scene.look.mood=mood||autoMood(t,scene)||(scene.look===L?L.mood:undefined);if(who)m.append(el('b',{className:'who',textContent:who}));m.append(sp);uiBox.append(m);let full=false;typing=true;const fin=typeIn(sp,who?t.slice(who.length+2):t,()=>{full=true;typing=false;m.classList.add('more')});const go=()=>{if(!full){fin();return}blip(660);clearUI();ok()};m.onclick=go;onKey=k=>{if(k==='a'||k==='b')go()}})}
async function ask(text,opts,o={}){
 opts=opts.filter(Boolean).map(x=>typeof x==='string'?{t:x}:x);
 if(hush)return 0;if(hooks.ask)return hooks.ask(text,opts.map(x=>x.t),o);
 for(;;){const r=await new Promise(ok=>{clearUI();infoBox();const list=el('div',{className:'box opts'}),m=el('div',{className:'box msg',textContent:text});let cur=0;const bs=[];
  const all=[...opts,...(o.tip?[{t:'비서에게 묻기',tip:1}]:[]),...(o.ref?[{t:'근거 보기',ref:1}]:[])];
  all.forEach((x,i)=>{const b=el('button',{className:x.ref?'ref':x.tip?'ref tip':''},x.t,x.d?el('small',{textContent:x.d}):null);b.onclick=()=>{blip(700);clearUI();ok(x.ref?'ref':x.tip?'tip':i)};bs.push(b);list.append(b)});
  const mark=()=>{bs.forEach((b,i)=>b.classList.toggle('on',i===cur));bs[cur].scrollIntoView({block:'nearest'})};
  uiBox.append(list,m);mark();
  onKey=k=>{if(k==='up'||k==='down'){cur=(cur+(k==='up'?-1:1)+bs.length)%bs.length;blip(440,.03);mark()}else if(k==='a')bs[cur].click();else if(k==='b'&&o.cancel!==false){blip(300);clearUI();ok(-1)}}});
  if(r==='tip'){const a=o.tip();if(a)await secSay(...a);continue}if(r==='ref'){await showItems('이 결정의 근거',o.ref);continue}return r}}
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
const ST={ok:'정상',late:'연체',court:'법원 절차',garn:'급여 압류 중',rehab:'개인회생',done:'완납',bad:'손실 처리'};
const stName=l=>ST[l.st]+(l.st==='late'?` ${l.miss}개월째`:'');
const ledger=()=>panel('장부',b=>{
 b.append(el('h2',{textContent:'내 돈'}),row('현금',won(S.cash)),row('맡긴 보증금',won(deposits())),row('빌려준 돈의 평가액',won(S.loans.reduce((a,l)=>a+worthOf(l),0))),row('빌린 돈',won(S.debt)),row('순자산',won(worth())),row('지금까지 넣은 돈',won(S.invested)),row('생활비로 꺼낸 돈',won(S.taken)));
 b.append(el('small',{textContent:'순자산은 현금 + 보증금 + 대출잔액 − 차입금입니다. 3개월 이상 연체는 절반으로 낮춰 잡은 게임의 단순 계산입니다.'}));
 if(S.hist.length>1){const mx=Math.max(...S.hist.map(h=>h.nw));b.append(el('h2',{textContent:'월별 순자산'}));const c=el('div',{className:'chart'});for(const h of S.hist.slice(-36)){const i=el('i',{title:`${h.ym} ${won(h.nw)}`,className:h.nw<MIN?'low':''});i.style.height=Math.max(2,h.nw/mx*100)+'%';c.append(i)}b.append(c,el('small',{textContent:`${S.hist.slice(-36)[0].ym}부터 ${S.hist.at(-1).ym}까지. 주황색은 1억원에 못 미친 달입니다.`}))}
 b.append(el('h2',{textContent:'연도별 손익'}));for(const [y,k] of Object.entries(S.books)){b.append(row(y+'년 이자·수수료',won((k.int||0)+(k.fee||0))));for(const [n,t] of [['setup','등록 준비비'],['rent','월세·통신비'],['ad','광고비'],['court','법원 비용'],['interest','차입 이자'],['tax','세금'],['fine','과태료'],['refund','이자 반환'],['excess','원금에 충당한 초과이자'],['crime','벌금'],['legal','변호사비·합의금'],['bad','떼인 돈']])if(k[n])b.append(row('　'+t,'−'+won(k[n])))}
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
// 입체 그림: 빛은 왼쪽 위에서 온다. 한 번 그린 뒤 절반 해상도로 줄여 저장해 옛날 게임의 입체 그림처럼 보이게 한다.
const shade=(h,k)=>'#'+[1,3,5].map(i=>Math.max(0,Math.min(255,Math.round(parseInt(h.slice(i,i+2),16)*k+(k>1?(k-1)*40:0)))).toString(16).padStart(2,'0')).join('');
const lin=(c,a,b,d,e,...s)=>{const r=c.createLinearGradient(a,b,d,e);s.forEach((x,i)=>r.addColorStop(i/(s.length-1),x));return r};
const poly=(c,f,...p)=>{c.fillStyle=f;c.beginPath();for(let i=0;i<p.length;i+=2)i?c.lineTo(p[i],p[i+1]):c.moveTo(p[i],p[i+1]);c.closePath();c.fill()};
const rr=(c,f,x,y,w,h,r)=>{c.fillStyle=f;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()};
const oval=(c,f,x,y,a,b)=>{c.fillStyle=f;c.beginPath();c.ellipse(x,y,a,b,0,0,7);c.fill()};
function ball(c,x,y,a,b,col){c.save();c.beginPath();c.ellipse(x,y,a,b,0,0,7);c.clip();c.fillStyle=shade(col,.68);c.fillRect(x-a,y-b,a*2,b*2);oval(c,col,x-a*.2,y-b*.2,a*.96,b*.96);oval(c,shade(col,1.28),x-a*.38,y-b*.46,a*.34,b*.24);c.restore();if(a>2.2&&!noInk){c.strokeStyle='#1d1630';c.lineWidth=.8;c.beginPath();c.ellipse(x,y,a-.3,b-.3,0,0,7);c.stroke()}}
let noInk=false;
const tube=(c,x,y,w,h,r,col)=>{rr(c,col,x,y,w,h,r);rr(c,shade(col,.68),x+w*.62,y,w*.38,h,r)};
const SP=new Map();
function sprite(id,w,h,draw,ink=1){let s=SP.get(id);if(s)return s;const mk=()=>{const a=document.createElement('canvas');a.width=Math.ceil(w*SC);a.height=Math.ceil(h*SC);return a},a=mk(),c=a.getContext('2d');c.scale(SC,SC);draw(c);s=a;
 if(ink===1){/* 그림자(반투명)를 뺀 바깥 먹선 */const m=mk(),d=m.getContext('2d');d.drawImage(a,0,0);const p=d.getImageData(0,0,m.width,m.height);for(let i=3;i<p.data.length;i+=4){p.data[i-3]=29;p.data[i-2]=22;p.data[i-1]=48;p.data[i]=p.data[i]>200?255:0}d.putImageData(p,0,0);s=mk();const e=s.getContext('2d'),n=SC*.55;for(let i=0;i<12;i++)e.drawImage(m,Math.cos(i*Math.PI/6)*n,Math.sin(i*Math.PI/6)*n);e.drawImage(a,0,0)}
 s.W=w;s.H=h;if(SP.size>260)SP.clear();SP.set(id,s);return s}
const put=(c,s,x,y)=>c.drawImage(s,Math.round(x*SC),Math.round(y*SC));
function tile(c,t,x,y,px,py){const at=(a,b)=>map[y+b]?.[x+a],road=v=>v==='p';
 if(t==='p'){q(c,px,py,16,16,(x+y)%2?'#e8d3a6':'#e4cd9d');for(const [a,b] of [[3,5],[11,11],[7,2]])if((x*a+y*b)%3===0){q(c,px+a,py+b,2,1.3,'#f7e9c6');q(c,px+a+.3,py+b+1.3,2,.7,'#b99b66')}
  if(!road(at(0,-1))){q(c,px,py,16,2,'#a98b58');q(c,px,py+2,16,1,'#c9ad78')}if(!road(at(-1,0))){q(c,px,py,1.6,16,'#b4965f')}if(!road(at(0,1)))q(c,px,py+15,16,1,'#fbeecb');if(!road(at(1,0)))q(c,px+15,py,1,16,'#f7e6bd');return}
 q(c,px,py,16,16,(x+y)%2?'#8cc069':'#87bb64');if((x*5+y*3)%4===0)for(const a of [4,7]){q(c,px+a+.7,py+9,2,.7,'#6a9c4c');q(c,px+a,py+6,1,3.4,'#a9d685');q(c,px+a+1,py+6.6,.7,2.8,'#5f9146')}
 if(t==='f')for(const [a,b,k] of [[4,5,'#fff3c9'],[11,10,'#f2a0a8']]){q(c,px+a-1,py+b+2.6,5,1,'#6a9c4c');q(c,px+a+1,py+b,1,3,k);q(c,px+a,py+b+1,3,1,k);q(c,px+a+.3,py+b+2,2.4,.7,shade(k,.75));q(c,px+a+1,py+b+1,1,1,'#e4a02e')}
 if(t==='w'){q(c,px,py,16,16,(x+y)%2?'#5f9a4e':'#5a944a');for(const [a,b] of [[0,2],[6,5],[11,1],[3,9],[9,10]]){q(c,px+a-.3,py+b+5,5,1,'#3f7439');q(c,px+a,py+b+1.6,1,3.6,'#7fc063');q(c,px+a+1.3,py+b-.6,1,5.8,'#a4dd80');q(c,px+a+2.3,py+b,1,5.2,'#3f8044');q(c,px+a+3.5,py+b+2,1,3.2,'#2f6a3b')}}
 if(t==='~'){const s=c;s.fillStyle=lin(s,0,py*SC,0,(py+16)*SC,at(0,-1)==='~'?'#55aacd':'#2f7ba3',at(0,-1)==='~'?'#6fc0dc':'#55aacd');s.fillRect(px*SC,py*SC,16*SC,16*SC);if(at(0,-1)!=='~'){q(c,px,py,16,2.4,'#8a6f48');q(c,px,py+2.4,16,1.2,'#1f5d80')}if(at(-1,0)!=='~')q(c,px,py,2,16,'#7a613f');q(c,px+4,py+6,6,1,'#d5f2f8');q(c,px+8,py+12,5,.8,'#b4e2ee')}}
const tree=()=>sprite('tree',24,32,c=>{oval(c,'rgba(25,50,25,.33)',14,27,10,4);tube(c,9,18,5,9.5,1.5,'#7a5338');ball(c,11.5,17.5,9,6.5,'#2f6f4b');ball(c,11.3,11.5,7.6,6,'#3a8156');ball(c,11,6,5.4,4.8,'#4d9a67')});
const post=()=>sprite('post',20,20,c=>{oval(c,'rgba(25,50,25,.35)',11,17.5,7,2);tube(c,8.5,9,2.5,8.5,.5,'#7a5338');rr(c,'#5f3f28',3.4,3.6,15,8,1);rr(c,lin(c,0,2,0,10,'#fdeec6','#e3c68c'),2,2,15,8,1);for(const y of [4.5,7])rr(c,'#9a7046',4.5,y,10,1,0)});
function houseArt(n,b){const w=b.w*T,d=(b.w>>1)*T,f=w-9,k=b.c;return sprite('h'+n,w+18,92,c=>{c.translate(3,18);
 poly(c,'rgba(30,45,25,.3)',6,62,w,50,w+14,58,f+17,71,14,71);
 poly(c,lin(c,f,0,w,0,'#c9b48b','#a58e67'),f+2,24,w,16,w,56,f+2,64);// 옆벽
 rr(c,lin(c,0,26,0,64,'#fff8e6','#eddcb6'),2,24,f,40,0);rr(c,lin(c,0,30,0,40,'rgba(70,45,30,.5)','rgba(70,45,30,0)'),2,30,f,10,0);
 rr(c,lin(c,0,57,0,64,'#b9a27c','#93805f'),2,58,f,6,0);poly(c,'#7f6d50',f+2,58,w,50,w,56,f+2,64);rr(c,'rgba(255,255,255,.55)',2,57.3,f,.8,0);
 poly(c,'#8fb9c6',f+4,39,w-1.5,35.6,w-1.5,44,f+4,48);poly(c,'rgba(255,255,255,.4)',f+4,39,w-1.5,35.6,w-1.5,37.6,f+4,41.5);
 // 지붕: 앞면, 옆면
 const A=[-2,30],B2=[f+6,30],C=[f-7,-8],D2=[10,-8],E=[w+4,20];
 poly(c,lin(c,f-7,0,w+4,0,shade(k,.72),shade(k,.45)),...B2,...E,...C);poly(c,lin(c,0,-8,0,30,shade(k,1.4),k,shade(k,.84)),...A,...B2,...C,...D2);
 for(let i=1;i<7;i++){const t=i/7,y=-8+38*t,x0=10-12*t,x1=f-7+13*t;poly(c,'rgba(20,10,30,.24)',x0,y,x1,y,x1,y+1,x0,y+1);poly(c,'rgba(255,255,255,.22)',x0,y+1,x1,y+1,x1,y+1.7,x0,y+1.7);poly(c,'rgba(10,5,20,.25)',x1,y,f-7+(w+11-f)*t,-8+28*t,f-7+(w+11-f)*t,-7+28*t,x1,y+1);
  for(let x=x0+((i%2)*4)+4;x<x1-1;x+=8)rr(c,'rgba(20,10,30,.16)',x,y-4.4,.8,4.4,0)}
 poly(c,shade(k,1.5),9,-9.5,f-6,-9.5,f-6,-7.4,9,-7.4);c.strokeStyle=shade(k,1.25);c.lineWidth=1.4;c.beginPath();c.moveTo(...C);c.lineTo(...B2);c.stroke();
 rr(c,lin(c,0,30,0,33.5,shade(k,.75),shade(k,.45)),-2,30,f+8,3.5,0);poly(c,shade(k,.36),f+6,30,w+4,20,w+4,23,f+6,33.5);
 tube(c,f-20,-13,7,12,0,'#b8664c');rr(c,'#8f4a38',f-21,-14,9,2.5,.5);oval(c,'#3a2420',f-16.5,-13.4,2.8,.8);
 // 창과 문
 for(const x of b.w===6?[7,28,f-17]:[7,f-17]){rr(c,'#5a4030',x,39,15,13,.6);rr(c,lin(c,x,40,x+13,51,'#d9f4fa','#8cc8dd','#5b9bb8'),x+1.2,40.2,12.6,10.6,0);poly(c,'rgba(255,255,255,.6)',x+3,40.2,x+6.5,40.2,x+3.5,50.8,x+1.2,50.8,x+1.2,46);rr(c,'#5a4030',x+6.9,40,1.2,11,0);rr(c,'rgba(40,25,20,.4)',x+1.2,40.2,12.6,1.5,0);rr(c,'#fffaf0',x-1,51.5,17,2,.4);rr(c,'rgba(70,45,30,.35)',x-1,53.5,17,1.6,0)}
 rr(c,'#4a3022',d,42,16,22,1);rr(c,lin(c,d,0,d+16,0,'#b67b4f','#8a5636','#6b4029'),d+1.8,43.8,12.6,20.2,.6);rr(c,lin(c,d,45,d+12,54,'#dff6fb','#7fbdd3'),d+4,46,8,7,.5);rr(c,'rgba(0,0,0,.35)',d+1.8,43.8,12.6,1.6,0);ball(c,d+12,56.5,1.1,1.1,'#f2c14a');
 poly(c,'#e9dcc0',d-1,63,d+17,63,d+18.5,67,d-2.5,67);rr(c,'#a8946f',d-2.5,67,21,2,0);
 const sw=n.length*9+9,s=d+8-sw/2;rr(c,'rgba(30,15,20,.4)',s+1.5,30,sw,12.5,1.5);rr(c,'#2a1f3d',s,27.5,sw,13,1.5);rr(c,lin(c,0,28,0,40,'#ffffff','#f0e2c5'),s+1.1,28.6,sw-2.2,10.6,1)})}
const ground=document.createElement('canvas');ground.width=MW*T*SC;ground.height=MH*T*SC;{const c=ground.getContext('2d');for(let y=0;y<MH;y++)for(let x=0;x<MW;x++)tile(c,map[y][x],x,y,x*T,y*T)}
const STAND=[];for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){if(map[y][x]==='T')STAND.push({x:x*T-4,y:y*T-13,b:y,w:24,h:32,s:tree});if(map[y][x]==='S')STAND.push({x:x*T-2,y:y*T-3,b:y,w:20,h:20,s:post})}
for(const [n,b] of Object.entries(B))STAND.push({x:b.x*T-3,y:b.y*T-18,b:b.y+3,w:b.w*T+18,h:92,s:()=>houseArt(n,b),n,cx:door(b).x*T+8,sy:b.y*T+34});
function person(c,x,y,dir,step,k){put(c,sprite('p'+dir+step+k.h+k.s+(k.hair||0)+(k.gl||0)+(k.skin||''),20,27,c=>{const sk=k.skin||'#f3c9a0',o='#2a1f3d',s=k.s,h=k.h,L=step===1?1.6:0,R2=step===2?1.6:0,side=dir==='left'||dir==='right',m=dir==='left'?-1:1;
 oval(c,'rgba(25,40,25,.36)',11.5,24.3,7,2.3);tube(c,6.6,18-L,3,6,1.2,'#3b3350');tube(c,10.4,18-R2,3,6,1.2,'#3b3350');
 if(!side||m>0)ball(c,4.8,16+L*.6,1.7,3,shade(s,.95));if(!side||m<0)ball(c,15.2,16+R2*.6,1.7,3,shade(s,.8));tube(c,5.4,12.4,9.2,8,3,s);if(!side){ball(c,4.6,18.4+L*.4,1.3,1.3,sk);ball(c,15.4,18.4+R2*.4,1.3,1.3,sk)}else{ball(c,10,16.4+L*.5,1.8,3.1,shade(s,1.05));ball(c,10+m*.6,19,1.4,1.4,sk)}
 if(k.hair)ball(c,10,9.6,7.4,6.8,h);ball(c,10,8,6.6,6.3,sk);
 if(dir==='up')ball(c,10,7.6,6.9,6.5,h);else{c.save();c.beginPath();if(side)c.rect(0,0,20,5.4),c.rect(m>0?0:10.5,0,9.5,10.5);else c.rect(0,0,20,5.6);c.clip();ball(c,10,7.4,7.1,6.7,h);c.restore();
  if(side){oval(c,o,10+m*3.7,8.6,.8,1.4);ball(c,10+m*6.5,9.8,.8,.8,sk)}else{oval(c,o,7.4,8.8,1,1.5);oval(c,o,12.6,8.8,1,1.5);oval(c,'#fff',7.1,8.2,.4,.5);oval(c,'#fff',12.3,8.2,.4,.5);oval(c,'rgba(226,110,100,.35)',5.9,11,1.2,.8);oval(c,'rgba(226,110,100,.35)',14.1,11,1.2,.8)}
  if(k.gl&&!side){if(k.gl===2){rr(c,o,4.8,7.4,10.4,3,1.2);rr(c,'#8a86a8',5.8,7.8,2,.8,.3)}else{c.strokeStyle=o;c.lineWidth=.8;c.beginPath();c.arc(7.4,8.8,2,0,7);c.moveTo(14.6,8.8);c.arc(12.6,8.8,2,0,7);c.stroke()}}}
 }),x-2,y-9)}
/* 만화 인물: 먹선, 두 단계 명암, 표정. 모두 직접 그린 벡터 그림 */
const INK='#1d1630',P2=(c,d,f,lw=1.5,st=INK)=>{const p=new Path2D(d);if(f){c.fillStyle=f;c.fill(p)}if(lw){c.strokeStyle=st;c.lineWidth=lw;c.lineJoin=c.lineCap='round';c.stroke(p)}},inside=(c,d,f)=>{c.save();c.clip(new Path2D(d));f();c.restore()};
const HAIR={
 short:['', 'M33 47 C25 22 42 6 62 7 C84 7 96 24 87 47 L83 38 L79 44 L75 30 L66 40 L58 28 L50 41 L45 33 L39 45 L37 38 Z'],
 spiky:['', 'M33 48 L26 36 L32 35 L24 22 L35 23 L33 10 L45 15 L50 2 L59 11 L70 1 L74 13 L88 8 L85 21 L97 22 L89 33 L95 40 L87 48 L83 37 L77 43 L72 29 L64 41 L56 28 L49 42 L43 33 L38 44 Z'],
 part:['', 'M33 48 C24 24 40 6 62 7 C86 7 97 26 87 48 L84 36 C74 34 62 28 54 19 C50 30 42 36 37 40 Z'],
 slick:['', 'M34 46 C26 22 42 5 64 6 C88 7 95 26 86 46 L83 35 C78 24 70 20 62 21 C50 20 42 25 38 36 Z M44 14 C54 9 68 9 78 15 M41 20 C52 14 70 14 81 21'],
 swept:['M31 52 C22 46 24 34 30 28 L90 28 C96 34 98 46 89 52 L88 62 L82 60 L82 40 L38 40 L38 60 L32 62 Z','M33 46 C26 26 42 8 60 9 C80 8 94 26 87 46 L83 34 C74 30 66 24 62 19 C56 25 46 30 37 34 Z'],
 bob:['M29 44 C20 8 100 8 91 44 L95 76 C91 84 84 85 79 80 L41 80 C36 85 29 84 25 76 Z','M34 50 C30 24 46 9 62 9 C80 9 92 24 86 50 C80 43 77 36 75 27 C66 37 52 41 41 39 C38 42 36 46 34 50 Z'],
 long:['M29 42 C20 6 100 6 91 42 L98 104 C92 112 82 112 78 104 L42 104 C38 112 28 112 22 104 Z','M34 52 C29 24 46 8 61 8 C80 8 92 24 86 52 C80 44 74 36 62 20 C54 34 44 40 38 42 Z'],
 bun:['M46 10 C44 -3 76 -3 74 10 Z M30 46 C22 12 98 12 90 46 L88 62 L32 62 Z','M34 48 C30 24 46 9 60 9 C78 9 91 24 86 48 C82 38 72 30 60 23 C50 32 40 38 34 48 Z']};
const FACE='M36 40 C35 18 85 18 84 40 L83 56 C81 68 70 79 60 82 C50 79 39 68 37 56 Z';
function toon(c,k,md,talk){const sk=k.skin||'#f5cda6',sd=shade(sk,.8),h=k.h,hd=shade(h,.66),s=k.s,o=k.out||'suit',st=HAIR[k.st]?k.st:k.old?'swept':k.hair?'bob':'short';
 if(HAIR[st][0]){P2(c,HAIR[st][0],hd,1.8)}
 const body='M6 150 C6 112 20 99 44 93 L76 93 C100 99 114 112 114 150 Z';P2(c,body,o==='robe'?'#2b2438':s,0);inside(c,body,()=>{P2(c,'M70 90 C92 104 90 130 84 152 L120 152 L120 90 Z',shade(o==='robe'?'#2b2438':s,.72),0);P2(c,'M24 112 C28 124 28 138 26 152',null,1.3);P2(c,'M96 112 C92 124 92 138 94 152',null,1.3)});P2(c,body,null,2.2);
 P2(c,'M49 74 L48 94 Q60 108 72 94 L71 74 Z',sk,1.5);P2(c,'M49.6 79 Q60 92 70.6 79 L70.8 86 Q60 97 49.4 86 Z',sd,0);
 if(o==='knit'){P2(c,'M42 92 Q60 116 78 92 L82 96 Q60 124 38 96 Z',shade(s,1.25),1.6)}
 else if(o==='robe'){P2(c,'M44 92 L60 112 L76 92 L84 97 L68 120 L68 152 L52 152 L52 120 L36 97 Z','#7a5aa6',1.7);P2(c,'M47 91 L60 107 L73 91 L67 90 L60 99 L53 90 Z','#fff',1.2)}
 else{P2(c,'M45 90 L60 108 L75 90 L80 96 L66 118 L60 112 L54 118 L40 96 Z','#fff',1.5);if(k.hair||st==='bob'||st==='long'||st==='bun')P2(c,'M60 111 L50 106 L50 117 Z M60 111 L70 106 L70 117 Z',shade(s,1.35),1.4);else P2(c,'M56 109 L64 109 L66 116 L64 152 L56 152 L54 116 Z',o==='uniform'?'#1d2c44':shade(s,.55),1.4);
  P2(c,'M41 93 L29 103 L36 114 L31 118 L52 150 L56 150 L46 112 Z',shade(s,1.14),1.6);P2(c,'M79 93 L91 103 L84 114 L89 118 L68 150 L64 150 L74 112 Z',shade(s,.86),1.6);if(o==='uniform')P2(c,'M84 122 L91 119 L98 122 L97 130 L91 135 L85 130 Z','#f2c14a',1.3)}
 P2(c,'M36 48 C29 45 29 60 38 62 Z',sk,1.5);P2(c,'M84 48 C91 45 91 60 82 62 Z',sd,1.5);
 P2(c,FACE,sk,0);inside(c,FACE,()=>{P2(c,'M78 26 C80 50 74 68 56 83 L90 86 L92 24 Z',sd,0);P2(c,'M34 30 C50 46 70 42 86 30 L86 40 C70 50 50 50 34 40 Z',sd,0);if(md!=='worry'&&md!=='shock')for(const x of [43,77])for(let i=0;i<3;i++)P2(c,`M${x-3+i*3} 66 l-1.6 3`,null,.9,'#d9705f')});P2(c,FACE,null,1.9);
 // 눈과 눈썹
 const bad=md==='angry',sad=md==='sad'||md==='worry',sh=md==='shock',sm=md==='smile',ir=k.iris||shade(h,1.25);
 for(const m of [-1,1]){const X=60+m*13,t=d=>d.replace(/([MLQ ])(-?[\d.]+),/g,(a,p,x)=>p+(X+m*x)+',');
  if(sm)P2(c,t('M-6.5,55 Q0,46 6.5,55'),null,2.3);
  else{const e=sh?t('M-7,53 Q0,41 7,53 Q0,64 -7,53'):bad?t('M-7,52 L7,48 Q7,58 0,58 Q-6,58 -7,52'):sad?t('M-7,50 Q0,46 7,53 Q5,59 0,59 Q-6,59 -7,50'):t('M-7,51 Q0,44 7,50 Q7,59 0,59.5 Q-6,59 -7,51');P2(c,e,'#fff',.9);inside(c,e,()=>{const r=sh?2.2:4.1;oval(c,ir,X,53,r,sh?2.6:5.6);oval(c,INK,X,53.6,r*.55,sh?1.6:3.2);if(!sh){oval(c,'rgba(20,10,40,.35)',X,48.6,5,2);oval(c,'#fff',X-1.5,51,1.35,1.6);oval(c,'#fff',X+1.5,55.6,.7,.8)}});
   P2(c,sh?t('M-7,53 Q0,41 7,53'):bad?t('M-7.5,52.4 L7.5,47.8'):sad?t('M-7.5,50 Q0,45.4 7.5,53'):t('M-7.8,51.6 Q0,43 7.6,50'),null,2.3)}
  P2(c,bad?t('M-7.5,46 L7,39'):sad?t('M-7,39 Q0,38 7,43'):sh?t('M-7,37 Q0,31 7,35'):t('M-7.5,41.5 Q0,36.5 7.5,40'),null,k.old?2.8:2.4,shade(h,k.old?.72:.6))}
 if(k.old){P2(c,'M45 62 Q48 65 51 64 M75 62 Q72 65 69 64 M48 67 Q46 71 48 75 M72 67 Q74 71 72 75',null,1,shade(sk,.62))}
 P2(c,'M61 57 L58.4 63.6 L62 64.4',null,1.3);
 const op=talk?1:0;if(sh)P2(c,`M54 70 Q60 64 66 70 Q67 ${77+op*2} 60 ${78+op*2} Q53 ${77+op*2} 54 70 Z`,'#7a2434',1.6);else if(bad)op?P2(c,'M51 72 Q60 65 69 71 L67 76 Q60 78 53 77 Z','#7a2434',1.6):P2(c,'M52 74 Q60 69 69 72',null,1.9);else if(sad)op?P2(c,'M55 73 Q60 69 65 73 Q60 77 55 73 Z','#7a2434',1.5):P2(c,'M54 74 Q57 71 60 73.4 Q63 75.6 66 73',null,1.7);else if(sm)P2(c,`M51 69.5 Q60 73 69 69.5 Q67 ${76+op*1.5} 60 ${76.4+op*1.5} Q53 ${76+op*1.5} 51 69.5 Z`,'#9a3040',1.6);else op?P2(c,'M54 71 Q60 69.6 66 71 Q64 76 60 76 Q56 76 54 71 Z','#7a2434',1.5):P2(c,'M54 72.4 Q60 74.4 66 71.8',null,1.8);
 if(k.gl===2){for(const x of [47,73])P2(c,`M${x-9} 47 L${x+9} 47 L${x+7} 57 L${x-6} 58 Z`,'#17131f',1.6);P2(c,'M56 48.5 L64 48.5',null,2)}else if(k.gl){for(const x of [47,73])P2(c,`M${x-9.5} 46 Q${x} 43.5 ${x+9.5} 46 Q${x+10} 60 ${x} 61 Q${x-10} 60 ${x-9.5} 46 Z`,'rgba(200,235,250,.22)',1.5);P2(c,'M56.5 49 Q60 47 63.5 49',null,1.5);P2(c,'M42 57 L48 46.5 M68 57 L74 46.5',null,1.4,'rgba(255,255,255,.75)')}
 P2(c,HAIR[st][1],h,0);inside(c,HAIR[st][1],()=>{P2(c,'M74 0 C80 18 84 34 82 54 L102 54 L102 0 Z',hd,0);P2(c,'M40 25 Q52 13 69 16 L67 19.5 Q53 17.5 42 29 Z',shade(h,1.75),0)});P2(c,HAIR[st][1],null,1.9);
 if(sad||sh){P2(c,'M89 26 C94 33 95 38 91 39.5 C87 39 86 34 89 26 Z','#a9dcf2',1.3);if(sh)P2(c,'M27 24 C23 31 23 35 27 36 C31 35 30 30 27 24 Z','#a9dcf2',1.3)}if(bad)P2(c,'M78 14 L82 18 L78 22 M88 14 L84 18 L88 22 M82 11 L83 15 M83 25 L83 21',null,1.9,'#d2322c')}
/* 좁은 화면의 선택창은 오른쪽을 가리므로 고를 때는 인물이 왼쪽으로 물러섬 */
let CX=53;
function bust(k){const md=k.mood==='bad'?'worry':k.mood||'normal',talk=typing&&(tm>>3)%2===1,S1=1.12,asking=!!uiBox.querySelector('.opts,.step'),to=asking?-18:53;CX=still?to:CX+(to-CX)*.22;const sp=sprite('t'+[k.h,k.s,k.st,k.hair,k.gl,k.skin,k.old,k.out,md,talk],Math.ceil(122*S1),Math.ceil(152*S1),c=>{c.scale(S1,S1);c.translate(1,3);toon(c,k,md,talk)},2);const by=still||typing?0:Math.sin(tm/34)*.7;put(g,sp,CX,20+by)}
const LOOKS=()=>{const f=chance(.5);return{h:pick(['#3b2f40','#5a3e2c','#8a5a38','#2c3350','#7a3b3b']),s:pick(['#c95d7b','#40608a','#3f7d78','#c9772f','#7a5a9e','#6d8a3c']),hair:f?1:0,st:pick(f?['bob','long','bun']:['short','part','spiky','slick']),gl:chance(.25)?1:0,skin:pick(['#f5cda6','#ebba90','#fadbbc']),out:pick(['knit','suit','knit'])}};
let tm=0;const P={fx:5,fy:7,step:0,moving:null};
// 실내 배경: 뒷벽, 옆벽, 바닥이 있는 방과 두께가 있는 책상
const paper=(c,x,y)=>{poly(c,'rgba(40,20,10,.3)',x+3,y+3,x+34,y+3,x+39,y+15,x+1,y+15);poly(c,lin(c,0,y,0,y+13,'#e9e6df','#ffffff'),x+4,y,x+32,y,x+36,y+13,x,y+13);for(const i of [3,6,9])rr(c,'#9a98a8',x+7-i*.3,y+i,i===6?16:22,.9,0)};
function desk(c,y,col){poly(c,'rgba(30,15,20,.3)',0,y-3,W,y-3,W,y+4,0,y+4);poly(c,lin(c,0,y,0,y+30,shade(col,.95),shade(col,1.3)),14,y,W-14,y,W+10,y+30,-10,y+30);for(const a of [6,13,21])rr(c,'rgba(70,35,15,.13)',0,y+a,W,.9,0);rr(c,shade(col,1.45),0,y+30,W,1.6,0);rr(c,lin(c,0,y+31,0,H,shade(col,.78),shade(col,.42)),0,y+31.6,W,H,0);for(const x of [22,128])rr(c,lin(c,0,y+38,0,y+80,shade(col,.66),shade(col,.5)),x,y+39,90,46,3),rr(c,'rgba(255,255,255,.12)',x,y+84,90,1,0)}
function room(c,wall,floor){rr(c,lin(c,0,0,0,110,shade(wall,.92),shade(wall,1.06)),0,0,W,H,0);poly(c,lin(c,0,0,26,0,shade(wall,.66),shade(wall,.82)),0,0,22,14,22,92,0,112);poly(c,lin(c,W-26,0,W,0,shade(wall,.8),shade(wall,.6)),W,0,W-22,14,W-22,92,W,112);poly(c,shade(wall,1.14),0,0,W,0,W-22,14,22,14);poly(c,lin(c,0,92,0,120,shade(floor,.75),floor),22,92,W-22,92,W+10,126,-10,126);rr(c,shade(floor,.55),22,90,W-44,2.4,0)}
function pane(c,x,y,w,h){rr(c,'rgba(60,35,25,.3)',x+2,y+3,w,h,1);rr(c,'#6b4a33',x,y,w,h,1.5);rr(c,'#9a704c',x,y,w,1.4,1);rr(c,lin(c,0,y,0,y+h,'#8fd0ea','#dff3f6'),x+4,y+4,w-8,h-8,0);c.save();c.beginPath();c.rect(x+4,y+4,w-8,h-8);c.clip();ball(c,x+18,y+h+2,22,16,'#74b267');ball(c,x+w-16,y+h+4,26,20,'#5fa05a');for(const [a,b] of [[14,12],[21,10],[28,13]])oval(c,'rgba(255,255,255,.9)',x+a,y+b,6,3.4);poly(c,'rgba(255,255,255,.3)',x+w*.6,y,x+w*.72,y,x+w*.5,y+h,x+w*.38,y+h);c.restore();rr(c,'#6b4a33',x+w/2-1.2,y+3,2.4,h-6,0);rr(c,'#c79a6c',x-3,y+h-1,w+6,3.6,.6);rr(c,'rgba(60,35,25,.3)',x-3,y+h+2.6,w+6,2,0)}
function backdrop(s){return sprite('bg'+s.bg+(s.c||'')+(s.seat||''),W,H,c=>{
 if(s.bg==='office'){room(c,'#dfe9e2','#a8774c');pane(c,26,22,74,52);rr(c,INK,139,24,74,58,1.5);rr(c,'#f7f4ea',141,26,70,54,.5);P2(c,'M147 70 L160 58 L172 63 L186 46 L204 38',null,2,'#e4572e');for(const y of [34,42,50])rr(c,'#c9c4d4',147,y,26,1.4,0);tube(c,216,78,11,16,1,'#b8664c');for(const [a,b] of [[217,68],[225,70],[221,60]])ball(c,a,b,6,8,'#4d9a5c');return}
 if(s.bg==='police'){room(c,'#b9c3cf','#7d8794');rr(c,INK,128,24,86,44,1);rr(c,'#33465c',130,26,82,40,0);poly(c,'rgba(255,255,255,.18)',140,26,160,26,140,66,130,66,130,50);P2(c,'M60 0 L60 12',null,1.6);P2(c,'M46 24 L52 12 L68 12 L74 24 Z','#4d5a6b',1.6);poly(c,'rgba(255,240,180,.35)',46,24,74,24,120,130,0,130);return}
 if(s.bg==='cell'){rr(c,'#7d8794',0,0,W,H,0);for(let y=0;y<H;y+=16)for(let x=(y/16%2)*16-16;x<W;x+=32){rr(c,'#8a94a2',x+1,y+1,30,14,1)}rr(c,INK,154,26,44,32,1);rr(c,'#a9dcf2',156,28,40,28,0);for(const x of [164,174,184])rr(c,INK,x,28,3,28,0);poly(c,'rgba(255,255,220,.22)',156,56,196,56,140,170,60,170);return}
 if(s.bg==='court'){const k=s.seat==='pros'?'#7a3f34':s.seat==='def'?'#35597a':'#6b4a33';rr(c,shade(k,1.12),0,0,W,H,0);for(let x=0;x<W;x+=30){rr(c,shade(k,.8),x,0,2,H,0);rr(c,shade(k,1.3),x+2,0,1.2,H,0);rr(c,shade(k,.95),x+7,20,18,60,1);rr(c,shade(k,1.2),x+9,22,14,56,.5)}rr(c,shade(k,.6),0,92,W,5,0);rr(c,shade(k,1.5),0,91,W,1.4,0);for(const x of [8,208]){rr(c,INK,x-1,-2,26,120,0);rr(c,'#efe4d2',x,-2,24,120,0);for(const a of [5,11,17])rr(c,'#cbbba2',x+a,-2,2,120,0)}
  if(s.seat==='judge'){oval(c,INK,120,26,25,25);oval(c,'#f2c14a',120,26,23,23);P2(c,'M120 10 L120 40 M110 41 L130 41 M104 17 L136 17 M104 17 L98 30 L110 30 Z M136 17 L130 30 L142 30 Z','rgba(0,0,0,0)',2.2)}return}
 if(s.bg==='desk'){room(c,'#ecdcb8','#a8774c');pane(c,140,20,70,50);poly(c,'rgba(255,246,205,.3)',140,92,205,92,170,118,90,118);rr(c,'rgba(70,40,25,.28)',36,30,60,44,1);rr(c,'#7a5338',34,27,60,44,1.5);for(const y of [29.5,43.5,57.5]){rr(c,'#4f3424',36.5,y,55,11.5,0);for(let i=0;i<8;i++)tube(c,38+i*6.2,y+(i%3),5,11.5-(i%3),.4,['#c9523a','#3f7d78','#d99a2e','#6a5aa0'][(i+y|0)%4]);rr(c,'#9a704c',34,y+11.5,60,2,0)}}
 else if(s.bg==='phone'){rr(c,lin(c,0,0,0,120,'#231a3c','#4b3869'),0,0,W,H,0);for(let i=0;i<14;i++)oval(c,'#cdbdf0',(i*53)%128+4,8+(i*37)%58,.9,.9);const g2=c.createRadialGradient(28,26,2,28,26,30);g2.addColorStop(0,'rgba(255,236,170,.5)');g2.addColorStop(1,'rgba(255,236,170,0)');c.fillStyle=g2;c.fillRect(0,0,70,70);ball(c,28,26,9,9,'#f5dc92');
  for(const [x,y,w] of [[0,84,22],[30,70,20],[58,88,24],[90,76,22]]){rr(c,'#2c2144',x,y,w,60,0);poly(c,'#1d1530',x+w,y,x+w+6,y-4,x+w+6,140,x+w,140);poly(c,'#3d2f5c',x,y,x+6,y-4,x+w+6,y-4,x+w,y);for(let a=3;a<w-4;a+=6)for(let b=y+5;b<118;b+=8)rr(c,(a*3+b)%5<2?'#ffd27a':'#40325e',x+a,b,3,4,0)}
  rr(c,'rgba(0,0,0,.35)',136,13,98,112,5);rr(c,lin(c,132,0,232,0,'#5d4b80','#2f2448'),132,9,100,114,5);rr(c,lin(c,0,14,0,118,'#a8cbd8','#6b94a8'),137,14,90,104,2)}
 else{room(c,'#f0dfbd','#b98a5c');const k=s.c||'#35618f';rr(c,'rgba(50,30,20,.3)',40,24,80,40,1.5);rr(c,'#8a6142',38,21,80,40,1.5);rr(c,'#c9a878',40.5,23.5,75,35,0);['#e4572e','#3f7d78','#8a6bb8','#e0a12e'].forEach((m,i)=>{rr(c,'rgba(60,35,20,.3)',46+i*17,30,13,19,0);rr(c,lin(c,0,28,0,47,'#ffffff','#e8e0d0'),45+i*17,28,13,19,0);rr(c,m,47+i*17,30,9,6,0);rr(c,'#aaa4b4',47+i*17,38,9,1,0);rr(c,'#aaa4b4',47+i*17,41,7,1,0);ball(c,51.5+i*17,28.5,1.1,1.1,'#e4572e')});
  tube(c,28,82,11,14,2,'#b8664c');for(const [a,b] of [[30,72],[37,72],[33.5,66]])ball(c,a,b,5.5,7,'#4d9a5c');rr(c,lin(c,0,0,0,18,shade(k,1.25),shade(k,.8)),0,0,W,17,0);rr(c,shade(k,.5),0,17,W,2.4,0);rr(c,'rgba(40,25,20,.2)',0,19.4,W,3.5,0)}})}
const front3=s=>sprite('fr'+s.bg+(s.seat||''),W,H,c=>{if(s.bg==='cell'){for(let x=6;x<W;x+=30){rr(c,INK,x-1,0,9,H,0);rr(c,'#5a6472',x,0,7,H,0);rr(c,'#98a3b3',x+1,0,2,H,0)}rr(c,INK,0,18,W,9,0);rr(c,'#5a6472',0,19,W,7,0);rr(c,INK,0,0,W,18,0);return}
 if(s.bg==='court'){const k=s.seat==='judge'?'#5a3a28':'#8a5a38';rr(c,INK,0,108,W,3,0);rr(c,shade(k,1.3),0,110,W,9,0);rr(c,INK,0,119,W,2,0);rr(c,k,0,121,W,90,0);for(const x of [14,92,170]){rr(c,shade(k,.7),x,128,62,40,2);rr(c,shade(k,1.12),x+3,131,56,34,1)}if(s.seat==='judge'){rr(c,INK,168,104,34,6,1);rr(c,'#a8703f',169,105,32,4,1);P2(c,'M176 92 L196 92 L196 103 L176 103 Z','#b9814e',1.6);P2(c,'M196 96 L220 93 L220 97 L196 100 Z','#c99a62',1.4)}else paper(c,150,101);return}
 if(s.bg==='police'){desk(c,108,'#7f8a99');paper(c,150,112);return}if(s.bg==='office'){desk(c,108,'#b0794a');paper(c,160,112);P2(c,'M118 104 L146 104 L150 120 L114 120 Z','#4b5568',1.5);return}
 if(s.bg==='desk'){desk(c,108,'#a8703f');paper(c,26,113);tube(c,76,108,8,15,1.5,'#4f7f9a');oval(c,'#2c4a5c',80,108.6,4,1.3);for(const [a,m] of [[78,'#e4572e'],[81,'#f0b03a']]){poly(c,m,a,98,a+1.6,98,a+1.2,109,a+.2,109)}}
 else if(s.bg==='room'){desk(c,104,'#b0794a');paper(c,30,109);ball(c,100,118,7,5,'#d9b04a');rr(c,'#8f6c22',92.5,120.5,15,2.6,1);ball(c,100,112.6,1.5,1.5,'#d9b04a')}
 else{desk(c,120,'#4a3a66');poly(c,'rgba(0,0,0,.4)',54,138,92,138,98,146,58,146);poly(c,'#0d0a16',62,92,92,88,97,139,67,143);poly(c,lin(c,62,92,97,140,'#3a3450','#1a1526'),60,91,90,87,95,138,65,142);poly(c,lin(c,63,95,92,134,'#aef0e0','#4fb6a6'),63,95,88,91.6,92,131,67,134.6);poly(c,'rgba(255,255,255,.35)',63,95,76,93.2,70,134.2,67,134.6);ball(c,79,137,2,1.6,'#8f8aa8')}});
const tone=()=>sprite('tone',W,H,c=>{c.fillStyle='rgba(29,22,48,.10)';for(let y=0;y<H;y+=4)for(let x=(y/4%2)*2;x<W;x+=4){const r=Math.max(0,(x/W+y/H-.75))*1.5;if(r>.1){c.beginPath();c.arc(x,y,Math.min(1.5,r),0,7);c.fill()}}},2);
const rays=(col,bg,n=46)=>sprite('ray'+col+bg,W,H,c=>{rr(c,bg,0,0,W,H,0);for(let i=0;i<n;i++){const a=i/n*6.283+((i*37)%11)*.012,w=.016+((i*53)%7)*.006,r0=62+((i*29)%40);poly(c,col,W/2+Math.cos(a)*r0,H*.42+Math.sin(a)*r0*.8,W/2+Math.cos(a-w)*260,H*.42+Math.sin(a-w)*260,W/2+Math.cos(a+w)*260,H*.42+Math.sin(a+w)*260)}},2);
function drawScene(){const s=scene,md=s.look.mood;if(md==='angry'||md==='shock')put(g,rays(md==='angry'?'#f6d9a8':'#c9d6f5',md==='angry'?'#c8502f':'#4a5a9a'),0,0);else{put(g,backdrop(s),0,0);put(g,tone(),0,0)}
 bust(s.look);if(s.bg==='phone')for(let i=0;i<3;i++)if((tm>>4)%4>i)P2T(CX+128+i*9,92,8+i*5);
 put(g,front3(s),0,s.bg==='cell'?0:s.bg==='court'&&s.seat==='judge'?22:32);if(s.bg==='room'||s.bg==='cell')txt(g,s.sign||'',W/2,9,s.bg==='cell'?9:10,'#fff')}
const P2T=(x,y,r)=>{g.strokeStyle='#ffe08a';g.lineWidth=2.4*SC;g.lineCap='round';g.beginPath();g.arc(x*SC,y*SC,r*SC,-.7,.7);g.stroke()};
/* 강조 연출: 집중선과 터지는 말풍선 */
let SH=null,typing=false;
async function shout(t,col='#e4572e'){if(hush||hooks.ask)return;clearUI();SH={t,col,t0:performance.now()};blip(180,.18);blip(90,.25,.08);await new Promise(r=>setTimeout(r,950));SH=null}
function drawShout(){const a=(performance.now()-SH.t0)/950,z=still?1:Math.min(1,.35+a*6),j=still||a>.45?0:Math.sin(a*90)*3;put(g,rays('#1d1630','#fff6dc',60),j,0);g.save();g.translate((W/2+j)*SC,H*.43*SC);g.scale(z,z);g.rotate(-.06);const c=g,n=18;const star=(R,f)=>{c.fillStyle=f;c.beginPath();for(let i=0;i<n*2;i++){const q=i/n*Math.PI,r=(i%2?.74:1+((i*7)%5)*.035)*R;c.lineTo(Math.cos(q)*r*1.5*SC,Math.sin(q)*r*.82*SC)}c.closePath();c.fill()};star(75,'#1d1630');star(70,SH.col);star(61,'#fff');
 const fs=Math.min(36,150/SH.t.replace(/ /g,'').length);c.font=`900 ${fs*SC}px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif`;c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.strokeStyle='#1d1630';c.lineWidth=7*SC;c.strokeText(SH.t,0,0);c.strokeStyle='#fff';c.lineWidth=3.4*SC;c.strokeText(SH.t,0,0);c.fillStyle=SH.col;c.fillText(SH.t,0,0);g.restore()}
function frame(){tm++;requestAnimationFrame(frame);if(!S){drawTitle();return}
 if(SH){drawShout();return}stepMove();if(scene){drawScene();return}
 const cx=Math.max(0,Math.min(MW*T-W,P.fx*T+8-W/2)),cy=Math.max(0,Math.min(MH*T-H,P.fy*T+8-H/2));
 g.drawImage(ground,Math.round(cx*SC),Math.round(cy*SC),W*SC,H*SC,0,0,W*SC,H*SC);
 const me={h:'#6a4326',s:'#e4572e'},all=[...STAND.filter(o=>o.x+o.w>cx&&o.x<cx+W&&o.y+o.h>cy&&o.y<cy+H).map(o=>({y:o.b,f:()=>{put(g,o.s(),o.x-cx,o.y-cy);if(o.n)txt(g,o.n,o.cx-cx,o.sy-cy,8,'#2a1f3d')}})),...NPC.map(n=>({y:n.y,f:()=>person(g,n.x*T-cx,n.y*T-cy,n.dir,0,n.look)})),{y:P.fy,f:()=>person(g,P.fx*T-cx,P.fy*T-cy,S.dir,P.step,me)}];
 all.sort((a,b)=>a.y-b.y).forEach(a=>a.f());
 const k=next();if(k.at){const b=B[k.at],a=k.at==='상담 골목'?{x:17,y:17}:b?door(b):null;if(a){const ax=a.x*T-cx+4,ay=a.y*T-cy-(b?44:14)+(still?0:Math.sin(tm/12)*2);put(g,sprite('mark',14,18,c=>{poly(c,'rgba(40,20,30,.35)',4,8,13,8,8.5,17);poly(c,'#8f2c14',2.5,8,11.5,8,7,16);rr(c,'#8f2c14',1,1.6,12,11,4);rr(c,lin(c,0,1,0,11,'#ff9a6b','#e4572e','#b93c1a'),1,.6,12,10.6,4);rr(c,'#fff',6,2.6,2,4.4,.8);oval(c,'#fff',7,8.8,1.1,1)}),ax-3,ay-6)}}
 if(map[Math.round(P.fy)]?.[Math.round(P.fx)]==='w'){const x=P.fx*T-cx,y=P.fy*T-cy;for(const a of [2,6,10])q(g,x+a,y+11,2,5,'#3d7a45')}
 if(flash>0){flash--;for(let i=0;i<13;i++)if((i+flash)%2)q(g,0,i*16,W*(1-flash/26),16,'#2a1f3d')}}
let flash=0;
const titleArt=()=>sprite('title',W,H,c=>{rr(c,lin(c,0,0,0,130,'#54387a','#a5527f','#ea7d5c','#ffc27a'),0,0,W,H,0);const r=c.createRadialGradient(182,74,8,182,74,60);r.addColorStop(0,'rgba(255,240,180,.75)');r.addColorStop(1,'rgba(255,220,150,0)');c.fillStyle=r;c.fillRect(100,0,140,140);ball(c,182,74,18,18,'#ffdf8c');for(let i=0;i<14;i++)oval(c,'#ffe9c0',(i*53)%W,5+(i*17)%42,.8,.8);
 for(const [x,y,w] of [[-6,84,40],[46,90,30],[96,82,36],[150,92,30],[196,86,40]]){rr(c,'#84507f',x,y,w,60,0);poly(c,'#6d4170',x+w,y,x+w+8,y-5,x+w+8,140,x+w,140)}
 [[0,98,36],[42,84,32],[84,100,38],[130,88,30],[170,98,34],[212,90,30]].forEach(([x,y,w],i)=>{const k=i%2?'#4a3468':'#5a4280';rr(c,lin(c,x,0,x+w,0,shade(k,1.2),k),x,y,w,70,0);poly(c,shade(k,.55),x+w,y,x+w+9,y-6,x+w+9,140,x+w,140);poly(c,shade(k,1.55),x,y,x+9,y-6,x+w+9,y-6,x+w,y);for(let a=4;a<w-5;a+=8)for(let b=y+6;b<124;b+=10){const on=(a*b+i)%3;rr(c,on?'#ffd888':'#3a2952',x+a,b,5,6,.4);if(on)rr(c,'rgba(255,255,255,.5)',x+a,b,5,1.4,0)}});
 poly(c,lin(c,0,128,0,H,'#5a4770','#2a1f3d'),0,130,W,130,W,H,0,H);rr(c,'#e9cfa0',0,128,W,2.2,0);poly(c,'rgba(255,225,160,.14)',150,130,214,130,240,H,90,H);for(const [a,b] of [[20,40],[70,90],[130,150],[190,210]])poly(c,'rgba(255,240,210,.5)',a,158,b,158,b+(b-120)*.06,162,a+(a-120)*.06,162)});
function drawTitle(){put(g,titleArt(),0,0);{const d=(k,x,y,z)=>put(g,sprite('tt'+k.h+z,Math.ceil(122*z),Math.ceil(152*z),c=>{c.scale(z,z);c.translate(1,3);toon(c,k,'smile',false)},2),x,y);d(SEC,38,62,.82);d(ME,-16,58,.98)}
 for(let i=5;i>0;i--)txt(g,'골목 대부 창업기',W/2+i*.45,30+i*.55,23,i===5?'#1d1430':'#a8401f');txt(g,'골목 대부 창업기',W/2,30,23,'#fff6dc')}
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
const enter=n=>run(async()=>{blip(330,.08);const b=B[n];scene={bg:'room',c:b.c,sign:n,look:{h:'#3b2f40',s:b.c,hair:b.x%4?1:0,gl:b.w===6?1:0}};if(n==='집')scene.look={...ME};if(n==='내 사무실')scene={bg:'office',look:{...SEC}};await PLACE[n]()});
// ── 할 일 안내
function next(){if(!S||S.over)return{t:''};if(S.bar>S.day&&S.crim)return{t:`등록이 취소됐습니다. ${ymd(S.crim.end)}쯤 수사나 재판 결과가 나옵니다.`,at:'집'};const c=date(),m=c.getUTCMonth()+1,y=c.getUTCFullYear();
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
function profit(y){const b=S.books[y]||{};return (b.int||0)+(b.fee||0)-(b.setup||0)-(b.rent||0)-(b.ad||0)-(b.court||0)-(b.interest||0)-(b.refund||0)-(b.excess||0)-(b.badTax||0)}
function incomeTax(y){const base=Math.max(0,profit(y)-1500000);const t=R.tax.income,r=t.find(x=>base<=x[0])||t.at(-1);return Math.floor(Math.max(0,base*r[1]-r[2])*1.1)}
const eduTax=y=>Math.floor(((S.books[y].int||0)+(S.books[y].fee||0))*R.tax.education);

// ── 비서
const SEC={h:'#4b2f5e',s:'#1f8a80',st:'bob',gl:1,out:'suit'},ME={h:'#6a4326',s:'#e4572e',st:'spiky',out:'suit'},JUDGE={h:'#d9d6de',s:'#2b2438',st:'swept',old:1,gl:1,out:'robe'},PROS={h:'#1f2a44',s:'#3b4a78',st:'slick',out:'suit'},LAW={h:'#8a5a2b',s:'#2f6f9f',st:'part',out:'suit'},POL={h:'#2b2230',s:'#35506e',st:'short',out:'uniform'};
const VOICE={'비서':SEC,'재판장':JUDGE,'검사':PROS,'변호사':LAW,'국선변호사':{...LAW,h:'#5d6470',s:'#6c7a58'},'경찰':POL,'나':ME};
const basis=ids=>{const i=(ids||[]).map(x=>IT[x]).find(Boolean);return i?`\n근거: ${i.title}${i.basis?` (${i.basis.split(',')[0]})`:''}`:''};
const issues=()=>S.loans.filter(l=>l.over&&['ok','late','done'].includes(l.st)||live(l)&&(l.sloppy||l.noDocs||l.noAsk));
function advise(){const a=[],add=(p,t,ref,mood)=>a.push({p,t,ref,mood}),nw=worth(),L=S.loans.filter(live),late=L.filter(l=>l.st==='late'),out=L.reduce((x,l)=>x+l.bal,0),inc=L.filter(l=>l.st==='ok').reduce((x,l)=>x+l.bal*l.rate/1200,0),fix=(S.office?S.office.rent:0)+(S.reg!=null?5e4:0)+S.ad.budget+S.debt*.01;
 if(S.crim){const c=S.crim;add(9,`${{police:'경찰 조사',pros:'검사 검토',trial:'재판'}[c.stage]} 결과는 ${ymd(c.end)}쯤 나옵니다. 그동안 계약서와 입금 내역, 통화 기록을 모아 두세요.${c.lawyer?'':' 아직 변호사가 없습니다.'}`,['crime-prepare','crime-flow'],'worry')}
 const ov=S.loans.filter(l=>l.over&&['ok','late','done'].includes(l.st));if(ov.length)add(8.5,`이자 한도를 넘긴 계약이 ${ov.length}건 있습니다. 내 사무실의 계약 점검에서 바로잡으세요. 늦을수록 돌려줄 돈이 늘어납니다.`,['rate-fix'],'shock');
 if(S.changeDue)add(8,`${ymd(S.changeDue)}까지 변경등록을 해야 합니다. 넘기면 첫 과태료가 100만원입니다.`,['change'],'worry');
 if(S.reg!=null&&nw<MIN)add(8,`순자산이 1억원보다 ${won(MIN-nw)} 모자랍니다. ${S.low!=null?ymd(S.low+183):'6개월'}까지 채우지 못하면 등록취소 사유가 됩니다.`,['cap-keep'],'worry');
 const rp=reportDue();if(rp)add(7.5,`${rp.by}까지 반기 보고서를 내야 합니다. 안 내면 과태료 200만원입니다.`,['report'],'worry');
 if(taxDue('edu')!=null)add(7.4,'3월 31일까지 교육세를 신고해야 합니다.',['tax-edu']);if(taxDue('inc')!=null)add(7.4,'5월 31일까지 종합소득세를 신고해야 합니다.',['tax-income']);
 if(renewOpen())add(7.3,`등록 갱신 신청은 ${ymd(S.expire-30)}까지입니다. 6개월 안에 받은 교육 이수증도 필요합니다.`,['renew'],'worry');
 const lw=late.filter(l=>l.miss>=2);if(lw.length)add(7,`${lw[0].name} 손님이 ${lw[0].miss}개월째 밀렸습니다. 사정을 먼저 듣고 채무조정을 제안해 보세요. 안 되면 법원 절차를 검토하세요.`,['workout','accel'],'worry');else if(late.length)add(6.5,`밀린 손님이 ${late.length}명 있습니다. 낮에 전화하고, 7일 동안 7번을 넘기지 마세요.`,['col-7','col-time']);
 if(S.living&&S.reg!=null&&L.length>2&&S.living+fix>inc)add(6,`지금 이자는 한 달 ${man(inc)}쯤인데 생활비와 고정비로 ${man(S.living+fix)}이 나갑니다. 매달 순자산이 줄고 있습니다.`,['mk-living','pl-gross','cap-keep'],'worry');
 if(S.cash<(S.living+fix)*2)add(6.2,`현금이 두 달 치 지출보다 적습니다. 새 대출을 멈추고 현금을 남겨 두세요.`,['cap-buffer'],'worry');
 const big=L.find(l=>l.bal>nw*.1);if(big)add(4,`${big.name} 손님 한 사람에게 순자산의 ${Math.round(big.bal/nw*100)}%가 몰려 있습니다. 한 건만 떼여도 타격이 큽니다.`,['pl-limit']);
 if(S.lent)add(8.6,'등록증을 빌려준 것이 드러나면 영업정지와 형사처벌을 함께 받습니다. 아직 적발되지 않았을 뿐입니다.',['lend-name','crime-law'],'shock');
 if(S.ad.budget&&S.ad.style!=='ok')add(8.4,'지금 광고 문구는 법을 어긴 것입니다. 상호, 등록번호, 이자율, 경고문구를 모두 넣어 다시 만드세요.',S.ad.style==='fake'?['ad-fake']:['ad'],'shock');
 if(S.reg!=null&&S.biz&&!S.ad.budget&&L.length<5&&!stopped())add(3,'손님이 적습니다. 법에 맞는 문구로 광고를 해 볼 수 있습니다. 6개월 동안 실적이 없으면 등록이 취소될 수 있습니다.',['ad','idle']);
 const st={'대부협회':['edu','bond'],'부동산':['office','office-share'],'은행':['cap-person','cap-buffer'],'구청':['docs','process-days'],'세무서':['bizreg'],'내 사무실':['sign','inner-rule'],'상담 골목':['afford','pl-limit'],'집':['inspect','cap-keep']}[next().at];add(2,next().t,st||['cap-keep']);
 if(out)add(1,`빌려준 돈은 ${man(out)}, 순자산은 ${man(nw)}입니다. 30일 넘게 밀린 비중은 ${pct(late30())}이고 대형 대부업체 평균은 ${RL.late30}%입니다.`,['mk-late','mk-loss']);
 return a.sort((x,y)=>y.p-x.p)}
async function asSec(f){const s=scene;scene={bg:'office',look:{...SEC}};try{return await f()}finally{scene=s}}
const secSay=(t,ref,mood)=>asSec(()=>say(`비서: "${t}"${basis(ref)}`,mood||'normal'));
async function secretary(){await asSec(async()=>{const a=advise();for(let i=0;;){const x=a[i%a.length];await say(`비서: "${x.t}"${basis(x.ref)}`,x.mood||'smile');const k=await ask(`조언 ${i%a.length+1} / ${a.length}`,[a.length>1?{t:'다른 조언 듣기'}:null,{t:'DB에서 더 찾기',d:'상황이나 낱말로 찾습니다'},{t:'돌아가기'}].filter(Boolean),{ref:x.ref}),n=a.length>1?k:k+1;if(k<0||n===2)return;if(n===1)await dbPanel();else i++}})}
function consultTip(c){const s=c.seen,m=pay(c.want,18,24),d=c.dti+m/c.income;
 if(c.fr)return['급여명세의 회사 전화번호가 없는 번호입니다. 서류를 꾸민 것으로 보입니다. 정중히 거절하세요.',['afford'],'shock'];
 if(s.coll&&c.kind==='broker')return['등록되지 않은 중개업자를 거친 손님입니다. 빌려주면 영업정지와 형사처벌 대상입니다.',['illegal-broker','crime-law'],'shock'];
 if(s.coll&&c.kind==='third'&&c.asked==='skip')return['집 주인에게 직접 확인하지 않았습니다. 이대로면 담보가 무효가 될 수 있습니다.',['coll-own'],'worry'];
 if(!s.inc)return[`${c.want>3e6?'300만원을 넘는 대출이라':'갚을 힘을 보려면'} 소득 서류부터 받으세요.`,['afford']];
 if(!s.cred)return['신용점수와 다른 빚을 아직 모릅니다. 확인하면 떼일 위험을 가늠할 수 있습니다.',['afford','fin-compete']];
 if(!s.coll)return['담보가 있는지, 누구 소개로 왔는지 물어보세요. 불법 중개를 거친 손님에게는 빌려줄 수 없습니다.',['illegal-broker']];
 if(d>.5)return[`원하는 돈을 다 빌려주면 소득의 ${Math.round(d*100)}%를 빚 갚는 데 씁니다. 금액을 줄이거나 거절하는 편이 안전합니다.`,['afford'],'worry'];
 if(c.want>worth()*.1)return['순자산의 10%를 넘는 금액입니다. 줄여서 제안해 보세요.',['pl-limit'],'worry'];
 if(c.alt)return[`저축은행에서 연 ${c.alt}%를 제안받은 손님입니다. 그보다 높으면 떠납니다.`,['fin-compete']];
 return['확인할 것은 다 했습니다. 수수료까지 합친 실제 이자율이 20%를 넘지 않게 조건을 정하세요.',['rate','rate-pre'],'smile']}
function lateTip(l){if(!l.known)return['먼저 낮에 전화해 사정을 들으세요. 밤 9시부터 아침 8시까지는 연락할 수 없습니다.',['col-time','col-7']];
 return{forget:['깜빡한 손님입니다. 낮에 한 번 더 전화하면 대개 들어옵니다.',['col-7']],short:['잠깐 돈이 모자란 손님입니다. 며칠 간격을 두고 전화하거나 채무조정을 제안하세요.',['workout']],job:['실직한 손님입니다. 전화를 늘려도 돈은 나오지 않습니다. 채무조정이 가장 현실적입니다.',['workout','rehab'],'worry'],gone:['연락이 끊긴 손님입니다. 두 달 이상 밀리면 법원 절차를 밟되, 이겨도 받을 재산이 없을 수 있습니다.',['order','garnish'],'worry']}[l.cause]}

// ── 이자 한도: 계약을 바로잡기
/* l.lg는 손님이 실제 받은 돈에 연 20%만 붙였을 때 남는 원리금. 받은 돈을 모두 여기서 빼므로 초과분이 원금에 충당된 결과와 같다(대부업법 제8조제5항) */
function calcFix(l,rate){const lg=Math.round(l.lg??l.bal),back=lg<0?-lg:0,on=live(l)&&lg>0,arr=on?Math.min(l.arr,lg):0,bal=on?Math.min(l.bal,lg-arr):0;return{rate,back,arr,bal,cut:l.bal-bal,pay:bal>=1?pay(bal,rate,Math.max(1,l.term-l.age)):0}}
function fixLoan(l,rate){const took=l.paid>0||l.feeTook,f=calcFix(l,Math.min(rate??l.rate,CAP*100)),{back,cut}=f;if(back)spend('refund',back);l.bal=f.bal;l.arr=f.arr;
 book('excess',cut);l.rate=f.rate;l.late=Math.min(l.late||99,lateMax(f.rate));l.missP=Math.min(l.missP,l.bal);if(live(l)){if(l.bal<1){l.bal=0;l.arr=0;l.st='done'}else if(l.st==='ok')l.pay=f.pay}
 l.over=0;l.lg=null;l.fixed=S.day;l.took=took;return{cut,back,took}}
async function fixNow(l){const e=l.eff;let rate=Math.min(l.rate,CAP*100);if(live(l)){const o=[...new Set([rate,18,15,12].filter(x=>x<=rate))].sort((a,b)=>b-a).slice(0,3),d=o.map(x=>{const f=calcFix(l,x);return{t:`연 ${x}%로 고친다${x===CAP*100?' (한도)':x===rate?' (약정 그대로)':''}`,d:f.bal<1?'원금이 모두 충당돼 대출이 끝납니다':`남은 원금 ${won(l.bal)} → ${won(f.bal)}, 매달 ${won(f.pay)}, 연체이자율 연 ${lateMax(x).toFixed(1)}% 이하`}}),f=calcFix(l,rate);
 const k=await ask(`${l.name} 계약을 한도에 맞게 계산했습니다. 지금까지 넘겨 받은 이자 ${won(f.cut+f.back)}은 ${f.back?`원금에 충당하고 남은 ${won(f.back)}을 돌려줍니다`:'원금을 갚은 것으로 처리합니다'}. 앞으로의 이자율을 고르세요.`,d,{ref:['rate-fix','rate-which','rate-late'],tip:()=>['금리를 낮출수록 손님이 끝까지 갚을 가능성이 커집니다. 수수료 때문에 한도를 넘었다면 약정 이자율은 그대로 두어도 됩니다.',['rate-fix','rate-pre']]});if(k<0)return false;rate=o[k]}
 const r=fixLoan(l,rate);log(`${l.name} 이자 한도 초과 바로잡음`);jingle([523,659]);await say(`${l.name} 계약을 연 ${l.rate}%로 고쳐 썼습니다. 처음 실제 이자율은 연 ${pct(e)}였습니다.\n\n${r.cut>=1?`넘겨 받은 이자 ${won(r.cut)}을 원금을 갚은 것으로 처리했습니다. `:''}${r.back>=1?`원금을 다 갚고도 남은 ${won(r.back)}은 손님에게 돌려주었습니다. `:''}${l.st==='done'?'이 대출은 끝났습니다.':`이제 매달 ${won(l.pay)}씩 받습니다.`}`);
 await secSay(r.took?'바로잡았어도 이미 이자를 받은 위반은 없어지지 않습니다. 신고될 가능성은 줄고, 수사를 받더라도 피해를 회복한 사정으로 낼 수 있습니다.':'아직 이자를 받기 전이라 형사처벌 조항에는 해당하지 않습니다. 다만 한도를 넘는 계약을 맺은 것만으로도 영업정지 사유가 됩니다.',['rate-fix','crime-prepare'],r.took?'worry':'normal')}
async function audit(){for(;;){const a=issues();if(!a.length){await secSay('모든 계약을 다시 계산하고 서류를 맞춰 봤습니다. 고칠 것이 없습니다.',['contract','keep-docs'],'smile');return}
 const why=l=>[l.over?`실제 이자율 연 ${pct(l.eff)}`:'',live(l)&&l.sloppy?'자필 기재 누락':'',live(l)&&l.noDocs?'소득서류 없음':'',live(l)&&l.noAsk?'담보 주인 미확인':''].filter(Boolean).join(', ');
 const k=await ask('고쳐야 할 계약입니다. 어느 것을 바로잡을까요?',a.map(l=>({t:l.name,d:why(l)})),{ref:['rate-fix','contract','afford','coll-own']});if(k<0)return;const l=a[k];if(l.over){await fixNow(l);continue}
 if(l.noAsk){l.noAsk=false;const ok=chance(.5);l.collBad=!ok;await say(ok?'집 주인에게 직접 확인하고 동의서를 받았습니다.':'집 주인은 담보로 맡긴 적이 없다고 합니다. 이 담보는 쓸 수 없습니다.')}else if(chance(.75)){l.sloppy=l.noDocs=false;await say(`${l.name} 손님을 다시 만나 빠진 서류를 채웠습니다.`)}else await say(`${l.name} 손님이 다시 오기 어렵다고 합니다. 며칠 뒤에 다시 부탁해 보세요.`);await pass(1)}}

// ── 대출 조건표: 바꿀 때마다 실제 이자율과 한도를 바로 계산
const lateMax=r=>Math.min(r+R.rate.lateSpread*100,CAP*100);
async function terms(c,top,prev){
 if(hooks.ask){const amt=await num('얼마를 빌려줄까요?',{val:Math.min(top,c.want),min:5e5,max:top});if(amt==null)return null;const tk=await ask('몇 달에 나눠 갚게 할까요?',['12개월','24개월','36개월'],{});if(tk<0)return null;const rate=await num('연 이자율은 얼마로 할까요?',{val:18,min:5,max:30}),fk=await ask('돈을 줄 때 수수료를 미리 뗄까요?',['떼지 않는다','2%를 뗀다','5%를 뗀다'],{});return{amt,term:[12,24,36][tk],rate,fee:[0,2,5][fk],late:lateMax(rate)}}
 const t=prev||{amt:Math.min(top,c.want),term:24,rate:18,fee:0,late:20};t.amt=Math.min(t.amt,top);let res=null;
 await panel('대출 조건 정하기',(b,close)=>{const meter=el('div',{className:'meter'}),rows=el('div'),sug=el('div',{className:'sugs'}),more=el('div',{className:'more'}),go=el('button',{className:'btn go',id:'go'}),law=el('p',{className:'law'});
  const F=[['amt','빌려줄 돈',5e5,5e5,top,man],['term','갚는 기간',6,6,36,v=>v+'개월'],['rate','약정 이자율',.5,1,30,v=>'연 '+v.toFixed(1)+'%'],['fee','선이자·수수료',1,0,10,v=>v?`${v}% (${won(t.amt*v/100)})`:'없음'],['late','연체이자율',.5,1,30,v=>'연 '+v.toFixed(1)+'%']],vs=[];
  const up=()=>{F.forEach((f,i)=>vs[i].textContent=f[5](t[f[0]]));const m=pay(t.amt,t.rate,t.term),net=t.amt*(1-t.fee/100),e=eff(net,m,t.term),bad=e>CAP+.0005,lb=t.late>lateMax(t.rate)+.001;
   meter.className='meter'+(bad?' bad':'');const mark=el('i');mark.style.left=Math.min(100,e/.4*100)+'%';
   meter.replaceChildren(el('b',{textContent:`실제 이자율 연 ${pct(e)}`}),el('span',{className:'stamp',textContent:bad?'한도 초과':'한도 안'}),el('div',{className:'gauge'},mark),el('p',{textContent:bad?`한도 연 20%를 ${((e-CAP)*100).toFixed(1)}%포인트 넘었습니다.`:`한도 연 20%까지 ${((CAP-e)*100).toFixed(1)}%포인트 남았습니다.`}));
   more.replaceChildren(bad?el('p',{className:'warn',textContent:`${t.fee?'손님이 실제 받는 돈을 기준으로 계산합니다. ':''}이 조건으로 이자를 받으면 5년 이하 징역 또는 2억원 이하 벌금입니다.`}):'',
    el('p',{textContent:`손님이 받는 돈 ${won(net)} · 매달 ${won(m)}${c.seen.inc?` (소득의 ${Math.round(m/c.income*100)}%)`:''} · 이자 합계 ${won(m*t.term-t.amt)}`}),el('p',{className:lb?'warn':'',textContent:lb?`연체이자율 한도는 연 ${lateMax(t.rate).toFixed(1)}%입니다. 약정 이자율에 3%포인트를 더한 값과 20% 중 낮은 쪽입니다.`:`연체이자율도 한도(연 ${lateMax(t.rate).toFixed(1)}%) 안입니다.`}));
   sug.replaceChildren();if(bad||lb){const use=(t1,d1,f)=>{const q=el('button',{className:'sug'},el('b',{textContent:t1}),el('small',{textContent:d1}));q.onclick=()=>{f();blip(700);up()};sug.append(q)};sug.append(el('p',{},el('b',{textContent:'비서의 제안: 한도에 맞는 수치'})));
    const ok=(r,f)=>eff(t.amt*(1-f/100),pay(t.amt,r,t.term),t.term)<=CAP+1e-7,down=(v,g)=>{let x=Math.floor(v*10+1e-6)/10;while(x>0&&!g(x))x=Math.round((x-.1)*10)/10;return Math.max(0,x)},lt=r=>Math.min(t.late,lateMax(r));
    if(bad){const r1=down(Math.min(30,t.rate),x=>ok(x,t.fee)),f1=t.rate<=CAP*100?down(t.fee,x=>ok(t.rate,x)):null,r0=Math.min(t.rate,CAP*100),show=(r,f)=>`매달 ${won(pay(t.amt,r,t.term))}, 손님이 받는 돈 ${won(t.amt*(1-f/100))}, 실제 연 ${pct(eff(t.amt*(1-f/100),pay(t.amt,r,t.term),t.term))}`;
     if(t.fee&&r1>=1)use(`이자율을 연 ${r1.toFixed(1)}%로 낮추기`,`수수료 ${t.fee}%는 그대로. ${show(r1,t.fee)}`,()=>{t.rate=r1;t.late=lt(r1)});
     if(f1>0)use(`수수료를 ${f1}% (${won(t.amt*f1/100)})로 낮추기`,`이자율 연 ${t.rate}%는 그대로. ${show(t.rate,f1)}`,()=>{t.fee=f1});
     use(`수수료 없이 연 ${r0.toFixed(1)}%로 하기`,show(r0,0),()=>{t.fee=0;t.rate=r0;t.late=lt(r0)})}
    if(lb)use(`연체이자율을 연 ${lateMax(t.rate).toFixed(1)}%로 낮추기`,'약정 이자율 + 3%포인트와 20% 중 낮은 쪽',()=>{t.late=lateMax(t.rate)})}
   go.textContent=bad?'한도를 넘긴 채 제안한다 (위법)':lb?'연체이자율을 한도로 낮추고 제안한다':'이 조건으로 제안한다';go.classList.toggle('bad',bad)};
  F.forEach((f,i)=>{const v=el('b'),mv=d=>{t[f[0]]=Math.min(f[4],Math.max(f[3],Math.round((t[f[0]]+d*f[2])*10)/10));blip(440,.03);up()},mk=(x,d)=>{const q=el('button',{textContent:x});q.setAttribute('aria-label',f[1]+(d<0?' 줄이기':' 늘리기'));q.onclick=()=>mv(d);return q};vs.push(v);rows.append(el('div',{className:'term'},el('span',{textContent:f[1]}),mk('−',-1),v,mk('+',1)))});
  law.textContent='적용되는 법: 등록 대부업자라서 이자제한법이 아니라 대부업법 제8조를 따릅니다. 한도는 둘 다 연 20%입니다. 수수료, 사례금, 선이자는 이름과 관계없이 이자에 넣습니다.';
  go.onclick=()=>{t.late=Math.min(t.late,lateMax(t.rate));res={...t};close()};const no=el('button',{className:'btn',textContent:'돌아가기'});no.onclick=close;const ref=el('button',{className:'btn',textContent:'근거 보기'}),box=el('div');ref.onclick=()=>{box.replaceChildren(...(box.firstChild?[]:['rate-which','rate','rate-pre','rate-late','rate-break'].map(i=>itemView(IT[i]))))};
  b.append(meter,more,rows,sug,go,no,ref,law,el('p',{},el('small',{textContent:`참고: 대부업 전체 평균 ${MK.lender.avg}%, 새 신용대출 평균 ${RL.newRate}%${c.alt?`, 손님이 저축은행에서 들은 금리 ${c.alt}%`:''}`})),box);up()});return res}

// ── 생활비
async function setLiving(){const L=RL.living,k=await ask('한 달 생활비로 얼마를 쓰시나요? 매달 1일에 사업 자금에서 빠져나갑니다.',[...L.map((v,i)=>({t:`${i+1}인 가구`,d:`통계 평균 ${man(Math.round(v/1e4)*1e4)}`})),{t:'사업에서 꺼내지 않는다',d:'월급 등 다른 수입으로 생활합니다'}],{ref:['mk-living','cap-keep']});if(k<0)return null;if(k===4)return 0;
 return num('금액을 내 형편에 맞게 바꾸세요.',{val:Math.round(L[k]/1e5)*1e5,min:3e5,max:1e7,step:1e5,fmt:v=>'월 '+man(v),note:v=>`1년이면 ${man(v*12)}입니다. 1억원을 모두 연 18%로 빌려줘도 이자는 월 150만원입니다.`})}

// ── 형사사건: 고발, 경찰 수사, 검사 처분, 재판, 형의 집행
const CR=R.crime,CLAW={unreg:[5e8,'lending','등록하지 않고 대부업을 한 혐의','구청'],fake:[2e8,'lending','정부 지원 대출로 오인하게 한 광고 혐의','구청'],rate:[2e8,'lending','연 20%를 넘는 이자를 받은 혐의','손님'],lend:[2e8,'lending','등록증을 남에게 빌려준 혐의','구청'],broker:[3e7,'lending','미등록 중개업자를 거쳐 빌려준 혐의','구청'],collect:[3e7,'collect','불법 추심 혐의','손님']};
const LAWFEE=55e5;
async function hire(c,court){const o=[{t:'변호사를 선임한다',d:`비용 ${won(LAWFEE)} (게임 가정)`},court?{t:'국선변호인을 신청한다',d:'형편이 어려우면 법원이 정해 줍니다'}:null,{t:'혼자 대응한다'}].filter(Boolean),k=await ask(court?'재판을 누구와 준비할까요?':'조사를 받기 전에 변호사를 선임할까요?',o,{ref:['crime-prepare','crime-flow'],cancel:false,tip:()=>['조사에서 한 말은 재판까지 갑니다. 형편이 되면 조사 전에 변호사와 상의하세요.',['crime-prepare']]});
 if(k===0){spend('legal',LAWFEE);log(`변호사 선임 ${won(LAWFEE)}`);c.lawyer=1;c.m+=1;await need()}else if(court&&k===1){c.lawyer=2;c.m+=.5}}
async function startCase(key,why,l,fake){const w=CLAW[key];if(S.crim){S.crim.more++;S.crim.m-=1;log('수사 중인 사건에 혐의 추가: '+why);await say(`수사를 받는 중에 다른 혐의가 더해졌습니다.\n${why}`);return}
 const c=S.crim={key,why,start:S.day,stage:'police',end:S.day+CR.police,m:-(S.record||[]).length*1.5,more:0,lawyer:0,admit:null,fake:!!fake,fixed:!!(l&&l.fixed),name:l?l.name:'',ex:l&&l.exAmt||0,paper:!!(l&&!l.sloppy)};if(c.fixed)c.m+=1;
 const s=scene;scene={bg:'police',look:{...POL}};log(`고발당함: ${w[2]}`);await shout('고발!');await say(w[3]==='손님'?`${c.name?c.name+' 손님이':'손님이'} 경찰에 고소장을 냈습니다.\n${w[2]}입니다.`:`구청이 경찰에 고발했습니다.\n${w[2]}입니다.`,'angry');
 await secSay(fake?'기록을 보면 우리는 시간과 횟수를 모두 지켰습니다. 통화 기록과 계약서를 그대로 내면 됩니다.':'수사는 보통 두 달쯤 걸립니다. 고발당했다고 바로 처벌받는 것은 아니지만, 벌금형만 확정돼도 5년 동안 대표자가 될 수 없습니다.',['crime-flow','crime-after'],'worry');
 await hire(c);const k=await ask('경찰: "이 내용이 사실입니까?"',fake?[{t:'기록을 내고 설명한다'},{t:'화를 내고 나온다'}]:[{t:'사실대로 인정한다'},{t:'사실이 아니라고 한다'}],{ref:['crime-prepare','crime-guide'],cancel:false,tip:()=>fake?['통화 기록을 내세요. 기록이 가장 확실한 설명입니다.',['keep-docs']]:['사실이라면 인정하고 피해를 회복하는 편이 유리한 사정이 됩니다. 거짓으로 부인하다 드러나면 더 무거워질 수 있습니다.',['crime-guide','crime-prepare']]});
 c.admit=k===0;if(!fake)c.m+=k===0?.8:-.8;await say(`조사를 마쳤습니다. 경찰 사건은 평균 ${CR.police}일쯤 걸립니다. 결과는 ${ymd(c.end)}쯤 나옵니다. 그동안 영업은 계속할 수 있습니다.`);scene=s}
const fineOf=c=>Math.min(CLAW[c.key][0],Math.max(1e6,Math.round((3e6*(1+c.more)*Math.max(.4,1-c.m*.12)+c.ex*2)/5e5)*5e5));
async function crimStep(){const c=S.crim,s=scene;scene={bg:'police',look:{...POL}};
 if(c.stage==='police'){if(c.fake||!c.admit&&chance(.1+(c.lawyer?.1:0))){S.crim=null;log('경찰 불송치: 혐의 없음');await shout('혐의 없음','#1f8a80');await say(`경찰: "${c.fake?'기록을 확인했습니다. 위반이 없어':'증거가 충분하지 않아'} 사건을 검사에게 보내지 않습니다."\n\n${S.day-c.start}일 만에 수사가 끝났습니다. 형사처벌은 없습니다.`);scene=s;cleared();return}
  c.stage='pros';c.end=S.day+CR.prosecutor;log('검사에게 송치');await say(`경찰이 혐의가 있다고 보고 사건을 검사에게 보냈습니다. 검사의 결정은 ${ymd(c.end)}쯤 나옵니다.`,'worry');scene=s;return}
 if(c.stage==='pros'){scene={bg:'court',seat:'pros',look:{...PROS}};const un=c.key==='unreg',a=un?0:Math.max(.02,Math.min(.5,.06+.11*c.m)),b=un?.1:Math.max(.1,.38+.08*c.m),x=rnd();
  if(x<a){S.crim=null;log('검사 기소유예');await shout('기소유예','#1f8a80');await say('검사: "잘못은 있지만 초범이고 피해를 회복한 점을 보아 이번에는 재판에 넘기지 않겠습니다."\n\n처벌은 받지 않았습니다. 다시 적발되면 이 기록이 불리하게 쓰일 수 있습니다.');(S.record=S.record||[]).push({d:S.day,t:'기소유예'});scene=s;cleared();return}
  if(x<a+b){const v=fineOf(c);await shout('약식기소');await say(`검사: "벌금 ${won(v)}으로 약식명령을 청구합니다."\n\n재판 없이 벌금형이 정해졌습니다. 7일 안에 정식재판을 청구할 수 있습니다.`);const k=await ask(`벌금 ${won(v)}을 받아들일까요? 벌금형이 확정되면 등록이 취소될 수 있습니다.`,[{t:'벌금을 받아들인다'},{t:'정식재판을 청구한다',d:'벌금보다 무거운 종류의 형은 받지 않습니다'}],{ref:['crime-summary','crime-after'],cancel:false,tip:()=>['정식재판에서 벌금이 줄거나 무죄가 될 수도 있지만 늘어날 수도 있습니다. 억울한 점이 있을 때 청구하세요.',['crime-summary']]});
   if(k!==1){await convict(c,'fine',v);scene=s;return}c.cap=v}
  else{await shout('기소!');await say(`검사: "${CLAW[c.key][2]}로 재판에 넘깁니다."`,'angry')}
  c.stage='trial';c.end=S.day+CR.trial;log('재판에 넘겨짐');await say(`판사 한 명이 맡는 1심은 구속되지 않은 경우 평균 ${CR.trial}일쯤 걸립니다. 선고는 ${ymd(c.end)}쯤입니다.`,'normal');scene=s;return}
 await trial(c);scene=s}
async function trial(c){const w=CLAW[c.key];scene={bg:'court',seat:'judge',look:{...JUDGE}};held.clear();await shout('재판 시작','#4b3869');await say('재판장: "지금부터 재판을 시작하겠습니다. 피고인은 앞으로 나오세요."');
 if(!c.lawyer)await hire(c,true);scene={bg:'court',seat:'pros',look:{...PROS}};await say(`검사: "피고인은 ${c.why.replace(/\.$/,'')}. ${w[2]}로 처벌을 구합니다."`,'angry');
 scene={bg:'court',seat:'judge',look:{...JUDGE}};const p=await ask('재판장: "혐의를 인정합니까?"',[{t:'인정하고 반성한다'},{t:'혐의를 다툰다',d:'무죄를 주장합니다'}],{ref:['crime-guide','crime-stat'],cancel:false,tip:()=>c.admit?['경찰에서 이미 인정했습니다. 말을 바꾸면 믿음을 잃습니다.',['crime-guide'],'worry']:['기록이 불리합니다. 다툴 근거가 없다면 인정하고 피해를 회복한 사정을 보여 주는 편이 낫습니다.',['crime-guide','crime-prepare'],'worry']});
 if(p===0)c.m+=.7;else{c.m-=c.admit?1.5:.5;scene={bg:'court',seat:'def',look:{...(c.lawyer?LAW:ME)}};await shout('다르게 봅니다!','#2f6f9f')}
 const E=[c.fixed?{t:'초과 이자를 돌려준 기록',v:1.2,a:'변호사: "피고인은 스스로 계약을 고치고 넘겨 받은 이자를 돌려주었습니다."'}:null,['rate','collect','broker'].includes(c.key)?{t:'손님과 합의하고 받은 합의서',d:`합의금 ${won(2e6)} (게임 가정)`,c:2e6,v:1,a:'변호사: "손님과 합의했고, 손님도 처벌을 원하지 않습니다."'}:null,{t:'재발 방지 계획과 교육 이수증',v:.5,a:'변호사: "같은 일이 다시 없도록 절차를 바꾸고 교육도 다시 받았습니다."'},c.paper?{t:'계약서와 입금 내역 전부',v:.4,a:'변호사: "숨긴 것 없이 거래 기록을 모두 냈습니다."'}:null,{t:'다른 업체도 그렇게 한다는 자료',v:-1,a:'나: "다른 업체들도 다 이렇게 합니다."'}].filter(Boolean);
 for(let i=1;i<=2;i++){scene={bg:'court',seat:'def',look:{...(c.lawyer?LAW:ME)}};const k=await ask(`낼 증거를 고르세요. (${i} / 2)`,E.map(x=>({t:x.t,d:x.d})),{ref:['crime-prepare','crime-guide'],cancel:false,tip:()=>[c.fixed&&E.some(x=>x.v===1.2)?'초과 이자를 돌려준 기록이 가장 힘이 있습니다.':E.some(x=>x.c)?'피해를 회복한 사정이 유리하게 쓰입니다. 합의서를 먼저 생각해 보세요.':'반성과 재발 방지를 보여 주는 자료를 내세요.',['crime-guide','crime-prepare']]}),e=E.splice(Math.max(0,k),1)[0];
  if(e.c){spend('legal',e.c);await need()}await shout('증거 제출','#e4572e');await say(c.lawyer?e.a:e.a.replace(/^변호사:/,'나:').replace('피고인은','저는'),'normal');c.m+=e.v;scene={bg:'court',seat:'judge',look:{...JUDGE}};await say(e.v<0?'재판장: "남들이 한다고 죄가 없어지지는 않습니다."':e.v>=1?'재판장: "피해를 회복한 점은 참고하겠습니다."':'재판장: "기록에 넣겠습니다."',e.v<0?'angry':'normal')}
 const unreg=c.key==='unreg',T=CR[unreg?'termUnreg':'term'];let band=c.m>=2?'low':c.m<=-1?'high':'base';const ask0=T[band][1]*(c.cap?0:1);scene={bg:'court',seat:'pros',look:{...PROS}};await say(c.cap?`검사: "벌금 ${won(c.cap)}을 구합니다."`:`검사: "징역 ${ask0>=12?`${Math.floor(ask0/12)}년${ask0%12?` ${ask0%12}개월`:''}`:`${ask0}개월`}을 구합니다."`,'angry');
 scene={bg:'court',seat:'judge',look:{...JUDGE}};await say('재판장: "판결을 선고하겠습니다."');
 if(p===1&&!c.admit&&chance(.03+(c.lawyer===1?.04:0))){S.crim=null;log('1심 무죄');await shout('무죄','#1f8a80');await say('재판장: "증거만으로는 혐의를 인정하기 어렵습니다. 피고인은 무죄."\n\n형사처벌은 없습니다.');cleared();return}
 const q0=CR[w[1]],W=[q0[0]*1.7**c.m,q0[1]*((S.record||[]).some(r=>r.prison)?0:1),q0[2]*.5**c.m],kind=c.cap?'fine':pickW([['fine',W[0]],['prob',W[1]],['prison',W[2]]]);
 if(kind==='fine')return convict(c,'fine',c.cap?Math.max(1e6,Math.round(c.cap*(1.1-.1*c.m)/5e5)*5e5):fineOf(c)*1.5);
 const m=ri(T[band][0],T[band][1]);return convict(c,kind,m)}
const mon=m=>m>=12?`${Math.floor(m/12)}년${m%12?` ${m%12}개월`:''}`:`${m}개월`;
async function convict(c,kind,x){S.crim=null;(S.record=S.record||[]).push({d:S.day,t:kind,prison:kind==='prison'});const nolaw='';let days=0,yrs=0;
 if(kind==='fine'){x=Math.min(x,CLAW[c.key][0]);log(`벌금 ${won(x)} 확정: ${c.why}`);await shout('벌금형');await say(`벌금 ${won(x)}이 확정됐습니다. 30일 안에 내야 합니다.`,'worry');
  if(S.cash<x){const n=Math.min(1095,Math.ceil(x/CR.laborPerDay)),k=await ask(`현금이 모자랍니다. 벌금을 내지 못하면 노역장에 ${n}일 갇힙니다.`,[{t:'내 돈을 더 넣어 낸다'},{t:`노역장에 간다`,d:`하루 ${won(CR.laborPerDay)}으로 계산`}],{ref:['crime-labor'],cancel:false});if(k===1)days=n}if(!days){spend('crime',x);await need()}}
 else if(kind==='prob'){yrs=ri(1,3);log(`징역 ${mon(x)}, 집행유예 ${yrs}년`);await shout('집행유예');await say(`재판장: "피고인을 징역 ${mon(x)}에 처한다. 다만 ${yrs}년 동안 집행을 유예한다."\n\n교도소에는 가지 않지만, 이 기간에 다시 죄를 지으면 미뤄 둔 징역을 살 수 있습니다.`)}
 else{log(`징역 ${mon(x)} 실형`);await shout('실형 선고');await say(`재판장: "피고인을 징역 ${mon(x)}에 처한다. 도주할 염려가 있어 법정에서 구속한다."`,'angry');days=Math.round(x*30.4);if(x>=10&&chance(.4)){c.par=Math.round(days*.85)}}
 S.fin=null;await closeShop(kind==='prison'?'대표자가 실형을 받아':'대표자가 될 수 없는 사유가 생겨');
 if(days){await jail(c.par||days,kind==='fine'?'노역장':'교도소');await say(c.par?`형기의 85%를 채우고 가석방으로 나왔습니다. ${ymd()}입니다.`:`${ymd()} ${kind==='fine'?'노역을 마치고':'형기를 모두 채우고'} 나왔습니다.`);if(kind==='prison')S.bar=S.day+Math.max(0,days-(c.par||days))+CR.barYears*365}
 await after(kind==='fine'?'벌금형과 등록취소':kind==='prob'?'집행유예와 등록취소':'실형과 등록취소')}
/* 수사나 재판 중에 사업이 끝나도 사건은 끝까지 간다 */
async function finish(type,title,text){if(!S.crim)end(type,title,text);await say(text);S.fin={type,title,text};await closeShop('',1);await say('사업은 끝났지만 수사와 재판은 계속됩니다. 결과가 나올 때까지 집에서 기다리세요.','worry')}
const cleared=()=>{if(S.fin){const f=S.fin;S.fin=null;end(f.type,f.title,f.text)}};
async function closeShop(why,quiet){if(S.reg!=null&&!quiet){log('등록취소');await say(`${why} 구청이 대부업 등록을 취소했습니다. 새 대출은 할 수 없고, 이미 빌려준 돈은 법을 지키며 정리할 수 있습니다.`)}
 S.reg=null;S.biz=false;S.expire=null;S.apply=null;S.renewed=false;S.changeDue=null;S.lent=false;S.leads=0;S.ad.budget=0;S.low=null;S.bar=Math.max(S.bar||0,S.day+CR.barYears*365);if(S.office){S.cash+=S.office.dep;S.office=null}if(S.bond==='cash')S.cash+=R.bond.sido;S.bond=null}
let hush=false;
async function away(n){hush=true;try{await pass(n)}finally{hush=false}}
async function jail(n,name){const t0=S.day;for(let d=0;d<n;){const k=Math.min(30,n-d);scene={bg:'cell',look:{...ME,mood:'sad'},sign:`${name} ${Math.floor(d/30)+1}개월째 / ${Math.ceil(n/30)}개월`};if(!hooks.ask)await new Promise(r=>setTimeout(r,still?250:520));await away(k);d+=k}log(`${name}에서 ${S.day-t0}일을 보냄`);await say(`${S.day-t0}일이 지났습니다. 그동안 ${S.living?`가족 생활비로 매달 ${man(S.living)}이 나갔고, `:''}빌려준 돈은 관리할 사람 없이 지나갔습니다.`,'sad')}
async function after(title){const k=await ask(`${ymd(S.bar)}까지 대부업체의 대표자가 될 수 없습니다. 어떻게 할까요?`,[{t:'여기서 마친다',d:'성적표를 봅니다'},{t:'제한이 풀릴 때까지 기다린다',d:`${ymd(S.bar)}에 처음부터 다시 등록합니다`}],{ref:['crime-after','bar-list'],cancel:false});
 if(k!==1)end('revoked',title,`법을 어겨 사업이 끝났습니다. ${ymd(S.bar)}까지 대부업체의 대표자가 될 수 없습니다.`);
 const lv=S.living;S.living=0;scene=null;await away(Math.max(1,S.bar-S.day));S.living=lv;Object.assign(S,{bar:0,edu:null,name:null,sign:false,rule:false,lastLoan:null,stopUntil:-1,pen:{},tempt:0});S.tips={intro:1,consult:1};log('제한 기간이 끝나 다시 시작');await say(`${ymd()} 5년의 제한이 끝났습니다. 그동안은 다른 일로 생활했다고 봅니다.\n\n남은 현금 ${won(S.cash)}으로 교육부터 다시 시작합니다.`)}

// ── 시간
async function pass(n){for(let i=0;i<n;i++){S.day++;
 if(S.edu&&S.edu.done===S.day)await say('교육을 마치고 이수증을 받았습니다. 이수증은 6개월 안에 등록 신청을 해야 쓸 수 있습니다.');
 if(S.apply&&S.day>=S.apply.day)await decide();
 if(date().getUTCDate()===1)await monthly();
 if(S.expire!=null&&S.day>=S.expire)await expire();
 if(S.crim&&S.day>=S.crim.end&&!hush)await crimStep();}
 hud()}
async function decide(){const a=S.apply;S.apply=null;if(a.fail){log('등록 신청 반려');await say('구청에서 연락이 왔습니다. 등록 신청이 반려됐습니다.\n\n'+a.fail);return}
 S.reg=S.day;S.expire=dayOf(date().getUTCFullYear()+3,date().getUTCMonth()+1,date().getUTCDate());S.regYear=date().getUTCFullYear();log(`대부업 등록 완료 (${S.name})`);jingle([523,659,784,1046]);await say(`축하합니다. "${S.name}"의 대부업 등록증이 나왔습니다. 유효기간은 3년이고 ${ymd(S.expire)} 끝납니다.\n\n이제 세무서에서 사업자등록을 하세요.`)}
async function need(){while(S.cash<0){const k=await ask(`현금이 ${won(-S.cash)} 모자랍니다. 어떻게 할까요?`,[{t:'내 돈을 더 넣는다',d:'추가 출자로 기록됩니다'},{t:'여기서 접는다',d:'폐업하고 결과를 봅니다'}],{cancel:false});if(k===0){const v=Math.ceil((-S.cash+1e6)/1e6)*1e6;S.cash+=v;S.invested+=v;log(`추가 출자 ${won(v)}`)}else end('bankrupt','자금 부족으로 폐업','현금이 바닥나 더 버틸 수 없었습니다. '+(S.crim?'사업을 접어도 형사사건은 계속됩니다. ':'')+' 빌려준 돈은 장부에 남아 있어도 당장 쓸 수 있는 돈이 아닙니다.')}}
const FT=R.fines;
/* 위반별 과태료(영 별표 3, 개인채무자보호법 영 별표 3)와 영업정지(영 별표 2). 배열은 1차, 2차, 3차 정지 일수. X는 등록취소 */
const PEN={rateC:[0,[30,91,182]],report:['A',0],contract:['A',[91,182,'X']],ad:['A',[91,182,'X']],fake:[0,[91,182,'X']],sign:['B',[0,91,182]],docs:['B',[0,91,182]],coll:['B',[0,91,182]],change:['B',[0,91,182]],refuse:['C',[91,182,'X']],col7:['B',0],workout:['B',0],auction:['D',0],rate:[0,[182,'X']],broker:[0,[182,'X']],lend:[0,[182,'X']],collect:[0,[182,'X']]};
async function punish(list){S.pen=S.pen||{};const stops=[],cr=[];let rev='';for(const [key,why,l] of list){const [tier,st]=PEN[key],a=(S.pen[key]||[]).filter(d=>S.day-d<1095);a.push(S.day);S.pen[key]=a;const n=a.length;S.viol.push({d:S.day,t:why});blip(150,.3);
  if(tier){const v=FT[tier][Math.min(n,3)-1];spend('fine',v);log(`과태료 ${won(v)}: ${why}`);await say(`과태료 ${won(v)}을 냈습니다.\n사유: ${why} (3년 안에 ${n}번째)`);await need()}
  else{log('위반 적발: '+why);await say(`위반이 적발됐습니다.\n${why}`);if(CLAW[key]&&(key==='collect'||chance(.8)))cr.push([key,why,l])}
  if(st){const d=st[Math.min(n,st.length)-1];if(d==='X')rev=why;else if(d)stops.push([d,tier||['fake','rateC'].includes(key)?'일부정지':'전부정지'])}}
 for(const x of cr)await startCase(...x);
 if(rev){if(S.crim){await closeShop('3년 안에 같은 위반이 다시 적발돼');await say('등록은 취소됐지만 수사와 재판은 계속됩니다.');return}await closeShop('3년 안에 같은 위반이 다시 적발돼');await after('등록취소')}
 if(stops.length){stops.sort((a,b)=>b[0]-a[0]);const days=Math.min(365,Math.round(stops[0][0]+stops.slice(1).reduce((a,x)=>a+x[0]/2,0))),t=`영업 ${stops[0][1]} ${Math.round(days/30.4)}개월`;S.stopUntil=Math.max(S.stopUntil,S.day+days);log(t);await say(`${t}입니다. ${ymd(S.stopUntil)}까지 새 대출을 할 수 없습니다. 이미 빌려준 돈은 계속 받을 수 있습니다.`)}}
function settle(l,amt){/* 받은 돈을 밀린 이자, 원금 순서로 */const i=Math.min(amt,l.arr),p=Math.min(amt-i,l.bal);l.arr-=i;l.bal-=p;l.paid+=i;if(l.lg!=null)l.lg-=i+p;S.cash+=i+p;book('int',i);if(l.bal<1){l.bal=0;l.st='done'}return i+p}
function writeOff(l,why,legal){book('bad',l.bal);if(legal)book('badTax',l.bal);log(`${l.name} ${won(l.bal)} 손실 처리 (${why})`);l.lost=(l.lost||0)+l.bal;l.bal=0;l.arr=0;l.st='bad'}
/* 서울회생법원 2025년 상반기 변제율 분포 */
function rehabRate(){let x=rnd()*100;const d=[6.1,19,18.8,15.5,11.2,8.6,6.2,4.5,2.7,7.4];for(let i=0;i<10;i++){if(x<d[i])return(i+.2+rnd()*.7)/10;x-=d[i]}return RL.rehabRepay}
const owed=l=>l.arr+Math.min(l.bal,l.missP);
function cure(l){const v=owed(l);l.miss=0;l.missP=0;l.st='ok';l.cause=null;l.known=false;return settle(l,v)}
async function monthly(){const c=date(),m=c.getUTCMonth()+1,y=c.getUTCFullYear(),msg=[];let got=0,int0=sum('int');const before=S.cash;
 // 고정비
 if(S.office){spend('rent',S.office.rent);}if(S.reg!=null)spend('rent',50000);if(open()&&S.ad.budget&&!stopped())spend('ad',S.ad.budget);if(S.debt){const i=S.debt*.01;spend('interest',i)}if(S.living){S.cash-=S.living;S.taken+=S.living}
 // 대출
 for(const l of S.loans){if(!live(l))continue;const days=S.day-l.last;l.last=S.day;
  if(l.st==='rehab'){if(l.wait>0){l.wait--;continue}const v=Math.min(l.bal,l.orig/36);l.bal-=v;S.cash+=v;got+=v;if(--l.left<=0||l.bal<1){if(l.bal>=1)writeOff(l,'개인회생 종료 후 면책',true);else{l.st='done';l.bal=0}}continue}
  const int=l.bal*l.rate/100*days/365;if(l.lg>0)l.lg+=l.lg*CAP*days/365;
  if(l.st==='garn'){l.arr+=int;if(chance(.02)){writeOff(l,'압류 중 퇴사',true);msg.push(`${l.name} 퇴사로 압류 종료`)}else{const v=settle(l,Math.min(l.garn,l.bal+l.arr));got+=v;if(l.st==='done'){msg.push(`${l.name} 압류로 완납`);log(`${l.name} 압류로 완납`)}}continue}
  if(l.st==='court'){l.arr+=int;if(S.day>=l.court.end)await court(l);continue}
  if(l.st==='ok'){l.age++;const last=l.age>=l.term,pr=last?l.bal:Math.min(l.bal,Math.max(0,l.pay-int));
   if(chance(l.pd)){l.st='late';l.miss=1;l.arr=int;l.missP=pr;l.cause=l.kind==='fraud'?'gone':pick(['forget','forget','short','short','short','job','job']);msg.push(`${l.name} 연체 시작 (${man(int+pr)})`);log(`${l.name} 연체 시작`)}
   else{l.arr=int;if(chance(.012)&&!last){got+=settle(l,int+l.bal);msg.push(`${l.name} 중도 완납`);log(`${l.name} 중도 완납`)}else{got+=settle(l,int+pr);if(l.st==='done'){msg.push(`${l.name} 완납`);log(`${l.name} 완납`)}}}}
  else if(l.st==='late'){l.arr+=int+l.missP*((l.late||lateRate(l.rate))-l.rate)/100*days/365;
   if(chance({forget:.35,short:.12,job:.03,gone:0}[l.cause])){const v=cure(l);got+=v;msg.push(`${l.name} 밀린 돈 ${man(v)} 입금`);log(`${l.name} 연체 해소`)}
   else{l.miss++;l.missP=Math.min(l.bal,l.missP+Math.max(0,l.pay-int));
    if(l.cause!=='gone'&&!l.coll&&l.miss>=2&&chance(l.cause==='job'?.10:.04)){const rt=rehabRate(),off=Math.round(l.bal*(1-rt));l.bal-=off;l.lost=(l.lost||0)+off;book('bad',off);book('badTax',off);l.st='rehab';l.orig=l.bal;l.rt=rt;l.left=36;l.wait=3;l.arr=0;msg.push(`${l.name} 개인회생 신청`);log(`${l.name} 개인회생 신청`);if(!S.tips.rehab){S.tips.rehab=1;await say(`${l.name} 손님이 개인회생을 신청했습니다. 이제 갚으라고 연락하면 안 되고 법원에 채권자로 참여해야 합니다. 석 달쯤 뒤부터 3년에 나눠 원금의 ${Math.round(l.rt*100)}%만 들어오고 나머지는 면책됩니다. 서울회생법원 사건의 중간값은 ${Math.round(RL.rehabRepay*100)}%입니다.`)}}
    else if(l.cause!=='gone'&&l.cause!=='forget'&&l.miss>=2&&!l.asked&&chance(.12)){l.asked=true;const k=await ask(`${l.name} 손님이 채무조정을 요청했습니다. 밀린 돈 ${won(owed(l))}, 남은 원금 ${man(l.bal)}입니다. 10영업일 안에 답해야 합니다.`,[{t:'채무조정을 받아들인다',d:'이자를 3분의 1 낮추고 24개월로 다시 나눔'},{t:'이유 없이 거절한다'}],{ref:['workout'],cancel:false});if(k===0){await restructure(l);msg.push(`${l.name} 채무조정`)}else await punish([['workout',`채무조정 요청을 이유 없이 거절 (${l.name})`]])}
    else if(l.miss>12)writeOff(l,'1년 넘게 연체, 세금 비용으로는 인정 안 됨'),msg.push(`${l.name} 손실 처리`)}}}
 // 기한을 넘긴 신고
 if(m===8||m===2){const k=m===8?y+'-1':(y-1)+'-2',e=m===8?dayOf(y,7,1):dayOf(y,1,1);if(S.reg!=null&&S.reg<e&&!S.reports[k]){S.reports[k]='미제출';await punish([['report','반기 보고서 미제출']])}}
 if(m===4||m===6){const p=y-1,b=S.books[p],k=m===4?'eduTax':'incTax';if(b&&((b.int||0)+(b.fee||0))&&S[k][p]==null){const v=Math.ceil((m===4?eduTax(p):incomeTax(p))*(hush?1:1.2));S[k][p]=v;spend('tax',v);if(!hush)S.viol.push({d:S.day,t:(m===4?'교육세':'종합소득세')+' 기한 내 미신고'});log(`세금 ${won(v)} (가산세 포함)`);await say(`${m===4?'교육세':'종합소득세'} 신고 기한을 넘겼습니다. 무신고 가산세 20%를 더해 ${won(v)}을 냈습니다.`)}}
 if(S.changeDue&&S.day>S.changeDue){S.changeDue=null;await punish([['change','15일 안에 변경등록을 하지 않음']])}
 if(open())await risks();
 // 자본과 실적
 const nw=worth();if(S.reg!=null){if(nw<MIN){if(S.low==null){S.low=S.day;await say(`순자산이 ${won(nw)}으로 1억원 아래입니다.\n\n6개월 안에 다시 채우지 못하면 등록취소 사유가 됩니다. 은행에서 내 돈을 더 넣을 수 있습니다.`)}else if(S.day-S.low>183)return finish('capital','순자산 미달로 등록취소',`순자산이 6개월 넘게 1억원에 못 미쳤습니다. 지금 순자산은 ${won(nw)}입니다.\n\n떼인 돈과 월세, 생활비가 모두 순자산을 깎습니다.`)}else S.low=null;
  if(S.day-(S.lastLoan??S.reg)>183&&!S.loans.some(live))return finish('idle','영업실적 없음으로 등록취소','6개월 넘게 대출 실적이 없어 등록이 취소됐습니다.');
  if(S.day===S.expire-91||(S.day>S.expire-91&&!S.tips.renew)){S.tips.renew=1;await say(`등록 만료가 다가옵니다. ${ymd(S.expire-91)}부터 ${ymd(S.expire-30)} 사이에 구청에 갱신을 신청하세요. 교육 이수증도 새로 필요합니다.`)}}
 if(open())S.leads=3+(stopped()?0:S.ad.budget>=500000?6:S.ad.budget>=200000?3:0);
 const pm=date(S.day-1);S.hist.push({ym:`${pm.getUTCFullYear()}.${pm.getUTCMonth()+1}`,nw:worth(),cash:S.cash,int:sum('int')-int0});
 if(S.reg!=null||S.loans.length)await say(`${pm.getUTCMonth()+1}월 결산\n받은 돈 ${won(got)} (이자 ${won(sum('int')-int0)})\n현금 ${won(before)} → ${won(S.cash)}\n순자산 ${won(worth())}`+(msg.length?'\n\n'+msg.slice(0,6).join('\n')+(msg.length>6?`\n그 밖에 ${msg.length-6}건`:''):''));
 await need();if(!hush&&!S.over&&S.reg!=null)await monthSec();hud()}
async function monthSec(){const l=S.loans.find(l=>l.over&&!l.told&&['ok','late'].includes(l.st)&&l.age>=1);if(l&&chance(.6)){l.told=1;await asSec(async()=>{await shout('잠시만요');await say(`비서: "${l.name} 손님 계약을 다시 계산했습니다. 실제 이자율이 연 ${pct(l.eff)}로 한도 20%를 넘습니다."${basis(['rate-fix'])}`,'shock')});const k=await ask('지금 바로잡을까요?',[{t:'바로잡는다',d:'금리를 낮추고 초과분을 원금에 충당합니다'},{t:'나중에 한다',d:'내 사무실의 계약 점검에서 할 수 있습니다'}],{ref:['rate-fix','rate-which'],cancel:false});if(k===0)await fixNow(l);return}
 const a=advise()[0],key=a.ref[0];if(a.p>=6&&S.tips.sec!==key+(a.p>=8?S.hist.length>>1:S.hist.length>>2)){S.tips.sec=key+(a.p>=8?S.hist.length>>1:S.hist.length>>2);await secSay(a.t,a.ref,a.mood)}}
async function risks(){
 for(const l of S.loans){if(l.st==='bad')continue;
  if(l.over&&(l.paid>0||l.feeTook)&&chance(.12)){const e=l.eff,x=fixLoan(l);l.fixed=null;l.exAmt=x.cut+x.back;await punish([['rate',`${l.name} 손님에게 실제로 연 ${pct(e)}의 이자를 받았습니다`,l]]);if(S.reg==null)return}
  else if(l.over&&!l.paid&&!l.feeTook&&chance(.03)){fixLoan(l);await punish([['rateC',`한도를 넘는 이자를 약속한 계약 (${l.name})`]])}
  else if(l.fixed&&l.took&&S.day-l.fixed<365&&chance(.015)){l.took=false;await punish([['rate',`${l.name} 손님에게 한도를 넘는 이자를 받았다가 나중에 바로잡았습니다`,l]]);if(S.reg==null)return}
  else if(l.broker&&chance(.07)){l.broker=false;await punish([['broker',`미등록 중개업자를 거친 ${l.name} 손님에게 돈을 빌려주었습니다`,l]]);if(S.reg==null)return}
  else if(l.sloppy&&chance(.03)){l.sloppy=false;await punish([['contract',`계약서 자필 기재 누락 (${l.name})`]])}}
 if(S.ad.budget&&S.ad.style==='miss'&&chance(.15)){S.ad.style='ok';await punish([['ad','광고 필수사항 누락']])}
 if(S.ad.budget&&S.ad.style==='fake'&&chance(.25)){S.ad.style='ok';await punish([['fake','정부 지원 대출로 오인하게 하는 광고를 했습니다']]);if(S.reg==null)return}
 if(S.lent&&chance(.3)){S.lent=false;await punish([['lend','등록증을 남에게 빌려주었습니다']]);if(S.reg==null)return}
 if(!S.crim&&chance(.006)){const l=S.loans.find(l=>l.st==='late');if(l)await startCase('collect','추심 방법을 문제 삼은 신고',l,true)}
 if(chance(1-(1-RL.inspectYear)**(1/12))){const k=await ask('구청 점검반이 사무실에 왔습니다. 계약서 원본, 소득서류, 게시물을 보여 달라고 합니다.',[{t:'점검에 응한다'},{t:'돌려보낸다',d:'지금은 바쁘다고 거절합니다'}],{ref:['inspect','case-refuse','fine-table'],cancel:false});
  if(k===1){await punish([['refuse','점검 거부']]);return}
  const bad=[];if(!S.sign)bad.push(['sign','대부조건 게시 누락']);if(S.loans.some(l=>l.noDocs))bad.push(['docs','소득서류를 받지 않은 대출']);if(S.loans.some(l=>l.noAsk))bad.push(['coll','제3자 담보를 본인에게 확인하지 않음']);if(S.loans.some(l=>l.sloppy))bad.push(['contract','계약서 자필 기재 누락']);S.loans.forEach(l=>{l.noDocs=l.sloppy=l.noAsk=false});
  if(!bad.length){log('구청 점검 통과');await say('서류와 게시물이 모두 갖춰져 있습니다. 지적 사항 없이 점검이 끝났습니다.')}else await punish(bad)}}
const garnishable=inc=>inc<=RL.garnishFloor?0:Math.min(inc-RL.garnishFloor,inc/2);
const saleFee=v=>v<=1e6?5000:v<=1e7?5000+(v-1e6)*.022:v<=5e7?203000+(v-1e7)*.015:v<=1e8?803000+(v-5e7)*.01:v<=3e8?1303000+(v-1e8)*.005:v<=5e8?2303000+(v-3e8)*.003:v<=1e9?2903000+(v-5e8)*.002:3903000;
const aucCost=(v,c)=>Math.round(((Math.min(7.2e6,Math.max(29e4,(2e5+Math.max(0,v-5e7)*.0011)*.7))+(v>2e8?88000:48000))*1.1+70000+220000+saleFee(v)+70*R.court.serviceUnit+8500+c*.0024)/100)*100;
async function court(l){const c=l.court;
 if(c.type==='order'&&!c.sued&&chance(.25)){c.sued=true;c.end=S.day+RL.smallClaimDays;const f=Math.round(stamp(l.bal)*.9)+R.court.smallClaimUnits*R.court.serviceUnit;spend('court',f);await say(`${l.name} 손님이 지급명령에 이의를 냈습니다. 소송으로 넘어가 비용 ${won(f)}을 더 냈습니다. 소액사건은 판결까지 평균 ${RL.smallClaimDays}일 걸립니다.`);return}
 if(c.type==='auction'){if(l.collBad){await say('담보 명의자가 동의한 적이 없다고 다퉈 경매가 취소됐습니다. 남의 이름으로 된 담보는 본인에게 직접 확인해야 합니다.');writeOff(l,'담보 무효',true);return}
  c.fail=c.fail||0;if(!chance(RL.auctionSold)&&c.fail<4){c.fail++;c.end=S.day+30;log(`${l.name} 담보 경매 ${c.fail}번째 유찰`);if(c.fail===1)await say(`담보 집이 유찰됐습니다. 전국 아파트 낙찰률은 ${pct(RL.auctionSold)}입니다. 한 달쯤 뒤에 더 낮은 값으로 다시 나옵니다.`);return}
  const ratio=RL.auctionRatio+.1-c.fail*.05+rnd()*.04-.02,left=Math.max(0,l.coll.value*ratio-l.coll.senior),back=Math.min(c.cost,left);S.cash+=back;book('court',-back);const g0=settle(l,Math.min(l.bal+l.arr,left-back));await say(`담보 집이 시세의 ${pct(ratio)}에 낙찰됐습니다. 선순위 ${man(l.coll.senior)}이 먼저 나가고, 미리 낸 경매 비용 ${won(back)}과 빚 ${won(g0)}을 받았습니다.`);log(`${l.name} 경매로 ${won(g0)} 회수`);if(live(l))writeOff(l,'경매 후 잔액',true);return}
 const inc=l.cause==='job'||l.cause==='gone'?0:(l.income||25e5),m=garnishable(inc);
 if(m<1e4){await say(`${c.type==='order'&&!c.sued?'지급명령이 확정됐습니다.':'판결을 받았습니다.'} 하지만 ${inc?`월급이 ${man(inc)}이라 압류할 수 있는 돈이 없습니다. 월 250만원까지는 압류가 금지됩니다.`:`${l.name} 손님에게 급여도 재산도 없습니다.`}\n\n이긴 재판도 돈이 되지 않을 수 있습니다.`);writeOff(l,'강제집행 불능',true);return}
 const f=3600+6*R.court.serviceUnit;spend('court',f);l.st='garn';l.garn=m;log(`${l.name} 급여 압류 시작 (월 ${won(m)})`);await say(`급여를 압류했습니다. 비용은 ${won(f)}입니다. 월급 ${man(inc)} 가운데 ${won(m)}까지 매달 받을 수 있습니다.`)}
async function expire(){if(!S.renewed)return finish('expired','등록 만료','갱신 신청 기한을 놓쳐 등록이 끝났습니다. 만료 3개월 전부터 1개월 전까지 신청해야 합니다.');S.renewed=false;S.tips.renew=0;S.expire=dayOf(date().getUTCFullYear()+3,date().getUTCMonth()+1,date().getUTCDate());S.cleared=true;jingle([523,659,784,1046,1318]);log('3년 등록 갱신 성공');await say('3년을 버티고 등록을 갱신했습니다. 목표 달성입니다.\n\n성적표를 확인하세요. 계속 운영할 수도 있습니다.');await report('3년 갱신 성공')}

// ── 상담 손님
const BASE=[0.0052,0.0078,0.0156,0.0260,0.0416,0.0572,0.0728,0.0910],OK2=[.9,.8,.6,.3,.12,.05,.02,.01],BANDLOW=[901,801,701,601,501,401,301,200],SUR='김이박최정강조윤장임한오서신권황안송류홍'.split('');
const pickW=a=>{let x=rnd()*a.reduce((t,v)=>t+v[1],0);for(const [v,w] of a){if(x<w)return v;x-=w}return a[0][0]};
/* 신용점수: 상위 10곳의 2026년 상반기 신규대출 분포(900점 이상 9.1%, 800점대 8.0%, 600~799점 53.6%, 599점 이하 29.3%). 소득: 서울회생법원 개인회생 신청자 분포 */
function customer(){const b=pickW([[0,9.1],[1,8],[2,22],[3,31.6],[4,17],[5,8],[6,3],[7,1.3]]),age=ri(21,74),income=pickW([[12,4],[17,25],[22,28.7],[27,18.5],[36,23.7]])*1e5+ri(-4,4)*5e4,dti=.05+rnd()*.5,coll=chance(.2)&&age>30,k=rnd(),kind=coll?(k<.25?'third':'plain'):k<.05?'fraud':k<.15?'broker':'plain';
 const look=LOOKS();if(age>58){look.h='#b9b3ac';look.old=1;look.st=look.hair?'bun':'swept'}const c={name:pick(SUR)+'○○',age,income,band:b,score:Math.min(950,BANDLOW[b]+ri(0,90)),dti,del:b<3?0:ri(0,b>4?3:1),kind,look,patience:4,purpose:pickW([['생활비',55],['밀린 월세',9],['병원비',9],['다른 대출 갚기',9.9],['가게 운영비',9.5],['이사비',7.6]]),seen:{}};
 if(coll){const v=ri(15,40)*1e7,s=Math.round(v*(.35+rnd()*.4)/1e7)*1e7;c.coll={value:v,senior:s};c.want=ri(2,6)*5e6}else c.want=pick([2,3,3,4,5,5,5,6,7,8,9,12])*1e6;
 const sv=MK.sectors.savings.rates[b],cd=MK.sectors.card.rates[b];c.alt=chance(OK2[b])?Math.min(19.9,Math.round((Math.min(sv??99,cd??99)+(rnd()*3-1.5))*10)/10):null;return c}
const risk=(c,m)=>c.kind==='fraud'?.35:Math.min(.3,BASE[c.band]*(1+Math.max(0,c.dti+m/c.income-.35)*3)*(1+c.del*.5)*(c.coll?.7:1));
function card(c){const s=c.seen,i=[`${c.age}세, ${c.purpose}`,`원하는 돈 ${man(c.want)}`];if(s.inc)i.push(`월소득 ${man(c.income)}`);if(s.cred){i.push(`신용점수 ${c.score}점, 연체이력 ${c.del}번`,`빚 갚는 돈이 소득의 ${Math.round(c.dti*100)}%`)}if(s.coll&&c.coll)i.push(`집 ${man(c.coll.value)}, 선순위 ${man(c.coll.senior)}`);scene.title=`${c.name} 손님`;scene.info=i;scene.bar=c.patience/4;scene.barName='인내심'}
async function encounter(forced){
 if(!forced&&open()&&S.leads<=0){if(!S.tips['q'+S.hist.length]){S.tips['q'+S.hist.length]=1;await say('이번 달 상담 손님은 모두 만났습니다. 사무실에서 광고를 정하거나 다음 달까지 기다리세요.')}return}
 const c=forced||customer();held.clear();blip(200,.2);flash=still||hooks.ask?0:24;if(flash)await new Promise(r=>setTimeout(r,420));scene={bg:'desk',look:c.look};card(c);
 if(!open()){if(!forced&&S.tips.early&&chance(.6)){scene=null;return}S.tips.early=1;const k=await ask(`손님: "${man(c.want)}만 급하게 빌려주세요. 등록증 같은 건 안 따질게요."\n\n아직 등록과 사업자등록이 끝나지 않았습니다.`,[{t:'등록이 끝나면 오시라고 한다'},{t:'지금 바로 빌려준다'}],{ref:['reg-need','lend-name'],cancel:false});if(k===1){S.viol.push({d:S.day,t:'등록 없이 대출'});log('등록 없이 돈을 빌려줌');await say(`등록 없이 ${man(c.want)}을 빌려줬습니다. 원금은 돌려받을 수 있어도 이자는 한 푼도 받을 수 없습니다.`);await startCase('unreg','등록하지 않고 돈을 빌려주었습니다',{name:c.name});return}await say('잘 참았습니다. 등록증이 나온 뒤에 다시 만나세요.');return}
 if(stopped()){await say(`영업정지 기간이라 새 대출을 할 수 없습니다. ${ymd(S.stopUntil)}까지 기다리세요.`);return}
 S.leads--;if(!S.tips.consult){S.tips.consult=1;await say('첫 상담입니다. 확인할수록 손님의 사정을 알게 되지만 인내심이 줄어듭니다. 충분히 알아본 뒤 조건을 제시하세요.')}
 if(c.kind==='broker')await say(`손님: "아는 분이 여기 가 보라고 해서 왔어요. ${man(c.want)} 필요해요."`);else await say(`손님: "${c.purpose} 때문에 ${man(c.want)}이 필요해요."`);
 for(;;){card(c);if(c.patience<=0){await say('손님: "다른 데 알아볼게요."\n손님이 기다리다 떠났습니다.');await pass(1);return}
  const k=await ask('무엇을 할까요?',[{t:'소득 서류 받기',d:c.seen.inc?'확인함':'급여명세, 소득금액증명'},{t:'신용과 빚 확인',d:c.seen.cred?'확인함':'신용점수, 연체, 갚는 돈'},{t:'담보와 경로 확인',d:c.seen.coll?'확인함':'무엇을 맡기는지, 누구 소개인지'},{t:'조건 제시하기'},{t:'정중히 거절하기'}],{ref:['afford','fin-compete','illegal-broker','coll-own','pl-limit'],cancel:false,tip:()=>consultTip(c)});
  if(k===0){if(!c.seen.inc)c.patience--;c.seen.inc=1;card(c);await say(c.kind==='fraud'?`월소득 ${man(c.income)}이라는 급여명세를 받았습니다.\n${c.fr===undefined&&(c.fr=chance(.75))||c.fr?'그런데 회사 전화번호가 없는 번호이고 글씨체가 줄마다 다릅니다.':'서류는 깔끔해 보입니다.'}`:`월소득 ${man(c.income)}을 서류로 확인했습니다.`)}
  else if(k===1){if(!c.seen.cred)c.patience--;c.seen.cred=1;card(c);const b=MK.bands[c.band],s=MK.sectors;await say(`신용점수 ${c.score}점(${b})입니다. 다른 빚으로 매달 소득의 ${Math.round(c.dti*100)}%를 갚고 있습니다.\n\n이 점수대 평균금리는 은행 ${s.bank.rates[c.band]??'자료 없음'}%, 저축은행 ${s.savings.rates[c.band]??'자료 없음'}%입니다.\n(금융상품한눈에 ${MK.disclosed})\n\n${c.alt?`손님: "저축은행 한 곳에서 연 ${c.alt}%로 된다고는 했어요."`:'손님: "은행이랑 저축은행은 다 안 된대요."'}`)}
  else if(k===2){if(!c.seen.coll)c.patience--;c.seen.coll=1;card(c);if(c.kind==='broker')await say('손님: "소개해 준 분한테 수수료를 벌써 드렸어요. 등록된 중개업자인지는 몰라요."\n\n등록된 중개업체 목록에 없는 이름입니다.');else if(c.coll){await say(`담보는 시세 ${man(c.coll.value)}인 집이고 앞선 빚이 ${man(c.coll.senior)}입니다.\n\n전국 평균인 시세의 ${pct(RL.auctionRatio)}에 낙찰된다면 내 몫으로 남는 돈은 ${man(Math.max(0,c.coll.value*RL.auctionRatio-c.coll.senior))}입니다.`+(c.kind==='third'?'\n\n등기부를 보니 집 주인이 손님의 어머니입니다.':''));if(c.kind==='third'&&!c.asked){const a=await ask('집 주인에게 어떻게 확인할까요?',[{t:'어머니에게 직접 확인한다'},{t:'손님 말을 믿는다'}],{ref:['coll-own'],cancel:false});c.asked=a===0?(chance(.5)?'yes':'no'):'skip';if(a===0)await say(c.asked==='yes'?'어머니가 담보 제공에 동의한다고 확인해 주었습니다.':'어머니: "그런 얘기 들은 적 없어요."\n담보로 쓸 수 없습니다.');if(c.asked==='no')c.coll=null}}else await say('담보는 없습니다. 소개받은 중개업자 없이 직접 찾아왔습니다.')}
  else if(k===4){await say(c.kind==='fraud'||c.kind==='broker'?'거절했습니다. 잘한 결정입니다.':'손님을 돌려보냈습니다.');log(`${c.name} 상담 거절`);await pass(1);return}
  else if(k===3&&await offer(c))return}}
async function offer(c){
 const top=Math.floor(Math.min(S.cash,Math.max(c.want*1.5,3e6))/5e5)*5e5;if(top<5e5){await say('빌려줄 현금이 없습니다.');return false}
 const tm0=await terms(c,top,c.tm);if(!tm0)return false;c.tm=tm0;const{amt,term,rate,late}=tm0,fee=amt*tm0.fee/100,m=pay(amt,rate,term),e=eff(amt-fee,m,term);
 if(e>CAP+.0005){const k=await ask(`손님이 실제로 받는 ${won(amt-fee)} 기준으로 계산하면 실제 이자율이 연 ${pct(e)}입니다. 법정 상한 20%를 넘습니다.`,[{t:'조건을 다시 정한다'},{t:'그대로 진행한다'}],{ref:['rate','rate-pre','rate-break','rate-which'],tip:()=>['그대로 계약하면 안 됩니다. 이자를 한 번이라도 받으면 영업정지 6개월과 형사처벌 대상이 됩니다.',['rate-break','crime-law'],'shock']});if(k!==1)return false}
 const lim=c.age<=29||c.age>=70?R.noDocsLimit.age29orLess_70orMore:R.noDocsLimit.default;let noDocs=false;
 if(amt>lim&&!c.seen.inc){const k=await ask(`${c.age}세 손님에게 ${man(lim)}을 넘게 빌려주려면 소득 서류가 필요합니다. 아직 받지 않았습니다.`,[{t:'돌아가서 서류를 받는다'},{t:'서류 없이 진행한다'}],{ref:['afford','fine-table']});if(k!==1)return false;noDocs=true}
 if(c.seen.inc&&c.seen.cred&&c.dti+m/c.income>.6){const k=await ask(`이 대출까지 합치면 손님은 소득의 ${Math.round((c.dti+m/c.income)*100)}%를 빚 갚는 데 씁니다. 갚을 능력을 넘는 대출은 금지됩니다.`,[{t:'조건을 다시 정한다'},{t:'그대로 진행한다'}],{ref:['afford']});if(k!==1)return false}
 if(c.alt&&rate>c.alt+.5){c.patience-=2;card(c);await say(`손님: "저축은행이 연 ${c.alt}%인데 여기는 더 비싸네요."`);return false}
 if(amt<c.want*.5&&!chance(.4)){c.patience--;card(c);await say('손님: "그 돈으로는 부족해요."');return false}
 if(!chance(c.alt?Math.min(.97,.97-Math.max(0,rate-c.alt+2)*.1):.96)){c.patience--;card(c);await say('손님: "이자가 부담스러운데 조금만 낮춰 주세요."');return false}
 const ck=await ask('손님이 조건을 받아들였습니다. 계약서를 어떻게 쓸까요?',[{t:'손님이 직접 적고 설명한다',d:'금액, 이자율, 기간, 연체이자율을 자필로'},{t:'내가 대신 적고 서명만 받는다',d:'빨리 끝납니다'}],{ref:['contract','handwrite','contract-items','keep-docs'],cancel:false});
 const l={id:S.nid++,name:c.name,look:c.look,income:c.income,age0:c.age,kind:c.kind,prin:amt,bal:amt,rate,term,pay:m,age:0,start:S.day,last:S.day,st:'ok',miss:0,missP:0,arr:0,paid:0,pd:risk(c,m),coll:c.coll||null,collBad:c.kind==='third'&&c.asked!=='yes',score:c.score,calls:[],cause:null};
 l.late=late;l.feeTook=fee>0;if(e>CAP+.0005){l.over=1;l.eff=e;l.lg=amt-fee}if(c.kind==='broker')l.broker=true;if(ck===1)l.sloppy=true;if(noDocs)l.noDocs=true;if(c.kind==='third'&&c.asked!=='yes')l.noAsk=true;
 S.cash-=amt-fee;if(fee)book('fee',fee);S.loans.push(l);S.lastLoan=S.day;log(`${c.name}에게 ${won(amt)} 대출 (연 ${rate}%, ${term}개월)`);jingle([523,784]);await say(`${won(amt-fee)}을 보냈습니다. 매달 1일에 ${won(m)} 정도가 들어옵니다.`);await pass(1);return true}

// ── 연체 관리
async function restructure(l){const r=Math.round(l.rate/3*2*10)/10,back=l.arr;l.term=24;l.age=0;l.rate=r;l.arr=0;l.pay=pay(l.bal,r,24);l.pd=Math.max(.008,l.pd*.8);l.miss=0;l.missP=0;l.st='ok';l.cause=null;l.known=false;log(`${l.name} 채무조정 (연 ${r}%, 24개월)`);await say(`합의했습니다. 밀린 이자 ${won(back)}은 받지 않기로 했고, 연 ${r}%로 매달 ${won(l.pay)}씩 갚습니다.`)}
const CALL={forget:'"아, 깜빡했네요. 바로 보낼게요."',short:'"월급이 늦어져서요. 조금만 기다려 주세요."',job:'"일을 그만두게 됐어요. 지금은 방법이 없네요."',gone:'없는 번호라는 안내가 나옵니다.'};
async function collect(l){scene={bg:'phone',look:{...l.look,mood:'bad'}};
 for(;;){if(l.st!=='late')return;l.calls=l.calls.filter(d=>S.day-d<7);scene.title=`${l.name} 연체 ${l.miss}개월째`;scene.info=[`밀린 돈 ${won(owed(l))}`,`남은 원금 ${man(l.bal)}`,`이번 7일 연락 ${l.calls.length}번 / ${R.collection.contactsPer7Days}번`];if(l.known)scene.info.push({forget:'사정: 깜빡함',short:'사정: 일시적 부족',job:'사정: 실직',gone:'사정: 연락 두절'}[l.cause]);scene.bar=null;
  const k=await ask('어떻게 할까요?',[{t:'낮에 전화한다',d:'하루가 지나갑니다'},{t:'밤 10시에 전화한다',d:'집에 있을 시간입니다'},{t:'가족에게 전화한다',d:'대신 갚아 달라고 합니다'},{t:'채무조정을 제안한다',d:'이자를 낮추고 기간을 늘립니다'},{t:'법원 절차를 밟는다',d:'두 달 이상 밀리고 대출금의 10%를 넘으면'},{t:'그만둔다'}],{ref:['col-7','col-time','col-family','col-who','workout','accel','order','small','rehab'],tip:()=>lateTip(l)});
  if(k===-1||k===5)return;
  if(k===0){if(l.calls.length>=R.collection.contactsPer7Days){const a=await ask('이미 7일 동안 7번 연락했습니다. 한 번 더 하면 추심총량제를 어깁니다.',['전화를 내려놓는다','그래도 전화한다'],{ref:['col-7']});if(a!==1)continue;if(chance(.5)){await punish([['col7','7일 7회를 넘긴 추심 연락']]);continue}}
   l.calls.push(S.day);l.known=true;const n=l.calls.length;await say(`나: "${S.name}의 대표입니다. 이번 달 상환금 때문에 전화드렸습니다."\n\n${CALL[l.cause]}`);if(chance({forget:.8,short:.28,job:.05,gone:0}[l.cause]/Math.sqrt(n))){const v=cure(l);log(`${l.name} 연체 ${won(v)} 회수`);jingle([659,880]);await say(`밀린 돈 ${won(v)}이 들어왔습니다.`);await pass(1);return}await pass(1)}
  else if(k===1||k===2){l.calls.push(S.day);const a=await ask(k===1?'밤 9시부터 아침 8시 사이의 추심 연락은 불법입니다.':'가족에게 빚을 알리는 것은 불법입니다.',['하지 않는다','그래도 한다'],{ref:[k===1?'col-time':'col-family','stop-table']});if(a!==1){l.calls.pop();continue}
   if(chance(.35)){const v=cure(l);await say(`겁을 먹은 손님이 ${won(v)}을 보냈습니다. 하지만 통화가 녹음됐을 수 있습니다.`)}else await say('통화는 됐지만 돈은 들어오지 않았습니다.');if(chance(.55))await punish([['collect',k===1?`${l.name} 손님에게 밤 10시에 추심 전화를 했습니다`:`${l.name} 손님의 가족에게 대신 갚으라고 했습니다`,l]]);await pass(1);return}
  else if(k===3){const a=await ask('밀린 이자를 원금에 합치고 이자율을 3분의 1 낮춰 24개월로 다시 나눕니다. 받는 이자는 줄지만 회복할 가능성이 커집니다.',['제안한다','그만둔다'],{ref:['workout']});if(a!==0)continue;if(l.cause==='gone'){l.known=true;await say('연락이 닿지 않아 제안할 수 없습니다.');continue}if(l.cause==='job'&&chance(.4)){l.known=true;await say('손님: "소득이 없어서 그 조건도 어려워요."');await pass(3);continue}
await restructure(l);await pass(3);return}
  else if(k===4){if(l.miss<2||owed(l)<=l.prin*.1){await say('아직 기한의 이익이 살아 있습니다. 대부거래표준약관은 두 번 이상 연속으로 밀리고 그 금액이 대출금의 10분의 1을 넘어야 남은 원금까지 청구할 수 있게 합니다.');continue}if(await sue(l))return}}}
const stamp=v=>v<1e7?v*.005:v*.0045+5000;
async function sue(l){const v=l.bal+l.arr,a=Math.ceil(stamp(v)*.1*.9/100)*100+R.court.paymentOrderUnits*R.court.serviceUnit*2,b=Math.ceil(stamp(v)*.9/100)*100+R.court.smallClaimUnits*R.court.serviceUnit;
 const home=l.coll&&l.coll.value<=6e8,ac2=l.coll?aucCost(l.coll.value,v):0;const k=await ask(`청구할 돈은 ${won(v)}입니다. 어떤 절차로 할까요?`,[{t:'지급명령',d:`비용 ${won(a)}, 두 달쯤. 이의하면 소송`},{t:'소액사건재판',d:`비용 ${won(b)}, 판결까지 평균 ${RL.smallClaimDays}일`},l.coll?{t:'담보 집 경매',d:`미리 내는 비용 ${won(ac2)}, ${home?'14개월 넘게':'8개월 넘게'}`}:null],{ref:['order','small','small-cost','garnish','auc-cost','house-auc','accel']});if(k<0)return false;
 if(k===1&&v>R.court.smallClaimMax){await say('3,000만원이 넘어 소액사건으로 할 수 없습니다.');return false}
 const n=await ask('남은 원금까지 한꺼번에 청구하려면 기한이익 상실을 먼저 알려야 합니다.',[{t:'등기우편으로 예고한다',d:'10영업일을 기다립니다'},{t:'예고 없이 바로 신청한다'}],{ref:['accel'],cancel:false});
 const cost=[a,b,ac2][k];if(S.cash<cost){await say('비용을 낼 현금이 모자랍니다.');return false}spend('court',cost);if(n===1&&k===2)await punish([['auction',`경매 예정을 알리지 않고 신청 (${l.name})`]]);else if(n===1){await say(`법원이 예고 통지가 없었다며 받아 주지 않았습니다. 비용 ${won(cost)}만 나갔습니다.`);log(`${l.name} 신청 각하`);return true}
 l.st='court';l.court={type:['order','small','auction'][k],end:S.day+14+[50,RL.smallClaimDays,home?408:228][k],cost:k===2?cost:0};log(`${l.name} ${['지급명령','소액사건','경매'][k]} 신청`);await say('예고 통지를 보내고 법원에 신청했습니다. 결과가 나오면 월말 결산 때 알려 드립니다.');await pass(1);return true}

// ── 건물
async function loop(text,make){for(;;){const o=make().filter(Boolean),k=await ask(typeof text==='function'?text():text,[...o,'나가기'],{});if(k<0||k===o.length)return;if(await o[k].f()===true)return}}
const RENT=RL.rentPerM2*RL.officeM2;
const PLACE={
'집':()=>loop(()=>`${ymd()} 집입니다. 쉬면 날짜가 지나갑니다.`,()=>[{t:'하루 쉬기',f:()=>pass(1)},{t:'일주일 쉬기',f:()=>pass(7)},{t:'다음 달 1일까지 쉬기',d:'이자가 들어오고 월말 결산을 합니다',f:()=>{const c=date();return pass(dayOf(c.getUTCFullYear(),c.getUTCMonth()+2,1)-S.day)}},{t:'장부 보기',f:ledger}]),
'도서관':async()=>{await say('대부업 창업 DB를 찾아볼 수 있는 곳입니다.');await dbPanel()},
'대부협회':()=>loop('한국 대부 업계의 교육과 공제를 맡는 곳입니다.',()=>[
 {t:'대부업 교육 받기',d:`${won(R.fees.education)}, 2주`,f:async()=>{if(S.edu&&S.edu.done+183>=S.day&&!(renewOpen()&&S.edu.done<S.expire-183)){await say('이미 유효한 이수증이 있거나 교육 중입니다.');return}const k=await ask('온라인 강의와 집합교육을 듣습니다. 비용은 2025년 안내 기준이라 실제로는 협회에 확인해야 합니다.',['신청한다','나중에'],{ref:['edu','edu-cost']});if(k!==0)return;S.edu={done:S.day+14};spend('setup',R.fees.education,'대부업 교육비');await pass(14)}},
 S.bond?null:{t:'보증금 준비하기',d:'공제 가입 또는 1,000만원 예탁',f:async()=>{const k=await ask('손해배상 책임을 보장할 방법을 고르세요.',[{t:'협회 공제에 가입한다',d:`6년 공제료 ${won(R.bond.mutualFee6y)}, 돌려받지 못합니다`},{t:'1,000만원을 예탁한다',d:'내 돈으로 남지만 빌려줄 수 없습니다'}],{ref:['bond','bond-cost','bond-after']});if(k===0){S.bond='mutual';spend('setup',R.bond.mutualFee6y,'공제료');await say('공제증서를 받았습니다.')}else if(k===1){S.bond='cash';S.cash-=R.bond.sido;log('보증금 1,000만원 예탁');await say('예탁증서를 받았습니다.')}}},
 {t:'협회 가입 물어보기',f:()=>say('개인 시·도 등록은 협회 가입이 선택입니다. 법인은 가입해야 합니다.')}]),
'부동산':()=>loop(()=>S.office?`지금 사무실: ${S.office.name}`:'영업소로 쓸 사무실을 찾으시나요?',()=>{const mk=(name,dep,rent,fee,type,d)=>({t:name,d,f:async()=>{if(S.apply){await say('등록 심사 중에는 사무실을 바꿀 수 없습니다.');return}if(S.office&&S.office.type===type){await say('이미 쓰고 있는 사무실입니다.');return}const old=S.office?S.office.dep:0;if(S.cash+old<dep+fee){await say('현금이 모자랍니다.');return}const k=await ask(`${name}\n보증금 ${man(dep)}, 월세 ${won(rent)}, 중개보수와 잡비 ${man(fee)}\n\n계약할까요?`,['계약한다','다시 생각한다'],{ref:['office','mk-rent','office-share','office-sub','news-office']});if(k!==0)return;S.cash+=old-dep;S.office={name,dep,rent,type};spend('setup',fee,name+' 계약 비용');if(S.reg!=null){S.changeDue=S.day+15;await say('사무실을 옮겼습니다. 15일 안에 구청에 변경등록을 해야 합니다.')}else await say('계약했습니다. 등록 신청 때 임대차계약서를 냅니다.');await pass(1)}});
 return [mk('작은 상가 사무실 (33㎡)',1e7,RENT,Math.round((1e7+RENT*100)*.009/1000)*1000,'ok',`보증금 1,000만원, 월세 ${won(RENT)}, 1년`),mk('공유오피스 1인실',1e6,25e4,0,'share','보증금 100만원, 월세 25만원'),mk('우리 아파트 방 한 칸',0,0,0,'apt','돈이 들지 않습니다'),mk('3개월 단기 사무실',2e6,45e4,2e5,'short','보증금 200만원, 월세 45만원')]}),
'구청':()=>loop('지역경제과 대부업 담당 창구입니다.',()=>[
 S.reg==null&&!S.apply?{t:'대부업 등록 신청',f:apply}:null,S.apply?{t:'심사 상황 묻기',f:()=>say(`처리 기간은 14일입니다. ${ymd(S.apply.day)} 결과가 나옵니다.`)}:null,
 reportDue()?{t:'반기 보고서 내기',d:reportDue().by+'까지',f:async()=>{const r=reportDue();S.reports[r.k]='제출';log('반기 보고서 제출');await say(`대출잔액 ${won(S.loans.filter(live).reduce((a,l)=>a+l.bal,0))}, 거래자 ${S.loans.filter(live).length}명으로 보고서를 냈습니다.`);await pass(1)}}:null,
 S.changeDue?{t:'변경등록 하기',f:async()=>{if(S.office.type!=='ok'&&S.office.type!=='share'){await say('이 장소는 영업소로 인정되지 않습니다. 다른 사무실을 구해 오세요.');return}S.changeDue=null;log('변경등록');await say('바뀐 사무실로 등록 내용을 고쳤습니다.');await pass(1)}}:null,
 renewOpen()?{t:'등록 갱신 신청',d:`${ymd(S.expire-30)}까지`,f:renew}:null,
 {t:'무엇이 필요한지 묻기',f:()=>showItems('등록에 필요한 것',['cap-person','docs','edu','office','bond','name','fee','process-days'])},
 S.reg!=null?{t:'폐업 신고',f:async()=>{const k=await ask('폐업하면 3년 동안 다시 대표자가 될 수 없습니다. 정말 끝낼까요?',['계속 운영한다','폐업한다'],{ref:['close','bond-after']});if(k===1)return finish('closed','자진 폐업','폐업 신고를 하고 등록증을 돌려주었습니다. 남은 대출은 이자 한도와 추심 규제를 지키며 정리합니다.')}}:null]),
'세무서':()=>loop('민원봉사실입니다.',()=>[S.reg!=null&&!S.biz?{t:'사업자등록 신청',f:async()=>{S.biz=true;S.leads=3;log('사업자등록 완료');await pass(2);jingle([523,659,784]);await say('금융업으로 사업자등록증이 나왔습니다. 이제 영업할 수 있습니다.\n\n먼저 사무실에 게시물을 걸고, 오른쪽 아래 상담 골목에서 손님을 만나세요.')}}:null,
 taxDue('edu')!=null?{t:'교육세 신고',d:won(eduTax(taxDue('edu'))),f:async()=>{const y=taxDue('edu'),v=eduTax(y);S.eduTax[y]=v;spend('tax',v,`${y}년 교육세`);await say(`지난해 이자와 수수료의 0.5%인 ${won(v)}을 냈습니다.`)}}:null,
 taxDue('inc')!=null?{t:'종합소득세 신고',d:won(incomeTax(taxDue('inc'))),f:async()=>{const y=taxDue('inc'),v=incomeTax(y);S.incTax[y]=v;spend('tax',v,`${y}년 종합소득세`);await say(`${y}년 이익 ${won(profit(y))}에서 기본공제 150만원을 빼고 계산했습니다. 지방소득세까지 ${won(v)}입니다.\n\n다른 소득이 있으면 실제 세금은 더 많아집니다.`)}}:null,
 {t:'세금 일정 묻기',f:()=>showItems('세금 일정',['bizreg','tax-edu','tax-income','tax-rate','tax-bad'])}]),
'은행':()=>loop(()=>`현금 ${won(S.cash)}\n은행 1년 정기예금 평균은 연 ${MK.deposit.bank12m}%입니다.`,()=>[
 {t:'내 돈 더 넣기',d:`지금까지 ${man(S.invested)}`,f:async()=>{const v=await num('사업에 얼마를 더 넣을까요?',{val:Math.max(1e6,Math.ceil(Math.max(0,MIN-worth())/5e5)*5e5+5e5),min:5e5,max:1e8,step:5e5,fmt:man,note:x=>`넣은 뒤 순자산 ${won(worth()+x)}`});if(v){S.cash+=v;S.invested+=v;log(`추가 출자 ${won(v)}`)}}},
 {t:'생활비 바꾸기',d:S.living?`매달 ${man(S.living)}`:'사업에서 꺼내지 않음',f:async()=>{const v=await setLiving();if(v!=null){S.living=v;log(v?`생활비 월 ${won(v)}`:'생활비를 사업에서 꺼내지 않음');await say(v?`다음 달 1일부터 매달 ${won(v)}이 나갑니다.`:'이제 생활비가 사업 자금에서 나가지 않습니다.')}}},
 open()?{t:'운영자금 빌리기',d:S.debt?`빌린 돈 ${man(S.debt)}`:'연 12% (게임 가정)',f:async()=>{const k=await ask('빌린 돈은 연 12%로 매달 이자만 냅니다. 소형 업체의 조달금리가 두 자릿수라는 보도를 바탕으로 한 가정입니다. 빌린 돈은 순자산을 늘려 주지 않습니다.',['1,000만원 빌린다',S.debt?'1,000만원 갚는다':'그만둔다'],{ref:['pl-borrow','risk-margin','asset-cap']});if(k===0){if(S.debt>=3e7){await say('은행: "더는 어렵습니다."');return}S.debt+=1e7;S.cash+=1e7;log('1,000만원 차입')}else if(k===1&&S.debt){if(S.cash<1e7){await say('현금이 모자랍니다.');return}S.debt-=1e7;S.cash-=1e7;log('1,000만원 상환')}}}:null,
 {t:'지금 금리 물어보기',f:()=>showItems('지금 시장 금리',['fin-bank','fin-savings','fin-card','fin-insurance','fin-lender','fin-compete','fin-deposit'])}]),
'내 사무실':async()=>{if(!S.office){await say('아직 사무실이 없습니다. 부동산에서 먼저 구하세요.');return}await loop(()=>`${S.name||S.office.name}\n${next().t}`,()=>[
 S.loans.some(l=>l.st==='late')?{t:`연체 관리 (${S.loans.filter(l=>l.st==='late').length}건)`,f:async()=>{const a=S.loans.filter(l=>l.st==='late'),k=await ask('누구에게 연락할까요?',a.map(l=>({t:l.name,d:`${l.miss}개월째, 밀린 돈 ${man(owed(l))}`})));if(k>=0){const s=scene;await collect(a[k]);scene=s}}}:null,
 {t:'비서에게 조언 듣기',d:'지금 상황에서 할 일',f:secretary},S.loans.length?{t:'계약 점검하기',d:issues().length?`고칠 계약 ${issues().length}건`:'이자율과 서류를 다시 확인',f:audit}:null,{t:'장부 보기',f:ledger},
 S.reg!=null?{t:'광고 정하기',d:S.ad.budget?`매달 ${man(S.ad.budget)}`:'광고 없음',f:async()=>{const k=await ask('매달 광고비를 정하세요. 광고가 많으면 상담 손님이 늘어납니다.',[{t:'하지 않는다',d:'한 달 3명'},{t:'20만원',d:'한 달 6명'},{t:'50만원',d:'한 달 9명'}]);if(k<0)return;const b=[0,2e5,5e5][k];if(b){const t=await ask('광고 문구를 고르세요.',[{t:'상호, 등록번호, 이자율, 경고문구를 모두 넣는다'},{t:'"당일 입금, 누구나 가능"만 크게 쓴다'},{t:'"정부지원 서민대출 안내"라고 쓴다'}],{ref:['ad','ad-fake','risk-idtheft']});if(t<0)return;S.ad.style=['ok','miss','fake'][t]}S.ad.budget=b;log(`광고비 월 ${man(b)}`);await say(b?'다음 달 1일부터 광고비가 나가고 손님이 늘어납니다.':'광고를 멈췄습니다.')}}:null,
 S.reg!=null&&!S.sign?{t:'게시물 걸기',d:'등록증, 이자율, 등록번호',f:async()=>{S.sign=true;log('영업소 게시물 설치');await say('등록증과 이자율, 이자 계산 방법, 연체이자율, 등록번호를 손님이 보는 곳에 걸었습니다.')}}:null,
 S.reg!=null&&!S.rule?{t:'내부기준 만들기',d:'추심·채무조정 기준',f:async()=>{const k=await ask('개인채무자보호법에 따라 채권추심과 채무조정 내부기준을 만듭니다. 사흘이 걸립니다.',['만든다','나중에'],{ref:['inner-rule','workout']});if(k===0){S.rule=true;log('내부기준 마련');await pass(3)}}}:null])},
'법원':()=>loop('민사신청과 안내 창구입니다.',()=>[{t:'돈을 법으로 받는 방법',f:()=>showItems('법으로 받는 방법',['accel','order','small','small-cost','garnish','attach','auc-cost','house-auc'])},{t:'개인회생 안내',f:()=>showItems('개인회생',['rehab','risk-rehab','tax-bad'])},{t:'진행 중인 사건 보기',f:async()=>{const a=S.loans.filter(l=>l.st==='court');await say(a.length?a.map(l=>`${l.name}: ${ymd(l.court.end)} 이후 첫 결산 때 결과`).join('\n'):'진행 중인 사건이 없습니다. 신청은 내 사무실의 연체 관리에서 합니다.')}}])};
async function apply(){if(S.bar>S.day){await say(`${ymd(S.bar)}까지 대표자가 될 수 없어 신청할 수 없습니다.`);return}const who=await ask('어떤 형태로 등록하시겠어요?',[{t:'개인',d:'순자산 1억원 이상'},{t:'법인',d:'자기자본 3억원 이상'}],{ref:['who-choose','cap-person','cap-corp']});if(who<0)return;if(who===1){await say('법인은 자기자본 3억원과 설립등기, 협회 가입이 필요합니다. 이 게임은 개인 등록으로 진행합니다.');return}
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
const late30=()=>{const a=S.loans.filter(live),t=a.reduce((x,l)=>x+l.bal,0);return t?a.filter(l=>l.st!=='ok'&&l.st!=='rehab'&&l.miss>=2).reduce((x,l)=>x+l.bal,0)/t:0};
function result(){const nw=worth(),yrs=Math.max(1/12,S.day/365),gain=nw+S.taken-S.invested,dep=S.invested*((1+MK.deposit.bank12m/100)**yrs-1),n=S.loans.length,lost=S.loans.reduce((a,l)=>a+(l.lost||0),0),lent=S.loans.reduce((a,l)=>a+l.prin,0);
 const avg=lent?S.loans.reduce((a,l)=>a+l.prin*l.rate,0)/lent:0;return [['기간',`${ymd(0)} ~ ${ymd()}`],['넣은 돈',won(S.invested)],['지금 순자산',won(nw)],['생활비로 꺼낸 돈',won(S.taken)],['번 돈 (세후)',won(gain)],['연 수익률',pct(gain/S.invested/yrs)],[`같은 돈을 정기예금에 넣었다면 (세전 ${MK.deposit.bank12m}%)`,won(dep)],['빌려준 건수와 금액',`${n}건, ${man(lent)}`],['평균 대출금리','연 '+avg.toFixed(1)+'%'],['30일 넘게 밀린 대출 비중',`${pct(late30())} (대형 대부업체 평균 ${RL.late30}%)`],['받은 이자·수수료',won(sum('int')+sum('fee'))],['떼인 돈',`${won(lost)} (${lent?pct(lost/lent):'0%'})`],['준비비·월세·광고비',won(sum('setup')+sum('rent')+sum('ad'))],['세금',won(sum('tax'))],['과태료와 이자 반환',won(sum('fine')+sum('refund')+sum('excess'))],['벌금과 변호사비',won(sum('crime')+sum('legal'))],['위반',S.viol.length+'건']]}
const recText=title=>[`골목 대부 창업기 기록: ${title}`,...result().map(r=>r.join(': ')),'',`금리 기준: ${MK.source} ${MK.disclosed}, ${MK.checked} 조회. 대부업 평균 ${MK.lender.avg}% (${MK.lender.source})`,'',...S.viol.map(v=>`위반 ${ymd(v.d)} ${v.t}`),'','결정 기록',...S.log.map(x=>`${ymd(x.d)} ${x.t}`)].join('\n');
const report=title=>panel('성적표',b=>{b.append(el('h2',{textContent:title}));if(S.over)b.append(el('p',{textContent:S.over.text}));result().forEach(r=>b.append(row(...r)));const c=el('button',{className:'btn',textContent:'기록 복사하기'}),t=el('textarea',{readOnly:true,value:recText(title),id:'rec'});t.setAttribute('aria-label','플레이 기록');c.onclick=async()=>{try{await navigator.clipboard.writeText(t.value);c.textContent='복사했습니다'}catch(e){t.select();c.textContent='글을 선택했습니다. 복사하세요'}};b.append(c,el('p',{},el('small',{textContent:'이 기록을 붙여 주면 DB와 함께 장기 계획서를 쓰는 자료로 쓸 수 있습니다.'})),t)});
async function ending(){if(hooks.ask)return;await say(`${S.over.title}\n\n${S.over.text}`);await report(S.over.title);await title()}
const ASSUME=`법령 그대로 적용한 것
자본 요건, 이자 상한, 소득서류 기준, 위반별 과태료와 영업정지 단계, 추심 횟수와 시간, 기한이익 상실 통지, 채무조정, 경매 전 통지, 급여 압류 한도, 형사처벌의 상한과 결격기간, 초과 이자의 원금 충당, 법원 비용, 소득세율, 신고 기한입니다. 2027년 1월 1일에 확인한 현행 조문과 별표를 따릅니다.

통계를 반영한 것
금융상품한눈에의 신용점수별 금리, 대부업 금리와 연체율, 손님의 신용점수와 대출 목적, 대출 금액, 저신용자의 소득 분포, 점검을 받는 비율, 소액사건 처리 기간, 개인회생 변제율, 아파트 낙찰률과 낙찰가율, 소규모 상가 임대료, 가구원 수별 소비지출, 경찰과 검사의 처리 기간, 1심 재판 기간, 대부업법과 채권추심법 재판의 벌금·집행유예·실형 비율, 양형기준의 징역 기간입니다. 재판 비율에는 미등록 업자 사건이 많이 섞여 있습니다. 연체가 생길 확률은 업계 연체율과 대손비용에 가깝게 나오도록 맞췄습니다. 대부분 대형업체나 전국 평균이라 1인 업체의 실제와 다를 수 있습니다.

근거를 찾지 못해 가정한 것
한 달 상담 손님 수와 광고 효과, 저축은행 승인 확률, 손님의 기존 빚, 전화했을 때 갚을 확률, 지급명령 이의 비율 25%, 위반이 적발될 확률, 보증금 1,000만원, 공유오피스와 단기 사무실 비용, 통신비 월 5만원, 차입금리 연 12%입니다. 고발로 이어질 확률, 검사가 기소유예나 약식기소를 고를 확률, 증거가 형량을 바꾸는 정도, 벌금 액수, 변호사비 550만원, 합의금 200만원, 유죄가 확정되면 등록이 반드시 취소되는 것도 가정입니다. 경매 비용 계산도 법원에서 확인이 필요합니다. 계획서에는 직접 확인한 값을 쓰세요.

줄이거나 뺀 것
항소와 상고, 몰수와 추징은 넣지 않았습니다. 교육세 중간예납, 국민연금과 건강보험료, 세무 대리 비용, 신용조회 비용은 넣지 않았습니다.`;
async function menu(){await loop(()=>`${ymd()}\n${next().t}`,()=>[{t:'비서에게 조언 듣기',f:secretary},{t:'장부',f:ledger},{t:'DB 찾기',f:dbPanel},{t:'중간 성적표',f:()=>report('중간 점검')},{t:'도움말',f:()=>panel('도움말',b=>{b.append(el('h2',{textContent:'하는 법'}),el('p',{textContent:'마을을 걸어 건물 문으로 들어가면 일을 할 수 있습니다. 느낌표가 떠 있는 곳이 다음에 갈 곳입니다. 등록을 마치면 오른쪽 아래 상담 골목을 걸어 손님을 만납니다.\n매달 1일에 이자가 들어오고 월세가 나갑니다. 3년 뒤 등록을 갱신하면 성공입니다.\n결정할 때마다 "근거 보기"로 DB를 확인하고 "비서에게 묻기"로 의견을 들을 수 있습니다. 진행은 자동으로 저장됩니다.'}),el('h2',{textContent:'사실과 가정'}),el('p',{textContent:ASSUME}))})},{t:mute?'소리 켜기':'소리 끄기',f:async()=>{mute=!mute;try{localStorage.setItem(SOUND,mute?'1':'0')}catch(e){}}},{t:'처음 화면으로',d:'저장하고 나갑니다',f:async()=>{save();S.quit=true;return true}}])}
const openMenu=()=>run(menu).then(()=>{if(S&&S.quit){delete S.quit;save();title()}});
async function title(){busy=true;scene=null;S=null;hud();let old=null;try{old=JSON.parse(localStorage.getItem(KEY));if(!old||old.v!==1||old.over)old=null}catch(e){}
 for(;;){const o=[old?{t:'이어하기',d:`${man(old.cash)} 보유`}:null,{t:'새로 시작'},{t:'DB 찾기'}].filter(Boolean),k=await ask('자본금으로 대부업을 준비하고 3년을 버텨 보세요.',o,{cancel:false}),n=o[k].t;
  if(n==='DB 찾기'){await dbPanel();continue}if(n==='이어하기'){S=old;for(const l of S.loans)if(l.over&&l.lg==null)l.over=0;break}
  if(old){const a=await ask('저장된 진행이 지워집니다.',['그만둔다','새로 시작한다']);if(a!==1)continue}
  const c=await ask('시작 자본금을 고르세요.',[{t:'1억원',d:'개인 대부업의 최소 순자산'},{t:'1억 2,000만원'},{t:'1억 5,000만원'}],{ref:['cap-person','cap-buffer']});if(c<0)continue;const lv=await setLiving();if(lv==null)continue;S=newState([1e8,1.2e8,1.5e8][c]);S.living=lv;if(lv)log(`생활비 월 ${won(lv)}으로 정함`);log(`자본금 ${won(S.cash)}으로 시작`);break}
 P.fx=S.x;P.fy=S.y;P.moving=null;hud();if(!S.tips.intro){S.tips.intro=1;await say(`2027년 1월, ${won(S.cash)}을 들고 대부업을 시작하려고 합니다.\n\n돈을 빌려주기 전에 교육, 사무실, 보증금, 등록이 필요합니다. 느낌표가 떠 있는 건물로 가세요.`);await secSay(`안녕하세요, 비서입니다. 돈, 연체, 신고 기한을 보고 그때그때 알려 드리겠습니다. 메뉴나 사무실에서 저를 부르셔도 됩니다.`,null,'smile');if(S.living>15e5)await secSay(`생활비가 월 ${man(S.living)}입니다. 1억원을 모두 연 18%로 빌려줘도 이자는 월 150만원이라, 이대로면 순자산이 계속 줄어듭니다.`,['mk-living','cap-keep'],'worry')}busy=false;save()}
// ── 입력
function key(k){if(panelKey){panelKey(k);return}if(onKey){onKey(k);return}if(busy||!S)return;if(k==='a')front();else if(k==='menu')openMenu()}
const KM={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right',Enter:'a',' ':'a',z:'a',Escape:'b',x:'b',Backspace:'b',m:'menu'};
addEventListener('keydown',e=>{const k=KM[e.key];if(!k)return;if(panelKey){if(e.key==='Escape')key('b');return}if(/^(A|INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName))return;e.preventDefault();if(DIR[k])held.add(k);if(!e.repeat||onKey&&DIR[k])key(k)});
addEventListener('keyup',e=>held.delete(KM[e.key]));addEventListener('blur',()=>held.clear());
let rep;for(const b of document.querySelectorAll('#pad button')){const k=b.dataset.k,off=()=>{held.delete(k);clearInterval(rep)};b.addEventListener('pointerdown',e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch(x){}clearInterval(rep);if(DIR[k]){held.clear();held.add(k);rep=setInterval(()=>{if(onKey)key(k)},220)}key(k)});for(const t of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(t,off);b.addEventListener('contextmenu',e=>e.preventDefault());b.addEventListener('click',e=>{if(e.detail===0)key(k)})}
addEventListener('pagehide',()=>{if(S&&!busy)save()});
window.DHGame={jail,fixLoan,startCase,advise,secretary,audit,terms,trial,setLiving,get S(){return S},set S(v){S=v},hooks,newState,enter,encounter,customer,worth,pass,run,next,ledger,report,eff,pay,collect,incomeTax,seed(n){let a=n;rnd=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}},rate:()=>MK,get busy(){return busy},act:n=>run(()=>PLACE[n]()),recText};
requestAnimationFrame(frame);if(!window.DHGameTest)title();
})();
