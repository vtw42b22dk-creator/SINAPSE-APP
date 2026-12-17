/**
 * Corre no GitHub Actions (workflow «Jarvis altera o site»). Lê o pedido do Martim, deixa o Gemini
 * escolher os ficheiros e propor trocas exatas, aplica-as, faz o build e corre os testes.
 * Se algo falhar, devolve o erro ao Gemini até três vezes. Acaba sempre com um commit:
 * «Jarvis: …» com a alteração, ou «Jarvis falhou: …» vazio com o motivo. O ramo só chega
 * ao site quando o Martim confirma na app.
 */
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  aboutLine, applyEdits, changedLines, cleanId, fileIndex, MAX_ATTEMPTS, MAX_CHANGED_LINES,
  oneLine, parseReply, safePath, tail,
} from "./jarvis-edit-lib.mjs";

var KEY = process.env.GEMINI_API_KEY || "";
var PEDIDO = String(process.env.PEDIDO || "").trim();
var ID = cleanId(process.env.JARVIS_ID);
var UNDO = String(process.env.DESFAZER || "").trim();
var BASE = process.env.GEMINI_API_BASE || "https://generativelanguage.googleapis.com/v1beta";
var MODELS = String(process.env.JARVIS_MODELS || "gemini-3.8-pro,gemini-3.8-flash,gemini-2.5-pro,gemini-2.5-flash").split(",").map(function(m) { return m.trim(); }).filter(Boolean);
var MAX_CONTEXT = 420000;

function git(args) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

/** O código escrito pela IA corre no build e nos testes sem acesso a chaves. */
function cleanEnv() {
  var env = Object.assign({}, process.env);
  ["GEMINI_API_KEY", "GITHUB_TOKEN", "GH_TOKEN", "ACTIONS_RUNTIME_TOKEN", "ACTIONS_ID_TOKEN_REQUEST_TOKEN", "ACTIONS_ID_TOKEN_REQUEST_URL"].forEach(function(name) {
    delete env[name];
  });
  return env;
}

function run(label, cmd, args) {
  var out = spawnSync(cmd, args, { encoding: "utf8", env: cleanEnv(), timeout: 10 * 60 * 1000, maxBuffer: 32 * 1024 * 1024 });
  if (out.status === 0) return null;
  return label + " falhou:\n" + tail((out.stdout || "") + "\n" + (out.stderr || "") + (out.error ? "\n" + out.error.message : ""), 70);
}

function lintErrors(name, content) {
  var out = spawnSync("npx", ["eslint", "--quiet", "--format", "json", "--stdin", "--stdin-filename", name], {
    encoding: "utf8", env: cleanEnv(), input: content, timeout: 120000, maxBuffer: 16 * 1024 * 1024,
  });
  try {
    var report = JSON.parse(out.stdout || "[]")[0] || { messages: [] };
    return report.messages.filter(function(item) { return item.severity === 2; });
  } catch {
    return [];
  }
}

/** Só conta erros de lint que a alteração trouxe: alguns ficheiros já os tinham antes. */
function newLintErrors(touched, original) {
  var lines = [];
  touched.filter(function(name) { return /\.(jsx?|mjs)$/.test(name) && fs.existsSync(name); }).forEach(function(name) {
    var before = original.has(name) ? lintErrors(name, original.get(name)) : [];
    var after = lintErrors(name, fs.readFileSync(name, "utf8"));
    var known = new Map();
    before.forEach(function(item) { known.set(item.ruleId + "|" + item.message, (known.get(item.ruleId + "|" + item.message) || 0) + 1); });
    after.forEach(function(item) {
      var key = item.ruleId + "|" + item.message;
      var left = known.get(key) || 0;
      if (left > 0) {
        known.set(key, left - 1);
        return;
      }
      lines.push(name + ":" + item.line + ":" + item.column + " " + item.message + (item.ruleId ? " (" + item.ruleId + ")" : ""));
    });
  });
  return lines.length ? "O lint encontrou erros novos:\n" + lines.slice(0, 30).join("\n") : null;
}

function check(touched, original) {
  var built = run("O build (npm run build)", "npm", ["run", "build"]);
  if (built) return built;
  var tests = fs.readdirSync("scripts").filter(function(name) { return /\.test\.mjs$/.test(name); }).map(function(name) { return "scripts/" + name; });
  var tested = tests.length ? run("Os testes (node --test)", "node", ["--test"].concat(tests)) : null;
  if (tested) return tested;
  return newLintErrors(touched || [], original || new Map());
}

function identity() {
  git(["config", "user.name", "Jarvis"]);
  git(["config", "user.email", "41898282+github-actions[bot]@users.noreply.github.com"]);
}

function finishFailed(reason) {
  try { git(["checkout", "--", "."]); } catch { /* nada para repor */ }
  try { git(["clean", "-fdq", "--", "src", "public"]); } catch { /* nada para limpar */ }
  identity();
  git(["commit", "--allow-empty", "-m", "Jarvis falhou: " + oneLine(reason, 300) + "\n\nPedido: " + PEDIDO]);
  console.log("::error title=Jarvis::" + oneLine(reason, 300));
  process.exitCode = 1;
}

function finishOk(summary, extra) {
  identity();
  git(["add", "-A", "--", "src", "public", "index.html"]);
  git(["commit", "-m", "Jarvis: " + oneLine(summary, 160) + "\n\n" + (extra || "Pedido: " + PEDIDO)]);
  console.log("::notice title=Jarvis::" + oneLine(summary, 300));
}

async function gemini(system, prompt) {
  var lastError = "";
  var i;
  for (i = 0; i < MODELS.length; i++) {
    var model = MODELS[i];
    var tries;
    for (tries = 0; tries < 2; tries++) {
      var response;
      try {
        response = await fetch(BASE + "/models/" + encodeURIComponent(model) + ":generateContent", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": KEY },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: system }] },
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
          }),
          signal: AbortSignal.timeout(5 * 60 * 1000),
        });
      } catch (error) {
        lastError = "Sem ligação ao Gemini (" + (error && error.message) + ").";
        continue;
      }
      var data = await response.json().catch(function() { return {}; });
      if (response.ok) {
        var parts = (((data.candidates || [])[0] || {}).content || {}).parts || [];
        var text = parts.filter(function(part) { return part.text && !part.thought; }).map(function(part) { return part.text; }).join("");
        var reply = parseReply(text);
        if (reply) return reply;
        lastError = "O Gemini respondeu sem JSON válido.";
        continue;
      }
      var message = (data.error && data.error.message) || "HTTP " + response.status;
      lastError = model + ": " + message;
      if (response.status === 400 && /api key/i.test(message)) throw new Error("A chave GEMINI_API_KEY do GitHub não é válida.");
      if (response.status === 403) throw new Error("A chave GEMINI_API_KEY do GitHub não tem acesso ao Gemini.");
      if (response.status === 404 || (response.status === 400 && /not found|not supported/i.test(message))) break;
      if (response.status === 429 || response.status >= 500) {
        await new Promise(function(done) { setTimeout(done, 12000); });
        continue;
      }
      break;
    }
  }
  throw new Error("O Gemini não respondeu: " + lastError);
}

var RULES = [
  "És o Jarvis e estás a alterar o código do próprio site SINAPSE, a pedido do Martim.",
  "O site é React 19 com Vite, em JavaScript (sem TypeScript), HashRouter, PWA no GitHub Pages, dados no Supabase.",
  "Páginas em src/pages, componentes em src/components, lógica em src/lib, estilos globais em src/styles/global.css; muitos componentes têm o CSS numa lista de strings no topo do ficheiro.",
  "A navegação lateral e as rotas estão em src/components/AppShell.jsx e src/App.jsx.",
  "Todo o texto que aparece no ecrã é em português de Portugal (não do Brasil).",
  "Segue o estilo do ficheiro: var e function como lá estiver, mesma indentação, mesmos nomes de classes.",
  "Faz só o que foi pedido, com a menor alteração possível. Não removas funcionalidades nem dados do Martim.",
  "Não podes mudar package.json, a configuração do Vite, os workflows, src/lib/supabase.js nem src/lib/keyVault.js, nem acrescentar dependências.",
  "Nunca escrevas chaves, palavras-passe ou tokens no código. Nunca desligues o login nem a cifra das chaves.",
  "Se o pedido for perigoso, impossível só com estes ficheiros, ou não fizer sentido, responde com impossivel e explica em pt-PT numa frase.",
].join("\n");

var PICK_FORMAT = [
  "Responde só com JSON:",
  '{"ficheiros": ["caminho", "..."], "plano": "o que vais mudar, em 1 a 3 frases"}',
  "Escolhe no máximo 8 ficheiros, os que precisas de ler para fazer a alteração.",
].join("\n");

var EDIT_FORMAT = [
  "Responde só com JSON:",
  "{",
  '  "resumo": "uma frase curta em pt-PT para o Martim, a dizer o que mudou",',
  '  "alteracoes": [{"ficheiro": "src/...", "procurar": "texto exato que existe uma só vez no ficheiro", "substituir": "texto novo"}],',
  '  "novos": [{"ficheiro": "src/...", "conteudo": "conteúdo completo de um ficheiro novo"}],',
  '  "mais_ficheiros": ["caminho de um ficheiro que ainda precisas de ler"],',
  '  "impossivel": "só se não der para fazer: o motivo"',
  "}",
  "Em procurar, copia o trecho tal e qual do ficheiro (espaços e quebras de linha incluídos), com 2 a 4 linhas, o suficiente para ser único.",
  "Usa alteracoes para ficheiros que existem e novos só para criar ficheiros.",
].join("\n");

function listFiles() {
  return git(["ls-files", "--", "src", "public", "index.html"]).split("\n").filter(function(name) { return safePath(name); }).map(function(name) {
    var content = fs.readFileSync(name, "utf8");
    return { path: name, lines: content.split("\n").length, about: aboutLine(content), size: content.length };
  });
}

function showFiles(files) {
  var out = [];
  files.forEach(function(content, name) {
    out.push("===== " + name + " =====\n" + content);
  });
  return out.join("\n\n");
}

function load(files, names, index) {
  var known = new Set(index.map(function(entry) { return entry.path; }));
  var used = 0;
  files.forEach(function(content) { used += content.length; });
  (names || []).forEach(function(raw) {
    var name = safePath(raw);
    if (!name || !known.has(name) || files.has(name)) return;
    var content = fs.readFileSync(name, "utf8");
    if (used + content.length > MAX_CONTEXT) return;
    files.set(name, content);
    used += content.length;
  });
}

async function edit() {
  var index = listFiles();
  var app = fs.existsSync("src/App.jsx") ? fs.readFileSync("src/App.jsx", "utf8") : "";
  var picked = await gemini(RULES, [
    "Pedido do Martim: «" + PEDIDO + "»",
    "",
    "Ficheiros que podes alterar:",
    fileIndex(index),
    "",
    "src/App.jsx:",
    app,
    "",
    PICK_FORMAT,
  ].join("\n"));
  if (picked && picked.impossivel) throw new Error(String(picked.impossivel));
  var original = new Map();
  load(original, ["src/App.jsx"].concat((picked && picked.ficheiros) || []).slice(0, 9), index);
  var current = new Map(original);
  var touched = new Set();
  var feedback = "";
  var plan = oneLine(picked && picked.plano, 600);
  var failures = 0;
  var turns = 0;
  while (failures < MAX_ATTEMPTS && turns < MAX_ATTEMPTS + 3) {
    turns++;
    var reply = await gemini(RULES, [
      "Pedido do Martim: «" + PEDIDO + "»",
      plan ? "O teu plano: " + plan : "",
      feedback ? "\nATENÇÃO, a tentativa anterior não ficou bem:\n" + feedback + "\nOs ficheiros abaixo já têm as alterações que entraram até agora; corrige a partir daí.\n" : "",
      "Ficheiros (estado atual):",
      showFiles(current),
      "",
      "Outros ficheiros que podes pedir:",
      fileIndex(index.filter(function(entry) { return !current.has(entry.path); })),
      "",
      EDIT_FORMAT,
    ].join("\n"));
    if (!reply) throw new Error("O Gemini não deu uma resposta que eu perceba.");
    if (reply.impossivel) throw new Error(String(reply.impossivel));
    var asked = Array.isArray(reply.mais_ficheiros) ? reply.mais_ficheiros : [];
    var hasEdits = (reply.alteracoes && reply.alteracoes.length) || (reply.novos && reply.novos.length);
    if (asked.length && !hasEdits) {
      var before = current.size;
      load(original, asked, index);
      original.forEach(function(content, name) { if (!current.has(name)) current.set(name, content); });
      feedback = current.size > before ? "" : "Os ficheiros que pediste não existem ou já estão abertos.";
      continue;
    }
    if (!hasEdits) {
      failures++;
      feedback = "Não propuseste nenhuma alteração.";
      continue;
    }
    var applied = applyEdits(current, reply);
    if (applied.problems.length) {
      failures++;
      feedback = applied.problems.join("\n");
      continue;
    }
    current = applied.files;
    applied.touched.forEach(function(name) { touched.add(name); });
    var size = changedLines(original, current);
    if (size > MAX_CHANGED_LINES) throw new Error("A alteração ficou grande demais (" + size + " linhas). Divide o pedido em partes.");
    current.forEach(function(content, name) {
      if (!touched.has(name)) return;
      fs.mkdirSync(path.dirname(name), { recursive: true });
      fs.writeFileSync(name, content);
    });
    var broken = check(Array.from(touched), original);
    if (!broken) {
      finishOk(reply.resumo || PEDIDO, "Pedido: " + PEDIDO + "\nFicheiros: " + Array.from(touched).join(", "));
      return;
    }
    failures++;
    feedback = broken;
    console.log("Tentativa " + failures + " falhou:\n" + broken);
  }
  throw new Error("Tentei " + MAX_ATTEMPTS + " vezes e o build ou os testes continuaram a falhar.");
}

function undo() {
  if (!/^[0-9a-f]{7,40}$/.test(UNDO)) throw new Error("O commit a desfazer não é válido.");
  var parents = git(["rev-list", "--parents", "-n", "1", UNDO]).split(" ").length - 1;
  identity();
  var args = parents > 1 ? ["revert", "--no-edit", "-m", "1", UNDO] : ["revert", "--no-edit", UNDO];
  var out = spawnSync("git", args, { encoding: "utf8" });
  if (out.status !== 0) {
    spawnSync("git", ["revert", "--abort"]);
    throw new Error("Não dá para desfazer sem estragar alterações feitas depois dessa.");
  }
  git(["reset", "--soft", "HEAD~1"]);
  var broken = check([]);
  if (broken) throw new Error("Depois de desfazer, o build ou os testes falham:\n" + broken);
  finishOk(PEDIDO || "Desfazer a última alteração", "desfaz " + git(["rev-parse", UNDO]));
}

async function main() {
  if (!ID) throw new Error("Falta o identificador do pedido.");
  if (UNDO) return undo();
  if (!PEDIDO) throw new Error("O pedido veio vazio.");
  if (!KEY) throw new Error("Falta o segredo GEMINI_API_KEY no GitHub (Settings → Secrets and variables → Actions).");
  await edit();
}

main().catch(function(error) {
  var reason = error && error.message ? error.message : String(error);
  console.log(reason);
  finishFailed(reason.split("\n")[0]);
});
