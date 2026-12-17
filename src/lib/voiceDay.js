/** Lembretes, avisos da agenda e o resumo rápido do dia, à hora de Lisboa. */
import { addDays, clip, lisbonNow, normTime, resolveDay } from "./voiceMatch.js";

var REMINDERS = "sinapse-voice-reminders";
var ALERTED = "sinapse-voice-alerted";
var ALERTS_OFF = "sinapse-voice-alerts-off";
export var ALERT_MINUTES = 10;

function store() {
  try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; }
}

function readJson(key, fallback) {
  var box = store();
  if (!box) return fallback;
  try {
    var raw = JSON.parse(box.getItem(key) || "null");
    return raw == null ? fallback : raw;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  var box = store();
  if (!box) return;
  try { box.setItem(key, JSON.stringify(value)); } catch { /* cheio ou bloqueado */ }
}

/** Instante (ms) em que um dia e uma hora de Lisboa acontecem. */
export function lisbonEpoch(iso, time) {
  var d = String(iso || "").split("-");
  var t = String(time || "00:00").split(":");
  var guess = Date.UTC(+d[0], +d[1] - 1, +d[2], +t[0] || 0, +t[1] || 0);
  var seen = lisbonNow(new Date(guess));
  var sd = seen.iso.split("-");
  var st = seen.time.split(":");
  var wall = Date.UTC(+sd[0], +sd[1] - 1, +sd[2], +st[0], +st[1]);
  return guess - (wall - guess);
}

function minutesOf(time) {
  var parts = String(time || "").split(":");
  return (Number(parts[0]) || 0) * 60 + (Number(parts[1]) || 0);
}

/** «15:30» lê-se «15 e 30»; «15:00» lê-se «15». */
export function spokenClock(time) {
  var match = String(time || "").match(/(\d{1,2}):(\d{2})/);
  if (!match) return "";
  return String(Number(match[1])) + (match[2] === "00" ? "" : " e " + Number(match[2]));
}

export function spokenWait(minutes) {
  var n = Math.max(0, Math.round(minutes));
  if (n < 1) return "agora";
  if (n < 60) return "daqui a " + n + (n === 1 ? " minuto" : " minutos");
  var hours = Math.floor(n / 60);
  var rest = n % 60;
  var head = hours === 1 ? "uma hora" : hours + " horas";
  if (rest < 5) return "daqui a " + head;
  if (Math.abs(rest - 30) < 5) return "daqui a " + head + " e meia";
  return "daqui a " + head + " e " + rest + " minutos";
}

export function greetingFor(time) {
  var hour = Math.floor(minutesOf(time) / 60);
  if (hour >= 5 && hour < 12) return "Bom dia";
  if (hour >= 12 && hour < 20) return "Boa tarde";
  return "Boa noite";
}

/** Quando um lembrete deve tocar: minutos a partir de agora, ou uma hora (e um dia) de Lisboa. */
export function reminderAt(args, nowMs) {
  var source = args || {};
  var minutes = Number(String(source.minutos == null ? "" : source.minutos).replace(",", "."));
  if (isFinite(minutes) && minutes > 0) return nowMs + Math.round(minutes * 60000);
  var time = normTime(source.hora);
  if (!time) return NaN;
  var now = lisbonNow(new Date(nowMs));
  var hasDay = source.dia != null && String(source.dia).trim() !== "";
  var day = hasDay ? resolveDay(source.dia, now.iso) : now.iso;
  if (!day) return NaN;
  var at = lisbonEpoch(day, time);
  if (!hasDay && at <= nowMs) at = lisbonEpoch(addDays(day, 1), time);
  return at;
}

/** «às 18», «amanhã às 9 e 30» ou «daqui a 20 minutos». */
export function reminderWhen(at, nowMs) {
  var left = (at - nowMs) / 60000;
  if (left < 90) return spokenWait(left);
  var now = lisbonNow(new Date(nowMs));
  var then = lisbonNow(new Date(at));
  var clock = "às " + spokenClock(then.time);
  if (then.iso === now.iso) return clock;
  if (then.iso === addDays(now.iso, 1)) return "amanhã " + clock;
  return then.weekday + " " + clock;
}

export function loadReminders() {
  var list = readJson(REMINDERS, []);
  if (!Array.isArray(list)) return [];
  return list.filter(function(item) {
    return item && item.text && isFinite(Number(item.at));
  }).sort(function(a, b) { return a.at - b.at; });
}

export function saveReminders(list) {
  writeJson(REMINDERS, (list || []).slice(0, 40));
}

export function addReminder(text, at, nowMs) {
  var item = {
    id: "r" + Math.floor(nowMs || 0).toString(36) + Math.floor(Math.random() * 1e6).toString(36),
    text: clip(text, 140),
    at: Math.round(at),
    created: Math.round(nowMs || 0),
  };
  saveReminders(loadReminders().concat([item]));
  return item;
}

/** Tira da lista os lembretes que já deviam ter tocado e devolve-os. */
export function takeDueReminders(nowMs) {
  var all = loadReminders();
  var due = all.filter(function(item) { return item.at <= nowMs; });
  if (!due.length) return [];
  saveReminders(all.filter(function(item) { return item.at > nowMs; }));
  return due;
}

export function reminderLine(due, nowMs) {
  if (!due || !due.length) return "";
  var late = due.some(function(item) { return nowMs - item.at > 15 * 60000; });
  var names = due.map(function(item) { return item.text; });
  var body = names.length === 1 ? names[0] : names.slice(0, -1).join(", ") + " e " + names[names.length - 1];
  return (late ? "Martim, ficou por avisar: " : "Martim, lembrete: ") + body + ".";
}

export function alertsOn() {
  return !readJson(ALERTS_OFF, false);
}

export function setAlertsOn(on) {
  writeJson(ALERTS_OFF, !on);
}

export function loadAlerted() {
  var map = readJson(ALERTED, {});
  return map && typeof map === "object" ? map : {};
}

/** Guarda os avisos já dados, só do dia de hoje. */
export function markAlerted(alerts, nowMs) {
  var today = lisbonNow(new Date(nowMs)).iso;
  var map = loadAlerted();
  var next = {};
  Object.keys(map).forEach(function(key) {
    if (key.indexOf("@" + today + "@") >= 0) next[key] = map[key];
  });
  (alerts || []).forEach(function(alert) { next[alert.key] = 1; });
  writeJson(ALERTED, next);
}

/** Eventos com hora que começam nos próximos minutos e ainda não foram avisados. */
export function eventAlerts(events, nowMs, alerted, minutes) {
  var now = lisbonNow(new Date(nowMs));
  var seen = alerted || {};
  var windowMin = minutes == null ? ALERT_MINUTES : minutes;
  var out = [];
  (events || []).forEach(function(ev) {
    if (!ev || ev.allDay || !ev.time || ev.day_key !== now.iso) return;
    var left = (lisbonEpoch(ev.day_key, ev.time) - nowMs) / 60000;
    if (left < -1 || left > windowMin) return;
    var key = (ev.id || ev.title) + "@" + ev.day_key + "@" + ev.time;
    if (seen[key]) return;
    out.push({ key: key, title: ev.title || "um evento", time: ev.time, minutes: Math.max(0, Math.round(left)) });
  });
  return out.sort(function(a, b) { return a.minutes - b.minutes; });
}

export function alertLine(alerts) {
  if (!alerts || !alerts.length) return "";
  var first = alerts[0];
  var line = first.minutes < 1
    ? "Martim, " + first.title + " está a começar."
    : "Martim, " + spokenWait(first.minutes) + " tens " + first.title + ".";
  if (alerts.length > 1) line += " Logo a seguir, " + alerts.slice(1).map(function(item) { return item.title; }).join(" e ") + ".";
  return line;
}

function shortTitle(title) {
  var text = String(title || "sem título").replace(/\s+/g, " ").trim();
  if (text.length <= 48) return text;
  return text.slice(0, 48).replace(/\s+\S*$/, "").trim() || text.slice(0, 48).trim();
}

function joinNames(names) {
  var list = names.filter(Boolean);
  if (list.length < 2) return list[0] || "";
  return list.slice(0, -1).join(", ") + " e " + list[list.length - 1];
}

function timedOn(events, iso) {
  return (events || []).filter(function(ev) {
    return ev && ev.day_key === iso && !ev.allDay && ev.time;
  }).sort(function(a, b) { return minutesOf(a.time) - minutesOf(b.time); });
}

function allDayOn(events, iso) {
  return (events || []).filter(function(ev) { return ev && ev.day_key === iso && ev.allDay; });
}

var PRIORITY = { high: 0, med: 1, low: 2 };

/** Tarefas abertas para hoje: a coluna Hoje, o prazo de hoje e as atrasadas. Primeiro as urgentes. */
export function tasksForDay(tasks, iso) {
  return (tasks || []).filter(function(task) {
    if (!task || task.column === "done" || task.column === "longdone") return false;
    return task.column === "today" || (task.due && task.due <= iso);
  }).sort(function(a, b) {
    var late = (a.due && a.due < iso ? 0 : 1) - (b.due && b.due < iso ? 0 : 1);
    if (late) return late;
    return (PRIORITY[a.priority] == null ? 1 : PRIORITY[a.priority]) - (PRIORITY[b.priority] == null ? 1 : PRIORITY[b.priority]);
  });
}

function tasksLine(list, iso) {
  if (!list.length) return "";
  var names = list.slice(0, 2).map(function(task) { return shortTitle(task.title); });
  var body = list.length > 2 ? names.join(", ") + " e mais " + (list.length - 2) : joinNames(names);
  var late = list.filter(function(task) { return task.due && task.due < iso; }).length;
  var head = list.length === 1 ? "Para hoje fica uma tarefa: " : "Para hoje ficam " + list.length + " tarefas: ";
  var tail = late ? (late === 1 ? " Uma está atrasada." : " " + late + " estão atrasadas.") : "";
  return head + body + "." + tail;
}

function currentEvent(list, nowMin) {
  return list.filter(function(ev) {
    var start = minutesOf(ev.time);
    var length = ev.openEnd ? 0 : (Number(ev.duration) || 60);
    return start <= nowMin && nowMin < start + length;
  })[0] || null;
}

function endClock(ev) {
  var end = minutesOf(ev.time) + (Number(ev.duration) || 60);
  var hour = Math.floor(end / 60) % 24;
  var minute = end % 60;
  return spokenClock((hour < 10 ? "0" : "") + hour + ":" + (minute < 10 ? "0" : "") + minute);
}

/** O que vem a seguir na agenda e, se houver folga, por onde pegar nas tarefas. */
export function nextUp(tasks, events, nowIso, nowTime) {
  var nowMin = minutesOf(nowTime);
  var today = timedOn(events, nowIso);
  var now = currentEvent(today, nowMin);
  var ahead = today.filter(function(ev) { return minutesOf(ev.time) > nowMin; });
  var todo = tasksForDay(tasks, nowIso);
  var bits = [];
  if (now) bits.push("Agora estás em " + shortTitle(now.title) + (now.openEnd ? "." : ", até às " + endClock(now) + "."));
  if (ahead.length) {
    var next = ahead[0];
    var wait = minutesOf(next.time) - nowMin;
    bits.push((now ? "Depois tens " : "A seguir tens ") + shortTitle(next.title) + " às " + spokenClock(next.time) + ", " + spokenWait(wait) + ".");
    if (!now && wait >= 30 && todo.length) bits.push("Até lá, podes avançar com " + shortTitle(todo[0].title) + ".");
    return bits.join(" ");
  }
  var tomorrow = timedOn(events, addDays(nowIso, 1));
  if (!now) bits.push(today.length ? "Hoje já não tens mais nada na agenda." : "Hoje não tens nada marcado na agenda.");
  if (todo.length) bits.push("Das tarefas de hoje, pega em " + shortTitle(todo[0].title) + ".");
  else if (tomorrow.length) bits.push("Amanhã começas com " + shortTitle(tomorrow[0].title) + " às " + spokenClock(tomorrow[0].time) + ".");
  return bits.join(" ");
}

/** O resumo curto que responde a «bom dia»: hora, agenda e tarefas de hoje, ou de amanhã à noite. */
export function dayGlance(tasks, events, nowIso, nowTime) {
  var hello = greetingFor(nowTime) + ", Martim. São " + spokenClock(nowTime) + ".";
  var nowMin = minutesOf(nowTime);
  if (nowMin >= 20 * 60) {
    var tomorrowIso = addDays(nowIso, 1);
    var early = timedOn(events, tomorrowIso);
    var due = (tasks || []).filter(function(task) {
      return task && task.due === tomorrowIso && task.column !== "done" && task.column !== "longdone";
    });
    var night = [hello];
    if (early.length) {
      var more = early.length > 1 ? ", e mais " + (early.length - 1) + " depois" : "";
      night.push("Amanhã começas com " + shortTitle(early[0].title) + " às " + spokenClock(early[0].time) + more + ".");
    } else {
      night.push("Amanhã não tens nada marcado na agenda.");
    }
    if (due.length) night.push(due.length === 1 ? "Tens uma tarefa com prazo amanhã: " + shortTitle(due[0].title) + "." : "Tens " + due.length + " tarefas com prazo amanhã.");
    return night.join(" ");
  }
  var today = timedOn(events, nowIso);
  var ahead = today.filter(function(ev) { return minutesOf(ev.time) >= nowMin; });
  var whole = allDayOn(events, nowIso);
  var todo = tasksForDay(tasks, nowIso);
  var bits = [hello];
  if (ahead.length) {
    var later = ahead.length > 1 ? ", e mais " + (ahead.length - 1) + " ao longo do dia" : "";
    bits.push("A seguir tens " + shortTitle(ahead[0].title) + " às " + spokenClock(ahead[0].time) + later + ".");
  } else if (today.length) {
    bits.push("A agenda de hoje já ficou para trás.");
  } else if (!whole.length) {
    bits.push("A agenda de hoje está livre.");
  }
  if (whole.length) bits.push("O dia é de " + joinNames(whole.slice(0, 2).map(function(ev) { return shortTitle(ev.title); })) + ".");
  var line = tasksLine(todo, nowIso);
  bits.push(line || "Não tens tarefas para hoje.");
  return bits.join(" ");
}
