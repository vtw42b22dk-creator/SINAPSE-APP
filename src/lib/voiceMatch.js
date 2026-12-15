/** Texto, datas e correspondência usados pelos comandos de voz. Sem acesso à rede. */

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
  var match = text.match(/^(\d{1,2})(?::(\d{1,2}))?$/);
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
  if (n > 720) n = 720;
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
  return Math.round(48 * hits / tokens.length);
}

export function bestMatch(list, query, labelOf) {
  var rows = list || [];
  var needle = query == null ? "" : String(query).trim();
  if (!needle) return { item: null, ambiguous: false, options: [] };
  var byId = rows.find(function(item) { return item && String(item.id) === needle; });
  if (byId) return { item: byId, ambiguous: false, options: [byId] };
  var ranked = [];
  rows.forEach(function(item) {
    var score = scoreMatch(needle, labelOf(item));
    if (score > 0) ranked.push({ item: item, score: score });
  });
  ranked.sort(function(a, b) { return b.score - a.score || fold(labelOf(a.item)).length - fold(labelOf(b.item)).length; });
  if (!ranked.length || ranked[0].score < 40) return { item: null, ambiguous: false, options: [] };
  var options = ranked.slice(0, 3).map(function(row) { return row.item; });
  var ambiguous = ranked.length > 1 && ranked[0].score < 100 && (ranked[0].score - ranked[1].score) < 8;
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

export function voiceUndoAsked(text) {
  var s = fold(text);
  if (!s) return false;
  if (/^(desfaz|desfazer|desfaz isso|desfaz a ultima|desfaz o ultimo|anula|anula isso|cancela isso|cancela o ultimo|volta atras|voltar atras|nao era isso)$/.test(s)) return true;
  return /volta atras|voltar atras|nao era isso|desfaz isso|desfaz a ultima|desfaz o ultimo/.test(s);
}

export function voiceKeepAsked(text) {
  var s = fold(text);
  if (!s) return false;
  if (/^(continua|fica|continua a falar|fica comigo)$/.test(s)) return true;
  return /continua a falar|continua a ouvir|fica a falar|fica a ouvir|fica a escuta|fala comigo|vamos continuar|podes continuar|nao pares|sem clicar/.test(s);
}

export function voiceStopAsked(text) {
  var s = fold(text);
  return /^(para|chega|podes parar|ja chega|para de ouvir|deixa de ouvir|cala te|podes parar de ouvir)$/.test(s);
}
