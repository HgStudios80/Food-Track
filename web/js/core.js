// Logica pura: nessun accesso a pagina, archivio o rete.
import { FOODS } from "./foods.js";

export const DAYS = ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"];
export const MEALS = ["Colazione", "Spuntino", "Pranzo", "Merenda", "Cena"];
// Misure del corpo: [chiave, etichetta, unità, decimali, massimo accettato]
export const METRICS = [
  ["w", "Peso", "kg", 1, 400], ["fm", "Massa grassa", "kg", 1, 300], ["ffm", "Massa magra", "kg", 1, 300],
  ["smm", "Massa muscolo-scheletrica", "kg", 1, 200], ["asmm", "Massa muscolare appendicolare", "kg", 1, 150],
  ["bcm", "Massa cellulare", "kg", 1, 200], ["tbw", "Acqua totale", "L", 1, 200], ["ecw", "Acqua extracellulare", "L", 1, 100],
  ["icw", "Acqua intracellulare", "L", 1, 150], ["pha", "Angolo di fase", "°", 1, 20],
  ["bmr", "Metabolismo basale", "kcal", 0, 10000], ["tdee", "Dispendio giornaliero", "kcal", 0, 20000],
];
export const LOCK_CHOICES = [0, 1, 5];

export const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, "0")).join("");
const pad = n => String(n).padStart(2, "0");
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromIso = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (s, n) => { const d = fromIso(s); d.setDate(d.getDate() + n); return iso(d); };
export const dow = s => (fromIso(s).getDay() + 6) % 7;
export const isDate = s => typeof s === "string" && /^\d{4}-\d\d-\d\d$/.test(s) && s >= "1900" && iso(fromIso(s)) === s;
export const parseNum = v => { const n = typeof v === "number" ? v : parseFloat(String(v ?? "").trim().replace(",", ".")); return Number.isFinite(n) ? n : null; };
export const fmt = (n, d = 0) => (Math.abs(n) < 0.5 / 10 ** d ? 0 : n).toLocaleString("it-IT", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" });

export const emptyState = () => ({
  v: 1, foods: [], log: {}, water: {}, body: [], targets: { mode: "plan", k: 0, p: 0, c: 0, f: 0 }, settings: { lockMin: 1 },
  plan: Array.from({ length: 7 }, () => MEALS.map(n => ({ id: uid(), n, free: false, items: [] }))),
});

// ---------- calcoli ----------
export const ZERO = () => ({ k: 0, p: 0, c: 0, f: 0 });
export const add = (a, b) => ({ k: a.k + b.k, p: a.p + b.p, c: a.c + b.c, f: a.f + b.f });
export const nutr = (food, g) => food ? { k: food.k * g / 100, p: food.p * g / 100, c: food.c * g / 100, f: food.f * g / 100 } : ZERO();
export const foodMap = st => { const m = new Map(FOODS.map(f => [f.id, f])); for (const f of st.foods) m.set(f.id, f); return m; };

/** Quota di kcal da ogni macro, in percentuali intere che sommano a 100. null se non c'è nulla. */
export function macroPct(t) {
  const v = [t.p * 4, t.c * 4, t.f * 9], tot = v[0] + v[1] + v[2];
  if (!(tot > 0)) return null;
  const raw = v.map(x => x * 100 / tot), out = raw.map(Math.floor);
  const order = [0, 1, 2].sort((a, b) => (raw[b] - out[b]) - (raw[a] - out[a]));
  for (let i = 0, miss = 100 - out[0] - out[1] - out[2]; i < miss; i++) out[order[i]]++;
  return { p: out[0], c: out[1], f: out[2] };
}

export const planDay = (st, i, foods = foodMap(st)) =>
  st.plan[i].reduce((t, m) => m.free ? t : m.items.reduce((u, it) => add(u, nutr(foods.get(it.f), it.g)), t), ZERO());

/** Obiettivo della data: manuale, oppure somma del piano (media degli altri giorni se c'è un pasto libero). */
export function targetFor(st, date) {
  if (st.targets.mode === "manual") return st.targets.k > 0 ? { ...st.targets, src: "manual" } : null;
  const foods = foodMap(st), i = dow(date), has = d => st.plan[d].some(m => !m.free && m.items.length);
  if (!st.plan[i].some(m => m.free)) { const t = planDay(st, i, foods); return t.k > 0 ? { ...t, src: "plan" } : null; }
  const full = st.plan.map((_, d) => d).filter(d => has(d) && !st.plan[d].some(m => m.free));
  if (!full.length) return null;
  const s = full.reduce((t, d) => add(t, planDay(st, d, foods)), ZERO()), n = full.length;
  return { k: s.k / n, p: s.p / n, c: s.c / n, f: s.f / n, src: "avg" };
}

export const dayTotal = (st, date) => (st.log[date] || []).reduce((t, e) => add(t, nutr(e, e.g)), ZERO());

/** Acqua: per ogni data l'elenco delle quantità in ml, così si può annullare l'ultima. */
export const WATER = [500, 750], WATER_MAX = 5000;
export const waterTotal = (st, date) => (st.water[date] || []).reduce((s, x) => s + x, 0);

/** Ultimi n giorni fino a `end` compreso. */
export const series = (st, end, n) => Array.from({ length: n }, (_, i) => {
  const d = addDays(end, i - n + 1); return { d, n: (st.log[d] || []).length, t: dayTotal(st, d), w: waterTotal(st, d) };
});
export function average(rows) {
  const r = rows.filter(x => x.n); if (!r.length) return null;
  const s = r.reduce((t, x) => add(t, x.t), ZERO()), n = r.length;
  return { k: s.k / n, p: s.p / n, c: s.c / n, f: s.f / n, days: n };
}

/** Voce del diario: copia i valori per 100 g, così lo storico non cambia se l'alimento viene modificato. */
export const entry = (food, g, meal, ref) => ({ id: uid(), m: meal, ...(ref ? { r: ref } : {}), fid: food.id, n: food.n, u: food.u === "ml" ? "ml" : "g", g, k: food.k, p: food.p, c: food.c, f: food.f });

// ---------- validazione: ricostruisce ogni oggetto campo per campo ----------
const obj = x => x && typeof x === "object" && !Array.isArray(x);
const str = (x, max = 80) => typeof x === "string" ? x.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : "";
const num = (x, max) => typeof x === "number" && Number.isFinite(x) ? Math.min(Math.max(x, 0), max) : 0;
const id = x => typeof x === "string" && /^[a-z0-9-]{1,60}$/.test(x) ? x : uid();
const arr = (x, max) => Array.isArray(x) ? x.slice(0, max).filter(obj) : [];
const per100 = x => ({ k: num(x.k, 1000), p: num(x.p, 100), c: num(x.c, 100), f: num(x.f, 100) });
const cleanFood = x => ({ id: id(x.id), n: str(x.n) || "Alimento", ...per100(x), ...(x.u === "ml" ? { u: "ml" } : {}) });
const cleanMeal = m => ({
  id: id(m.id), n: str(m.n, 40) || "Pasto", free: m.free === true,
  items: arr(m.items, 40).filter(i => typeof i.f === "string").map(i => ({
    id: id(i.id), f: id(i.f), g: num(i.g, 5000),
    alts: arr(i.alts, 40).filter(a => typeof a.f === "string").map(a => ({ f: id(a.f), g: num(a.g, 5000) })),
  })),
});
const cleanPlan = p => Array.from({ length: 7 }, (_, i) => Array.isArray(p?.[i]) ? arr(p[i], 12).map(cleanMeal) : MEALS.map(n => cleanMeal({ n })));
export function cleanBody(x) {
  if (!obj(x) || !isDate(x.d)) return null;
  const o = { d: x.d };
  for (const [k, , , , max] of METRICS) if (typeof x[k] === "number" && x[k] > 0) o[k] = num(x[k], max);
  return Object.keys(o).length > 1 ? o : null;
}
const cleanBodies = a => [...new Map(arr(a, 5000).map(cleanBody).filter(Boolean).map(b => [b.d, b])).values()].sort((a, b) => a.d < b.d ? -1 : 1);

export function normalize(raw) {
  if (!obj(raw) || raw.v !== 1) throw new Error("Formato non riconosciuto");
  const st = emptyState();
  st.foods = [...new Map(arr(raw.foods, 3000).map(cleanFood).map(f => [f.id, f])).values()];
  st.plan = cleanPlan(raw.plan);
  if (obj(raw.log)) for (const d of Object.keys(raw.log).slice(0, 40000)) if (isDate(d)) {
    const l = arr(raw.log[d], 200).map(e => ({ id: id(e.id), m: str(e.m, 60), ...(typeof e.r === "string" ? { r: id(e.r) } : {}), fid: id(e.fid), n: str(e.n) || "Alimento", u: e.u === "ml" ? "ml" : "g", g: num(e.g, 5000), ...per100(e) }));
    if (l.length) st.log[d] = l;
  }
  if (obj(raw.water)) for (const d of Object.keys(raw.water).slice(0, 40000)) if (isDate(d) && Array.isArray(raw.water[d])) {
    const l = raw.water[d].slice(0, 100).map(x => num(x, WATER_MAX)).filter(x => x > 0);
    if (l.length) st.water[d] = l;
  }
  st.body = cleanBodies(raw.body);
  if (obj(raw.targets)) st.targets = { mode: raw.targets.mode === "manual" ? "manual" : "plan", k: num(raw.targets.k, 20000), p: num(raw.targets.p, 2000), c: num(raw.targets.c, 3000), f: num(raw.targets.f, 2000) };
  if (LOCK_CHOICES.includes(raw.settings?.lockMin)) st.settings.lockMin = raw.settings.lockMin;
  return st;
}

/** File "dati": aggiunge misure e alimenti e sostituisce il piano. Il diario non viene toccato. */
export function mergeData(st, raw) {
  if (!obj(raw) || raw.kind !== "food-tracking-data" || raw.v !== 1) throw new Error("Formato non riconosciuto");
  const out = structuredClone(st), n = { plan: false, body: 0 };
  if (Array.isArray(raw.foods)) { const m = new Map(out.foods.map(f => [f.id, f])); for (const f of arr(raw.foods, 3000).map(cleanFood)) m.set(f.id, f); out.foods = [...m.values()]; }
  if (Array.isArray(raw.plan)) { out.plan = cleanPlan(raw.plan); n.plan = true; }
  const b = cleanBodies(raw.body); n.body = b.length;
  out.body = cleanBodies([...out.body, ...b]);
  if (!n.plan && !n.body) throw new Error("Il file non contiene piano o misure");
  return { state: out, n };
}

// ---------- CSV ----------
// Un testo che inizia con = + - @ verrebbe eseguito come formula da un foglio di calcolo.
const cell = v => { let s = typeof v === "number" ? String(Math.round(v * 100) / 100).replace(".", ",") : String(v ?? ""); if (typeof v !== "number" && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
const rows = r => "\ufeff" + r.map(x => x.map(cell).join(";")).join("\r\n") + "\r\n";
export const diaryCsv = st => rows([["Data", "Pasto", "Alimento", "Quantità", "Unità", "kcal", "Proteine g", "Carboidrati g", "Grassi g"],
  ...[...new Set([...Object.keys(st.log), ...Object.keys(st.water)])].sort().flatMap(d => [
    ...(st.log[d] || []).map(e => { const t = nutr(e, e.g); return [d, e.m, e.n, e.g, e.u, t.k, t.p, t.c, t.f]; }),
    ...(st.water[d] ? [[d, "Acqua", "Acqua", waterTotal(st, d), "ml", 0, 0, 0, 0]] : [])])]);
export const bodyCsv = st => rows([["Data", ...METRICS.map(m => `${m[1]} (${m[2]})`)], ...st.body.map(b => [b.d, ...METRICS.map(m => b[m[0]] ?? "")])]);
