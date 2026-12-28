# Food Tracking Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** app Android che traccia kcal, macro e BIA con dati cifrati sul telefono.
**Architecture:** pagina web a moduli ES in `web/`, senza bundler, dentro Capacitor. Logica pura separata dall'interfaccia e provata con `node --test`.
**Tech Stack:** JavaScript, WebCrypto, IndexedDB, Capacitor 9, @capgo/capacitor-native-biometric.
**Spec:** `docs/superpowers/specs/2026-12-28-food-tracking-design.md`

## Global Constraints
- Nessun dato personale nella repo; nessun permesso INTERNET; minSdk 26.
- CSP: `script-src 'self'; style-src 'self'`.

## Review Focus
- File importato malformato o ostile: rifiutato o ripulito.
- Backup con password sbagliata: errore chiaro, dati intatti.
- Giorno con pasto libero: obiettivo sensato.
- Alimento del piano non più esistente: l'app non si blocca.
- Segreto Keystore mancante: messaggio che indirizza al backup.

## Tasks
- [x] 1. `web/js/foods.js`, `web/js/core.js` + `tests/core.test.mjs`: alimenti, calcoli, obiettivi, `normalize(raw)`, CSV.
- [x] 2. `web/js/vault.js` + `tests/vault.test.mjs`: `createVault`, `openWithPin`, `rewrap`, `seal`, `open`, `sealBackup`, `openBackup`, `waitMs`.
- [x] 3. `web/js/store.js`, `web/js/native.js`: IndexedDB, Keystore, impronta, condivisione file.
- [x] 4. `web/index.html`, `web/app.css`, `web/js/charts.js`, `web/js/ui.js` + prova nel browser.
- [x] 5. `android/`, `scripts/build-web.mjs`, CI con avvio su emulatore.
- [x] 6. Privacy, termini, licenze, SECURITY, COMPLIANCE, README.
