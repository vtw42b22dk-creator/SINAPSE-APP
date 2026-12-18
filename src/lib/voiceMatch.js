/** Texto, datas e correspondência usados pelos comandos de voz. Sem acesso à rede. */

import { applyWords } from "./voicePrefs.js";

var WEEKDAYS = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];

export function pad2(n) {
  n = Math.floor(Number(n) || 0);
  return n < 10 ? "0" + n : String(n);
}

export function fold(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function lisbonNow(date) {
  var when = date || new Date();
  var bag = {};
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Lisbon",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(when).forEach(function(part) {
    if (part.type !== "literal") bag[part.type] = part.value;
  });
  var iso = bag.year + "-" + bag.month + "-" + bag.day;
  var weekday = new Intl.DateTimeFormat("pt-PT", {
    timeZone: "Europe/Lisbon",
    weekday: "long",
  }).format(when);
  var label = new Intl.DateTimeFormat("pt-PT", {
    timeZone: "Europe/Lisbon",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(when);
  return {
    iso: iso,
    time: bag.hour + ":" + bag.minute,
    weekday: weekday,
    label: label + " (Europe/Lisbon)",
  };
}

export function addDays(iso, delta) {
  var parts = String(iso || "").split("-");
  var dt = new Date(Date.UTC(+parts[0], +parts[1] - 1, +parts[2] + (delta || 0)));
  return dt.getUTCFullYear() + "-" + pad2(dt.getUTCMonth() + 1) + "-" + pad2(dt.getUTCDate());
}

export function daysBetween(fromIso, toIso) {
  var a = String(fromIso || "").split("-");
  var b = String(toIso || "").split("-");
  var start = Date.UTC(+a[0], +a[1] - 1, +a[2]);
  var end = Date.UTC(+b[0], +b[1] - 1, +b[2]);
  if (!isFinite(start) || !isFinite(end)) return 0;
  return Math.round((end - start) / 86400000);
}

/** Segunda a domingo da semana que contém o dia. */
export function weekBounds(iso) {
  var day = weekdayOf(iso);
  var start = addDays(iso, day === 0 ? -6 : 1 - day);
  return { start: start, end: addDays(start, 6) };
}

function weekdayOf(iso) {
  var parts = String(iso || "").split("-");
  return new Date(Date.UTC(+parts[0], +parts[1] - 1, +parts[2])).getUTCDay();
}

export function resolveDay(raw, todayIso) {
  var today = todayIso || lisbonNow().iso;
  if (raw == null || String(raw).trim() === "") return today;
  var text = String(raw).trim();
  var direct = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (direct) return text;
  var dmy = text.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/);
  if (dmy) return dmy[3] + "-" + pad2(dmy[2]) + "-" + pad2(dmy[1]);
  var folded = fold(text);
  if (!folded || folded === "hoje" || folded === "today" || folded === "agora") return today;
  if (folded === "amanha") return addDays(today, 1);
  if (folded === "depois de amanha") return addDays(today, 2);
  if (folded === "ontem") return addDays(today, -1);
  var next = /proxim/.test(folded);
  var i;
  for (i = 0; i < WEEKDAYS.length; i++) {
    if (folded.indexOf(WEEKDAYS[i]) < 0) continue;
    var current = weekdayOf(today);
    var delta = (i - current + 7) % 7;
    if (next && delta === 0) delta = 7;
    return addDays(today, delta);
  }
  return "";
}

export function normTime(raw) {
  if (raw == null || String(raw).trim() === "") return "";
  var folded = fold(raw);
  if (folded === "meio dia" || folded === "meio-dia") return "12:00";
  if (folded === "meia noite") return "00:00";
  var text = String(raw).trim().toLowerCase().replace(/h/g, ":").replace(/\./g, ":");
  var match = text.match(/^(\d{1,2})(?::(\d{1,2})?)?$/);
  if (!match) return "";
  var hour = +match[1];
  var minute = match[2] != null ? +match[2] : 0;
  if (hour > 23 || minute > 59) return "";
  return pad2(hour) + ":" + pad2(minute);
}

export function snapDuration(raw) {
  var n = Math.round(Number(raw) || 60);
  if (!isFinite(n) || n <= 0) n = 60;
  if (n < 15) n = 15;
  if (n > 43200) n = 43200;
  return Math.round(n / 15) * 15;
}

export function scoreMatch(query, label) {
  var q = fold(query);
  var l = fold(label);
  if (!q || !l) return 0;
  if (q === l) return 100;
  if (l.indexOf(q) >= 0) return 86 - Math.min(20, Math.floor((l.length - q.length) / 4));
  if (q.indexOf(l) >= 0 && l.length > 2) return 70;
  var tokens = q.split(" ").filter(function(token) { return token.length > 1; });
  if (!tokens.length) return 0;
  var hits = 0;
  tokens.forEach(function(token) {
    if (l.indexOf(token) >= 0) hits += 1;
  });
  if (!hits) return 0;
  if (hits === tokens.length && tokens.some(function(token) { return token.length >= 4; })) {
    return Math.min(92, 74 + tokens.length * 6);
  }
  return Math.round(48 * hits / tokens.length);
}

var NOISE = {
  a: 1, o: 1, as: 1, os: 1, de: 1, do: 1, da: 1, das: 1, dos: 1, um: 1, uma: 1,
  para: 1, pra: 1, por: 1, favor: 1, me: 1, mim: 1, podes: 1, quero: 1,
  tarefa: 1, tarefas: 1, evento: 1, eventos: 1, nota: 1, notas: 1, desejo: 1,
};

function focusQuery(query) {
  var tokens = fold(query).split(" ").filter(function(token) { return token && !NOISE[token]; });
  if (!tokens.length) return fold(query);
  return tokens.join(" ");
}

function editDistance(a, b) {
  if (a === b) return 0;
  if (!a || !b) return Math.max((a || "").length, (b || "").length);
  if (Math.abs(a.length - b.length) > 3) return 9;
  var prev = [];
  var i;
  var j;
  for (j = 0; j <= b.length; j++) prev[j] = j;
  for (i = 1; i <= a.length; i++) {
    var cur = [i];
    for (j = 1; j <= b.length; j++) {
      var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
      cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    prev = cur;
  }
  return prev[b.length];
}

function tokenNear(token, word) {
  if (!token || !word) return false;
  if (word.indexOf(token) >= 0 || (token.indexOf(word) >= 0 && word.length >= 3)) return true;
  if (token.length >= 4 && word.length >= 4 && token.slice(0, 4) === word.slice(0, 4)) return true;
  return editDistance(token, word) <= (token.length >= 6 ? 2 : 1);
}

/** Nomes ditos à pressa, como um modelo de sapatilhas, contra o nome guardado. */
export function fuzzyNameMatch(list, query, labelOf) {
  var needle = focusQuery(query);
  var tokens = needle.split(" ").filter(function(token) {
    return token.length >= 3 && !NOISE[token] && token !== "modelo" && token !== "sapatilha" && token !== "sapatilhas";
  });
  if (!tokens.length) return { item: null, ambiguous: false, options: [] };
  var ranked = [];
  (list || []).forEach(function(item) {
    var label = fold(labelOf(item));
    var words = label.split(" ").filter(Boolean);
    var hits = 0;
    tokens.forEach(function(token) {
      if (words.some(function(word) { return tokenNear(token, word); })) hits += 1;
    });
    if (!hits) return;
    var score = Math.max(scoreMatch(needle, label), Math.round(100 * hits / tokens.length));
    ranked.push({ item: item, score: score });
  });
  ranked.sort(function(a, b) { return b.score - a.score; });
  if (!ranked.length || ranked[0].score < 50) return { item: null, ambiguous: false, options: [] };
  var gap = ranked.length > 1 ? ranked[0].score - ranked[1].score : 100;
  var ambiguous = ranked[0].score < 100 && gap < 20;
  return { item: ranked[0].item, ambiguous: ambiguous, options: ranked.slice(0, 2).map(function(row) { return row.item; }) };
}

export function bestMatch(list, query, labelOf) {
  var rows = list || [];
  var raw = query == null ? "" : String(query).trim();
  if (!raw) return { item: null, ambiguous: false, options: [] };
  var byId = rows.find(function(item) { return item && String(item.id) === raw; });
  if (byId) return { item: byId, ambiguous: false, options: [byId] };
  var needle = focusQuery(raw);
  var ranked = [];
  rows.forEach(function(item) {
    var score = scoreMatch(needle, labelOf(item));
    if (score > 0) ranked.push({ item: item, score: score });
  });
  ranked.sort(function(a, b) { return b.score - a.score || fold(labelOf(a.item)).length - fold(labelOf(b.item)).length; });
  if (!ranked.length || ranked[0].score < 52) return { item: null, ambiguous: false, options: [] };
  var options = ranked.slice(0, 3).map(function(row) { return row.item; });
  var gap = ranked.length > 1 ? ranked[0].score - ranked[1].score : 100;
  var ambiguous = ranked[0].score < 100 && gap < 14;
  return { item: ranked[0].item, ambiguous: ambiguous, options: options };
}

export function normColumn(raw) {
  var s = fold(raw);
  if (!s) return "";
  if (/longo|horizonte/.test(s) && /conclu|feito|feita|done/.test(s)) return "longdone";
  if (/conclu|feito|feita|done|termin/.test(s)) return "done";
  if (/longo|horizonte|long/.test(s)) return "long";
  if (/hoje|today/.test(s)) return "today";
  if (/inbox|caixa|entrada|captura/.test(s)) return "inbox";
  return "";
}

export function normPriority(raw) {
  var s = fold(raw);
  if (!s) return "";
  if (/alta|high|urgente|importante/.test(s)) return "high";
  if (/baixa|low/.test(s)) return "low";
  if (/med|media|normal/.test(s)) return "med";
  return "";
}

var COLOR_NAMES = {
  branco: "#E6E6E9",
  cinza: "#A0A0A8",
  cinzento: "#A0A0A8",
  verde: "#7FBA96",
  dourado: "#C9A978",
  amarelo: "#C9A978",
  vermelho: "#C89191",
  rosa: "#C89191",
  azul: "#7BA3B8",
  escuro: "#6E6E76",
};

var COLOR_FAMILY = {
  branco: ["#E6E6E9"],
  cinza: ["#A0A0A8", "#6E6E76"],
  cinzento: ["#A0A0A8", "#6E6E76"],
  escuro: ["#6E6E76", "#A0A0A8"],
  verde: ["#7FBA96", "#8FB39B"],
  dourado: ["#C9A978", "#C4A57C"],
  amarelo: ["#C9A978", "#C4A57C"],
  vermelho: ["#C89191", "#C08C8C"],
  rosa: ["#C89191", "#C08C8C"],
  azul: ["#7BA3B8", "#8FA8C4", "#8FA4C4"],
};

export function normColor(raw) {
  var text = String(raw || "").trim();
  if (/^#[0-9a-fA-F]{6}$/.test(text)) return text.toUpperCase();
  var named = COLOR_NAMES[fold(text)];
  return named || "";
}

export function parseElevenVoice(raw) {
  var text = String(raw || "").trim();
  if (!text) return "";
  var url = text.match(/(?:voice\/|voice_id=|voiceId=)([A-Za-z0-9]{10,40})/);
  if (url) return url[1];
  var bare = text.replace(/^xi:/, "");
  if (/^[A-Za-z0-9]{10,40}$/.test(bare)) return bare;
  return "";
}

export function voicesFromLibrary(data) {
  var voices = data && (data.voices || data.voice) ? (data.voices || data.voice) : [];
  var seen = {};
  var out = [];
  var presets = { charon: true, orus: true, schedar: true, rasalgethi: true, alnilam: true, iapetus: true };
  voices.forEach(function(voice) {
    if (!voice) return;
    var id = String(voice.id || voice.voice || voice.name || "");
    if (id.indexOf("/") >= 0) id = id.split("/").pop();
    if (!id || seen[id] || presets[id.toLowerCase()]) return;
    seen[id] = true;
    var label = String(voice.displayName || voice.display_name || voice.description || id).replace(/\s+/g, " ").trim().slice(0, 28) || id;
    out.push({ id: id, label: label });
  });
  return out.slice(0, 12);
}

/** O calendário guarda dois azuis. Sem filtro, qualquer cor conta. */
export function sameColor(color, query) {
  var asked = String(query || "").trim();
  if (!asked) return true;
  var got = String(color || "").trim().toUpperCase();
  if (!got) return false;
  var family = COLOR_FAMILY[fold(asked)];
  if (family) return family.indexOf(got) >= 0;
  var hex = normColor(asked);
  return !!hex && hex === got;
}

export function stripHtml(value) {
  return String(value || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

export function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function eur(value) {
  return (Number(value) || 0).toLocaleString("pt-PT", { style: "currency", currency: "EUR" });
}

export function noteMissQuestion(kind, query) {
  if (kind !== "nota" && kind !== "caderno") return "";
  var name = clip(query, 60);
  if (!name) return "Martim, não encontrei essa nota. Podes repetir o nome?";
  return "Martim, não encontrei a nota «" + name + "». Podes repetir o nome?";
}

export function noteChoiceQuestion(names) {
  var list = String(names || "").trim();
  if (!list) return "Martim, encontrei mais do que uma nota. Qual delas?";
  return "Martim, encontrei mais do que uma nota: " + list + ". Qual delas?";
}

export function clip(value, max) {
  var text = String(value || "").replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  return text.slice(0, max - 1) + "…";
}

var NOTE_KINDS = {
  titulo: "title",
  title: "title",
  resumo: "summary",
  summary: "summary",
  documento: "document",
  document: "document",
  doc: "document",
  ficheiro: "document",
  arquivo: "document",
  imagem: "image",
  image: "image",
  foto: "image",
  texto: "text",
  text: "text",
  paragrafo: "text",
  nota: "text",
};

function bareNoteKind(raw) {
  var text = fold(raw);
  var guard = 0;
  while (guard < 6) {
    var next = text.replace(/^(com|um|uma|uns|umas|o|a|os|as|de|do|da|para|meu|minha|novo|nova|tambem)\s+/, "");
    if (next === text) break;
    text = next;
    guard += 1;
  }
  return NOTE_KINDS[text] || "";
}

function kindsInPhrase(raw) {
  var text = fold(raw);
  if (!text) return [];
  var parts = text.split(/\s+(?:e|ou)\s+|,/).map(function(part) { return part.trim(); }).filter(Boolean);
  if (!parts.length) return [];
  var kinds = [];
  var i;
  for (i = 0; i < parts.length; i++) {
    var kind = bareNoteKind(parts[i]);
    if (!kind) return [];
    kinds.push(kind);
  }
  return kinds;
}

function pushNoteBlock(blocks, kind, text) {
  if (!kind) return;
  blocks.push({ kind: kind, text: String(text || "").trim() });
}

/** Lê blocos de uma nota. «resumo e documento» são tipos, não o texto de um título. */
export function noteBlocksFrom(args) {
  var source = args || {};
  var blocks = [];
  String(source.blocos || "").split(/[;\n|]/).forEach(function(piece) {
    piece = piece.trim();
    if (!piece) return;
    var together = kindsInPhrase(piece);
    if (together.length > 1 || (together.length === 1 && bareNoteKind(piece))) {
      together.forEach(function(kind) { pushNoteBlock(blocks, kind, ""); });
      return;
    }
    var typed = piece.match(/^([^:]{1,32})\s*:\s*([\s\S]*)$/);
    if (typed && bareNoteKind(typed[1])) {
      pushNoteBlock(blocks, bareNoteKind(typed[1]), typed[2]);
      return;
    }
    pushNoteBlock(blocks, "text", piece);
  });
  var text = String(source.texto || "").trim();
  var phrase = kindsInPhrase(text);
  if (phrase.length) {
    phrase.forEach(function(kind) {
      var exists = blocks.some(function(block) { return block.kind === kind; });
      if (!exists) pushNoteBlock(blocks, kind, "");
    });
  } else if (text) {
    pushNoteBlock(blocks, bareNoteKind(source.tipo) || "text", text);
  } else if (!blocks.length && bareNoteKind(source.tipo)) {
    pushNoteBlock(blocks, bareNoteKind(source.tipo), "");
  }
  return blocks;
}

export function normalizeSpeech(text) {
  return applyWords(String(text || "").replace(/\bvinta\b/gi, "Vinted"));
}

/**
 * Corta a fala em duas: a primeira frase sai logo e o resto é gerado ao mesmo tempo.
 * Só duas partes, porque cada parte é um pedido à voz e há limite por minuto.
 */
export function splitSpeech(text) {
  var line = String(text || "").replace(/\s+/g, " ").trim();
  if (!line) return [];
  if (line.length <= 140) return [line];
  var sentences = line.split(/(?<=[.!?…;:])\s+/).map(function(part) { return part.trim(); }).filter(Boolean);
  var first = sentences.shift() || "";
  while (first.length < 40 && sentences.length) first += " " + sentences.shift();
  if (first.length > 160) {
    var cut = first.lastIndexOf(", ", 150);
    if (cut > 50) {
      sentences.unshift(first.slice(cut + 2));
      first = first.slice(0, cut + 1);
    }
  }
  var rest = sentences.join(" ").trim();
  return rest ? [first, rest] : [first];
}

export function voiceContinues(text) {
  var s = fold(text);
  if (!s) return false;
  if (/\bsemana\b|tenho que fazer|tenho de fazer|o que tenho/.test(s)) return false;
  if (s.split(" ").length > 6) return false;
  if (/^(segunda|terca|quarta|quinta|sexta|sabado|domingo|amanha|hoje|ontem)$/.test(s)) return true;
  return /^(e |isso|essa|esse|o mesmo|a mesma|tambem|outra|a outra|o outro)\b/.test(s);
}

export function pushVoiceMemory(memory, user, reply) {
  var next = (memory || []).concat([
    { role: "user", text: String(user || "").slice(0, 240) },
    { role: "model", text: String(reply || "").slice(0, 240) },
  ]);
  return next.slice(-8);
}

export function voiceUndoAsked(text) {
  var s = fold(text);
  if (!s) return false;
  if (/\b(site|app|aplicacao|codigo)\b/.test(s)) return false;
  if (/^(desfaz|desfazer|desfaz isso|desfaz a ultima|desfaz o ultimo|anula|anula isso|cancela isso|cancela o ultimo|volta atras|voltar atras|nao era isso)$/.test(s)) return true;
  return /volta atras|voltar atras|nao era isso|desfaz isso|desfaz a ultima|desfaz o ultimo/.test(s);
}

var WAKE_SINA = "sina|cina|zina|syna|sinna";
var WAKE_OLD = "jarvis|jarviz|jarves|jarvas|jarbis|jarbas|javis|jervis|djarvis|giarvis|charvis";
var WAKE_WORD = WAKE_SINA + "|" + WAKE_OLD;
var WAKE_RE = new RegExp("\\b(?:" + WAKE_WORD + ")\\b");
var SINA_RE = new RegExp("^(?:" + WAKE_SINA + ")$");
var WAKE_GREETING = /^(?:ola|ei|hey|oh|bom dia|boa tarde|boa noite)$/;

/** Minúsculas sem acentos, com o mesmo comprimento, para cortar o texto original na mesma posição. */
function foldSameLength(raw) {
  var out = "";
  var i;
  for (i = 0; i < raw.length; i++) out += raw.charAt(i).toLowerCase().normalize("NFD").charAt(0) || " ";
  return out;
}

/**
 * Separa «Sina» do pedido que vem a seguir. «Sina» é uma palavra comum, por isso só conta
 * no início ou a seguir a uma saudação. O nome antigo continua a valer, até à terceira palavra,
 * para não acordar com conversa que só fala dela.
 */
export function wakeSplit(text) {
  var raw = String(text || "");
  var hit = new RegExp("(^|[^a-z0-9])(" + WAKE_WORD + ")(?![a-z0-9])").exec(foldSameLength(raw));
  if (!hit) return null;
  var at = hit.index + hit[1].length;
  var before = fold(raw.slice(0, at));
  if (SINA_RE.test(hit[2])) {
    if (before && !WAKE_GREETING.test(before)) return null;
  } else if (before && before.split(" ").length > 3) return null;
  var request = raw.slice(at + hit[2].length).replace(/^[\s,.!?;:\u2013\u2014-]+/, "").trim();
  if (!request && /^(?:bom dia|boa tarde|boa noite)$/.test(before)) request = before.charAt(0).toUpperCase() + before.slice(1);
  return { before: before, request: request };
}

export function voiceKeepAsked(text) {
  var s = fold(text);
  if (!s || WAKE_RE.test(s)) return false;
  if (/^(continua|fica|continua a falar|fica comigo)$/.test(s)) return true;
  return /continua a falar|continua a ouvir|fica a falar|fica a ouvir|fica a escuta|fala comigo|vamos continuar|podes continuar|nao pares|sem clicar/.test(s);
}

export function voiceStopAsked(text) {
  var s = fold(text);
  return /^(para|chega|podes parar|ja chega|para de ouvir|deixa de ouvir|cala te|podes parar de ouvir)$/.test(s);
}

export function columnsOf(raw) {
  var out = [];
  String(raw || "").split(/[,;/]|\be\b/).forEach(function(part) {
    var col = normColumn(part);
    if (col && out.indexOf(col) < 0) out.push(col);
  });
  return out;
}

function listColumns(raw) {
  var s = fold(raw);
  var out = [];
  function add(col) {
    if (col && out.indexOf(col) < 0) out.push(col);
  }
  if (/\binbox\b|\bcaixa de entrada\b/.test(s)) add("inbox");
  if (/\bhoje\b|\btoday\b/.test(s)) add("today");
  if (/\bhorizonte conclu|\blongo conclu/.test(s)) add("longdone");
  else if (/\bhorizonte\b|\blongo prazo\b/.test(s)) add("long");
  if (/\bconcluidas\b|\bconcluido\b|\bfeitos\b|\bfeitas\b|\bfeito\b/.test(s)) add("done");
  else if (/\b(?:em|para|no|na) concluir\b/.test(s)) add("done");
  return out;
}

function openColumns(raw) {
  return listColumns(raw).filter(function(col) {
    return col === "inbox" || col === "today" || col === "long";
  });
}

function splitSteps(text) {
  return fold(text).split(/\s+\be depois\b|\s+\bdepois\b|\s+\be a seguir\b|\s+\ba seguir\b|\s+\be entao\b|\s+\be\s+(?:depois\s+)?organiz\w*/).map(function(part) {
    return part.trim();
  }).filter(Boolean);
}

function startsComplete(text) {
  return /^(?:podes |quero |vais |podias )?(?:conclui|concluir|concluas|marca como feit|dar como feit|passa(?:r)? (?:a|para) feit|fecha todas)/.test(text);
}

function startsWipe(text) {
  return /^(?:podes |quero(?:\s+que)?\s+|vais |podias )?(?:me\s+)?(?:apaga|apagar|apagues|apague|limpa|limpar|limpes|limpe|esvazia|esvaziar|deita fora)/.test(text);
}

function bulkWords(text) {
  return /\b(?:todas|todos|tudo)\b/.test(text);
}

function planLead(text) {
  return String(text || "")
    .replace(/^(?:ok\s+)?(?:entao\s+)?(?:primeiro\s+)?(?:(?:podes|podias)\s+)?/i, "")
    .replace(/^quero\s+que\s+/i, "")
    .trim();
}

function planStep(text) {
  text = planLead(text);
  var cut = text.search(/\b(?:e\s+)?(?:apaga|apagar|limpa|limpar|esvazia|esvaziar)\b/);
  if (startsComplete(text) && cut > 0) {
    var head = planStep(text.slice(0, cut).trim());
    var tail = planStep(text.slice(cut).replace(/^e\s+/, "").trim());
    if (head && tail) return head.concat(tail);
    return null;
  }
  if (startsComplete(text) && bulkWords(text)) {
    var cols = openColumns(text);
    if (!cols.length) return null;
    return [{ name: "concluir_lista", args: { colunas: cols.join(",") } }];
  }
  if (startsWipe(text) && !startsComplete(text) && (bulkWords(text) || /\bconclu|\bfeitos?\b|\bfeitas?\b/.test(text) || /^(?:podes |quero(?:\s+que)?\s+)?(?:limpa|limpar|esvazia|esvaziar|apaga|apagar) (?:a |as |o |os )?(?:tarefas?\s+)?(?:inbox|concluidas|concluido|concluir|feitos|feitas|feito)$/.test(text))) {
    var targets = listColumns(text);
    var calls = [];
    if (targets.indexOf("inbox") >= 0) calls.push({ name: "limpar_tarefas", args: { coluna: "inbox" } });
    if (targets.indexOf("longdone") >= 0) calls.push({ name: "limpar_tarefas", args: { coluna: "longdone" } });
    var mentionsDone = targets.indexOf("done") >= 0 || (targets.indexOf("longdone") < 0 && /\bconclu|\bfeito|\bfeita/.test(text));
    if (mentionsDone) calls.push({ name: "limpar_tarefas", args: { coluna: "done" } });
    return calls.length ? calls : null;
  }
  return null;
}

/** Só a frase de abrir o modo, sem coisas para o dia lá dentro: essas vão já para a IA. */
export function voicePlanAsked(text) {
  var s = fold(text);
  if (!s || s.split(" ").length > 9) return false;
  return /organiz\w* (?:o |me o |o meu )?dia|organizar (?:as )?(?:ideias|coisas)|organizar a cabeca|modo (?:de )?(?:ideias|organizar)|despejar (?:a cabeca|tudo|ideias)|tenho (?:varias|muitas) coisas|vou dizer (?:tudo|varias coisas)|planear o dia|planeia (?:me )?o dia/.test(s);
}

/** Frase longa a organizar o dia (várias coisas + «tenho que»), não um pedido de relatório. */
/** O que foi pedido antes de «organizar o dia» (limpar concluídas, concluir inbox, etc.). */
function organizePreludeText(text) {
  var raw = String(text || "").trim();
  if (!raw || !/\borganiz\w*\b/i.test(raw)) return "";
  var m = /\bantes de(?:\s+comecar)?(?:\s+a)?\s+organiz\w*/i.exec(raw);
  if (m && m.index > 0) return raw.slice(0, m.index).trim();
  m = /\b(?:e\s+)?organiz\w*(?:\s+(?:o|me(?:u)?))?\s+(?:meu\s+)?dia\b/i.exec(raw);
  if (m && m.index > 4) return raw.slice(0, m.index).replace(/\s+e\s*$/i, "").trim();
  return "";
}

/** Ações em massa que devem correr antes do menu de organização. */
export function organizeSetupCalls(text) {
  var prelude = organizePreludeText(text);
  if (!prelude) return [];
  var steps = splitSteps(planLead(prelude));
  if (!steps.length) steps = [planLead(prelude)];
  var calls = [];
  var i;
  for (i = 0; i < steps.length; i++) {
    var part = planStep(steps[i]);
    if (!part) break;
    calls = calls.concat(part);
  }
  return calls;
}

export function voiceOrganizeDump(text) {
  var s = fold(text);
  if (!s || !/\borganiz\w*\b/.test(s)) return false;
  if (organizeSetupCalls(text).length) return true;
  if (s.split(" ").length < 10) return false;
  var chores = (s.match(/\b(?:tenho|temos|tem)\s+que\b/g) || []).length;
  if (chores >= 2) return true;
  if (/\bprimeiro\s+podes\b/.test(s)) return true;
  if (/\bentre\s+hoje\s+e\s+amanha\b/.test(s)) return true;
  return false;
}

function planOpen(text) {
  var s = fold(text);
  if (/^(?:podes |quero )?(?:abre|abrir|mostra|vai para) (?:me )?(?:a |o )?vinted$/.test(s)) {
    return [{ name: "ir_para", args: { destino: "vinted" } }];
  }
  var project = s.match(/^(?:podes |quero )?(?:abre|abrir|mostra|vai para) (?:me )?(?:o |a )?projeto (.+)$/);
  if (project && project[1]) return [{ name: "abrir_projeto", args: { projeto: project[1].trim() } }];
  return null;
}

var ACTION_START = /^(?:podes |quero que |quero |vais |preciso que |consegues |por favor )?(?:conclui|concluir|cria|criar|apaga|apagar|mete|meter|poe|por|move|mover|muda|mudar|adiciona|adicionar|acrescenta|marca|marcar|passa|passar|reabre|reabrir|edita|editar|regista|registar|tira|tirar|renomeia|renomear|limpa|limpar|copia|copiar|lembra|escreve|escrever|anota|vende|vendi|comprei|gastei|recebi)\b/;

function planBrief(text) {
  var s = fold(text);
  if (!s) return null;
  if (/\borganiz\w*\b/.test(s) || voiceOrganizeDump(text)) return null;
  if (/^(?:e |entao )?(?:para a |pra a |para |pra |nesta |na |da |esta |a )?semana(?: toda)?$/.test(s)) {
    return [{ name: "o_que_tenho_hoje", args: { periodo: "semana" } }];
  }
  if (/^(?:abre|mostra|abrir|mostrar) (?:me )?(?:o )?relatorio$/.test(s)) {
    return [{ name: "o_que_tenho_hoje", args: { periodo: "hoje" } }];
  }
  if (ACTION_START.test(s)) return null;
  var reportAsk = /\bo que(?: e que)?(?: eu)? tenho(?:\s+que)?\s+(?:para\s+)?(?:fazer|na agenda)|\bo que(?: e que)?(?: eu)? tenho\s+(?:hoje|amanha|esta semana|na\s+\w+)|\bque e que(?: eu)? tenho(?:\s+que)?\s+(?:para\s+)?fazer|\bo que vou\b|\banalise d|\bresumo d|\brelatorio\b/;
  if (!reportAsk.test(s)) return null;
  if (/a seguir|agora\b|proxim/.test(s)) return null;
  if (/wishlist|desejo|gasto|foco|vinted|projeto/.test(s)) return null;
  if (/\bnota\b/.test(s) && !/tarefa|fazer|semana|hoje|agenda|segunda|terca|quarta|quinta|sexta|sabado|domingo|amanha/.test(s)) return null;
  var names = ["segunda", "terca", "quarta", "quinta", "sexta", "sabado", "domingo", "amanha", "ontem"];
  var i;
  for (i = 0; i < names.length; i++) {
    if (!new RegExp("\\b" + names[i] + "\\b").test(s)) continue;
    if (new RegExp("\\b" + names[i] + "\\s+tenho\\s+que\\b").test(s)) continue;
    return [{ name: "o_que_tenho_hoje", args: { periodo: "dia", dia: names[i] } }];
  }
  if (/\bsemana\b/.test(s)) return [{ name: "o_que_tenho_hoje", args: { periodo: "semana" } }];
  if (/\bhoje\b|\bdia\b|\bagenda\b/.test(s)) return [{ name: "o_que_tenho_hoje", args: { periodo: "hoje" } }];
  return null;
}

function noteTitle(raw) {
  var mark = raw.match(/t[ií]tulo\s*(?:é|e|:)?\s*/i);
  if (!mark) return "";
  var rest = raw.slice(mark.index + mark[0].length);
  var stop = rest.search(/\b(?:onde|resumo|t[oó]picos?|topics?|com os|e quero|e mete|e p[oõ]e|quero meter)\b/i);
  var title = stop >= 0 ? rest.slice(0, stop) : rest;
  return title.replace(/^(?:o |a )/i, "").replace(/\s+(?:e|,)\s*$/, "").replace(/[.,;]+$/g, "").trim();
}

function noteTopics(raw) {
  var mark = raw.match(/\b(?:t[oó]picos?|topics?)\b\s+(.+)$/i);
  if (!mark) return [];
  return mark[1].split(/\s*,\s*|\s+e\s+/i).map(function(part) {
    return part.replace(/^(?:o |a )?(?:t[oó]pico|topic)\s+/i, "").replace(/[.]/g, "").trim();
  }).filter(Boolean).slice(0, 12);
}

function planNote(text) {
  var raw = String(text || "").replace(/\s+/g, " ").trim();
  var s = fold(raw);
  var title = noteTitle(raw);
  var topics = noteTopics(raw);
  if (/\bnota\b/.test(s) && /(?:apag|elimina|remove)/.test(s)) {
    var name = raw.replace(/^.*?\bnota\b\s*/i, "").replace(/^(?:do|da|de|chamada|chamado|com o título|com o titulo|com título|com titulo)\s+/i, "").trim();
    if (!fold(name) || /^(essa|esta|isso|aquela|aquele)$/.test(fold(name))) {
      return [{ name: "perguntar", args: { pergunta: "Martim, qual é o título da nota?" } }];
    }
    return [{ name: "apagar_nota", args: { consulta: name } }];
  }
  if (title && topics.length && !/\btarefa|\bevento|\blembrete/.test(s)) {
    return [{ name: "criar_nota", args: { blocos: "titulo: " + title + "; resumo: " + topics.join(", ") } }];
  }
  if (!/\bnota\b/.test(s)) return null;
  if (!/(?:cria|criar|adiciona|adicionar|escreve|escrever|mete|meter|quero)/.test(s)) return null;
  if (!title && !topics.length) return null;
  var blocks = [];
  if (title) blocks.push("titulo: " + title);
  if (topics.length) blocks.push("resumo: " + topics.join(", "));
  else if (/\bresumo\b/.test(s)) blocks.push("resumo");
  if (!blocks.length) return null;
  return [{ name: "criar_nota", args: { blocos: blocks.join("; ") } }];
}

function modelHeard(raw) {
  return String(raw || "")
    .replace(/^(?:o|a|os|as|que|um|uma)\s+/i, "")
    .replace(/\b(?:modelo de sapatilhas|modelo|de sapatilhas|sapatilhas|sapatilha|t[eé]nis)\b/gi, " ")
    .replace(/[?.!,]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function planShop(text) {
  var raw = String(text || "").replace(/\s+/g, " ").trim();
  var s = fold(raw);
  var lead = /^(?:(?:podes |quero que )?(?:mete|meter|marca|marcar|poe|regista|registar) (?:que|como) )?(?:ja )?cheg(?:ou|aram)\b/.test(s);
  var tail = /^(?:o |a |os |as )?\S.* (?:ja )?cheg(?:ou|aram)$/.test(s);
  if ((lead || tail) && !/\b(?:alguma|algum|alguem|quando|quais|qual|o que|encomenda)\b/.test(s)) {
    var heard = lead
      ? modelHeard(raw.replace(/^.*?(?:j[aá] )?cheg(?:ou|aram)\s*/i, ""))
      : modelHeard(raw.replace(/\s+(?:j[aá]\s+)?cheg(?:ou|aram)[?.!]*$/i, ""));
    if (!heard) return [{ name: "perguntar", args: { pergunta: "Martim, qual é o modelo que chegou?" } }];
    return [{ name: "marcar_chegada", args: { projeto: "resale", consulta: heard } }];
  }
  if (/lucr/.test(s) && /resale|resell|ressel|sapatilh|sneaker|tenis|loja/.test(s)) {
    return [{ name: "resumo_loja", args: { projeto: "resale" } }];
  }
  return null;
}

var WEEK_WORD = "segunda|terca|quarta|quinta|sexta|sabado|domingo|amanha|ontem";

var NUM_WORDS = {
  um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
  dez: 10, onze: 11, doze: 12, quinze: 15, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, meia: 0.5,
};

function countWord(word) {
  var text = String(word || "").trim();
  var n = Number(text.replace(",", "."));
  if (isFinite(n) && n > 0) return n;
  return NUM_WORDS[fold(text)] || 0;
}

function reminderMinutes(count, half, unit) {
  var n = countWord(count);
  if (!n) return 0;
  var hours = /^hora/i.test(unit);
  var minutes = hours ? n * 60 : n;
  if (half && hours) minutes += 30;
  return Math.round(minutes);
}

function cleanReminder(text) {
  return String(text || "").replace(/^(?:de|para|que|a)\s+/i, "").replace(/[.!?]+$/g, "").trim();
}

function planReminder(raw) {
  var text = String(raw || "").replace(/\s+/g, " ").trim();
  var after = text.match(/^(?:podes\s+)?lembra[\s-]*me\s+(?:daqui\s+a|dentro\s+de|em)\s+(\S+)(\s+e\s+meia)?\s+(minutos?|horas?)(\s+e\s+meia)?\s*(.*)$/i);
  var before = text.match(/^(?:podes\s+)?lembra[\s-]*me\s+(.+?)\s+(?:daqui\s+a|dentro\s+de)\s+(\S+)(\s+e\s+meia)?\s+(minutos?|horas?)(\s+e\s+meia)?[.!?]*$/i);
  var minutes = 0;
  var what = "";
  if (after) {
    minutes = reminderMinutes(after[1], after[2] || after[4], after[3]);
    what = cleanReminder(after[5]);
  } else if (before) {
    minutes = reminderMinutes(before[2], before[3] || before[5], before[4]);
    what = cleanReminder(before[1]);
  }
  if (!minutes) return null;
  if (!what) return [{ name: "perguntar", args: { pergunta: "Martim, lembro-te de quê?" } }];
  return [{ name: "lembrar", args: { texto: what, minutos: minutes } }];
}

function planChat(text) {
  var s = fold(text);
  if (!s) return null;
  if (/^(?:ola|bom dia|boa tarde|boa noite|hey|ei)(?: (?:jarvis|sinapse|sina|assistente|martim))?(?: tudo bem)?$/.test(s)) {
    return [{ name: "bom_dia", args: {} }];
  }
  if (/^como (?:e que )?(?:esta|vai|e) o (?:meu )?dia(?: de hoje)?$/.test(s)) return [{ name: "bom_dia", args: {} }];
  var short = s.split(" ").length <= 7;
  if (short && /que horas (?:e que )?sao|^diz me as horas$|^horas$/.test(s)) return [{ name: "horas", args: {} }];
  if (short && /que dia e (?:que e )?hoje|em que dia estamos|que data e hoje|a quantos estamos/.test(s)) {
    return [{ name: "horas", args: { data: true } }];
  }
  if (/(?:o que|que e que)(?: e que)?(?: eu)? (?:tenho|ha|vem) a seguir|qual (?:e )?(?:a )?(?:minha )?proxima (?:coisa|tarefa|reuniao|marcacao)|qual (?:e )?o (?:meu )?proximo evento|o que (?:e que )?(?:eu )?tenho agora|o que (?:e que )?vem agora/.test(s)) {
    return [{ name: "a_seguir", args: {} }];
  }
  if (/^(?:que|quais) (?:sao os )?lembretes|^(?:os )?meus lembretes|^(?:lista|diz me) (?:os )?(?:meus )?lembretes|^que lembretes tenho/.test(s)) {
    return [{ name: "listar_lembretes", args: {} }];
  }
  if (/^(?:desliga|desativa|tira|cala) (?:os |me os )?avisos/.test(s)) return [{ name: "avisos_agenda", args: { ligado: false } }];
  if (/^(?:liga|ativa|volta a ligar) (?:os |me os )?avisos/.test(s)) return [{ name: "avisos_agenda", args: { ligado: true } }];
  var pace = speedChange(s);
  if (pace) return [{ name: "velocidade_voz", args: { mudanca: pace } }];
  var wake = wakeChange(s);
  if (wake != null) return [{ name: "ouvir_jarvis", args: { ligado: wake } }];
  return planReminder(text);
}

function speedChange(s) {
  if (s.split(" ").length > 8) return "";
  if (/velocidade (?:normal|habitual|de sempre)|^fala normal(?:mente)?$/.test(s)) return "normal";
  var fast = /\b(?:depressa|rapido|acelera)\b|(?:aumenta|sobe) a velocidade/.test(s);
  var slow = /\b(?:devagar|devagarinho|lento|abranda)\b|(?:diminui|baixa|reduz) a velocidade/.test(s);
  if (fast === slow) return "";
  if (!/\bfala|\bvoz\b|velocidade|^(?:mais )?(?:depressa|rapido|devagar|lento)$|^(?:acelera|abranda)$/.test(s)) return "";
  return fast ? "mais" : "menos";
}

function wakeChange(s) {
  if (s.split(" ").length > 7 || !WAKE_RE.test(s)) return null;
  if (/\b(?:desliga|desativa|tira|para de|deixa de|nao)\b/.test(s)) return false;
  if (/\b(?:liga|ativa|poe|mete|fica|volta)\b/.test(s)) return true;
  return null;
}

export function steerVoice(text, calls) {
  var s = fold(text);
  if (/\bsemana\b/.test(s) && !new RegExp("\\b(?:" + WEEK_WORD + ")\\b").test(s)) {
    var pointed = false;
    var next = (calls || []).map(function(call) {
      if (!call || call.name !== "o_que_tenho_hoje") return call;
      pointed = true;
      return { name: "o_que_tenho_hoje", args: { periodo: "semana" } };
    });
    if (!pointed && /tenho|fazer|relatorio|agenda/.test(s)) {
      return [{ name: "o_que_tenho_hoje", args: { periodo: "semana" } }];
    }
    return next;
  }
  return calls;
}

var FIX_SKIP = /^(hoje|amanha|ontem|manha|tarde|noite|segunda|terca|quarta|quinta|sexta|sabado|domingo|sim|nao|isso|aquilo|esse|essa|este|esta)$/;

function cleanFix(raw) {
  return String(raw || "").replace(/^[\s"«“'(]+|[\s"»”')!?.,;:]+$/g, "").replace(/\s+/g, " ").trim();
}

/** Parece-se no som: o reconhecimento troca palavras parecidas, não troca «hoje» por «amanhã». */
export function soundsAlike(heard, right) {
  var a = fold(heard).replace(/\s+/g, "");
  var b = fold(right).replace(/\s+/g, "");
  if (!a || !b || a === b) return false;
  if (/\d/.test(a + b)) return false;
  if (FIX_SKIP.test(fold(heard)) || FIX_SKIP.test(fold(right))) return false;
  if (a.length >= 3 && b.length >= 3 && a.slice(0, 3) === b.slice(0, 3)) return true;
  var longest = Math.max(a.length, b.length);
  return editDistance(a, b) <= Math.max(2, Math.floor(longest * 0.4));
}

/**
 * Correções ditas sem precisar da IA. «Quando digo X quero dizer Y» e «corrige X para Y»
 * aprendem sempre; «não é X, é Y» só quando X e Y soam parecido.
 */
export function planWordFix(text) {
  var said = String(text || "").replace(/^\s*(?:jarvis|sina|cina|zina)[\s,.:;!]+/i, "").trim();
  var words = function(value) { return value.split(" ").length <= 4; };
  var forget = said.match(/^(?:esquece|apaga|esqueça)\s+(?:a\s+)?(?:palavra|corre[cç][aã]o(?:\s+de)?)\s+(.+)$/i);
  if (forget) {
    var gone = cleanFix(forget[1]);
    return gone && words(gone) ? [{ name: "aprender_palavra", args: { ouvido: gone, esquecer: true } }] : null;
  }
  var spoken = said.match(/^quando\s+(?:eu\s+)?(?:digo|disser|falo)\s+(.+?)[,]?\s+(?:quero\s+dizer|estou\s+a\s+dizer|é)\s+(.+)$/i);
  var command = !spoken && said.match(/^(?:corrige|aprende(?:\s+que)?)\s+(?:a\s+palavra\s+)?(.+?)\s+(?:para|por|quer\s+dizer|é)\s+(.+)$/i);
  var loose = !spoken && !command && said.match(/^n[aã]o\s+(?:é|era|disse)\s+(.+?)[,;.]?\s+(?:é|era|mas\s+sim|mas\s+é)\s+(.+)$/i);
  var found = spoken || command || loose;
  if (!found) return null;
  var heard = cleanFix(found[1]);
  var right = cleanFix(found[2]);
  if (!heard || !right || fold(heard) === fold(right) || !words(heard) || !words(right)) return null;
  if (command && (heard.split(" ").length > 2 || /^(o|a|os|as|um|uma|no|na|do|da|ao|à)$/i.test(heard.split(" ")[0]))) return null;
  if (loose && !soundsAlike(heard, right)) return null;
  return [{ name: "aprender_palavra", args: { ouvido: heard, certo: right } }];
}

function tokensOf(text) {
  return String(text || "").split(/\s+/).map(function(raw) {
    return { raw: raw.replace(/^[«"“'(]+|[»"”')!?.,;:]+$/g, ""), key: fold(raw) };
  }).filter(function(token) { return token.key; });
}

/** Compara o que foi ouvido com o texto corrigido e devolve as trocas de uma a três palavras. */
export function wordFixes(heardText, fixedText) {
  var a = tokensOf(heardText);
  var b = tokensOf(fixedText);
  var n = a.length;
  var m = b.length;
  var table = [];
  var i;
  var j;
  for (i = 0; i <= n; i++) {
    table[i] = [];
    for (j = 0; j <= m; j++) table[i][j] = 0;
  }
  for (i = n - 1; i >= 0; i--) {
    for (j = m - 1; j >= 0; j--) {
      table[i][j] = a[i].key === b[j].key ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  var out = [];
  var gapA = [];
  var gapB = [];
  function flush() {
    if (gapA.length && gapB.length && gapA.length <= 3 && gapB.length <= 3) {
      out.push({
        ouvido: gapA.map(function(t) { return t.raw; }).join(" "),
        certo: gapB.map(function(t) { return t.raw; }).join(" "),
      });
    }
    gapA = [];
    gapB = [];
  }
  i = 0;
  j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i].key === b[j].key) {
      flush();
      i += 1;
      j += 1;
    } else if (j < m && (i >= n || table[i][j + 1] >= table[i + 1][j])) {
      gapB.push(b[j]);
      j += 1;
    } else {
      gapA.push(a[i]);
      i += 1;
    }
  }
  flush();
  return out;
}

export function planVoice(text) {
  var said = normalizeSpeech(text);
  var fix = planWordFix(said);
  if (fix) return fix;
  var chat = planChat(said);
  if (chat) return chat;
  var open = planOpen(said);
  if (open) return open;
  var brief = planBrief(said);
  if (brief) return brief;
  var note = planNote(said);
  if (note) return note;
  var shop = planShop(said);
  if (shop) return shop;
  var steps = splitSteps(said);
  if (!steps.length) return null;
  var calls = [];
  var i;
  for (i = 0; i < steps.length; i++) {
    var part = planStep(steps[i]);
    if (!part) return null;
    calls = calls.concat(part);
  }
  return calls.length ? calls : null;
}
