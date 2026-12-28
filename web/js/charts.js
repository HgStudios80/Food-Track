// Grafici SVG. Colori e testi arrivano dalle classi CSS: nessuno stile inline.
import { fmt, fromIso, macroPct } from "./core.js";
const W = 340, L = 34, short = d => fromIso(d).toLocaleDateString("it-IT", { day: "numeric", month: "numeric" });
const wd = d => fromIso(d).toLocaleDateString("it-IT", { weekday: "short" });
const nice = max => { const p = 10 ** Math.floor(Math.log10(max)), s = [1, 2, 2.5, 5, 10].find(x => x * p >= max); return s * p; };
const svg = (h, body, label) => `<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="${label}">${body}</svg>`;
const xLab = (rows, x, y) => rows.map((r, i) => rows.length <= 7 ? `<text class="ax" text-anchor="middle" x="${x(i)}" y="${y}">${wd(r.d)}</text>` : (rows.length - 1 - i) % 7 === 0 ? `<text class="ax" text-anchor="middle" x="${Math.min(x(i), W - 14)}" y="${y}">${short(r.d)}</text>` : "").join("");
const hit = (rows, bw, h) => rows.map((r, i) => `<rect class="hit" data-a="pick" data-x="${r.d}" x="${L + i * bw}" y="0" width="${bw}" height="${h}"/>`).join("");

export function dayBars(rows, val, { target = 0, sel, min = 500, dec = 0, cls = "kb", label }) {
  const H = 170, top = 12, base = 146, max = nice(Math.max(target || 0, ...rows.map(val), min) * 1.05), bw = (W - L) / rows.length, y = v => base - (base - top) * v / max, x = i => L + (i + .5) * bw;
  const grid = [0, .5, 1].map(q => `<line class="gr" x1="${L}" x2="${W}" y1="${y(max * q)}" y2="${y(max * q)}"/><text class="ax" text-anchor="end" x="${L - 4}" y="${y(max * q) + 3}">${fmt(max * q, dec)}</text>`).join("");
  const w = Math.min(bw * .66, 26);
  return svg(H, grid + rows.map((r, i) => val(r) > 0 ? `<rect class="${cls}${r.d === sel ? " on" : ""}" x="${x(i) - w / 2}" y="${y(val(r))}" width="${w}" height="${base - y(val(r))}" rx="${Math.min(3, w / 3)}"/>` : "").join("")
    + (target ? `<line class="tg" x1="${L}" x2="${W}" y1="${y(target)}" y2="${y(target)}"/>` : "") + xLab(rows, x, 164) + hit(rows, bw, H), label);
}
export function macroBars(rows, sel) {
  const H = 170, top = 12, base = 146, bw = (W - L) / rows.length, x = i => L + (i + .5) * bw, w = Math.min(bw * .66, 26), h = base - top;
  const grid = [0, 50, 100].map(q => `<line class="gr" x1="${L}" x2="${W}" y1="${base - h * q / 100}" y2="${base - h * q / 100}"/><text class="ax" text-anchor="end" x="${L - 4}" y="${base - h * q / 100 + 3}">${q}%</text>`).join("");
  return svg(H, grid + rows.map((r, i) => {
    const m = macroPct(r.t); if (!m) return ""; let y = base;
    return `<g class="st${sel && r.d !== sel ? " dim" : ""}">` + ["p", "c", "f"].map(k => { const s = h * m[k] / 100; y -= s; return s > 1 ? `<rect class="m-${k}" x="${x(i) - w / 2}" y="${y + .75}" width="${w}" height="${Math.max(s - 1.5, .5)}"/>` : ""; }).join("") + "</g>";
  }).join("") + xLab(rows, x, 164) + hit(rows, bw, H), "Percentuali dei macro per giorno");
}
/** Linea nel tempo: distanza orizzontale proporzionale ai giorni. */
export function line(pts, dec, unit) {
  const H = 190, top = 26, base = 158, l = 40, r = W - 18, t = pts.map(p => fromIso(p.d).getTime()), v = pts.map(p => p.v);
  let lo = Math.min(...v), hi = Math.max(...v); const padv = Math.max((hi - lo) * .2, hi * .01, .1); lo = Math.max(0, lo - padv); hi += padv;
  const x = i => t.length === 1 ? (l + r) / 2 : l + (r - l) * (t[i] - t[0]) / (t.at(-1) - t[0]), y = q => base - (base - top) * (q - lo) / (hi - lo);
  const grid = [lo, (lo + hi) / 2, hi].map(q => `<line class="gr" x1="${l}" x2="${W}" y1="${y(q)}" y2="${y(q)}"/><text class="ax" text-anchor="end" x="${l - 5}" y="${y(q) + 3}">${fmt(q, dec)}</text>`).join("");
  const few = pts.length <= 6; let last = -99;
  const lab = pts.map((p, i) => { const e = i === pts.length - 1; if (!e && (x(i) - last < 44 || r - x(i) < 44)) return ""; last = x(i); return `<text class="ax" text-anchor="middle" x="${x(i)}" y="177">${short(p.d)}</text>`; }).join("");
  return svg(H, grid + `<polyline class="ln" points="${pts.map((p, i) => `${x(i)},${y(p.v)}`).join(" ")}"/>` + pts.map((p, i) => `<circle class="pt" cx="${x(i)}" cy="${y(p.v)}" r="4"/>` + (few || i === pts.length - 1 ? `<text class="vl" text-anchor="middle" x="${x(i)}" y="${y(p.v) - 10}">${fmt(p.v, dec)}</text>` : "")).join("") + lab, `Andamento in ${unit}`);
}
/** Barra orizzontale di avanzamento, piena al 100%. */
export const bar = (v, max, cls) => `<svg class="bar" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true"><rect class="trk" width="100" height="4"/><rect class="${cls}" width="${max > 0 ? Math.min(100, v * 100 / max) : 0}" height="4"/></svg>`;
export const split = m => `<svg class="bar big" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true">${m ? `<rect class="m-p" width="${m.p}" height="4"/><rect class="m-c" x="${m.p}" width="${m.c}" height="4"/><rect class="m-f" x="${m.p + m.c}" width="${m.f}" height="4"/>` : `<rect class="trk" width="100" height="4"/>`}</svg>`;
