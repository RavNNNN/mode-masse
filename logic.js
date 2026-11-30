// Logique pure (sans DOM) : testée par test.js avec node.
(function (g) {
  const pad = n => String(n).padStart(2, '0');
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d + n)); };
  const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

  const GROUPS = { push: 'Pousser', pull: 'Tirer', legs: 'Jambes', core: 'Gainage' };

  // w = avec poids (haltères/lest) ; unit 's' = secondes ; next = variante plus dure
  const EXERCISES = [
    { id: 'pompes', name: 'Pompes', group: 'push', next: 'pompes_sur', tips: 'Corps gainé en planche, mains sous les épaules. Descends la poitrine à 2 cm du sol, coudes à 45°, pousse fort.' },
    { id: 'pompes_sur', name: 'Pompes pieds surélevés', group: 'push', next: 'pompes_archer', tips: 'Pieds sur une chaise, fesses alignées. Descente contrôlée 2 s, le haut des pecs travaille plus.' },
    { id: 'pompes_archer', name: 'Pompes archer', group: 'push', next: 'dev_sol', tips: 'Mains très écartées, descends sur un bras pendant que l\'autre reste tendu. Alterne les côtés (compte 1 rep par côté).' },
    { id: 'dev_sol', name: 'Développé haltères au sol', group: 'push', w: true, tips: 'Allongé, genoux pliés. Descends jusqu\'à ce que les triceps touchent le sol, pause, pousse en serrant les pecs.' },
    { id: 'pike', name: 'Pike push-ups', group: 'push', next: 'dips', tips: 'Fesses en l\'air (V inversé), descends la tête vers le sol entre les mains. Travaille les épaules.' },
    { id: 'dips', name: 'Dips', group: 'push', next: 'dips_lest', tips: 'Bras tendus, buste légèrement penché. Descends jusqu\'à épaules au niveau des coudes, remonte sans verrouiller brutalement.' },
    { id: 'dips_lest', name: 'Dips lestés', group: 'push', w: true, tips: 'Haltère tenu entre les pieds ou dans un sac à dos. Même amplitude que les dips classiques.' },
    { id: 'dev_mil', name: 'Développé militaire haltères', group: 'push', w: true, tips: 'Debout, abdos serrés. Pousse les haltères au-dessus de la tête sans cambrer, redescends aux épaules.' },
    { id: 'tractions_neg', name: 'Tractions négatives', group: 'pull', next: 'tractions', tips: 'Saute menton au-dessus de la barre, puis descends le plus lentement possible (3-5 s).' },
    { id: 'tractions', name: 'Tractions pronation', group: 'pull', next: 'tractions_lest', tips: 'Mains largeur d\'épaules, paumes vers l\'avant. Pars bras tendus, tire la poitrine vers la barre, menton au-dessus.' },
    { id: 'tractions_lest', name: 'Tractions lestées', group: 'pull', w: true, tips: 'Haltère coincé entre les pieds ou sac à dos. Amplitude complète, pas d\'élan.' },
    { id: 'rowing', name: 'Rowing haltère un bras', group: 'pull', w: true, tips: 'Main et genou sur un support, dos plat. Tire l\'haltère vers la hanche, coude près du corps. Compte les reps d\'un côté.' },
    { id: 'chinups', name: 'Chin-ups (supination)', group: 'pull', next: 'chinups_lest', tips: 'Paumes vers toi, mains serrées. Monte menton au-dessus de la barre, biceps à fond.' },
    { id: 'chinups_lest', name: 'Chin-ups lestés', group: 'pull', w: true, tips: 'Comme les chin-ups, avec un haltère entre les pieds.' },
    { id: 'curl', name: 'Curl haltères', group: 'pull', w: true, tips: 'Coudes collés au corps, monte sans balancer, descends lentement.' },
    { id: 'goblet', name: 'Squat goblet', group: 'legs', w: true, next: 'goblet_tempo', tips: 'Haltère contre la poitrine, pieds largeur d\'épaules. Descends cuisses sous le parallèle, dos droit, genoux dans l\'axe des pieds.' },
    { id: 'goblet_tempo', name: 'Squat goblet tempo 3 s', group: 'legs', w: true, next: 'bulgare', tips: 'Comme le goblet, mais 3 secondes de descente et 1 s de pause en bas.' },
    { id: 'bulgare', name: 'Fentes bulgares', group: 'legs', w: true, tips: 'Pied arrière sur une chaise, haltères en main. Descends le genou arrière vers le sol, buste droit. Compte les reps d\'une jambe.' },
    { id: 'sdt', name: 'Soulevé de terre roumain haltères', group: 'legs', w: true, next: 'sdt_1j', tips: 'Jambes quasi tendues, pousse les fesses en arrière, haltères le long des cuisses. Dos plat, remonte en serrant les fessiers.' },
    { id: 'sdt_1j', name: 'SDT roumain une jambe', group: 'legs', w: true, tips: 'Sur une jambe, l\'autre part en arrière. Bassin bien de face. Compte les reps d\'une jambe.' },
    { id: 'fentes', name: 'Fentes marchées lestées', group: 'legs', w: true, tips: 'Grand pas en avant, genou arrière près du sol, enchaîne. Compte les reps d\'une jambe.' },
    { id: 'releves_genoux', name: 'Relevés de genoux à la barre', group: 'core', next: 'releves_tendues', tips: 'Suspendu, monte les genoux vers la poitrine en enroulant le bassin. Pas de balancier.' },
    { id: 'releves_tendues', name: 'Relevés de jambes tendues', group: 'core', next: 'orteils_barre', tips: 'Suspendu, jambes tendues jusqu\'à l\'horizontale ou plus. Descente lente.' },
    { id: 'orteils_barre', name: 'Orteils à la barre', group: 'core', tips: 'Suspendu, monte les pieds jusqu\'à toucher la barre. Contrôle total.' },
    { id: 'planche', name: 'Gainage planche', group: 'core', unit: 's', tips: 'Sur les avant-bras, corps aligné, fessiers et abdos serrés. Saisis la durée en secondes.' }
  ];

  const CYCLE = [
    { name: 'Pousser · Pecs', group: 'push', ex: 'pompes' },
    { name: 'Tirer · Dos', group: 'pull', ex: 'tractions' },
    { name: 'Jambes · Quadriceps', group: 'legs', ex: 'goblet' },
    { name: 'Pousser · Épaules & triceps', group: 'push', ex: 'dips' },
    { name: 'Tirer · Dos & biceps', group: 'pull', ex: 'rowing' },
    { name: 'Jambes · Ischios & fessiers', group: 'legs', ex: 'sdt' },
    { name: 'Gainage & abdos', group: 'core', ex: 'releves_genoux' }
  ];

  const proteinTarget = p => Math.round(p.weight * p.proteinPerKg);
  const suggestMeals = target => Math.min(6, Math.max(3, Math.round(target / 35)));
  function mealTimes(n) { // répartis entre 8h30 et 20h30
    const out = [];
    for (let i = 0; i < n; i++) {
      const m = 510 + Math.round(i * 720 / Math.max(1, n - 1));
      out.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`);
    }
    return out;
  }

  function defaultProfile(weight) {
    const target = Math.round(weight * 1.8);
    const meals = suggestMeals(target);
    return {
      weight, proteinPerKg: 1.8, meals, mealTimes: mealTimes(meals),
      waterGlasses: Math.round(weight * 35 / 250), glassMl: 250,
      waterStart: '09:00', waterEnd: '21:00', waterEvery: 2,
      creatineG: 5, creatineTime: '08:30',
      sessionTime: '08:00', weighDay: 0, weighTime: '08:00',
      sets: 1, progThreshold: 20
    };
  }

  function defaultState(weight, today = dayKey()) {
    return {
      v: 1, profile: defaultProfile(weight),
      exercises: JSON.parse(JSON.stringify(EXERCISES)),
      cycle: JSON.parse(JSON.stringify(CYCLE)),
      cycleIdx: 0, override: null,
      sessions: [], days: {}, weights: [{ date: today, kg: weight }]
    };
  }

  // Validation à l'import (frontière de confiance)
  function validState(o) {
    return !!o && typeof o === 'object' && o.profile && typeof o.profile.weight === 'number' && o.profile.weight > 0 &&
      Array.isArray(o.exercises) && o.exercises.every(e => e && typeof e.id === 'string' && typeof e.name === 'string') &&
      Array.isArray(o.cycle) && o.cycle.length > 0 && o.cycle.every(c => c && typeof c.ex === 'string') &&
      Array.isArray(o.sessions) && Array.isArray(o.weights) && o.days && typeof o.days === 'object' &&
      Number.isInteger(o.cycleIdx);
  }
  const migrate = o => ({ ...o, profile: { ...defaultProfile(o.profile.weight), ...o.profile } });

  const exById = (s, id) => s.exercises.find(e => e.id === id);

  // Comparaison de séries : poids de corps = reps ; avec poids = 1RM estimé (Epley), puis reps.
  function better(ex, a, b) {
    if (!b) return true;
    if (ex && ex.w) {
      const ea = (a.kg || 0) * (1 + a.reps / 30), eb = (b.kg || 0) * (1 + b.reps / 30);
      if (ea !== eb) return ea > eb;
    }
    return a.reps > b.reps;
  }
  const bestSet = (ex, sets) => sets.reduce((best, x) => (better(ex, x, best) ? x : best), null);

  function record(s, exId, beforeDate) {
    const ex = exById(s, exId);
    let rec = null;
    for (const se of s.sessions) {
      if (se.skipped || se.exId !== exId || (beforeDate && se.date >= beforeDate)) continue;
      const b = bestSet(ex, se.sets);
      if (b && better(ex, b, rec)) rec = { ...b, date: se.date };
    }
    return rec;
  }

  const sessionOn = (s, date) => s.sessions.find(x => x.date === date);
  const slotIdx = s => ((s.cycleIdx % s.cycle.length) + s.cycle.length) % s.cycle.length;

  function todayMission(s, today) {
    const done = sessionOn(s, today);
    if (done) return { done, slot: s.cycle[done.slot] || s.cycle[0], exId: done.exId };
    const slot = s.cycle[slotIdx(s)];
    const exId = s.override && s.override.date === today ? s.override.exId : slot.ex;
    return { done: null, slot, exId };
  }

  const threshold = (s, ex) => (ex && ex.unit === 's' ? 60 : s.profile.progThreshold);

  function progression(s, ex, best) {
    if (!ex || !best || best.reps < threshold(s, ex)) return null;
    if (ex.next && exById(s, ex.next)) return { type: 'variant', to: ex.next };
    if (ex.w) return { type: 'weight' };
    return { type: 'tempo' };
  }

  function completeSession(s, today, exId, sets) {
    const ex = exById(s, exId);
    const prev = record(s, exId);
    const best = bestSet(ex, sets);
    s.sessions.push({ date: today, exId, name: ex ? ex.name : exId, slot: slotIdx(s), sets });
    s.cycleIdx++;
    s.override = null;
    return { best, prev, isRecord: !!best && better(ex, best, prev) && !!prev, first: !prev, prog: progression(s, ex, best) };
  }

  function skipSession(s, today, exId) {
    s.sessions.push({ date: today, exId, slot: slotIdx(s), skipped: true, sets: [] });
    s.cycleIdx++;
    s.override = null;
  }

  function undoToday(s, today) {
    const i = s.sessions.findIndex(x => x.date === today);
    if (i < 0) return;
    s.sessions.splice(i, 1);
    s.cycleIdx--;
  }

  // Séance faite = +1 ; sautée = neutre ; jour vide = fin de série.
  function streak(s, today) {
    const map = new Map(s.sessions.map(x => [x.date, x]));
    let d = map.has(today) ? today : addDays(today, -1), n = 0;
    while (map.has(d)) { if (!map.get(d).skipped) n++; d = addDays(d, -1); }
    return n;
  }

  function creatineStreak(s, today) {
    const ok = k => s.days[k] && s.days[k].creatine;
    let d = ok(today) ? today : addDays(today, -1), n = 0;
    while (ok(d)) { n++; d = addDays(d, -1); }
    return n;
  }

  const day = (s, k) => (s.days[k] ||= { meals: [], extra: 0, water: 0, creatine: false });

  function dayStats(s, k) {
    const d = s.days[k] || { meals: [], extra: 0, water: 0, creatine: false };
    const target = proteinTarget(s.profile);
    const per = Math.round(target / s.profile.meals);
    const mealsDone = d.meals.slice(0, s.profile.meals).filter(Boolean).length;
    return { protein: mealsDone * per + d.extra, proteinTarget: target, perMeal: per, water: d.water, waterTarget: s.profile.waterGlasses, creatine: d.creatine };
  }

  function xp(s) {
    let total = 0;
    const best = {};
    for (const se of [...s.sessions].sort((a, b) => a.date.localeCompare(b.date))) {
      if (se.skipped) continue;
      total += 100;
      const ex = exById(s, se.exId), b = bestSet(ex, se.sets);
      if (best[se.exId] && b && better(ex, b, best[se.exId])) total += 50;
      if (b && better(ex, b, best[se.exId])) best[se.exId] = b;
    }
    for (const k of Object.keys(s.days)) {
      const st = dayStats(s, k);
      if (st.protein >= st.proteinTarget) total += 20;
      if (st.water >= st.waterTarget) total += 20;
      if (st.creatine) total += 20;
    }
    return { xp: total, level: Math.floor(total / 500) + 1, inLevel: total % 500 };
  }

  // Pente des moindres carrés sur les 28 derniers jours, en kg/semaine.
  function weightRate(weights) {
    const w = [...weights].sort((a, b) => a.date.localeCompare(b.date));
    if (w.length < 2) return null;
    const last = w[w.length - 1].date;
    const pts = w.filter(x => daysBetween(x.date, last) <= 28).map(x => [daysBetween(w[0].date, x.date), x.kg]);
    if (pts.length < 2 || pts[pts.length - 1][0] - pts[0][0] < 6) return null;
    const mx = pts.reduce((a, p) => a + p[0], 0) / pts.length, my = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    const num = pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0), den = pts.reduce((a, p) => a + (p[0] - mx) ** 2, 0);
    return den ? (num / den) * 7 : null;
  }

  function weightVerdict(rate) {
    if (rate === null) return { level: 'wait', text: 'Il faut au moins 2 pesées sur 1 semaine pour juger.' };
    if (rate < 0.25) return { level: 'low', text: 'Trop lent : ajoute ~200-300 kcal par jour (une collation de plus).' };
    if (rate <= 0.5) return { level: 'ok', text: 'Dans la cible : prise de masse propre.' };
    return { level: 'high', text: 'Trop rapide : risque de stocker du gras, réduis un peu.' };
  }

  // ---- Rappels .ics (heures « flottantes » = heure locale du téléphone) ----
  const icsText = t => String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const hm = t => t.replace(':', '') + '00';
  function waterTimes(p) {
    const [sh, sm] = p.waterStart.split(':').map(Number), [eh, em] = p.waterEnd.split(':').map(Number);
    const out = [], step = Math.max(0.5, p.waterEvery) * 60;
    for (let m = sh * 60 + sm; m <= eh * 60 + em; m += step) out.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`);
    return out;
  }

  function buildIcs(p, startDate) {
    const start = startDate.replace(/-/g, '');
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const days = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    const ev = [];
    const [y, mo, dd] = startDate.split('-').map(Number);
    // l'événement hebdo doit démarrer un jour BYDAY, sinon iOS ajoute une occurrence parasite
    const weighStart = addDays(startDate, (p.weighDay - new Date(y, mo - 1, dd).getDay() + 7) % 7).replace(/-/g, '');
    const add = (uid, title, time, rrule, desc = '', d0 = start) => ev.push(
      'BEGIN:VEVENT', `UID:${uid}@mode-masse`, `DTSTAMP:${stamp}`, `DTSTART:${d0}T${hm(time)}`, 'DURATION:PT5M',
      `RRULE:${rrule}`, `SUMMARY:${icsText(title)}`, `DESCRIPTION:${icsText(desc)}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0S', `DESCRIPTION:${icsText(title)}`, 'END:VALARM', 'END:VEVENT');
    const per = Math.round(proteinTarget(p) / p.meals);
    add('seance', '🏋️ Mission du jour', p.sessionTime, 'FREQ=DAILY', 'Ouvre Mode Masse et lance ta séance.');
    p.mealTimes.slice(0, p.meals).forEach((t, i) => add(`repas-${i}`, `🍗 Repas ${i + 1}/${p.meals} · ~${per} g de protéines`, t, 'FREQ=DAILY'));
    waterTimes(p).forEach((t, i) => add(`eau-${i}`, '💧 Bois de l\'eau', t, 'FREQ=DAILY'));
    add('creatine', `💊 Créatine ${p.creatineG} g`, p.creatineTime, 'FREQ=DAILY');
    add('pesee', '⚖️ Pesée de la semaine', p.weighTime, `FREQ=WEEKLY;BYDAY=${days[p.weighDay]}`, 'À jeun, après les toilettes.', weighStart);
    // shortcut: pas de pliage des lignes > 75 octets (titres courts), iOS les accepte telles quelles
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mode Masse//FR', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Mode Masse', ...ev, 'END:VCALENDAR'].join('\r\n') + '\r\n';
  }

  g.L = {
    pad, dayKey, addDays, GROUPS, EXERCISES, CYCLE, proteinTarget, suggestMeals, mealTimes, defaultProfile, defaultState,
    validState, migrate, exById, better, bestSet, record, sessionOn, todayMission, threshold, progression, completeSession,
    skipSession, undoToday, streak, creatineStreak, day, dayStats, xp, weightRate, weightVerdict, waterTimes, buildIcs
  };
})(globalThis);
