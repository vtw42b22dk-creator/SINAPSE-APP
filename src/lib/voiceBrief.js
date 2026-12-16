import { addDays, weekBounds } from "./voiceMatch.js";

var DAY = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

function weekdayIndex(iso) {
  var parts = String(iso || "").split("-");
  return new Date(Date.UTC(+parts[0], +parts[1] - 1, +parts[2])).getUTCDay();
}

function shortDate(iso) {
  var parts = String(iso || "").split("-");
  var when = new Date(Date.UTC(+parts[0], +parts[1] - 1, +parts[2], 12));
  return new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "long", timeZone: "UTC" }).format(when);
}

function dayLabel(iso, today) {
  var name = DAY[weekdayIndex(iso)] || "";
  var prefix = iso === today ? "Hoje, " : "";
  return prefix + name + ", " + shortDate(iso);
}

function joinNames(names) {
  var list = names.filter(Boolean);
  if (!list.length) return "";
  if (list.length === 1) return list[0];
  if (list.length === 2) return list[0] + " e " + list[1];
  return list.slice(0, -1).join(", ") + " e " + list[list.length - 1];
}

function itemName(item) {
  if (item.when && item.when !== "Sem hora") return item.title + " (" + item.when.toLowerCase() + ")";
  return item.title;
}

export function buildBrief(tasks, events, today, scope) {
  var open = (tasks || []).filter(function(task) {
    return task && task.column !== "done" && task.column !== "longdone";
  });
  var span = scope === "semana" ? weekBounds(today) : { start: today, end: today };
  var days = [];
  var cursor = span.start;
  while (cursor && cursor <= span.end && days.length < 8) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }
  var used = {};
  var sections = days.map(function(iso) {
    var dayEvents = (events || []).filter(function(ev) { return ev && ev.day_key === iso; }).map(function(ev) {
      var when = ev.allDay ? "Dia todo" : (ev.openEnd ? (ev.time || "") + " em aberto" : (ev.time || "Sem hora"));
      return { title: ev.title || "Sem título", when: String(when).trim() };
    });
    var dayTasks = [];
    open.forEach(function(task) {
      if (!task || used[task.id]) return;
      var dueHere = task.due === iso;
      var forToday = iso === today && task.column === "today" && (!task.due || task.due === iso || task.due < iso);
      if (!dueHere && !forToday) return;
      used[task.id] = true;
      dayTasks.push({
        title: task.title || "Sem título",
        hint: task.due && task.due < iso ? "Atrasada" : (task.column === "today" ? "Para hoje" : "Prazo"),
      });
    });
    return { iso: iso, label: dayLabel(iso, today), today: iso === today, events: dayEvents, tasks: dayTasks };
  });
  var overdue = open.filter(function(task) {
    return task && task.due && task.due < span.start && !used[task.id];
  }).map(function(task) {
    used[task.id] = true;
    return { title: task.title || "Sem título", hint: "Desde " + shortDate(task.due) };
  });
  var inbox = open.filter(function(task) { return task.column === "inbox" && !used[task.id]; }).length;
  var taskCount = overdue.length;
  var eventCount = 0;
  sections.forEach(function(day) {
    taskCount += day.tasks.length;
    eventCount += day.events.length;
  });
  var range = span.start === span.end ? shortDate(span.start) : shortDate(span.start) + " a " + shortDate(span.end);
  return {
    scope: scope === "semana" ? "semana" : "hoje",
    title: scope === "semana" ? "Esta semana" : "Hoje",
    range: range,
    spoken: speakBrief(scope, sections, overdue, taskCount, eventCount, inbox),
    overdue: overdue,
    inbox: inbox,
    days: sections,
  };
}

function speakBrief(scope, sections, overdue, taskCount, eventCount, inbox) {
  var nounT = taskCount === 1 ? "tarefa" : "tarefas";
  var nounE = eventCount === 1 ? "evento" : "eventos";
  var head = scope === "semana" ? "Esta semana" : "Hoje";
  if (!taskCount && !eventCount) {
    var empty = "Martim, " + head.toLowerCase() + " não tens tarefas nem eventos marcados.";
    if (inbox) empty += inbox === 1 ? " Há mais uma na inbox, sem dia." : " Há mais " + inbox + " na inbox, sem dia.";
    return empty;
  }
  var bits = ["Martim, " + head.toLowerCase() + " tens " + taskCount + " " + nounT + " e " + eventCount + " " + nounE + "."];
  if (overdue.length) bits.push("Atrasadas: " + joinNames(overdue.map(function(item) { return item.title; })) + ".");
  var busy = sections.filter(function(day) { return day.tasks.length || day.events.length; });
  busy.slice(0, 4).forEach(function(day) {
    var names = day.events.map(itemName).concat(day.tasks.map(function(item) { return item.title; }));
    var shown = names.slice(0, 3);
    var extra = names.length > 3 ? " e mais " + (names.length - 3) : "";
    bits.push(day.label.split(",")[0] + ": " + joinNames(shown) + extra + ".");
  });
  if (busy.length > 4) bits.push("O resto está no relatório.");
  else if (scope === "semana" && busy.length && busy.length < sections.length) bits.push("Os outros dias estão livres.");
  if (inbox) bits.push(inbox === 1 ? "Há mais uma na inbox, sem dia." : "Há mais " + inbox + " na inbox, sem dia.");
  var text = bits.join(" ");
  if (text.length > 400) text = text.slice(0, 396).trim() + ".";
  return text;
}
