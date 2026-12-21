/** Sequência para ligar e enviar a voz: 0 + sina, maiúsculas ou minúsculas. */

export var VOICE_CODE = "0sina";
export var VOICE_CODE_GAP_MS = 4000;

/** Campos onde o 0 (e o resto) têm de ir para o texto, não para o atalho. */
export function typingInField(event) {
  var el = event && event.target;
  if (!el) return false;
  if (el.isContentEditable) return true;
  var tag = (el.tagName || "").toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") return true;
  if (el.closest) {
    if (el.closest("input,textarea,select,[contenteditable=''],[contenteditable='true'],[contenteditable=true],.vx-key,.vx-fix,.gn-ed,.gn-sheet,.nt-editor")) return true;
  }
  return false;
}

export function voiceCodeChar(event) {
  if (!event || event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return "";
  if (event.code === "Digit0" || event.code === "Numpad0") return "0";
  var key = event.key || "";
  if (key === "Shift" || key === "CapsLock" || key === "Dead" || key === "AltGraph") return "";
  if (key.length !== 1) return "";
  var ch = key.toLowerCase();
  if (ch === "0" || ch === "s" || ch === "i" || ch === "n" || ch === "a") return ch;
  return null;
}

export function stepVoiceCode(buf, ch, gapMs) {
  var base = gapMs > VOICE_CODE_GAP_MS ? "" : (buf || "");
  var next = base + ch;
  if (VOICE_CODE.indexOf(next) === 0) {
    var matched = next === VOICE_CODE;
    return { buf: matched ? "" : next, matched: matched, consumed: matched };
  }
  if (ch === "0") return { buf: "0", matched: false, consumed: false };
  return { buf: "", matched: false, consumed: false };
}

export function feedVoiceCode(state, event, now) {
  var current = state || { buf: "", last: 0 };
  var ch = voiceCodeChar(event);
  if (ch === "") return { buf: current.buf, last: current.last, matched: false, consumed: false };
  var at = now == null ? Date.now() : now;
  if (ch == null) return { buf: "", last: at, matched: false, consumed: false };
  var gap = current.last ? at - current.last : VOICE_CODE_GAP_MS + 1;
  var step = stepVoiceCode(current.buf, ch, gap);
  return { buf: step.buf, last: at, matched: step.matched, consumed: step.consumed };
}
