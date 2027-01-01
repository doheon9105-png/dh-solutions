const $=s=>document.querySelector(s),main=$('#main'),dlg=$('#dlg');
const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k.filter(x=>x!=null));return e};
const json=(u,o)=>fetch(u,o).then(r=>{if(!r.ok)throw Error(r.status);return r.json()});
let db={asOf:'',items:[]},roster={members:[]},state={major:'',term:'',q:''},tt;
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),2800)};
const norm=s=>s.toLowerCase().replace(/[\s-]/g,'');
const app=window.DHApp; // 안드로이드 앱에서만 있음
const dead=()=>toast('프로그램이 종료되었습니다. 다시 실행해 주세요.');

function nav(){const h=decodeURIComponent(location.hash.slice(1));
  $('#nav').replaceChildren(...[['','홈'],['db','대부업 창업 DB'],['/game/game.html','창업 게임'],['roster','원우수첩']].map(([k,t])=>{const a=el('a',{href:k[0]==='/'?k:'#'+encodeURIComponent(k),textContent:t,className:h===k?'on':''});if(h===k)a.setAttribute('aria-current','page');return a}))}
function home(){const card=(h,t,s)=>el('a',{className:'card',href:h[0]==='/'?h:'#'+encodeURIComponent(h)},el('b',{textContent:t}),el('span',{textContent:s}));
  main.replaceChildren(el('h1',{textContent:'DH 솔루션즈'}),el('p',{className:'sub',textContent:app?'모아 둔 자료를 이 휴대폰에서 열어봅니다.':'모아 둔 자료를 이 PC에서 열어봅니다.'}),
  el('div',{className:'cards'},card('db','대부업 창업 DB',`등록, 자본, 비용, 규제 등 ${db.items.length}건 · 기준일 ${db.asOf}`),card('/game/game.html','골목 대부 창업기','대부업 창업을 게임으로 직접 플레이하면서 상황마다 선택해 봅니다.'),
  card('roster','원우수첩',roster.members.length?`${roster.members.length.toLocaleString()}명 · ${roster.info}`:roster.error||'명단 엑셀을 불러오면 이름, 직장, 기수로 찾을 수 있습니다.')))}

const face=m=>m.photo?el('img',{className:'ph',src:'/photo/'+m.id,alt:m.name+' 사진',loading:'lazy'}):el('div',{className:'ph',textContent:m.name[0]});
const term=m=>/^\d+$/.test(m.term)?m.term+'기':m.term;
function person(m){const copy=el('button',{className:'btn',textContent:'연락처 복사',hidden:!m.phone,onclick:()=>{if(app){app.copy(m.phone);toast('복사했습니다.')}else navigator.clipboard.writeText(m.phone).then(()=>toast('복사했습니다.'),()=>toast('복사하지 못했습니다.'))}});
  const call=app&&m.phone?el('button',{className:'btn',textContent:'전화 걸기',onclick:()=>app.dial(m.phone)}):null;
  dlg.replaceChildren(face(m),el('h2',{textContent:m.name}),el('dl',{},...[['전공',m.major],['기수',term(m)],['연락처',m.phone],['직장',m.company],['직급',m.title]].flatMap(([a,b])=>[el('dt',{textContent:a}),el('dd',{textContent:b||'정보 없음'})])),
  el('div',{className:'acts'},call,copy,el('button',{className:'btn',textContent:'닫기',onclick:()=>dlg.close()})));dlg.showModal()}
dlg.onclick=e=>{if(e.target===dlg)dlg.close()};

function rosterView(){const ms=roster.members,majors=[...new Set(ms.map(m=>m.major))];let shown=60;
  const list=el('div',{className:'people'}),count=el('p',{className:'count'}),more=el('button',{className:'btn more',textContent:'더 보기',onclick:()=>{shown+=60;draw()}});
  const input=el('input',{type:'search',placeholder:'이름, 직장, 직급, 연락처로 찾기',value:state.q,oninput(){state.q=this.value;shown=60;draw()}});input.setAttribute('aria-label','원우 검색');
  const sel=el('select',{onchange(){state.term=this.value;shown=60;draw()}});sel.setAttribute('aria-label','기수');
  const chips=el('div',{className:'chips'});
  const inMajor=m=>!state.major||m.major===state.major;
  function filters(){chips.replaceChildren(...['',...majors].map(j=>{const b=el('button',{textContent:`${j||'전체'} ${ms.filter(m=>!j||m.major===j).length}`,onclick(){state.major=j;shown=60;filters();draw()}});b.setAttribute('aria-pressed',state.major===j);return b}));
    const ts=[...new Set(ms.filter(inMajor).map(m=>m.term))].sort((a,b)=>(parseInt(b)||999)-(parseInt(a)||999));if(!ts.includes(state.term))state.term='';
    sel.replaceChildren(el('option',{value:'',textContent:'전체 기수'}),...ts.filter(Boolean).map(t=>el('option',{value:t,textContent:term({term:t}),selected:t===state.term})))}
  function draw(){const q=norm(state.q),r=ms.filter(m=>inMajor(m)&&(!state.term||m.term===state.term)&&(!q||[m.name,m.company,m.title,m.phone,term(m)].some(s=>norm(s).includes(q))));
    count.textContent=`${r.length.toLocaleString()}명`+(roster.info?` · ${roster.info}`:'');more.hidden=r.length<=shown;
    list.replaceChildren(...r.slice(0,shown).map(m=>el('button',{className:'p',onclick:()=>person(m)},face(m),el('div',{},el('b',{textContent:m.name}),el('span',{className:'tag',textContent:term(m)}),el('small',{textContent:[m.company,m.title].filter(Boolean).join(' · ')||'직장 정보 없음'}),el('small',{textContent:m.phone||'연락처 없음'}),el('small',{textContent:m.major})))));
    if(!r.length)list.append(el('p',{className:'sub',textContent:'찾는 사람이 없습니다. 검색어나 기수, 전공을 바꿔 보세요.'}))}
  const btn=(t,f)=>el('button',{className:'btn',textContent:t,onclick:f});
  const post=async(u,msg)=>{try{roster=await json(u,{method:'POST'});rosterView();toast(roster.error||msg)}catch{dead()}};
  const act=roster.linked?[btn('엑셀 다시 읽기',()=>post('/api/reload','최신 명단으로 읽었습니다.'))]:[btn(ms.length?'다른 엑셀로 바꾸기':'명단 엑셀 불러오기',pick),
    ms.length?btn('명단 지우기',()=>{dlg.replaceChildren(el('h2',{textContent:'명단을 지울까요?'}),el('p',{textContent:'이 기기에 저장된 명단만 지웁니다. 원본 엑셀은 그대로 있습니다.'}),el('div',{className:'acts'},btn('취소',()=>dlg.close()),btn('지우기',()=>{dlg.close();post('/api/clear','명단을 지웠습니다.')})));dlg.showModal()}):null];
  main.replaceChildren(el('h1',{textContent:'원우수첩'}),...[roster.error?el('div',{className:'err',textContent:roster.error}):null,
    ms.length?null:el('p',{className:'sub',textContent:"'성명' 열이 있는 엑셀(.xlsx)을 고르면 됩니다. 기수, 연락처, 직장, 직급과 사진도 함께 읽습니다. 명단은 이 기기에만 저장됩니다."}),
    el('div',{className:'bar'},ms.length?input:null,ms.length?sel:null,...act)].filter(Boolean),...(ms.length?[chips,count,list,more]:[]));if(!ms.length)return;filters();draw()}

// 명단 엑셀 고르기: 앱은 안드로이드 파일 선택 창, PC는 브라우저 파일 선택 창
function pick(){if(app){app.pick();return}
  const i=el('input',{type:'file',accept:'.xlsx'});i.onchange=async()=>{if(!i.files[0])return;toast('명단을 읽는 중입니다.');try{imported((await json('/api/import',{method:'POST',body:i.files[0]})).error)}catch{dead()}};i.click()}
window.imported=async err=>{if(err){toast(err);return}try{roster=await json('/api/roster');Object.assign(state,{major:'',term:'',q:''});nav();rosterView();toast(`${roster.members.length.toLocaleString()}명을 불러왔습니다.`)}catch{dead()}};

// ---------- 대부업 창업 DB ----------
const WHO=['개인','법인'],TYPE=['대부','중개','매입추심'],AUTH=['시도','금융위'],won=n=>{n=Math.round(n);const m=Math.abs(n),e=Math.floor(m/1e8),w=Math.round(m%1e8/1e4);return (n<0?'-':'')+(m<1e4&&m?m.toLocaleString()+'원':[e&&e.toLocaleString()+'억',w&&w.toLocaleString()+'만'].filter(Boolean).join(' ')+'원').replace(/^원$/,'0원')};
const load=(k,d)=>{try{return {...d,...JSON.parse(localStorage[k]||'{}')}}catch{return d}},save=(k,v)=>{try{localStorage[k]=JSON.stringify(v)}catch{}};
const fits=(it,c)=>['who','type','authority'].every(k=>!c[k]||!it.applies?.[k]?.length||it.applies[k].includes(c[k]));
const dbq=load('dbq',{scn:'',stage:'',who:'',type:'',authority:'',category:'',q:''});
const select=(label,opts,val,on)=>{const e=el('select',{onchange(){on(this.value)}},...opts.map(([v,t])=>el('option',{value:v,textContent:t,selected:v===val})));return el('label',{className:'f'},el('span',{textContent:label}),e)};
const situ=(c,on,any)=>[select('사업자',[...(any?[['','전체']]:[]),...WHO.map(x=>[x,x])],c.who,v=>on('who',v)),select('업종',[...(any?[['','전체']]:[]),['대부','대부업'],['중개','대부중개업'],['매입추심','채권매입추심업']],c.type,v=>on('type',v)),select('등록기관',[...(any?[['','전체']]:[]),['시도','시·도'],['금융위','금융위원회']],c.authority,v=>on('authority',v))];
const entry=it=>{const a=it.url&&/^https?:/.test(it.url)?el('a',{href:it.url,target:'_blank',rel:'noopener noreferrer',textContent:it.basis||'출처'}):it.basis?el('span',{textContent:it.basis}):null;
  return el('details',{className:'it'},el('summary',{},el('b',{textContent:it.title}),it.amount!=null?el('span',{className:'amt',textContent:won(it.amount)}):null,it.status&&it.status!=='확정'?el('span',{className:'tag warn',textContent:it.status}):null),el('p',{textContent:it.body||''}),el('p',{className:'src'},a,it.checked?` · 확인일 ${it.checked}`:''))};
const group=(items,box)=>box.replaceChildren(...[...new Set(items.map(x=>x.category))].flatMap(c=>[el('h2',{textContent:c}),...items.filter(x=>x.category===c).map(entry)]));
function dbView(){const box=el('div'),count=el('p',{className:'count'}),set=(k,v)=>{dbq[k]=v;save('dbq',dbq);draw()};
  const inp=el('input',{type:'search',placeholder:'예: 사무실, 보증금, 광고, 이자율',value:dbq.q,oninput(){set('q',this.value)}});inp.setAttribute('aria-label','DB 검색');
  const stages=[...new Set(db.items.map(x=>x.stage).filter(Boolean))];if(!stages.includes(dbq.stage))dbq.stage='';
  const scns=db.scenarios||[];if(!scns.some(x=>x.title===dbq.scn))dbq.scn='';
  const cats=[...new Set(db.items.map(x=>x.category))];if(!cats.includes(dbq.category))dbq.category='';
  function draw(){const ws=dbq.q.toLowerCase().split(/\s+/).filter(Boolean),pick=scns.find(x=>x.title===dbq.scn)?.items,r=db.items.filter(x=>fits(x,dbq)&&(!pick||pick.includes(x.id))&&(!dbq.stage||x.stage===dbq.stage)&&(!dbq.category||x.category===dbq.category)&&ws.every(w=>[x.title,x.body,x.basis,x.category,x.stage,...x.tags||[]].join(' ').toLowerCase().includes(w)));
    count.textContent=`${r.length}건 · 기준일 ${db.asOf}`;group(r,box);if(!r.length)box.append(el('p',{className:'sub',textContent:'맞는 항목이 없습니다. 조건을 넓히거나 다른 말로 찾아보세요.'}))}
  main.replaceChildren(el('h1',{textContent:'대부업 창업 DB'}),el('p',{className:'sub',textContent:'상황을 고르면 그 경우에 해당하는 항목만 나옵니다.'}),el('div',{className:'bar'},inp),el('div',{className:'form'},scns.length?select('어떤 상황인가요?',[['','전체'],...scns.map(x=>[x.title,x.title])],dbq.scn,v=>set('scn',v)):null,select('단계',[['','전체'],...stages.map(c=>[c,c])],dbq.stage,v=>set('stage',v)),...situ(dbq,set,true),select('분류',[['','전체'],...cats.map(c=>[c,c])],dbq.category,v=>set('category',v))),count,box);draw()}

async function route(){nav();const h=decodeURIComponent(location.hash.slice(1));if(dlg.open)dlg.close();
  try{if(h==='roster')rosterView();else if(h==='db')dbView();else home()}catch{dead()}main.scrollTop=0}
addEventListener('hashchange',route);
if(app)document.body.classList.add('app');
$('#sc').onclick=async()=>{try{const r=await json('/api/shortcut',{method:'POST'});toast(r.error||'바탕화면에 바로가기를 만들었습니다.')}catch{dead()}};
$('#folder').onclick=()=>fetch('/api/folder',{method:'POST'}).catch(dead);
setInterval(()=>fetch('/api/ping').catch(()=>{}),20000);
// 새 버전은 뒤에서 받아 둔다. 첫 화면이면 바로 새로 고치고, 다른 화면이면 단추만 보여 준다
const PAGE=document.body.dataset.v;
async function updates(){let u;try{u=await json('/api/update')}catch{return}
  const v=$('#ver');
  if(u.version!==PAGE){const go=()=>{sessionStorage.updated=u.version;location.reload()};if(!decodeURIComponent(location.hash.slice(1))&&!dlg.open)return go();
    v.replaceChildren(el('button',{textContent:`새 버전 ${u.version} 적용하기`,onclick:go}));return}
  if(u.state==='reinstall'){v.replaceChildren(el('a',{href:'https://github.com/doheon9105-png/dh-solutions',target:'_blank',rel:'noopener noreferrer',textContent:'이번 새 버전은 다시 설치해야 합니다. 내려받기'}));return}
  v.textContent=`버전 ${PAGE}`+({latest:' · 최신',offline:' · 업데이트 확인 못 함'}[u.state]||'')}
updates();for(const t of[1500,4000,9000])setTimeout(updates,t);setInterval(updates,20000);
if(sessionStorage.updated){if(sessionStorage.updated===PAGE)toast(`버전 ${PAGE} 업데이트를 적용했습니다.`);sessionStorage.removeItem('updated')}
addEventListener('pagehide',()=>navigator.sendBeacon('/api/bye'));
(async()=>{try{await fetch('/api/ping');[db,roster]=await Promise.all([json('/startup-db.json'),json('/api/roster')]);route()}catch{main.textContent='자료를 불러오지 못했습니다. 프로그램을 다시 실행해 주세요.'}})();
