import assert from "node:assert/strict";
import test from "node:test";
import { feedVoiceCode, typingInField, VOICE_CODE_GAP_MS } from "../src/lib/voiceCode.js";

function type(keys, gap) {
  var state = { buf: "", last: 0 };
  var now = 10000;
  var last = null;
  var step = gap == null ? 80 : gap;
  for (var i = 0; i < keys.length; i++) {
    var key = keys[i];
    now += step;
    var event = key === "0"
      ? { key: "0", code: "Digit0" }
      : key === "num0"
        ? { key: "0", code: "Numpad0" }
        : { key: key, code: "Key" + key.toUpperCase() };
    last = feedVoiceCode(state, event, now);
    state = last;
  }
  return last;
}

test("0sina liga, em maiúsculas também", function() {
  assert.equal(type("0sina").matched, true);
  assert.equal(type("0SINA").matched, true);
  assert.equal(type(["num0", "s", "i", "n", "a"]).matched, true);
});

test("sem o zero, ou a meio, não liga", function() {
  assert.equal(type("sina").matched, false);
  assert.equal(type("0sin").matched, false);
  assert.equal(type("0sinx").matched, false);
  assert.equal(type("n").consumed, false);
});

test("uma pausa longa parte a sequência", function() {
  var state = feedVoiceCode({ buf: "", last: 0 }, { key: "0", code: "Digit0" }, 1000);
  state = feedVoiceCode(state, { key: "s", code: "KeyS" }, 1000 + 200);
  state = feedVoiceCode(state, { key: "i", code: "KeyI" }, 1000 + 200 + VOICE_CODE_GAP_MS + 50);
  assert.equal(state.matched, false);
  assert.equal(state.buf, "");
});

test("teclas com Ctrl não contam", function() {
  var state = feedVoiceCode({ buf: "", last: 0 }, { key: "0", code: "Digit0", ctrlKey: true }, 1000);
  assert.equal(state.buf, "");
  assert.equal(state.consumed, false);
});

test("um 0 sozinho não fecha a sequência e não é consumido", function() {
  var state = feedVoiceCode({ buf: "", last: 0 }, { key: "0", code: "Digit0" }, 1000);
  assert.equal(state.matched, false);
  assert.equal(state.consumed, false);
  assert.equal(state.buf, "0");
});

test("só a sequência completa é consumida", function() {
  var mid = type("0sin");
  assert.equal(mid.consumed, false);
  assert.equal(type("0sina").consumed, true);
});

test("campos de texto não disparam o atalho", function() {
  assert.equal(typingInField({ target: { tagName: "INPUT", isContentEditable: false } }), true);
  assert.equal(typingInField({ target: { tagName: "TEXTAREA", isContentEditable: false } }), true);
  assert.equal(typingInField({ target: { tagName: "DIV", isContentEditable: true } }), true);
  assert.equal(typingInField({ target: { tagName: "BODY", isContentEditable: false } }), false);
});
