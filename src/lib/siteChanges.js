/** Leitura das respostas do GitHub para as alterações que o Jarvis faz ao site. Sem efeitos, para testar. */

export var PUBLISHED_PREFIX = "Jarvis publicou: ";

export function newSiteId(now) {
  return "j-" + Number(now || Date.now()).toString(36) + "-" + Math.random().toString(36).slice(2, 6);
}

function fold(text) {
  return String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
}

/** «sim, publica» → "yes"; «não, deixa estar» → "no"; o resto segue para a IA. */
export function siteAnswer(text) {
  var s = fold(text).replace(/^jarvis /, "");
  if (!s || s.split(" ").length > 8) return "";
  if (/^(nao|cancela|cancelar|descarta|descartar|esquece|deixa estar|deixa|agora nao|para|pára)\b/.test(s)) return "no";
  if (/^(sim|confirmo|confirma|confirmado|pode ser|podes|avanca|publica|publicar|prepara|faz isso|faz|vai|vai em frente|esta bem|ok|okay|claro|certo|isso|exato|despacha)\b/.test(s)) return "yes";
  return "";
}

function firstLine(message) {
  return String(message || "").split("\n")[0].trim();
}

/** O resultado do ramo jarvis/<id>, a partir de GET /compare/main...jarvis/<id>. */
export function readCompare(compare, conclusion) {
  var commits = (compare && compare.commits) || [];
  var head = commits.length ? commits[commits.length - 1] : null;
  var title = head ? firstLine(head.commit && head.commit.message) : "";
  var files = ((compare && compare.files) || []).map(function(file) {
    var patch = String(file.patch || "");
    return {
      name: file.filename,
      status: file.status,
      add: file.additions || 0,
      del: file.deletions || 0,
      patch: patch.length > 6000 ? patch.slice(0, 6000) + "\n…" : patch,
    };
  });
  if (/^Jarvis falhou:/.test(title)) return { ok: false, reason: title.replace(/^Jarvis falhou:\s*/, "") };
  if (conclusion && conclusion !== "success") {
    if (conclusion === "cancelled") return { ok: false, reason: "O trabalho foi cancelado." };
    return { ok: false, reason: "O trabalho no GitHub falhou antes de acabar." };
  }
  if (!/^Jarvis:/.test(title) || !files.length) return { ok: false, reason: "O ramo não trouxe nenhuma alteração." };
  return { ok: true, summary: title.replace(/^Jarvis:\s*/, ""), files: files, sha: head.sha };
}

/** A última alteração publicada pelo Jarvis que ainda não foi desfeita, a partir de GET /commits. */
export function lastSiteChange(commits) {
  var undone = [];
  var i;
  for (i = 0; i < (commits || []).length; i++) {
    var item = commits[i];
    var message = String((item.commit && item.commit.message) || "");
    if (message.indexOf(PUBLISHED_PREFIX) !== 0) continue;
    var undo = message.match(/(?:^|\n)desfaz ([0-9a-f]{7,40})/);
    if (undo) {
      undone.push(undo[1]);
      continue;
    }
    var sha = item.sha || "";
    if (undone.some(function(prefix) { return sha.indexOf(prefix) === 0; })) continue;
    return { sha: sha, summary: firstLine(message).slice(PUBLISHED_PREFIX.length) };
  }
  return null;
}

export function findRun(runs, id) {
  var list = (runs && runs.workflow_runs) || [];
  return list.find(function(run) { return run.display_title === "Jarvis " + id || run.name === "Jarvis " + id; }) || null;
}
