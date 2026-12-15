/* مختبر «نحو تحصيلي أعلى» — محاكاة تفاعلية مبنية على قوانين الكتب المقررة.
   كل تجربة: {id, t, ch:[أرقام الفصول], d, mount(el)} */
window.LABS = (function(){
const NS = 'http://www.w3.org/2000/svg';
const f2 = (x, d=2) => (Math.abs(x) >= 1e4 || (Math.abs(x) < 1e-2 && x !== 0)) ? x.toExponential(2) : (+x.toFixed(d)).toString();
const rng = (id, label, min, max, step, val, unit) =>
  `<label>${label}: <span class="v" id="${id}v">${val} ${unit}</span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
const outs = list => `<div class="out">${list.map(([id, l]) => `<div><small>${l}</small><b id="${id}">–</b></div>`).join('')}</div>`;
function bind(el, ids, unitMap, fn){
  const get = id => +el.querySelector('#' + id).value;
  const run = () => { ids.forEach(id => { el.querySelector('#' + id + 'v').textContent = get(id) + ' ' + (unitMap[id] || ''); }); fn(get); };
  ids.forEach(id => el.querySelector('#' + id).addEventListener('input', run));
  run();
  return run;
}
const set = (el, id, v) => { const n = el.querySelector('#' + id); if(n) n.textContent = v; };
const arrowDefs = `<defs><marker id="lah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs>`;
const anims = new Set();
function loop(el, fn){ // حلقة رسم تتوقف تلقائيًا عند مغادرة الصفحة
  let id; const step = t => { if(!document.body.contains(el)) { anims.delete(id); return; } fn(t); id = requestAnimationFrame(step); };
  id = requestAnimationFrame(step); anims.add(id);
}

/* 1) المقذوفات */
const projectile = {id:'projectile', t:'مختبر المقذوفات', ch:[6], d:'غيّري السرعة الابتدائية وزاوية الإطلاق، وشاهدي المسار والمدى وأقصى ارتفاع وزمن التحليق.',
mount(el){
  el.innerHTML = `<div class="lab"><div class="ctl">${rng('pv','السرعة الابتدائية',5,40,1,25,'m/s')}${rng('pa','زاوية الإطلاق',5,85,1,45,'°')}
   ${outs([['pR','المدى الأفقي'],['pH','أقصى ارتفاع'],['pT','زمن التحليق'],['pVx','المركبة الأفقية للسرعة']])}
   <p class="note">بإهمال مقاومة الهواء و \\(g=9.8\\,\\text{m/s}^2\\). جرّبي زاويتين متتامتين مثل 30° و 60°: المدى نفسه!</p>
   <button class="btn p s" id="pgo">أطلقي المقذوف</button></div>
   <div class="stage"><svg viewBox="0 0 620 320" id="psv">${arrowDefs}</svg></div></div>`;
  const sv = el.querySelector('#psv'); const S = 3.4, X0 = 24, Y0 = 296;
  let path = [], T = 0;
  const draw = get => {
    const v = get('pv'), a = get('pa') * Math.PI / 180, g = 9.8;
    const vx = v * Math.cos(a), vy = v * Math.sin(a); T = 2 * vy / g;
    const R = vx * T, H = vy * vy / (2 * g);
    set(el,'pR', f2(R,1) + ' m'); set(el,'pH', f2(H,1) + ' m'); set(el,'pT', f2(T,2) + ' s'); set(el,'pVx', f2(vx,1) + ' m/s');
    path = []; for(let i = 0; i <= 60; i++){ const t = T * i / 60; path.push([X0 + vx * t * S, Y0 - (vy * t - g * t * t / 2) * S]); }
    let grid = ''; for(let m = 0; m <= 170; m += 20) grid += `<line x1="${X0+m*S}" y1="${Y0}" x2="${X0+m*S}" y2="${Y0+6}" stroke="#b9a3ae"/><text x="${X0+m*S}" y="${Y0+18}" font-size="11" text-anchor="middle" fill="#6f5d72">${m}</text>`;
    sv.innerHTML = arrowDefs + `<rect x="0" y="${Y0}" width="620" height="24" fill="#fdeef4"/>${grid}
      <line x1="${X0}" y1="${Y0}" x2="${X0 + Math.cos(a)*60}" y2="${Y0 - Math.sin(a)*60}" stroke="#e3a008" stroke-width="3" marker-end="url(#lah)"/>
      <polyline points="${path.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="#a3195b" stroke-width="3" stroke-dasharray="7 5"/>
      <line x1="${X0 + R*S/2}" y1="${Y0}" x2="${X0 + R*S/2}" y2="${Y0 - H*S}" stroke="#6f5d72" stroke-dasharray="3 3"/>
      <text x="${X0 + R*S/2 + 6}" y="${Math.max(14, Y0 - H*S + 14)}" font-size="13" fill="#7a1044">H</text>
      <text x="606" y="${Y0 - 6}" font-size="12" text-anchor="end" fill="#6f5d72">x (m)</text>
      <circle id="pball" cx="${X0}" cy="${Y0}" r="8" fill="#e3a008" stroke="#7a1044" stroke-width="2"/>`;
  };
  bind(el, ['pv','pa'], {pv:'m/s', pa:'°'}, draw);
  el.querySelector('#pgo').onclick = () => {
    const b = sv.querySelector('#pball'); let t0 = null; const dur = Math.max(1200, T * 450);
    const step = ts => { if(!document.body.contains(b)) return; if(t0 === null) t0 = ts; const k = Math.min(1, (ts - t0) / dur); const i = k * 60, j = Math.floor(i), f = i - j;
      const p = path[j], q = path[Math.min(60, j + 1)]; b.setAttribute('cx', p[0] + (q[0] - p[0]) * f); b.setAttribute('cy', p[1] + (q[1] - p[1]) * f); if(k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
}};

/* 2) الدوائر الكهربائية */
const circuit = {id:'circuit', t:'مختبر الدوائر الكهربائية', ch:[22,23], d:'صِلي مقاومتين على التوالي أو التوازي وغيّري الجهد، لتقيسي التيار والجهد والقدرة.',
mount(el){
  el.innerHTML = `<div class="lab"><div class="ctl">
   <div class="seg" id="cm"><button data-m="s" class="on">توالٍ</button><button data-m="p">توازٍ</button></div>
   ${rng('cV','جهد البطارية',1,24,1,12,'V')}${rng('c1','المقاومة R₁',1,20,1,4,'Ω')}${rng('c2','المقاومة R₂',1,20,1,6,'Ω')}
   ${outs([['cR','المقاومة المكافئة'],['cI','التيار الكلي'],['cI1','تيار R₁'],['cI2','تيار R₂'],['cV1','جهد R₁'],['cV2','جهد R₂'],['cP','القدرة الكلية']])}
   <p class="note">لاحظي: في التوالي يتساوى التيار، وفي التوازي يتساوى الجهد.</p></div>
   <div class="stage"><svg viewBox="0 0 520 300" id="csv"></svg></div></div>
   <style>@keyframes flow{to{stroke-dashoffset:-40}}</style>`;
  const sv = el.querySelector('#csv'); let mode = 's'; let rerun;
  const res = (x, y, lab, vert) => vert
    ? `<rect x="${x-12}" y="${y-34}" width="24" height="68" rx="6" fill="#fff4d6" stroke="#2b1a2e" stroke-width="2"/><text x="${x+20}" y="${y+5}" font-size="15" fill="#7a1044">${lab}</text>`
    : `<rect x="${x-34}" y="${y-12}" width="68" height="24" rx="6" fill="#fff4d6" stroke="#2b1a2e" stroke-width="2"/><text x="${x}" y="${y-20}" font-size="15" text-anchor="middle" fill="#7a1044">${lab}</text>`;
  const draw = get => {
    const V = get('cV'), r1 = get('c1'), r2 = get('c2');
    const R = mode === 's' ? r1 + r2 : r1 * r2 / (r1 + r2), I = V / R;
    const I1 = mode === 's' ? I : V / r1, I2 = mode === 's' ? I : V / r2;
    set(el,'cR', f2(R) + ' Ω'); set(el,'cI', f2(I) + ' A'); set(el,'cI1', f2(I1) + ' A'); set(el,'cI2', f2(I2) + ' A');
    set(el,'cV1', f2(I1 * r1) + ' V'); set(el,'cV2', f2(I2 * r2) + ' V'); set(el,'cP', f2(V * I) + ' W');
    const wire = (d, i) => `<path d="${d}" fill="none" stroke="#2b1a2e" stroke-width="3"/><path d="${d}" fill="none" stroke="#e3a008" stroke-width="3" stroke-dasharray="4 16" style="animation:flow ${Math.max(.25, 3 / Math.max(i, .1)).toFixed(2)}s linear infinite"/>`;
    const body = mode === 's'
      ? wire('M80 230 V60 H440 V230 H80', I) + res(200, 60, 'R₁') + res(330, 60, 'R₂')
      : wire('M80 230 V60 H180', I) + wire('M180 60 H340', I1) + wire('M180 60 V150 H340 V60', I2) + wire('M340 60 H440 V230 H80', I) + res(260, 60, 'R₁') + res(260, 150, 'R₂');
    sv.innerHTML = body + `<rect x="56" y="130" width="48" height="36" fill="#fff"/><line x1="62" y1="140" x2="98" y2="140" stroke="#cf3f35" stroke-width="4"/><line x1="70" y1="156" x2="90" y2="156" stroke="#2b1a2e" stroke-width="4"/>
     <text x="40" y="152" font-size="15" text-anchor="end" fill="#2b1a2e">${V} V</text><text x="108" y="138" font-size="12" fill="#cf3f35">+</text>
     <g transform="translate(440 150)"><circle r="20" fill="#fff" stroke="#2b1a2e" stroke-width="2"/><text y="6" font-size="17" text-anchor="middle" font-weight="700" fill="#a3195b">A</text></g>
     <text x="466" y="128" font-size="14" fill="#a3195b">${f2(I)} A</text>`;
  };
  rerun = bind(el, ['cV','c1','c2'], {cV:'V', c1:'Ω', c2:'Ω'}, draw);
  el.querySelectorAll('#cm button').forEach(b => b.onclick = () => { mode = b.dataset.m; el.querySelectorAll('#cm button').forEach(x => x.classList.toggle('on', x === b)); rerun(); });
}};

/* 3) العدسات والمرايا */
const optics = {id:'optics', t:'مختبر العدسات والمرايا', ch:[17,18], d:'حرّكي الجسم وغيّري البعد البؤري، وشاهدي مسار الأشعة وموقع الصورة وصفاتها.',
mount(el){
  el.innerHTML = `<div class="lab"><div class="ctl">
   <div class="seg" id="ot"><button data-k="cl" class="on">عدسة محدبة</button><button data-k="dl">عدسة مقعرة</button><button data-k="cm">مرآة مقعرة</button><button data-k="xm">مرآة محدبة</button></div>
   ${rng('of','البعد البؤري (مقداره)',4,16,1,10,'cm')}${rng('od','بعد الجسم',3,45,0.5,25,'cm')}
   ${outs([['oi','بعد الصورة'],['om','التكبير'],['on','صفات الصورة']])}
   <p class="note">\\(\\frac{1}{f}=\\frac{1}{d_o}+\\frac{1}{d_i}\\) و \\(m=-\\frac{d_i}{d_o}\\). البعد البؤري سالب للعدسة المقعرة والمرآة المحدبة.</p></div>
   <div class="stage"><svg viewBox="0 0 640 340" id="osv"></svg></div></div>`;
  const sv = el.querySelector('#osv'); let kind = 'cl'; let rerun;
  const draw = get => {
    const conv = kind === 'cl' || kind === 'cm', mirror = kind[1] === 'm';
    const f = (conv ? 1 : -1) * get('of'), d = get('od'); const s = 6, xp = mirror ? 470 : 340, Y = 170, h = 44;
    const xo = xp - d * s; let out = '';
    out += `<line x1="0" y1="${Y}" x2="640" y2="${Y}" stroke="#b9a3ae" stroke-width="1.5"/>`;
    if(mirror){ const bend = conv ? 1 : -1; out += `<path d="M${xp - bend*16} ${Y-130} Q${xp + bend*16} ${Y} ${xp - bend*16} ${Y+130}" fill="none" stroke="#7a1044" stroke-width="4"/>`; }
    else { out += conv ? `<path d="M${xp} ${Y-130} Q${xp+22} ${Y} ${xp} ${Y+130} Q${xp-22} ${Y} ${xp} ${Y-130}Z" fill="#fdeef4" stroke="#7a1044" stroke-width="2"/>`
                       : `<path d="M${xp-12} ${Y-130} H${xp+12} Q${xp+2} ${Y} ${xp+12} ${Y+130} H${xp-12} Q${xp-2} ${Y} ${xp-12} ${Y-130}Z" fill="#fdeef4" stroke="#7a1044" stroke-width="2"/>`; }
    const F = Math.abs(f) * s;
    [[xp - F,'F'],[mirror ? null : xp + F,'F'],[mirror ? xp - 2*F : xp - 2*F, mirror ? 'C' : '2F']].forEach(([x, l]) => { if(x !== null && x > 4 && x < 636) out += `<circle cx="${x}" cy="${Y}" r="3.5" fill="#2b1a2e"/><text x="${x}" y="${Y+20}" font-size="13" text-anchor="middle">${l}</text>`; });
    out += `<line x1="${xo}" y1="${Y}" x2="${xo}" y2="${Y-h}" stroke="#e3a008" stroke-width="4" marker-end="url(#lah)"/>`;
    if(Math.abs(d - f) < 0.01){
      set(el,'oi','لا نهائي'); set(el,'om','–'); set(el,'on','لا تتكون صورة: الأشعة المنعكسة أو النافذة متوازية');
      sv.innerHTML = arrowDefs + out; return;
    }
    const di = 1 / (1 / f - 1 / d), m = -di / d, real = di > 0;
    const xi = mirror ? xp - di * s : xp + di * s, hi = Math.max(-150, Math.min(150, m * h));
    set(el,'oi', f2(di, 1) + ' cm'); set(el,'om', f2(m, 2) + '×');
    set(el,'on', [real ? 'حقيقية' : 'خيالية', m < 0 ? 'مقلوبة' : 'معتدلة', Math.abs(m) > 1.001 ? 'مكبرة' : Math.abs(m) < 0.999 ? 'مصغرة' : 'بالحجم نفسه'].join('، '));
    const ray = (px, py, col) => { // من رأس الجسم إلى نقطة على المستوى البصري ثم نحو الصورة
      out += `<line x1="${xo}" y1="${Y-h}" x2="${px}" y2="${py}" stroke="${col}" stroke-width="2"/>`;
      let dx = real ? xi - px : px - xi, dy = real ? (Y - hi) - py : py - (Y - hi); const L = Math.hypot(dx, dy) || 1; const k = 700 / L;
      out += `<line x1="${px}" y1="${py}" x2="${px + dx*k}" y2="${py + dy*k}" stroke="${col}" stroke-width="2"/>`;
      if(!real) out += `<line x1="${px}" y1="${py}" x2="${xi}" y2="${Y - hi}" stroke="${col}" stroke-width="1.5" stroke-dasharray="5 4"/>`;
    };
    ray(xp, Y - h, '#cf3f35'); ray(xp, Y, '#16805a');
    out += `<line x1="${xi}" y1="${Y}" x2="${xi}" y2="${Y - hi}" stroke="#a3195b" stroke-width="4" ${real ? '' : 'stroke-dasharray="6 4"'} marker-end="url(#lah)"/>`;
    sv.innerHTML = arrowDefs + out;
  };
  rerun = bind(el, ['of','od'], {of:'cm', od:'cm'}, draw);
  el.querySelectorAll('#ot button').forEach(b => b.onclick = () => { kind = b.dataset.k; el.querySelectorAll('#ot button').forEach(x => x.classList.toggle('on', x === b)); rerun(); });
}};

/* 4) الموجات */
const wave = {id:'wave', t:'مختبر الموجات', ch:[14,15], d:'غيّري التردد وسرعة الموجة والسعة، وشاهدي كيف يتغير الطول الموجي والزمن الدوري.',
mount(el){
  el.innerHTML = `<div class="lab"><div class="ctl">${rng('wf','التردد',0.5,4,0.5,1,'Hz')}${rng('wv','سرعة الموجة',1,8,0.5,4,'m/s')}${rng('wA','السعة',0.2,1,0.1,0.6,'m')}
   ${outs([['wl','الطول الموجي'],['wT','الزمن الدوري']])}
   <p class="note">\\(v=\\lambda f\\): عند ثبات السرعة، زيادة التردد تُقصّر الطول الموجي.</p></div>
   <div class="stage"><svg viewBox="0 0 620 260" id="wsv">${arrowDefs}<g id="wst"></g><path id="wp" fill="none" stroke="#a3195b" stroke-width="3.5"/><circle id="wd" r="7" fill="#e3a008" stroke="#7a1044" stroke-width="2"/></svg></div></div>`;
  let P = {f:1, v:4, A:.6};
  bind(el, ['wf','wv','wA'], {wf:'Hz', wv:'m/s', wA:'m'}, get => {
    P = {f:get('wf'), v:get('wv'), A:get('wA')}; const l = P.v / P.f;
    set(el,'wl', f2(l) + ' m'); set(el,'wT', f2(1 / P.f) + ' s');
    const sx = 60, X0 = 10, Y = 130, lw = l * sx; let g = `<line x1="0" y1="${Y}" x2="620" y2="${Y}" stroke="#e6d0da"/>`;
    for(let m = 0; m <= 10; m++) g += `<text x="${X0 + m*sx}" y="250" font-size="11" text-anchor="middle" fill="#6f5d72">${m}</text>`;
    if(lw < 600) g += `<line x1="${X0}" y1="28" x2="${X0 + lw}" y2="28" stroke="#7a1044" stroke-width="2" marker-end="url(#lah)" marker-start="url(#lah)"/><text x="${X0 + lw/2}" y="20" font-size="15" text-anchor="middle" fill="#7a1044">λ = ${f2(l)} m</text>`;
    el.querySelector('#wst').innerHTML = g;
  });
  const p = el.querySelector('#wp'), dot = el.querySelector('#wd');
  loop(el, ts => { const t = ts / 1000, sx = 60, X0 = 10, Y = 130, k = 2 * Math.PI * P.f / P.v, w = 2 * Math.PI * P.f; let d = '';
    for(let x = 0; x <= 10; x += 0.05){ const y = P.A * Math.sin(k * x - w * t); d += (x ? 'L' : 'M') + (X0 + x * sx).toFixed(1) + ' ' + (Y - y * 90).toFixed(1); }
    p.setAttribute('d', d); dot.setAttribute('cx', X0 + 3 * sx); dot.setAttribute('cy', Y - P.A * Math.sin(k * 3 - w * t) * 90); });
}};

/* 5) الانكسار وقانون سنل */
const snell = {id:'snell', t:'مختبر الانكسار', ch:[18], d:'غيّري معاملَي الانكسار وزاوية السقوط، وشاهدي انكسار الشعاع والانعكاس الكلي الداخلي.',
mount(el){
  el.innerHTML = `<div class="lab"><div class="ctl">${rng('n1','معامل انكسار الوسط الأول n₁',1,2.4,0.01,1.5,'')}${rng('n2','معامل انكسار الوسط الثاني n₂',1,2.4,0.01,1,'')}${rng('t1','زاوية السقوط',0,89,1,30,'°')}
   ${outs([['t2','زاوية الانكسار'],['tc','الزاوية الحرجة'],['ts','الحالة']])}
   <p class="note">\\(n_1\\sin\\theta_1=n_2\\sin\\theta_2\\)؛ معامل انكسار الهواء ≈ 1، والماء 1.33، والزجاج ≈ 1.5، والألماس 2.42.</p></div>
   <div class="stage"><svg viewBox="0 0 400 320" id="ssv"></svg></div></div>`;
  const sv = el.querySelector('#ssv');
  bind(el, ['n1','n2','t1'], {t1:'°'}, get => {
    const n1 = get('n1'), n2 = get('n2'), a = get('t1') * Math.PI / 180, cx = 200, cy = 160, L = 150;
    const s2 = n1 * Math.sin(a) / n2, tir = s2 > 1;
    set(el,'tc', n1 > n2 ? f2(Math.asin(n2 / n1) * 180 / Math.PI, 1) + '°' : 'لا توجد (n₁ ≤ n₂)');
    const shade = n => `rgba(163,25,91,${((n - 1) / 1.4 * .35 + .04).toFixed(2)})`;
    let o = arrowDefs + `<rect x="0" y="0" width="400" height="160" fill="${shade(n1)}"/><rect x="0" y="160" width="400" height="160" fill="${shade(n2)}"/>
      <text x="12" y="24" font-size="14" fill="#7a1044">n₁ = ${n1}</text><text x="12" y="306" font-size="14" fill="#7a1044">n₂ = ${n2}</text>
      <line x1="${cx}" y1="10" x2="${cx}" y2="310" stroke="#6f5d72" stroke-dasharray="5 4"/>
      <line x1="${cx - L*Math.sin(a)}" y1="${cy - L*Math.cos(a)}" x2="${cx}" y2="${cy}" stroke="#e3a008" stroke-width="4" marker-end="url(#lah)"/>`;
    const refl = `<line x1="${cx}" y1="${cy}" x2="${cx + L*Math.sin(a)}" y2="${cy - L*Math.cos(a)}" stroke="#e3a008" stroke-width="${tir ? 4 : 1.5}" opacity="${tir ? 1 : .5}" marker-end="url(#lah)"/>`;
    if(tir){ set(el,'t2','–'); set(el,'ts','انعكاس كلي داخلي'); o += refl; }
    else { const b = Math.asin(s2); set(el,'t2', f2(b * 180 / Math.PI, 1) + '°'); set(el,'ts', n2 > n1 ? 'ينكسر مقتربًا من العمود' : n2 < n1 ? 'ينكسر مبتعدًا عن العمود' : 'لا ينكسر');
      o += refl + `<line x1="${cx}" y1="${cy}" x2="${cx + L*Math.sin(b)}" y2="${cy + L*Math.cos(b)}" stroke="#cf3f35" stroke-width="4" marker-end="url(#lah)"/>`; }
    sv.innerHTML = o;
  });
}};

/* 6) عمر النصف */
const decay = {id:'decay', t:'مختبر عمر النصف', ch:[30], d:'تتبّعي تناقص كتلة عينة مشعة مع الزمن، واكتشفي معنى عمر النصف.',
mount(el){
  el.innerHTML = `<div class="lab"><div class="ctl">${rng('dm','الكتلة الابتدائية',10,200,10,80,'g')}${rng('dh','عمر النصف',1,20,1,6,'يوم')}${rng('dt','الزمن المنقضي',0,60,1,18,'يوم')}
   ${outs([['dn','عدد أعمار النصف'],['dr','الكتلة المتبقية'],['dd','الكتلة المضمحلة']])}
   <p class="note">\\(m=m_0\\left(\\tfrac12\\right)^{t/T_{1/2}}\\)</p></div>
   <div class="stage"><svg viewBox="0 0 560 300" id="dsv">${arrowDefs}</svg></div></div>`;
  const sv = el.querySelector('#dsv');
  bind(el, ['dm','dh','dt'], {dm:'g', dh:'يوم', dt:'يوم'}, get => {
    const m0 = get('dm'), T = get('dh'), t = get('dt'), n = t / T, m = m0 * Math.pow(.5, n);
    set(el,'dn', f2(n, 2)); set(el,'dr', f2(m, 2) + ' g'); set(el,'dd', f2(m0 - m, 2) + ' g');
    const X0 = 50, Y0 = 260, W = 480, H = 220, sx = W / 60, sy = H / m0; let d = '';
    for(let k = 0; k <= 120; k++){ const tt = k / 2; d += (k ? 'L' : 'M') + (X0 + tt*sx).toFixed(1) + ' ' + (Y0 - m0*Math.pow(.5, tt/T)*sy).toFixed(1); }
    let g = `<line x1="${X0}" y1="${Y0}" x2="${X0+W+10}" y2="${Y0}" stroke="#2b1a2e" marker-end="url(#lah)"/><line x1="${X0}" y1="${Y0}" x2="${X0}" y2="${Y0-H-14}" stroke="#2b1a2e" marker-end="url(#lah)"/>
      <text x="${X0+W}" y="${Y0+30}" font-size="12" text-anchor="end">t (يوم)</text><text x="${X0-8}" y="${Y0-H-18}" font-size="12">m (g)</text>`;
    for(let k = 1; k * T <= 60; k++) g += `<line x1="${X0+k*T*sx}" y1="${Y0}" x2="${X0+k*T*sx}" y2="${Y0-m0*Math.pow(.5,k)*sy}" stroke="#e6d0da" stroke-dasharray="3 3"/><text x="${X0+k*T*sx}" y="${Y0+16}" font-size="11" text-anchor="middle" fill="#6f5d72">${k*T}</text>`;
    [1, .5, .25].forEach(r => g += `<text x="${X0-6}" y="${Y0 - m0*r*sy + 4}" font-size="11" text-anchor="end" fill="#6f5d72">${f2(m0*r,1)}</text>`);
    sv.innerHTML = arrowDefs + g + `<path d="${d}" fill="none" stroke="#a3195b" stroke-width="3"/><circle cx="${X0+t*sx}" cy="${Y0-m*sy}" r="7" fill="#e3a008" stroke="#7a1044" stroke-width="2"/>`;
  });
}};

/* 7) محوّل الوحدات والبادئات */
const units = {id:'units', t:'محوّل البادئات والوحدات', ch:[1], d:'حوّلي القيم بين بادئات النظام الدولي (من بيكو إلى تيرا) لتتقني الصيغة العلمية.',
mount(el){
  const P = [['تيرا (T)',12],['جيجا (G)',9],['ميجا (M)',6],['كيلو (k)',3],['— (الوحدة الأساسية)',0],['سنتي (c)',-2],['ملي (m)',-3],['ميكرو (μ)',-6],['نانو (n)',-9],['بيكو (p)',-12]];
  const opt = sel => P.map(([n, e]) => `<option value="${e}" ${e === sel ? 'selected' : ''}>${n}</option>`).join('');
  el.innerHTML = `<div class="card"><div class="conv"><input id="uv" type="number" value="2.5" step="any" style="width:130px" aria-label="القيمة"><select id="uf" aria-label="من">${opt(3)}</select><span>إلى</span><select id="ut" aria-label="إلى">${opt(-3)}</select></div>
   <p style="font-size:22px;margin:16px 0 6px"><b id="ur" style="direction:ltr;display:inline-block"></b></p><p class="note" id="ux"></p>
   <p class="note">مثال: \\(2.5\\,\\text{km}=2.5\\times10^{3}\\,\\text{m}=2.5\\times10^{6}\\,\\text{mm}\\)</p></div>`;
  const run = () => { const v = +el.querySelector('#uv').value, a = +el.querySelector('#uf').value, b = +el.querySelector('#ut').value, e = a - b, r = v * Math.pow(10, e);
    el.querySelector('#ur').textContent = `${v} × 10^${a} = ${f2(r, 6)} × 10^${b}`;
    el.querySelector('#ux').textContent = e === 0 ? 'البادئتان متساويتان.' : `نضرب في 10 مرفوعة للأس ${e} (الفرق بين أسّي البادئتين).`; };
  el.querySelectorAll('input,select').forEach(n => n.addEventListener('input', run)); run();
}};

return [projectile, circuit, optics, wave, snell, decay, units];
})();
