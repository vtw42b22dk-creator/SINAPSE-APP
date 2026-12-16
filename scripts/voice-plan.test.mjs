import assert from "node:assert/strict";
import test from "node:test";
import { bestMatch, planVoice, voiceGroups } from "../src/lib/voiceMatch.js";

test("concluir a inbox e o hoje e depois apagar o concluído são duas ações", function() {
  assert.deepEqual(
    planVoice("concluir todas as tarefas que eu tenho em inbox e hoje, e depois apagar tudo o que ficará em concluir"),
    [
      { name: "concluir_lista", args: { colunas: "inbox,today" } },
      { name: "limpar_tarefas", args: { coluna: "done" } },
    ]
  );
});

test("concluir uma lista inteira não pede tarefa a tarefa", function() {
  assert.deepEqual(planVoice("conclui todas as tarefas de hoje"), [
    { name: "concluir_lista", args: { colunas: "today" } },
  ]);
  assert.equal(planVoice("conclui a tarefa comprar leite"), null);
  assert.equal(planVoice("cria uma tarefa leite e um evento amanhã"), null);
});

test("apagar a lista concluída não conclui nada", function() {
  assert.deepEqual(planVoice("apaga todas as concluídas"), [
    { name: "limpar_tarefas", args: { coluna: "done" } },
  ]);
  assert.equal(planVoice("apaga a tarefa teste"), null);
  assert.deepEqual(planVoice("conclui todas as da inbox e apaga as concluídas"), [
    { name: "concluir_lista", args: { colunas: "inbox" } },
    { name: "limpar_tarefas", args: { coluna: "done" } },
  ]);
});

test("duas tarefas parecidas perguntam em vez de escolher", function() {
  var list = [{ title: "relatório semanal" }, { title: "relatório mensal" }];
  var match = bestMatch(list, "a tarefa do relatório", function(item) { return item.title; });
  assert.equal(match.ambiguous, true);
  var exact = bestMatch(
    [{ title: "comprar leite" }, { title: "comprar pão" }],
    "comprar leite",
    function(item) { return item.title; }
  );
  assert.equal(exact.ambiguous, false);
  assert.equal(exact.item.title, "comprar leite");
});

test("um pedido de tarefas não leva as ferramentas do resto da app", function() {
  assert.deepEqual(voiceGroups("conclui a tarefa do relatório"), ["Tarefas"]);
  var both = voiceGroups("cria uma tarefa leite e um evento amanhã");
  assert.ok(both.indexOf("Tarefas") >= 0);
  assert.ok(both.indexOf("Calendário") >= 0);
  assert.equal(voiceGroups("olá"), null);
});
