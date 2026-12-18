import { weekBounds } from "./voiceMatch.js";

export function isOpenBoardTask(task) {
  if (!task) return false;
  var col = task.column;
  if (col === "done" || col === "longdone" || col === "long") return false;
  return true;
}

/** Coluna ao criar: prazo nesta semana (não hoje) vai para Hoje, secção da semana. */
export function columnForDue(column, due, todayIso) {
  var col = column || "inbox";
  if (!due) return col;
  var today = todayIso || "";
  if (due === today && col === "inbox") return "today";
  var bounds = weekBounds(today);
  if (due >= bounds.start && due <= bounds.end && due > today) return "today";
  return col;
}

export function tasksWithDueOn(tasks, dayIso) {
  return (tasks || []).filter(function(t) {
    return isOpenBoardTask(t) && t.due === dayIso;
  });
}

export function indexTasksByDue(tasks) {
  var map = {};
  (tasks || []).forEach(function(t) {
    if (!isOpenBoardTask(t) || !t.due) return;
    if (!map[t.due]) map[t.due] = [];
    map[t.due].push(t);
  });
  return map;
}

/** Tarefas com prazo depois de hoje até ao fim da semana (inbox ou hoje). */
export function weekAheadTasks(tasks, todayIso) {
  var bounds = weekBounds(todayIso);
  return (tasks || []).filter(function(t) {
    if (!isOpenBoardTask(t) || !t.due) return false;
    return t.due > todayIso && t.due <= bounds.end;
  }).sort(function(a, b) {
    return a.due < b.due ? -1 : a.due > b.due ? 1 : 0;
  });
}

export function splitHojeColumn(tasks, todayIso) {
  var bounds = weekBounds(todayIso);
  var main = [];
  var week = [];
  (tasks || []).forEach(function(t) {
    if (t.due && t.due > todayIso && t.due <= bounds.end) week.push(t);
    else main.push(t);
  });
  week.sort(function(a, b) {
    return a.due < b.due ? -1 : a.due > b.due ? 1 : 0;
  });
  return { main: main, week: week };
}

export function dueDayLabel(iso, todayIso) {
  if (!iso) return "";
  if (iso === todayIso) return "Hoje";
  try {
    var d = new Date(iso + "T12:00:00");
    return d.toLocaleDateString("pt-PT", { weekday: "short", day: "numeric", month: "short" });
  } catch {
    return iso.split("-").reverse().join("/");
  }
}