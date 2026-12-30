{
const plate=c=>`<span class="plate"><i aria-hidden="true">IL</i><b>${esc(c)}</b></span>`;
const VERSION='15.87.208',KEY='hana-favorites';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const app=$('app'),q=$('q'),results=$('results');
const img=n=>`<img src="icons/${n}.webp" alt="">`;
const badge=(c,p)=>`<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="${c}"/><path d="${p}" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const IC={ok:badge('#17a058','m18 33 10 10 19-21'),bad:badge('#5d7096','M22 22l20 20M42 22 22 42'),spin:'<img class="spin" src="icons/update.webp" alt="">',
  warn:'<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 6 44 41H4Z" fill="none" stroke="#d9c8ff" stroke-width="4" stroke-linejoin="round"/><path d="M24 18v11m0 6v.500" stroke="#d9c8ff" stroke-width="4.500" stroke-linecap="round"/></svg>',
  starline:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 3.100 6.400 7 1-5.100 4.900 1.200 7L12 18l-6.200 3.300 1.200-7L1.900 9.400l7-1Z"/></svg>'};
for(const n of['phone','speed','light','park','belt','drink','helmet','fine','court','pts','text','law','note','copy','pin'])IC[n]=img(n);
// חיפוש מהיר: כל קטגוריה נבחרת לפי פרק/נושא בחוברת ולפי שם העבירה
const CATS={
phone:['טלפון',r=>/טלפון|מסרון/.test(r.t)||r.s==='טלפון נייד'],
speed:['מהירות',r=>/^מהירות מעל/.test(r.s)||/מהירות/.test(r.t)],
light:['אור אדום',r=>/ברמזור.*אדום/.test(r.t)||(/רמזור/.test(r.s)&&/אדום/.test(r.b))],
park:['חנייה',r=>/^פרק ח/.test(r.h)||/חני[יה]|החני/.test(r.t)],
belt:['חגורת בטיחות',r=>/חגור/.test(r.t+r.s)],
drink:['שיכרות',r=>/השפעת סמים/.test(r.s)||/שיכ|שכרות|אלכוהול|משקה משכר/.test(r.t)],
helmet:['קסדה',r=>/קסד/.test(r.t+r.s)]};

let DATA=[],byKey=new Map(),state={},items=[],shown=0,failed=false;
let favs=[];
try{const f=JSON.parse(localStorage.getItem(KEY)||'[]');if(Array.isArray(f))favs=f.map(String)}catch(e){}
const saveFavs=()=>{try{localStorage.setItem(KEY,JSON.stringify(favs));return true}catch(e){return false}};

/* ---------- search ---------- */
const norm=s=>String(s).replace(/[\u0591-\u05c7"'׳״`]/g,'').replace(/[-–—־/(),.:;]/g,' ').replace(/רישי?ון/g,'רשיון').replace(/יי/g,'י').replace(/וו/g,'ו').replace(/\s+/g,' ').trim().toLowerCase();
const SYN={פלאפון:'טלפון',סלולרי:'טלפון',סלולארי:'טלפון',סלולר:'טלפון',נייד:'טלפון',שכרות:'שיכור|אלכוהול|שכרות',שיכרות:'שיכור|אלכוהול|שכרות',אלכוהול:'אלכוהול|שיכור',קורקינט:'קורקינט|גלגינוע',עצור:'עצור|302'};
const NSYN=Object.fromEntries(Object.entries(SYN).map(([k,v])=>[norm(k),v.split('|').map(norm)]));
function find(text){
  const n=norm(text);if(!n)return[];
  if(/^\d{1,4}$/.test(n)){
    const exact=DATA.filter(r=>r.c===n);if(exact.length)return exact;
    const a=DATA.filter(r=>r.c.startsWith(n)).sort((x,y)=>x.c.localeCompare(y.c));
    const linked=n.length===4?DATA.filter(r=>r.par===n):[];
    const num=new RegExp('(^|\\D)'+n+'(\\D|$)');
    return[...new Set([...a,...linked,...DATA.filter(r=>num.test(r._t))])];
  }
  const words=n.split(' ');
  const run=(field,stem)=>DATA.filter(r=>words.every(w=>{
    const alts=NSYN[w]||[stem&&w.length>3?w.replace(/(ה|ת|ות|ים)$/,''):w];
    return alts.some(a=>r[field].includes(a))||r.c===w}));
  const soft=words.map(w=>w.length>3&&w.endsWith('ה')?w.slice(0,-1):w);
  const kin=DATA.filter(r=>soft.every(w=>r._t.includes(w)));
  let out=[...run('_t'),...kin,...run('_s')];
  if(!out.length)out=run('_s',true);
  if(!out.length)out=run('_b');
  out=[...new Set(out)];
  const score=r=>r._t.startsWith(n)?0:r._t.includes(n)?1:2;
  return out.map((r,i)=>[score(r),i,r]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]);
}
/* ---------- cards ---------- */
const fineText=r=>/\d/.test(r.f)?r.f+'\u00a0₪':r.f;
const ptsText=r=>r.p+' נקודות';
const noteItems=r=>[...r.g.map(g=>['flag',g]),...r.n.map(n=>/^-/.test(n)?['sub',n.replace(/^-\s*/,'')]:['',n]),
  ...(r.cam?[['','סמל סעיף מקביל לאכיפה באמצעות מצלמה: '+r.cam]]:[]),...(r.par?[['','אכיפה באמצעות מצלמה. סמל סעיף מקביל לאכיפה רגילה: '+r.par]]:[])];
// כל ההערות פתוחות, הדגלים האדומים ראשונים. לחיצה על הכותרת מקפלת.
const tlt=notes=>notes.some(n=>/תלת["״]ן/.test(n[1]));
function notesHTML(notes){
  if(!notes.length)return'';
  // תלת"ן: ריבוע סגול שקופץ ראשון, והדגל עצמו הוא הכותרת שלו
  const tl=tlt(notes),head=tl&&notes.find(n=>n[0]==='flag'&&/תלת["״]ן/.test(n[1]));
  if(head)notes=notes.filter(n=>n!==head);
  const title=head?head[1].replace(/\s*\(ראה הערות\)/,''):tl?'תלת"ן':'הערות אכיפה';
  const all=[...notes.filter(n=>n[0]==='flag'),...notes.filter(n=>n[0]!=='flag')];
  return`<div class="notes${tl?' tl':''}"><details open><summary>${tl?IC.warn:IC.note}<span>${esc(title)}</span><i aria-hidden="true"></i></summary>${all.length?`<ul>${all.map(([c,t])=>`<li class="${c}">${esc(t)}</li>`).join('')}</ul>`:''}</details></div>
`;
}
function card(r){
  const on=favs.includes(r.k),notes=noteItems(r),court=!/\d/.test(r.f);
  const lvl=r.p>=8?'hi':r.p?'mid':'lo';
  return`<article data-k="${esc(r.k)}"><div class="top">${plate(r.c)}<button type="button" class="star" aria-pressed="${on}">${IC.starline}<span>${on?'במועדפים':'הוסף למועדפים'}</span></button></div>
<h3>${esc(r.t)}</h3>
${tlt(notes)?notesHTML(notes):''}<div class="two"><div>${court?IC.court:IC.fine}${court?`<b class="stamp">${esc(r.f)}</b>`:`<span><small>קנס (הפרה)</small><b>${esc(fineText(r))}</b></span>`}</div><div class="${lvl}">${IC.pts}<span><small>נקודות</small><b>${esc(r.p)}</b></span></div></div>
${tlt(notes)?'':notesHTML(notes)}<div class="sec"><h4>${IC.text}נוסח אישום</h4><p>${esc(r.b)}</p></div>
<div class="sec"><h4>${IC.law}תקנה / סעיף חוק</h4><p>${esc(r.l)}</p></div>
<div class="sec place">${placeHTML()}</div>
<button type="button" class="copy">${IC.copy}העתקה</button></article>`;
}
const asText=r=>[`סמל סעיף ${r.c}: ${r.t}`,`${/\d/.test(r.f)?'קנס: ':''}${fineText(r)} | ${ptsText(r)}`,`נוסח אישום: ${r.b}`,`תקנה / סעיף חוק: ${r.l}`,...(fresh()?['מקום העבירה: '+placeText().replace(/\u00a0/g,' ')]:[]),
  ...(noteItems(r).length?['הערות אכיפה:',...noteItems(r).map(([c,t])=>(c==='sub'?'  - ':'* ')+t)]:[])].join('\n');
function more(){
  const list=$('list');if(!list||shown>=items.length)return;
  list.insertAdjacentHTML('beforeend',items.slice(shown,shown+20).map(card).join(''));shown+=20;
}
/* ---------- screens ---------- */
function drawFavs(){
  const f=favs.map(k=>byKey.get(k)).filter(Boolean);
  $('favlist').innerHTML=f.length?f.map(r=>`<button type="button" class="chip" data-k="${esc(r.k)}">${plate(r.c)}<span class="nm">${esc(r.t)}</span></button>`).join(''):`<div class="none">${favs.length&&!DATA.length?'טוען…':'אין עדיין מועדפים'}</div>`;
}
function show(s){
  state=s;const home=!s.q&&!s.cat&&!s.fav;
  app.className=home?'home':'res';$('clear').hidden=home;
  if(q.value!==(s.q||''))q.value=s.q||'';
  if(home){results.innerHTML='';drawFavs();if(location.hash)history.back();return}
  if(location.hash!=='#offences')location.hash='offences';
  if(!DATA.length){results.innerHTML=`<div class="empty">${failed?'טעינת המאגר נכשלה<br><button type="button" id="retry">ניסיון נוסף</button>':'טוען את המאגר…'}</div>`;return}
  let head='';
  if(s.fav)items=[byKey.get(s.fav)].filter(Boolean);
  else if(s.cat){items=DATA.filter(CATS[s.cat][1]);head=`<div class="rhead">${IC[s.cat]}${CATS[s.cat][0]}</div>`}
  else items=find(s.q);
  shown=0;results.scrollTop=0;
  results.innerHTML=`<div id="list">${head}${items.length?'':'<div class="empty">לא נמצאה עבירה מתאימה</div>'}</div>`;more();
}
const goHome=()=>{q.blur();closeLoc();show({})};
window.addEventListener('hashchange',()=>{if(location.hash!=='#offences'&&app.className==='res'){q.blur();show({})}});

$('quick').innerHTML=Object.entries(CATS).map(([k,c])=>`<button type="button" data-cat="${k}">${IC[k]}<span>${c[0]}</span></button>`).join('');
$('quick').onclick=e=>{const b=e.target.closest('[data-cat]');if(b)show({cat:b.dataset.cat})};
$('favlist').onclick=e=>{const b=e.target.closest('.chip');if(b)show({fav:b.dataset.k})};
$('homebtn').onclick=goHome;
// בהקלדת מספר לא קופצות תוצאות עד שהוקלד סמל סעיף מלא (4 ספרות). חיפוש במקלדת מחפש גם מספר חלקי, כמו תמרור 302.
q.oninput=()=>{
  const v=q.value.trim();
  if(!/^\d{1,3}$/.test(v)){show(v?{q:q.value}:{});if(items.length===1&&items[0].c===v)q.blur();return}
  $('clear').hidden=false;
  if(app.className==='res'){state={};results.innerHTML=''}
};
$('search').onsubmit=e=>{e.preventDefault();if(q.value.trim())show({q:q.value});q.blur()};
$('clear').onclick=()=>{show({});q.focus()};
results.addEventListener('scroll',()=>{if(results.scrollTop+results.clientHeight>results.scrollHeight-1500)more()},{passive:true});
results.addEventListener('touchmove',()=>{if(document.activeElement===q)q.blur()},{passive:true});

let tt;const toast=m=>{$('toast').textContent=m;$('toast').classList.add('on');clearTimeout(tt);tt=setTimeout(()=>$('toast').classList.remove('on'),1800)};
async function copy(t){
  try{await navigator.clipboard.writeText(t);return true}catch(e){}
  const a=document.createElement('textarea');a.value=t;a.readOnly=true;a.style.cssText='position:fixed;top:0;opacity:0;font-size:16px';document.body.append(a);a.select();
  let ok=false;try{ok=document.execCommand('copy')}catch(e){}a.remove();return ok;
}
results.onclick=async e=>{
  if(e.target.closest('#retry')){failed=false;show(state);return load()}
  const art=e.target.closest('article');if(!art)return;const r=byKey.get(art.dataset.k);
  if(e.target.closest('.where'))return openLoc();
  if(e.target.closest('.copy'))toast(await copy(asText(r))?(fresh()?'הועתק עם המיקום':place?'הועתק בלי מיקום, המיקום ישן':'הועתק'):'ההעתקה נחסמה בדפדפן');
  const s=e.target.closest('.star');
  if(s){const on=!favs.includes(r.k);favs=on?[r.k,...favs]:favs.filter(k=>k!==r.k);
    s.setAttribute('aria-pressed',on);s.lastElementChild.textContent=on?'במועדפים':'הוסף למועדפים';
    toast(saveFavs()?(on?'נוסף למועדפים':'הוסר מהמועדפים'):'הדפדפן חוסם שמירה, המועדף יישמר רק עד הסגירה')}
};

/* ---------- location ---------- */
// המיקום נשמר בזיכרון הדף בלבד. אחרי 15 דקות הוא לא נכנס להעתקה, כדי שלא יירשם מיקום של עצירה קודמת.
const FRESH=15*60e3,GEO='https://nominatim.openstreetmap.org/reverse';
let place=null,draft=null,job=0;
const fresh=()=>!!place&&Date.now()-place.at<FRESH;
const clock=t=>new Date(t).toLocaleTimeString('he-IL',{hour:'2-digit',minute:'2-digit',hour12:false});
const point=p=>`${p.lat.toFixed(5)},\u00a0${p.lon.toFixed(5)}`;
const geoText=p=>p.lat==null?`נרשם ידנית ב־${clock(p.at)}`:`נ״צ ${point(p)}, דיוק ${p.acc} מ׳, נקלט ב־${clock(p.at)}`;
const placeText=()=>`${place.addr||'ללא כתובת'} (${geoText(place)})`;
function placeHTML(){
  return`<h4>${IC.pin}מקום העבירה</h4><button type="button" class="where">${fresh()?esc(placeText()):place?`המיקום מ־${clock(place.at)} ישן, לחצו לאיתור חדש`:'איפה אני'}</button>`;
}
function drawLoc(){
  $('loctxt').textContent=!place?'איתור מיקום':fresh()?(place.addr||point(place)):'מיקום ישן, לרענן';
  $('loc').className=!place?'':fresh()?'on':'old';
  document.querySelectorAll('.place').forEach(e=>e.innerHTML=placeHTML());
}
setInterval(drawLoc,30e3);document.addEventListener('visibilitychange',drawLoc);

// מאזין עד 10 שניות ועוצר ברגע שהדיוק 15 מטר או טוב יותר
const locate=alive=>new Promise((ok,no)=>{
  if(!navigator.geolocation||!isSecureContext)return no({code:0});
  let best=null,id,t;
  const end=e=>{navigator.geolocation.clearWatch(id);clearTimeout(t);best?ok(best):no(e||{code:3})};
  id=navigator.geolocation.watchPosition(p=>{
    if(!alive())return end();
    if(!best||p.coords.accuracy<best.coords.accuracy)best=p;
    if(best.coords.accuracy<=15)end();
  },e=>{if(e.code!==3)end(e)},{enableHighAccuracy:true,maximumAge:0,timeout:20000});
  const stop=()=>best?end():t=setTimeout(end,12000);
  t=setTimeout(stop,10000);
});
async function lookup(lat,lon,zoom,extra=''){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),10000);
  try{
    const r=await fetch(`${GEO}?format=jsonv2&lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}&zoom=${zoom}&addressdetails=1&namedetails=1&accept-language=he${extra}`,{signal:c.signal});
    if(!r.ok)throw 0;const j=await r.json();if(j.error)throw 0;return j;
  }finally{clearTimeout(t)}
}
const town=a=>a.city||a.town||a.village||a.hamlet||a.municipality||'';
const metres=(a,b,c,d)=>Math.hypot((a-c)*111200,(b-d)*111200*Math.cos(a*Math.PI/180));
// שמות מחלפים וצמתים (OpenStreetMap דרך Overture) שמורים באתר, בלי שליחה החוצה
let JUN=null;
async function junction(lat,lon){
  try{JUN=JUN||await fetch('junctions.json').then(r=>{if(!r.ok)throw 0;return r.json()})}catch(e){return''}
  let best='',d=1500;for(const[n,a,b]of JUN){const m=metres(lat,lon,a,b);if(m<d){d=m;best=n}}
  return best&&`ליד ${best}`;
}
async function address(lat,lon){
  const j=await lookup(lat,lon,18,'&layer=address'),a=j.address||{};
  let road=a.road||a.pedestrian||'',ref='';
  if(road&&a.house_number)return{text:[road,town(a)].filter(Boolean).join(', '),num:String(a.house_number)};
  // בלי מספר בית: שאלה שנייה על הכביש עצמו, כדי לקבל את מספר הכביש. השירות מרשה בקשה אחת בשנייה.
  try{
    await new Promise(r=>setTimeout(r,1100));
    const w=await lookup(lat,lon,17);
    if(w.category==='highway'){ref=String(w.namedetails?.ref||'').split(';')[0].trim();road=w.address?.road||road}
  }catch(e){}
  if(/^\d+$/.test(road))road='כביש '+road;
  const digits=ref.replace(/\D/g,''),named=/^כביש\s*\d/.test(road);
  const num=digits&&!new RegExp('(^|\\D)'+digits+'(\\D|$)').test(road)?`כביש ${ref}`:'';
  const hw=!!digits||named,near=hw?await junction(lat,lon):'';
  return{text:[num&&road?`${num} (${road})`:num||road,near,town(a)||(near?'':a.suburb||a.county||'')].filter(Boolean).join(', '),num:'',hw,road:num||road};
}
// "הרצל, רחובות" + 12 = "הרצל 12, רחובות". ק״מ נכנס מיד אחרי שם הכביש.
function join(text,num,km){
  const[first,...rest]=text.split(',').map(x=>x.trim());
  return[[first,num].filter(Boolean).join(first?' ':'מספר '),km&&`ק״מ ${km}`,...rest].filter(Boolean).join(', ');
}
const FIELDS=['laddr','lnum','lkm'],fill=(a='',b='',c='')=>[a,b,c].forEach((v,i)=>$(FIELDS[i]).value=v);
const WHY={0:'הדפדפן הזה לא מאפשר מיקום.',1:'הגישה למיקום חסומה. צריך לאשר מיקום לאתר בהגדרות הטלפון או הדפדפן.',2:'הטלפון לא הצליח לקבוע מיקום. בדקו שהמיקום מופעל.',3:'האיתור נמשך יותר מדי. נסו שוב בשטח פתוח.'};
function drawSheet(msg,busy,warn){
  $('lmsg').textContent=msg;$('lmsg').className=warn?'warn':'';$('licon').className=busy?'seek':'';
  $('lgeo').textContent=draft?.lat!=null?geoText(draft):'';$('ldel').hidden=!place;$('lnew').disabled=busy;
}
async function seek(){
  const id=++job,alive=()=>id===job;
  draft=null;fill();drawSheet('מאתר מיקום…',true);
  let p;
  try{p=await locate(alive)}catch(e){if(alive())drawSheet(`${WHY[e.code]||WHY[2]} אפשר לרשום את המקום ביד.`,false,true);return}
  if(!alive())return;
  const{latitude:lat,longitude:lon,accuracy}=p.coords,acc=Math.max(1,Math.round(accuracy));
  draft={lat,lon,acc,at:Date.now()};
  const low=acc>50?`דיוק נמוך, ${acc} מטר. בדקו את הכתובת לפני הרישום.`:'';
  drawSheet('מחפש כתובת…',true);
  let r=null;try{r=await address(lat,lon)}catch(e){}
  if(!alive())return;
  if(r?.text&&!$('laddr').value.trim())$('laddr').value=r.text;
  if(r?.num&&!$('lnum').value.trim())$('lnum').value=r.num;
  const tip=!r?.text?'לא התקבלה כתובת. נקודת הציון נקלטה, אפשר לרשום את המקום ביד.':r.num?'מספר הבית משוער, בדקו מול השלט.':!r.road?'לא נמצא רחוב בנקודה הזאת, רשמו את המקום ביד.':r.hw?'הוסיפו ק״מ לפי השלט בכביש.':'מספר הבית לא מופיע במפה, הוסיפו לפי השלט.';
  drawSheet([low,tip].filter(Boolean).join(' '),false,!r?.text||!!low);
}
function openLoc(){
  $('lsheet').hidden=false;q.blur();
  if(!fresh())return seek();
  job++;draft={...place};fill(...place.raw);drawSheet('',false);
}
const closeLoc=()=>{job++;draft=null;$('lsheet').hidden=true;document.activeElement?.blur()};
$('loc').onclick=openLoc;$('lnew').onclick=seek;
$('ldel').onclick=()=>{place=null;drawLoc();closeLoc()};
$('lsheet').onclick=e=>{if(e.target===$('lsheet'))closeLoc()};
$('lsheet').firstElementChild.onsubmit=e=>{
  e.preventDefault();const raw=FIELDS.map(f=>$(f).value.trim().replace(/\s+/g,' ')),addr=join(...raw);
  if(!draft&&!addr)return closeLoc();
  place={...(draft||{at:Date.now()}),addr,raw};drawLoc();closeLoc();toast('המיקום נשמר לדוח');
};
addEventListener('keydown',e=>{if(e.key==='Escape')$('lsheet').hidden?goHome():closeLoc()});

/* keep the floating home button above an open keyboard */
const vv=window.visualViewport;
if(vv){const f=()=>document.documentElement.style.setProperty('--kb',(vv.scale>1.05?0:Math.max(0,innerHeight-vv.height-vv.offsetTop))+'px');vv.addEventListener('resize',f);vv.addEventListener('scroll',f)}

async function load(){
  try{
    const r=await fetch('offenses.json');if(!r.ok)throw 0;
    DATA=await r.json();
    for(const x of DATA){x._t=norm(x.t);x._s=norm(x.t+' '+x.s+' '+(x.x||''));x._b=norm(x.t+' '+x.b+' '+x.l+' '+x.n.join(' '));byKey.set(x.k,x)}
    failed=false;
  }catch(e){failed=true}
  drawFavs();if(app.className==='res')show(state);
}
const start=d=>{drawFavs();const s=d?.s;if(s&&(s.q||CATS[s.cat]||s.fav))show(s);else if(location.hash)history.replaceState(null,'',location.pathname+location.search);load()};
const hot=window.claude?.hot;
hot?.snapshot?.(()=>({s:state}));
if(hot?.ready)hot.ready(start);else start(hot?.data);
}
