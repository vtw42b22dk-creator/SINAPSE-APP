import assert from "node:assert/strict";
import test from "node:test";
import { daysBetween, parseElevenVoice, sameColor, voiceKeepAsked, voiceStopAsked, voiceUndoAsked, voicesFromLibrary, weekBounds } from "../src/lib/voiceMatch.js";

test("a semana começa à segunda", function() {
  assert.deepEqual(weekBounds("2026-12-15"), { start: "2026-12-14", end: "2026-12-20" });
  assert.deepEqual(weekBounds("2026-12-14"), { start: "2026-12-14", end: "2026-12-20" });
  assert.deepEqual(weekBounds("2026-12-20"), { start: "2026-12-14", end: "2026-12-20" });
  assert.deepEqual(weekBounds("2026-12-13"), { start: "2026-12-07", end: "2026-12-13" });
});

test("uma semana de diferença são sete dias", function() {
  assert.equal(daysBetween("2026-12-07", "2026-12-14"), 7);
  assert.equal(daysBetween("2026-12-14", "2026-12-14"), 0);
});

test("a lista de vozes fica com o nome e sem as que já existem", function() {
  var list = voicesFromLibrary({
    voices: [
      { id: "Charon", displayName: "Séria" },
      { name: "voices/lisboa-grave", display_name: "Lisboa grave, homem" },
      { id: "porto", displayName: "Porto" },
      { id: "porto", displayName: "outra vez" },
    ],
  });
  assert.deepEqual(list, [
    { id: "lisboa-grave", label: "Lisboa grave, homem" },
    { id: "porto", label: "Porto" },
  ]);
});

test("o identificador do ElevenLabs sai do endereço da voz", function() {
  assert.equal(parseElevenVoice("https://elevenlabs.io/app/voice-library?voiceId=abcDEF1234567890xy"), "abcDEF1234567890xy");
  assert.equal(parseElevenVoice("https://elevenlabs.io/app/voice-lab/voice/abcDEF1234567890xy"), "abcDEF1234567890xy");
  assert.equal(parseElevenVoice("xi:abcDEF1234567890xy"), "abcDEF1234567890xy");
  assert.equal(parseElevenVoice("curta"), "");
});

test("voltar atrás, continuar e parar são pedidos distintos", function() {
  assert.equal(voiceUndoAsked("volta atrás"), true);
  assert.equal(voiceUndoAsked("não era isso"), true);
  assert.equal(voiceUndoAsked("desfaz a tarefa do leite"), false);
  assert.equal(voiceKeepAsked("continua a falar comigo"), true);
  assert.equal(voiceKeepAsked("continua a tarefa"), false);
  assert.equal(voiceStopAsked("pára"), true);
  assert.equal(voiceStopAsked("para amanhã"), false);
});

test("azul apanha os dois azuis do calendário", function() {
  assert.equal(sameColor("#7BA3B8", "azul"), true);
  assert.equal(sameColor("#8FA8C4", "azul"), true);
  assert.equal(sameColor("#8fb39b", "azul"), false);
  assert.equal(sameColor("#8FB39B", "verde"), true);
  assert.equal(sameColor("#C4A57C", "dourado"), true);
  assert.equal(sameColor("#8FA8C4", ""), true);
});

test("um evento das 22:00 às 07:00 acaba no dia seguinte", async function() {
  var spans = await import("../src/lib/calendarSpans.js");
  assert.equal(spans.spanMinutes("2026-12-17", "22:00", "2026-12-17", "07:00"), 540);
  assert.equal(spans.spanMinutes("2026-12-17", "22:00", "2026-12-18", "07:00"), 540);
  assert.equal(spans.spanMinutes("2026-12-17", "09:00", "2026-12-19", "18:00"), 2 * 1440 + 540);
  assert.equal(spans.spanMinutes("2026-12-17", "09:00", "2026-12-17", "10:30"), 90);
  assert.deepEqual(spans.eventEnd("2026-12-17", "22:00", 540), { day: "2026-12-18", time: "07:00", days: 1 });
  assert.deepEqual(spans.eventEnd("2026-12-17", "23:00", 60), { day: "2026-12-17", time: "00:00", days: 0 });
  assert.deepEqual(spans.eventEnd("2026-12-31", "20:00", 300), { day: "2027-01-01", time: "01:00", days: 1 });
  assert.equal(spans.crossesMidnight({ time: "23:00", duration: 60 }), false);
  assert.equal(spans.crossesMidnight({ time: "23:00", duration: 90 }), true);
  assert.equal(spans.crossesMidnight({ time: "23:00", duration: 90, openEnd: true }), false);
});

test("o resto da noite aparece no dia seguinte, ligado ao evento original", async function() {
  var spans = await import("../src/lib/calendarSpans.js");
  var party = { id: "e1", title: "Festa", time: "22:00", duration: 540 };
  var trip = { id: "e2", title: "Viagem", time: "09:00", duration: 2 * 1440 + 540 };
  var shown = spans.carryOver({ "2026-12-17": [party, { id: "e3", title: "Jantar", time: "20:00", duration: 60 }], "2026-12-20": [trip] });
  assert.equal(shown["2026-12-17"].length, 2);
  assert.equal(shown["2026-12-18"].length, 1);
  assert.equal(shown["2026-12-18"][0].time, "00:00");
  assert.equal(shown["2026-12-18"][0].duration, 420);
  assert.equal(shown["2026-12-18"][0].carry.from, "2026-12-17");
  assert.equal(shown["2026-12-18"][0].carry.ev, party);
  assert.equal(shown["2026-12-18"][0].carry.until, "07:00");
  assert.equal(shown["2026-12-21"][0].duration, 1440);
  assert.equal(shown["2026-12-21"][0].carry.until, "");
  assert.equal(shown["2026-12-22"][0].carry.until, "18:00");
  assert.equal(shown["2026-12-23"], undefined);
});
