import assert from "node:assert/strict";
import test from "node:test";

var memory = {};
globalThis.localStorage = {
  getItem: function(key) { return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null; },
  setItem: function(key, value) { memory[key] = String(value); },
  removeItem: function(key) { delete memory[key]; },
};

var day = await import("../src/lib/voiceDay.js");

var WINTER = Date.UTC(2026, 11, 17, 17, 52);

test("as horas de Lisboa contam com a hora de verão", function() {
  assert.equal(day.lisbonEpoch("2026-12-17", "18:00"), Date.UTC(2026, 11, 17, 18, 0));
  assert.equal(day.lisbonEpoch("2026-07-01", "18:00"), Date.UTC(2026, 6, 1, 17, 0));
});

test("um lembrete toca daqui a uns minutos ou à hora pedida", function() {
  assert.equal(day.reminderAt({ minutos: 20 }, WINTER), WINTER + 20 * 60000);
  assert.equal(day.reminderAt({ hora: "18:30" }, WINTER), Date.UTC(2026, 11, 17, 18, 30));
  assert.equal(day.reminderAt({ hora: "9h" }, WINTER), Date.UTC(2026, 11, 18, 9, 0));
  assert.equal(day.reminderAt({ hora: "09:00", dia: "amanha" }, WINTER), Date.UTC(2026, 11, 18, 9, 0));
  assert.ok(isNaN(day.reminderAt({}, WINTER)));
  assert.equal(day.reminderWhen(WINTER + 20 * 60000, WINTER), "daqui a 20 minutos");
  assert.equal(day.reminderWhen(Date.UTC(2026, 11, 18, 9, 30), WINTER), "amanhã às 9 e 30");
});

test("os lembretes vencidos saem da lista e são ditos uma vez", function() {
  memory = {};
  day.addReminder("tirar a roupa da máquina", WINTER - 60000, WINTER - 600000);
  day.addReminder("ligar ao banco", WINTER + 3600000, WINTER);
  var due = day.takeDueReminders(WINTER);
  assert.equal(due.length, 1);
  assert.equal(day.reminderLine(due, WINTER), "Martim, lembrete: tirar a roupa da máquina.");
  assert.equal(day.takeDueReminders(WINTER).length, 0);
  assert.equal(day.loadReminders().length, 1);
});

test("o aviso chega dez minutos antes do evento e só uma vez", function() {
  memory = {};
  var events = [
    { id: "a", title: "Dentista", day_key: "2026-12-17", time: "18:00", duration: 45 },
    { id: "b", title: "Jantar", day_key: "2026-12-17", time: "20:30", duration: 60 },
    { id: "c", title: "Férias", day_key: "2026-12-17", allDay: true },
  ];
  var alerts = day.eventAlerts(events, WINTER, day.loadAlerted());
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].title, "Dentista");
  assert.equal(day.alertLine(alerts), "Martim, daqui a 8 minutos tens Dentista.");
  day.markAlerted(alerts, WINTER);
  assert.equal(day.eventAlerts(events, WINTER, day.loadAlerted()).length, 0);
  day.setAlertsOn(false);
  assert.equal(day.alertsOn(), false);
  day.setAlertsOn(true);
  assert.equal(day.alertsOn(), true);
});

test("o que vem a seguir e o bom dia falam do dia em poucas frases", function() {
  var tasks = [
    { id: 1, title: "mandar mensagem ao treinador", column: "today", priority: "high" },
    { id: 2, title: "comprar leite", column: "today" },
    { id: 3, title: "pagar a renda", column: "inbox", due: "2026-12-15" },
    { id: 4, title: "feito", column: "done" },
  ];
  var events = [
    { id: "a", title: "Dentista", day_key: "2026-12-17", time: "18:00", duration: 45 },
    { id: "b", title: "Ginásio", day_key: "2026-12-18", time: "08:00", duration: 60 },
  ];
  assert.equal(
    day.nextUp(tasks, events, "2026-12-17", "17:10"),
    "A seguir tens Dentista às 18, daqui a 50 minutos. Até lá, podes avançar com pagar a renda."
  );
  assert.equal(
    day.nextUp(tasks, events, "2026-12-17", "18:10"),
    "Agora estás em Dentista, até às 18 e 45. Das tarefas de hoje, pega em pagar a renda."
  );
  assert.equal(
    day.dayGlance(tasks, events, "2026-12-17", "09:05"),
    "Bom dia, Martim. São 9 e 5. A seguir tens Dentista às 18. Para hoje ficam 3 tarefas: pagar a renda, mandar mensagem ao treinador e mais 1. Uma está atrasada."
  );
  assert.equal(
    day.dayGlance(tasks, events, "2026-12-17", "22:00"),
    "Boa noite, Martim. São 22. Amanhã começas com Ginásio às 8."
  );
  assert.equal(day.spokenWait(90), "daqui a uma hora e meia");
});
