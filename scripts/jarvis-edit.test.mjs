import test from "node:test";
import assert from "node:assert/strict";
import { aboutLine, applyEdits, changedLines, cleanId, parseReply, safePath } from "./jarvis-edit-lib.mjs";

test("o Jarvis só mexe em src/, public/ e index.html, e nunca nas chaves nem no Supabase", function() {
  assert.equal(safePath("src/pages/Calendar.jsx"), "src/pages/Calendar.jsx");
  assert.equal(safePath("./src/styles/global.css"), "src/styles/global.css");
  assert.equal(safePath("index.html"), "index.html");
  assert.equal(safePath("package.json"), "");
  assert.equal(safePath(".github/workflows/pages.yml"), "");
  assert.equal(safePath("scripts/jarvis-edit.mjs"), "");
  assert.equal(safePath("src/../package.json"), "");
  assert.equal(safePath("/etc/passwd"), "");
  assert.equal(safePath("src/lib/supabase.js"), "");
  assert.equal(safePath("src/lib/keyVault.js"), "");
  assert.equal(safePath("public/SinapseVoz.bat"), "");
  assert.equal(safePath("public/logo.png"), "");
});

test("os identificadores dos pedidos não deixam passar nada estranho para o git", function() {
  assert.equal(cleanId("j-mabc123"), "j-mabc123");
  assert.equal(cleanId("j; rm -rf /"), "");
  assert.equal(cleanId("ABC"), "");
});

test("as trocas entram todas ou nenhuma, e cada trecho tem de ser único", function() {
  var files = new Map([["src/a.js", "var cor = \"azul\";\nvar outra = 1;\n"], ["src/b.css", ".x{color:red}\n.y{color:red}\n"]]);
  var ok = applyEdits(files, { alteracoes: [{ ficheiro: "src/a.js", procurar: "\"azul\"", substituir: "\"verde\"" }] });
  assert.deepEqual(ok.problems, []);
  assert.equal(ok.files.get("src/a.js"), "var cor = \"verde\";\nvar outra = 1;\n");
  assert.deepEqual(ok.touched, ["src/a.js"]);
  assert.equal(files.get("src/a.js").indexOf("azul") > 0, true);

  var twice = applyEdits(files, { alteracoes: [
    { ficheiro: "src/a.js", procurar: "\"azul\"", substituir: "\"verde\"" },
    { ficheiro: "src/b.css", procurar: "color:red", substituir: "color:blue" },
  ] });
  assert.equal(twice.problems.length, 1);
  assert.match(twice.problems[0], /aparece 2 vezes/);
  assert.equal(twice.files.get("src/a.js"), files.get("src/a.js"));

  var missing = applyEdits(files, { alteracoes: [{ ficheiro: "src/a.js", procurar: "vermelho", substituir: "x" }] });
  assert.match(missing.problems[0], /não encontrei/);
  var outside = applyEdits(files, { alteracoes: [{ ficheiro: "package.json", procurar: "a", substituir: "b" }] });
  assert.match(outside.problems[0], /Não posso mexer/);
  var created = applyEdits(files, { novos: [{ ficheiro: "src/c.js", conteudo: "export var c = 1;\n" }] });
  assert.equal(created.files.get("src/c.js"), "export var c = 1;\n");
  var clash = applyEdits(files, { novos: [{ ficheiro: "src/a.js", conteudo: "" }] });
  assert.match(clash.problems[0], /já existe/);
});

test("lê a resposta da IA mesmo com cercas de código, e conta as linhas mudadas", function() {
  assert.deepEqual(parseReply("```json\n{\"resumo\":\"ok\"}\n```"), { resumo: "ok" });
  assert.deepEqual(parseReply("Aqui vai: {\"a\":1} fim"), { a: 1 });
  assert.equal(parseReply("nada"), null);
  assert.equal(aboutLine("/** Página do calendário. */\nexport default 1;"), "Página do calendário.");
  var before = new Map([["src/a.js", "a\nb\nc"]]);
  var after = new Map([["src/a.js", "a\nB\nc\nd"]]);
  assert.equal(changedLines(before, after), 3);
});
