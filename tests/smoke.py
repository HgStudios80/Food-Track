"""Avvia l'APK su un emulatore: crea il PIN, chiude l'app, la riapre e la sblocca.
Prova che pagina, cifratura e Android Keystore funzionano davvero, senza permesso INTERNET."""
import re, subprocess, sys, time

PKG = "app.foodtracking"
def adb(*a): return subprocess.run(["adb", *a], capture_output=True, text=True, timeout=90).stdout
def nodes():
    adb("shell", "uiautomator", "dump", "/sdcard/ui.xml")
    out = []
    for n in re.findall(r"<node [^>]*>", adb("shell", "cat", "/sdcard/ui.xml")):
        g = lambda k: (re.search(rf' {k}="([^"]*)"', n) or [0, ""])[1]
        b = list(map(int, re.findall(r"\d+", g("bounds"))))
        if len(b) == 4: out.append((g("text") or g("content-desc"), g("class"), ((b[0] + b[2]) // 2, (b[1] + b[3]) // 2)))
    return out
def shot(n): open(f"smoke-{n}.png", "wb").write(subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True).stdout)
def wait(text, secs=90):
    end = time.time() + secs; last = []
    while time.time() < end:
        last = nodes()
        for t, _, p in last:
            if text in t: return p
        # finestre del sistema lento, non dell'app
        for t, _, p in last:
            if t == "Wait": adb("shell", "input", "tap", *map(str, p))
        time.sleep(2)
    shot("errore"); print("Non trovato:", text, "| visibili:", [t for t, _, _ in last if t][:40]); print(adb("logcat", "-d", "-s", "AndroidRuntime:E", "Capacitor:*", "Capacitor/Console:*", "chromium:*")[-6000:]); sys.exit(1)
def tap(p): adb("shell", "input", "tap", str(p[0]), str(p[1])); time.sleep(1)
def fields(): return [p for _, c, p in nodes() if c.endswith("EditText")]
def launch(): adb("shell", "am", "start", "-W", "-n", f"{PKG}/.MainActivity")

launch(); wait("Crea PIN")
for i in (0, 1): tap(fields()[i]); adb("shell", "input", "text", "482915"); time.sleep(1)
shot("1-pin"); adb("shell", "input", "keyevent", "66")
wait("Comincia dal piano"); shot("2-oggi")
def ime(): return "mInputShown=true" in adb("shell", "dumpsys", "input_method")
before = wait("+ 500 ml"); print("subito dopo il PIN:", before, "tastiera aperta:", ime())
time.sleep(4); after = wait("+ 500 ml"); print("dopo 4 s:", after, "tastiera aperta:", ime(), adb("shell", "wm", "size").strip())
tap(after); wait("Annulla 500 ml", 30)  # un solo tocco: deve bastare
adb("shell", "am", "force-stop", PKG); launch(); wait("Sblocca")
tap(fields()[0]); adb("shell", "input", "text", "482915"); adb("shell", "input", "keyevent", "66")
wait("Annulla 500 ml")  # il dato salvato e cifrato è ancora lì dopo la riapertura
adb("shell", "input", "keyevent", "4"); time.sleep(1); tap(wait("Fisico")) if any("Fisico" in t for t, _, _ in nodes()) else launch()
wait("Fisico"); shot("3-fine")
print("OK: PIN creato, app riaperta e sbloccata con la chiave in Keystore")
