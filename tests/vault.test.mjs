import test from "node:test"; import assert from "node:assert/strict"; import * as V from "../web/js/vault.js";
const st = { v: 1, x: "peso 70 è" };
test("PIN giusto apre, PIN o dispositivo sbagliati no", async () => {
  const dev = V.newSecret(), { dek, wrap } = await V.createVault("482915", dev), box = await V.seal(dek, st);
  assert.deepEqual(await V.open(await V.openWithPin(wrap, "482915", dev), box), st);
  await assert.rejects(V.openWithPin(wrap, "482916", dev), V.WrongSecret); await assert.rejects(V.openWithPin(wrap, "482915", V.newSecret()), V.WrongSecret);
  assert.ok(!JSON.stringify([wrap, box]).includes("peso"));
  const w2 = await V.rewrap(dek, "739184", dev); assert.deepEqual(await V.open(await V.openWithPin(w2, "739184", dev), box), st); await assert.rejects(V.openWithPin(w2, "482915", dev));
  assert.deepEqual(await V.open(await V.importDek(await V.exportDek(dek)), box), st);
});
test("dati alterati vengono rifiutati e l'IV cambia a ogni salvataggio", async () => {
  const { dek } = await V.createVault("482915", "d"), a = await V.seal(dek, st), b = await V.seal(dek, st); assert.notEqual(a.iv, b.iv);
  const u = V.unb64(a.ct); u[0] ^= 1; await assert.rejects(V.open(dek, { ...a, ct: V.b64(u) }));
});
test("backup: password giusta, sbagliata, file ostile", async () => {
  const f = JSON.parse(await V.sealBackup(st, "password lunga")); assert.deepEqual(await V.openBackup(f, "password lunga"), st);
  await assert.rejects(V.openBackup(f, "altra password"), V.WrongSecret);
  for (const x of [null, {}, { ...f, iter: 1e12 }, { ...f, iter: 1 }, { ...f, ct: 5 }, { ...f, salt: "%%" }]) await assert.rejects(V.openBackup(x, "p"), /Formato/);
});
test("attese e PIN deboli", () => {
  assert.deepEqual([0, 4, 5, 6, 50].map(V.waitMs), [0, 0, 30000, 60000, 3600000]);
  assert.ok(["111111", "123456", "987654"].every(V.weakPin)); assert.ok(!V.weakPin("482915"));
});
