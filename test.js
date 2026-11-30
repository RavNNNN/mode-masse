// node test.js — vérifie la logique de l'appli
const assert = require('assert');
require('./logic.js');
const L = globalThis.L;
const T = '2026-11-30';

// Cycle : deux jours consécutifs ne partagent aucun groupe musculaire (y compris J7 -> J1)
const groups = c => new Set(c.exs.map(id => L.EXERCISES.find(e => e.id === id).group));
L.CYCLE.forEach((c, i) => {
  const a = groups(c), b = groups(L.CYCLE[(i + 1) % L.CYCLE.length]);
  assert(![...a].some(x => b.has(x)), `J${i + 1} et J${i + 2} partagent un groupe`);
  assert.strictEqual(c.exs.length, 3);
});
L.EXERCISES.forEach(e => ['next', 'easier'].forEach(k => e[k] && assert(L.EXERCISES.some(x => x.id === e[k]), e[k])));

// Profil réel : 64,1 kg, 1,79 m, né le 08/06/2006
const s = L.defaultState({ weight: 64.1, height: 179, birth: '2006-06-08', sex: 'h', curBed: '04:15', curWake: '13:00', goalWake: '09:00' }, T);
assert.strictEqual(L.age('2006-06-08', T), 20);
assert.strictEqual(L.age('2006-06-08', '2026-06-07'), 19);
assert.strictEqual(L.proteinTarget(s.profile), 128);
assert.strictEqual(s.profile.meals, 4);
assert.strictEqual(s.profile.waterGlasses, 9);
assert.strictEqual(L.kcal(s.profile, T), 2650);
assert(L.validState(s));
assert(!L.validState({ v: 2, profile: { weight: 'x' } }));

// Sommeil : 13h -> 9h par pas de 20 min = 12 étapes, 24 jours
const sl = s.sleep;
assert.strictEqual(L.totalStages(sl), 12);
assert.strictEqual(L.fromMin(L.wakeAt(sl)), '13:00');
assert.strictEqual(L.fromMin(L.bedAt(sl)), '04:30');
assert.strictEqual(L.daysLeft(sl), 24);
assert.strictEqual(L.sleepLen('04:30', '13:00'), 510);
let r = L.checkIn(sl, '2026-12-01', '04:20', '13:10');
assert(r.success && !r.advanced);
assert.strictEqual(L.checkIn(sl, '2026-12-01', '04:20', '13:10'), null); // un seul bilan par jour
r = L.checkIn(sl, '2026-12-02', '04:40', '13:05');
assert(r.advanced && sl.stage === 1 && L.fromMin(L.wakeAt(sl)) === '12:40');
r = L.checkIn(sl, '2026-12-03', '05:30', '14:00'); // raté : le plan attend
assert(!r.success && sl.stage === 1 && sl.ok === 0);
assert.strictEqual(L.fromMin(L.wakeAt({ ...sl, stage: 99 })), '09:00');
assert.strictEqual(L.fromMin(L.bedAt({ ...sl, stage: 99 })), '00:30');

// Horaires calés sur le réveil (étape 0)
const t = L.dayTimes(s.profile, { ...sl, stage: 0 });
assert.deepStrictEqual(t.meals.map(L.fromMin), ['13:30', '18:00', '22:30', '03:00']);
assert.strictEqual(t.water.length, 7);
assert.strictEqual(L.fromMin(t.session), '14:00');

// Séance de 3 exercices : records, variante plus dure, variante plus facile
let plan = L.todayPlan(s, T);
assert.deepStrictEqual(plan.exs, ['pompes', 'dev_sol', 'elev_lat']);
let res = L.completeSession(s, T, [
  { exId: 'pompes', sets: [{ reps: 4 }] }, { exId: 'dev_sol', sets: [{ reps: 10, kg: 8 }] }, { exId: 'elev_lat', sets: [{ reps: 12, kg: 4 }] }]);
assert(res.every(x => x.first));
assert.deepStrictEqual(res[0].prog, { type: 'easier', to: 'pompes_incl' });
assert.deepStrictEqual(L.todayPlan(s, '2026-12-01').exs, ['tractions', 'rowing', 'ytw']);
assert(L.groupsOn(s, T).has('push'));
L.skipSession(s, '2026-12-01');
assert.strictEqual(L.streak(s, '2026-12-01'), 1);
s.cycleIdx = 7; // retour au J1
res = L.completeSession(s, '2026-12-08', [{ exId: 'pompes', sets: [{ reps: 22 }] }, { exId: 'dev_sol', sets: [{ reps: 8, kg: 10 }] }, { exId: 'elev_lat', sets: [{ reps: 10, kg: 4 }] }]);
assert(res[0].isRecord && res[1].isRecord && !res[2].isRecord);
assert.deepStrictEqual(res[0].prog, { type: 'harder', to: 'pompes_sur' });
L.adopt(s, 'pompes', 'pompes_sur');
assert.strictEqual(s.cycle[0].exs[0], 'pompes_sur');
const idx = s.cycleIdx; L.undoToday(s, '2026-12-08');
assert.strictEqual(s.cycleIdx, idx - 1);

// Migration depuis la version 1
const v1 = { profile: { weight: 70 }, sessions: [{ date: '2026-11-29', exId: 'pompes', name: 'Pompes', sets: [{ reps: 15 }] }], days: { '2026-11-29': { meals: [true], extra: 0, water: 3, creatine: true } }, weights: [{ date: '2026-11-29', kg: 70 }] };
const m = L.fromV1(v1, T);
assert(L.validState(m) && L.record(m, 'pompes').reps === 15 && m.days['2026-11-29'].water === 3);

// Poids : cible propre 0,2-0,4 kg/sem ; rapide au début = eau (créatine)
assert.strictEqual(L.weightVerdict(0.3, 40).level, 'ok');
assert.strictEqual(L.weightVerdict(0.7, 10).level, 'ok');
assert.strictEqual(L.weightVerdict(0.7, 40).level, 'high');
assert.strictEqual(L.weightVerdict(0.1, 40).level, 'low');

// .ics : jours datés pendant le plan (24 j), puis récurrents
const s2 = L.defaultState({ weight: 64.1, height: 179, birth: '2006-06-08', sex: 'h' }, T);
const ics = L.buildIcs(s2, T);
assert(ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.endsWith('END:VCALENDAR\r\n'));
assert(ics.includes('UID:seance-2026-11-30@') && ics.includes('UID:seance-2026-12-23@') && !ics.includes('UID:seance-2026-12-24@'));
assert(/UID:seance-r@prise-de-masse\r\nDTSTAMP:\d+T\d+Z\r\nDTSTART:20261224T100000\r\nDURATION:PT5M\r\nRRULE:FREQ=DAILY/.test(ics));
assert(ics.includes('DTSTART:20261201T043000'), 'coucher après minuit = lendemain');
assert(/DTSTART:20261227T\d+\r\nDURATION:PT5M\r\nRRULE:FREQ=WEEKLY;BYDAY=SU/.test(ics), 'pesée récurrente un dimanche');
assert(ics.includes('RRULE:FREQ=DAILY;INTERVAL=30'));
assert.strictEqual((ics.match(/BEGIN:VEVENT/g) || []).length, (ics.match(/END:VEVENT/g) || []).length);

console.log('OK : tous les tests passent');
