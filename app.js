const $ = s => document.querySelector(s);
const KEY = 'mode-masse-v1';
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 1) => Number(n).toLocaleString('fr-FR', { maximumFractionDigits: d });
const today = () => L.dayKey();
const num = v => parseFloat(String(v).replace(',', '.')); // clavier iOS français : virgule décimale
const unitOf = ex => (ex && ex.unit === 's' ? 's' : 'reps');
const setTxt = (ex, s) => `${s.reps} ${unitOf(ex)}${ex && ex.w ? ` @ ${fmt(s.kg || 0)} kg` : ''}`;

let S = load();
let tab = 'qg';
let M = { phase: 'brief' };   // déroulé de la mission en cours (non sauvegardé)
let statsEx = null;
let warmTimer = null;
const lastW = {};             // largeur précédente des barres, pour les animer à la hausse

function load() {
  try { const o = JSON.parse(localStorage.getItem(KEY)); return L.validState(o) ? L.migrate(o) : null; } catch { return null; }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('⚠️ Sauvegarde impossible : ' + e.message); }
}

// ---------- Rendu ----------
function render() {
  clearInterval(warmTimer);
  if (!S) { $('#tabs').hidden = true; $('#view').innerHTML = onboarding(); return; }
  $('#tabs').hidden = false;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('#view').innerHTML = VIEWS[tab]();
  if (tab === 'mission' && M.phase === 'warmup' && M.warmEnd) tickWarmup();
  requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll('.track i[data-w]').forEach(i => {
    i.style.width = i.dataset.w + '%'; lastW[i.dataset.k] = i.dataset.w;
  })));
}

function bar(label, v, max, k, txt) {
  const pct = Math.min(100, max ? (v / max) * 100 : 0);
  return `<div class="bar ${k} ${pct >= 100 ? 'full' : ''}"><div class="bar-top"><span>${label}</span><span>${txt}</span></div>
    <div class="track"><i data-k="${k}" data-w="${pct}" style="width:${lastW[k] ?? 0}%"></i></div></div>`;
}

function onboarding() {
  return `<section class="hero"><p class="kicker">Nouvelle partie</p><h1>Mode Masse</h1><p class="muted">Création du perso</p></section>
  <div class="card">
    <label>Ton poids actuel (kg)<input id="ob-w" type="text" inputmode="decimal" placeholder="ex. 70"></label>
    <label>Heure de ta séance du matin<input id="ob-t" type="time" value="08:00"></label>
    <button class="btn big hot" data-a="start">Commencer</button>
  </div>
  <p class="muted" style="text-align:center">Tout reste stocké sur ton téléphone.</p>`;
}

function planSheet() {
  const p = S.profile, t = L.proteinTarget(p);
  sheet(`<p class="kicker">Ton plan</p><h1>Objectifs du perso</h1>
    <ul class="list">
      <li><span>🍗 Protéines</span><b>${t} g / jour</b></li>
      <li><span>🍽️ Repas</span><b>${p.meals} × ~${Math.round(t / p.meals)} g</b></li>
      <li><span>🕐 Horaires</span><b>${p.mealTimes.join(' · ')}</b></li>
      <li><span>💧 Eau</span><b>${p.waterGlasses} verres (${fmt(p.waterGlasses * p.glassMl / 1000)} L)</b></li>
      <li><span>💊 Créatine</span><b>${p.creatineG} g / jour</b></li>
      <li><span>⚖️ Prise visée</span><b>+0,25 à +0,5 kg / sem</b></li>
    </ul>
    <p class="muted">${fmt(p.proteinPerKg)} g de protéines par kg. Tout est modifiable dans Réglages.</p>
    <button class="btn big hot" data-a="close">C'est parti</button>`);
}

// ---------- QG ----------
function qg() {
  const k = today(), p = S.profile, st = L.dayStats(S, k), x = L.xp(S), m = L.todayMission(S, k);
  const ex = L.exById(S, m.exId), d = S.days[k] || { meals: [], extra: 0 };
  const status = m.done ? (m.done.skipped ? ['repos', 'Jour de repos'] : ['ok', 'Mission accomplie ✓']) : ['todo', 'À faire'];
  const lastWeigh = [...S.weights].sort((a, b) => a.date.localeCompare(b.date)).pop();
  const weighDue = !lastWeigh || (Date.parse(k) - Date.parse(lastWeigh.date)) / 864e5 >= 7;
  const date = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return `<header class="top"><div><p class="kicker">${date}</p><h1>QG</h1></div><div class="lvl">NIV ${x.level}<small>${x.xp} XP</small></div></header>
  ${bar('Niveau suivant', x.inLevel, 500, 'xp', `${x.inLevel} / 500 XP`)}
  <button class="card mission-card ${status[0]}" data-a="tab" data-tab="mission">
    <span class="kicker">${esc(m.slot.name)}</span><strong>${esc(ex ? ex.name : m.done?.name)}</strong><span class="badge">${status[1]}</span>
  </button>
  <div class="card">
    ${bar('🍗 Protéines', st.protein, st.proteinTarget, 'prot', `${st.protein} / ${st.proteinTarget} g`)}
    ${bar('💧 Eau', st.water, st.waterTarget, 'water', `${fmt(st.water * p.glassMl / 1000)} / ${fmt(st.waterTarget * p.glassMl / 1000)} L`)}
    <div class="row2"><button class="btn" data-a="water" data-n="-1">− verre</button><button class="btn hot" data-a="water" data-n="1">+ 1 verre</button></div>
    <button class="btn check ${st.creatine ? 'on' : ''}" data-a="creatine">${st.creatine ? '✓' : '○'} Créatine ${fmt(p.creatineG)} g</button>
  </div>
  <div class="card"><h2>Repas · ~${st.perMeal} g de protéines chacun</h2>
    ${p.mealTimes.slice(0, p.meals).map((t, i) => `<button class="btn check ${d.meals[i] ? 'on' : ''}" data-a="meal" data-i="${i}">${d.meals[i] ? '✓' : '○'} Repas ${i + 1} · ${esc(t)}</button>`).join('')}
    <p class="muted" style="margin-top:12px">Protéines en plus (shaker, snack…) : <b>${d.extra} g</b></p>
    <div class="row3"><button class="btn" data-a="extra" data-n="-10">−10 g</button><button class="btn" data-a="extra" data-n="10">+10 g</button><button class="btn" data-a="extra" data-n="25">+25 g</button></div>
  </div>
  <div class="row2">
    <div class="card stat"><b>🔥 ${L.streak(S, k)}</b><span>jours de séance d'affilée</span></div>
    <div class="card stat"><b>💊 ${L.creatineStreak(S, k)}</b><span>jours de créatine d'affilée</span></div>
  </div>
  ${weighDue ? '<button class="card warn" data-a="tab" data-tab="stats">⚖️ Pesée de la semaine à faire →</button>' : ''}`;
}

// ---------- Mission ----------
function mission() {
  const k = today(), m = L.todayMission(S, k), ex = L.exById(S, m.exId);
  if (m.done) return missionDone(m, ex);
  if (!ex) return `<h1>Exercice introuvable</h1><button class="btn big hot" data-a="change">Choisir un exercice</button>`;
  if (M.exId !== ex.id || M.date !== k) M = { phase: 'brief', exId: ex.id, date: k, nSets: S.profile.sets };
  const rec = L.record(S, ex.id);
  const goal = rec ? setTxt(ex, { reps: rec.reps + 1, kg: rec.kg }) : 'Établis ton record';
  const head = `<header class="top"><div><p class="kicker">Mission · ${esc(m.slot.name)}</p><h1>${esc(ex.name)}</h1></div></header>`;

  if (M.phase === 'warmup') return `${head}
    <div class="card"><h2>Échauffement (optionnel)</h2><p class="muted">Bouge les articulations, puis une série facile à ~50 % de ton max.</p>
    <div class="timer" id="timer">${M.warmEnd ? '' : '3:00'}</div>
    ${M.warmEnd ? '' : '<button class="btn" data-a="warm-start">▶ Lancer le minuteur 3 min</button>'}</div>
    <button class="btn big hot" data-a="to-input">${M.warmEnd ? 'C\'est bon → Go' : 'Passer → Go'}</button>`;

  if (M.phase === 'input') return `${head}<p class="kicker" style="color:var(--orange)">Objectif : ${esc(goal)}</p>
    ${M.sets.map((s, i) => `<div class="card"><h2>Série ${i + 1}${M.sets.length > 1 && i ? ' · après ~2 min de repos' : ''}</h2>
      ${stepper(i, 'reps', s.reps)}<div class="unit">${ex.unit === 's' ? 'secondes' : 'répétitions'}</div>
      ${ex.w ? `${stepper(i, 'kg', s.kg)}<div class="unit">kg par haltère / lest</div>` : ''}</div>`).join('')}
    <button class="btn big hot" data-a="finish">✓ Valider la mission</button>
    <button class="btn ghost" data-a="phase" data-p="brief">Retour</button>`;

  return `${head}
    <div class="card"><h2>Bonne exécution</h2><p>${esc(ex.tips)}</p><p class="muted">Va jusqu'à l'échec propre : stop quand la technique se dégrade.</p></div>
    <div class="row2"><div class="card stat"><span>Record</span><b>${rec ? esc(setTxt(ex, rec)) : '—'}</b></div>
      <div class="card stat goal"><span>Objectif</span><b>${esc(goal)}</b></div></div>
    ${progCard(ex, rec)}
    ${ex.group === yesterdayGroup() ? `<button class="card warn" data-a="change">⚠️ Tu as déjà travaillé « ${L.GROUPS[ex.group]} » hier. Touche ici pour changer d'exercice.</button>` : ''}
    <div class="card"><h2>Séries</h2><div class="seg">${[1, 2, 3].map(n => `<button class="${n === M.nSets ? 'on' : ''}" data-a="nsets" data-n="${n}">${n}</button>`).join('')}</div></div>
    <button class="btn big hot" data-a="launch">▶ Lancer la mission</button>
    <div class="row2"><button class="btn" data-a="change">🔄 Changer</button><button class="btn" data-a="skip">⏭ Sauter</button></div>
    ${S.override && S.override.date === k ? '<button class="btn ghost" data-a="unoverride">Revenir à l\'exercice prévu</button>' : ''}`;
}

function yesterdayGroup() {
  const y = L.sessionOn(S, L.addDays(today(), -1));
  return y && !y.skipped ? L.exById(S, y.exId)?.group : null;
}

const stepper = (i, f, v) => `<div class="stepper"><button data-a="step" data-i="${i}" data-f="${f}" data-n="-1" aria-label="moins">−</button>
  <input data-set="${i}" data-f="${f}" type="text" inputmode="${f === 'kg' ? 'decimal' : 'numeric'}" value="${String(v).replace('.', ',')}">
  <button data-a="step" data-i="${i}" data-f="${f}" data-n="1" aria-label="plus">+</button></div>`;

function progCard(ex, best) {
  const pr = L.progression(S, ex, best);
  if (!pr) return '';
  const n = L.threshold(S, ex), u = unitOf(ex);
  // variante déjà adoptée (ou exercice hors cycle) : rien à proposer
  if (pr.type === 'variant' && !S.cycle.some(c => c.ex === ex.id)) return '';
  if (pr.type === 'variant') {
    const to = L.exById(S, pr.to);
    return `<div class="card unlock"><h2>🔓 Variante débloquée</h2><p>Tu dépasses ${n} ${u} : pour rester dans la zone qui fait grossir le muscle, passe à <b>${esc(to.name)}</b>.</p>
      <button class="btn hot" data-a="adopt" data-from="${ex.id}" data-to="${to.id}">Adopter ${esc(to.name)}</button></div>`;
  }
  return `<div class="card unlock"><h2>⬆️ Monte en difficulté</h2><p>${pr.type === 'weight'
    ? `Tu dépasses ${n} ${u} : ajoute ~2 kg la prochaine fois et vise 8-15 reps.`
    : 'Ralentis la descente (3 s) ou ajoute du lest pour rester dans la zone qui fait grossir le muscle.'}</p></div>`;
}

function missionDone(m, ex) {
  const s = m.done, next = S.cycle[((S.cycleIdx % S.cycle.length) + S.cycle.length) % S.cycle.length];
  const nextEx = L.exById(S, next.ex);
  const best = s.skipped ? null : L.bestSet(ex, s.sets);
  const rec = ex && L.record(S, ex.id);
  return `<header class="top"><div><p class="kicker">${esc(m.slot.name)}</p><h1>${s.skipped ? 'Jour de repos' : 'Mission accomplie'}</h1></div></header>
    ${s.skipped ? '<div class="card"><p>Séance sautée. Le cycle reprend demain.</p></div>' : `<div class="card"><h2>${esc(ex ? ex.name : s.name)}</h2>
      <ul class="list">${s.sets.map((x, i) => `<li><span>Série ${i + 1}</span><b>${esc(setTxt(ex, x))}</b></li>`).join('')}</ul>
      ${rec ? `<p class="muted">Record : ${esc(setTxt(ex, rec))}</p>` : ''}</div>${progCard(ex, best)}`}
    <div class="card"><p class="kicker">Prochaine mission</p><h2 style="margin-top:6px">${esc(next.name)} · ${esc(nextEx ? nextEx.name : '?')}</h2></div>
    <button class="btn ghost" data-a="undo">${s.skipped ? 'Annuler le saut' : 'Annuler / corriger la saisie'}</button>`;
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

function changeSheet() {
  const g = Object.keys(L.GROUPS);
  sheet(`<h1>Changer d'exercice</h1><p class="muted">Pour aujourd'hui seulement.</p>
    ${g.map(k => `<h3>${L.GROUPS[k]}</h3>${S.exercises.filter(e => e.group === k).map(e => `<button class="btn check" data-a="pick" data-id="${esc(e.id)}">${esc(e.name)}</button>`).join('')}`).join('')}
    <button class="btn ghost" data-a="close">Annuler</button>`);
}

// ---------- Stats ----------
function chart(pts, label) {
  if (pts.length < 2) return '<p class="muted">Le graphique apparaît dès 2 entrées.</p>';
  const W = 320, H = 150, P = 26, ys = pts.map(p => p.y);
  let lo = Math.min(...ys), hi = Math.max(...ys); if (lo === hi) { lo -= 1; hi += 1; }
  const t0 = Date.parse(pts[0].x), span = Date.parse(pts[pts.length - 1].x) - t0 || 1;
  const X = p => P + ((Date.parse(p.x) - t0) / span) * (W - 2 * P), Y = p => H - P - ((p.y - lo) / (hi - lo)) * (H - 2 * P);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p).toFixed(1)},${Y(p).toFixed(1)}`).join('');
  const dl = x => new Date(x + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
    <defs><linearGradient id="gl" x1="0" x2="1"><stop offset="0" stop-color="#ff2e88"/><stop offset="1" stop-color="#ff8a1f"/></linearGradient></defs>
    <line x1="${P}" x2="${W - P}" y1="${H - P}" y2="${H - P}" stroke="#33264a"/>
    <text x="0" y="${P}" class="ax">${fmt(hi)}</text><text x="0" y="${H - P}" class="ax">${fmt(lo)}</text>
    <path d="${d}" fill="none" stroke="url(#gl)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.map(p => `<circle cx="${X(p).toFixed(1)}" cy="${Y(p).toFixed(1)}" r="3.5" fill="#ff8a1f"/>`).join('')}
    <text x="${P}" y="${H - 6}" class="ax">${dl(pts[0].x)}</text><text x="${W - P}" y="${H - 6}" class="ax" text-anchor="end">${dl(pts[pts.length - 1].x)}</text></svg>`;
}

function stats() {
  const w = [...S.weights].sort((a, b) => a.date.localeCompare(b.date));
  const rate = L.weightRate(w), v = L.weightVerdict(rate);
  const done = S.sessions.filter(s => !s.skipped);
  const used = S.exercises.filter(e => done.some(s => s.exId === e.id));
  if (!used.some(e => e.id === statsEx)) statsEx = used[0]?.id || null;
  const ex = L.exById(S, statsEx);
  const hist = done.filter(s => s.exId === statsEx).sort((a, b) => a.date.localeCompare(b.date));
  const score = s => { const b = L.bestSet(ex, s.sets); return ex.w ? Math.round((b.kg || 0) * (1 + b.reps / 30) * 10) / 10 : b.reps; };
  return `<header class="top"><div><p class="kicker">${done.length} séances · ${S.sessions.length - done.length} sautées</p><h1>Stats</h1></div></header>
  <div class="card"><h2>⚖️ Poids de corps</h2>
    <div class="row-input"><input id="wkg" type="text" inputmode="decimal" value="${w.length ? w[w.length - 1].kg : ''}" aria-label="Poids en kg"><button class="btn hot" data-a="weigh">Peser</button></div>
    ${chart(w.map(x => ({ x: x.date, y: x.kg })), 'Courbe de poids')}
    <p class="verdict ${v.level}">${rate !== null ? `${rate >= 0 ? '+' : ''}${fmt(rate, 2)} kg/sem · ` : ''}${v.text}</p>
    <p class="muted">Cible prise de masse : +0,25 à +0,5 kg par semaine. Pèse-toi le matin à jeun.</p>
    <ul class="list">${w.slice(-5).reverse().map(x => `<li><span>${new Date(x.date + 'T12:00').toLocaleDateString('fr-FR')}</span><b>${fmt(x.kg)} kg</b></li>`).join('')}</ul>
  </div>
  <div class="card"><h2>🏆 Records</h2>
    ${used.length ? `<ul class="list">${used.map(e => { const r = L.record(S, e.id); return `<li><span>${esc(e.name)}</span><b>${esc(setTxt(e, r))}</b></li>`; }).join('')}</ul>` : '<p class="muted">Fais ta première mission pour établir un record.</p>'}
  </div>
  ${ex ? `<div class="card"><h2>📈 Progression</h2>
    <select id="statsEx" aria-label="Exercice">${used.map(e => `<option value="${esc(e.id)}" ${e.id === statsEx ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select>
    ${chart(hist.map(s => ({ x: s.date, y: score(s) })), 'Progression')}
    <p class="muted">${ex.w ? 'Force estimée (1RM, kg) : monte quand tu fais plus de reps ou plus lourd.' : `Meilleure série (${unitOf(ex)}).`}</p>
    <ul class="list">${hist.slice(-10).reverse().map(s => `<li><span>${new Date(s.date + 'T12:00').toLocaleDateString('fr-FR')}</span><b>${s.sets.map(x => esc(setTxt(ex, x))).join(' · ')}</b></li>`).join('')}</ul>
  </div>` : ''}`;
}

// ---------- Réglages ----------
const field = (label, p, type = 'number', extra = '') => `<label>${label}<input data-p="${p}" type="${type}" value="${esc(S.profile[p])}" ${extra}></label>`;
const exOptions = sel => Object.keys(L.GROUPS).map(g => `<optgroup label="${L.GROUPS[g]}">${S.exercises.filter(e => e.group === g)
  .map(e => `<option value="${esc(e.id)}" ${e.id === sel ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</optgroup>`).join('');

function settings() {
  const p = S.profile, days = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  return `<header class="top"><div><p class="kicker">Poids actuel : ${fmt(p.weight)} kg (mis à jour à chaque pesée)</p><h1>Réglages</h1></div></header>
  <div class="card"><h2>📅 Rappels (Calendrier)</h2>
    <p class="muted">Génère un fichier .ics avec tous tes rappels récurrents. À refaire si tu changes tes horaires (supprime d'abord l'ancien calendrier « Mode Masse »).</p>
    <button class="btn hot" data-a="ics">Générer les rappels .ics</button></div>
  <div class="card"><h2>🏋️ Séance</h2><div class="grid2">
    ${field('Heure', 'sessionTime', 'time')}${field('Séries par défaut', 'sets', 'number', 'min="1" max="3" step="1"')}</div>
    ${field('Proposer une variante au-delà de (reps)', 'progThreshold', 'number', 'min="8" max="40" step="1"')}</div>
  <div class="card"><h2>🍗 Protéines & repas</h2><div class="grid2">
    ${field('g / kg / jour', 'proteinPerKg', 'text', 'data-num min="1.2" max="2.5" inputmode="decimal"')}${field('Nombre de repas', 'meals', 'number', 'min="1" max="8" step="1"')}</div>
    <p class="muted">Objectif : ${L.proteinTarget(p)} g / jour</p>
    <div class="grid2">${p.mealTimes.slice(0, p.meals).map((t, i) => `<label>Repas ${i + 1}<input data-mt="${i}" type="time" value="${esc(t)}"></label>`).join('')}</div></div>
  <div class="card"><h2>💧 Eau</h2><div class="grid2">
    ${field('Objectif (verres)', 'waterGlasses', 'number', 'min="1" max="30" step="1"')}${field('Taille du verre (ml)', 'glassMl', 'number', 'min="100" max="1000" step="10"')}
    ${field('Rappel de', 'waterStart', 'time')}${field('à', 'waterEnd', 'time')}</div>
    ${field('Toutes les (heures)', 'waterEvery', 'text', 'data-num min="0.5" max="6" inputmode="decimal"')}</div>
  <div class="card"><h2>💊 Créatine & ⚖️ pesée</h2><div class="grid2">
    ${field('Dose (g)', 'creatineG', 'text', 'data-num min="1" max="20" inputmode="decimal"')}${field('Heure créatine', 'creatineTime', 'time')}
    <label>Jour de pesée<select data-p="weighDay" data-num>${days.map((d, i) => `<option value="${i}" ${i === p.weighDay ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
    ${field('Heure pesée', 'weighTime', 'time')}</div></div>
  <div class="card"><h2>🔁 Cycle de 7 jours</h2><p class="muted">Prochaine mission : jour ${((S.cycleIdx % 7) + 7) % 7 + 1}</p>
    ${S.cycle.map((c, i) => `<label>J${i + 1} · ${esc(c.name)}<select data-slot="${i}">${exOptions(c.ex)}</select></label>`).join('')}</div>
  <div class="card"><h2>📋 Exercices</h2>
    <ul class="list">${S.exercises.map(e => `<li><span>${esc(e.name)} <span class="muted">· ${L.GROUPS[e.group] || ''}</span></span><button class="btn small" data-a="edit" data-id="${esc(e.id)}">Modifier</button></li>`).join('')}</ul>
    <button class="btn" data-a="edit">+ Ajouter un exercice</button></div>
  <div class="card"><h2>💾 Sauvegarde</h2><p class="muted">Tes données ne quittent jamais le téléphone. Exporte régulièrement (ex. dans Fichiers / iCloud Drive).</p>
    <button class="btn" data-a="export">Exporter (.json)</button>
    <label class="btn" style="text-align:center;color:var(--text);font-size:19px">Importer une sauvegarde<input id="importFile" type="file" accept="application/json,.json" hidden></label>
    <button class="btn ghost" data-a="plan">Revoir mes objectifs</button>
    <button class="btn ghost" data-a="reset" style="color:var(--pink)">Tout effacer</button></div>`;
}

function editSheet(id) {
  const e = L.exById(S, id) || { id: '', name: '', group: 'push', tips: '', w: false, unit: '', next: '' };
  sheet(`<h1>${id ? 'Modifier' : 'Nouvel exercice'}</h1>
    <label>Nom<input id="ed-name" value="${esc(e.name)}"></label>
    <label>Groupe<select id="ed-group">${Object.entries(L.GROUPS).map(([k, v]) => `<option value="${k}" ${k === e.group ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label>Exécution<textarea id="ed-tips">${esc(e.tips)}</textarea></label>
    <label class="inline"><input id="ed-w" type="checkbox" ${e.w ? 'checked' : ''}> Avec poids (haltères / lest)</label>
    <label class="inline"><input id="ed-s" type="checkbox" ${e.unit === 's' ? 'checked' : ''}> Mesuré en secondes</label>
    <label>Variante plus dure<select id="ed-next"><option value="">Aucune</option>${exOptions(e.next)}</select></label>
    <button class="btn hot" data-a="ed-save" data-id="${esc(e.id)}">Enregistrer</button>
    ${id ? `<button class="btn ghost" data-a="ed-del" data-id="${esc(e.id)}" style="color:var(--pink)">Supprimer</button>` : ''}
    <button class="btn ghost" data-a="close">Annuler</button>`);
}

const VIEWS = { qg, mission, stats, settings };

// ---------- UI utilitaires ----------
function sheet(html) { $('#sheet').innerHTML = `<div class="sheet-box">${html}</div>`; $('#sheet').hidden = false; }
function closeSheet() { $('#sheet').hidden = true; }
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2800); }
let fxT;
function celebrate(title, sub, xpGain) {
  const fx = $('#fx');
  fx.innerHTML = `<div class="fx-box"><p class="kicker">${sub}</p><h1>${title}</h1>${xpGain ? `<div class="xp">+${xpGain} XP</div>` : ''}</div>`;
  fx.classList.add('show'); clearTimeout(fxT); fxT = setTimeout(() => fx.classList.remove('show'), 2800);
}

async function giveFile(name, type, text) {
  const file = new File([text], name, { type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

// Message de jeu quand un objectif du jour est atteint
function withGoals(fn) {
  const k = today(), b = L.dayStats(S, k);
  fn(L.day(S, k));
  const a = L.dayStats(S, k);
  save();
  if (b.protein < b.proteinTarget && a.protein >= a.proteinTarget) toast('🍗 Objectif protéines atteint ! +20 XP');
  else if (b.water < b.waterTarget && a.water >= a.waterTarget) toast('💧 Hydratation au max ! +20 XP');
  else if (!b.creatine && a.creatine) toast('💊 Créatine prise ! +20 XP');
  render();
}

// ---------- Actions ----------
const A = {
  tab: b => { tab = b.dataset.tab; scrollTo(0, 0); render(); },
  close: closeSheet,
  start: () => {
    const w = num($('#ob-w').value), t = $('#ob-t').value || '08:00';
    if (!(w >= 30 && w <= 250)) return toast('Entre ton poids en kg (entre 30 et 250).');
    S = L.defaultState(w); S.profile.sessionTime = t; save(); navigator.storage?.persist?.(); render(); planSheet();
  },
  plan: planSheet,
  water: b => withGoals(d => { d.water = Math.max(0, d.water + +b.dataset.n); }),
  extra: b => withGoals(d => { d.extra = Math.max(0, d.extra + +b.dataset.n); }),
  meal: b => withGoals(d => { d.meals[+b.dataset.i] = !d.meals[+b.dataset.i]; }),
  creatine: () => withGoals(d => { d.creatine = !d.creatine; }),
  nsets: b => { M.nSets = +b.dataset.n; render(); },
  launch: () => { M.phase = 'warmup'; M.warmEnd = null; render(); },
  'warm-start': () => { M.warmEnd = Date.now() + 180000; render(); },
  phase: b => { M.phase = b.dataset.p; render(); },
  'to-input': () => {
    const ex = L.exById(S, M.exId), rec = L.record(S, M.exId);
    const lastKg = [...S.sessions].reverse().find(s => s.exId === M.exId && !s.skipped)?.sets[0]?.kg ?? 0;
    const reps = rec ? rec.reps : ex.unit === 's' ? 30 : 10;
    M.sets = Array.from({ length: M.nSets }, () => ({ reps, kg: rec ? rec.kg ?? lastKg : lastKg }));
    M.phase = 'input'; render(); scrollTo(0, 0);
  },
  step: b => {
    const s = M.sets[+b.dataset.i], f = b.dataset.f;
    s[f] = Math.max(0, Math.round(((s[f] || 0) + +b.dataset.n) * 2) / 2);
    const inp = document.querySelector(`input[data-set="${b.dataset.i}"][data-f="${f}"]`); if (inp) inp.value = String(s[f]).replace('.', ',');
  },
  finish: () => {
    const ex = L.exById(S, M.exId);
    const sets = M.sets.map(s => ({ reps: Math.round(s.reps), ...(ex.w ? { kg: Math.max(0, +s.kg || 0) } : {}) }));
    if (sets.some(s => !(s.reps > 0))) return toast('Entre un nombre de reps supérieur à 0 pour chaque série.');
    const r = L.completeSession(S, today(), M.exId, sets);
    save(); M = { phase: 'brief' }; render(); scrollTo(0, 0);
    if (r.isRecord) celebrate('Nouveau record !', esc(setTxt(ex, r.best)), 150);
    else if (r.first) celebrate('Record établi', esc(setTxt(ex, r.best)), 100);
    else celebrate('Mission accomplie', 'Respect +', 100);
  },
  skip: () => {
    if (!confirm('Sauter la séance du jour ? Ce sera ton jour de repos, la mission suivante arrive demain.')) return;
    L.skipSession(S, today(), M.exId); save(); render();
  },
  undo: () => {
    if (!confirm('Annuler la séance du jour ? Elle sera effacée et tu pourras la refaire.')) return;
    L.undoToday(S, today()); save(); M = { phase: 'brief' }; render();
  },
  change: changeSheet,
  unoverride: () => { S.override = null; save(); render(); },
  pick: b => {
    const ex = L.exById(S, b.dataset.id), yg = yesterdayGroup();
    if (ex.group === yg && !confirm(`Tu as déjà travaillé « ${L.GROUPS[yg]} » hier : tes muscles n'ont pas récupéré. Continuer quand même ?`)) return;
    S.override = { date: today(), exId: ex.id }; save(); closeSheet(); render();
  },
  adopt: b => {
    const to = L.exById(S, b.dataset.to);
    S.cycle.forEach(c => { if (c.ex === b.dataset.from) c.ex = to.id; });
    if (S.override?.exId === b.dataset.from) S.override.exId = to.id;
    save(); render(); toast(`🔓 ${to.name} ajouté à ton cycle`);
  },
  weigh: () => {
    const kg = num($('#wkg').value), k = today();
    if (!(kg >= 30 && kg <= 300)) return toast('Poids invalide.');
    S.weights = S.weights.filter(w => w.date !== k).concat({ date: k, kg });
    S.profile.weight = [...S.weights].sort((a, b) => a.date.localeCompare(b.date)).pop().kg;
    save(); render(); toast('⚖️ Pesée enregistrée');
  },
  ics: () => giveFile('mode-masse-rappels.ics', 'text/calendar', L.buildIcs(S.profile, today())),
  export: () => giveFile(`mode-masse-sauvegarde-${today()}.json`, 'application/json', JSON.stringify(S, null, 1)),
  reset: () => {
    if (!confirm('Effacer TOUTES tes données ? (exporte une sauvegarde avant)')) return;
    if (!confirm('Vraiment ? C\'est définitif.')) return;
    localStorage.removeItem(KEY); S = null; tab = 'qg'; render();
  },
  edit: b => editSheet(b.dataset.id),
  'ed-save': b => {
    const name = $('#ed-name').value.trim();
    if (!name) return toast('Donne un nom à l\'exercice.');
    const e = L.exById(S, b.dataset.id) || { id: 'x' + Date.now() };
    Object.assign(e, { name, group: $('#ed-group').value, tips: $('#ed-tips').value.trim(), w: $('#ed-w').checked,
      unit: $('#ed-s').checked ? 's' : undefined, next: $('#ed-next').value && $('#ed-next').value !== e.id ? $('#ed-next').value : undefined });
    if (!b.dataset.id) S.exercises.push(e);
    save(); closeSheet(); render(); toast('✓ Exercice enregistré');
  },
  'ed-del': b => {
    const id = b.dataset.id;
    if (S.cycle.some(c => c.ex === id)) return toast('Cet exercice est dans ton cycle : remplace-le d\'abord.');
    if (!confirm('Supprimer cet exercice ? Son historique reste dans tes séances.')) return;
    S.exercises = S.exercises.filter(e => e.id !== id);
    S.exercises.forEach(e => { if (e.next === id) delete e.next; });
    if (S.override?.exId === id) S.override = null;
    save(); closeSheet(); render();
  }
};

document.addEventListener('click', e => {
  if (e.target.id === 'sheet') return closeSheet();
  if (e.target.closest('#fx')) return $('#fx').classList.remove('show');
  const b = e.target.closest('[data-a]');
  if (b && A[b.dataset.a]) A[b.dataset.a](b);
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.set != null && M.sets) M.sets[+t.dataset.set][t.dataset.f] = num(t.value) || 0;
});

document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.p) {
    const isNum = t.type === 'number' || 'num' in t.dataset;
    let v = isNum ? num(t.value) : t.value;
    if (isNum && (!Number.isFinite(v) || v < 0 || (t.min && v < +t.min) || (t.max && v > +t.max))) { toast('Valeur invalide'); return render(); }
    if (!isNum && !v) return render();
    if (['meals', 'sets', 'waterGlasses', 'progThreshold'].includes(t.dataset.p)) v = Math.round(v);
    if (t.dataset.p === 'meals') S.profile.mealTimes = L.mealTimes(v);
    S.profile[t.dataset.p] = v; save(); render();
  } else if (t.dataset.mt != null && t.value) { S.profile.mealTimes[+t.dataset.mt] = t.value; save(); }
  else if (t.dataset.slot != null) { S.cycle[+t.dataset.slot].ex = t.value; save(); }
  else if (t.id === 'statsEx') { statsEx = t.value; render(); }
  else if (t.id === 'importFile') importFile(t.files[0]);
});

async function importFile(f) {
  if (!f) return;
  try {
    const o = JSON.parse(await f.text());
    if (!L.validState(o)) throw new Error('fichier non reconnu');
    if (!confirm('Remplacer toutes tes données actuelles par cette sauvegarde ?')) return;
    S = L.migrate(o); save(); M = { phase: 'brief' }; render(); toast('✓ Sauvegarde importée');
  } catch (e) { toast('⚠️ Import impossible : ' + e.message); }
}

// Nouveau jour pendant que l'appli est ouverte en arrière-plan
document.addEventListener('visibilitychange', () => { if (!document.hidden && $('#sheet').hidden) render(); });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
render();
