/** Ajustes da voz guardados neste browser: a velocidade da fala e a escuta de «Jarvis». */

var SPEED_KEY = "sinapse_voice_speed";
var WAKE_KEY = "sinapse_voice_wake";
var WORDS_KEY = "sinapse_voice_words";
var WORDS_MAX = 40;

export var SPEED_DEFAULT = 1.1;
export var SPEED_MIN = 0.85;
export var SPEED_MAX = 1.5;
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

export function voiceSpeed() {
  var saved = read(SPEED_KEY);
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

/** Palavras que o Martim ensinou: o que o reconhecimento ouve e o que ele quis dizer. */
export function loadWords() {
  var raw = read(WORDS_KEY);
  if (!raw) return [];
  try {
    var list = JSON.parse(raw);
    return Array.isArray(list) ? list.filter(function(item) { return item && item.ouvido && item.certo; }) : [];
  } catch {
    return [];
  }
}

export function learnWord(heard, right) {
  var ouvido = String(heard || "").replace(/\s+/g, " ").trim().slice(0, 60);
  var certo = String(right || "").replace(/\s+/g, " ").trim().slice(0, 60);
  if (!ouvido || !certo || plainWord(ouvido) === plainWord(certo)) return null;
  var rest = loadWords().filter(function(item) { return plainWord(item.ouvido) !== plainWord(ouvido); });
  var entry = { ouvido: ouvido, certo: certo };
  write(WORDS_KEY, JSON.stringify(rest.concat([entry]).slice(-WORDS_MAX)));
  return entry;
}

export function forgetWord(heard) {
  var list = loadWords();
  var rest = list.filter(function(item) { return plainWord(item.ouvido) !== plainWord(heard) && plainWord(item.certo) !== plainWord(heard); });
  write(WORDS_KEY, JSON.stringify(rest));
  return list.length - rest.length;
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
