import test from "node:test";
import assert from "node:assert/strict";
import { findRun, lastSiteChange, newSiteId, readCompare, siteAnswer } from "../src/lib/siteChanges.js";

test("o «sim» e o «não» falados avançam ou cancelam a alteração ao site", function() {
  assert.equal(siteAnswer("sim"), "yes");
  assert.equal(siteAnswer("Sim, publica."), "yes");
  assert.equal(siteAnswer("Sina, confirmo"), "yes");
  assert.equal(siteAnswer("Jarvis, confirmo"), "yes");
  assert.equal(siteAnswer("pode ser"), "yes");
  assert.equal(siteAnswer("não"), "no");
  assert.equal(siteAnswer("Não, deixa estar"), "no");
  assert.equal(siteAnswer("descarta isso"), "no");
  assert.equal(siteAnswer("muda antes o botão para azul"), "");
  assert.equal(siteAnswer("sim mas antes quero que mudes também a cor do título e o tamanho da letra"), "");
  assert.match(newSiteId(1700000000000), /^j-[a-z0-9]+-[a-z0-9]{1,4}$/);
});

test("o resultado do ramo distingue alteração pronta, falha explicada e ramo vazio", function() {
  var ready = readCompare({
    commits: [{ sha: "abc", commit: { message: "Sina: O botão fica verde.\n\nPedido: põe o botão verde" } }],
    files: [{ filename: "src/pages/Tasks.jsx", status: "modified", additions: 1, deletions: 1, patch: "@@ -1 +1 @@\n-a\n+b" }],
  }, "success");
  assert.equal(ready.ok, true);
  assert.equal(ready.summary, "O botão fica verde.");
  assert.deepEqual(ready.files[0], { name: "src/pages/Tasks.jsx", status: "modified", add: 1, del: 1, patch: "@@ -1 +1 @@\n-a\n+b" });
  var failed = readCompare({ commits: [{ sha: "d", commit: { message: "Sina falhou: Falta o segredo GEMINI_API_KEY no GitHub.\n\nPedido: x" } }], files: [] }, "failure");
  var old = readCompare({ commits: [{ sha: "e", commit: { message: "Jarvis: O título ficou maior." } }], files: [{ filename: "src/a.jsx", additions: 1, deletions: 0, patch: "+a" }] }, "success");
  assert.equal(old.summary, "O título ficou maior.");
  assert.deepEqual(failed, { ok: false, reason: "Falta o segredo GEMINI_API_KEY no GitHub." });
  assert.equal(readCompare(null, "failure").ok, false);
  assert.equal(readCompare({ commits: [], files: [] }, "success").reason, "O ramo não trouxe nenhuma alteração.");
  assert.equal(readCompare(null, "cancelled").reason, "O trabalho foi cancelado.");
});

test("desfazer escolhe a última alteração publicada que ainda não foi desfeita", function() {
  var commits = [
    { sha: "f1", commit: { message: "Atualização manual" } },
    { sha: "e1", commit: { message: "Jarvis publicou: Desfazer «Título maior»\n\njarvis/j-3\ndesfaz c1c1c1c1" } },
    { sha: "d1", commit: { message: "Jarvis publicou: Botão verde\n\njarvis/j-2" } },
    { sha: "c1c1c1c1aa", commit: { message: "Jarvis publicou: Título maior\n\njarvis/j-1" } },
  ];
  assert.deepEqual(lastSiteChange(commits), { sha: "d1", summary: "Botão verde" });
  assert.equal(lastSiteChange([commits[1], commits[3]]), null);
  assert.equal(lastSiteChange([]), null);
  assert.deepEqual(findRun({ workflow_runs: [{ id: 1, display_title: "Sina j-a" }, { id: 2, display_title: "Sina j-b" }] }, "j-b"), { id: 2, display_title: "Sina j-b" });
  assert.equal(findRun({ workflow_runs: [{ id: 3, display_title: "Jarvis j-c" }] }, "j-c").id, 3);
});

test("«desfaz a última alteração do site» não anula o último pedido de dados", async function() {
  var match = await import("../src/lib/voiceMatch.js");
  assert.equal(match.voiceUndoAsked("desfaz a última alteração do site"), false);
  assert.equal(match.voiceUndoAsked("desfaz a última"), true);
});
