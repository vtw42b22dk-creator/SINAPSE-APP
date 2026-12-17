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
      name: DAY[weekdayIndex(iso)] || "",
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

function cap(text) {
  var value = String(text || "");
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : "";
}

function plainWord(word) {
  return String(word || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function isInfinitive(word) {
  var plain = plainWord(word);
  if (plain === "ir" || plain === "ver" || plain === "ler" || plain === "dar") return true;
  if (plain.length < 5 || plain === "jantar" || plain === "lugar") return false;
  return /(ar|er|ir)$/.test(plain);
}

function shortTitle(title) {
  var text = String(title || "sem título").replace(/\s+/g, " ").trim();
  if (text.length <= 48) return text;
  return text.slice(0, 48).replace(/\s+\S*$/, "").trim() || text.slice(0, 48).trim();
}

function clock(when) {
  var text = String(when || "").trim();
  if (!text || text === "Sem hora") return "";
  if (/dia todo/i.test(text)) return "o dia todo";
  var match = text.match(/(\d{1,2}):(\d{2})/);
  var open = /em aberto/i.test(text);
  if (match) {
    var hour = String(Number(match[1]));
    var minute = match[2] === "00" ? "" : " e " + String(Number(match[2]));
    return "às " + hour + minute + (open ? ", em aberto" : "");
  }
  if (open) return "em aberto";
  return text.toLowerCase();
}

function eventSpoken(item) {
  var title = shortTitle(item.title);
  var when = clock(item.when);
  return when ? title + " " + when : title;
}

function taskSpoken(title) {
  var text = shortTitle(title);
  var first = text.split(/\s+/)[0] || "";
  if (isInfinitive(first)) return "tens de " + text;
  return text;
}

function dayBits(day) {
  var events = [];
  var tasks = [];
  (day.events || []).forEach(function(item) { events.push(eventSpoken(item)); });
  (day.tasks || []).forEach(function(item) { tasks.push(taskSpoken(item.title)); });
  var parts = [];
  if (events.length) {
    var shownEvents = events.slice(0, 2);
    var extraEvents = events.length > 2 ? " e mais " + (events.length - 2) : "";
    parts.push(joinNames(shownEvents) + extraEvents);
  }
  if (tasks.length) {
    var room = events.length ? 2 : 3;
    var shownTasks = tasks.slice(0, room);
    var extraTasks = tasks.length > room ? " e mais " + (tasks.length - room) : "";
    var body = joinNames(shownTasks) + extraTasks;
    if (!/^tens de /.test(body)) body = "tens " + body;
    parts.push(body);
  }
  return parts.join(" e ");
}

function daySentence(day) {
  var name = DAY[weekdayIndex(day.iso)] || "esse dia";
  var who = day.today ? "Hoje, " + name : cap(name);
  return who + ", " + dayBits(day) + ".";
}

function freeSentence(days) {
  var names = days.map(function(day) { return DAY[weekdayIndex(day.iso)] || "esse dia"; });
  if (names.length === 1) return cap(names[0]) + " está livre.";
  if (names.length === 2) return cap(names[0]) + " e " + names[1] + " estão livres.";
  return "De " + names[0] + " a " + names[names.length - 1] + " está livre.";
}

function lateLine(overdue) {
  var names = overdue.slice(0, 2).map(function(item) { return shortTitle(item.title); });
  var extra = overdue.length > 2 ? " e mais " + (overdue.length - 2) : "";
  if (overdue.length === 1) return "Ainda falta " + names[0] + ".";
  return "Ainda faltam " + joinNames(names) + extra + ".";
}

function inboxLine(inbox) {
  if (inbox === 1) return "Na inbox fica uma coisa sem dia.";
  return "Na inbox ficam " + inbox + " coisas sem dia.";
}

function clipSpeak(text) {
  var max = 780;
  if (text.length <= max) return text;
  var parts = text.split(". ");
  var out = "";
  var i;
  for (i = 0; i < parts.length; i++) {
    var piece = i < parts.length - 1 ? parts[i] + "." : parts[i];
    var next = out ? out + " " + piece : piece;
    if (next.length > max) break;
    out = next;
  }
  return out || text.slice(0, max).trim();
}

function speakBrief(head, sections, overdue, taskCount, eventCount, inbox) {
  var week = head === "Esta semana";
  if (!taskCount && !eventCount) {
    var empty = week
      ? "Olha, Martim, a semana toda, de segunda a domingo, está livre."
      : "Olha, Martim, " + head.toLowerCase() + " está livre.";
    if (inbox) empty += " " + inboxLine(inbox);
    return empty;
  }
  var bits = [];
  if (week) {
    bits.push("Olha, Martim, a semana toda.");
    var index = 0;
    while (index < sections.length) {
      if (sections[index].tasks.length || sections[index].events.length) {
        bits.push(daySentence(sections[index]));
        index += 1;
      } else {
        var start = index;
        while (index < sections.length && !sections[index].tasks.length && !sections[index].events.length) index += 1;
        bits.push(freeSentence(sections.slice(start, index)));
      }
    }
  } else if (sections[0] && (sections[0].tasks.length || sections[0].events.length)) {
    var line = daySentence(sections[0]);
    bits.push("Olha, Martim, " + line.charAt(0).toLowerCase() + line.slice(1));
  } else {
    bits.push("Olha, Martim, " + head.toLowerCase() + " está livre.");
  }
  if (overdue.length) bits.push(lateLine(overdue));
  if (inbox) bits.push(inboxLine(inbox));
  return clipSpeak(bits.join(" "));
}
