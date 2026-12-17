import assert from "node:assert/strict";
import test from "node:test";

var memory = {};
globalThis.localStorage = {
  getItem: function(key) { return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null; },
  setItem: function(key, value) { memory[key] = String(value); },
  removeItem: function(key) { delete memory[key]; },
};

var prefs = await import("../src/lib/voicePrefs.js");

test("a velocidade fica guardada, arredondada e dentro dos limites", function() {
  assert.equal(prefs.voiceSpeed(), 1.1);
  assert.equal(prefs.saveVoiceSpeed("1.27"), 1.25);
  assert.equal(prefs.voiceSpeed(), 1.25);
  assert.equal(prefs.saveVoiceSpeed(4), prefs.SPEED_MAX);
  assert.equal(prefs.saveVoiceSpeed(0.2), prefs.SPEED_MIN);
  assert.equal(prefs.clampSpeed("abc"), 1.1);
  assert.equal(prefs.speedLabel(1.1), "1,10×");
});

test("mais e menos andam 0,1 e param nos limites", function() {
  assert.equal(prefs.nextSpeed(1.1, "mais"), 1.2);
  assert.equal(prefs.nextSpeed(1.1, "menos"), 1);
  assert.equal(prefs.nextSpeed(1.45, "mais"), 1.5);
  assert.equal(prefs.nextSpeed(1.5, "mais"), 1.5);
  assert.equal(prefs.nextSpeed(0.9, "menos"), 0.85);
  assert.equal(prefs.nextSpeed(1.4, "normal"), 1.1);
});

test("a escuta de «Jarvis» começa desligada e só existe no computador", function() {
  assert.equal(prefs.wakeOn(), false);
  prefs.setWakeOn(true);
  assert.equal(prefs.wakeOn(), true);
  prefs.setWakeOn(false);
  assert.equal(prefs.wakeOn(), false);
  assert.equal(prefs.wakeSupported("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0"), true);
  assert.equal(prefs.wakeSupported("Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile"), false);
  assert.equal(prefs.wakeSupported("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)"), false);
});
