// node test.js — vérifie la logique de l'appli
const assert = require('assert');
require('./logic.js');
const L = globalThis.L;

// Cycle : jamais deux fois le même groupe d'affilée (y compris J7 -> J1)
L.CYCLE.forEach((c, i) => assert.notStrictEqual(c.group, L.CYCLE[(i + 1) % L.CYCLE.length].group));
// Toutes les variantes et exercices du cycle existent
L.EXERCISES.forEach(e => e.next && assert(L.EXERCISES.some(x => x.id === e.next), e.next));
L.CYCLE.forEach(c => assert(L.EXERCISES.some(x => x.id === c.ex), c.ex));

const s = L.defaultState(70, '2026-12-01');
assert.strictEqual(L.proteinTarget(s.profile), 126);
assert.strictEqual(s.profile.meals, 4);
assert.deepStrictEqual(s.profile.mealTimes, ['08:30', '12:30', '16:30', '20:30']);
assert.strictEqual(s.profile.waterGlasses, 10);
assert(L.validState(s));
assert(!L.validState({ profile: { weight: 'x' } }));

// Séance 1 : premier record, le cycle avance
let m = L.todayMission(s, '2026-12-01');
assert.strictEqual(m.exId, 'pompes');
let r = L.completeSession(s, '2026-12-01', 'pompes', [{ reps: 15 }]);
assert(r.first && !r.isRecord && !r.prog);
assert.strictEqual(L.todayMission(s, '2026-12-02').exId, 'tractions');
// Saut : neutre pour la série
L.skipSession(s, '2026-12-02', 'tractions');
L.completeSession(s, '2026-12-03', 'goblet', [{ reps: 12, kg: 16 }]);
assert.strictEqual(L.streak(s, '2026-12-03'), 2);
assert.strictEqual(L.streak(s, '2026-12-05'), 0);
// Changement d'exercice du jour
s.override = { date: '2026-12-04', exId: 'pompes' };
assert.strictEqual(L.todayMission(s, '2026-12-04').exId, 'pompes');
// Record battu + progression au-delà de 20 reps
r = L.completeSession(s, '2026-12-04', 'pompes', [{ reps: 18 }, { reps: 22 }]);
assert(r.isRecord && r.best.reps === 22);
assert.deepStrictEqual(r.prog, { type: 'variant', to: 'pompes_sur' });
assert.strictEqual(s.override, null);
// Poids : plus lourd avec moins de reps peut être un record
assert(L.better(L.EXERCISES.find(e => e.id === 'goblet'), { reps: 10, kg: 20 }, { reps: 12, kg: 16 }));
// Annuler la séance du jour
const idx = s.cycleIdx; L.undoToday(s, '2026-12-04');
assert.strictEqual(s.cycleIdx, idx - 1);
assert.strictEqual(L.record(s, 'pompes').reps, 15);

// Protéines / créatine / XP
const d = L.day(s, '2026-12-04'); d.meals = [true, true, true, true]; d.water = 10; d.creatine = true;
const st = L.dayStats(s, '2026-12-04');
assert(st.protein >= st.proteinTarget - 2);
L.day(s, '2026-12-03').creatine = true;
assert.strictEqual(L.creatineStreak(s, '2026-12-04'), 2);
assert.strictEqual(L.xp(s).xp, 200 + 60 + 20); // 2 séances + jour complet (protéines, eau, créatine) + créatine la veille

// Poids : +0,35 kg/sem -> dans la cible
const w = [{ date: '2026-12-01', kg: 70 }, { date: '2026-12-08', kg: 70.35 }, { date: '2026-12-15', kg: 70.7 }];
assert(Math.abs(L.weightRate(w) - 0.35) < 1e-9);
assert.strictEqual(L.weightVerdict(L.weightRate(w)).level, 'ok');
assert.strictEqual(L.weightRate([w[0]]), null);

// .ics
const ics = L.buildIcs(s.profile, '2026-12-01');
assert(ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.endsWith('END:VCALENDAR\r\n'));
assert.strictEqual((ics.match(/BEGIN:VEVENT/g) || []).length, 1 + 4 + 7 + 1 + 1);
assert(ics.includes('DTSTART:20261201T080000') && ics.includes('RRULE:FREQ=WEEKLY;BYDAY=SU'));
// 01/12/2026 = mardi -> la pesée du dimanche démarre le 06/12
assert(/DTSTART:20261206T080000\r\nDURATION:PT5M\r\nRRULE:FREQ=WEEKLY;BYDAY=SU/.test(ics));
assert(L.buildIcs({ ...s.profile, weighDay: 2 }, '2026-12-01').includes('DTSTART:20261201T080000\r\nDURATION:PT5M\r\nRRULE:FREQ=WEEKLY;BYDAY=TU'));
assert.strictEqual((ics.match(/BEGIN:VALARM/g) || []).length, 14);

console.log('OK : tous les tests passent');
