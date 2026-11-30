// Logique pure (sans DOM) : testée par test.js avec node.
(function (g) {
  const pad = n => String(n).padStart(2, '0');
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d + n)); };
  const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const weekday = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d).getDay(); };
  const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const fromMin = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
  const dur = m => `${Math.floor(m / 60)}h${pad(Math.round(m % 60))}`;

  const GROUPS = { push: 'Poussée', pull: 'Tirage', legs: 'Jambes', core: 'Abdos & posture' };

  // w = avec poids ; unit 's' = secondes ; next = plus dur ; easier = plus facile
  const EXERCISES = [
    { id: 'pompes_incl', name: 'Pompes inclinées', group: 'push', next: 'pompes', tips: 'Mains sur une table ou un lit, corps bien droit. Descends la poitrine jusqu\'au support, pousse fort.' },
    { id: 'pompes', name: 'Pompes', group: 'push', easier: 'pompes_incl', next: 'pompes_sur', tips: 'Corps gainé, mains sous les épaules. Poitrine à 2 cm du sol, coudes à 45°, remonte en poussant le sol.' },
    { id: 'pompes_sur', name: 'Pompes pieds surélevés', group: 'push', easier: 'pompes', next: 'pompes_archer', tips: 'Pieds sur une chaise, fesses alignées. Descente contrôlée en 2 s.' },
    { id: 'pompes_archer', name: 'Pompes archer', group: 'push', easier: 'pompes_sur', tips: 'Mains très écartées, descends sur un bras, l\'autre reste tendu. Compte 1 rep par côté.' },
    { id: 'dev_sol', name: 'Développé haltères au sol', group: 'push', w: true, tips: 'Allongé, genoux pliés. Triceps qui touchent le sol, pause, pousse en serrant les pecs.' },
    { id: 'elev_lat', name: 'Élévations latérales', group: 'push', w: true, tips: 'Haltères légers, bras presque tendus. Monte sur les côtés jusqu\'aux épaules, descends lentement. Élargit les épaules.' },
    { id: 'dev_mil', name: 'Développé militaire haltères', group: 'push', w: true, tips: 'Debout, abdos et fessiers serrés. Pousse au-dessus de la tête sans cambrer.' },
    { id: 'pike', name: 'Pike push-ups', group: 'push', tips: 'Fesses en l\'air (V inversé), descends la tête entre les mains. Travaille les épaules.' },
    { id: 'dips_chaise', name: 'Dips sur chaise', group: 'push', next: 'dips', tips: 'Mains sur le bord d\'une chaise stable, jambes pliées. Descends jusqu\'à 90° aux coudes.' },
    { id: 'dips', name: 'Dips', group: 'push', easier: 'dips_chaise', next: 'dips_lest', tips: 'Buste légèrement penché, descends jusqu\'à épaules au niveau des coudes, remonte.' },
    { id: 'dips_lest', name: 'Dips lestés', group: 'push', w: true, tips: 'Haltère entre les pieds ou sac à dos. Même amplitude.' },
    { id: 'tractions_neg', name: 'Tractions négatives', group: 'pull', next: 'tractions', tips: 'Saute menton au-dessus de la barre, puis descends le plus lentement possible (3-5 s).' },
    { id: 'tractions', name: 'Tractions pronation', group: 'pull', easier: 'tractions_neg', next: 'tractions_lest', tips: 'Paumes vers l\'avant, largeur d\'épaules. Bras tendus en bas, poitrine vers la barre, menton au-dessus.' },
    { id: 'tractions_lest', name: 'Tractions lestées', group: 'pull', w: true, tips: 'Haltère entre les pieds. Amplitude complète, pas d\'élan.' },
    { id: 'chinups', name: 'Chin-ups (paumes vers toi)', group: 'pull', easier: 'tractions_neg', next: 'chinups_lest', tips: 'Mains serrées, paumes vers toi. Monte menton au-dessus de la barre.' },
    { id: 'chinups_lest', name: 'Chin-ups lestés', group: 'pull', w: true, tips: 'Comme les chin-ups, avec un haltère entre les pieds.' },
    { id: 'rowing', name: 'Rowing haltère un bras', group: 'pull', w: true, tips: 'Main et genou sur un support, dos plat. Tire l\'haltère vers la hanche, serre l\'omoplate. Reps d\'un côté.' },
    { id: 'curl', name: 'Curl haltères', group: 'pull', w: true, tips: 'Coudes collés au corps, monte sans balancer, descends lentement.' },
    { id: 'curl_marteau', name: 'Curl marteau', group: 'pull', w: true, tips: 'Pouces vers le haut. Travaille biceps et avant-bras.' },
    { id: 'ytw', name: 'Y-T-W au sol', group: 'core', tips: 'À plat ventre, front au sol. Lève les bras en Y, puis T, puis W, pouces vers le ciel. 1 rep = Y+T+W. Redresse le haut du dos.' },
    { id: 'face_pull', name: 'Face pull à l\'élastique', group: 'core', tips: 'Élastique à hauteur du visage, tire vers le front en écartant les mains. Coudes hauts. Corrige la posture.' },
    { id: 'goblet', name: 'Squat goblet', group: 'legs', w: true, next: 'goblet_tempo', tips: 'Haltère contre la poitrine. Cuisses sous le parallèle, dos droit, genoux dans l\'axe des pieds.' },
    { id: 'goblet_tempo', name: 'Squat goblet tempo 3 s', group: 'legs', w: true, tips: '3 s de descente, 1 s de pause en bas.' },
    { id: 'bulgare', name: 'Fentes bulgares', group: 'legs', w: true, tips: 'Pied arrière sur une chaise. Descends le genou arrière vers le sol, buste droit. Reps d\'une jambe.' },
    { id: 'sdt', name: 'Soulevé de terre roumain', group: 'legs', w: true, next: 'sdt_1j', tips: 'Jambes quasi tendues, fesses en arrière, haltères le long des cuisses. Dos plat.' },
    { id: 'sdt_1j', name: 'Soulevé de terre une jambe', group: 'legs', w: true, tips: 'Sur une jambe, l\'autre part en arrière, bassin de face. Reps d\'une jambe.' },
    { id: 'fentes', name: 'Fentes marchées', group: 'legs', w: true, tips: 'Grand pas, genou arrière près du sol, enchaîne. Reps d\'une jambe.' },
    { id: 'mollets', name: 'Mollets debout', group: 'legs', w: true, tips: 'Sur une marche, talons dans le vide, un haltère en main. Monte sur la pointe, pause 1 s, descends bas.' },
    { id: 'pont', name: 'Pont fessier lesté', group: 'legs', w: true, tips: 'Dos au sol, haltère sur les hanches. Monte le bassin en serrant les fessiers, pause 1 s.' },
    { id: 'releves_genoux', name: 'Relevés de genoux à la barre', group: 'core', next: 'releves_tendues', tips: 'Suspendu, genoux vers la poitrine en enroulant le bassin. Pas de balancier.' },
    { id: 'releves_tendues', name: 'Relevés de jambes tendues', group: 'core', easier: 'releves_genoux', next: 'orteils_barre', tips: 'Suspendu, jambes tendues jusqu\'à l\'horizontale. Descente lente.' },
    { id: 'orteils_barre', name: 'Orteils à la barre', group: 'core', easier: 'releves_tendues', tips: 'Suspendu, pieds jusqu\'à la barre. Contrôle total.' },
    { id: 'planche', name: 'Planche', group: 'core', unit: 's', tips: 'Sur les avant-bras, corps aligné, fessiers et abdos serrés. Durée en secondes.' },
    { id: 'gainage_lat', name: 'Gainage latéral', group: 'core', unit: 's', tips: 'Sur un avant-bras, corps aligné de profil. Durée d\'un côté, en secondes.' }
  ];

  // Priorité haut du corps + posture (profil fin, épaules étroites, haut du dos arrondi)
  const CYCLE = [
    { name: 'Pecs & épaules', group: 'push', exs: ['pompes', 'dev_sol', 'elev_lat'] },
    { name: 'Dos & posture', group: 'pull', exs: ['tractions', 'rowing', 'ytw'] },
    { name: 'Jambes', group: 'legs', exs: ['goblet', 'bulgare', 'mollets'] },
    { name: 'Épaules & triceps', group: 'push', exs: ['dev_mil', 'dips', 'elev_lat'] },
    { name: 'Dos & biceps', group: 'pull', exs: ['chinups', 'rowing', 'curl'] },
    { name: 'Jambes & fessiers', group: 'legs', exs: ['sdt', 'fentes', 'pont'] },
    { name: 'Abdos & posture', group: 'core', exs: ['releves_genoux', 'planche', 'ytw'] }
  ];

  // ---------- Profil & nutrition ----------
  const age = (birth, today) => { const [by, bm, bd] = birth.split('-').map(Number), [y, m, d] = today.split('-').map(Number); return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0); };
  const proteinTarget = p => Math.round(p.weight * p.proteinPerKg);
  const suggestMeals = target => Math.min(6, Math.max(3, Math.round(target / 35)));
  // Mifflin-St Jeor × 1,45 (étudiant peu actif + séance courte) + léger surplus
  function kcal(p, today) {
    if (!p.height || !p.birth || !p.sex) return null;
    const bmr = 10 * p.weight + 6.25 * p.height - 5 * age(p.birth, today) + (p.sex === 'h' ? 5 : -161);
    return Math.round((bmr * 1.45 + p.surplus) / 50) * 50;
  }

  function defaultProfile(o) {
    const p = { weight: o.weight, height: o.height || null, birth: o.birth || null, sex: o.sex || null,
      proteinPerKg: 2, surplus: 250, glassMl: 250, waterEvery: 2, creatineG: 5,
      sessionOffset: 60, sets: 2, progThreshold: 20, weighDay: 0, start: o.start };
    p.meals = suggestMeals(proteinTarget(p));
    p.waterGlasses = Math.round(o.weight * 35 / 250);
    return p;
  }
  const defaultSleep = o => ({ curBed: o.curBed || '04:15', curWake: o.curWake || '13:00', goalWake: o.goalWake || '09:00',
    inBed: 510, stepMin: 20, stepDays: 2, stage: 0, ok: 0, log: [] });

  function defaultState(o, today) {
    return { v: 2, profile: defaultProfile({ ...o, start: today }), sleep: defaultSleep(o),
      exercises: JSON.parse(JSON.stringify(EXERCISES)), cycle: JSON.parse(JSON.stringify(CYCLE)),
      cycleIdx: 0, override: null, sessions: [], days: {}, weights: [{ date: today, kg: o.weight }], photoSessions: [] };
  }

  // Validation à l'import (frontière de confiance)
  function validState(o) {
    return !!o && typeof o === 'object' && o.v === 2 && o.profile && typeof o.profile.weight === 'number' && o.profile.weight > 0 &&
      Array.isArray(o.exercises) && o.exercises.every(e => e && typeof e.id === 'string' && typeof e.name === 'string') &&
      Array.isArray(o.cycle) && o.cycle.length > 0 && o.cycle.every(c => c && Array.isArray(c.exs)) &&
      Array.isArray(o.sessions) && o.sessions.every(s => s && typeof s.date === 'string' && Array.isArray(s.items)) &&
      Array.isArray(o.weights) && o.days && typeof o.days === 'object' && Number.isInteger(o.cycleIdx) &&
      o.sleep && typeof o.sleep.goalWake === 'string' && Array.isArray(o.sleep.log) && Array.isArray(o.photoSessions);
  }
  const migrate = o => ({ ...o, profile: { ...defaultProfile(o.profile), ...o.profile }, sleep: { ...defaultSleep({}), ...o.sleep } });

  // Ancienne version (1 exercice/jour) -> v2 : on garde séances, journées et pesées
  function fromV1(o, today) {
    const s = defaultState({ weight: o.profile.weight }, today);
    s.weights = o.weights || s.weights;
    s.days = o.days || {};
    s.sessions = (o.sessions || []).map(x => ({ date: x.date, slot: 0, skipped: !!x.skipped,
      items: x.skipped ? [] : [{ exId: x.exId, name: x.name || x.exId, sets: x.sets || [] }] }));
    return s;
  }

  const exById = (s, id) => s.exercises.find(e => e.id === id);

  // ---------- Séances ----------
  function better(ex, a, b) {
    if (!b) return true;
    if (ex && ex.w) {
      const ea = (a.kg || 0) * (1 + a.reps / 30), eb = (b.kg || 0) * (1 + b.reps / 30);
      if (ea !== eb) return ea > eb;
    }
    return a.reps > b.reps;
  }
  const bestSet = (ex, sets) => sets.reduce((best, x) => (better(ex, x, best) ? x : best), null);

  function record(s, exId) {
    const ex = exById(s, exId);
    let rec = null;
    for (const se of s.sessions) for (const it of se.items) {
      if (it.exId !== exId) continue;
      const b = bestSet(ex, it.sets);
      if (b && better(ex, b, rec)) rec = { ...b, date: se.date };
    }
    return rec;
  }

  const sessionOn = (s, date) => s.sessions.find(x => x.date === date);
  const slotIdx = s => ((s.cycleIdx % s.cycle.length) + s.cycle.length) % s.cycle.length;
  const nextSlot = s => s.cycle[slotIdx(s)];

  function todayPlan(s, today) {
    const done = sessionOn(s, today);
    if (done) return { done, slot: s.cycle[done.slot] || s.cycle[0], exs: done.items.map(i => i.exId) };
    const slot = nextSlot(s);
    const exs = s.override && s.override.date === today ? s.override.exs : slot.exs;
    return { done: null, slot, exs };
  }

  const threshold = (s, ex) => (ex && ex.unit === 's' ? 60 : s.profile.progThreshold);
  function progression(s, ex, best) {
    if (!ex || !best) return null;
    if (best.reps >= threshold(s, ex)) {
      if (ex.next && exById(s, ex.next)) return { type: 'harder', to: ex.next };
      return { type: ex.w ? 'weight' : 'tempo' };
    }
    if (ex.unit !== 's' && best.reps < 5 && ex.easier && exById(s, ex.easier)) return { type: 'easier', to: ex.easier };
    return null;
  }

  function completeSession(s, today, items) {
    const res = items.map(it => {
      const ex = exById(s, it.exId), prev = record(s, it.exId), best = bestSet(ex, it.sets);
      return { exId: it.exId, best, prev, first: !prev, isRecord: !!prev && better(ex, best, prev), prog: progression(s, ex, best) };
    });
    s.sessions.push({ date: today, slot: slotIdx(s), items: items.map(it => ({ ...it, name: exById(s, it.exId)?.name || it.exId })) });
    s.cycleIdx++;
    s.override = null;
    return res;
  }
  function skipSession(s, today) { s.sessions.push({ date: today, slot: slotIdx(s), skipped: true, items: [] }); s.cycleIdx++; s.override = null; }
  function undoToday(s, today) {
    const i = s.sessions.findIndex(x => x.date === today);
    if (i < 0) return;
    s.sessions.splice(i, 1);
    s.cycleIdx--;
  }
  // Remplace un exercice par sa variante dans tout le cycle
  function adopt(s, from, to) {
    s.cycle.forEach(c => { c.exs = c.exs.map(e => (e === from ? to : e)); });
    if (s.override) s.override.exs = s.override.exs.map(e => (e === from ? to : e));
  }

  function groupsOn(s, date) {
    const se = sessionOn(s, date);
    return se && !se.skipped ? new Set(se.items.map(i => exById(s, i.exId)?.group).filter(Boolean)) : new Set();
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
    const target = proteinTarget(s.profile), per = Math.round(target / s.profile.meals);
    const mealsDone = d.meals.slice(0, s.profile.meals).filter(Boolean).length;
    return { protein: mealsDone * per + d.extra, proteinTarget: target, perMeal: per, water: d.water, waterTarget: s.profile.waterGlasses, creatine: d.creatine };
  }

  // ---------- Poids ----------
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
  // Prise propre (profil « skinny fat ») : +0,2 à +0,4 kg/sem. Les 4 premières semaines, la créatine ajoute ~1-2 kg d'eau.
  function weightVerdict(rate, daysSinceStart) {
    const early = daysSinceStart < 28;
    if (rate === null) return { level: 'wait', text: 'Il faut 2 pesées espacées d\'au moins 1 semaine.' };
    if (rate < 0.2) return { level: 'low', text: 'Trop lent : ajoute une collation (~250 kcal), par exemple fromage blanc + flocons d\'avoine.' };
    if (rate <= 0.4) return { level: 'ok', text: 'Dans la cible : prise de masse propre.' };
    if (early) return { level: 'ok', text: 'Rapide, mais normal au début : la créatine fait stocker 1 à 2 kg d\'eau dans les muscles.' };
    return { level: 'high', text: 'Trop rapide : risque de stocker du gras sur le ventre. Retire une collation.' };
  }

  // ---------- Sommeil ----------
  const totalStages = sl => Math.max(0, Math.ceil((toMin(sl.curWake) - toMin(sl.goalWake)) / sl.stepMin));
  const wakeAt = (sl, stage = sl.stage) => Math.max(toMin(sl.goalWake), toMin(sl.curWake) - Math.min(stage, totalStages(sl)) * sl.stepMin);
  const bedAt = (sl, stage = sl.stage) => wakeAt(sl, stage) - sl.inBed + 1440; // minutes depuis minuit du jour du réveil précédent
  const daysLeft = sl => Math.max(0, (totalStages(sl) - sl.stage) * sl.stepDays - sl.ok);
  const sleepLen = (bed, wake) => (toMin(wake) - toMin(bed) + 1440) % 1440;

  // Bilan du matin : le plan n'avance qu'après `stepDays` réveils réussis (≤ cible + 30 min)
  function checkIn(sl, date, bed, wake) {
    if (sl.log.some(l => l.date === date)) return null;
    const target = wakeAt(sl), success = toMin(wake) <= target + 30;
    sl.log.push({ date, bed, wake, target: fromMin(target), success });
    let advanced = false;
    if (success) {
      sl.ok++;
      if (sl.ok >= sl.stepDays && sl.stage < totalStages(sl)) { sl.stage++; sl.ok = 0; advanced = true; }
    } else sl.ok = 0;
    return { success, advanced };
  }

  // Horaires de la journée, calés sur le réveil (minutes depuis minuit du jour, peuvent dépasser 1440)
  function dayTimes(p, sl, stage = sl.stage) {
    const wake = wakeAt(sl, stage), bed = wake + 1440 - sl.inBed;
    const first = wake + 30, last = bed - 90, n = p.meals;
    const meals = Array.from({ length: n }, (_, i) => Math.round(first + (n > 1 ? (i * (last - first)) / (n - 1) : 0)));
    const water = [];
    for (let m = wake + 60; m <= bed - 120; m += p.waterEvery * 60) water.push(m);
    return { wake, bed, session: wake + p.sessionOffset, meals, water, creatine: first, caffeine: bed - 480, calm: bed - 60, weigh: wake + 15 };
  }

  // ---------- Rappels .ics ----------
  const icsText = t => String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const stampAt = (date, min) => `${addDays(date, Math.floor(min / 1440)).replace(/-/g, '')}T${fromMin(min).replace(':', '')}00`;

  // Jours datés tant que le plan sommeil avance (en supposant qu'il est suivi), puis événements récurrents.
  function buildIcs(s, startDate) {
    const p = s.profile, sl = s.sleep, ev = [];
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const per = Math.round(proteinTarget(p) / p.meals);
    const add = (uid, title, date, min, rrule, alarms = [0], desc = '') => {
      ev.push('BEGIN:VEVENT', `UID:${uid}@prise-de-masse`, `DTSTAMP:${stamp}`, `DTSTART:${stampAt(date, min)}`, 'DURATION:PT5M');
      if (rrule) ev.push(`RRULE:${rrule}`);
      ev.push(`SUMMARY:${icsText(title)}`);
      if (desc) ev.push(`DESCRIPTION:${icsText(desc)}`);
      alarms.forEach(a => ev.push('BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:${a ? `-PT${a}M` : 'PT0S'}`, `DESCRIPTION:${icsText(title)}`, 'END:VALARM'));
      ev.push('END:VEVENT');
    };
    const daily = (key, date, t, rrule) => {
      add(`seance-${key}`, '🏋️ Séance du jour', date, t.session, rrule);
      t.meals.forEach((m, i) => add(`repas${i}-${key}`, i === 0 ? `🍽️ Repas 1/${p.meals} + créatine ${p.creatineG} g` : i === p.meals - 1 ? `🥛 Collation protéinée avant de dormir (~${per} g)` : `🍽️ Repas ${i + 1}/${p.meals} · ~${per} g de protéines`, date, m, rrule));
      t.water.forEach((m, i) => add(`eau${i}-${key}`, '💧 Un verre d\'eau', date, m, rrule));
      add(`lit-${key}`, '🛏️ Au lit', date, t.bed, rrule, [30, 0], 'Lumière basse, Night Shift, rien de trop excitant à l\'écran.');
    };
    const total = totalStages(sl);
    let stage = sl.stage, ok = sl.ok, d = 0;
    for (; d < 60 && stage < total; d++) {
      const date = addDays(startDate, d), t = dayTimes(p, sl, stage);
      daily(date, date, t, null);
      if (weekday(date) === p.weighDay) add(`pesee-${date}`, '⚖️ Pesée (à jeun, après les toilettes)', date, t.weigh, null);
      if (++ok >= sl.stepDays) { stage++; ok = 0; }
    }
    const from = addDays(startDate, d), t = dayTimes(p, sl, stage);
    daily('r', from, t, 'FREQ=DAILY');
    const firstWeigh = addDays(from, (p.weighDay - weekday(from) + 7) % 7);
    add('pesee-r', '⚖️ Pesée (à jeun, après les toilettes)', firstWeigh, t.weigh, `FREQ=WEEKLY;BYDAY=${['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'][p.weighDay]}`);
    const lastPhoto = s.photoSessions.map(x => x.date).sort().pop() || startDate;
    const photoDate = daysBetween(startDate, addDays(lastPhoto, 30)) > 0 ? addDays(lastPhoto, 30) : startDate;
    add('photos-r', '📸 Photos du physique (même pièce, même lumière, même distance)', photoDate, dayTimes(p, sl).wake + 20, 'FREQ=DAILY;INTERVAL=30');
    // shortcut: pas de pliage des lignes > 75 octets (titres courts), iOS les accepte telles quelles
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Prise de masse//FR', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Prise de masse', ...ev, 'END:VCALENDAR'].join('\r\n') + '\r\n';
  }

  g.L = {
    pad, dayKey, addDays, daysBetween, weekday, toMin, fromMin, dur, GROUPS, EXERCISES, CYCLE, age, proteinTarget, suggestMeals, kcal,
    defaultProfile, defaultSleep, defaultState, validState, migrate, fromV1, exById, better, bestSet, record, sessionOn, slotIdx, nextSlot,
    todayPlan, threshold, progression, completeSession, skipSession, undoToday, adopt, groupsOn, streak, creatineStreak, day, dayStats,
    weightRate, weightVerdict, totalStages, wakeAt, bedAt, daysLeft, sleepLen, checkIn, dayTimes, buildIcs
  };
})(globalThis);
