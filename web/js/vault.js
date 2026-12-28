// Cifratura con WebCrypto. Nessun accesso ad archivio o pagina.
// Dati -> chiave dati casuale (AES-256-GCM) -> protetta da PIN + segreto del dispositivo.
const te = new TextEncoder(), td = new TextDecoder();
export const PIN_ITER = 600000, PIN_MIN = 6, PASS_MIN = 10;
const S = () => crypto.subtle;
export const b64 = u => { u = new Uint8Array(u); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
export const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
export const newSecret = () => b64(rnd(32));

export class WrongSecret extends Error { constructor() { super("PIN o password errati"); this.name = "WrongSecret"; } }

async function derive(secret, salt, iter) {
  const k = await S().importKey("raw", te.encode(secret), "PBKDF2", false, ["deriveKey"]);
  return S().deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, k, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function enc(key, bytes, aad) {
  const iv = rnd(12);
  return { iv: b64(iv), ct: b64(await S().encrypt({ name: "AES-GCM", iv, additionalData: te.encode(aad) }, key, bytes)) };
}
const dec = (key, box, aad) => S().decrypt({ name: "AES-GCM", iv: unb64(box.iv), additionalData: te.encode(aad) }, key, unb64(box.ct));

export const importDek = raw => S().importKey("raw", unb64(raw), "AES-GCM", true, ["encrypt", "decrypt"]);
export const exportDek = async dek => b64(await S().exportKey("raw", dek));

/** Protegge la chiave dati con PIN e segreto del dispositivo. */
export async function rewrap(dek, pin, device) {
  const salt = rnd(16), key = await derive(device + ":" + pin, salt, PIN_ITER);
  return { v: 1, iter: PIN_ITER, salt: b64(salt), ...await enc(key, await S().exportKey("raw", dek), "ft-key-v1") };
}
export async function createVault(pin, device) {
  const dek = await S().generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  return { dek, wrap: await rewrap(dek, pin, device) };
}
export async function openWithPin(wrap, pin, device) {
  const key = await derive(device + ":" + pin, unb64(wrap.salt), wrap.iter);
  let raw; try { raw = await dec(key, wrap, "ft-key-v1"); } catch { throw new WrongSecret(); }
  return importDek(b64(raw));
}
export const seal = (dek, state) => enc(dek, te.encode(JSON.stringify(state)), "ft-data-v1");
export const open = async (dek, box) => JSON.parse(td.decode(await dec(dek, box, "ft-data-v1")));

export async function sealBackup(state, password) {
  const salt = rnd(16), key = await derive(password, salt, PIN_ITER);
  return JSON.stringify({ kind: "food-tracking-backup", v: 1, iter: PIN_ITER, salt: b64(salt), ...await enc(key, te.encode(JSON.stringify(state)), "ft-backup-v1") });
}
export async function openBackup(file, password) {
  // Un numero di iterazioni enorme in un file ostile bloccherebbe il telefono.
  if (file?.kind !== "food-tracking-backup" || file.v !== 1 || !Number.isInteger(file.iter) || file.iter < 100000 || file.iter > 5000000
    || ![file.salt, file.iv, file.ct].every(x => typeof x === "string")) throw new Error("Formato non riconosciuto");
  let salt; try { salt = unb64(file.salt); } catch { throw new Error("Formato non riconosciuto"); }
  const key = await derive(password, salt, file.iter);
  let raw; try { raw = await dec(key, file, "ft-backup-v1"); } catch { throw new WrongSecret(); }
  return JSON.parse(td.decode(raw));
}

/** Attesa dopo i PIN errati: niente fino a 4, poi 30 s che raddoppiano, al massimo 1 ora. */
export const waitMs = fails => fails < 5 ? 0 : Math.min(30000 * 2 ** (fails - 5), 3600000);
/** PIN banali: tutte cifre uguali o in sequenza. */
export const weakPin = p => /^(\d)\1+$/.test(p) || "01234567890123456789".includes(p) || "98765432109876543210".includes(p);
