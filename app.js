/* منصة «نحو تحصيلي فيزياء أعلى» — منطق التطبيق
   البيانات: window.CH (الفصول)، window.QX (بنوك الأسئلة الإضافية)، window.FIGS (الرسومات)، window.LABS (المختبر).
   التقدم يُحفظ محليًا في متصفح الطالبة فقط. */
{
const CONFIG = {
  // لتفعيل عداد زيارات مشترك عند استضافة المنصة على موقع خاص: ضعي هنا رابط خدمة عداد تعيد JSON فيه الحقل count أو value.
  counterApi: '',
  chapterTest: 15,          // عدد أسئلة اختبار الفصل
  practiceSize: 8,          // عدد أسئلة جولة التدريب
  secondsPerQ: 90,
  mastery: 80, pass: 60
};
const BOOKS = [
  {k:'فيزياء 1', d:'الصف الأول الثانوي'},
  {k:'فيزياء 2', d:'الصف الثاني الثانوي'},
  {k:'فيزياء 3-1', d:'الصف الثالث الثانوي · الفصل الدراسي الأول'},
  {k:'فيزياء 3-2', d:'الصف الثالث الثانوي · الفصل الدراسي الثاني'}
];
const MOCKS = [
  {id:'full', name:'محاكي التحصيلي الشامل', n:40, min:50, desc:'40 سؤالًا من المقررات الأربعة بتوزيع متوازن ومستويات متدرجة — 50 دقيقة.', hl:true},
  {id:'short', name:'نموذج سريع', n:20, min:25, desc:'20 سؤالًا من فصول متنوعة — 25 دقيقة.'},
  ...BOOKS.map((b,i)=>({id:'b'+i, book:b.k, name:'نموذج '+b.k, n:25, min:30, desc:`25 سؤالًا من فصول ${b.k} (${b.d}) — 30 دقيقة.`}))
];

/* ---------- البيانات: دمج بنوك الأسئلة ---------- */
const CH = (window.CH || []).slice().sort((a,b)=>a.id-b.id);
const byId = Object.fromEntries(CH.map(c=>[c.id,c]));
for(const [id, qs] of (window.QX || [])) if(byId[id]) byId[id].qs = byId[id].qs.concat(qs);
const TOTAL = CH.length;
const QTOTAL = CH.reduce((s,c)=>s+c.qs.length,0);
const LABS = window.LABS || [];
const labFor = cid => LABS.filter(l=>l.ch.includes(cid));
const AR = 'أبجد';
const $ = s => document.querySelector(s);
const app = $('#app');

/* ---------- التخزين ---------- */
const KEY = 'nahw_tahsili_v1';
let mem = null, storageOK = true;
function blank(){return {v:1, visits:0, ch:{}, qa:{}, mocks:[], badges:[], days:[], st:{}, best1m:0, runs1m:0, exam:'', digits:'en', labs:[]};}
function load(){
  try{ const s = JSON.parse(localStorage.getItem(KEY)); mem = (s && s.v===1) ? Object.assign(blank(), s) : blank(); }
  catch(e){ mem = blank(); }
}
function save(){ try{ localStorage.setItem(KEY, JSON.stringify(mem)); }catch(e){ storageOK = false; } }
function today(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
load();

/* ---------- الإحصاءات (من الأداء الفعلي فقط) ---------- */
const lessonName = (c,l)=> (c.lessons.find(x=>x.startsWith(l+' '))||l).replace(/^\S+\s/,'');
function stats(){
  let answered=0, correct=0;
  for(const k in mem.qa){answered+=mem.qa[k].n; correct+=mem.qa[k].c;}
  const practiced = CH.filter(c=>mem.ch[c.id] && mem.ch[c.id].att>0);
  const passed = CH.filter(c=>mem.ch[c.id] && mem.ch[c.id].best>=CONFIG.pass);
  const mastered = CH.filter(c=>mem.ch[c.id] && mem.ch[c.id].best>=CONFIG.mastery);
  const les = {};
  for(const k in mem.qa){
    const [cid,qi] = k.split('-').map(Number); const c = byId[cid]; if(!c||!c.qs[qi]) continue;
    const lk = cid+'|'+c.qs[qi][6]; const r = les[lk] || (les[lk]={cid, l:c.qs[qi][6], n:0, c:0});
    r.n += mem.qa[k].n; r.c += mem.qa[k].c;
  }
  const L = Object.values(les).map(r=>({...r, p:r.c/r.n, name: lessonName(byId[r.cid], r.l)}));
  const goodL = L.filter(r=>r.n>=2 && r.p>=0.8);
  const weakL = L.filter(r=>r.p<0.6);
  const review = CH.filter(c=>mem.ch[c.id] && mem.ch[c.id].att>0 && mem.ch[c.id].last<CONFIG.pass);
  const wrong = Object.keys(mem.qa).filter(k=>mem.qa[k].last===0 && (()=>{const [a,b]=k.split('-').map(Number);return byId[a]&&byId[a].qs[b];})());
  return {answered, correct, pct: answered? Math.round(100*correct/answered):0, practiced, passed, mastered, goodL, weakL, review, L, wrong};
}
const chState = c => { const r = mem.ch[c.id]; if(r && r.best>=CONFIG.mastery) return 'done'; if(r || (mem.st[c.id]||[]).length) return 'started'; return ''; };
const nextChapter = () => CH.find(c=>chState(c)!=='done') || CH[0];

/* ---------- الشارات ---------- */
const BADGES = [
  {id:'first', n:'الخطوة الأولى', d:'أنهيتِ أول اختبار فصل', ok:s=>s.practiced.length>=1},
  {id:'perfect', n:'الدرجة الكاملة', d:'100٪ في اختبار فصل', ok:()=>Object.values(mem.ch).some(x=>x.best===100)},
  {id:'five', n:'منطلقة', d:'اختبرتِ 5 فصول', ok:s=>s.practiced.length>=5},
  {id:'master5', n:'متقنة', d:'أتقنتِ 5 فصول (80٪ فأكثر)', ok:s=>s.mastered.length>=5},
  {id:'master15', n:'نصف الرحلة', d:'أتقنتِ 15 فصلًا', ok:s=>s.mastered.length>=15},
  {id:'q100', n:'مئة إجابة', d:'أجبتِ عن 100 سؤال', ok:s=>s.answered>=100},
  {id:'q500', n:'خمسمئة إجابة', d:'أجبتِ عن 500 سؤال', ok:s=>s.answered>=500},
  {id:'mock', n:'جاهزة للتحدي', d:'أنهيتِ أول اختبار محاكٍ', ok:()=>mem.mocks.length>=1},
  {id:'mock90', n:'متميزة', d:'90٪ فأكثر في اختبار محاكٍ', ok:()=>mem.mocks.some(m=>m.pct>=90)},
  {id:'fast', n:'سريعة البديهة', d:'8 إجابات صحيحة في تحدي الدقيقة', ok:()=>mem.best1m>=8},
  {id:'lab', n:'عالمة صغيرة', d:'جربتِ 3 تجارب في المختبر', ok:()=>mem.labs.length>=3},
  {id:'days3', n:'التزام', d:'تدربتِ في 3 أيام مختلفة', ok:()=>mem.days.length>=3},
  {id:'all', n:'رحلة مكتملة', d:'أتقنتِ جميع الفصول', ok:s=>s.mastered.length>=TOTAL}
];
const MEDAL = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M13 2h6l-3 12h-6zM21 2h6l3 12h-6z" fill="#a3195b"/><circle cx="20" cy="25" r="12" fill="#e3a008"/><circle cx="20" cy="25" r="8" fill="none" stroke="#fff" stroke-width="2"/><path d="M20 20l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z" fill="#fff"/></svg>';
function newBadges(){
  const s = stats(), got=[];
  for(const b of BADGES) if(!mem.badges.includes(b.id) && b.ok(s)){mem.badges.push(b.id); got.push(b);}
  save(); return got;
}
const badgePop = got => got.map(b=>`<div class="badge-pop">${MEDAL.replace('<svg','<svg width="34" height="34"')}<span>شارة جديدة: ${b.n} — ${b.d}</span></div>`).join('');

/* ---------- عبارات التعزيز ---------- */
const PRAISE = ['أحسنتِ، فهمٌ عميق!','إجابة صحيحة، ممتاز!','رائع، واصلي بهذا التركيز!','أحسنتِ! خطوة جديدة نحو التميز.','تفكير فيزيائي سليم، أحسنتِ!','إجابة موفقة، أنتِ على الطريق الصحيح.'];
const SUPPORT = ['الخطأ فرصة جديدة للتعلم.','لا بأس، اقرئي التفسير وستتقنينه.','كل محاولة تقربك من الإتقان.','ركزي في التفسير، فهو مفتاح الفهم.','العلماء أخطؤوا كثيرًا قبل أن يكتشفوا، واصلي!'];
const pick = a => a[Math.floor(Math.random()*a.length)];
function resultMsg(p, first){
  if(first && p>=50) return 'بداية رائعة، واصلي!';
  if(p>=90) return 'إنجاز مبهر! أنتِ في طريق التميز.';
  if(p>=CONFIG.mastery) return 'أتقنتِ هذا الفصل، فخورون بكِ!';
  if(p>=CONFIG.pass) return 'اقتربتِ من الإتقان، جولة تدريب أخرى وتصلين.';
  if(p>=40) return 'بداية جيدة؛ راجعي البطاقات والقوانين ثم أعيدي المحاولة.';
  return 'الخطأ فرصة جديدة للتعلم؛ ابدئي بمرحلة «اكتشفي» وستتحسن نتيجتك.';
}

/* ---------- أدوات العرض ---------- */
function math(el){
  if(!el) return;
  if(window.renderMathInElement){
    try{ renderMathInElement(el,{delimiters:[{left:'\\(',right:'\\)',display:false},{left:'\\[',right:'\\]',display:true}],throwOnError:false,strict:false}); }catch(e){}
  }
  el.querySelectorAll('[data-tex]').forEach(n=>{
    if(window.katex){ try{ katex.render(n.dataset.tex, n, {displayMode:true, throwOnError:false, strict:false}); }catch(e){ n.textContent=n.dataset.tex; } }
    else n.textContent = n.dataset.tex;
  });
}
const esc = s => String(s).replace(/[&<>"']/g, ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const strip = s => String(s).replace(/\\\(|\\\)/g,'').replace(/<[^>]+>/g,'');
function ring(p, size=86){
  const r=size/2-7, C=2*Math.PI*r, off=C*(1-p/100), id='g'+Math.random().toString(36).slice(2,7);
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${p}٪"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e3a008"/><stop offset="1" stop-color="#a3195b"/></linearGradient></defs><circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="#f1e3ea" stroke-width="9"/><circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="url(#${id})" stroke-width="9" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${off}" transform="rotate(-90 ${size/2} ${size/2})"/><text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" font-size="${size/4.4}" font-weight="700" fill="#7a1044">${p}٪</text></svg>`;
}
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('on'),2600);}
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const fmt = s => Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
const barColor = p => p>=80?'var(--ok)':p>=60?'var(--gold)':'var(--bad)';
const LV = ['','سهل','متوسط','متقدم'];
const ICON = {
  map:'<svg viewBox="0 0 24 24" fill="none" stroke="#a3195b" stroke-width="2" stroke-linecap="round"><circle cx="5" cy="18" r="2.5"/><circle cx="19" cy="6" r="2.5"/><path d="M7.5 18H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7.5"/></svg>',
  lab:'<svg viewBox="0 0 24 24" fill="none" stroke="#a3195b" stroke-width="2" stroke-linejoin="round"><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/><path d="M7.5 14h9"/></svg>',
  bolt:'<svg viewBox="0 0 24 24" fill="none" stroke="#b37800" stroke-width="2" stroke-linejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
  fix:'<svg viewBox="0 0 24 24" fill="none" stroke="#a3195b" stroke-width="2" stroke-linecap="round"><path d="M4 4h16v12H8l-4 4z" stroke-linejoin="round"/><path d="M9 10l2 2 4-4"/></svg>',
  star:'<svg class="star" viewBox="0 0 24 24"><path d="M12 2l2.9 6.2 6.8.8-5 4.7 1.3 6.7L12 17l-6 3.4 1.3-6.7-5-4.7 6.8-.8z" fill="#e3a008" stroke="#fff" stroke-width="1.5"/></svg>'
};

/* ---------- الأرقام العربية/الهندية ---------- */
const DG = '٠١٢٣٤٥٦٧٨٩';
const SKIP = '.katex, script, style, textarea, input, [data-keep]';
function convNode(root){
  if(mem.digits!=='ar') return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n; while((n=w.nextNode())){ if(!/[0-9]/.test(n.data)) continue; const p=n.parentElement; if(p && p.closest(SKIP)) continue; n.data = n.data.replace(/[0-9]/g, d=>DG[d]); }
}
new MutationObserver(ms=>{ if(mem.digits!=='ar') return; for(const m of ms){ if(m.type==='characterData'){ const p=m.target.parentElement; if(/[0-9]/.test(m.target.data) && !(p&&p.closest(SKIP))) m.target.data=m.target.data.replace(/[0-9]/g,d=>DG[d]); } else m.addedNodes.forEach(x=>{ if(x.nodeType===1) convNode(x); else if(x.nodeType===3 && x.parentElement) convNode(x.parentElement); }); } })
  .observe(document.body,{subtree:true, childList:true, characterData:true});
function setDigitsBtn(){ const b=$('#digits'); b.setAttribute('data-keep',''); b.textContent = mem.digits==='ar' ? '123' : '١٢٣'; b.setAttribute('aria-label', mem.digits==='ar'?'عرض الأرقام 123':'عرض الأرقام ١٢٣'); }
$('#digits').onclick=()=>{ mem.digits = mem.digits==='ar'?'en':'ar'; save(); setDigitsBtn(); counter(); route(true); toast(mem.digits==='ar'?'الأرقام الآن: ١٢٣':'الأرقام الآن: 123'); };

/* ---------- الصفحة الرئيسية ---------- */
const HERO_ART = `<svg viewBox="0 0 360 300" aria-hidden="true">
<defs><linearGradient id="hg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#e3a008"/><stop offset="1" stop-color="#a3195b"/></linearGradient></defs>
<circle cx="180" cy="150" r="132" fill="#fdeef4"/>
<g class="spin" fill="none" stroke="#a3195b" stroke-width="2" stroke-dasharray="2 7" stroke-linecap="round"><ellipse cx="180" cy="150" rx="128" ry="48"/><ellipse cx="180" cy="150" rx="128" ry="48" transform="rotate(60 180 150)"/><ellipse cx="180" cy="150" rx="128" ry="48" transform="rotate(-60 180 150)"/></g>
<path d="M44 262 C110 250 92 190 150 182 S236 160 230 112 S292 54 318 40" fill="none" stroke="url(#hg)" stroke-width="6" stroke-linecap="round"/>
<g fill="#fff" stroke="#a3195b" stroke-width="3"><circle cx="44" cy="262" r="9"/><circle cx="150" cy="182" r="9"/><circle cx="230" cy="112" r="9"/></g>
<circle cx="180" cy="150" r="20" fill="#e3a008"/><circle cx="180" cy="150" r="9" fill="#fff" opacity=".55"/>
<path d="M318 18l6.5 13.6 15 1.8-11 10.3 2.9 14.8-13.4-7.4-13.4 7.4 2.9-14.8-11-10.3 15-1.8z" fill="#e3a008" stroke="#7a1044" stroke-width="2"/>
<g class="float" font-family="serif" font-style="italic" font-size="19" fill="#7a1044">
<rect x="14" y="40" width="96" height="36" rx="18" fill="#fff" stroke="#f7cfdf"/><text x="62" y="64" text-anchor="middle">F = ma</text>
<rect x="250" y="206" width="96" height="36" rx="18" fill="#fff" stroke="#f7cfdf"/><text x="298" y="230" text-anchor="middle">E = hf</text>
<rect x="8" y="150" width="86" height="34" rx="17" fill="#fff4d6" stroke="#f3d68a"/><text x="51" y="173" text-anchor="middle">v = λf</text>
<rect x="248" y="96" width="80" height="34" rx="17" fill="#fff4d6" stroke="#f3d68a" transform="translate(-8 -8)"/><text x="280" y="113" text-anchor="middle">V = IR</text>
</g></svg>`;

function station(c, nextId){
  const r = mem.ch[c.id], st = chState(c), best = r? r.best : 0;
  const cls = [st, c.id===nextId?'next':''].join(' ');
  const meta = st==='done' ? `متقن · ${best}٪` : r ? `أفضل نتيجة ${best}٪` : (mem.st[c.id]||[]).length ? 'بدأتِ الرحلة' : `${c.qs.length} سؤالًا`;
  return `<li><a class="st ${cls}" href="#ch-${c.id}"><span class="node">${st==='done'?ICON.star:''}${c.id}</span><span class="txt"><span class="t">${esc(c.t)}</span><span class="m">${meta}</span><span class="bar"><i style="width:${best}%"></i></span></span></a></li>`;
}
function journeyHTML(){
  const nx = nextChapter().id;
  return BOOKS.map(b=>{const list=CH.filter(c=>c.book===b.k); const m=list.filter(c=>chState(c)==='done').length;
    return list.length?`<div class="book"><div class="bookh"><span class="bn">${b.k}</span><small>${b.d} · ${list.length} فصول</small><span class="bp">${m} / ${list.length} متقن</span></div><ol class="path">${list.map(c=>station(c,nx)).join('')}</ol></div>`:''}).join('');
}
function countdownHTML(){
  let body;
  if(mem.exam){
    const d = Math.ceil((new Date(mem.exam+'T00:00:00') - new Date(today()+'T00:00:00'))/864e5);
    body = d>0 ? `<span class="num">${d}</span><div><b>يومًا على اختبارك</b><p class="note" style="margin:0">كل يوم: فصل واحد بمراحله الست، وستصلين بثقة.</p></div>` : d===0 ? `<div><b>اليوم موعد اختبارك! بالتوفيق والسداد.</b></div>` : `<div><b>مضى موعد الاختبار المحدد.</b><p class="note" style="margin:0">حدّثي التاريخ إن كان لديكِ موعد جديد.</p></div>`;
  } else body = `<div><b>متى اختبارك؟</b><p class="note" style="margin:0">حددي الموعد المعلن لكِ ليظهر العد التنازلي.</p></div>`;
  return `<div class="card"><h3>العد التنازلي للتحصيلي</h3><div class="cd">${body}</div>
   <div class="cd" style="margin-top:10px"><input type="date" id="exd" value="${mem.exam||''}" aria-label="تاريخ الاختبار"><button class="btn o s" id="exs">حفظ الموعد</button></div></div>`;
}
function home(){
  const s = stats(), nx = nextChapter();
  const prog = Math.round(100*s.mastered.length/TOTAL);
  const welcome = s.practiced.length
    ? `أتقنتِ ${s.mastered.length} من ${TOTAL} فصلًا، وأجبتِ عن ${s.answered} سؤالًا. كل خطوة تقربك من القمة، فواصلي!`
    : `أهلًا بكِ يا مبدعة الفيزياء! رحلتك ثلاثون محطة، في كل محطة ست مراحل: اكتشفي، القوانين، شاهدي، البطاقات، تدرّبي، ثم اختبري إتقانك.`;
  const st = (mem.st[nx.id]||[]);
  app.innerHTML = `
  <div class="hero"><div class="wrap">
    <div>
      <span class="chip"><i></i>مبادرة تعليمية — الثانوية التاسعة والثمانون</span>
      <h1>نحو <span>تحصيلي فيزياء</span> أعلى</h1>
      <p class="slogan">رحلتك نحو الإتقان والتميز</p>
      <div class="people"><span>إعداد: <b>د. هناء الزهراني</b></span><span>مديرة المدرسة: <b>سميرة فرساني</b></span></div>
      <p class="welcome">${welcome}</p>
      <div class="cta"><a class="btn p" href="#ch-${nx.id}">${s.practiced.length||st.length?'تابعي رحلتك':'ابدئي الرحلة'}: ${esc(nx.t)}</a><a class="btn o" href="#mock">محاكي التحصيلي</a></div>
    </div>
    <div class="heroart">${HERO_ART}</div>
  </div></div>
  <div class="wrap">
    <div class="strip">
      <a class="tile" href="#journey"><span class="ic">${ICON.map}</span><b>رحلة الفصول</b><span>${TOTAL} فصلًا · ${QTOTAL} سؤالًا تحصيليًا</span></a>
      <a class="tile" href="#lab"><span class="ic">${ICON.lab}</span><b>المختبر التفاعلي</b><span>${LABS.length} تجارب محاكاة للقوانين</span></a>
      <a class="tile gold" href="#train"><span class="ic">${ICON.bolt}</span><b>تحدي الدقيقة</b><span>${mem.best1m?`رقمك القياسي: ${mem.best1m}`:'كم سؤالًا تحلين في دقيقة؟'}</span></a>
      <a class="tile" href="#train/mistakes"><span class="ic">${ICON.fix}</span><b>بنك أخطائي</b><span>${s.wrong.length?`${s.wrong.length} سؤالًا بانتظار تصحيحك`:'لا أخطاء محفوظة حاليًا'}</span></a>
    </div>
    <div class="panelrow">
      <div class="card resume">${ring(prog,96)}<div><h3>تقدمك في الإتقان</h3><p style="margin:0 0 8px">${s.mastered.length} فصلًا متقنًا (${CONFIG.mastery}٪ فأكثر في اختبار الفصل) · دقة إجاباتك ${s.pct}٪</p><a class="btn p s" href="#ch-${nx.id}">المحطة التالية: الفصل ${nx.id}</a> <a class="btn o s" href="#progress">تقرير مهاراتي</a></div></div>
      ${countdownHTML()}
    </div>
  </div>
  <section class="sec"><div class="wrap">
    <div class="sechead"><div><h2>خريطة رحلتك</h2><p>ثلاثون محطة من كتب الفيزياء المقررة. النجمة الذهبية تعني الإتقان، والدائرة المضيئة هي محطتك التالية.</p></div></div>
    ${journeyHTML()}
  </div></section>`;
  bindCountdown();
}
function bindCountdown(){
  const b=$('#exs'); if(!b) return;
  b.onclick=()=>{ const v=$('#exd').value; mem.exam=v; save(); toast(v?'تم حفظ موعد الاختبار':'تم مسح الموعد'); route(true); };
}
function journey(){
  app.innerHTML = `<div class="chead"><div class="wrap"><div class="crumb"><a href="#home">الرئيسية</a> › رحلة الفصول</div><h1>رحلة الفصول الثلاثين</h1>
   <p style="margin:0;max-width:780px">ابدئي من أي محطة. في كل فصل ست مراحل، ويُعد الفصل متقنًا عند حصولك على ${CONFIG.mastery}٪ فأكثر في اختباره. تُحفظ رحلتك على هذا الجهاز.</p></div></div>
   <section class="sec"><div class="wrap">${journeyHTML()}</div></section>`;
}

/* ---------- صفحة الفصل ---------- */
const STAGES = [['learn','اكتشفي'],['laws','القوانين'],['see','شاهدي'],['cards','بطاقات'],['practice','تدرّبي'],['test','اختبري']];
let chTab = 'learn';
function visit(cid, k){ const a = mem.st[cid] || (mem.st[cid]=[]); if(!a.includes(k)){ a.push(k); save(); } }
function chapter(id){
  const c = byId[id]; if(!c){ location.hash='home'; return; }
  const r = mem.ch[id];
  const prev = byId[id-1], nxt = byId[id+1];
  visit(id, chTab);
  const vis = mem.st[id]||[];
  app.innerHTML = `
  <div class="chead"><div class="wrap">
    <div class="crumb"><a href="#home">الرئيسية</a> › <a href="#journey">رحلة الفصول</a> › ${c.book}</div>
    <h1><span class="no">الفصل ${c.id}</span>${esc(c.t)}</h1>
    <div class="lessons">${c.lessons.map(l=>`<span>${esc(l)}</span>`).join('')}</div>
    <div class="mast"><span>الإتقان:</span><div class="mbar" title="خط الإتقان ${CONFIG.mastery}٪"><i style="width:${r?r.best:0}%"></i></div><span>${r?`أفضل نتيجة ${r.best}٪ · ${r.att} محاولة`:'لم تختبري هذا الفصل بعد'}</span>${r&&r.best>=CONFIG.mastery?'<span class="tag">متقن ★</span>':''}</div>
  </div></div>
  <div class="wrap">
    <div class="stages" role="tablist" aria-label="مراحل التعلم">
      ${STAGES.map(([k,n],i)=>`<button role="tab" data-tab="${k}" class="${chTab===k?'on':''} ${vis.includes(k)?'v':''}" aria-selected="${chTab===k}"><span class="n">${vis.includes(k)&&chTab!==k?'✓':i+1}</span>${n}</button>`).join('')}
    </div>
    <div class="pane" id="panel"></div>
    <div class="qnav" style="max-width:960px;margin:26px 0 10px">
      ${prev?`<a class="btn o s" href="#ch-${prev.id}">→ الفصل ${prev.id}</a>`:'<span></span>'}
      ${nxt?`<a class="btn o s" href="#ch-${nxt.id}">الفصل ${nxt.id} ←</a>`:''}
    </div>
  </div>`;
  app.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{chTab=b.dataset.tab;chapter(c.id);});
  panel(c);
}
const PREFIX = [['تيرا','T','10^{12}'],['جيجا','G','10^{9}'],['ميجا','M','10^{6}'],['كيلو','k','10^{3}'],['سنتي','c','10^{-2}'],['ملي','m','10^{-3}'],['ميكرو','μ','10^{-6}'],['نانو','n','10^{-9}'],['بيكو','p','10^{-12}']];
const nextBtn = (k,label) => `<div class="qnav"><span></span><button class="btn p" data-go="${k}">${label} ←</button></div>`;
function panel(c){
  const p = $('#panel'); stopTimer();
  if(chTab==='learn'){
    p.innerHTML = `<p class="lead">${c.sum}</p><h2>أهم المفاهيم والمصطلحات</h2><dl class="terms">${c.concepts.map(([t,d])=>`<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl>${nextBtn('laws','المرحلة التالية: القوانين')}`;
  } else if(chTab==='laws'){
    p.innerHTML = `<h2>القوانين والمعادلات</h2><div class="laws">${c.laws.map(([n,f,note])=>`<div class="law"><div><b>${n}</b>${note?`<small>${note}</small>`:''}</div><div class="f" data-tex="${esc(f)}"></div></div>`).join('')}</div>
    <h2 style="margin-top:22px">الرموز ووحدات القياس</h2><table class="sy"><thead><tr><th>الرمز</th><th>الكمية والوحدة</th></tr></thead><tbody>${c.syms.map(([s,q])=>`<tr><td>${s}</td><td>${q}</td></tr>`).join('')}</tbody></table>
    ${c.prefixes?`<h2 style="margin-top:22px">بادئات النظام الدولي</h2><table class="sy"><thead><tr><th>الرمز</th><th>البادئة والقيمة</th></tr></thead><tbody>${PREFIX.map(([a,s,v])=>`<tr><td>${s}</td><td>${a} = \\(${v}\\)</td></tr>`).join('')}</tbody></table>`:''}${nextBtn('see','المرحلة التالية: شاهدي')}`;
  } else if(chTab==='see'){
    const labs = labFor(c.id);
    p.innerHTML = labs.map(l=>`<div class="labhint">${ICON.lab.replace('<svg','<svg width="30" height="30"')}<div>جرّبي القانون بنفسك في <a href="#lab-${l.id}">${l.t}</a> — ${l.d}</div></div>`).join('')
      + (c.figs||[]).map(k=>window.FIGS[k]).filter(Boolean).map(([cap,svg])=>`<figure><svg viewBox="0 0 320 180" role="img" aria-label="${esc(strip(cap))}">${svg}</svg><figcaption>${cap}</figcaption></figure>`).join('')
      + `<h2>أمثلة محلولة</h2>` + c.ex.map(([q,a],i)=>`<div class="ex"><b>مثال ${i+1}: ${q}</b>${a}</div>`).join('') + nextBtn('cards','المرحلة التالية: البطاقات');
  } else if(chTab==='cards'){
    flashcards(c, p);
  } else if(chTab==='practice'){
    practiceStart(c, p);
  } else { testStart(c, p); }
  p.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{chTab=b.dataset.go;chapter(c.id);window.scrollTo({top:0})});
  math(p);
}
function flashcards(c, p){
  const cards = shuffle([...c.concepts.map(([t,d])=>({f:t,b:d,k:'مفهوم'})), ...c.laws.map(([n,f,note])=>({f:n,b:`<div data-tex="${esc(f)}"></div>${note?`<small class="note">${note}</small>`:''}`,k:'قانون'}))]);
  let i=0;
  const draw=()=>{const x=cards[i];
    p.innerHTML=`<p class="note">بطاقات المراجعة السريعة: اقرئي الوجه الأول وحاولي التذكر، ثم اضغطي على البطاقة لقلبها.</p>
    <div class="fc" id="fc"><div class="in" tabindex="0" role="button" aria-label="اقلبي البطاقة"><div class="face front"><small>${x.k} · ${i+1} من ${cards.length}</small><b>${x.f}</b><small>اضغطي للقلب</small></div><div class="face back"><div>${x.b}</div></div></div></div>
    <div class="fcnav"><button class="btn o s" id="fp" ${i===0?'disabled':''}>→ السابقة</button><button class="btn g s" id="fs">خلط البطاقات</button><button class="btn o s" id="fn" ${i===cards.length-1?'disabled':''}>التالية ←</button></div>
    ${nextBtn('practice','المرحلة التالية: تدرّبي')}`;
    const fc=$('#fc'), inn=fc.querySelector('.in'); inn.onclick=()=>fc.classList.toggle('flip'); inn.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fc.classList.toggle('flip');}};
    $('#fp').onclick=()=>{i--;draw();}; $('#fn').onclick=()=>{i++;draw();}; $('#fs').onclick=()=>{cards.sort(()=>Math.random()-.5);i=0;draw();};
    p.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{chTab=b.dataset.go;chapter(c.id);window.scrollTo({top:0})});
    math(p);
  };
  draw();
}

/* ---------- اختيار الأسئلة ---------- */
function pickMix(pool, n){ // pool: [{cid,qi,d}] — نحو 30٪ سهل، 45٪ متوسط، 25٪ متقدم مع توزيع على الفصول
  const want = {1:Math.round(n*.3), 3:Math.round(n*.25)}; want[2]=n-want[1]-want[3];
  const byCh = {}; for(const x of shuffle(pool)) (byCh[x.cid]||(byCh[x.cid]=[])).push(x);
  const chs = shuffle(Object.keys(byCh)); const out=[], have={1:0,2:0,3:0};
  let progress=true;
  while(out.length<n && progress){ progress=false;
    for(const cid of chs){ if(out.length>=n) break; const L=byCh[cid]; if(!L.length) continue;
      let j=L.findIndex(x=>have[x.d]<want[x.d]); if(j<0) continue; const x=L.splice(j,1)[0]; have[x.d]++; out.push(x); progress=true; } }
  if(out.length<n){ const rest=shuffle(Object.values(byCh).flat()); while(out.length<n && rest.length) out.push(rest.pop()); }
  return shuffle(out);
}
const poolOf = cids => cids.flatMap(cid=>byId[cid].qs.map((q,qi)=>({cid,qi,d:q[5]})));
function makeItems(list){
  return list.map(({cid,qi})=>{const q=byId[cid].qs[qi];return {cid, qi, text:q[0], opts:shuffle([0,1,2,3]).map(k=>({t:q[1+k], ok:k===0})), d:q[5], l:q[6], ex:q[7], src:q[8]==='t', ans:null};});
}

/* ---------- محرك الاختبار ---------- */
let Q = null, tick = null;
function stopTimer(){ if(tick){clearInterval(tick);tick=null;} }
function practiceStart(c, p){
  p.innerHTML = `<div class="start"><h2>تدرّبي: جولة من ${CONFIG.practiceSize} أسئلة</h2>
   <p>أسئلة مختارة عشوائيًا من بنك الفصل (${c.qs.length} سؤالًا) مع تصحيح فوري وتفسير. كل جولة مجموعة جديدة، فكرري حتى تطمئني.</p>
   <div class="seg" id="lvl" aria-label="المستوى"><button data-l="0" class="on">كل المستويات</button><button data-l="1">سهل</button><button data-l="2">متوسط</button><button data-l="3">متقدم</button></div>
   <div style="margin-top:14px"><button class="btn p" id="go">ابدئي الجولة</button></div></div>`;
  let lv=0; p.querySelectorAll('#lvl button').forEach(b=>b.onclick=()=>{lv=+b.dataset.l;p.querySelectorAll('#lvl button').forEach(x=>x.classList.toggle('on',x===b));});
  $('#go').onclick=()=>{
    let pool = poolOf([c.id]); if(lv) pool = pool.filter(x=>x.d===lv);
    Q = {mode:'practice', cid:c.id, items:makeItems(shuffle(pool).slice(0,CONFIG.practiceSize)), i:0, instant:true, secs:0, host:p};
    runQuiz();
  };
}
function testStart(c, p){
  const n = Math.min(CONFIG.chapterTest, c.qs.length);
  p.innerHTML = `<div class="start"><h2>اختبري إتقانك: ${esc(c.t)}</h2>
   <p>${n} سؤالًا بمستويات متدرجة من جميع دروس الفصل. تحصلين على الإتقان عند ${CONFIG.mastery}٪ فأكثر، وتظهر النتيجة والتفسيرات بعد الإنهاء.</p>
   <label class="switch"><input type="checkbox" id="useT" checked> تشغيل المؤقت (${Math.round(n*CONFIG.secondsPerQ/60)} دقيقة)</label>
   <div><button class="btn p" id="go">ابدئي الاختبار</button></div></div>`;
  $('#go').onclick=()=>{
    Q = {mode:'ch', cid:c.id, items:makeItems(pickMix(poolOf([c.id]), n)), i:0, instant:false, secs: $('#useT').checked? n*CONFIG.secondsPerQ : 0, host:p};
    runQuiz();
  };
}
function runQuiz(){
  stopTimer();
  if(Q.secs){ Q.left = Q.secs; tick = setInterval(()=>{Q.left--; const t=$('#tm'); if(t){t.textContent=fmt(Q.left); t.classList.toggle('low',Q.left<=60);} if(Q.left<=0){stopTimer(); toast('انتهى الوقت، إليكِ نتيجتك'); finish();}},1000); }
  drawQ();
}
function drawQ(){
  const it = Q.items[Q.i], n = Q.items.length, answered = it.ans!==null;
  const showFb = Q.instant && answered;
  Q.host.innerHTML = `<div class="qbox">
    <div class="qtop"><span>السؤال ${Q.i+1} من ${n}</span>${Q.mode!=='ch'&&Q.mode!=='practice'?`<span class="tag">الفصل ${it.cid}</span>`:''}<span class="lv lv${it.d}">${LV[it.d]}</span>${it.src?'<span class="src">مقتبس من التجميعات بعد التحقق</span>':''}${Q.secs?`<span>الوقت: <span class="timer" id="tm">${fmt(Q.left)}</span></span>`:''}</div>
    <div class="qbar"><i style="width:${100*(Q.i)/n}%"></i></div>
    <p class="qtext">${it.text}</p>
    <div class="opts">${it.opts.map((o,k)=>{let cls='';if(showFb){if(o.ok)cls='ok';else if(k===it.ans)cls='no';}else if(k===it.ans)cls='sel';return `<button class="opt ${cls}" data-k="${k}" ${showFb?'disabled':''}><span class="k">${AR[k]}</span><span>${o.t}</span></button>`}).join('')}</div>
    ${showFb?(it.opts[it.ans].ok?`<div class="fb ok"><b>${it.praise}</b>${it.ex?`<p>${it.ex}</p>`:''}</div>`:`<div class="fb no"><b>${it.praise}</b><p>الإجابة الصحيحة: ${it.opts.find(o=>o.ok).t}</p>${it.ex?`<p>${it.ex}</p>`:''}</div>`):''}
    <div class="qnav">
      <button class="btn o s" id="prev" ${Q.i===0?'disabled':''}>→ السابق</button>
      ${Q.i<n-1?`<button class="btn p s" id="next" ${Q.instant&&!answered?'disabled':''}>التالي ←</button>`:`<button class="btn p s" id="fin" ${Q.instant&&!answered?'disabled':''}>إنهاء وعرض النتيجة</button>`}
    </div>
    ${!Q.instant?`<div class="dots" aria-label="التنقل بين الأسئلة">${Q.items.map((x,k)=>`<button data-j="${k}" class="${x.ans!==null?'a':''} ${k===Q.i?'c':''}" aria-label="السؤال ${k+1}">${k+1}</button>`).join('')}</div>`:''}
  </div>`;
  Q.host.querySelectorAll('.opt').forEach(b=>b.onclick=()=>{
    const k=+b.dataset.k;
    if(Q.instant){ if(it.ans!==null) return; it.ans=k; it.praise = it.opts[k].ok? pick(PRAISE) : pick(SUPPORT); }
    else it.ans=k;
    drawQ();
  });
  const pv=$('#prev'),nx=$('#next'),fn=$('#fin');
  if(pv) pv.onclick=()=>{Q.i--;drawQ();};
  if(nx) nx.onclick=()=>{Q.i++;drawQ();};
  if(fn) fn.onclick=()=>{
    const un = Q.items.filter(x=>x.ans===null).length;
    if(un && !fn.dataset.sure){ fn.dataset.sure=1; fn.textContent=`بقي ${un} دون إجابة — اضغطي مرة أخرى للإنهاء`; return; }
    finish();
  };
  Q.host.querySelectorAll('[data-j]').forEach(b=>b.onclick=()=>{Q.i=+b.dataset.j;drawQ();});
  math(Q.host);
}
function record(items){
  for(const it of items){ if(it.ans===null) continue; const k=it.cid+'-'+it.qi; const r=mem.qa[k]||(mem.qa[k]={n:0,c:0}); r.n++; const ok=it.opts[it.ans].ok; if(ok) r.c++; r.last=ok?1:0; }
  const d=today(); if(!mem.days.includes(d)) mem.days.push(d);
}
const isOk = x => x.ans!==null && x.opts[x.ans].ok;
function finish(){
  stopTimer();
  const items = Q.items, n=items.length, right = items.filter(isOk).length, pct = Math.round(100*right/n);
  const first = Q.mode==='ch' ? !Object.keys(mem.ch).length : Q.mode==='mock' ? !mem.mocks.length : false;
  record(items);
  let extra = '', title = 'نتيجتك';
  if(Q.mode==='ch'){
    const r = mem.ch[Q.cid] || (mem.ch[Q.cid]={att:0,best:0,last:0});
    const was = r.best; r.att++; r.last=pct; r.best=Math.max(r.best,pct);
    if(pct>=CONFIG.mastery && was<CONFIG.mastery) extra += `<div class="badge-pop">${ICON.star.replace('class="star"','width="30" height="30"')}<span>أتقنتِ الفصل ${Q.cid}! حصلتِ على نجمة المحطة.</span></div>`;
  } else if(Q.mode==='mock'){
    mem.mocks.push({date:today(), kind:Q.kind, name:Q.name, n, right, pct});
    extra = mockAnalysis(items);
  } else if(Q.mode==='mistakes'){ title='نتيجة تصحيح الأخطاء'; }
  save();
  const got = newBadges();
  const host = Q.host, mode=Q.mode, cid=Q.cid, again=Q.again;
  const nxt = mode==='ch' && pct>=CONFIG.mastery && byId[cid+1];
  host.innerHTML = `<div class="res">${ring(pct,110)}<div><h3>${title}: ${right} من ${n}</h3><p class="msg">${resultMsg(pct, first)}</p><p class="note">${n-right?`${n-right} سؤالًا تحتاج إلى مراجعة${items.some(x=>x.ans===null)?` (منها ${items.filter(x=>x.ans===null).length} دون إجابة)`:''}، وأضيفت إلى بنك أخطائي.`:'لا أخطاء في هذه الجولة!'}</p></div></div>
   ${badgePop(got)}${extra}
   <div class="qnav" style="max-width:820px">${mode==='ch'?`<button class="btn p" id="again">إعادة الاختبار بأسئلة جديدة</button>${nxt?`<a class="btn g" href="#ch-${nxt.id}">انطلقي إلى الفصل ${nxt.id} ←</a>`:`<button class="btn o" id="tocards">مراجعة البطاقات</button>`}`
     : mode==='practice'?`<button class="btn p" id="again">جولة جديدة</button><button class="btn g" id="totest">اختبري إتقانك</button>`
     : mode==='mock'?`<a class="btn p" href="#progress">تقرير مهاراتي</a><button class="btn o" id="again">نموذج جديد</button>`
     : `<button class="btn p" id="again">متابعة التصحيح</button><a class="btn o" href="#progress">تقرير مهاراتي</a>`}</div>
   <h2 style="margin-top:22px">مراجعة الإجابات</h2>
   <div class="rev">${items.map((x,k)=>{const ok=isOk(x);return `<div class="rv ${ok?'':'x'}"><b>${k+1}. ${x.text}</b> ${mode!=='ch'&&mode!=='practice'?`<a class="tag" href="#ch-${x.cid}">الفصل ${x.cid}</a>`:''}<div class="a">${x.ans===null?'لم تُجيبي':`إجابتك: ${x.opts[x.ans].t} ${ok?'✔':'✘'}`}</div>${ok?'':`<div class="a">الصحيحة: ${x.opts.find(o=>o.ok).t}</div>`}${x.ex?`<div class="a note">${x.ex}</div>`:''}</div>`}).join('')}</div>`;
  const ag=$('#again'); if(ag) ag.onclick=()=>{ if(mode==='ch'||mode==='practice'){chTab=mode==='ch'?'test':'practice';chapter(cid);} else if(again) again(); window.scrollTo({top:0}); };
  const tc=$('#tocards'); if(tc) tc.onclick=()=>{chTab='cards';chapter(cid);window.scrollTo({top:0});};
  const tt=$('#totest'); if(tt) tt.onclick=()=>{chTab='test';chapter(cid);window.scrollTo({top:0});};
  math(host); host.scrollIntoView({block:'start'});
}

/* ---------- الاختبارات المحاكية ---------- */
function mockAnalysis(items){
  const per = {};
  for(const x of items){const r=per[x.cid]||(per[x.cid]={n:0,c:0});r.n++; if(isOk(x))r.c++;}
  const weak = Object.entries(per).filter(([,r])=>r.c<r.n).map(([cid,r])=>({c:byId[cid],r})).sort((a,b)=>(a.r.c/a.r.n)-(b.r.c/b.r.n));
  const byBook = BOOKS.map(b=>{let n=0,c=0;for(const x of items) if(byId[x.cid].book===b.k){n++; if(isOk(x))c++;} return {b:b.k,n,c};}).filter(x=>x.n);
  const byD = [1,2,3].map(d=>{const L=items.filter(x=>x.d===d);return {d,n:L.length,c:L.filter(isOk).length};}).filter(x=>x.n);
  const row=(label,c,n)=>{const p=Math.round(100*c/n);return `<div class="brow"><span>${label}</span><div class="btrack"><i style="width:${p}%;background:${barColor(p)}"></i></div><span>${p}٪</span></div>`;};
  return `<h2 style="margin-top:22px">تحليل الأداء</h2>
   <div class="cols"><div class="card"><h3>حسب المقرر</h3><div class="bars">${byBook.map(x=>row(x.b,x.c,x.n)).join('')}</div></div>
   <div class="card"><h3>حسب مستوى الصعوبة</h3><div class="bars">${byD.map(x=>row(LV[x.d],x.c,x.n)).join('')}</div></div>
   <div class="card list"><h3>فصول تحتاج إلى مراجعة</h3>${weak.length?`<ul>${weak.map(w=>`<li><a href="#ch-${w.c.id}">الفصل ${w.c.id}: ${esc(w.c.t)}</a> <span class="note">(${w.r.c} من ${w.r.n})</span></li>`).join('')}</ul>`:'<p>لا توجد، أحسنتِ!</p>'}</div></div>`;
}
function startMock(m, host){
  const cids = (m.book? CH.filter(c=>c.book===m.book) : CH).map(c=>c.id);
  Q = {mode:'mock', kind:m.id, name:m.name, items:makeItems(pickMix(poolOf(cids), m.n)), i:0, instant:false, secs:m.min*60, host, again:()=>{ location.hash='mock'; route(true); }};
  runQuiz(); host.scrollIntoView({block:'start'});
}
function mock(){
  const last = mem.mocks.slice(-6).reverse();
  app.innerHTML = `<div class="chead"><div class="wrap"><div class="crumb"><a href="#home">الرئيسية</a> › المحاكي</div><h1>محاكي اختبار التحصيلي</h1><p style="margin:0;max-width:780px">نماذج تُولَّد في كل مرة من بنك يضم ${QTOTAL} سؤالًا، بمستويات صعوبة متدرجة ومؤقت، ودون تصحيح فوري كما في الاختبار الحقيقي. تظهر النتيجة وتحليل الأداء بعد الإنهاء. الأسئلة تدريبية ولا تُنسب إلى اختبارات رسمية.</p></div></div>
  <section class="sec"><div class="wrap" id="mhost">
   <div class="mocks">${MOCKS.map(m=>`<div class="mk ${m.hl?'hl':''}"><h3>${m.name}</h3><p>${m.desc}</p><button class="btn ${m.hl?'g':'p'} s" data-m="${m.id}">ابدئي النموذج</button></div>`).join('')}</div>
   <h2 style="margin-top:26px">نتائجك السابقة</h2>
   ${last.length?`<div class="bars">${last.map(m=>`<div class="brow"><span>${m.name||'نموذج'} · ${m.date}</span><div class="btrack"><i style="width:${m.pct}%;background:${barColor(m.pct)}"></i></div><span>${m.pct}٪</span></div>`).join('')}</div>`:'<p class="empty">لم تؤدي أي نموذج بعد. ابدئي بالنموذج السريع.</p>'}
  </div></section>`;
  app.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>startMock(MOCKS.find(x=>x.id===b.dataset.m), $('#mhost')));
}

/* ---------- التدريب: تحدي الدقيقة وبنك الأخطاء ---------- */
function train(sub){
  const s = stats();
  app.innerHTML = `<div class="chead"><div class="wrap"><div class="crumb"><a href="#home">الرئيسية</a> › التدريب</div><h1>ساحة التدريب</h1><p style="margin:0;max-width:780px">تحدي السرعة، وتصحيح أخطائك السابقة، وجولات مخصصة من الفصول التي تختارينها.</p></div></div>
  <section class="sec"><div class="wrap" id="thost">
   <div class="mocks">
    <div class="mk hl"><h3>تحدي الدقيقة</h3><p>أجيبي عن أكبر عدد من الأسئلة في 60 ثانية. ${mem.best1m?`رقمك القياسي: ${mem.best1m} إجابات صحيحة.`:'سجّلي رقمك القياسي الأول!'}</p><button class="btn g s" id="t1m">ابدئي التحدي</button></div>
    <div class="mk"><h3>بنك أخطائي</h3><p>${s.wrong.length?`${s.wrong.length} سؤالًا أخطأتِ فيها آخر مرة. صححيها لتخرج من البنك.`:'لا توجد أخطاء محفوظة. كل خطأ في التدريب أو الاختبار سيظهر هنا.'}</p><button class="btn p s" id="tmis" ${s.wrong.length?'':'disabled'}>صححي أخطائي</button></div>
    <div class="mk"><h3>جولة مخصصة</h3><p>اختاري المقرر وعدد الأسئلة لجولة بتصحيح فوري.</p>
      <div class="conv"><select id="tb" aria-label="المقرر"><option value="">كل المقررات</option>${BOOKS.map(b=>`<option>${b.k}</option>`).join('')}</select><select id="tn" aria-label="عدد الأسئلة"><option>10</option><option>15</option><option>20</option></select></div>
      <button class="btn p s" id="tcu">ابدئي الجولة</button></div>
   </div>
  </div></section>`;
  $('#t1m').onclick=()=>challenge($('#thost'));
  $('#tmis').onclick=()=>mistakes($('#thost'));
  $('#tcu').onclick=()=>{ const b=$('#tb').value, n=+$('#tn').value; const cids=(b?CH.filter(c=>c.book===b):CH).map(c=>c.id);
    Q={mode:'custom', items:makeItems(pickMix(poolOf(cids),n)), i:0, instant:true, secs:0, host:$('#thost'), again:()=>train()}; runQuiz(); $('#thost').scrollIntoView({block:'start'}); };
  if(sub==='mistakes' && s.wrong.length) mistakes($('#thost'));
}
function mistakes(host){
  const keys = shuffle(stats().wrong).slice(0,10).map(k=>{const [cid,qi]=k.split('-').map(Number);return {cid,qi};});
  Q={mode:'mistakes', items:makeItems(keys), i:0, instant:true, secs:0, host, again:()=>{ if(stats().wrong.length) mistakes(host); else train(); }};
  runQuiz(); host.scrollIntoView({block:'start'});
}
function challenge(host){
  stopTimer();
  const pool = shuffle(poolOf(CH.map(c=>c.id)).filter(x=>x.d<3)); let i=0, right=0, tries=0, left=60, lock=false;
  const end = ()=>{ stopTimer(); mem.runs1m++; const rec = right>mem.best1m; if(rec) mem.best1m=right; save(); const got=newBadges();
    host.innerHTML = `<div class="res">${ring(tries?Math.round(100*right/tries):0,110)}<div><h3>${right} إجابات صحيحة من ${tries}</h3><p class="msg">${rec?'رقم قياسي جديد! أنتِ سريعة البديهة.':right>=mem.best1m-1?'اقتربتِ من رقمك القياسي!':'جربي مرة أخرى، السرعة تأتي مع التدريب.'}</p><p class="note">رقمك القياسي: ${mem.best1m}</p></div></div>${badgePop(got)}
      <div class="qnav" style="max-width:820px"><button class="btn g" id="re">تحدٍّ جديد</button><button class="btn o" id="bk">ساحة التدريب</button></div>`;
    $('#re').onclick=()=>challenge(host); $('#bk').onclick=()=>train(); };
  const draw = ()=>{ const [it] = makeItems([pool[i%pool.length]]); i++;
    host.innerHTML = `<div class="qbox"><div class="qtop"><span>تحدي الدقيقة</span><span class="tag">صحيحة: ${right}</span><span>الوقت: <span class="timer" id="tm">${fmt(left)}</span></span></div>
     <div class="qbar"><i style="width:${100*(60-left)/60}%" id="cb"></i></div><p class="qtext">${it.text}</p>
     <div class="opts">${it.opts.map((o,k)=>`<button class="opt" data-k="${k}"><span class="k">${AR[k]}</span><span>${o.t}</span></button>`).join('')}</div></div>`;
    host.querySelectorAll('.opt').forEach(b=>b.onclick=()=>{ if(lock) return; lock=true; const k=+b.dataset.k, ok=it.opts[k].ok; tries++; if(ok) right++;
      it.ans=k; record([{...it, cid:it.cid, qi:it.qi}]); save();
      b.classList.add(ok?'ok':'no'); if(!ok) host.querySelectorAll('.opt')[it.opts.findIndex(o=>o.ok)].classList.add('ok');
      setTimeout(()=>{ lock=false; if(left>0) draw(); }, ok?350:900); });
    math(host);
  };
  tick = setInterval(()=>{ left--; const t=$('#tm'); if(t) t.textContent=fmt(left); const cb=$('#cb'); if(cb) cb.style.width=(100*(60-left)/60)+'%'; if(left<=0) end(); },1000);
  draw(); host.scrollIntoView({block:'start'});
}

/* ---------- المختبر ---------- */
function lab(id){
  const L = LABS.find(l=>l.id===id);
  if(L){
    if(!mem.labs.includes(id)){ mem.labs.push(id); save(); newBadges(); }
    app.innerHTML = `<div class="chead"><div class="wrap"><div class="crumb"><a href="#home">الرئيسية</a> › <a href="#lab">المختبر</a></div><h1>${L.t}</h1><p style="margin:0;max-width:780px">${L.d}</p>
      <div class="lessons">${L.ch.map(c=>`<a class="tag" href="#ch-${c}">الفصل ${c}: ${esc(byId[c].t)}</a>`).join(' ')}</div></div></div>
      <section class="sec"><div class="wrap" id="lhost"></div></section>`;
    L.mount($('#lhost')); math($('#lhost')); return;
  }
  app.innerHTML = `<div class="chead"><div class="wrap"><div class="crumb"><a href="#home">الرئيسية</a> › المختبر</div><h1>المختبر التفاعلي</h1><p style="margin:0;max-width:780px">غيّري المتغيرات بنفسك وشاهدي القانون يعمل أمامك. كل تجربة مبنية على قوانين الكتاب المقرر ومرتبطة بفصلها.</p></div></div>
  <section class="sec"><div class="wrap"><div class="labs">${LABS.map(l=>`<a class="tile" href="#lab-${l.id}"><span class="ic">${ICON.lab}</span><b>${l.t}</b><span>${l.d}</span><p class="note" style="margin:6px 0 0">${l.ch.map(c=>'الفصل '+c).join('، ')}${mem.labs.includes(l.id)?' · جرّبتِها ✓':''}</p></a>`).join('')}</div></div></section>`;
}

/* ---------- لوحة التقدم وتقرير المهارات ---------- */
function reportText(s){
  const lines = [`تقرير مهارات الفيزياء — منصة «نحو تحصيلي فيزياء أعلى»`, `التاريخ: ${today()}`, `الفصول المتقنة: ${s.mastered.length} من ${TOTAL}`, `الأسئلة المجاب عنها: ${s.answered} · الدقة: ${s.pct}٪`, `الاختبارات المحاكية: ${mem.mocks.length}${mem.mocks.length?` · آخر نتيجة ${mem.mocks[mem.mocks.length-1].pct}٪`:''}`, ''];
  for(const c of CH){ const r=mem.ch[c.id]; const ls=s.L.filter(l=>l.cid===c.id); if(!r && !ls.length) continue;
    lines.push(`الفصل ${c.id}: ${c.t}${r?` — أفضل نتيجة ${r.best}٪`:''}`);
    ls.forEach(l=>lines.push(`   • ${l.l} ${l.name}: ${Math.round(l.p*100)}٪ (${l.c}/${l.n})`)); }
  return lines.join('\n');
}
function progress(){
  const s = stats(); const prog = Math.round(100*s.mastered.length/TOTAL);
  const tried = CH.filter(c=>mem.ch[c.id]);
  app.innerHTML = `<div class="chead"><div class="wrap"><div class="crumb"><a href="#home">الرئيسية</a> › تقدمي</div><h1>تقدمك وتقرير مهاراتك</h1><p class="note" style="margin:0">تُحسب جميع الأرقام من إجاباتك الفعلية فقط، وتُحفظ في هذا المتصفح على هذا الجهاز.</p></div></div>
  <section class="sec"><div class="wrap">
   <div class="kpis">
    <div class="kpi"><b>${s.mastered.length}/${TOTAL}</b><span>فصلًا متقنًا (${CONFIG.mastery}٪ فأكثر)</span></div>
    <div class="kpi"><b>${s.answered}</b><span>إجابة عن الأسئلة</span></div>
    <div class="kpi"><b>${s.pct}٪</b><span>نسبة الإجابات الصحيحة</span></div>
    <div class="kpi"><b>${mem.best1m}</b><span>رقمك في تحدي الدقيقة</span></div>
   </div>
   <div class="card" style="margin-bottom:14px"><h3>الإتقان في الرحلة</h3><div class="btrack" style="height:18px"><i style="width:${prog}%;background:linear-gradient(90deg,var(--gold),var(--berry))"></i></div><p class="note" style="margin:6px 0 0">${s.mastered.length} فصلًا متقنًا · ${s.passed.length} فصلًا مجتازًا (${CONFIG.pass}٪ فأكثر) · ${s.wrong.length} سؤالًا في بنك الأخطاء</p></div>
   <div class="cols">
    <div class="card list"><h3>مهارات أتقنتِها</h3>${s.mastered.length||s.goodL.length?`<ul>${s.mastered.map(c=>`<li>الفصل ${c.id}: ${esc(c.t)} <span class="note">(${mem.ch[c.id].best}٪)</span></li>`).join('')}${s.goodL.filter(l=>!s.mastered.some(c=>c.id===l.cid)).slice(0,10).map(l=>`<li>درس ${l.l} ${esc(l.name)} <span class="note">(الفصل ${l.cid})</span></li>`).join('')}</ul>`:'<p class="empty">ستظهر هنا الدروس التي تجيبين عن أسئلتها بدقة 80٪ فأكثر.</p>'}</div>
    <div class="card list"><h3>مهارات تحتاج إلى تعزيز</h3>${s.review.length||s.weakL.length?`<ul>${s.review.map(c=>`<li><a href="#ch-${c.id}">الفصل ${c.id}: ${esc(c.t)}</a> <span class="note">(آخر نتيجة ${mem.ch[c.id].last}٪)</span></li>`).join('')}${s.weakL.filter(l=>!s.review.some(c=>c.id===l.cid)).slice(0,10).map(l=>`<li><a href="#ch-${l.cid}">درس ${l.l} ${esc(l.name)}</a> <span class="note">(الفصل ${l.cid}، دقة ${Math.round(l.p*100)}٪)</span></li>`).join('')}</ul>`:'<p class="empty">رائع! لا توجد مهارات ضعيفة حتى الآن.</p>'}</div>
   </div>
   <h2 style="margin-top:26px">نتائج اختبارات الفصول</h2>
   ${tried.length?`<div class="bars">${tried.map(c=>`<div class="brow"><a href="#ch-${c.id}">${c.id}. ${esc(c.t)}</a><div class="btrack"><i style="width:${mem.ch[c.id].best}%;background:${barColor(mem.ch[c.id].best)}"></i></div><span>${mem.ch[c.id].best}٪</span></div>`).join('')}</div>`:'<p class="empty">لم تختبري أي فصل بعد. ابدئي من <a href="#journey">رحلة الفصول</a>.</p>'}
   <h2 style="margin-top:26px">تقرير المهارات</h2>
   <p class="note">تقرير نصي بنتائجك في كل درس، يمكنك نسخه ومشاركته مع معلمتك.</p>
   <textarea class="report" id="rep" readonly>${esc(reportText(s))}</textarea>
   <div class="qnav"><button class="btn p s" id="cp">نسخ التقرير</button></div>
   <h2 style="margin-top:26px">شاراتك</h2>
   <div class="badges">${BADGES.map(b=>`<div class="bdg ${mem.badges.includes(b.id)?'on':''}">${MEDAL}<b>${b.n}</b><span>${b.d}</span></div>`).join('')}</div>
   <div class="qnav" style="margin-top:26px"><span class="note">${storageOK?'يُحفظ تقدمك تلقائيًا على هذا الجهاز.':'تعذر الحفظ في هذا المتصفح؛ سيضيع التقدم عند إغلاق الصفحة.'}</span><button class="btn o s" id="reset">مسح التقدم والبدء من جديد</button></div>
  </div></section>`;
  $('#cp').onclick=()=>{ const t=$('#rep'); const done=()=>toast('تم نسخ التقرير'); const fall=()=>{ t.focus(); t.select(); try{ document.execCommand('copy') ? done() : toast('حددي النص وانسخيه يدويًا'); }catch(e){ toast('حددي النص وانسخيه يدويًا'); } };
    if(navigator.clipboard) navigator.clipboard.writeText(t.value).then(done, fall); else fall(); };
  const rs=$('#reset'); rs.onclick=()=>{ if(!rs.dataset.sure){rs.dataset.sure=1;rs.textContent='تأكيد المسح؟ لا يمكن التراجع';return;} const keep={visits:mem.visits,digits:mem.digits,exam:mem.exam}; mem=Object.assign(blank(),keep); save(); toast('تم مسح التقدم'); progress(); };
}

/* ---------- البحث السريع ---------- */
const IDX = [];
for(const c of CH){
  IDX.push({t:`الفصل ${c.id}: ${c.t}`, s:c.book, h:`#ch-${c.id}`, k:c.t+' '+c.lessons.join(' ')});
  c.concepts.forEach(([t,d])=>IDX.push({t:strip(t), s:`مفهوم · الفصل ${c.id}: ${c.t}`, h:`#ch-${c.id}`, k:strip(t)+' '+strip(d)}));
  c.laws.forEach(([n])=>IDX.push({t:strip(n), s:`قانون · الفصل ${c.id}: ${c.t}`, h:`#ch-${c.id}/laws`, k:strip(n)}));
}
LABS.forEach(l=>IDX.push({t:l.t, s:'المختبر التفاعلي', h:`#lab-${l.id}`, k:l.t+' '+l.d}));
const norm = s => s.replace(/[ً-ْـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').toLowerCase();
function openSearch(){ $('#ov').classList.add('on'); const q=$('#sq'); q.value=''; $('#sres').innerHTML='<p class="note" style="padding:10px 12px;margin:0">اكتبي كلمة مثل: العدسة، الزخم، قانون أوم، عمر النصف...</p>'; setTimeout(()=>q.focus(),30); }
function closeSearch(){ $('#ov').classList.remove('on'); }
$('#srch').onclick=openSearch;
$('#ov').onclick=e=>{ if(e.target.id==='ov') closeSearch(); };
document.addEventListener('keydown',e=>{ if(e.key==='Escape') closeSearch(); if(e.key==='/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){ e.preventDefault(); openSearch(); } });
$('#sq').oninput=()=>{ const q=norm($('#sq').value.trim()); if(q.length<2){ $('#sres').innerHTML=''; return; }
  const parts=q.split(/\s+/); const hits=IDX.filter(x=>{const k=norm(x.t+' '+x.k);return parts.every(p=>k.includes(p));}).slice(0,24);
  $('#sres').innerHTML = hits.length? hits.map(x=>`<a href="${x.h}">${esc(x.t)}<small>${esc(x.s)}</small></a>`).join('') : '<p class="note" style="padding:10px 12px;margin:0">لا نتائج، جربي كلمة أخرى.</p>';
  $('#sres').querySelectorAll('a').forEach(a=>a.onclick=closeSearch); };

/* ---------- عداد الزيارات ---------- */
function counter(){
  const el = $('#counter'); if(!el) return;
  try{ if(!sessionStorage.getItem('nt_seen')){ sessionStorage.setItem('nt_seen','1'); mem.visits=(mem.visits||0)+1; save(); } }catch(e){}
  el.innerHTML = `<small>عدد زياراتك للمنصة</small><b>${mem.visits||1}</b><small>عداد محلي يحسب زياراتك على هذا الجهاز فقط. عرض العدد الكلي لجميع الزوار يحتاج إلى ربط المنصة بخدمة عداد خارجية عند استضافتها.</small>`;
  if(CONFIG.counterApi){
    fetch(CONFIG.counterApi).then(r=>r.json()).then(j=>{const n=j.count??j.value; if(Number.isFinite(+n)) el.innerHTML=`<small>عدد زيارات المنصة</small><b>${(+n).toLocaleString('ar-SA')}</b><small>عداد مشترك لجميع الزوار</small>`;}).catch(()=>{});
  }
}

/* ---------- التوجيه ---------- */
let lastRoute = '';
function route(keep){
  stopTimer(); closeSearch();
  const h = (location.hash||'#home').slice(1);
  const top = h.split(/[-/]/)[0];
  document.querySelectorAll('[data-nav]').forEach(a=>a.classList.toggle('on', a.dataset.nav===top || (top==='ch'&&a.dataset.nav==='journey')));
  if(h.startsWith('ch-')){ const [idp, stg] = h.slice(3).split('/'); const id=+idp;
    if(stg && STAGES.some(s=>s[0]===stg)) chTab=stg; else if(chapter._last!==id) chTab='learn';
    chapter._last=id; chapter(id); }
  else { chapter._last=null;
    if(h==='progress') progress(); else if(h==='mock') mock(); else if(h==='journey') journey();
    else if(h.startsWith('train')) train(h.split('/')[1]); else if(h.startsWith('lab')) lab(h.slice(4)); else home(); }
  if(!keep || h!==lastRoute) window.scrollTo({top:0});
  lastRoute = h;
  math(app);
}
window.addEventListener('hashchange', ()=>route());
setDigitsBtn();
counter();
route();
// إعادة رسم المعادلات إذا تأخر تحميل مكتبة KaTeX
if(!window.renderMathInElement){ let n=0; const w=setInterval(()=>{ n++; if(window.renderMathInElement){clearInterval(w); math(app);} else if(n>40) clearInterval(w); },250); }
}
