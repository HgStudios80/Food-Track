import test from "node:test"; import assert from "node:assert/strict";
import * as C from "../web/js/core.js"; import { FOODS } from "../web/js/foods.js";

const food = { id: "x", n: "X", k: 200, p: 10, c: 20, f: 8 };
function sample() {
  const st = C.emptyState(); st.foods = [food];
  for (let i = 0; i < 7; i++) st.plan[i][0].items = [{ id: "a" + i, f: "x", g: i === 5 ? 50 : 100, alts: [] }];
  return st;
}
test("alimenti: id unici e kcal coerenti con i macro", () => {
  assert.equal(new Set(FOODS.map(f => f.id)).size, FOODS.length);
  for (const f of FOODS) { const e = f.p * 4 + f.c * 4 + f.f * 9 + (f.a || 0) * 7; assert.ok(Math.abs(e - f.k) <= Math.max(8, f.k * 0.15), `${f.id}: ${f.k} contro ${e}`); assert.ok(f.p + f.c + f.f <= 100, f.id); }
});
test("percentuali dei macro sommano a 100", () => {
  assert.deepEqual(C.macroPct({ p: 25, c: 50, f: 0 }), { p: 33, c: 67, f: 0 });
  const r = C.macroPct({ p: 9, c: 9, f: 4 }); assert.equal(r.p + r.c + r.f, 100);
  assert.equal(C.macroPct(C.ZERO()), null);
});
test("obiettivo: somma del piano, media se c'è un pasto libero, manuale", () => {
  const st = sample();
  assert.equal(C.targetFor(st, "2026-12-28").k, 200); // lunedì
  assert.equal(C.targetFor(st, "2027-01-02").k, 100); // sabato
  st.plan[5][4].free = true;
  assert.deepEqual([C.targetFor(st, "2027-01-02").k, C.targetFor(st, "2027-01-02").src], [200, "avg"]);
  st.targets = { mode: "manual", k: 2000, p: 1, c: 1, f: 1 }; assert.equal(C.targetFor(st, "2026-12-28").k, 2000);
  assert.equal(C.targetFor(C.emptyState(), "2026-12-28"), null);
});
test("alimento del piano non più esistente: vale zero e non blocca", () => {
  const st = sample(); st.foods = []; assert.equal(C.planDay(st, 0).k, 0); assert.equal(C.targetFor(st, "2026-12-28"), null);
});
test("lo storico non cambia se cambia l'alimento", () => {
  const st = sample(); st.log["2026-12-28"] = [C.entry(food, 150, "Cena")]; st.foods = [{ ...food, k: 999 }];
  assert.equal(C.dayTotal(st, "2026-12-28").k, 300);
});
test("serie e media ignorano i giorni vuoti", () => {
  const st = sample(); st.log["2026-12-28"] = [C.entry(food, 100, "")]; const s = C.series(st, "2026-12-29", 7);
  assert.equal(s.length, 7); assert.equal(s[0].d, "2026-12-23"); assert.deepEqual([C.average(s).k, C.average(s).days], [200, 1]);
});
test("date attraverso cambio ora e anno", () => {
  assert.equal(C.addDays("2026-03-28", 2), "2026-03-30"); assert.equal(C.addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(C.dow("2026-12-28"), 0); assert.equal(C.isDate("2026-02-30"), false);
});
test("normalize ripulisce dati ostili e fa andata e ritorno", () => {
  const st = sample(); st.log["2026-12-28"] = [C.entry(food, 100, "Cena")];
  assert.deepEqual(C.normalize(JSON.parse(JSON.stringify(st))), st);
  const bad = C.normalize(JSON.parse('{"v":1,"__proto__":{"x":1},"foods":[{"id":"<img>","n":"<b>","k":1e9,"p":-5,"c":"9","f":null},7],"log":{"oggi":[{}],"2026-12-28":"x"},"plan":[null,"a"],"body":[{"d":"2026-99-01","w":70},{"d":"2026-01-01","w":1e9}],"settings":{"lockMin":999}}'));
  assert.match(bad.foods[0].id, /^[a-z0-9]+$/); assert.equal(bad.foods[0].k, 1000); assert.equal(bad.foods[0].p, 0);
  assert.deepEqual(bad.log, {}); assert.equal(bad.plan.length, 7); assert.deepEqual(bad.body, [{ d: "2026-01-01", w: 400 }]); assert.equal(bad.settings.lockMin, 1);
  for (const x of [null, [], "a", { v: 2 }]) assert.throws(() => C.normalize(x));
});
test("mergeData: aggiunge misure, sostituisce il piano, non tocca il diario", () => {
  const st = sample(); st.log["2026-12-28"] = [C.entry(food, 100, "Cena")]; st.body = [{ d: "2026-01-01", w: 70 }];
  const { state, n } = C.mergeData(st, { kind: "food-tracking-data", v: 1, body: [{ d: "2026-02-01", w: 71 }, { d: "2026-01-01", w: 72 }] });
  assert.deepEqual(state.body, [{ d: "2026-01-01", w: 72 }, { d: "2026-02-01", w: 71 }]); assert.deepEqual(state.log, st.log); assert.deepEqual(state.plan, st.plan); assert.equal(n.body, 2);
  assert.throws(() => C.mergeData(st, { kind: "food-tracking-data", v: 1 })); assert.throws(() => C.mergeData(st, { v: 1 }));
});
test("CSV: niente formule, decimali con virgola", () => {
  const st = sample(); st.log["2026-12-28"] = [{ ...C.entry(food, 12.5, "=1+1"), n: 'a"b' }]; const s = C.diaryCsv(st);
  assert.ok(s.includes(`"'=1+1"`)); assert.ok(s.includes('"a""b"')); assert.ok(s.includes('"12,5"'));
});
test("acqua: totale, pulizia, archivi vecchi senza acqua, CSV", () => {
  const st = sample(); st.water["2026-12-28"] = [500, 750]; assert.equal(C.waterTotal(st, "2026-12-28"), 1250); assert.equal(C.series(st, "2026-12-28", 7).at(-1).w, 1250);
  assert.deepEqual(C.normalize(JSON.parse(JSON.stringify(st))), st);
  const { water, ...old } = st; assert.deepEqual(C.normalize(old).water, {});
  assert.deepEqual(C.normalize({ v: 1, water: { "2026-12-28": [500, -3, "x", 1e9], oggi: [500], "2026-12-27": "x" } }).water, { "2026-12-28": [500, 5000] });
  assert.ok(C.diaryCsv(st).includes('"2026-12-28";"Acqua";"Acqua";"1250";"ml"')); assert.equal(C.dayTotal(st, "2026-12-28").k, 0);
});
test("numeri scritti all'italiana", () => { assert.equal(C.parseNum("12,5"), 12.5); assert.equal(C.parseNum(""), null); assert.equal(C.fmt(1234.5, 1), "1.234,5"); });
