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

export function buildBrief(tasks, events, today, scope, focusDay) {
  var open = (tasks || []).filter(function(task) {
    return task && task.column !== "done" && task.column !== "longdone";
  });
  var focus = focusDay || today;
  var span = weekBounds(scope === "semana" ? today : focus);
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
    return {
      iso: iso,
      label: dayLabel(iso, today),
      short: (DAY[weekdayIndex(iso)] || "").slice(0, 3),
      number: String(iso).slice(8),
      today: iso === today,
      events: dayEvents,
      tasks: dayTasks,
    };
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
  var range = shortDate(span.start) + " a " + shortDate(span.end);
  var talk = scope === "semana" ? sections : sections.filter(function(day) { return day.iso === focus; });
  var talkOverdue = scope === "semana" || focus === today ? overdue : [];
  var head = scope === "semana" ? "Esta semana" : (focus === today ? "Hoje" : (DAY[weekdayIndex(focus)] || "Esse dia"));
  var focusSection = sections.filter(function(day) { return day.iso === focus; })[0];
  return {
    scope: scope === "semana" ? "semana" : "dia",
    title: scope === "semana" ? "Esta semana" : (focusSection ? focusSection.label : "Dia"),
    range: range,
    focus: focus,
    today: today,
    spoken: speakBrief(head, talk, talkOverdue, scope === "semana" ? taskCount : countOf(talk, talkOverdue), scope === "semana" ? eventCount : eventCountOf(talk), scope === "semana" || focus === today ? inbox : 0),
    overdue: overdue,
    inbox: inbox,
    days: sections,
  };
}

function countOf(sections, overdue) {
  var n = overdue.length;
  sections.forEach(function(day) { n += day.tasks.length; });
  return n;
}

function eventCountOf(sections) {
  var n = 0;
  sections.forEach(function(day) { n += day.events.length; });
  return n;
}

function speakBrief(head, sections, overdue, taskCount, eventCount, inbox) {
  var nounT = taskCount === 1 ? "tarefa" : "tarefas";
  var nounE = eventCount === 1 ? "evento" : "eventos";
  var week = head === "Esta semana";
  if (!taskCount && !eventCount) {
    var empty = "Martim, " + head.toLowerCase() + " não tens tarefas nem eventos marcados.";
    if (inbox) empty += inbox === 1 ? " Há mais uma na inbox, sem dia." : " Há mais " + inbox + " na inbox, sem dia.";
    return empty;
  }
  var bits = ["Martim, " + head.toLowerCase() + " tens " + taskCount + " " + nounT + " e " + eventCount + " " + nounE + "."];
  if (overdue.length) bits.push("Atrasadas: " + joinNames(overdue.map(function(item) { return item.title; })) + ".");
  var busy = sections.filter(function(day) { return day.tasks.length || day.events.length; });
  if (week) {
    busy.slice(0, 4).forEach(function(day) {
      var names = day.events.map(itemName).concat(day.tasks.map(function(item) { return item.title; }));
      var shown = names.slice(0, 3);
      var extra = names.length > 3 ? " e mais " + (names.length - 3) : "";
      bits.push(day.label.split(",")[0] + ": " + joinNames(shown) + extra + ".");
    });
    if (busy.length > 4) bits.push("O resto está no relatório.");
    else if (busy.length && busy.length < sections.length) bits.push("Os outros dias estão livres.");
  } else if (busy.length) {
    var only = busy[0];
    var names = only.events.map(itemName).concat(only.tasks.map(function(item) { return item.title; }));
    bits.push(joinNames(names.slice(0, 4)) + ".");
  }
  if (inbox) bits.push(inbox === 1 ? "Há mais uma na inbox, sem dia." : "Há mais " + inbox + " na inbox, sem dia.");
  var text = bits.join(" ");
  if (text.length > 400) text = text.slice(0, 396).trim() + ".";
  return text;
}
