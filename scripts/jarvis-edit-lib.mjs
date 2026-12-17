/** Peças sem efeitos do Jarvis que altera o site: que caminhos pode tocar e como aplica as trocas. */

var EDITABLE = /^(src\/|public\/|index\.html$)/;
var TEXT_EXT = /\.(jsx?|mjs|css|html|json|svg|txt|md|webmanifest)$/i;
var LOCKED = /^(public\/SinapseVoz\.bat|src\/lib\/supabase\.js|src\/lib\/keyVault\.js)$/;

export var MAX_ATTEMPTS = 3;
export var MAX_CHANGED_LINES = 1500;

export function safePath(path) {
  var clean = String(path || "").trim().replace(/^\.\//, "");
  if (!clean || clean.indexOf("..") >= 0 || clean.charAt(0) === "/" || clean.indexOf("\\") >= 0) return "";
  if (!EDITABLE.test(clean) || !TEXT_EXT.test(clean) || LOCKED.test(clean)) return "";
  return clean;
}

export function cleanId(id) {
  var text = String(id || "").trim();
  return /^[a-z0-9-]{4,40}$/.test(text) ? text : "";
}

export function oneLine(text, max) {
  var line = String(text || "").replace(/\s+/g, " ").trim();
  var limit = max || 200;
  return line.length > limit ? line.slice(0, limit - 1) + "…" : line;
}

export function tail(text, count) {
  var lines = String(text || "").split("\n");
  return lines.slice(-(count || 60)).join("\n");
}

/** Primeira linha de comentário do ficheiro, para a IA saber para que serve sem o ler. */
export function aboutLine(content) {
  var head = String(content || "").slice(0, 1200);
  var block = head.match(/\/\*\*?\s*([\s\S]*?)\*\//);
  var line = head.match(/^\s*\/\/\s*(.+)$/m);
  var text = block ? block[1].replace(/^\s*\*\s?/gm, " ") : line ? line[1] : "";
  return oneLine(text, 110);
}

export function fileIndex(entries) {
  return entries.map(function(entry) {
    return entry.path + " (" + entry.lines + " linhas)" + (entry.about ? " — " + entry.about : "");
  }).join("\n");
}

export function parseReply(text) {
  var raw = String(text || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  try {
    return JSON.parse(raw);
  } catch {
    var start = raw.indexOf("{");
    var end = raw.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    try {
      return JSON.parse(raw.slice(start, end + 1));
    } catch {
      return null;
    }
  }
}

function count(haystack, needle) {
  var total = 0;
  var at = haystack.indexOf(needle);
  while (at >= 0) {
    total++;
    at = haystack.indexOf(needle, at + needle.length);
  }
  return total;
}

/**
 * Aplica as trocas propostas sobre `current` (caminho → texto). Ou entram todas, ou nenhuma:
 * os problemas voltam para a IA corrigir na tentativa seguinte.
 */
export function applyEdits(current, reply) {
  var next = new Map(current);
  var touched = new Set();
  var problems = [];
  var edits = Array.isArray(reply && reply.alteracoes) ? reply.alteracoes : [];
  var created = Array.isArray(reply && reply.novos) ? reply.novos : [];
  edits.forEach(function(edit) {
    var path = safePath(edit && edit.ficheiro);
    var find = edit && typeof edit.procurar === "string" ? edit.procurar : "";
    var put = edit && typeof edit.substituir === "string" ? edit.substituir : "";
    if (!path) {
      problems.push("Não posso mexer em «" + String(edit && edit.ficheiro) + "»: só em src/, public/ e index.html, e nunca em supabase.js ou keyVault.js.");
      return;
    }
    if (!next.has(path)) {
      problems.push("Não tenho o ficheiro " + path + " aberto. Pede-o em mais_ficheiros.");
      return;
    }
    if (!find) {
      problems.push("Em " + path + ", falta o texto a procurar.");
      return;
    }
    var text = next.get(path);
    var hits = count(text, find);
    if (hits === 0) {
      problems.push("Em " + path + ", não encontrei este trecho, copia-o tal e qual: «" + oneLine(find, 120) + "»");
      return;
    }
    if (hits > 1) {
      problems.push("Em " + path + ", o trecho «" + oneLine(find, 80) + "» aparece " + hits + " vezes. Junta linhas à volta para ficar único.");
      return;
    }
    var at = text.indexOf(find);
    next.set(path, text.slice(0, at) + put + text.slice(at + find.length));
    touched.add(path);
  });
  created.forEach(function(file) {
    var path = safePath(file && file.ficheiro);
    if (!path) {
      problems.push("Não posso criar «" + String(file && file.ficheiro) + "».");
      return;
    }
    if (next.has(path) || (file && file.existe)) {
      problems.push(path + " já existe: usa alteracoes em vez de novos.");
      return;
    }
    next.set(path, String((file && file.conteudo) || ""));
    touched.add(path);
  });
  if (problems.length) return { files: current, touched: [], problems: problems };
  return { files: next, touched: Array.from(touched), problems: [] };
}

export function changedLines(before, after) {
  var total = 0;
  after.forEach(function(text, path) {
    var old = before.has(path) ? before.get(path).split("\n") : [];
    var now = text.split("\n");
    var seen = new Map();
    old.forEach(function(line) { seen.set(line, (seen.get(line) || 0) + 1); });
    now.forEach(function(line) {
      var left = seen.get(line) || 0;
      if (left > 0) seen.set(line, left - 1);
      else total++;
    });
    seen.forEach(function(left) { total += left; });
  });
  return total;
}
