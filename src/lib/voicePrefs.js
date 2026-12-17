/** Ajustes da voz guardados neste browser: a velocidade da fala e a escuta de «Jarvis». */

var SPEED_KEY = "sinapse_voice_speed";
var SPEED_BUMP_KEY = "sinapse_voice_speed_bump";
var WAKE_KEY = "sinapse_voice_wake";
var WORDS_KEY = "sinapse_voice_words";
var WORDS_MAX = 40;

export var SPEED_DEFAULT = 1.25;
export var SPEED_MIN = 0.85;
export var SPEED_MAX = 2;
export var SPEED_STEP = 0.05;

function store() {
  try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; }
}

function read(key) {
  var box = store();
  if (!box) return null;
  try { return box.getItem(key); } catch { return null; }
}

function write(key, value) {
  var box = store();
  if (!box) return;
  try { box.setItem(key, value); } catch { /* sem espaço */ }
}

export function clampSpeed(value) {
  var n = Number(value);
  if (!isFinite(n) || n <= 0) return SPEED_DEFAULT;
  n = Math.round(n / SPEED_STEP) * SPEED_STEP;
  n = Math.round(n * 100) / 100;
  return Math.min(SPEED_MAX, Math.max(SPEED_MIN, n));
}

/** Uma vez só: quem tinha ficado abaixo do novo normal passa para ele, porque o Martim pediu mais rapidez. */
export function voiceSpeed() {
  var saved = read(SPEED_KEY);
  if (read(SPEED_BUMP_KEY) !== "1") {
    write(SPEED_BUMP_KEY, "1");
    if (saved != null && saved !== "" && clampSpeed(saved) < SPEED_DEFAULT) {
      write(SPEED_KEY, String(SPEED_DEFAULT));
      saved = String(SPEED_DEFAULT);
    }
  }
  return saved == null || saved === "" ? SPEED_DEFAULT : clampSpeed(saved);
}

export function saveVoiceSpeed(value) {
  var next = clampSpeed(value);
  write(SPEED_KEY, String(next));
  return next;
}

/** mais e menos andam 0,1 de cada vez; normal volta ao habitual. */
export function nextSpeed(current, change) {
  if (change === "normal") return SPEED_DEFAULT;
  return clampSpeed(clampSpeed(current) + (change === "menos" ? -0.1 : 0.1));
}

export function speedLabel(value) {
  return clampSpeed(value).toFixed(2).replace(".", ",") + "×";
}

/** No telemóvel o Chrome apita a cada reinício do microfone, por isso a escuta fica no computador. */
export function wakeSupported(agent) {
  var ua = agent != null ? agent : (typeof navigator === "undefined" ? "" : navigator.userAgent || "");
  if (/Android|iPhone|iPad|iPod/i.test(ua)) return false;
  if (agent != null) return true;
  return typeof window !== "undefined" && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

/** Sem escolha guardada, fica ligado: foi o que o Martim pediu. «0» desliga. */
export function wakeOn() {
  var saved = read(WAKE_KEY);
  if (saved == null || saved === "") return true;
  return saved === "1";
}

export function setWakeOn(on) {
  write(WAKE_KEY, on ? "1" : "0");
}

function plainWord(value) {
  return String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
}

function cleanWord(value) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, 60);
}

function wordEntry(item) {
  if (!item || typeof item !== "object") return null;
  var ouvido = cleanWord(item.ouvido);
  if (!ouvido) return null;
  var at = Number(item.at) > 0 ? Math.round(Number(item.at)) : 0;
  if (item.gone) return { ouvido: ouvido, gone: true, at: at };
  var certo = cleanWord(item.certo);
  return certo ? { ouvido: ouvido, certo: certo, at: at } : null;
}

/**
 * Junta listas de vários aparelhos: por palavra ouvida ganha a mudança mais recente,
 * e uma palavra esquecida fica marcada para não voltar com a cópia de outro aparelho.
 */
export function mergeWords() {
  var byKey = {};
  var order = 0;
  Array.prototype.forEach.call(arguments, function(list) {
    (Array.isArray(list) ? list : []).forEach(function(raw) {
      var entry = wordEntry(raw);
      if (!entry) return;
      order += 1;
      var key = plainWord(entry.ouvido);
      var held = byKey[key];
      if (!held || entry.at >= held.entry.at) byKey[key] = { entry: entry, order: order };
    });
  });
  var all = Object.keys(byKey).map(function(key) { return byKey[key]; });
  all.sort(function(a, b) { return a.entry.at - b.entry.at || a.order - b.order; });
  var live = all.filter(function(item) { return !item.entry.gone; }).slice(-WORDS_MAX);
  var gone = all.filter(function(item) { return item.entry.gone; }).slice(-WORDS_MAX);
  return live.concat(gone).sort(function(a, b) { return a.entry.at - b.entry.at || a.order - b.order; }).map(function(item) { return item.entry; });
}

/** Tudo o que está guardado, com as datas e as palavras esquecidas, para sincronizar. */
export function wordEntries() {
  var raw = read(WORDS_KEY);
  if (!raw) return [];
  try {
    return mergeWords(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveWordEntries(list) {
  var merged = mergeWords(list);
  if (JSON.stringify(merged) === JSON.stringify(wordEntries())) return false;
  write(WORDS_KEY, JSON.stringify(merged));
  return true;
}

function stamp(list) {
  var last = list.reduce(function(max, item) { return Math.max(max, item.at || 0); }, 0);
  return Math.max(Date.now(), last + 1);
}

/** Palavras que o Martim ensinou: o que o reconhecimento ouve e o que ele quis dizer. */
export function loadWords() {
  return wordEntries().filter(function(item) { return !item.gone; }).map(function(item) {
    return { ouvido: item.ouvido, certo: item.certo };
  });
}

export function learnWord(heard, right) {
  var ouvido = cleanWord(heard);
  var certo = cleanWord(right);
  if (!ouvido || !certo || plainWord(ouvido) === plainWord(certo)) return null;
  var list = wordEntries();
  write(WORDS_KEY, JSON.stringify(mergeWords(list, [{ ouvido: ouvido, certo: certo, at: stamp(list) }])));
  return { ouvido: ouvido, certo: certo };
}

/** Por voz aceita a palavra ouvida ou a certa; no ecrã, `onlyHeard` apaga só aquela linha. */
export function forgetWord(heard, onlyHeard) {
  var list = wordEntries();
  var target = plainWord(heard);
  var hits = list.filter(function(item) {
    return !item.gone && (plainWord(item.ouvido) === target || (!onlyHeard && plainWord(item.certo) === target));
  });
  if (!hits.length) return 0;
  var at = stamp(list);
  write(WORDS_KEY, JSON.stringify(mergeWords(list, hits.map(function(item) { return { ouvido: item.ouvido, gone: true, at: at }; }))));
  return hits.length;
}

var ACCENTS = { a: "[aáàâã]", e: "[eéê]", i: "[ií]", o: "[oóôõ]", u: "[uúü]", c: "[cç]" };

function wordPattern(word) {
  return plainWord(word).split("").map(function(ch) {
    if (ACCENTS[ch]) return ACCENTS[ch];
    if (ch === " ") return "\\s+";
    return ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }).join("");
}

/** Troca palavra inteira, sem olhar a maiúsculas nem acentos. */
export function applyWords(text, words) {
  var out = String(text || "");
  (words || loadWords()).forEach(function(item) {
    if (!item || !item.ouvido || !item.certo) return;
    var re = new RegExp("(^|[^\\p{L}\\p{N}])(" + wordPattern(item.ouvido) + ")(?=$|[^\\p{L}\\p{N}])", "giu");
    out = out.replace(re, function(all, before) { return before + item.certo; });
  });
  return out;
}
