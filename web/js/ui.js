import * as C from "./core.js";
import * as V from "./vault.js";
import * as N from "./native.js";
import * as store from "./store.js";
import * as G from "./charts.js";

const { fmt, METRICS, DAYS } = C, $ = id => document.getElementById(id), view = $("view"), sheet = $("sheet");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const today = () => C.iso(new Date());
let st = null, dek = null, tab = "oggi", date = today(), range = 7, sel = null, metric = "w", pday = C.dow(today()), queue = Promise.resolve(), hiddenAt = 0;
const acts = {};

// ---------- salvataggio ----------
let tt; function toast(m) { const t = $("toast"); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, 3500); }
function save() {
  const s = st, k = dek; if (!s || !k) return queue;
  return queue = queue.then(async () => store.put({ data: await V.seal(k, s) })).catch(() => toast("Salvataggio non riuscito. Libera spazio e riprova."));
}
const commit = () => { save(); render(); };

// ---------- pannello ----------
function open(html, onSubmit) {
  sheet.innerHTML = `<form class="stack" novalidate>${html}</form>`;
  const f = sheet.firstChild;
  f.addEventListener("submit", async e => { e.preventDefault(); const b = f.querySelector("[type=submit]"); if (!onSubmit || b?.disabled) return; if (b) b.disabled = true; try { await onSubmit(f); } catch (x) { fail(x.message || "Operazione non riuscita"); } finally { if (b) b.disabled = false; } });
  if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
}
const close = () => { if (sheet.open) sheet.close(); sheet.innerHTML = ""; };
sheet.addEventListener("cancel", e => { e.preventDefault(); close(); });
sheet.addEventListener("click", e => { if (e.target === sheet) close(); });
const fail = m => { const p = sheet.querySelector(".err") || view.querySelector(".err"); if (p) p.textContent = m; else toast(m); };
const title = t => `<div class="row between"><h2>${esc(t)}</h2><button type="button" class="ico" data-a="close" aria-label="Chiudi">×</button></div>`;
const ERR = '<p class="err" role="alert"></p>';
acts.close = close;
const numField = (n, l, v, x = "") => `<label>${l}<input name="${n}" inputmode="decimal" autocomplete="off" value="${v == null ? "" : String(v).replace(".", ",")}" ${x}></label>`;
function readNum(f, n, max, label, opt) {
  const raw = f.elements[n].value.trim(), v = C.parseNum(raw);
  if (opt && raw === "") return null;
  if (v === null || v < 0 || v > max || !/^\d+([.,]\d+)?$/.test(raw)) { f.elements[n].focus(); throw new Error(`${label}: inserisci un numero tra 0 e ${fmt(max)}.`); }
  return v;
}
const readG = f => { const g = readNum(f, "g", 5000, "Quantità"); if (!g) throw new Error("La quantità deve essere maggiore di zero."); return g; };

// ---------- blocco ----------
const pinField = (n, l, auto = "off") => `<label>${l}<input name="${n}" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="12" autocomplete="${auto}"></label>`;
function newPin(f) {
  const a = f.elements.a.value;
  if (!/^\d+$/.test(a) || a.length < V.PIN_MIN) throw new Error(`Il PIN deve avere almeno ${V.PIN_MIN} cifre.`);
  if (V.weakPin(a)) throw new Error("Questo PIN è troppo facile da indovinare.");
  if (a !== f.elements.b.value) throw new Error("I due PIN non coincidono.");
  return a;
}
function lockForm(html, fn) {
  $("tabs").hidden = true; close(); view.innerHTML = `<form class="lock" novalidate>${html}</form>`;
  const f = view.firstChild; f.addEventListener("submit", async e => { e.preventDefault(); const b = f.querySelector("[type=submit]"); if (b.disabled) return; b.disabled = true; try { await fn(f); } catch (x) { fail(x.message || "Operazione non riuscita"); } finally { b.disabled = false; } });
}
async function start() {
  try {
    const wrap = await store.get("wrap");
    if (!wrap) return welcome();
    const dev = await N.getDevice();
    if (!dev) return lost();
    await askPin(wrap, dev);
  } catch (e) { lost(e); }
}
function welcome() {
  lockForm(`<h1>Food Tracking</h1><p>I tuoi dati restano su questo telefono, cifrati. Scegli un PIN per proteggerli.</p>
    ${pinField("a", "PIN (almeno 6 cifre)", "new-password")}${pinField("b", "Ripeti il PIN", "new-password")}
    <p class="mut">Il PIN non si può recuperare. Se lo dimentichi servono un backup e la sua password.</p>${ERR}<button type="submit" class="pri wide">Crea PIN</button>`, async f => {
    const pin = newPin(f), dev = V.newSecret(), r = await V.createVault(pin, dev), s = C.emptyState();
    await N.setDevice(dev);
    if (await N.getDevice() !== dev) throw new Error("Il telefono non riesce a custodire la chiave.");
    await store.put({ wrap: r.wrap, data: await V.seal(r.dek, s), fails: { n: 0, until: 0 } });
    navigator.storage?.persist?.(); dek = r.dek; st = s; enter();
    if (await N.bioAvailable()) open(title("Usare l'impronta?") + `<p>Puoi sbloccare l'app con l'impronta al posto del PIN. Il PIN resta sempre valido.</p>${ERR}<div class="row"><button type="button" data-a="close">Non ora</button><button type="submit" class="pri">Attiva</button></div>`, async () => { await N.bioSave(await V.exportDek(dek)); close(); toast("Impronta attivata"); });
  });
}
function lost() {
  lockForm(`<h1>Dati non leggibili</h1><p>La chiave custodita da Android non è disponibile su questo telefono. Può succedere dopo un ripristino o un cambio di telefono.</p><p>Per ripartire elimina i dati illeggibili e importa un backup.</p>${ERR}<button type="submit" class="danger wide">Elimina e riparti</button>`, async () => { if (confirm("Eliminare i dati illeggibili da questo telefono?")) await wipeAll(); });
}
async function askPin(wrap, dev) {
  const bio = await N.bioSaved();
  lockForm(`<h1>Food Tracking</h1>${pinField("pin", "PIN", "current-password")}${ERR}<button type="submit" class="pri wide">Sblocca</button>${bio ? '<button type="button" class="wide" data-a="bio">Usa l\'impronta</button>' : ""}`, async f => {
    const c = await store.get("fails") || { n: 0, until: 0 }, now = Date.now();
    // se l'orologio è stato spostato indietro l'attesa non supera comunque quella prevista
    const left = Math.min(c.until - now, V.waitMs(c.n)); if (left > 0) throw new Error(`Troppi tentativi. Riprova tra ${left > 60000 ? Math.ceil(left / 60000) + " min" : Math.ceil(left / 1000) + " s"}.`);
    const pin = f.elements.pin.value; f.elements.pin.value = "";
    if (!/^\d{6,12}$/.test(pin)) throw new Error("Inserisci il PIN.");
    const n = c.n + 1; await store.put({ fails: { n, until: now + V.waitMs(n) } }); // contato prima: chiudere l'app non regala tentativi
    let k; try { k = await V.openWithPin(wrap, pin, dev); } catch { throw new Error("PIN errato."); }
    await unlock(k);
  });
  acts.bio = async () => { try { await unlock(await V.importDek(await N.bioRead())); } catch (e) { if (!["16", "17", "15"].includes(String(e?.code))) fail("Impronta non disponibile: usa il PIN."); } };
  if (bio && document.visibilityState === "visible") acts.bio();
}
async function unlock(k) { const s = C.normalize(await V.open(k, await store.get("data"))); dek = k; st = s; await store.put({ fails: { n: 0, until: 0 } }); enter(); }
function enter() { date = today(); pday = C.dow(date); tab = "oggi"; $("tabs").hidden = false; render(); }
function lock() { if (!dek) return; dek = null; st = null; close(); view.innerHTML = ""; $("toast").hidden = true; queue.then(start); }
async function wipeAll() { await queue; st = null; dek = null; await store.clear(); await N.wipe(); location.reload(); }
let lockTimer;
document.addEventListener("visibilitychange", () => {
  clearTimeout(lockTimer); if (!dek) return;
  // con una finestra di sistema aperta (file, condivisione) l'app concede almeno 5 minuti
  const ms = Math.max(st.settings.lockMin * 60000, N.busy ? 300000 : 0);
  if (document.hidden) { hiddenAt = Date.now(); lockTimer = setTimeout(lock, ms); }
  else { if (hiddenAt && Date.now() - hiddenAt >= ms) lock(); hiddenAt = 0; setTimeout(() => { if (!document.hidden) N.setBusy(false); }, 1500); }
});

// ---------- parti comuni ----------
const legend = '<p class="mut sm"><i class="dot p"></i>Proteine &nbsp;<i class="dot c"></i>Carboidrati &nbsp;<i class="dot f"></i>Grassi</p>';
const macros = (t, goal) => { const m = C.macroPct(t); return `<div class="mac">${[["p", "Proteine"], ["c", "Carboidrati"], ["f", "Grassi"]].map(([k, l]) => `<div><span class="mut sm">${l}</span><b>${fmt(t[k])} g</b><span class="mut sm">${goal && goal[k] ? `di ${fmt(goal[k])} · ` : ""}${m ? m[k] + "%" : "–"}</span>${goal && goal[k] ? G.bar(t[k], goal[k], "m-" + k) : ""}</div>`).join("")}</div>`; };
const gear = '<button class="ico" data-a="settings" aria-label="Impostazioni">⚙</button>';
const dayLabel = d => { const t = today(); return d === t ? "Oggi" : d === C.addDays(t, -1) ? "Ieri" : d === C.addDays(t, 1) ? "Domani" : C.fromIso(d).toLocaleDateString("it-IT", { weekday: "long" }); };
const longDate = d => C.fromIso(d).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });

function render() {
  if (!st) return;
  view.innerHTML = { oggi: vOggi, grafici: vGrafici, fisico: vFisico, piano: vPiano }[tab]();
  for (const b of $("tabs").children) b.dataset.x === tab ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current");
}
acts.tab = x => { tab = x; sel = null; render(); scrollTo(0, 0); };

// ---------- Oggi ----------
const logOf = () => st.log[date] || [];
const setLog = l => { if (l.length) st.log[date] = l; else delete st.log[date]; commit(); };
function vOggi() {
  const foods = C.foodMap(st), t = C.dayTotal(st, date), goal = C.targetFor(st, date), meals = st.plan[C.dow(date)], log = logOf(), used = new Set();
  const row = (e, it) => {
    const f = e || foods.get(it.f), g = (e || it).g, u = e ? e.u : f?.u || "g";
    return `<div class="item">${it ? `<button class="tick" data-a="tick" data-x="${it.id}" aria-pressed="${!!e}" aria-label="Segna ${esc(f?.n || "alimento")}">✓</button>` : ""}
      <button class="body" data-a="${e ? "editEntry" : "swap"}" data-x="${e ? e.id : it.id}">${esc(f?.n || "Alimento eliminato")}<span class="sm">${fmt(g, g % 1 ? 1 : 0)} ${u} · ${fmt(C.nutr(f, g).k)} kcal</span></button>
      ${it?.alts.length ? `<button class="txt" data-a="swap" data-x="${it.id}">Cambia</button>` : ""}</div>`;
  };
  const cards = meals.map(m => {
    const items = m.free ? [] : m.items, rows = items.map(it => { const e = log.find(x => x.r === it.id); if (e) used.add(e.id); return row(e, it); });
    const extra = log.filter(x => !used.has(x.id) && x.m === m.n && !meals.some(q => !q.free && q.items.some(i => i.id === x.r)));
    extra.forEach(x => used.add(x.id));
    const kc = log.filter(x => used.has(x.id) && (x.m === m.n)).reduce((s, x) => s + C.nutr(x, x.g).k, 0), all = items.length && items.every(i => log.some(x => x.r === i.id));
    return `<section class="card"><div class="row between"><h2>${esc(m.n)}</h2><span class="mut">${kc ? fmt(kc) + " kcal" : m.free ? "Pasto libero" : ""}</span></div>
      ${rows.join("")}${extra.map(e => row(e)).join("")}
      <div class="row">${items.length && !all ? `<button data-a="tickAll" data-x="${m.id}">Segna tutto</button>` : ""}<button data-a="addExtra" data-x="${m.id}">Aggiungi cibo</button></div></section>`;
  });
  const rest = log.filter(x => !used.has(x.id));
  if (rest.length) cards.push(`<section class="card"><h2>Altro</h2>${rest.map(e => row(e)).join("")}</section>`);
  const empty = !st.plan.flat().some(m => m.items.length) ? `<section class="card"><h2>Comincia dal piano</h2><p class="mut">Importa un file con piano e misure, oppure crea il piano a mano.</p><div class="row"><button class="pri" data-a="import">Importa file</button><button data-a="tab" data-x="piano">Crea piano</button></div></section>` : "";
  return `<header class="head date"><button class="ico" data-a="day" data-x="-1" aria-label="Giorno prima">‹</button><div class="grow"><h1>${dayLabel(date)}</h1><button class="txt" data-a="goDate">${longDate(date)}</button></div><button class="ico" data-a="day" data-x="1" aria-label="Giorno dopo">›</button>${gear}</header>${empty}
    <section class="card"><p class="big">${fmt(t.k)} <small>${goal ? `/ ${fmt(goal.k)} ` : ""}kcal</small></p>${goal ? G.bar(t.k, goal.k, "k") : ""}${macros(t, goal)}${goal?.src === "avg" ? '<p class="mut sm">Oggi c\'è un pasto libero: l\'obiettivo è la media degli altri giorni del piano.</p>' : ""}</section>${waterCard()}${cards.join("")}`;
}
const liters = ml => fmt(ml / 1000, ml % 100 ? 2 : 1);
function waterCard() {
  const l = st.water[date] || [];
  return `<section class="card"><div class="row between"><h2>Acqua</h2>${l.length ? `<button class="txt" data-a="waterUndo">Annulla ${fmt(l.at(-1))} ml</button>` : ""}</div>
    <p class="big">${liters(C.waterTotal(st, date))} <small>litri</small></p>
    <div class="row">${C.WATER.map(q => `<button data-a="water" data-x="${q}">+ ${q} ml</button>`).join("")}<button data-a="waterOther">Altro</button></div></section>`;
}
const setWater = l => { if (l.length) st.water[date] = l; else delete st.water[date]; commit(); };
const addWater = ml => { const l = st.water[date] || []; if (l.length >= 100) throw new Error("Troppe voci per questo giorno."); setWater([...l, ml]); };
acts.water = x => { try { addWater(+x); } catch (e) { toast(e.message); } };
acts.waterUndo = () => setWater((st.water[date] || []).slice(0, -1));
acts.waterOther = () => { open(title("Aggiungi acqua") + numField("g", "Quantità (ml)", "") + `${ERR}<button type="submit" class="pri wide">Aggiungi</button>`, f => { const g = readNum(f, "g", C.WATER_MAX, "Quantità"); if (!g) throw new Error("La quantità deve essere maggiore di zero."); addWater(g); close(); }); sheet.querySelector("[name=g]").focus(); };
const findItem = x => { for (const m of st.plan[C.dow(date)]) { const it = m.items.find(i => i.id === x); if (it) return { m, it }; } return {}; };
acts.day = x => { date = C.addDays(date, +x); render(); };
acts.goDate = () => open(title("Vai alla data") + `<label>Data<input type="date" name="d" value="${date}"></label>${ERR}<button type="submit" class="pri wide">Vai</button>`, f => { if (!C.isDate(f.elements.d.value)) throw new Error("Scegli una data."); date = f.elements.d.value; close(); render(); });
acts.tick = x => {
  const { m, it } = findItem(x), l = logOf(), e = l.find(q => q.r === x);
  if (e) return setLog(l.filter(q => q !== e));
  const f = C.foodMap(st).get(it.f); if (!f) return toast("Alimento eliminato: scegline un altro nel piano.");
  setLog([...l, C.entry(f, it.g, m.n, it.id)]);
};
acts.tickAll = x => { const m = st.plan[C.dow(date)].find(q => q.id === x), l = logOf(), foods = C.foodMap(st); setLog([...l, ...m.items.filter(i => !l.some(q => q.r === i.id) && foods.has(i.f)).map(i => C.entry(foods.get(i.f), i.g, m.n, i.id))]); };
acts.swap = x => {
  const { m, it } = findItem(x), foods = C.foodMap(st), opts = [it, ...it.alts].filter(o => foods.has(o.f));
  open(title("Scegli l'alimento") + `<div class="list">${opts.map((o, i) => `<button type="button" class="li" data-a="swapTo" data-x="${i}">${esc(foods.get(o.f).n)}<span class="sm">${fmt(o.g, o.g % 1 ? 1 : 0)} ${foods.get(o.f).u || "g"} · ${fmt(C.nutr(foods.get(o.f), o.g).k)} kcal</span></button>`).join("")}</div><button type="button" class="wide" data-a="swapOther">Un altro alimento</button>`);
  const put = (f, g) => { const l = logOf(), e = C.entry(f, g, m.n, it.id), i = l.findIndex(q => q.r === it.id); setLog(i < 0 ? [...l, e] : l.with(i, e)); close(); };
  acts.swapTo = i => put(foods.get(opts[i].f), opts[i].g); acts.swapOther = () => pickFood(put);
};
acts.addExtra = x => { const m = st.plan[C.dow(date)].find(q => q.id === x); pickFood((f, g) => { setLog([...logOf(), C.entry(f, g, m.n)]); close(); }); };
acts.editEntry = x => {
  const e = logOf().find(q => q.id === x);
  open(title(e.n) + numField("g", `Quantità (${e.u})`, e.g) + `<p class="mut">${fmt(e.k)} kcal ogni 100 ${e.u}</p>${ERR}<div class="row"><button type="button" class="danger" data-a="delEntry">Rimuovi</button><button type="submit" class="pri">Salva</button></div>`, f => { const g = readG(f); setLog(logOf().map(q => q.id === x ? { ...q, g } : q)); close(); });
  acts.delEntry = () => { setLog(logOf().filter(q => q.id !== x)); close(); };
};

// ---------- scelta e modifica degli alimenti ----------
const norm = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function foodList(q, max = 60) { const w = norm(q).split(/\s+/).filter(Boolean); return [...C.foodMap(st).values()].filter(f => w.every(x => norm(f.n).includes(x))).sort((a, b) => a.n.localeCompare(b.n, "it")).slice(0, max); }
function search(head, onPick, foot = "") {
  open(title(head) + `<input type="search" name="q" placeholder="Cerca alimento" aria-label="Cerca alimento" autocomplete="off"><div class="list" id="res"></div>${foot}<button type="button" class="wide" data-a="newFood">Nuovo alimento</button>`);
  const inp = sheet.querySelector("[name=q]"), draw = () => { const l = foodList(inp.value); $("res").innerHTML = l.map(f => `<button type="button" class="li" data-a="pickRes" data-x="${f.id}">${esc(f.n)}<span class="sm">${fmt(f.k)} kcal · P ${fmt(f.p, 1)} · C ${fmt(f.c, 1)} · G ${fmt(f.f, 1)} ogni 100 ${f.u || "g"}</span></button>`).join("") || '<p class="mut">Nessun risultato: creane uno nuovo.</p>'; };
  inp.addEventListener("input", draw); draw();
  acts.pickRes = x => onPick(C.foodMap(st).get(x)); acts.newFood = () => foodForm({ n: inp.value }, onPick);
}
function pickFood(cb, g0 = "") {
  search("Aggiungi cibo", f => { open(title(f.n) + numField("g", `Quantità (${f.u || "g"})`, g0) + `<p class="mut">${fmt(f.k)} kcal ogni 100 ${f.u || "g"}</p>${ERR}<button type="submit" class="pri wide">Aggiungi</button>`, q => cb(f, readG(q))); sheet.querySelector("[name=g]").focus(); });
}
function foodForm(f, done) {
  open(title(f.id ? "Modifica alimento" : "Nuovo alimento") + `<label>Nome<input name="n" maxlength="80" value="${esc(f.n || "")}"></label><p class="mut">Valori per 100 g o 100 ml, come in etichetta.</p>
    <div class="g2">${numField("k", "Kcal", f.k)}${numField("p", "Proteine (g)", f.p)}${numField("c", "Carboidrati (g)", f.c)}${numField("f", "Grassi (g)", f.f)}</div>
    <label class="chk"><input type="checkbox" name="u" ${f.u === "ml" ? "checked" : ""}>Si misura in ml</label>${ERR}<button type="submit" class="pri wide">Salva</button>`, q => {
    const n = q.elements.n.value.trim(); if (!n) throw new Error("Scrivi il nome.");
    const o = { id: f.id || C.uid(), n, k: readNum(q, "k", 1000, "Kcal"), p: readNum(q, "p", 100, "Proteine"), c: readNum(q, "c", 100, "Carboidrati"), f: readNum(q, "f", 100, "Grassi"), ...(q.elements.u.checked ? { u: "ml" } : {}) };
    st.foods = [...st.foods.filter(x => x.id !== o.id), o]; commit(); done(o);
  });
}
acts.foods = () => search("Alimenti", f => foodForm(f, () => acts.foods()), '<p class="mut sm">Tocca un alimento per correggerne i valori. I valori inclusi sono medie indicative.</p>');

// ---------- Grafici ----------
function vGrafici() {
  const end = today(), rows = C.series(st, end, range), avg = C.average(rows), goals = rows.map(r => C.targetFor(st, r.d)).filter(Boolean), goal = goals.length ? goals.reduce((s, g) => s + g.k, 0) / goals.length : 0;
  const s = sel && rows.find(r => r.d === sel && (r.n || r.w)), m = avg && C.macroPct(avg), plan = C.targetFor(st, end), pm = plan && C.macroPct(plan);
  const wet = rows.filter(r => r.w), water = wet.length ? `<section class="card"><h2>Acqua</h2><p class="big">${fmt(wet.reduce((q, r) => q + r.w, 0) / wet.length / 1000, 1)} <small>litri in media al giorno</small></p>${G.dayBars(rows, r => r.w / 1000, { sel, min: 1, dec: 1, cls: "wb", label: "Litri d'acqua per giorno" })}<p class="mut sm">Media su ${wet.length} ${wet.length === 1 ? "giorno" : "giorni"} con acqua registrata.</p></section>` : "";
  const detail = s ? `<section class="card"><h2>${dayLabel(s.d)}, ${longDate(s.d)}</h2>${s.n ? `<p class="big">${fmt(s.t.k)} <small>kcal</small></p>${macros(s.t)}` : ""}${s.w ? `<p>Acqua: ${liters(s.w)} litri</p>` : ""}</section>` : "";
  const pct = x => `${x.p}% proteine · ${x.c}% carboidrati · ${x.f}% grassi`;
  return `<header class="head"><h1 class="grow">Grafici</h1>${gear}</header><div class="card"><div class="chips">${[7, 30].map(n => `<button data-a="range" data-x="${n}" aria-pressed="${range === n}">${n} giorni</button>`).join("")}</div>
    ${avg ? `<p class="big">${fmt(avg.k)} <small>kcal in media al giorno</small></p><p class="mut">Media su ${avg.days} ${avg.days === 1 ? "giorno registrato" : "giorni registrati"}</p>` : '<p class="mut">Ancora nessun pasto registrato in questo periodo. Segna i pasti da Oggi.</p>'}</div>
    ${avg ? `<section class="card"><h2>Kcal</h2>${G.dayBars(rows, r => r.t.k, { target: goal, sel, label: "Kcal per giorno" })}<p class="mut sm">${goal ? "Linea tratteggiata: obiettivo medio. " : ""}${s ? "" : "Tocca un giorno per i dettagli."}</p></section>
    <section class="card"><h2>Percentuali dei macro</h2>${legend}${G.macroBars(rows, sel)}</section>
    <section class="card"><h2>Media del periodo</h2>${G.split(m)}<p>${m ? pct(m) : ""}</p>${pm ? `<h3>Obiettivo di oggi</h3>${G.split(pm)}<p class="mut">${pct(pm)}</p>` : ""}</section>` : ""}${water}${detail}`;
}
acts.range = x => { range = +x; sel = null; render(); };
acts.pick = x => { sel = sel === x ? null : x; render(); };

// ---------- Fisico ----------
function vFisico() {
  const M = METRICS.find(m => m[0] === metric), pts = st.body.filter(b => b[metric]).map(b => ({ d: b.d, v: b[metric] })), a = pts[0], z = pts.at(-1), diff = pts.length > 1 ? z.v - a.v : 0;
  const pc = b => b.w && b.fm ? ` · grassa ${fmt(b.fm * 100 / b.w, 1)}%` : "";
  return `<header class="head"><h1 class="grow">Fisico</h1>${gear}</header>
    ${st.body.length ? `<section class="card"><label>Misura<select id="metric">${METRICS.map(m => `<option value="${m[0]}" ${m[0] === metric ? "selected" : ""}>${m[1]}</option>`).join("")}</select></label>
    ${z ? `<p class="big">${fmt(z.v, M[3])} <small>${M[2]}</small></p><p class="mut">${pts.length > 1 ? `${diff > 0 ? "+" : diff < 0 ? "−" : ""}${fmt(Math.abs(diff), M[3])} ${M[2]} dal ${longDate(a.d)}` : longDate(z.d)}</p>${G.line(pts, M[3], M[2])}` : '<p class="mut">Nessun valore registrato per questa misura.</p>'}</section>` : '<section class="card"><p class="mut">Aggiungi la prima misura, per esempio i valori di una BIA.</p></section>'}
    <button class="pri wide" data-a="editBody">Aggiungi misura</button>
    ${st.body.length ? `<section class="card gap"><h2>Misure</h2><div class="list">${[...st.body].reverse().map(b => `<button class="li" data-a="editBody" data-x="${b.d}">${longDate(b.d)}<span class="sm">${b.w ? fmt(b.w, 1) + " kg" : ""}${pc(b)}${b.ffm ? ` · magra ${fmt(b.ffm, 1)} kg` : ""}</span></button>`).join("")}</div><p class="mut sm">Le BIA sono stime: contano soprattutto le variazioni nel tempo, misurate nelle stesse condizioni.</p></section>` : ""}`;
}
acts.editBody = x => {
  const b = st.body.find(q => q.d === x) || {};
  open(title(x ? "Modifica misura" : "Nuova misura") + `<label>Data<input type="date" name="d" value="${b.d || today()}" max="${today()}"></label><p class="mut">Compila solo i valori che hai.</p><div class="g2">${METRICS.map(m => numField(m[0], `${m[1]} (${m[2]})`, b[m[0]])).join("")}</div>${ERR}<div class="row">${x ? '<button type="button" class="danger" data-a="delBody">Elimina</button>' : ""}<button type="submit" class="pri">Salva</button></div>`, f => {
    const o = { d: f.elements.d.value }; if (!C.isDate(o.d) || o.d > today()) throw new Error("Scegli una data valida, non futura.");
    for (const m of METRICS) { const v = readNum(f, m[0], m[4], m[1], true); if (v) o[m[0]] = v; }
    if (Object.keys(o).length < 2) throw new Error("Inserisci almeno un valore.");
    if (o.d !== x && st.body.some(q => q.d === o.d) && !confirm("C'è già una misura in questa data. Sostituirla?")) return;
    st.body = [...st.body.filter(q => q.d !== o.d && q.d !== x), o].sort((p, q) => p.d < q.d ? -1 : 1); close(); commit();
  });
  acts.delBody = () => { if (confirm("Eliminare questa misura?")) { st.body = st.body.filter(q => q.d !== x); close(); commit(); } };
};

// ---------- Piano ----------
function vPiano() {
  const foods = C.foodMap(st), t = C.planDay(st, pday, foods);
  return `<header class="head"><h1 class="grow">Piano</h1>${gear}</header><div class="card"><div class="chips">${DAYS.map((d, i) => `<button data-a="pday" data-x="${i}" aria-pressed="${i === pday}" aria-label="${d}">${d[0]}</button>`).join("")}</div>
    <p class="big">${fmt(t.k)} <small>kcal ${DAYS[pday].toLowerCase()}</small></p>${macros(t)}<div class="row"><button data-a="targets">Obiettivi</button><button data-a="foods">Alimenti</button></div></div>
    ${st.plan[pday].map(m => `<section class="card"><div class="row between"><h2>${esc(m.n)}</h2><button class="txt" data-a="editMeal" data-x="${m.id}">Modifica</button></div>${m.free ? '<p class="mut">Pasto libero</p>' : m.items.map(i => { const f = foods.get(i.f); return `<div class="item"><button class="body" data-a="editItem" data-x="${i.id}">${esc(f?.n || "Alimento eliminato")}<span class="sm">${fmt(i.g, i.g % 1 ? 1 : 0)} ${f?.u || "g"} · ${fmt(C.nutr(f, i.g).k)} kcal${i.alts.length ? ` · ${i.alts.length} ${i.alts.length === 1 ? "sostituzione" : "sostituzioni"}` : ""}</span></button></div>`; }).join("") + `<button class="wide" data-a="addItem" data-x="${m.id}">Aggiungi alimento</button>`}</section>`).join("")}
    <div class="row"><button data-a="addMeal">Aggiungi pasto</button><button data-a="copyDay">Copia giorno</button></div>`;
}
const pmeal = x => st.plan[pday].find(m => m.id === x);
acts.pday = x => { pday = +x; render(); };
acts.addItem = x => pickFood((f, g) => { pmeal(x).items.push({ id: C.uid(), f: f.id, g, alts: [] }); close(); commit(); });
acts.addMeal = () => { if (st.plan[pday].length >= 12) return toast("Massimo 12 pasti al giorno."); mealForm(null); };
acts.editMeal = x => mealForm(pmeal(x));
function mealForm(m) {
  open(title(m ? "Modifica pasto" : "Nuovo pasto") + `<label>Nome<input name="n" maxlength="40" value="${esc(m?.n || "")}"></label><label class="chk"><input type="checkbox" name="free" ${m?.free ? "checked" : ""}>Pasto libero</label>${ERR}<div class="row">${m ? '<button type="button" class="danger" data-a="delMeal">Elimina</button>' : ""}<button type="submit" class="pri">Salva</button></div>`, f => {
    const n = f.elements.n.value.trim(), free = f.elements.free.checked; if (!n) throw new Error("Scrivi il nome del pasto.");
    if (st.plan[pday].some(q => q !== m && q.n === n)) throw new Error("C'è già un pasto con questo nome.");
    if (m) Object.assign(m, { n, free }); else st.plan[pday].push({ id: C.uid(), n, free, items: [] }); close(); commit();
  });
  acts.delMeal = () => { if (confirm(`Eliminare ${m.n} da questo giorno?`)) { st.plan[pday] = st.plan[pday].filter(q => q !== m); close(); commit(); } };
}
acts.editItem = x => {
  const m = st.plan[pday].find(q => q.items.some(i => i.id === x)), it = m.items.find(i => i.id === x), foods = C.foodMap(st), f = foods.get(it.f);
  open(title(f?.n || "Alimento eliminato") + numField("g", `Quantità (${f?.u || "g"})`, it.g) + `<h3>Sostituzioni</h3><div class="list">${it.alts.map((a, i) => `<div class="row between"><span>${esc(foods.get(a.f)?.n || "Alimento eliminato")} · ${fmt(a.g, a.g % 1 ? 1 : 0)} ${foods.get(a.f)?.u || "g"}</span><button type="button" class="ico" data-a="delAlt" data-x="${i}" aria-label="Rimuovi sostituzione">×</button></div>`).join("") || '<p class="mut">Nessuna</p>'}</div>
    <button type="button" class="wide" data-a="addAlt">Aggiungi sostituzione</button>${ERR}<div class="row"><button type="button" class="danger" data-a="delItem">Elimina</button><button type="submit" class="pri">Salva</button></div>`, q => { it.g = readG(q); close(); commit(); });
  acts.delAlt = i => { it.alts.splice(+i, 1); commit(); acts.editItem(x); };
  acts.addAlt = () => pickFood((q, g) => { it.alts.push({ f: q.id, g }); commit(); acts.editItem(x); });
  acts.delItem = () => { m.items = m.items.filter(i => i !== it); close(); commit(); };
};
acts.copyDay = () => open(title(`Copia ${DAYS[pday].toLowerCase()} su`) + DAYS.map((d, i) => i === pday ? "" : `<label class="chk"><input type="checkbox" name="d" value="${i}">${d}</label>`).join("") + `<p class="mut">I pasti dei giorni scelti verranno sostituiti.</p>${ERR}<button type="submit" class="pri wide">Copia</button>`, () => {
  const to = [...sheet.querySelectorAll("[name=d]:checked")].map(i => +i.value); if (!to.length) throw new Error("Scegli almeno un giorno.");
  for (const i of to) st.plan[i] = structuredClone(st.plan[pday]).map(m => ({ ...m, id: C.uid(), items: m.items.map(x => ({ ...x, id: C.uid() })) })); close(); commit(); toast("Giorno copiato");
});
acts.targets = () => {
  const t = st.targets;
  open(title("Obiettivi") + `<label>Calcolo<select name="mode"><option value="plan">Automatico dal piano</option><option value="manual" ${t.mode === "manual" ? "selected" : ""}>Inserito a mano</option></select></label><div id="man" ${t.mode === "manual" ? "" : "hidden"}><div class="g2">${numField("k", "Kcal", t.k || "")}${numField("p", "Proteine (g)", t.p || "")}${numField("c", "Carboidrati (g)", t.c || "")}${numField("f", "Grassi (g)", t.f || "")}</div><p class="mut">Usa i valori indicati dal tuo professionista. I grammi sono facoltativi.</p></div>${ERR}<button type="submit" class="pri wide">Salva</button>`, f => {
    const manual = f.elements.mode.value === "manual", r = (n, max, l, o) => readNum(f, n, max, l, o) || 0;
    if (manual) { const k = r("k", 20000, "Kcal"); if (!k) throw new Error("Inserisci le kcal."); st.targets = { mode: "manual", k, p: r("p", 2000, "Proteine", true), c: r("c", 3000, "Carboidrati", true), f: r("f", 2000, "Grassi", true) }; } else st.targets = { ...t, mode: "plan" };
    close(); commit();
  });
  sheet.querySelector("[name=mode]").addEventListener("change", e => { $("man").hidden = e.target.value !== "manual"; });
};

// ---------- Impostazioni ----------
acts.settings = async () => {
  const [can, on] = await Promise.all([N.bioAvailable(), N.bioSaved()]); if (!st) return;
  open(title("Impostazioni") + `<h3>Sicurezza</h3><label>Blocca l'app dopo che la lasci<select name="lock">${C.LOCK_CHOICES.map(n => `<option value="${n}" ${n === st.settings.lockMin ? "selected" : ""}>${n === 0 ? "Subito" : n === 1 ? "1 minuto" : n + " minuti"}</option>`).join("")}</select></label>
    ${can || on ? `<button type="button" class="wide" data-a="bioToggle">${on ? "Disattiva impronta" : "Attiva impronta"}</button>` : '<p class="mut">Per usare l\'impronta registrane una nelle impostazioni del telefono.</p>'}
    <div class="row"><button type="button" data-a="changePin">Cambia PIN</button><button type="button" data-a="lockNow">Blocca ora</button></div>
    <h3>Dati</h3><button type="button" class="wide" data-a="import">Importa file o backup</button><button type="button" class="wide" data-a="backup">Crea backup cifrato</button>
    <div class="row"><button type="button" data-a="csv" data-x="diario">CSV diario</button><button type="button" data-a="csv" data-x="misure">CSV misure</button></div><button type="button" class="wide danger" data-a="wipe">Elimina tutti i dati</button>
    <h3>Informazioni</h3><div class="row"><button type="button" data-a="doc" data-x="privacypolicy">Privacy</button><button type="button" data-a="doc" data-x="terms">Termini</button><button type="button" data-a="doc" data-x="licenses">Licenze</button></div><p class="mut sm">Food Tracking non è un dispositivo medico e non dà indicazioni mediche o dietetiche.</p>`);
  sheet.querySelector("[name=lock]").addEventListener("change", e => { st.settings.lockMin = +e.target.value; save(); });
  acts.bioToggle = async () => { try { if (on) await N.bioDelete(); else await N.bioSave(await V.exportDek(dek)); toast(on ? "Impronta disattivata" : "Impronta attivata"); acts.settings(); } catch { toast("Impronta non modificata. Riprova."); } };
};
acts.lockNow = lock;
acts.doc = x => { open(title({ privacypolicy: "Privacy", terms: "Termini", licenses: "Licenze" }[x]) + `<iframe src="${x}.html" title="Documento"></iframe>`); };
acts.changePin = () => open(title("Cambia PIN") + pinField("old", "PIN attuale", "current-password") + pinField("a", "Nuovo PIN", "new-password") + pinField("b", "Ripeti il nuovo PIN", "new-password") + ERR + '<button type="submit" class="pri wide">Cambia PIN</button>', async f => {
  const pin = newPin(f), dev = await N.getDevice(); let k;
  try { k = await V.openWithPin(await store.get("wrap"), f.elements.old.value, dev); } catch { throw new Error("Il PIN attuale è errato."); }
  await store.put({ wrap: await V.rewrap(k, pin, dev) }); close(); toast("PIN cambiato");
});
acts.backup = () => open(title("Backup cifrato") + `<p class="mut">Scegli una password: servirà per ripristinare i dati, anche su un altro telefono. Non si può recuperare.</p><label>Password (almeno ${V.PASS_MIN} caratteri)<input type="password" name="a" autocomplete="new-password"></label><label>Ripeti la password<input type="password" name="b" autocomplete="new-password"></label>${ERR}<button type="submit" class="pri wide">Crea backup</button>`, async f => {
  const p = f.elements.a.value; if (p.length < V.PASS_MIN) throw new Error(`Usa almeno ${V.PASS_MIN} caratteri.`); if (p !== f.elements.b.value) throw new Error("Le due password non coincidono.");
  await N.shareFile(`food-tracking-backup-${today()}.json`, await V.sealBackup(st, p), "application/json"); close();
});
acts.csv = async x => { if (!confirm("Il file CSV non è cifrato: chi lo riceve può leggerlo. Continuare?")) return; try { await N.shareFile(`food-tracking-${x}-${today()}.csv`, x === "misure" ? C.bodyCsv(st) : C.diaryCsv(st), "text/csv"); } catch { toast("Esportazione non riuscita."); } };
acts.wipe = () => { if (confirm("Eliminare tutti i dati da questo telefono? Non si può annullare.") && confirm("Confermi? Senza un backup i dati saranno persi.")) wipeAll(); };

acts.import = () => { N.setBusy(true); $("file").value = ""; $("file").click(); };
$("file").addEventListener("cancel", () => N.setBusy(false));
$("file").addEventListener("change", async e => {
  N.setBusy(false); const file = e.target.files[0]; if (!file) return;
  if (!st) return toast("L'app si è bloccata: sblocca e scegli di nuovo il file.");
  try {
    if (file.size > 20e6) throw new Error("Il file è troppo grande.");
    let raw; try { raw = JSON.parse(await file.text()); } catch { throw new Error("Il file non è leggibile."); }
    if (raw?.kind === "food-tracking-backup") return restore(raw);
    const { state, n } = C.mergeData(st, raw), what = [n.plan && "il piano, che sostituirà quello attuale", n.body && `${n.body} ${n.body === 1 ? "misura" : "misure"} del fisico`].filter(Boolean).join(" e ");
    if (!confirm(`Importare ${what}?`)) return;
    st = state; close(); commit(); toast("Dati importati. Ora puoi eliminare il file.");
  } catch (x) { toast(x.message || "Importazione non riuscita."); }
});
const restore = raw => open(title("Ripristina backup") + `<p class="mut">I dati attuali verranno sostituiti da quelli del backup.</p><label>Password del backup<input type="password" name="p" autocomplete="off"></label>${ERR}<button type="submit" class="pri wide">Ripristina</button>`, async f => {
  let s; try { s = C.normalize(await V.openBackup(raw, f.elements.p.value)); } catch (x) { throw x instanceof V.WrongSecret ? new Error("Password errata o file danneggiato.") : x; }
  if (!st) return; st = s; close(); commit(); toast("Backup ripristinato");
});

// ---------- eventi ----------
document.addEventListener("click", e => { const b = e.target.closest?.("[data-a]"); if (b && acts[b.dataset.a]) acts[b.dataset.a](b.dataset.x); });
document.addEventListener("change", e => { if (e.target.id === "metric") { metric = e.target.value; render(); } });
/** Tasto indietro di Android: vero se l'app l'ha gestito. */
window.appBack = () => { if (sheet.open) { close(); return true; } if (st && tab !== "oggi") { acts.tab("oggi"); return true; } return false; };
N.cleanCache(); start();
