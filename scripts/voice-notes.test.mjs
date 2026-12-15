import assert from "node:assert/strict";
import test from "node:test";
import { noteBlocksFrom, noteChoiceQuestion, noteMissQuestion } from "../src/lib/voiceMatch.js";

test("resumo e documento não viram um título", function() {
  var blocks = noteBlocksFrom({ texto: "documento e resumo", tipo: "titulo" });
  assert.deepEqual(blocks.map(function(block) { return block.kind; }), ["document", "summary"]);
  assert.equal(blocks.every(function(block) { return block.text === ""; }), true);
});

test("a frase com artigos também são dois blocos", function() {
  var blocks = noteBlocksFrom({ texto: "com um resumo e um documento", tipo: "titulo" });
  assert.deepEqual(blocks.map(function(block) { return block.kind; }), ["summary", "document"]);
});

test("lista de blocos com texto no resumo e documento vazio", function() {
  var blocks = noteBlocksFrom({ blocos: "resumo: a água está verde; documento" });
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].kind, "summary");
  assert.equal(blocks[0].text, "a água está verde");
  assert.equal(blocks[1].kind, "document");
  assert.equal(blocks[1].text, "");
});

test("um resumo com texto continua a ser resumo", function() {
  var blocks = noteBlocksFrom({ texto: "ideia para o aquário", tipo: "resumo" });
  assert.deepEqual(blocks, [{ kind: "summary", text: "ideia para o aquário" }]);
});

test("nota em falta pede para repetir o nome", function() {
  assert.equal(noteMissQuestion("nota", "aquário"), "Martim, não encontrei a nota «aquário». Podes repetir o nome?");
  assert.equal(noteMissQuestion("caderno", ""), "Martim, não encontrei essa nota. Podes repetir o nome?");
  assert.equal(noteMissQuestion("tarefa", "relatório"), "");
  assert.match(noteChoiceQuestion("Receitas, Diário"), /Qual delas\?/);
});

test("texto normal com a palavra e não se parte em tipos", function() {
  var blocks = noteBlocksFrom({ texto: "compra leite e pão" });
  assert.deepEqual(blocks, [{ kind: "text", text: "compra leite e pão" }]);
});
