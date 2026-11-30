const $ = s => document.querySelector(s);
const KEY = 'pdm-v2', OLD_KEY = 'mode-masse-v1';
const SHORTCUT = 'Alarmes Prise de masse';
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 1) => Number(n).toLocaleString('fr-FR', { maximumFractionDigits: d });
const num = v => parseFloat(String(v).replace(',', '.')); // clavier iOS français : virgule décimale
const hm = L.fromMin;
// La journée bascule à 6h : se coucher à 3h du matin compte encore pour la veille.
const today = () => L.dayKey(new Date(Date.now() - 6 * 3600e3));
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const dateFr = (k, o = { day: 'numeric', month: 'short' }) => new Date(k + 'T12:00').toLocaleDateString('fr-FR', o);
const unitOf = ex => (ex && ex.unit === 's' ? 's' : 'reps');
const setTxt = (ex, s) => (s ? `${s.reps} ${unitOf(ex)}${ex && ex.w ? ` · ${fmt(s.kg || 0)} kg` : ''}` : '—');
const POSES = [['face', 'Face'], ['profil', 'Profil'], ['dos', 'Dos'], ['face_c', 'Face contracté'], ['profil_c', 'Profil contracté'], ['dos_c', 'Dos contracté']];

let S = load();
let tab = 'today', progTab = 'physique';
let M = { phase: 'brief' };      // séance en cours (non sauvegardée)
let statsEx = null, cmp = { pose: 'face', a: null, b: null };
let warmTimer;

function load() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY));
    if (L.validState(o)) return L.migrate(o);
    const old = JSON.parse(localStorage.getItem(OLD_KEY)); // ancienne version : on convertit sans effacer
    if (old && old.profile && typeof old.profile.weight === 'number') {
      const s = L.fromV1(old, today());
      localStorage.setItem(KEY, JSON.stringify(s));
      return s;
    }
  } catch { /* données illisibles : on repart de zéro */ }
  return null;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('⚠️ Sauvegarde impossible : ' + e.message); } }
const profileIncomplete = () => !S.profile.height || !S.profile.birth || !S.profile.sex;

// ---------- Photos : IndexedDB, uniquement sur le téléphone ----------
const dbp = new Promise((res, rej) => {
  const r = indexedDB.open('prise-de-masse', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('photos');
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
const store = (mode, fn) => dbp.then(db => new Promise((res, rej) => {
  const tx = db.transaction('photos', mode), req = fn(tx.objectStore('photos'));
  tx.oncomplete = () => res(req && req.result);
  tx.onerror = tx.onabort = () => rej(tx.error);
}));
const photoGet = k => store('readonly', s => s.get(k));
const photoPut = (k, b) => store('readwrite', s => s.put(b, k));
const photoDel = k => store('readwrite', s => s.delete(k));
const photoClear = () => store('readwrite', s => s.clear());
const urls = new Map();
async function photoURL(k) {
  if (urls.has(k)) return urls.get(k);
  const b = await photoGet(k).catch(() => null);
  if (!b) return null;
  const u = URL.createObjectURL(b); urls.set(k, u); return u;
}
function forgetURL(k) { if (urls.has(k)) { URL.revokeObjectURL(urls.get(k)); urls.delete(k); } }
async function hydrate(root = document) {
  for (const el of root.querySelectorAll('[data-photo]')) {
    const u = await photoURL(el.dataset.photo);
    if (!u) continue;
    if (el.tagName === 'IMG') el.src = u; else { el.style.backgroundImage = `url("${u}")`; el.classList.add('has'); }
  }
}
function shrink(file) { // 1400 px max, JPEG : ~200 Ko par photo
  return new Promise((res, rej) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      c.toBlob(b => (b ? res(b) : rej(new Error('conversion impossible'))), 'image/jpeg', 0.82);
    };
    img.onerror = () => { URL.revokeObjectURL(u); rej(new Error('image illisible')); };
    img.src = u;
  });
}
const blobToDataURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });

// ---------- Rendu ----------
function render() {
  clearInterval(warmTimer);
  if (!S || profileIncomplete()) { $('#tabs').hidden = true; $('#view').innerHTML = onboarding(); return; }
  $('#tabs').hidden = false;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('#view').innerHTML = VIEWS[tab]();
  if (tab === 'seance' && M.phase === 'warmup' && M.warmEnd) tickWarmup();
  hydrate($('#view'));
}

function ring(v, max, color, label, txt) {
  const r = 38, c = 2 * Math.PI * r, pct = Math.min(1, max ? v / max : 0);
  return `<div><div class="ring"><svg viewBox="0 0 92 92" aria-hidden="true"><circle class="bg" cx="46" cy="46" r="${r}"/>
    <circle class="fg" cx="46" cy="46" r="${r}" stroke="${pct >= 1 ? 'var(--ok)' : color}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct)}"/></svg>
    <b>${txt}</b></div><small>${label}</small></div>`;
}

function onboarding() {
  const p = S ? S.profile : {}, sl = S ? S.sleep : L.defaultSleep({});
  return `<section class="hero"><p class="eyebrow">${S ? 'Nouvelle version' : 'Bienvenue'}</p><h1>Prise de masse</h1>
    <p class="muted">${S ? 'Complète ton profil : tes données existantes sont conservées.' : 'Quelques infos pour calculer ton programme. Tout reste sur ton téléphone.'}</p></section>
  <div class="card"><h2>Ton corps</h2><div class="grid2">
    <label>Poids (kg)<input id="ob-w" type="text" inputmode="decimal" value="${p.weight ? String(p.weight).replace('.', ',') : ''}" placeholder="64,1"></label>
    <label>Taille (cm)<input id="ob-h" type="number" inputmode="numeric" value="${p.height || ''}" placeholder="179"></label>
    <label>Date de naissance<input id="ob-b" type="date" value="${p.birth || ''}"></label>
    <label>Sexe<select id="ob-s"><option value="">—</option><option value="h" ${p.sex === 'h' ? 'selected' : ''}>Homme</option><option value="f" ${p.sex === 'f' ? 'selected' : ''}>Femme</option></select></label></div>
    <p class="muted">Le sexe sert seulement au calcul des calories.</p></div>
  <div class="card"><h2>Ton sommeil actuel</h2><div class="grid2">
    <label>Tu te couches vers<input id="ob-cb" type="time" value="${sl.curBed}"></label>
    <label>Tu te lèves vers<input id="ob-cw" type="time" value="${sl.curWake}"></label></div>
    <label>Réveil visé<input id="ob-gw" type="time" value="${sl.goalWake}"></label>
    <p class="muted">L'appli avance ton réveil petit à petit, sans forcer.</p></div>
  <button class="btn big primary" data-a="start">Calculer mon programme</button>`;
}

function planSheet() {
  const p = S.profile, sl = S.sleep, t = L.dayTimes(p, sl), pt = L.proteinTarget(p), kc = L.kcal(p, today());
  sheet(`<p class="eyebrow">Ton programme</p><h1>Objectifs</h1>
    <ul class="list">
      <li><span>Protéines</span><b>${pt} g / jour</b></li>
      <li><span>Calories (repère)</span><b>≈ ${kc} kcal / jour</b></li>
      <li><span>Repas</span><b>${p.meals} × ~${Math.round(pt / p.meals)} g</b></li>
      <li><span>Eau</span><b>${p.waterGlasses} verres (${fmt(p.waterGlasses * p.glassMl / 1000)} L)</b></li>
      <li><span>Créatine</span><b>${fmt(p.creatineG)} g / jour</b></li>
      <li><span>Prise de poids visée</span><b>+0,2 à +0,4 kg / sem</b></li>
      <li><span>Réveil</span><b>${sl.curWake} → ${sl.goalWake}</b></li>
      <li><span>Durée du plan sommeil</span><b>~${L.daysLeft(sl)} jours</b></li>
    </ul>
    <p class="muted">Séance : 3 exercices par jour, ~20 min, 1 h après ton réveil (${hm(t.session)} pour l'instant). Priorité au haut du corps et à la posture.</p>
    <button class="btn big primary" data-a="close">C'est parti</button>`);
}

// ---------- Aujourd'hui ----------
function todayView() {
  const k = today(), p = S.profile, sl = S.sleep, st = L.dayStats(S, k), plan = L.todayPlan(S, k), t = L.dayTimes(p, sl);
  const d = S.days[k] || { meals: [], extra: 0 }, night = sl.log.find(l => l.date === k);
  const lastW = [...S.weights].sort((a, b) => a.date.localeCompare(b.date)).pop();
  const weighDue = !lastW || L.daysBetween(lastW.date, k) >= 7;
  const lastPh = S.photoSessions.map(x => x.date).sort().pop();
  const photoDue = !lastPh || L.daysBetween(lastPh, k) >= 30;
  const status = plan.done ? (plan.done.skipped ? ['', 'Repos'] : ['ok', 'Faite ✓']) : ['warn', 'À faire'];
  let html = `<header class="top"><p class="eyebrow">${dateFr(k, { weekday: 'long', day: 'numeric', month: 'long' })}</p><h1>Aujourd'hui</h1></header>`;
  if (!night) {
    const now = nowMin(), w = L.wakeAt(sl), wakeGuess = Math.abs(now - w) < 240 ? Math.round(now / 5) * 5 : w;
    html += `<div class="card"><h2>Ta nuit</h2><div class="grid2">
      <label>Couché à<input id="ci-bed" type="time" value="${hm(L.bedAt(sl))}"></label>
      <label>Levé à<input id="ci-wake" type="time" value="${hm(wakeGuess)}"></label></div>
      <button class="btn primary" data-a="checkin">Enregistrer</button></div>`;
  }
  html += `<button class="card" data-a="tab" data-tab="seance"><div class="ex-head"><div><p class="eyebrow">Séance · ${esc(plan.slot.name)}</p>
      <h2 style="margin-top:4px">${plan.exs.map(id => esc(L.exById(S, id)?.name || id)).join(' · ')}</h2></div><span class="tag ${status[0]}">${status[1]}</span></div></button>
  <div class="card"><div class="rings">
    ${ring(st.protein, st.proteinTarget, 'var(--accent)', 'Protéines', `${st.protein} g`)}
    ${ring(st.water, st.waterTarget, '#4fd1e0', 'Eau', `${fmt(st.water * p.glassMl / 1000)} L`)}
    ${ring(night ? L.sleepLen(night.bed, night.wake) : 0, sl.inBed, '#b49cff', 'Sommeil', night ? L.dur(L.sleepLen(night.bed, night.wake)) : '—')}
  </div>
    <div class="row2" style="margin-top:12px"><button class="btn" data-a="water" data-n="-1">− verre</button><button class="btn primary" data-a="water" data-n="1">+ 1 verre</button></div>
    <button class="btn check ${st.creatine ? 'on' : ''}" data-a="creatine">Créatine ${fmt(p.creatineG)} g</button></div>
  <div class="card"><h2>Repas · ${st.protein} / ${st.proteinTarget} g de protéines</h2>
    ${t.meals.map((m, i) => `<button class="btn check ${d.meals[i] ? 'on' : ''}" data-a="meal" data-i="${i}">${hm(m)} · ${i === p.meals - 1 ? 'Collation avant de dormir' : `Repas ${i + 1}`} (~${st.perMeal} g)</button>`).join('')}
    <p class="muted" style="margin-top:12px">Protéines en plus (shaker, snack) : <b>${d.extra} g</b></p>
    <div class="row3"><button class="btn" data-a="extra" data-n="-10">−10 g</button><button class="btn" data-a="extra" data-n="10">+10 g</button><button class="btn" data-a="extra" data-n="25">+25 g</button></div></div>
  <div class="row2"><div class="card stat"><b>${L.streak(S, k)} j</b><span>de séances d'affilée</span></div>
    <div class="card stat"><b>${L.creatineStreak(S, k)} j</b><span>de créatine d'affilée</span></div></div>
  <button class="card banner info" data-a="tab" data-tab="sommeil">🛏️ Ce soir : au lit à ${hm(t.bed)} · réveil ${hm(t.wake)}</button>
  ${weighDue ? '<button class="card banner" data-a="prog" data-p="poids">⚖️ Pesée de la semaine à faire</button>' : ''}
  ${photoDue ? '<button class="card banner" data-a="prog" data-p="physique">📸 Photos du physique à prendre</button>' : ''}`;
  return html;
}

// ---------- Séance ----------
const exOrStub = id => L.exById(S, id) || { id, name: 'Exercice supprimé', tips: '', group: '' };

function seance() {
  const k = today(), plan = L.todayPlan(S, k);
  if (plan.done) return seanceDone(plan);
  const exs = plan.exs.map(exOrStub), key = plan.exs.join();
  if (M.date !== k || M.key !== key) M = { phase: 'brief', date: k, key, nSets: S.profile.sets };
  const head = `<header class="top"><p class="eyebrow">Séance du jour</p><h1>${esc(plan.slot.name)}</h1></header>`;
  const goalOf = ex => { const r = L.record(S, ex.id); return r ? setTxt(ex, { reps: r.reps + 1, kg: r.kg }) : 'Premier essai'; };

  if (M.phase === 'warmup') return `${head}<div class="card"><h2>Échauffement (optionnel)</h2>
    <p class="muted">Cercles de bras et d'épaules, 10 squats, puis une série facile du premier exercice.</p>
    <div class="timer" id="timer">${M.warmEnd ? '' : '3:00'}</div>
    ${M.warmEnd ? '' : '<button class="btn" data-a="warm-start">Lancer 3 min</button>'}</div>
    <button class="btn big primary" data-a="to-input">${M.warmEnd ? 'Je suis prêt' : 'Passer'}</button>`;

  if (M.phase === 'input') return `${head}
    ${M.items.map((it, i) => { const ex = exOrStub(it.exId); return `<div class="card"><p class="eyebrow">Exercice ${i + 1}</p><h2>${esc(ex.name)}</h2>
      <p class="muted">Objectif : ${esc(goalOf(ex))}</p>
      ${it.sets.map((s, j) => `<div class="setrow"><p class="muted">Série ${j + 1}${j ? ' · après ~2 min de repos' : ''}</p>
        ${stepper(i, j, 'reps', s.reps)}<div class="unit">${ex.unit === 's' ? 'secondes' : 'répétitions'}</div>
        ${ex.w ? `${stepper(i, j, 'kg', s.kg)}<div class="unit">kg par haltère</div>` : ''}</div>`).join('')}</div>`; }).join('')}
    <button class="btn big primary" data-a="finish">Terminer la séance</button>
    <button class="btn ghost" data-a="phase" data-p="brief">Retour</button>`;

  const yg = L.groupsOn(S, L.addDays(k, -1));
  return `${head}
    ${exs.some(e => yg.has(e.group)) ? '<div class="card banner">Un de ces muscles a déjà travaillé hier. Change l\'exercice concerné pour qu\'il récupère.</div>' : ''}
    ${exs.map((ex, i) => { const rec = L.record(S, ex.id); return `<div class="card">
      <div class="ex-head"><div><p class="eyebrow">Exercice ${i + 1} · ${L.GROUPS[ex.group] || ''}</p><h2>${esc(ex.name)}</h2></div>
        <button class="btn small" data-a="change" data-i="${i}">Changer</button></div>
      <div class="goal"><div>Record<b>${esc(setTxt(ex, rec))}</b></div><div class="target">Objectif<b>${esc(goalOf(ex))}</b></div></div>
      <details><summary>Comment le faire</summary><p>${esc(ex.tips)}</p></details>${progTip(ex, rec)}</div>`; }).join('')}
    <div class="card"><h2>Séries par exercice</h2><div class="seg">${[1, 2, 3].map(n => `<button class="${n === M.nSets ? 'on' : ''}" data-a="nsets" data-n="${n}">${n}</button>`).join('')}</div>
      <p class="muted">Chaque série jusqu'à l'échec propre : stop quand la technique se dégrade.</p></div>
    <button class="btn big primary" data-a="launch">Commencer la séance</button>
    <button class="btn ghost" data-a="skip">Jour de repos aujourd'hui</button>
    ${S.override && S.override.date === k ? '<button class="btn ghost" data-a="unoverride">Revenir aux exercices prévus</button>' : ''}`;
}

const stepper = (i, j, f, v) => `<div class="stepper"><button data-a="step" data-i="${i}" data-j="${j}" data-f="${f}" data-n="-1" aria-label="moins">−</button>
  <input data-item="${i}" data-set="${j}" data-f="${f}" type="text" inputmode="${f === 'kg' ? 'decimal' : 'numeric'}" value="${String(v).replace('.', ',')}" aria-label="${f === 'kg' ? 'Poids' : 'Répétitions'}">
  <button data-a="step" data-i="${i}" data-j="${j}" data-f="${f}" data-n="1" aria-label="plus">+</button></div>`;

function progTip(ex, best) {
  const pr = L.progression(S, ex, best);
  if (!pr) return '';
  const inCycle = S.cycle.some(c => c.exs.includes(ex.id));
  if (pr.type === 'harder' || pr.type === 'easier') {
    if (!inCycle) return '';
    const to = L.exById(S, pr.to);
    const why = pr.type === 'harder' ? `Plus de ${L.threshold(S, ex)} ${unitOf(ex)} : passe à une variante plus dure pour continuer à prendre du muscle.` : 'Moins de 5 reps : une variante plus facile te fera progresser plus vite.';
    return `<div class="tip">${why}<br><button class="btn link" data-a="adopt" data-from="${esc(ex.id)}" data-to="${esc(to.id)}">Passer à ${esc(to.name)} →</button></div>`;
  }
  return `<div class="tip">${pr.type === 'weight' ? `Plus de ${L.threshold(S, ex)} reps : ajoute ~2 kg et vise 8-15 reps.` : 'Ralentis la descente (3 s) ou ajoute du lest.'}</div>`;
}

function seanceDone(plan) {
  const s = plan.done, next = L.nextSlot(S);
  return `<header class="top"><p class="eyebrow">${esc(plan.slot.name)}</p><h1>${s.skipped ? 'Jour de repos' : 'Séance terminée'}</h1></header>
    ${s.skipped ? '<div class="card"><p>Repos aujourd\'hui. La prochaine séance arrive demain.</p></div>' : s.items.map(it => {
      const ex = exOrStub(it.exId), rec = L.record(S, it.exId);
      return `<div class="card"><h2>${esc(ex.name)}</h2><ul class="list">${it.sets.map((x, j) => `<li><span>Série ${j + 1}</span><b>${esc(setTxt(ex, x))}</b></li>`).join('')}</ul>
        <p class="muted">Record : ${esc(setTxt(ex, rec))}</p>${progTip(ex, L.bestSet(ex, it.sets))}</div>`; }).join('')}
    <div class="card"><p class="eyebrow">Prochaine séance</p><h2 style="margin-top:4px">${esc(next.name)}</h2>
      <p class="muted">${next.exs.map(id => esc(exOrStub(id).name)).join(' · ')}</p></div>
    <button class="btn ghost" data-a="undo">${s.skipped ? 'Annuler le jour de repos' : 'Corriger la saisie'}</button>`;
}

function tickWarmup() {
  const el = $('#timer');
  const upd = () => {
    const left = Math.max(0, Math.round((M.warmEnd - Date.now()) / 1000));
    if (el) { el.textContent = `${Math.floor(left / 60)}:${L.pad(left % 60)}`; el.classList.toggle('end', left === 0); }
    if (!left) clearInterval(warmTimer);
  };
  upd(); warmTimer = setInterval(upd, 250);
}

function changeSheet(i) {
  sheet(`<h1>Changer l'exercice ${+i + 1}</h1><p class="muted">Pour aujourd'hui seulement.</p>
    ${Object.keys(L.GROUPS).map(g => `<h3>${L.GROUPS[g]}</h3>${S.exercises.filter(e => e.group === g).map(e => `<button class="btn" style="text-align:left" data-a="pick" data-i="${i}" data-id="${esc(e.id)}">${esc(e.name)}</button>`).join('')}`).join('')}
    <button class="btn ghost" data-a="close">Annuler</button>`);
}

// ---------- Sommeil ----------
function sommeil() {
  const sl = S.sleep, total = L.totalStages(sl), wake = L.wakeAt(sl), bed = L.bedAt(sl), now = nowMin();
  const toBed = ((bed - now) % 1440 + 1440) % 1440, late = toBed > 720;
  const toWake = ((wake - now) % 1440 + 1440) % 1440;
  const cycles = [6, 5].map(n => wake - n * 90 - 15).filter(m => ((m - now) % 1440 + 1440) % 1440 < toWake);
  const sinceWake = ((now - wake) % 1440 + 1440) % 1440, calm = !late ? toBed <= 90 : true;
  const done = sl.stage >= total;
  const tips = [];
  if (sinceWake <= 180) tips.push('☀️ <b>Maintenant :</b> 10 min de lumière du jour (dehors ou à la fenêtre). C\'est ce qui avance le plus ton horloge.', '⏰ Pas de snooze : lève-toi à la première alarme.');
  tips.push(`☕ Dernier café / énergisant avant <b>${hm(bed - 480)}</b>.`);
  if (calm) tips.push('📱 Écrans OK, mais luminosité au minimum, Night Shift activé, et plutôt une vidéo calme qu\'un jeu compétitif.', '💡 Lumière de la chambre tamisée, pas le plafonnier.', '🥛 Collation protéinée (fromage blanc, skyr, lait) : utile pour la prise de masse.');
  tips.push('📅 Même heure de réveil 7 jours sur 7, week-end compris : c\'est elle qui recale tout.');
  return `<header class="top"><p class="eyebrow">Plan sommeil</p><h1>Sommeil</h1></header>
  <div class="card"><p class="eyebrow">Ce soir</p>
    <div class="row2"><div><p class="muted">Au lit</p><div class="big-time">${hm(bed)}</div></div><div><p class="muted">Réveil</p><div class="big-time">${hm(wake)}</div></div></div>
    <button class="btn primary" data-a="alarms">Programmer mes alarmes</button>
    <button class="btn link" data-a="shortcut-help">Configurer le raccourci (une seule fois)</button></div>
  <div class="card"><h2>Il est ${hm(now)}</h2>
    <p>${late ? `L'heure du lit est passée de <b>${L.dur(1440 - toBed)}</b>.` : `Au lit dans <b>${L.dur(toBed)}</b>.`}</p>
    ${late || toBed <= 180 ? `<p>Si tu te couches maintenant : <b>~${L.dur(Math.max(0, toWake - 15))}</b> de sommeil avant ${hm(wake)}.</p>` : ''}
    ${(late || toBed <= 180) && cycles.length ?`<p class="muted">Pour te réveiller en fin de cycle : couche-toi à ${cycles.map(hm).join(' ou ')}.</p>` : ''}</div>
  <div class="card"><h2>${done ? 'Objectif atteint 🎯' : `Objectif : réveil à ${esc(sl.goalWake)}`}</h2>
    <div class="bar"><i style="width:${total ? (sl.stage / total) * 100 : 100}%"></i></div>
    <p class="muted">${done ? 'Garde ces horaires tous les jours.' : `Étape ${sl.stage + 1} / ${total + 1} · encore ~${L.daysLeft(sl)} jours si tu tiens le rythme.`}</p>
    ${done ? '' : `<p class="muted">Nuits réussies d'affilée : ${sl.ok} / ${sl.stepDays}. Le réveil avance de ${sl.stepMin} min après ${sl.stepDays} réveils à l'heure (30 min de retard max). Raté ? On garde le même horaire, sans pénalité.</p>`}</div>
  <div class="card"><h2>Conseils du moment</h2><ul class="list">${tips.map(t => `<li><span>${t}</span></li>`).join('')}</ul></div>
  <div class="card"><h2>Dernières nuits</h2>${sl.log.length ? `<ul class="list">${sl.log.slice(-7).reverse().map(l => `<li><span>${dateFr(l.date)} · ${l.bed} → ${l.wake}</span>
    <b>${L.dur(L.sleepLen(l.bed, l.wake))} <span class="tag ${l.success ? 'ok' : 'warn'}">${l.success ? '✓' : 'raté'}</span></b></li>`).join('')}</ul>` : '<p class="muted">Note ta nuit chaque matin sur l\'écran Aujourd\'hui.</p>'}</div>
  <div class="card"><h2>Réglages du plan</h2><div class="grid2">
    <label>Coucher de départ<input data-sl="curBed" type="time" value="${sl.curBed}"></label>
    <label>Réveil de départ<input data-sl="curWake" type="time" value="${sl.curWake}"></label>
    <label>Réveil visé<input data-sl="goalWake" type="time" value="${sl.goalWake}"></label>
    <label>Temps au lit<select data-sl="inBed" data-num>${[450, 480, 510, 540].map(v => `<option value="${v}" ${v === sl.inBed ? 'selected' : ''}>${L.dur(v)}</option>`).join('')}</select></label>
    <label>Avance par étape<select data-sl="stepMin" data-num>${[15, 20, 30].map(v => `<option value="${v}" ${v === sl.stepMin ? 'selected' : ''}>${v} min</option>`).join('')}</select></label>
    <label>Nuits par étape<select data-sl="stepDays" data-num>${[1, 2, 3].map(v => `<option value="${v}" ${v === sl.stepDays ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
    <button class="btn ghost" data-a="sleep-restart">Recommencer le plan</button></div>`;
}

function shortcutHelp() {
  sheet(`<h1>Raccourci « alarmes »</h1>
    <p class="muted">À faire une seule fois. Ensuite, le bouton « Programmer mes alarmes » règle ton réveil et ton alarme « Au lit » d'un tap.</p>
    <ol class="steps">
      <li>Ouvre l'app <b>Raccourcis</b> → <b>+</b> (nouveau raccourci).</li>
      <li>Renomme-le exactement : <b>${SHORTCUT}</b></li>
      <li>Ajoute l'action <b>Diviser le texte</b> : texte = <i>Entrée du raccourci</i>, séparateur = <i>Personnalisé</i> → tape <b>;</b></li>
      <li>Ajoute <b>Obtenir l'élément de la liste</b> → <i>Premier élément</i>.</li>
      <li>Ajoute <b>Créer une alarme</b> : heure = <i>Élément de la liste</i>, libellé « Réveil ».</li>
      <li>Ajoute encore <b>Obtenir l'élément de la liste</b> : touche la liste et choisis <i>Texte divisé</i>, puis <i>Dernier élément</i>.</li>
      <li>Ajoute <b>Créer une alarme</b> : heure = ce dernier élément, libellé « Au lit ».</li>
      <li>Reviens ici et touche « Programmer mes alarmes ». Autorise l'accès la première fois.</li>
    </ol>
    <p class="muted">Chaque appui crée de nouvelles alarmes : supprime de temps en temps les anciennes dans l'app Horloge.</p>
    <button class="btn primary" data-a="close">OK</button>`);
}

// ---------- Progrès ----------
function chart(pts, label) {
  if (pts.length < 2) return '<p class="muted">Le graphique apparaît dès 2 entrées.</p>';
  const W = 320, H = 150, P = 26, ys = pts.map(p => p.y);
  let lo = Math.min(...ys), hi = Math.max(...ys); if (lo === hi) { lo -= 1; hi += 1; }
  const t0 = Date.parse(pts[0].x), span = Date.parse(pts[pts.length - 1].x) - t0 || 1;
  const X = p => P + ((Date.parse(p.x) - t0) / span) * (W - 2 * P), Y = p => H - P - ((p.y - lo) / (hi - lo)) * (H - 2 * P);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p).toFixed(1)},${Y(p).toFixed(1)}`).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
    <line x1="${P}" x2="${W - P}" y1="${H - P}" y2="${H - P}" stroke="#272d36"/>
    <text x="0" y="${P}" class="ax">${fmt(hi)}</text><text x="0" y="${H - P}" class="ax">${fmt(lo)}</text>
    <path d="${d}" fill="none" stroke="#6ea8ff" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.map(p => `<circle cx="${X(p).toFixed(1)}" cy="${Y(p).toFixed(1)}" r="3" fill="#6ea8ff"/>`).join('')}
    <text x="${P}" y="${H - 6}" class="ax">${dateFr(pts[0].x)}</text><text x="${W - P}" y="${H - 6}" class="ax" text-anchor="end">${dateFr(pts[pts.length - 1].x)}</text></svg>`;
}

function progres() {
  const segs = [['physique', 'Physique'], ['poids', 'Poids'], ['records', 'Records']];
  return `<header class="top"><h1>Progrès</h1></header>
    <div class="seg">${segs.map(([k, l]) => `<button class="${k === progTab ? 'on' : ''}" data-a="prog" data-p="${k}">${l}</button>`).join('')}</div>
    ${{ physique, poids, records }[progTab]()}`;
}

function physique() {
  const ps = [...S.photoSessions].sort((a, b) => a.date.localeCompare(b.date)), k = today();
  const withPose = ps.filter(x => x.poses[cmp.pose]);
  if (!withPose.some(x => x.id === cmp.a)) cmp.a = withPose[0]?.id || null;
  if (!withPose.some(x => x.id === cmp.b)) cmp.b = withPose[withPose.length - 1]?.id || null;
  const A = ps.find(x => x.id === cmp.a), B = ps.find(x => x.id === cmp.b);
  const last = ps[ps.length - 1], due = !last || L.daysBetween(last.date, k) >= 30;
  const opt = sel => withPose.map(x => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''}>${dateFr(x.date)} · ${fmt(x.kg)} kg</option>`).join('');
  return `${due ? `<div class="card banner">📸 ${last ? `Dernières photos il y a ${L.daysBetween(last.date, k)} jours.` : 'Prends tes photos de départ.'}</div>` : `<p class="muted">Prochaines photos dans ${30 - L.daysBetween(last.date, k)} jours.</p>`}
    <button class="btn primary" data-a="photo-new">Nouvelle séance photo</button>
    <p class="muted" style="margin:10px 0 14px">Même pièce, même lumière, téléphone à la même hauteur et distance, le matin à jeun. Les photos restent uniquement sur ce téléphone.</p>
    ${A && B ? `<div class="card"><h2>Avant / maintenant</h2>
      <label>Pose<select id="cmp-pose">${POSES.map(([id, l]) => `<option value="${id}" ${id === cmp.pose ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <div class="grid2"><label>Avant<select id="cmp-a">${opt(cmp.a)}</select></label><label>Maintenant<select id="cmp-b">${opt(cmp.b)}</select></label></div>
      <div class="compare" id="cmp" style="--x:50%"><img alt="Avant" data-photo="${A.id}:${cmp.pose}"><img class="after" alt="Maintenant" data-photo="${B.id}:${cmp.pose}">
        <div class="line"></div><span class="lbl l">${dateFr(A.date)} · ${fmt(A.kg)} kg</span><span class="lbl r">${dateFr(B.date)} · ${fmt(B.kg)} kg</span></div>
      <input type="range" id="cmp-x" min="0" max="100" value="50" aria-label="Curseur avant / maintenant"></div>`
      : ps.length ? `<div class="card"><label>Pose<select id="cmp-pose">${POSES.map(([id, l]) => `<option value="${id}" ${id === cmp.pose ? 'selected' : ''}>${l}</option>`).join('')}</select></label><p class="muted">La comparaison apparaît dès qu'une pose existe dans au moins une séance.</p></div>` : ''}
    ${ps.length ? `<div class="card"><h2>Séances photo</h2><ul class="list">${ps.slice().reverse().map(x => `<li><span>${dateFr(x.date, { day: 'numeric', month: 'long', year: 'numeric' })} · ${fmt(x.kg)} kg · ${Object.keys(x.poses).length}/6</span>
      <button class="btn small" data-a="photo-open" data-id="${x.id}">Ouvrir</button></li>`).join('')}</ul></div>` : ''}`;
}

function photoSheet(id) {
  const x = S.photoSessions.find(p => p.id === id);
  if (!x) return closeSheet();
  sheet(`<h1>Photos du ${dateFr(x.date, { day: 'numeric', month: 'long' })}</h1><p class="muted">${fmt(x.kg)} kg · touche une case pour ajouter ou remplacer.</p>
    <div class="photos">${POSES.map(([pose, l]) => `<label class="slot" data-photo="${x.id}:${pose}"><span>${l}</span>
      <input type="file" accept="image/*" hidden data-sid="${x.id}" data-pose="${pose}"></label>`).join('')}</div>
    <button class="btn primary" data-a="close">Terminé</button>
    <button class="btn ghost" data-a="photo-del" data-id="${x.id}" style="color:var(--bad)">Supprimer cette séance</button>`);
  hydrate($('#sheet'));
}

function poids() {
  const w = [...S.weights].sort((a, b) => a.date.localeCompare(b.date)), k = today();
  const rate = L.weightRate(w), v = L.weightVerdict(rate, L.daysBetween(S.profile.start || w[0]?.date || k, k));
  return `<div class="card"><h2>Poids de corps</h2>
    <div class="row-input"><input id="wkg" type="text" inputmode="decimal" value="${w.length ? String(w[w.length - 1].kg).replace('.', ',') : ''}" aria-label="Poids en kg"><button class="btn primary" data-a="weigh">Enregistrer</button></div>
    ${chart(w.map(x => ({ x: x.date, y: x.kg })), 'Courbe de poids')}
    <p class="verdict ${v.level}">${rate !== null ? `${rate >= 0 ? '+' : ''}${fmt(rate, 2)} kg/sem · ` : ''}${v.text}</p>
    <p class="muted">Cible : +0,2 à +0,4 kg par semaine. Repère calories : ≈ ${L.kcal(S.profile, k)} kcal/jour. Pèse-toi le matin à jeun.</p>
    <ul class="list">${w.slice(-5).reverse().map(x => `<li><span>${dateFr(x.date, { day: 'numeric', month: 'long' })}</span><b>${fmt(x.kg)} kg</b></li>`).join('')}</ul></div>`;
}

function records() {
  const done = S.sessions.filter(s => !s.skipped);
  const ids = new Set(done.flatMap(s => s.items.map(i => i.exId)));
  const used = S.exercises.filter(e => ids.has(e.id));
  if (!used.some(e => e.id === statsEx)) statsEx = used[0]?.id || null;
  const ex = L.exById(S, statsEx);
  const hist = done.map(s => ({ date: s.date, it: s.items.find(i => i.exId === statsEx) })).filter(x => x.it).sort((a, b) => a.date.localeCompare(b.date));
  const score = it => { const b = L.bestSet(ex, it.sets); return ex.w ? Math.round((b.kg || 0) * (1 + b.reps / 30) * 10) / 10 : b.reps; };
  if (!used.length) return '<div class="card"><p class="muted">Fais ta première séance pour établir tes records.</p></div>';
  return `<div class="card"><h2>Records</h2><ul class="list">${used.map(e => `<li><span>${esc(e.name)}</span><b>${esc(setTxt(e, L.record(S, e.id)))}</b></li>`).join('')}</ul></div>
    <div class="card"><h2>Progression</h2>
      <select id="statsEx" aria-label="Exercice">${used.map(e => `<option value="${esc(e.id)}" ${e.id === statsEx ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select>
      ${chart(hist.map(h => ({ x: h.date, y: score(h.it) })), 'Progression')}
      <p class="muted">${ex.w ? 'Force estimée (kg) : monte si tu fais plus de reps ou plus lourd.' : `Meilleure série (${unitOf(ex)}).`}</p>
      <ul class="list">${hist.slice(-8).reverse().map(h => `<li><span>${dateFr(h.date)}</span><b>${h.it.sets.map(x => esc(setTxt(ex, x))).join(' / ')}</b></li>`).join('')}</ul></div>`;
}

// ---------- Réglages ----------
const field = (label, p, type = 'number', extra = '') => `<label>${label}<input data-p="${p}" type="${type}" value="${esc(S.profile[p] ?? '')}" ${extra}></label>`;
const exOptions = sel => Object.keys(L.GROUPS).map(g => `<optgroup label="${L.GROUPS[g]}">${S.exercises.filter(e => e.group === g)
  .map(e => `<option value="${esc(e.id)}" ${e.id === sel ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</optgroup>`).join('');

function reglages() {
  const p = S.profile, days = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  return `<header class="top"><h1>Réglages</h1></header>
  <div class="card"><h2>Rappels dans le Calendrier</h2>
    <p class="muted">Séance, repas, eau, coucher, pesée et photos, calés sur ton plan sommeil. À regénérer si tu changes tes horaires (supprime d'abord l'ancien calendrier).</p>
    <button class="btn primary" data-a="ics">Générer les rappels (.ics)</button>
    <button class="btn link" data-a="shortcut-help">Raccourci pour les alarmes</button></div>
  <div class="card"><h2>Profil</h2><p class="muted">Poids actuel : ${fmt(p.weight)} kg (mis à jour à chaque pesée)</p><div class="grid2">
    ${field('Taille (cm)', 'height', 'number', 'min="120" max="230"')}
    <label>Sexe<select data-p="sex"><option value="h" ${p.sex === 'h' ? 'selected' : ''}>Homme</option><option value="f" ${p.sex === 'f' ? 'selected' : ''}>Femme</option></select></label></div>
    ${field('Date de naissance', 'birth', 'date')}</div>
  <div class="card"><h2>Nutrition</h2><div class="grid2">
    ${field('Protéines (g/kg)', 'proteinPerKg', 'text', 'data-num min="1.2" max="2.5" inputmode="decimal"')}${field('Repas par jour', 'meals', 'number', 'min="2" max="7" step="1"')}
    ${field('Surplus (kcal)', 'surplus', 'number', 'min="0" max="800" step="50"')}${field('Créatine (g)', 'creatineG', 'text', 'data-num min="1" max="20" inputmode="decimal"')}</div>
    <p class="muted">${L.proteinTarget(p)} g de protéines · ≈ ${L.kcal(p, today())} kcal par jour</p></div>
  <div class="card"><h2>Eau</h2><div class="grid2">
    ${field('Objectif (verres)', 'waterGlasses', 'number', 'min="1" max="30" step="1"')}${field('Verre (ml)', 'glassMl', 'number', 'min="100" max="1000" step="10"')}</div>
    ${field('Rappel toutes les (heures)', 'waterEvery', 'text', 'data-num min="0.5" max="6" inputmode="decimal"')}</div>
  <div class="card"><h2>Séance</h2><div class="grid2">
    ${field('Délai après réveil (min)', 'sessionOffset', 'number', 'min="0" max="600" step="15"')}${field('Séries par défaut', 'sets', 'number', 'min="1" max="3" step="1"')}
    ${field('Variante plus dure au-delà de (reps)', 'progThreshold', 'number', 'min="8" max="40" step="1"')}
    <label>Jour de pesée<select data-p="weighDay" data-num>${days.map((d, i) => `<option value="${i}" ${i === p.weighDay ? 'selected' : ''}>${d}</option>`).join('')}</select></label></div></div>
  <div class="card"><h2>Cycle de 7 jours</h2><p class="muted">Prochaine séance : jour ${L.slotIdx(S) + 1}</p>
    ${S.cycle.map((c, i) => `<h3 class="muted" style="margin:14px 0 6px">J${i + 1} · ${esc(c.name)}</h3>${c.exs.map((id, j) => `<select data-slot="${i}" data-j="${j}" style="margin-bottom:6px" aria-label="J${i + 1} exercice ${j + 1}">${exOptions(id)}</select>`).join('')}`).join('')}</div>
  <div class="card"><h2>Exercices</h2>
    <ul class="list">${S.exercises.map(e => `<li><span>${esc(e.name)} <span class="muted">· ${L.GROUPS[e.group] || ''}</span></span><button class="btn small" data-a="edit" data-id="${esc(e.id)}">Modifier</button></li>`).join('')}</ul>
    <button class="btn" data-a="edit">Ajouter un exercice</button></div>
  <div class="card"><h2>Sauvegarde</h2><p class="muted">Rien ne quitte ton téléphone. Exporte chaque semaine dans Fichiers / iCloud Drive (photos incluses).</p>
    <button class="btn" data-a="export">Exporter</button>
    <label class="btn" style="text-align:center;color:var(--text);font-size:17px">Importer une sauvegarde<input id="importFile" type="file" accept="application/json,.json" hidden></label>
    <button class="btn ghost" data-a="plan">Revoir mes objectifs</button>
    <button class="btn ghost" data-a="reset" style="color:var(--bad)">Tout effacer</button></div>`;
}

function editSheet(id) {
  const e = L.exById(S, id) || { id: '', name: '', group: 'push', tips: '', w: false, unit: '', next: '', easier: '' };
  sheet(`<h1>${id ? 'Modifier' : 'Nouvel exercice'}</h1>
    <label>Nom<input id="ed-name" value="${esc(e.name)}"></label>
    <label>Groupe<select id="ed-group">${Object.entries(L.GROUPS).map(([k, v]) => `<option value="${k}" ${k === e.group ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label>Comment le faire<textarea id="ed-tips">${esc(e.tips)}</textarea></label>
    <label class="inline"><input id="ed-w" type="checkbox" ${e.w ? 'checked' : ''}> Avec poids (haltères / lest)</label>
    <label class="inline"><input id="ed-s" type="checkbox" ${e.unit === 's' ? 'checked' : ''}> Mesuré en secondes</label>
    <label>Variante plus dure<select id="ed-next"><option value="">Aucune</option>${exOptions(e.next)}</select></label>
    <label>Variante plus facile<select id="ed-easier"><option value="">Aucune</option>${exOptions(e.easier)}</select></label>
    <button class="btn primary" data-a="ed-save" data-id="${esc(e.id)}">Enregistrer</button>
    ${id ? `<button class="btn ghost" data-a="ed-del" data-id="${esc(e.id)}" style="color:var(--bad)">Supprimer</button>` : ''}
    <button class="btn ghost" data-a="close">Annuler</button>`);
}

const VIEWS = { today: todayView, seance, sommeil, progres, reglages };

// ---------- Utilitaires UI ----------
function sheet(html) { $('#sheet').innerHTML = `<div class="sheet-box">${html}</div>`; $('#sheet').hidden = false; }
function closeSheet() { $('#sheet').hidden = true; render(); }
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3000); }

async function giveFile(name, type, text) {
  const file = new File([text], name, { type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

function withGoals(fn) {
  const k = today(), b = L.dayStats(S, k);
  fn(L.day(S, k));
  const a = L.dayStats(S, k);
  save();
  if (b.protein < b.proteinTarget && a.protein >= a.proteinTarget) toast('Objectif protéines atteint ✓');
  else if (b.water < b.waterTarget && a.water >= a.waterTarget) toast('Objectif eau atteint ✓');
  render();
}

// ---------- Actions ----------
const A = {
  tab: b => { tab = b.dataset.tab; scrollTo(0, 0); render(); },
  prog: b => { tab = 'progres'; progTab = b.dataset.p; scrollTo(0, 0); render(); },
  close: closeSheet,
  start: () => {
    const w = num($('#ob-w').value), h = parseInt($('#ob-h').value, 10), birth = $('#ob-b').value, sex = $('#ob-s').value;
    const curBed = $('#ob-cb').value, curWake = $('#ob-cw').value, goalWake = $('#ob-gw').value;
    if (!(w >= 30 && w <= 250)) return toast('Entre ton poids en kg.');
    if (!(h >= 120 && h <= 230)) return toast('Entre ta taille en cm.');
    if (!birth || L.age(birth, today()) < 12) return toast('Entre ta date de naissance.');
    if (!sex) return toast('Choisis ton sexe (pour les calories).');
    if (!curBed || !curWake || !goalWake) return toast('Remplis les horaires de sommeil.');
    if (L.toMin(goalWake) > L.toMin(curWake)) return toast('Le réveil visé doit être plus tôt que ton réveil actuel.');
    if (!S) S = L.defaultState({ weight: w, height: h, birth, sex, curBed, curWake, goalWake }, today());
    else {
      Object.assign(S.profile, { height: h, birth, sex, waterGlasses: Math.round(w * 35 / 250) });
      if (w !== S.profile.weight) A.weighValue(w);
      Object.assign(S.sleep, { curBed, curWake, goalWake, stage: 0, ok: 0 });
    }
    save(); navigator.storage?.persist?.(); render(); planSheet();
  },
  plan: planSheet,
  checkin: () => {
    const bed = $('#ci-bed').value, wake = $('#ci-wake').value;
    if (!bed || !wake) return toast('Indique tes heures.');
    const r = L.checkIn(S.sleep, today(), bed, wake);
    save(); render();
    if (!r) return;
    toast(r.advanced ? `Bravo : réveil avancé à ${hm(L.wakeAt(S.sleep))} dès demain.` : r.success ? `Nuit validée (${S.sleep.ok}/${S.sleep.stepDays}).` : 'Pas grave : on garde le même horaire.');
  },
  water: b => withGoals(d => { d.water = Math.max(0, d.water + +b.dataset.n); }),
  extra: b => withGoals(d => { d.extra = Math.max(0, d.extra + +b.dataset.n); }),
  meal: b => withGoals(d => { d.meals[+b.dataset.i] = !d.meals[+b.dataset.i]; }),
  creatine: () => withGoals(d => { d.creatine = !d.creatine; }),
  nsets: b => { M.nSets = +b.dataset.n; render(); },
  launch: () => { M.phase = 'warmup'; M.warmEnd = null; render(); scrollTo(0, 0); },
  'warm-start': () => { M.warmEnd = Date.now() + 180000; render(); },
  phase: b => { M.phase = b.dataset.p; render(); },
  'to-input': () => {
    M.items = M.key.split(',').map(id => {
      const ex = exOrStub(id), rec = L.record(S, id);
      const lastKg = [...S.sessions].reverse().flatMap(s => s.items).find(i => i.exId === id)?.sets[0]?.kg ?? 0;
      const reps = rec ? rec.reps : ex.unit === 's' ? 30 : 10;
      return { exId: id, sets: Array.from({ length: M.nSets }, () => ({ reps, ...(ex.w ? { kg: rec?.kg ?? lastKg } : {}) })) };
    });
    M.phase = 'input'; render(); scrollTo(0, 0);
  },
  step: b => {
    const s = M.items[+b.dataset.i].sets[+b.dataset.j], f = b.dataset.f;
    s[f] = Math.max(0, Math.round(((s[f] || 0) + +b.dataset.n) * 2) / 2);
    const inp = document.querySelector(`input[data-item="${b.dataset.i}"][data-set="${b.dataset.j}"][data-f="${f}"]`);
    if (inp) inp.value = String(s[f]).replace('.', ',');
  },
  finish: () => {
    const items = M.items.map(it => ({ exId: it.exId, sets: it.sets.map(s => ({ reps: Math.round(s.reps), ...(exOrStub(it.exId).w ? { kg: Math.max(0, +s.kg || 0) } : {}) })) }));
    if (items.some(it => it.sets.some(s => !(s.reps > 0)))) return toast('Entre un nombre de reps supérieur à 0 pour chaque série.');
    const res = L.completeSession(S, today(), items);
    save(); M = { phase: 'brief' }; scrollTo(0, 0); render();
    sheet(`<p class="eyebrow">Bien joué</p><h1>Séance terminée</h1><ul class="list">${res.map(r => { const ex = exOrStub(r.exId); return `<li><span>${esc(ex.name)}<br><span class="muted">${esc(setTxt(ex, r.best))}</span></span>
      ${r.isRecord ? '<span class="tag ok">Nouveau record</span>' : r.first ? '<span class="tag">Premier record</span>' : ''}</li>`; }).join('')}</ul>
      <button class="btn primary" data-a="close">OK</button>`);
  },
  skip: () => { if (!confirm('Faire de demain la prochaine séance ? Aujourd\'hui devient un jour de repos.')) return; L.skipSession(S, today()); save(); render(); },
  undo: () => { if (!confirm('Effacer la séance du jour pour la refaire ?')) return; L.undoToday(S, today()); save(); M = { phase: 'brief' }; render(); },
  change: b => changeSheet(b.dataset.i),
  unoverride: () => { S.override = null; save(); render(); },
  pick: b => {
    const ex = L.exById(S, b.dataset.id), k = today(), yg = L.groupsOn(S, L.addDays(k, -1));
    if (yg.has(ex.group) && !confirm(`« ${L.GROUPS[ex.group]} » a déjà travaillé hier : ces muscles n'ont pas récupéré. Continuer quand même ?`)) return;
    const exs = [...L.todayPlan(S, k).exs]; exs[+b.dataset.i] = ex.id;
    S.override = { date: k, exs }; save(); closeSheet();
  },
  adopt: b => { const to = L.exById(S, b.dataset.to); L.adopt(S, b.dataset.from, to.id); save(); render(); toast(`${to.name} est maintenant dans ton cycle`); },
  weighValue: kg => {
    const k = today();
    S.weights = S.weights.filter(w => w.date !== k).concat({ date: k, kg });
    S.profile.weight = [...S.weights].sort((a, b) => a.date.localeCompare(b.date)).pop().kg;
  },
  weigh: () => {
    const kg = num($('#wkg').value);
    if (!(kg >= 30 && kg <= 300)) return toast('Poids invalide.');
    A.weighValue(kg); save(); render(); toast('Pesée enregistrée');
  },
  alarms: () => {
    const sl = S.sleep;
    location.href = `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT)}&input=text&text=${encodeURIComponent(`${hm(L.wakeAt(sl))};${hm(L.bedAt(sl))}`)}`;
  },
  'shortcut-help': shortcutHelp,
  'sleep-restart': () => { if (!confirm('Repartir de l\'étape 1 du plan sommeil ?')) return; S.sleep.stage = 0; S.sleep.ok = 0; save(); render(); },
  'photo-new': () => {
    const k = today(), ex = S.photoSessions.find(p => p.date === k);
    if (ex) return photoSheet(ex.id);
    const x = { id: 'p' + Date.now(), date: k, kg: S.profile.weight, poses: {} };
    S.photoSessions.push(x); save(); cmp.a = cmp.b = null; photoSheet(x.id);
  },
  'photo-open': b => photoSheet(b.dataset.id),
  'photo-del': async b => {
    if (!confirm('Supprimer définitivement ces photos ?')) return;
    const id = b.dataset.id;
    for (const [pose] of POSES) { forgetURL(`${id}:${pose}`); await photoDel(`${id}:${pose}`).catch(() => {}); }
    S.photoSessions = S.photoSessions.filter(p => p.id !== id); save(); closeSheet();
  },
  ics: () => giveFile('prise-de-masse-rappels.ics', 'text/calendar', L.buildIcs(S, today())),
  export: async () => {
    const photos = {};
    for (const x of S.photoSessions) for (const pose of Object.keys(x.poses)) {
      const b = await photoGet(`${x.id}:${pose}`).catch(() => null);
      if (b) photos[`${x.id}:${pose}`] = await blobToDataURL(b);
    }
    giveFile(`prise-de-masse-sauvegarde-${today()}.json`, 'application/json', JSON.stringify({ app: 'prise-de-masse', state: S, photos }));
  },
  reset: async () => {
    if (!confirm('Effacer TOUTES tes données et photos ? (exporte une sauvegarde avant)')) return;
    if (!confirm('Vraiment ? C\'est définitif.')) return;
    localStorage.removeItem(KEY); localStorage.removeItem(OLD_KEY);
    await photoClear().catch(() => {}); urls.forEach(u => URL.revokeObjectURL(u)); urls.clear();
    S = null; tab = 'today'; render();
  },
  edit: b => editSheet(b.dataset.id),
  'ed-save': b => {
    const name = $('#ed-name').value.trim();
    if (!name) return toast('Donne un nom à l\'exercice.');
    const e = L.exById(S, b.dataset.id) || { id: 'x' + Date.now() };
    const pickV = sel => ($(sel).value && $(sel).value !== e.id ? $(sel).value : undefined);
    Object.assign(e, { name, group: $('#ed-group').value, tips: $('#ed-tips').value.trim(), w: $('#ed-w').checked,
      unit: $('#ed-s').checked ? 's' : undefined, next: pickV('#ed-next'), easier: pickV('#ed-easier') });
    if (!b.dataset.id) S.exercises.push(e);
    save(); closeSheet(); toast('Exercice enregistré');
  },
  'ed-del': b => {
    const id = b.dataset.id;
    if (S.cycle.some(c => c.exs.includes(id))) return toast('Cet exercice est dans ton cycle : remplace-le d\'abord.');
    if (!confirm('Supprimer cet exercice ? Son historique reste dans tes séances.')) return;
    S.exercises = S.exercises.filter(e => e.id !== id);
    S.exercises.forEach(e => { if (e.next === id) delete e.next; if (e.easier === id) delete e.easier; });
    if (S.override?.exs.includes(id)) S.override = null;
    save(); closeSheet();
  }
};

document.addEventListener('click', e => {
  if (e.target.id === 'sheet') return closeSheet();
  const b = e.target.closest('[data-a]');
  if (b && A[b.dataset.a]) A[b.dataset.a](b);
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.item != null && M.items) M.items[+t.dataset.item].sets[+t.dataset.set][t.dataset.f] = num(t.value) || 0;
  if (t.id === 'cmp-x') $('#cmp').style.setProperty('--x', t.value + '%');
});

document.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.p || t.dataset.sl) {
    const isNum = t.type === 'number' || 'num' in t.dataset;
    let v = isNum ? num(t.value) : t.value;
    if (isNum && (!Number.isFinite(v) || v < 0 || (t.min && v < +t.min) || (t.max && v > +t.max))) { toast('Valeur invalide'); return render(); }
    if (!isNum && !v) return render();
    if (['meals', 'sets', 'waterGlasses', 'progThreshold', 'height', 'sessionOffset'].includes(t.dataset.p)) v = Math.round(v);
    if (t.dataset.p) S.profile[t.dataset.p] = v;
    else {
      const next = { ...S.sleep, [t.dataset.sl]: v };
      if (L.toMin(next.goalWake) > L.toMin(next.curWake)) { toast('Le réveil visé doit être plus tôt que le réveil de départ.'); return render(); }
      S.sleep[t.dataset.sl] = v;
    }
    save(); render();
  } else if (t.dataset.slot != null) { S.cycle[+t.dataset.slot].exs[+t.dataset.j] = t.value; save(); }
  else if (t.id === 'statsEx') { statsEx = t.value; render(); }
  else if (t.id === 'cmp-pose') { cmp.pose = t.value; render(); }
  else if (t.id === 'cmp-a') { cmp.a = t.value; render(); }
  else if (t.id === 'cmp-b') { cmp.b = t.value; render(); }
  else if (t.dataset.pose && t.files[0]) {
    const sid = t.dataset.sid, pose = t.dataset.pose, k = `${sid}:${pose}`;
    try {
      await photoPut(k, await shrink(t.files[0]));
      forgetURL(k);
      S.photoSessions.find(p => p.id === sid).poses[pose] = true; save();
      photoSheet(sid);
    } catch (err) { toast('⚠️ Photo non enregistrée : ' + err.message); }
  } else if (t.id === 'importFile') importFile(t.files[0]);
});

async function importFile(f) {
  if (!f) return;
  try {
    const o = JSON.parse(await f.text());
    let st = o && o.state ? o.state : o;
    if (st && !st.v && st.profile && typeof st.profile.weight === 'number') st = L.fromV1(st, today()); // sauvegarde v1
    if (!L.validState(st)) throw new Error('fichier non reconnu');
    if (!confirm('Remplacer toutes tes données actuelles par cette sauvegarde ?')) return;
    await photoClear(); urls.forEach(u => URL.revokeObjectURL(u)); urls.clear();
    for (const [k, data] of Object.entries(o.photos || {})) {
      if (typeof data === 'string' && data.startsWith('data:image/')) await photoPut(k, await (await fetch(data)).blob());
    }
    S = L.migrate(st); save(); M = { phase: 'brief' }; render(); toast('Sauvegarde importée');
  } catch (e) { toast('⚠️ Import impossible : ' + e.message); }
}

// Nouvelle journée / heure qui change pendant que l'appli est en arrière-plan
document.addEventListener('visibilitychange', () => { if (!document.hidden && $('#sheet').hidden) render(); });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
render();
