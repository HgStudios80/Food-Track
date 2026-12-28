// Copia web/ in www/, usata da Capacitor.
import { cpSync, rmSync, readFileSync } from "node:fs";
// Ogni dipendenza inclusa nell'APK deve comparire in licenses.html (obbligo delle licenze open source).
const lic = readFileSync("web/licenses.html", "utf8");
const missing = Object.keys(JSON.parse(readFileSync("package.json", "utf8")).dependencies).filter(d => !lic.includes(`<b>${d}</b>`));
if (missing.length) { console.error("Mancano in licenses.html: " + missing.join(", ")); process.exit(1); }
rmSync("www", { recursive: true, force: true });
cpSync("web", "www", { recursive: true });
console.log("www/ pronta");
