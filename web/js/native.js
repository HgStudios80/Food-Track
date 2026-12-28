// Ponte verso Android (Capacitor). Nel browser, usato solo per le prove, ripiega su alternative semplici.
import * as store from "./store.js";
const cap = () => { const c = window.Capacitor; return c?.nativePromise && c.isNativePlatform?.() ? c : null; };
const B = (m, o = {}) => cap().nativePromise("NativeBiometric", m, o);
const DEV = "ft.device", BIO = "ft.bio";
/** Vero mentre è aperta una finestra di sistema (impronta, file, condivisione): l'app non deve bloccarsi. */
export let busy = false;
export const during = async fn => { busy = true; try { return await fn(); } finally { setTimeout(() => { busy = false; }, 800); } };
export const setBusy = v => { busy = v; };

export async function getDevice() {
  if (!cap()) return (await store.get("web-device")) || null;
  if (!(await B("isDataSaved", { key: DEV })).isSaved) return null;
  return (await B("getData", { key: DEV })).value;
}
export const setDevice = v => cap() ? B("setData", { key: DEV, value: v }) : store.put({ "web-device": v });

export async function bioAvailable() { if (!cap()) return false; try { return !!(await B("isAvailable", { useFallback: false })).strongBiometryIsAvailable; } catch { return false; } }
export async function bioSaved() { if (!cap()) return false; try { return (await B("isDataSaved", { key: BIO })).isSaved; } catch { return false; } }
// accessControl 1: la chiave si invalida se vengono registrate nuove impronte
export const bioSave = raw => B("setData", { key: BIO, value: raw, accessControl: 1 });
export const bioRead = () => during(async () => (await B("getSecureData", { key: BIO, title: "Sblocca Food Tracking", negativeButtonText: "Usa il PIN", maxAttempts: 3 })).value);
export const bioDelete = async () => { if (cap()) await B("deleteData", { key: BIO }); };
export const wipe = async () => { if (cap()) { await B("deleteData", { key: BIO }).catch(() => {}); await B("deleteData", { key: DEV }).catch(() => {}); } };

export async function shareFile(name, data, type) {
  const c = cap();
  if (!c) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return; }
  await during(async () => {
    const w = await c.nativePromise("Filesystem", "writeFile", { path: name, data, directory: "CACHE", encoding: "utf8" });
    try { await c.nativePromise("Share", "share", { title: name, files: [w.uri], dialogTitle: name }); }
    catch (e) { if (!/cancel/i.test(e?.message || "")) throw e; }
  });
}
/** All'avvio cancella dalla cache i file esportati in precedenza. */
export async function cleanCache() {
  const c = cap(); if (!c) return;
  try {
    const r = await c.nativePromise("Filesystem", "readdir", { path: "", directory: "CACHE" });
    for (const f of r.files || []) { const n = typeof f === "string" ? f : f.name; if (/^food-tracking-/.test(n || "")) await c.nativePromise("Filesystem", "deleteFile", { path: n, directory: "CACHE" }).catch(() => {}); }
  } catch { /* cache vuota */ }
}
