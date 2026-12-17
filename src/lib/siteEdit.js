/**
 * O Jarvis altera o próprio site: pede confirmação, lança o workflow «Jarvis altera o site»,
 * mostra o que mudou depois do build e dos testes, volta a pedir confirmação e só então
 * junta o ramo ao main, o que publica o site no GitHub Pages.
 * O estado fica em localStorage, para continuar depois de recarregar a página.
 */
import { noteKeyChange, VAULT_KEYS } from "./keyVault";
import { findRun, lastSiteChange, newSiteId, readCompare } from "./siteChanges";

export var SITE_REPO = "vtw42b22dk-creator/SINAPSE-APP";
export var SITE_TOKEN_URL = "https://github.com/settings/personal-access-tokens/new";
export var SITE_SECRET_URL = "https://github.com/" + SITE_REPO + "/settings/secrets/actions/new";
var API = "https://api.github.com/repos/" + SITE_REPO;
var WORKFLOW = "jarvis-edit.yml";
var PAGES_WORKFLOW = "pages.yml";
var JOB_KEY = "sinapse-site-job";
var POLL_MS = 6000;
var PREPARE_LIMIT = 35 * 60 * 1000;
var PUBLISH_LIMIT = 20 * 60 * 1000;
var START_LIMIT = 3 * 60 * 1000;

var job = readJob();
var listeners = new Set();
var driving = false;

function readJob() {
  try {
    var raw = JSON.parse(localStorage.getItem(JOB_KEY) || "null");
    return raw && raw.id && raw.stage !== "publicado" ? raw : null;
  } catch {
    return null;
  }
}

function setJob(next, line) {
  job = next;
  try {
    if (next) localStorage.setItem(JOB_KEY, JSON.stringify(next));
    else localStorage.removeItem(JOB_KEY);
  } catch { /* sem espaço */ }
  listeners.forEach(function(listener) { listener(job, line || ""); });
}

function patchJob(changes, line) {
  if (!job) return;
  setJob(Object.assign({}, job, changes), line);
}

export function siteJob() {
  return job;
}

export function onSiteJob(listener) {
  listeners.add(listener);
  return function() { listeners.delete(listener); };
}

export function githubToken() {
  try { return localStorage.getItem(VAULT_KEYS.github) || ""; } catch { return ""; }
}

export function saveGithubToken(value) {
  var next = String(value || "").trim();
  if (next && !/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(next)) return "";
  try {
    if (next) localStorage.setItem(VAULT_KEYS.github, next);
    else localStorage.removeItem(VAULT_KEYS.github);
  } catch {
    return "";
  }
  noteKeyChange("github");
  if (next && job && job.stage === "chave") patchJob({ stage: "confirmar" });
  return next;
}

function githubError(status, message, what) {
  if (status === 401) return "A chave do GitHub não é válida ou expirou. Cola uma nova.";
  if (status === 403) return "A chave do GitHub não tem permissão para " + what + ". Precisa de Actions e Contents com leitura e escrita, neste repositório.";
  if (status === 404 && what === "lançar o trabalho") return "Não encontrei o workflow do Jarvis no GitHub, ou a chave não vê este repositório.";
  if (status === 409) return "Entretanto o site mudou e esta alteração já não encaixa. Pede outra vez.";
  return message || "O GitHub respondeu com erro " + status + ".";
}

async function gh(path, options, what) {
  var token = githubToken();
  if (!token) {
    var missing = new Error("Falta a chave do GitHub.");
    missing.code = "NO_TOKEN";
    throw missing;
  }
  var opts = options || {};
  var response = await fetch(API + path, {
    method: opts.method || "GET",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: "Bearer " + token,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(opts.body ? { "Content-Type": "application/json" } : {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    cache: "no-store",
  });
  if (response.status === 204) return null;
  var data = await response.json().catch(function() { return {}; });
  if (!response.ok) {
    var error = new Error(githubError(response.status, data && data.message, what || "isto"));
    error.status = response.status;
    throw error;
  }
  return data;
}

export function bare(text) {
  return String(text || "").trim().replace(/[.!…]+$/, "");
}

function busy(current) {
  return !!current && (current.stage === "a-preparar" || current.stage === "a-publicar");
}

function wait(ms) {
  return new Promise(function(done) { setTimeout(done, ms); });
}

/** Primeiro passo: nada muda; só fica à espera de o Martim confirmar. */
export function askSiteChange(pedido) {
  var text = String(pedido || "").replace(/\s+/g, " ").trim();
  if (!text) return { ok: false, message: "Diz o que queres mudar no site." };
  if (busy(job)) return { ok: false, message: "Ainda estou a tratar de outra alteração ao site. Espera que acabe." };
  var token = githubToken();
  setJob({ id: newSiteId(), kind: "change", pedido: text, stage: token ? "confirmar" : "chave", at: Date.now() });
  if (!token) {
    return { ok: true, message: "Para mexer no site preciso de uma chave do GitHub. Cola-a no cartão que abri; é só uma vez.", speech: "Para mexer no site preciso de uma chave do GitHub, Martim. Cola-a no cartão; é só uma vez." };
  }
  var question = "Percebi: «" + bare(text) + "». Confirmas que preparo esta alteração ao site? Antes de publicar mostro-te o que mudou.";
  return { ok: true, message: question, ask: question };
}

export async function askSiteUndo() {
  if (busy(job)) return { ok: false, message: "Ainda estou a tratar de outra alteração ao site." };
  if (!githubToken()) {
    setJob({ id: newSiteId(), kind: "undo", pedido: "Desfazer a última alteração", stage: "chave", at: Date.now() });
    return { ok: true, message: "Para mexer no site preciso de uma chave do GitHub. Cola-a no cartão." };
  }
  var commits = await gh("/commits?sha=main&per_page=60", null, "ler o histórico");
  var last = lastSiteChange(Array.isArray(commits) ? commits : []);
  if (!last) return { ok: false, message: "Não encontrei nenhuma alteração do Jarvis no site para desfazer." };
  var text = "Desfazer «" + bare(last.summary) + "»";
  setJob({ id: newSiteId(), kind: "undo", pedido: text, target: last, stage: "confirmar", at: Date.now() });
  var question = "A última alteração foi «" + bare(last.summary) + "». Confirmas que a desfaço?";
  return { ok: true, message: question, ask: question };
}

export function setSitePedido(text) {
  if (job && (job.stage === "confirmar" || job.stage === "chave") && job.kind === "change") patchJob({ pedido: String(text || "") });
}

export function siteStatusLine() {
  if (!job) return "Não estou a mexer no site.";
  if (job.stage === "confirmar") return "Estou à espera que confirmes: «" + bare(job.pedido) + "».";
  if (job.stage === "chave") return "Falta a chave do GitHub para mexer no site.";
  if (job.stage === "a-preparar") return "Estou a preparar «" + bare(job.pedido) + "» há " + Math.max(1, Math.round((Date.now() - (job.started || job.at)) / 60000)) + " minutos.";
  if (job.stage === "rever") return "Está pronto: " + job.summary + ". Falta dizeres se publico.";
  if (job.stage === "a-publicar") return "Estou a publicar o site.";
  if (job.stage === "publicado") return "A última alteração já está no ar.";
  if (job.stage === "falhou") return "A última tentativa falhou: " + job.error;
  return "";
}

/** O Martim disse que sim: no primeiro passo prepara; no segundo publica. */
export async function confirmSite() {
  if (!job) return "";
  if (job.stage === "confirmar") {
    var pedido = String(job.pedido || "").replace(/\s+/g, " ").trim();
    if (!pedido) return "Escreve o que queres mudar.";
    patchJob({ pedido: pedido });
    return startPrepare();
  }
  if (job.stage === "rever") return publish();
  if (job.stage === "falhou") {
    var again = { id: newSiteId(), kind: job.kind, pedido: job.pedido, target: job.target, stage: "confirmar", at: Date.now() };
    setJob(again);
    return startPrepare();
  }
  return "";
}

export async function cancelSite() {
  var current = job;
  if (!current) return "";
  setJob(null);
  if (current.stage === "a-preparar" && current.runId) {
    await gh("/actions/runs/" + current.runId + "/cancel", { method: "POST" }, "cancelar").catch(function() {});
  }
  if (current.stage === "rever" || current.stage === "a-preparar") {
    await deleteBranch(current.id);
  }
  if (current.stage === "rever") return "Descartei a alteração. O site fica como está.";
  if (current.stage === "a-preparar") return "Parei. O site fica como está.";
  if (current.stage === "confirmar" || current.stage === "chave") return "Está bem, não mexo no site.";
  return "";
}

function deleteBranch(id) {
  return gh("/git/refs/heads/jarvis/" + id, { method: "DELETE" }, "apagar o ramo").catch(function() {});
}

async function startPrepare() {
  var current = job;
  patchJob({ stage: "a-preparar", started: Date.now(), runId: 0, runUrl: "", error: "" });
  try {
    await gh("/actions/workflows/" + WORKFLOW + "/dispatches", {
      method: "POST",
      body: { ref: "main", inputs: { pedido: current.pedido, id: current.id, desfazer: current.target ? current.target.sha : "" } },
    }, "lançar o trabalho");
  } catch (error) {
    fail(error.message);
    return "";
  }
  drive();
  return current.kind === "undo"
    ? "Vou preparar para desfazer. Testo tudo antes e aviso-te para confirmares."
    : "Vou preparar a alteração. Leva uns minutos: escrevo, faço o build e testo. Aviso-te quando estiver pronto.";
}

async function publish() {
  var current = job;
  patchJob({ stage: "a-publicar", publishing: Date.now(), mergeSha: "" });
  var message = "Jarvis publicou: " + current.summary + "\n\njarvis/" + current.id + (current.target ? "\ndesfaz " + current.target.sha : "");
  try {
    var merged = await gh("/merges", { method: "POST", body: { base: "main", head: "jarvis/" + current.id, commit_message: message } }, "publicar");
    if (!merged || !merged.sha) {
      await deleteBranch(current.id);
      patchJob({ stage: "publicado", done: Date.now() }, "Isto já estava no site.");
      return "";
    }
    patchJob({ mergeSha: merged.sha });
    await deleteBranch(current.id);
  } catch (error) {
    fail(error.message);
    return "";
  }
  drive();
  return "A publicar. O site fica atualizado em um ou dois minutos.";
}

function fail(reason) {
  patchJob({ stage: "falhou", error: reason || "Algo correu mal.", done: Date.now() }, "Não consegui, Martim: " + (reason || "algo correu mal."));
}

async function stepPrepare() {
  var current = job;
  if (Date.now() - current.started > PREPARE_LIMIT) {
    fail("Passou demasiado tempo sem resposta do GitHub.");
    return true;
  }
  var run;
  if (current.runId) {
    run = await gh("/actions/runs/" + current.runId, null, "ver o trabalho");
  } else {
    var runs = await gh("/actions/workflows/" + WORKFLOW + "/runs?event=workflow_dispatch&per_page=20", null, "ver o trabalho");
    run = findRun(runs, current.id);
    if (!run) {
      if (Date.now() - current.started > START_LIMIT) {
        fail("O GitHub não arrancou o trabalho. Confirma que a chave tem Actions com escrita.");
        return true;
      }
      return false;
    }
    patchJob({ runId: run.id, runUrl: run.html_url });
  }
  if (run.status !== "completed") return false;
  var compare = await gh("/compare/main...jarvis/" + current.id, null, "ver o resultado").catch(function() { return null; });
  var result = readCompare(compare, run.conclusion);
  if (!result.ok) {
    await deleteBranch(current.id);
    fail(result.reason);
    return true;
  }
  var ask = current.kind === "undo"
    ? "Está pronto e testado: " + result.summary + ". Publico no site?"
    : "Está pronto e testado, Martim: " + result.summary + " Publico no site?";
  patchJob({ stage: "rever", summary: result.summary, files: result.files, ready: Date.now() }, ask);
  return true;
}

async function stepPublish() {
  var current = job;
  if (Date.now() - current.publishing > PUBLISH_LIMIT) {
    fail("A publicação está a demorar demais. Vê no GitHub em Actions.");
    return true;
  }
  if (!current.mergeSha) return false;
  var runs = await gh("/actions/workflows/" + PAGES_WORKFLOW + "/runs?head_sha=" + current.mergeSha + "&per_page=5", null, "ver a publicação");
  var run = ((runs && runs.workflow_runs) || [])[0];
  if (!run || run.status !== "completed") return false;
  if (run.conclusion !== "success") {
    fail("A publicação no GitHub Pages falhou. O código está no main; vê em Actions.");
    return true;
  }
  patchJob({ stage: "publicado", done: Date.now() }, "Já está no ar, Martim. Recarrega a página para veres a alteração.");
  return true;
}

/** Vai perguntando ao GitHub até a fase atual acabar. Seguro de chamar várias vezes. */
export async function drive() {
  if (driving) return;
  driving = true;
  try {
    while (job && busy(job)) {
      var stage = job.stage;
      var done = false;
      try {
        done = stage === "a-preparar" ? await stepPrepare() : await stepPublish();
      } catch (error) {
        if (error && (error.code === "NO_TOKEN" || error.status === 401)) {
          fail(error.message);
          done = true;
        }
      }
      if (!done) await wait(POLL_MS);
    }
  } finally {
    driving = false;
  }
}

export function closeSiteCard() {
  if (job && !busy(job)) setJob(null);
}
