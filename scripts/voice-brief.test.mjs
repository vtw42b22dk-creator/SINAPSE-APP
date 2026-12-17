import assert from "node:assert/strict";
import test from "node:test";
import { buildBrief } from "../src/lib/voiceBrief.js";

test("a semana junta prazos, o dia de hoje e o que está atrasado", function() {
  var report = buildBrief([
    { id: "a", title: "relatório", column: "inbox", due: "2026-12-18" },
    { id: "b", title: "renda", column: "inbox", due: "2026-12-01" },
    { id: "c", title: "pão", column: "today", due: "" },
    { id: "d", title: "leite", column: "inbox", due: "" },
    { id: "e", title: "feita", column: "done", due: "2026-12-16" },
  ], [
    { day_key: "2026-12-16", title: "banco", time: "10:00", allDay: false },
  ], "2026-12-16", "semana");
  assert.equal(report.days.length, 7);
  assert.equal(report.inbox, 1);
  assert.equal(report.overdue[0].title, "renda");
  var today = report.days.find(function(day) { return day.iso === "2026-12-16"; });
  assert.equal(today.events[0].title, "banco");
  assert.equal(today.tasks[0].title, "pão");
  var friday = report.days.find(function(day) { return day.iso === "2026-12-18"; });
  assert.equal(friday.tasks[0].title, "relatório");
  assert.match(report.spoken, /semana toda/);
  assert.match(report.spoken, /segunda/i);
  assert.match(report.spoken, /domingo/i);
  assert.match(report.spoken, /banco/);
  assert.match(report.spoken, /pão/);
  assert.match(report.spoken, /relatório/);
  assert.match(report.spoken, /renda/);
  assert.equal(/leite/.test(report.spoken), false);
  assert.equal(/resto está/.test(report.spoken), false);
  assert.ok(report.spoken.length <= 780);
});

test("uma tarefa em infinitivo entra no resumo", function() {
  var report = buildBrief([
    { id: "a", title: "mandar mensagem ao treinador", column: "today", due: "" },
  ], [], "2026-12-16", "semana");
  assert.match(report.spoken, /tens de mandar mensagem ao treinador/);
  assert.match(report.spoken, /segunda/i);
  assert.match(report.spoken, /domingo/i);
});

test("um dia da semana não leva as tarefas de hoje", function() {
  var report = buildBrief([
    { id: "a", title: "relatório", column: "inbox", due: "2026-12-18" },
    { id: "c", title: "pão", column: "today", due: "" },
  ], [], "2026-12-16", "dia", "2026-12-18");
  assert.equal(report.days.length, 7);
  assert.equal(report.focus, "2026-12-18");
  var friday = report.days.find(function(day) { return day.iso === "2026-12-18"; });
  assert.equal(friday.tasks.length, 1);
  assert.equal(friday.tasks[0].title, "relatório");
  assert.match(report.spoken, /sexta/i);
  assert.match(report.spoken, /relatório/);
  assert.equal(/pão/.test(report.spoken), false);
  assert.equal(/segunda/.test(report.spoken), false);
});
