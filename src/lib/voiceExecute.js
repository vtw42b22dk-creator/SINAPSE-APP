/* eslint-disable no-unused-vars, no-empty */
import * as tasksStore from "./tasksStore";
import * as calendarStore from "./calendarStore";
import * as wishlistStore from "./wishlistStore";
import * as financeStore from "./financeStore";
import * as incomeStore from "./incomeStore";
import * as journalStore from "./journalStore";
import * as focusStore from "./focusStore";
import * as focusTimer from "./focusTimer";
import * as synapseStore from "./synapseStore";
import * as projectModuleStore from "./projectModuleStore";
import * as vintedStore from "./vintedStore";
import { buildBrief } from "./voiceBrief";
import { columnForDue } from "./taskDue.js";
import { addReminder, alertsOn, ALERT_MINUTES, dayGlance, loadReminders, nextUp, reminderAt, reminderWhen, saveReminders, setAlertsOn, spokenClock } from "./voiceDay";
import { forgetWord, learnWord, loadWords, nextSpeed, wordEntries, saveVoiceSpeed, setWakeOn, SPEED_MAX, SPEED_MIN, speedLabel, voiceSpeed, wakeOn, wakeSupported } from "./voicePrefs";
import { countLine, normalizePlanItems } from "./voicePlan";
import { patchPrefs } from "./prefsStore";
import { emitSync } from "./syncEvents";
import { pauseCloudPull } from "./cloudSyncGuard";
import { uid } from "./cloudStore";
import { carryOver, eventEnd, spanMinutes } from "./calendarSpans";
import { sequenceId, financeStats, monthLabel } from "./financeSequences";
import { loadHidden, saveHidden } from "./navModules.jsx";
import { parseAmount } from "./quickCapture";
import { askSiteChange, askSiteUndo, siteJob, siteStatusLine } from "./siteEdit";
import {
  addDays,
  bestMatch,
  clip,
  columnsOf,
  daysBetween,
  escapeHtml,
  eur,
  fold,
  fuzzyNameMatch,
  lisbonNow,
  noteChoiceQuestion,
  noteMissQuestion,
  normColor,
  sameColor,
  weekBounds,
  normColumn,
  normPriority,
  normTime,
  noteBlocksFrom,
  resolveDay,
  scoreMatch,
  snapDuration,
  stripHtml,
} from "./voiceMatch";

var COLUMN_LABEL = {
  inbox: "inbox",
  today: "hoje",
  done: "concluídas",
  long: "horizonte",
  longdone: "horizonte concluído",
};

var DESTINATIONS = {
  hub: "/",
  inicio: "/",
  home: "/",
  calendario: "/calendar",
  agenda: "/calendar",
  tarefas: "/tasks",
  notas: "/journal",
  diario: "/journal",
  wishlist: "/wishlist",
  desejos: "/wishlist",
  financeiro: "/finance",
  financas: "/finance",
  gastos: "/finance",
  foco: "/focus",
  estudio: "/focus",
  projetos: "/projects",
  vinted: "/vinted",
  vinta: "/vinted",
  atalhos: "/quick",
  rapido: "/quick",
};

var HUB_MODULES = {
  calendario: "calendar",
  agenda: "calendar",
  foco: "focus",
  estudio: "focus",
  tarefas: "tasks",
  notas: "journal",
  diario: "journal",
  projetos: "projects",
  wishlist: "wishlist",
  desejos: "wishlist",
  financeiro: "finance",
  financas: "finance",
  vinted: "vinted",
  vinta: "vinted",
};

var PROJECT_MODULES = {
  documentos: "documents",
  documents: "documents",
  investimentos: "investments",
  investments: "investments",
  notas: "notes",
  notes: "notes",
  analytics: "analytics",
  metas: "analytics",
  kpis: "analytics",
  inventario: "inventory",
  inventory: "inventory",
  loja: "stock",
  stock: "stock",
};

var VINTED_ALIAS = {
  atualizar: "atualizar",
  sincronizar: "sync-anuncios",
  "sincronizar anuncios": "sync-anuncios",
  "reler historico": "reler-historico",
  "publicar rascunhos": "publicar-rascunhos",
  "analise de conta": "analise-conta",
  "views e favoritos": "analytics",
  "analise de mensagens": "mesa",
  "marcar como lidas": "dar-lida",
  "modo vendedor": "modo-vendedor",
  "auto envio": "auto-envio",
  "mensagem automatica": "msg-auto",
  "modo fixar": "fixar-modo",
  "minimizar fixadas": "fixar-min",
  "modo escuro": "modo-escuro",
  "limpar cache": "limpar-cache",
  compra: "compra",
};

function fail(message) {
  return { ok: false, message: message };
}

function done(message, tables, extra) {
  (tables || []).forEach(function(table) {
    emitSync(table, { forceLocal: true });
  });
  var result = { ok: true, message: message };
  if (extra) {
    Object.keys(extra).forEach(function(key) { result[key] = extra[key]; });
  }
  return result;
}

function todayIso() {
  return lisbonNow().iso;
}

function dayOf(raw, fallback) {
  if (raw == null || String(raw).trim() === "") return fallback || "";
  return resolveDay(raw, todayIso());
}

function moneyOf(raw) {
  if (typeof raw === "number" && isFinite(raw)) return raw;
  return parseAmount(raw);
}

function tagsOf(raw) {
  if (Array.isArray(raw)) {
    return raw.map(function(tag) { return String(tag || "").trim(); }).filter(Boolean).slice(0, 8);
  }
  return String(raw || "").split(/[,;]/).map(function(tag) { return tag.trim(); }).filter(Boolean).slice(0, 8);
}

function stepsOf(raw) {
  if (Array.isArray(raw)) {
    return raw.map(function(item) { return String(item || "").trim(); }).filter(Boolean).slice(0, 24);
  }
  return String(raw || "").split(/\s*(?:\n|;|\|)\s*/).map(function(item) {
    return item.trim();
  }).filter(Boolean).slice(0, 24);
}

function subtaskRow(title) {
  return { id: uid("st"), title: title, done: false };
}

function pickOne(list, query, labelOf, kind) {
  var match = bestMatch(list, query, labelOf);
  if (!match.item) {
    var again = noteMissQuestion(kind, query);
    if (again) return { error: again };
    return { error: "Não encontrei " + kind + " «" + clip(query, 80) + "»." };
  }
  if (match.ambiguous) {
    var names = match.options.map(function(item) { return labelOf(item); }).join(", ");
    if (kind === "nota" || kind === "caderno") return { error: noteChoiceQuestion(names) };
    return { error: "Martim, qual " + kind + ": " + names + "?" };
  }
  return { item: match.item };
}

function taskLabel(task) {
  return task.title || "";
}

function openTasks(tasks) {
  return (tasks || []).filter(function(task) {
    return task.column !== "done" && task.column !== "longdone";
  });
}

function closedTasks(tasks) {
  return (tasks || []).filter(function(task) {
    return task.column === "done" || task.column === "longdone";
  });
}

async function withTasks(mutator) {
  pauseCloudPull(12000, "tasks");
  var tasks = await tasksStore.loadTasks();
  return mutator(tasks || []);
}

async function criarTarefa(args) {
  var title = String(args.titulo || "").trim();
  if (!title) return fail("Falta o título da tarefa.");
  var column = normColumn(args.coluna) || "inbox";
  var priority = normPriority(args.prioridade) || "med";
  var due = dayOf(args.prazo, "") || null;
  var today = todayIso();
  column = columnForDue(column, due, today);
  return withTasks(async function(tasks) {
    var row = tasksStore.touchTask(tasksStore.newInboxTask(title, args.notas || ""), {
      priority: priority,
      due: due,
      column: column,
      tags: tagsOf(args.etiquetas),
      subtasks: stepsOf(args.subtarefas).map(subtaskRow),
      source_type: "voice",
    });
    await tasksStore.saveTasksNow(tasks.concat([row]));
    var extra = row.subtasks.length ? " com " + row.subtasks.length + (row.subtasks.length === 1 ? " subtarefa" : " subtarefas") : "";
    return done("Criei a tarefa «" + title + "» em " + (COLUMN_LABEL[column] || column) + extra + ".", ["tasks"]);
  });
}

async function concluirTarefa(args) {
  return withTasks(async function(tasks) {
    var picked = pickOne(openTasks(tasks), args.id || args.consulta, taskLabel, "tarefa aberta");
    if (picked.error) return fail(picked.error);
    var column = picked.item.column === "long" ? "longdone" : "done";
    var next = tasks.map(function(task) {
      return task.id === picked.item.id ? tasksStore.touchTask(task, { column: column }) : task;
    });
    await tasksStore.saveTasksNow(next);
    return done("Concluí «" + picked.item.title + "».", ["tasks"]);
  });
}

async function reabrirTarefa(args) {
  return withTasks(async function(tasks) {
    var picked = pickOne(closedTasks(tasks), args.id || args.consulta, taskLabel, "tarefa concluída");
    if (picked.error) return fail(picked.error);
    var column = picked.item.column === "longdone" ? "long" : "today";
    var next = tasks.map(function(task) {
      return task.id === picked.item.id ? tasksStore.touchTask(task, { column: column }) : task;
    });
    await tasksStore.saveTasksNow(next);
    return done("Reabri «" + picked.item.title + "».", ["tasks"]);
  });
}

async function moverTarefa(args) {
  var column = normColumn(args.coluna);
  if (!column) return fail("Diz a coluna: inbox, hoje, concluídas ou horizonte.");
  return withTasks(async function(tasks) {
    var picked = pickOne(tasks, args.id || args.consulta, taskLabel, "tarefa");
    if (picked.error) return fail(picked.error);
    if (picked.item.column === "long" && column === "done") column = "longdone";
    if (picked.item.column === "longdone" && column === "today") column = "long";
    var next = tasks.map(function(task) {
      return task.id === picked.item.id ? tasksStore.touchTask(task, { column: column }) : task;
    });
    await tasksStore.saveTasksNow(next);
    return done("Movi «" + picked.item.title + "» para " + COLUMN_LABEL[column] + ".", ["tasks"]);
  });
}

async function editarTarefa(args) {
  return withTasks(async function(tasks) {
    var picked = pickOne(tasks, args.id || args.consulta, taskLabel, "tarefa");
    if (picked.error) return fail(picked.error);
    var patch = {};
    if (args.titulo) patch.title = String(args.titulo).trim();
    if (args.notas != null && String(args.notas).trim() !== "") patch.notes = String(args.notas);
    var priority = normPriority(args.prioridade);
    if (priority) patch.priority = priority;
    if (args.limpar_prazo) patch.due = null;
    else if (args.prazo) patch.due = dayOf(args.prazo, "") || null;
    if (args.etiquetas != null && String(args.etiquetas).trim() !== "") patch.tags = tagsOf(args.etiquetas);
    if (!Object.keys(patch).length) return fail("Diz o que queres mudar na tarefa.");
    var next = tasks.map(function(task) {
      return task.id === picked.item.id ? tasksStore.touchTask(task, patch) : task;
    });
    await tasksStore.saveTasksNow(next);
    return done("Atualizei «" + (patch.title || picked.item.title) + "».", ["tasks"]);
  });
}

async function apagarTarefa(args) {
  return withTasks(async function(tasks) {
    var picked = pickOne(tasks, args.id || args.consulta, taskLabel, "tarefa");
    if (picked.error) return fail(picked.error);
    await tasksStore.deleteTaskById(tasks, picked.item.id);
    return done("Apaguei a tarefa «" + picked.item.title + "».", ["tasks"]);
  });
}

async function concluirLista(args) {
  var columns = columnsOf(args.colunas || args.coluna).filter(function(col) {
    return col === "inbox" || col === "today" || col === "long";
  });
  if (!columns.length) return fail("Martim, é a inbox, o hoje, o horizonte, ou mais do que uma?");
  return withTasks(async function(tasks) {
    var wanted = {};
    columns.forEach(function(col) { wanted[col] = true; });
    var count = 0;
    var next = tasks.map(function(task) {
      if (!wanted[task.column]) return task;
      count += 1;
      var column = task.column === "long" ? "longdone" : "done";
      return tasksStore.touchTask(task, { column: column });
    });
    if (!count) return done("Essas listas já não tinham tarefas abertas.", ["tasks"], { navigate: "/tasks" });
    await tasksStore.saveTasksNow(next);
    var names = columns.map(function(col) { return COLUMN_LABEL[col]; });
    var noun = count === 1 ? "tarefa" : "tarefas";
    return done("Concluí " + count + " " + noun + " de " + names.join(" e ") + ".", ["tasks"], { navigate: "/tasks" });
  });
}

async function limparTarefas(args) {
  var column = normColumn(args.coluna) || "done";
  if (column !== "done" && column !== "inbox" && column !== "longdone") {
    return fail("Só dá para esvaziar a Inbox, as concluídas ou as concluídas de longo prazo.");
  }
  return withTasks(async function(tasks) {
    var list = tasks.filter(function(task) { return task.column === column; });
    if (!list.length) return done("Essa lista já está vazia.", ["tasks"]);
    await tasksStore.deleteTasksByIds(tasks, list.map(function(task) { return task.id; }));
    var noun = list.length === 1 ? "tarefa" : "tarefas";
    return done("Apaguei " + list.length + " " + noun + " em " + COLUMN_LABEL[column] + ".", ["tasks"]);
  });
}

async function adicionarSubtarefa(args) {
  var titles = stepsOf(args.passos);
  var single = String(args.titulo || "").trim();
  if (single && titles.indexOf(single) < 0) titles = [single].concat(titles);
  if (!titles.length) return fail("Falta o texto da subtarefa.");
  return withTasks(async function(tasks) {
    var picked = pickOne(tasks, args.id || args.consulta, taskLabel, "tarefa");
    if (picked.error) return fail(picked.error);
    var subs = (picked.item.subtasks || []).concat(titles.map(subtaskRow));
    var next = tasks.map(function(task) {
      return task.id === picked.item.id ? tasksStore.touchTask(task, { subtasks: subs }) : task;
    });
    await tasksStore.saveTasksNow(next);
    var label = titles.length === 1 ? "«" + titles[0] + "»" : titles.length + " subtarefas";
    return done("Adicionei " + label + " a «" + picked.item.title + "».", ["tasks"]);
  });
}

async function concluirSubtarefa(args) {
  var step = String(args.passo || "").trim();
  if (!step) return fail("Diz qual é o passo.");
  var markDone = args.feita === false ? false : true;
  return withTasks(async function(tasks) {
    var picked = pickOne(tasks, args.id || args.consulta, taskLabel, "tarefa");
    if (picked.error) return fail(picked.error);
    var sub = pickOne(picked.item.subtasks || [], step, function(item) { return item.title; }, "passo");
    if (sub.error) return fail(sub.error);
    var subs = (picked.item.subtasks || []).map(function(item) {
      return item.id === sub.item.id ? Object.assign({}, item, { done: markDone }) : item;
    });
    var next = tasks.map(function(task) {
      return task.id === picked.item.id ? tasksStore.touchTask(task, { subtasks: subs }) : task;
    });
    await tasksStore.saveTasksNow(next);
    return done((markDone ? "Concluí" : "Reabri") + " o passo «" + sub.item.title + "».", ["tasks"]);
  });
}

async function renomearSubtarefa(args) {
  var step = String(args.passo || "").trim();
  var title = String(args.titulo || "").trim();
  if (!step || !title) return fail("Diz o passo e o nome novo.");
  return withTasks(async function(tasks) {
    var picked = pickOne(tasks, args.id || args.consulta, taskLabel, "tarefa");
    if (picked.error) return fail(picked.error);
    var sub = pickOne(picked.item.subtasks || [], step, function(item) { return item.title; }, "passo");
    if (sub.error) return fail(sub.error);
    var subs = (picked.item.subtasks || []).map(function(item) {
      return item.id === sub.item.id ? Object.assign({}, item, { title: title }) : item;
    });
    var next = tasks.map(function(task) {
      return task.id === picked.item.id ? tasksStore.touchTask(task, { subtasks: subs }) : task;
    });
    await tasksStore.saveTasksNow(next);
    return done("O passo passou a chamar-se «" + title + "».", ["tasks"]);
  });
}

async function apagarSubtarefa(args) {
  var step = String(args.passo || "").trim();
  if (!step) return fail("Diz qual é o passo a apagar.");
  return withTasks(async function(tasks) {
    var picked = pickOne(tasks, args.id || args.consulta, taskLabel, "tarefa");
    if (picked.error) return fail(picked.error);
    var sub = pickOne(picked.item.subtasks || [], step, function(item) { return item.title; }, "passo");
    if (sub.error) return fail(sub.error);
    var subs = (picked.item.subtasks || []).filter(function(item) { return item.id !== sub.item.id; });
    var next = tasks.map(function(task) {
      return task.id === picked.item.id ? tasksStore.touchTask(task, { subtasks: subs }) : task;
    });
    await tasksStore.saveTasksNow(next);
    return done("Tirei o passo «" + sub.item.title + "» de «" + picked.item.title + "».", ["tasks"]);
  });
}

async function listarTarefas(args) {
  var tasks = await tasksStore.loadTasksLocal();
  var filter = fold(args.filtro || "abertas");
  var today = todayIso();
  var list = tasks || [];
  if (filter === "hoje" || filter === "today") {
    list = list.filter(function(task) { return task.column === "today" || task.due === today; });
  } else if (filter === "inbox") {
    list = list.filter(function(task) { return task.column === "inbox"; });
  } else if (/horizonte|long/.test(filter)) {
    list = list.filter(function(task) { return task.column === "long" || task.column === "longdone"; });
  } else if (/conclu/.test(filter)) {
    list = closedTasks(list);
  } else if (/atras/.test(filter)) {
    list = openTasks(list).filter(function(task) { return task.due && task.due < today; });
  } else if (filter === "todas" || filter === "tudo") {
    list = list.slice();
  } else {
    list = openTasks(list);
  }
  if (args.consulta) {
    list = list.filter(function(task) { return scoreMatch(args.consulta, task.title) >= 40; });
  }
  if (!list.length) return done("Não há tarefas nesse filtro.", []);
  var lines = list.slice(0, 8).map(function(task) {
    var steps = (task.subtasks || []).map(function(item) { return item.title; }).filter(Boolean);
    var tail = task.due ? " (" + task.due + ")" : "";
    if (steps.length) tail += " [" + steps.join("; ") + "]";
    return task.title + tail;
  });
  var more = list.length > 8 ? " e mais " + (list.length - 8) : "";
  return done(list.length + " tarefas: " + lines.join(", ") + more + ".", []);
}

export function flatEvents(events) {
  var list = [];
  Object.keys(events || {}).forEach(function(day) {
    (events[day] || []).forEach(function(ev) {
      list.push(Object.assign({}, ev, { day_key: day }));
    });
  });
  return list;
}

function cloneEvents(events) {
  var copy = {};
  Object.keys(events || {}).forEach(function(day) {
    copy[day] = (events[day] || []).map(function(ev) { return Object.assign({}, ev); });
  });
  return copy;
}

function eventPhrase(ev) {
  if (ev.allDay) return "dia todo";
  if (ev.openEnd) return (ev.time || "") + " em aberto";
  if (!ev.time) return "sem hora";
  var finish = eventEnd(ev.day_key || "2000-01-01", ev.time, Number(ev.duration) || 60);
  if (!finish.days) return ev.time;
  return ev.time + " até " + finish.time + (finish.days === 1 ? " do dia seguinte" : ev.day_key ? " de " + finish.day : " +" + finish.days + " dias");
}

async function withEvents(mutator) {
  pauseCloudPull(12000, "calendar_events");
  var events = cloneEvents(await calendarStore.loadEvents());
  return mutator(events);
}

async function criarEvento(args) {
  var title = String(args.titulo || "").trim();
  if (!title) return fail("Falta o título do evento.");
  var day = dayOf(args.dia, todayIso());
  if (!day) return fail("Não percebi o dia do evento.");
  var end = args.ate ? dayOf(args.ate, "") : "";
  var startTime = normTime(args.hora) || "";
  var endTime = normTime(args.hora_fim) || "";
  var timedSpan = !args.dia_todo && !!startTime && (!!endTime || !!end);
  var allDay = !timedSpan && (!!args.dia_todo || !!end);
  var time = allDay ? null : (startTime || null);
  if (!allDay && !time) return fail("Diz a hora ou se é o dia todo.");
  var color = normColor(args.cor) || "#7BA3B8";
  var stamp = Date.now();
  var days = allDay ? daysSpan(day, end || day) : [day];
  var length = timedSpan ? snapDuration(spanMinutes(day, time, end || day, endTime || time)) : snapDuration(args.duracao_minutos);
  return withEvents(async function(events) {
    days.forEach(function(key) {
      var ev = {
        id: uid("e"),
        title: title,
        notes: args.notas || "",
        color: color,
        allDay: allDay,
        time: allDay ? null : time,
        duration: allDay ? 60 : length,
        openEnd: !allDay && !timedSpan && !!args.fim_aberto,
        task_id: null,
        updated: stamp,
      };
      events[key] = (events[key] || []).concat([ev]);
    });
    await calendarStore.saveEvents(events);
    var when = allDay ? (days.length > 1 ? days[0] + " a " + days[days.length - 1] : day) : day + " às " + time;
    if (timedSpan) {
      var finish = eventEnd(day, time, length);
      when = day + " das " + time + " até " + (finish.days === 1 ? "às " + finish.time + " do dia seguinte" : finish.days > 1 ? finish.day + " às " + finish.time : "às " + finish.time);
    }
    return done("Marquei «" + title + "» em " + when + ".", ["calendar_events"]);
  });
}

function daysSpan(start, end) {
  var out = [];
  var cursor = start;
  var guard = 0;
  var last = end && end >= start ? end : start;
  while (cursor && guard < 21) {
    out.push(cursor);
    if (cursor >= last) break;
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  return out;
}

function findEvent(events, args) {
  var list = flatEvents(events);
  var day = dayOf(args.dia, "");
  if (day) {
    var sameDay = list.filter(function(ev) { return ev.day_key === day; });
    if (sameDay.length) list = sameDay;
  }
  return pickOne(list, args.id || args.consulta, function(ev) { return ev.title; }, "evento");
}

async function editarEvento(args) {
  return withEvents(async function(events) {
    var picked = findEvent(events, args);
    if (picked.error) return fail(picked.error);
    var ev = (events[picked.item.day_key] || []).find(function(item) { return item.id === picked.item.id; });
    if (!ev) return fail("Não encontrei o evento.");
    if (args.titulo) ev.title = String(args.titulo).trim();
    if (args.notas != null && String(args.notas).trim() !== "") ev.notes = String(args.notas);
    if (args.cor) {
      var color = normColor(args.cor);
      if (color) ev.color = color;
    }
    if (args.dia_todo === true) {
      ev.allDay = true;
      ev.time = null;
      ev.openEnd = false;
    } else if (args.dia_todo === false) {
      ev.allDay = false;
    }
    if (!ev.allDay && args.hora) ev.time = normTime(args.hora) || ev.time;
    if (args.duracao_minutos) ev.duration = snapDuration(args.duracao_minutos);
    var endTime = normTime(args.hora_fim);
    if (!ev.allDay && ev.time && endTime) {
      ev.duration = snapDuration(spanMinutes(picked.item.day_key, ev.time, args.ate ? dayOf(args.ate, picked.item.day_key) : picked.item.day_key, endTime));
      ev.openEnd = false;
    }
    if (args.fim_aberto != null && !ev.allDay && !endTime) ev.openEnd = !!args.fim_aberto;
    ev.updated = Date.now();
    await calendarStore.saveEvents(events);
    return done("Atualizei «" + ev.title + "».", ["calendar_events"]);
  });
}

async function moverEvento(args) {
  var nextDay = dayOf(args.novo_dia, "");
  if (!nextDay) return fail("Diz para que dia queres mover o evento.");
  var nextTime = args.nova_hora ? normTime(args.nova_hora) : "";
  return withEvents(async function(events) {
    var picked = findEvent(events, args);
    if (picked.error) return fail(picked.error);
    var from = picked.item.day_key;
    events[from] = (events[from] || []).filter(function(ev) { return ev.id !== picked.item.id; });
    if (!events[from].length) delete events[from];
    var moved = Object.assign({}, picked.item, { updated: Date.now() });
    delete moved.day_key;
    if (nextTime && !moved.allDay) moved.time = nextTime;
    events[nextDay] = (events[nextDay] || []).concat([moved]);
    await calendarStore.saveEvents(events);
    return done("Movi «" + moved.title + "» para " + nextDay + (moved.time && !moved.allDay ? " às " + moved.time : "") + ".", ["calendar_events"]);
  });
}

async function apagarEvento(args) {
  return withEvents(async function(events) {
    var picked = findEvent(events, args);
    if (picked.error) return fail(picked.error);
    await calendarStore.deleteEventById(events, picked.item.id);
    return done("Apaguei «" + picked.item.title + "».", ["calendar_events"]);
  });
}

function flagOf(value, fallback) {
  if (value == null || value === "") return fallback;
  if (value === true || value === "true" || value === 1 || value === "1") return true;
  if (value === false || value === "false" || value === 0 || value === "0") return false;
  return fallback;
}

function spanOf(fromRaw, toRaw) {
  var start = dayOf(fromRaw, "");
  var end = dayOf(toRaw, start);
  if (!start) return { error: "Diz os dias." };
  if (!end || end < start) end = start;
  if (daysBetween(start, end) > 45) return { error: "Esse intervalo é grande demais." };
  return { start: start, end: end };
}

function eventsInSpan(events, start, end, color, query) {
  return flatEvents(events).filter(function(ev) {
    if (ev.day_key < start || ev.day_key > end) return false;
    if (color && !sameColor(ev.color, color)) return false;
    if (query && scoreMatch(query, ev.title) < 40) return false;
    return true;
  });
}

async function limparAgenda(args) {
  var span = spanOf(args.de || args.dia, args.ate);
  if (span.error) return fail(span.error);
  var keepAllDay = flagOf(args.manter_dia_todo, true);
  var color = String(args.cor || "").trim();
  return withEvents(async function(events) {
    var matched = eventsInSpan(events, span.start, span.end, color, "");
    var remove = matched.filter(function(ev) { return !(keepAllDay && ev.allDay); });
    var kept = matched.length - remove.length;
    if (!remove.length) {
      if (kept) return done("Não apaguei nada. Os eventos de dia todo ficam.", ["calendar_events"], { navigate: "/calendar" });
      return done("Não há eventos para apagar entre " + span.start + " e " + span.end + ".", []);
    }
    await calendarStore.deleteEventsByIds(events, remove.map(function(ev) { return ev.id; }));
    var line = "Apaguei " + remove.length + (remove.length === 1 ? " evento" : " eventos");
    if (color) line += " " + fold(color);
    line += ".";
    if (kept) line += " Os de dia todo ficam.";
    return done(line, ["calendar_events"], { navigate: "/calendar" });
  });
}

async function copiarEventos(args) {
  var span = spanOf(args.de || args.dia, args.ate);
  if (span.error) return fail(span.error);
  var dest = dayOf(args.para, "");
  if (!dest) return fail("Diz para que dia queres copiar.");
  var delta = daysBetween(span.start, dest);
  if (delta === 0) return fail("A origem e o destino são os mesmos dias.");
  var color = String(args.cor || "").trim();
  var query = String(args.consulta || "").trim();
  return withEvents(async function(events) {
    var matched = eventsInSpan(events, span.start, span.end, color, query);
    if (!matched.length) {
      var empty = color
        ? "Não encontrei eventos " + fold(color) + " entre " + span.start + " e " + span.end + "."
        : "Não encontrei eventos entre " + span.start + " e " + span.end + ".";
      return done(empty, []);
    }
    var stamp = Date.now();
    matched.forEach(function(ev) {
      var day = addDays(ev.day_key, delta);
      events[day] = (events[day] || []).concat([{
        id: uid("e"),
        title: ev.title,
        notes: ev.notes || "",
        color: ev.color,
        allDay: !!ev.allDay,
        time: ev.allDay ? null : ev.time,
        duration: ev.duration,
        openEnd: !ev.allDay && !!ev.openEnd,
        task_id: null,
        updated: stamp,
      }]);
    });
    await calendarStore.saveEvents(events);
    var line = "Copiei " + matched.length + (matched.length === 1 ? " evento" : " eventos");
    if (color) line += " " + fold(color);
    line += " para " + dest + ".";
    return done(line, ["calendar_events"], { navigate: "/calendar" });
  });
}

async function listarAgenda(args) {
  var start = dayOf(args.dia, todayIso());
  if (!start) return fail("Diz o dia.");
  var end = args.ate ? dayOf(args.ate, "") : start;
  if (!end || end < start) end = start;
  var events = flatEvents(await calendarStore.loadEvents());
  var days = daysSpan(start, end);
  var lines = [];
  days.forEach(function(day) {
    events.filter(function(ev) { return ev.day_key === day; }).forEach(function(ev) {
      lines.push(day + " " + eventPhrase(ev) + " " + ev.title);
    });
  });
  if (!lines.length) return done("Não há eventos entre " + start + " e " + end + ".", []);
  return done(lines.slice(0, 8).join(". ") + (lines.length > 8 ? "." : "."), []);
}

async function withWishlist(mutator) {
  pauseCloudPull(12000, "wishlist_items");
  pauseCloudPull(12000, "wishlist_groups");
  var groups = await wishlistStore.loadGroups();
  var items = await wishlistStore.loadItems();
  return mutator(groups || [], items || []);
}

function groupByName(groups, name) {
  if (!name) return groups[0] || null;
  var picked = bestMatch(groups, name, function(group) { return group.name; });
  if (picked.item && !picked.ambiguous && scoreMatch(name, picked.item.name) >= 70) return picked.item;
  return null;
}

async function criarDesejo(args) {
  var title = String(args.titulo || "").trim();
  if (!title) return fail("Falta o nome do desejo.");
  return withWishlist(async function(groups, items) {
    var group = groupByName(groups, args.grupo);
    if (args.grupo && !group) {
      group = wishlistStore.newGroup(String(args.grupo).trim());
      var color = normColor(args.cor);
      if (color) group.color = color;
      groups = groups.concat([group]);
      await wishlistStore.saveGroups(groups);
    }
    var row = wishlistStore.newItem(title, group && group.id);
    var price = moneyOf(args.preco);
    if (isFinite(price) && price >= 0 && args.preco != null && args.preco !== "") row.price = price;
    if (args.url) row.url = String(args.url).trim();
    var priority = normPriority(args.prioridade);
    if (priority) row.priority = priority;
    if (args.notas) row.notes = String(args.notas);
    await wishlistStore.saveItems(items.concat([row]));
    return done("Adicionei «" + title + "» à wishlist" + (group ? " (" + group.name + ")" : "") + ".", ["wishlist_items", "wishlist_groups"]);
  });
}

async function marcarDesejo(args, purchased) {
  return withWishlist(async function(groups, items) {
    var pool = items.filter(function(item) { return !!item.purchased !== purchased; });
    var picked = pickOne(pool.length ? pool : items, args.id || args.consulta, function(item) { return item.title; }, "desejo");
    if (picked.error) return fail(picked.error);
    var next = items.map(function(item) {
      if (item.id !== picked.item.id) return item;
      return Object.assign({}, item, { purchased: purchased, updated: Date.now() });
    });
    await wishlistStore.saveItems(next);
    return done((purchased ? "Marquei como comprado" : "Reabri") + " «" + picked.item.title + "».", ["wishlist_items"]);
  });
}

async function editarDesejo(args) {
  return withWishlist(async function(groups, items) {
    var picked = pickOne(items, args.id || args.consulta, function(item) { return item.title; }, "desejo");
    if (picked.error) return fail(picked.error);
    var group = args.grupo ? groupByName(groups, args.grupo) : null;
    if (args.grupo && !group) return fail("Não encontrei o grupo «" + args.grupo + "».");
    var next = items.map(function(item) {
      if (item.id !== picked.item.id) return item;
      var copy = Object.assign({}, item, { updated: Date.now() });
      if (args.titulo) copy.title = String(args.titulo).trim();
      if (args.preco != null && args.preco !== "") {
        var price = moneyOf(args.preco);
        if (isFinite(price)) copy.price = price;
      }
      if (args.url != null && String(args.url).trim() !== "") copy.url = String(args.url).trim();
      var priority = normPriority(args.prioridade);
      if (priority) copy.priority = priority;
      if (args.notas != null && String(args.notas).trim() !== "") copy.notes = String(args.notas);
      if (group) copy.group_id = group.id;
      return copy;
    });
    await wishlistStore.saveItems(next);
    return done("Atualizei «" + (args.titulo || picked.item.title) + "».", ["wishlist_items"]);
  });
}

async function apagarDesejo(args) {
  return withWishlist(async function(groups, items) {
    var picked = pickOne(items, args.id || args.consulta, function(item) { return item.title; }, "desejo");
    if (picked.error) return fail(picked.error);
    var next = items.filter(function(item) { return item.id !== picked.item.id; });
    await wishlistStore.deleteItem(picked.item.id);
    if (next.length) await wishlistStore.saveItems(next);
    return done("Apaguei «" + picked.item.title + "» da wishlist.", ["wishlist_items"]);
  });
}

async function criarGrupoWishlist(args) {
  var name = String(args.nome || "").trim();
  if (!name) return fail("Falta o nome do grupo.");
  return withWishlist(async function(groups) {
    if (groupByName(groups, name)) return done("O grupo «" + name + "» já existe.", []);
    var group = wishlistStore.newGroup(name);
    var color = normColor(args.cor);
    if (color) group.color = color;
    await wishlistStore.saveGroups(groups.concat([group]));
    return done("Criei o grupo «" + name + "».", ["wishlist_groups"]);
  });
}

async function listarWishlist(args) {
  var items = await wishlistStore.loadItemsLocal();
  var groups = await wishlistStore.loadGroupsLocal();
  var wantBought = !!args.comprados;
  var list = (items || []).filter(function(item) { return !!item.purchased === wantBought; });
  if (args.grupo) {
    var group = groupByName(groups || [], args.grupo);
    if (!group) return fail("Não encontrei o grupo «" + args.grupo + "».");
    list = list.filter(function(item) { return item.group_id === group.id; });
  }
  if (!list.length) return done(wantBought ? "Não há desejos comprados." : "A wishlist está vazia.", []);
  var lines = list.slice(0, 8).map(function(item) {
    return item.title + (item.price ? " (" + eur(item.price) + ")" : "");
  });
  return done(lines.join(", ") + (list.length > 8 ? " e mais " + (list.length - 8) : "") + ".", []);
}

function financeKind(raw) {
  var text = fold(raw);
  if (/receit|recurso|entrada|income|ganh/.test(text)) return "income";
  if (/gasto|despes|expense|said/.test(text)) return "expense";
  return "";
}

async function ensureMoneyCategory(kind, name) {
  if (!name) return ["Outro"];
  var store = kind === "income" ? incomeStore : financeStore;
  var table = kind === "income" ? "income_categories" : "finance_categories";
  pauseCloudPull(12000, table);
  var categories = await store.loadCategories();
  var exists = (categories || []).some(function(cat) { return fold(cat.name) === fold(name); });
  if (!exists) {
    await store.saveCategories((categories || []).concat([store.newCategory(name)]));
    emitSync(table, { forceLocal: true });
  }
  return [name];
}

async function registarMovimento(args, kind) {
  var title = String(args.titulo || "").trim() || (kind === "income" ? "Recurso" : "Gasto");
  var amount = moneyOf(args.valor);
  if (!isFinite(amount) || amount < 0) return fail("Diz o valor em euros.");
  var day = dayOf(args.dia, todayIso()) || todayIso();
  var sequence = sequenceId(args.sequencia);
  var table = kind === "income" ? "incomes" : "expenses";
  pauseCloudPull(12000, table);
  var categories = await ensureMoneyCategory(kind, args.categoria ? String(args.categoria).trim() : "");
  var rows = kind === "income" ? await incomeStore.pullIncomes() : await financeStore.pullExpenses();
  var row = kind === "income"
    ? incomeStore.newIncome(title, amount, categories, day, sequence)
    : financeStore.newExpense(title, amount, categories, day, sequence);
  if (args.notas) row.notes = String(args.notas);
  if (kind === "income") await incomeStore.saveIncomes([row].concat(rows || []));
  else await financeStore.saveExpenses([row].concat(rows || []));
  var label = kind === "income" ? "Receita" : "Gasto";
  return done(label + " de " + eur(amount) + " em «" + title + "».", [table]);
}

async function editarMovimento(args) {
  var kind = financeKind(args.tipo);
  if (!kind) return fail("Diz se é um gasto ou uma receita.");
  var table = kind === "income" ? "incomes" : "expenses";
  pauseCloudPull(12000, table);
  var rows = kind === "income" ? await incomeStore.pullIncomes() : await financeStore.pullExpenses();
  var day = dayOf(args.dia, "");
  var pool = rows || [];
  if (day) {
    var same = pool.filter(function(row) { return row.day === day; });
    if (same.length) pool = same;
  }
  var picked = pickOne(pool, args.id || args.consulta, function(row) { return row.title + " " + row.day; }, kind === "income" ? "receita" : "gasto");
  if (picked.error) return fail(picked.error);
  if (args.categoria) await ensureMoneyCategory(kind, String(args.categoria).trim());
  var next = (rows || []).map(function(row) {
    if (row.id !== picked.item.id) return row;
    var copy = Object.assign({}, row);
    if (args.titulo) copy.title = String(args.titulo).trim();
    if (args.valor != null && args.valor !== "") {
      var amount = moneyOf(args.valor);
      if (isFinite(amount)) copy.amount = amount;
    }
    if (args.dia) copy.day = dayOf(args.dia, row.day) || row.day;
    if (args.categoria) copy.categories = [String(args.categoria).trim()];
    if (args.sequencia) copy.sequence = sequenceId(args.sequencia);
    if (args.notas != null && String(args.notas).trim() !== "") copy.notes = String(args.notas);
    return copy;
  });
  if (kind === "income") await incomeStore.saveIncomes(next);
  else await financeStore.saveExpenses(next);
  return done("Atualizei o movimento «" + (args.titulo || picked.item.title) + "».", [table]);
}

async function apagarMovimento(args) {
  var kind = financeKind(args.tipo);
  if (!kind) return fail("Diz se é um gasto ou uma receita.");
  var table = kind === "income" ? "incomes" : "expenses";
  pauseCloudPull(12000, table);
  var rows = kind === "income" ? await incomeStore.pullIncomes() : await financeStore.pullExpenses();
  var day = dayOf(args.dia, "");
  var pool = rows || [];
  if (day) {
    var same = pool.filter(function(row) { return row.day === day; });
    if (same.length) pool = same;
  }
  var picked = pickOne(pool, args.id || args.consulta, function(row) { return row.title + " " + row.day; }, kind === "income" ? "receita" : "gasto");
  if (picked.error) return fail(picked.error);
  var next = (rows || []).filter(function(row) { return row.id !== picked.item.id; });
  if (kind === "income") {
    await incomeStore.deleteIncome(picked.item.id);
    if (next.length) await incomeStore.saveIncomes(next);
  } else {
    await financeStore.deleteExpense(picked.item.id);
    if (next.length) await financeStore.saveExpenses(next);
  }
  return done("Apaguei «" + picked.item.title + "».", [table]);
}

async function criarCategoriaFinanceira(args) {
  var kind = financeKind(args.tipo);
  var name = String(args.nome || "").trim();
  if (!kind || !name) return fail("Diz o tipo e o nome da categoria.");
  await ensureMoneyCategory(kind, name);
  return done("Categoria «" + name + "» pronta.", [kind === "income" ? "income_categories" : "finance_categories"]);
}

async function resumoFinanceiro(args) {
  var today = todayIso();
  var month = /^\d{4}-\d{2}$/.test(String(args.mes || "")) ? String(args.mes) : today.slice(0, 7);
  var expenses = await financeStore.loadExpenses();
  var incomes = await incomeStore.loadIncomes();
  var stats = financeStats(expenses, incomes, month);
  return done(
    "Saldo vivo " + eur(stats.saldo) + ". Em " + (monthLabel(month) || month) + ": entradas " + eur(stats.monthEarned) + ", saídas " + eur(stats.monthSpent) + ", ficou " + eur(stats.monthNet) + ".",
    []
  );
}

async function noteSpaces() {
  pauseCloudPull(12000, "journal_spaces");
  pauseCloudPull(12000, "journal_blocks");
  return journalStore.loadSpacesLocal();
}

async function ensureNoteSpace(name, color) {
  var spaces = await noteSpaces();
  var title = String(name || "Voz").trim() || "Voz";
  var found = bestMatch(spaces, title, function(space) { return space.title; });
  if (found.item && !found.ambiguous && scoreMatch(title, found.item.title) >= 70) return { space: found.item, spaces: spaces, created: false };
  var space = {
    id: uid("js"),
    title: title,
    color: normColor(color) || "#C89191",
    updated: Date.now(),
  };
  await journalStore.saveSpaces((spaces || []).concat([space]));
  return { space: space, spaces: (spaces || []).concat([space]), created: true };
}

function noteBit(kind, count) {
  var names = {
    title: ["um título", "títulos"],
    summary: ["um resumo", "resumos"],
    document: ["um documento", "documentos"],
    image: ["uma imagem", "imagens"],
    text: ["um texto", "textos"],
  };
  var pair = names[kind] || [kind, kind];
  return count === 1 ? pair[0] : count + " " + pair[1];
}

function noteCreatedMessage(blocks, spaceTitle) {
  var counts = {};
  var order = [];
  blocks.forEach(function(block) {
    if (!counts[block.kind]) order.push(block.kind);
    counts[block.kind] = (counts[block.kind] || 0) + 1;
  });
  var bits = order.map(function(kind) { return noteBit(kind, counts[kind]); });
  var list = bits.length < 2 ? bits[0] : bits.slice(0, -1).join(", ") + " e " + bits[bits.length - 1];
  var file = blocks.some(function(block) { return block.kind === "document" || block.kind === "image"; });
  return "Criei " + list + " em «" + spaceTitle + "»." + (file ? " O ficheiro escolhes tu na nota." : "");
}

async function criarNota(args) {
  var blocks = noteBlocksFrom(args);
  if (!blocks.length) {
    return {
      ok: true,
      message: "Martim, queres um texto, um título, um resumo, um documento ou uma imagem?",
      ask: "Martim, queres um texto, um título, um resumo, um documento ou uma imagem?",
    };
  }
  pauseCloudPull(12000, "journal_blocks");
  var ensured = await ensureNoteSpace(args.espaco);
  var existing = await journalStore.loadBlocks();
  var now = Date.now();
  var created = blocks.map(function(block, index) {
    var file = block.kind === "document" || block.kind === "image";
    var named = file && block.text && !/^https?:/i.test(block.text);
    var content = named ? "" : (block.text ? escapeHtml(block.text).replace(/\n/g, "<br/>") : "");
    var meta = { source: "voice" };
    if (named) meta.name = block.text;
    return Object.assign(journalStore.newBlock(ensured.space.id, block.kind), {
      content: content,
      meta: meta,
      order_index: Math.floor(now / 1000) + index,
      updated: now + index,
    });
  });
  await journalStore.saveBlocks((existing || []).concat(created));
  var openFile = created.some(function(block) { return block.type === "document" || block.type === "image"; });
  return done(
    noteCreatedMessage(blocks, ensured.space.title),
    ["journal_spaces", "journal_blocks"],
    openFile ? { navigate: "/journal" } : null
  );
}

async function criarEspacoNotas(args) {
  var name = String(args.nome || "").trim();
  if (!name) return fail("Falta o nome do caderno.");
  var ensured = await ensureNoteSpace(name, args.cor);
  if (!ensured.created) return done("O caderno «" + ensured.space.title + "» já existe.", []);
  return done("Criei o caderno «" + ensured.space.title + "».", ["journal_spaces"]);
}

async function renomearEspacoNotas(args) {
  var name = String(args.nome || "").trim();
  if (!name) return fail("Falta o nome novo.");
  var spaces = await noteSpaces();
  var picked = pickOne(spaces, args.consulta, function(space) { return space.title; }, "caderno");
  if (picked.error) return fail(picked.error);
  var next = spaces.map(function(space) {
    return space.id === picked.item.id ? Object.assign({}, space, { title: name, updated: Date.now() }) : space;
  });
  await journalStore.saveSpaces(next);
  return done("O caderno passou a chamar-se «" + name + "».", ["journal_spaces"]);
}

function chooseNote(pool, query) {
  var match = bestMatch(pool, query, function(block) { return stripHtml(block.content); });
  if (!match.item) return { error: "Martim, não encontrei essa nota. Diz o título." };
  var score = scoreMatch(query, stripHtml(match.item.content));
  if (match.ambiguous && score < 80) return { error: "Martim, qual é o título da nota?" };
  if (match.ambiguous) {
    var names = match.options.slice(0, 2).map(function(block) { return clip(stripHtml(block.content), 32); });
    return { error: "Martim, é " + names.join(" ou ") + "?" };
  }
  return { item: match.item };
}

async function apagarNota(args) {
  var query = String(args.consulta || "").trim();
  if (!fold(query) || /^(a nota|essa nota|esta nota|a|essa|esta)$/.test(fold(query))) {
    return perguntar({ pergunta: "Martim, qual é o título da nota?" });
  }
  var blocks = await journalStore.loadBlocksLocal();
  var spaces = await journalStore.loadSpacesLocal();
  var pool = blocks || [];
  if (args.espaco) {
    var named = bestMatch(spaces, args.espaco, function(item) { return item.title; });
    if (named.item) pool = pool.filter(function(block) { return block.space_id === named.item.id; });
  } else {
    var space = bestMatch(spaces, query, function(item) { return item.title; });
    if (space.item && !space.ambiguous && scoreMatch(query, space.item.title) >= 70) {
      var inside = pool.filter(function(block) { return block.space_id === space.item.id; });
      var titled = inside.filter(function(block) { return block.type === "title"; });
      pool = titled.length ? titled : inside;
    } else {
      var titles = pool.filter(function(block) { return block.type === "title"; });
      if (titles.length) pool = titles;
    }
  }
  var picked = chooseNote(pool, query);
  if (picked.error && pool !== blocks && /não encontrei/.test(picked.error)) picked = chooseNote(blocks || [], query);
  if (picked.error) return fail(picked.error);
  var doomed = {};
  doomed[picked.item.id] = true;
  var order = Number(picked.item.order_index) || 0;
  (blocks || []).forEach(function(block) {
    if (block.space_id !== picked.item.space_id || block.id === picked.item.id) return;
    if (block.type !== "summary" && block.type !== "text") return;
    if (Math.abs((Number(block.order_index) || 0) - order) <= 4) doomed[block.id] = true;
  });
  var next = (blocks || []).filter(function(block) { return !doomed[block.id]; });
  journalStore.holdBlocks(next);
  var ids = Object.keys(doomed);
  var i;
  for (i = 0; i < ids.length; i++) await journalStore.deleteRemoteBlock(ids[i]);
  await journalStore.saveBlocks(next);
  return done("Apaguei a nota «" + clip(stripHtml(picked.item.content), 40) + "».", ["journal_blocks"]);
}

async function editarNota(args) {
  var text = String(args.texto || "").trim();
  if (!text) return fail("Falta o texto.");
  var blocks = await journalStore.loadBlocksLocal();
  var spaces = await journalStore.loadSpacesLocal();
  var pool = blocks || [];
  if (args.espaco) {
    var space = bestMatch(spaces, args.espaco, function(item) { return item.title; });
    if (space.item) pool = pool.filter(function(block) { return block.space_id === space.item.id; });
  }
  var picked = pickOne(pool, args.consulta, function(block) { return stripHtml(block.content); }, "nota");
  if (picked.error) return fail(picked.error);
  var html = escapeHtml(text).replace(/\n/g, "<br/>");
  var replace = /substitu/.test(fold(args.modo));
  var content = replace ? html : ((picked.item.content || "") + "<br/>" + html);
  var next = (blocks || []).map(function(block) {
    return block.id === picked.item.id ? Object.assign({}, block, { content: content, updated: Date.now() }) : block;
  });
  journalStore.holdBlocks(next);
  await journalStore.saveBlocks(next);
  return done(replace ? "Substituí o texto da nota." : "Acrescentei texto à nota.", ["journal_blocks"]);
}

async function apagarEspacoNotas(args) {
  var spaces = await journalStore.loadSpacesLocal();
  if ((spaces || []).length <= 1) return fail("Não apago o único caderno.");
  var picked = pickOne(spaces, args.consulta, function(space) { return space.title; }, "caderno");
  if (picked.error) return fail(picked.error);
  var blocks = await journalStore.loadBlocksLocal();
  var deleted = (blocks || []).filter(function(block) { return block.space_id === picked.item.id; });
  var nextBlocks = (blocks || []).filter(function(block) { return block.space_id !== picked.item.id; });
  var nextSpaces = spaces.filter(function(space) { return space.id !== picked.item.id; });
  journalStore.holdBlocks(nextBlocks);
  await journalStore.deleteSpaceAndBlocks(picked.item.id, deleted.map(function(block) { return block.id; }));
  await journalStore.saveSpaces(nextSpaces);
  await journalStore.saveBlocks(nextBlocks);
  return done("Apaguei o caderno «" + picked.item.title + "».", ["journal_spaces", "journal_blocks"]);
}

function perguntar(args) {
  var pergunta = String(args.pergunta || "").trim();
  if (!pergunta) {
    pergunta = "Martim, não percebi. Podes dizer de outra forma?";
  }
  return { ok: true, message: pergunta, ask: pergunta };
}

async function ocultarNota(args) {
  var spaces = await journalStore.loadSpacesLocal();
  var picked = pickOne(spaces, args.consulta, function(space) { return space.title; }, "caderno");
  if (picked.error) return fail(picked.error);
  var layout = await journalStore.loadNoteLayoutLocal();
  if (!layout) layout = { blocks: [], assign: {}, collapsed: {}, hidden: {}, updated: Date.now() };
  var hidden = Object.assign({}, layout.hidden || {});
  var show = args.visivel !== false;
  if (show) delete hidden[picked.item.id];
  else hidden[picked.item.id] = 1;
  layout.hidden = hidden;
  layout.updated = Date.now();
  await journalStore.saveNoteLayout(layout);
  return done((show ? "Mostrei" : "Escondi") + " o caderno «" + picked.item.title + "».", ["journal_note_layout"]);
}

function focusMode(raw) {
  var text = fold(raw);
  if (/exame/.test(text)) return "exame";
  if (/deep|fundo/.test(text)) return "deep";
  if (/sprint/.test(text)) return "sprint";
  if (/custom|personal/.test(text)) return "custom";
  return "pomodoro";
}

async function focusProjects() {
  var list = await focusStore.loadProjects();
  if (!list.length) list = await focusStore.ensureDefaultProject(list);
  return list || [];
}

async function resolveFocusProject(name) {
  var list = await focusProjects();
  if (!name) {
    var currentId = focusTimer.getState().projectId || focusStore.loadActiveProjectId();
    var current = list.find(function(project) { return project.id === currentId; }) || list[0];
    return { item: current, list: list };
  }
  var picked = pickOne(list, name, function(project) { return project.name; }, "projeto de foco");
  picked.list = list;
  return picked;
}

function activateFocus(project) {
  if (!project) return;
  focusStore.saveActiveProjectId(project.id);
  focusTimer.bindProject(project.id);
  try {
    window.dispatchEvent(new CustomEvent("sinapse-voice-focus", { detail: { projectId: project.id } }));
  } catch (e) {}
}

async function creditFocus(minutes) {
  if (!minutes) return;
  var projectId = focusTimer.getState().projectId || focusStore.loadActiveProjectId();
  if (!projectId) return;
  pauseCloudPull(12000, "study_metrics");
  var metrics = await focusStore.loadMetrics();
  var next = focusStore.addMinutesToDay(metrics, projectId, todayIso(), minutes);
  await focusStore.saveMetrics(next);
  emitSync("study_metrics", { forceLocal: true });
}

async function iniciarFoco(args) {
  var state = focusTimer.getState();
  if (state.running) return done("O cronómetro já está a correr.", []);
  var project = await resolveFocusProject(args.projeto);
  if (project.error) return fail(project.error);
  var mode = focusMode(args.modo);
  var patch = { modeId: mode };
  if (mode === "custom") {
    if (args.minutos_foco) patch.customFocus = Math.max(1, Math.round(Number(args.minutos_foco) || 30));
    if (args.minutos_pausa) patch.customBreak = Math.max(1, Math.round(Number(args.minutos_pausa) || 10));
  }
  activateFocus(project.item);
  focusTimer.configureTimer(patch);
  focusTimer.startTimer();
  return done("Foco iniciado" + (project.item ? " em «" + project.item.name + "»" : "") + ".", ["focus_projects"]);
}

async function pausarFoco() {
  var state = focusTimer.getState();
  if (!state.running) return done("O cronómetro já está em pausa.", []);
  var credit = focusTimer.pauseTimer();
  await creditFocus(credit);
  return done("Foco em pausa.", ["study_metrics"]);
}

async function retomarFoco() {
  var state = focusTimer.getState();
  if (state.running) return done("O cronómetro já está a correr.", []);
  focusTimer.startTimer();
  return done("Foco retomado.", []);
}

async function pararFoco() {
  var credit = focusTimer.resetTimer();
  await creditFocus(credit);
  return done("Cronómetro reposto.", ["study_metrics"]);
}

async function criarProjetoFoco(args) {
  var name = String(args.nome || "").trim();
  if (!name) return fail("Falta o nome do projeto de foco.");
  pauseCloudPull(12000, "focus_projects");
  var list = await focusProjects();
  var row = focusStore.newProject(name, {
    goal_hours: Number(args.meta_horas) || 0,
    deadline: dayOf(args.prazo, "") || "",
  });
  await focusStore.saveProjects([row].concat(list));
  activateFocus(row);
  return done("Criei o projeto de foco «" + name + "».", ["focus_projects"]);
}

async function escolherProjetoFoco(args) {
  var project = await resolveFocusProject(args.projeto);
  if (project.error) return fail(project.error);
  activateFocus(project.item);
  return done("Foco em «" + project.item.name + "».", ["focus_projects"]);
}

async function registarIdeia(args) {
  var text = String(args.texto || "").trim();
  if (!text) return fail("Falta o texto da ideia.");
  var project = await resolveFocusProject(args.projeto);
  if (project.error) return fail(project.error);
  var kind = /revis/.test(fold(args.tipo)) ? "review" : "idea";
  pauseCloudPull(12000, "study_ideas");
  var ideas = await focusStore.loadIdeas();
  var row = focusStore.newIdea(text, project.item.id, kind);
  await focusStore.saveIdeas([row].concat(ideas || []));
  return done("Ideia guardada em «" + project.item.name + "».", ["study_ideas"]);
}

async function adicionarTarefaFoco(args) {
  var text = String(args.texto || "").trim();
  if (!text) return fail("Falta o texto da tarefa de estudo.");
  var project = await resolveFocusProject(args.projeto);
  if (project.error) return fail(project.error);
  pauseCloudPull(12000, "focus_tasks");
  var tasks = await focusStore.loadTasks();
  var row = focusStore.newTask(text, project.item.id);
  await focusStore.saveTasks([row].concat(tasks || []));
  return done("Tarefa de estudo «" + text + "» em «" + project.item.name + "».", ["focus_tasks"]);
}

async function concluirTarefaFoco(args) {
  var project = await resolveFocusProject(args.projeto);
  if (project.error) return fail(project.error);
  pauseCloudPull(12000, "focus_tasks");
  var tasks = await focusStore.loadTasks();
  var pool = (tasks || []).filter(function(task) { return task.project_id === project.item.id; });
  var picked = pickOne(pool.length ? pool : tasks, args.consulta, function(task) { return task.text; }, "tarefa de estudo");
  if (picked.error) return fail(picked.error);
  var markDone = args.feita === false ? false : true;
  var next = (tasks || []).map(function(task) {
    return task.id === picked.item.id ? Object.assign({}, task, { done: markDone, updated: Date.now() }) : task;
  });
  await focusStore.saveTasks(next);
  return done((markDone ? "Concluí" : "Reabri") + " «" + picked.item.text + "».", ["focus_tasks"]);
}

async function somarMinutos(args) {
  var minutes = Math.round(Number(args.minutos) || 0);
  if (minutes <= 0) return fail("Diz os minutos.");
  var project = await resolveFocusProject(args.projeto);
  if (project.error) return fail(project.error);
  var day = dayOf(args.dia, todayIso()) || todayIso();
  pauseCloudPull(12000, "study_metrics");
  var metrics = await focusStore.loadMetrics();
  var next = focusStore.addMinutesToDay(metrics, project.item.id, day, minutes);
  await focusStore.saveMetrics(next);
  return done("Somei " + minutes + " min a «" + project.item.name + "».", ["study_metrics"]);
}

async function synapseList() {
  pauseCloudPull(12000, "synapse_projects");
  return synapseStore.loadProjects();
}

async function criarProjeto(args) {
  var name = String(args.nome || "").trim();
  if (!name) return fail("Falta o nome do projeto.");
  var list = await synapseList();
  var row = synapseStore.newProject(name, {
    description: args.descricao || "",
    color: normColor(args.cor) || "#E6E6E9",
  });
  await synapseStore.saveProjects([row].concat(list || []));
  return done("Criei o projeto «" + name + "».", ["synapse_projects"], { navigate: "/projects/" + row.id });
}

async function renomearProjeto(args) {
  var list = await synapseList();
  var picked = pickOne(list, args.consulta, function(project) { return project.name; }, "projeto");
  if (picked.error) return fail(picked.error);
  var name = String(args.nome || "").trim();
  var next = list.map(function(project) {
    if (project.id !== picked.item.id) return project;
    return Object.assign({}, project, {
      name: name || project.name,
      description: args.descricao != null && String(args.descricao).trim() !== "" ? String(args.descricao) : project.description,
      updated: Date.now(),
    });
  });
  await synapseStore.saveProjects(next);
  return done("Atualizei o projeto «" + (name || picked.item.name) + "».", ["synapse_projects"]);
}

async function apagarProjeto(args) {
  var list = await synapseList();
  var picked = pickOne(list, args.consulta, function(project) { return project.name; }, "projeto");
  if (picked.error) return fail(picked.error);
  await synapseStore.deleteProject(picked.item.id, list);
  return done("Apaguei o projeto «" + picked.item.name + "».", ["synapse_projects"]);
}

async function ativarModulo(args) {
  var moduleId = PROJECT_MODULES[fold(args.modulo)] || "";
  if (!moduleId) return fail("Módulo desconhecido. Usa documentos, investimentos, notas, metas, inventário ou loja.");
  var list = await synapseList();
  var picked = pickOne(list, args.projeto, function(project) { return project.name; }, "projeto");
  if (picked.error) return fail(picked.error);
  var on = args.ativo === false ? false : true;
  var next = list.map(function(project) {
    if (project.id !== picked.item.id) return project;
    var modules = Object.assign({}, project.modules || {});
    modules[moduleId] = on;
    return Object.assign({}, project, { modules: modules, updated: Date.now() });
  });
  await synapseStore.saveProjects(next);
  return done((on ? "Ativei" : "Desliguei") + " o módulo no projeto «" + picked.item.name + "».", ["synapse_projects"]);
}

async function projectByName(name) {
  var list = await synapseStore.loadProjects();
  var picked = pickOne(list, name, function(project) { return project.name; }, "projeto");
  return picked;
}

async function resaleProject() {
  var list = await synapseStore.loadProjects() || [];
  var ranked = list.map(function(project) {
    return { project: project, score: resaleRank(project) };
  }).filter(function(row) { return row.score > 0; });
  ranked.sort(function(a, b) { return b.score - a.score; });
  if (!ranked.length) return { error: "Não encontrei o projeto de resale." };
  if (ranked.length > 1 && ranked[0].score === ranked[1].score) {
    return { error: "Martim, é o " + ranked[0].project.name + " ou o " + ranked[1].project.name + "?" };
  }
  return { item: ranked[0].project };
}

async function shopProject(name) {
  var query = fold(name);
  if (!query || /resale|resell|ressel|sapatilh|sneaker|tenis/.test(query)) return resaleProject();
  return projectByName(name);
}

async function registarInvestimento(args) {
  var project = await projectByName(args.projeto);
  if (project.error) return fail(project.error);
  var title = String(args.titulo || "").trim() || "Movimento";
  var amount = moneyOf(args.valor);
  if (!isFinite(amount) || amount < 0) return fail("Diz o valor.");
  var type = /credit|recuper|receb|volt|lucr/.test(fold(args.tipo)) ? "credit" : "debit";
  pauseCloudPull(12000, "project_investments");
  var rows = await projectModuleStore.loadInvestments(project.item.id);
  var row = projectModuleStore.newInvestment({
    title: title,
    amount: amount,
    type: type,
    day: dayOf(args.dia, todayIso()) || todayIso(),
    notes: args.notas || "",
  });
  await projectModuleStore.saveInvestments(project.item.id, [row].concat(rows || []));
  return done((type === "credit" ? "Recuperei " : "Registei ") + eur(amount) + " em «" + project.item.name + "».", ["project_investments"]);
}

async function criarMeta(args) {
  var project = await projectByName(args.projeto);
  if (project.error) return fail(project.error);
  var label = String(args.etiqueta || "").trim();
  if (!label) return fail("Falta o nome da meta.");
  pauseCloudPull(12000, "project_kpis");
  var rows = await projectModuleStore.loadKpis(project.item.id);
  var row = projectModuleStore.newKpi({
    label: label,
    target: Number(args.alvo) || 100,
    current: Number(args.atual) || 0,
    unit: args.unidade || "",
  });
  await projectModuleStore.saveKpis(project.item.id, [row].concat(rows || []));
  return done("Meta «" + label + "» criada em «" + project.item.name + "».", ["project_kpis"]);
}

async function atualizarMeta(args) {
  var project = await projectByName(args.projeto);
  if (project.error) return fail(project.error);
  pauseCloudPull(12000, "project_kpis");
  var rows = await projectModuleStore.loadKpis(project.item.id);
  var picked = pickOne(rows, args.consulta, function(row) { return row.label; }, "meta");
  if (picked.error) return fail(picked.error);
  var next = rows.map(function(row) {
    if (row.id !== picked.item.id) return row;
    return Object.assign({}, row, {
      current: args.atual != null && args.atual !== "" ? Number(args.atual) || 0 : row.current,
      target: args.alvo != null && args.alvo !== "" ? Number(args.alvo) || row.target : row.target,
      updated: Date.now(),
    });
  });
  await projectModuleStore.saveKpis(project.item.id, next);
  return done("Atualizei a meta «" + picked.item.label + "».", ["project_kpis"]);
}

function inventoryState(raw) {
  var text = fold(raw);
  if (/compr|acquired|tenho|cheg/.test(text)) return "acquired";
  if (/gast|deplet|acab/.test(text)) return "depleted";
  return "missing";
}

async function adicionarInventario(args) {
  var project = await projectByName(args.projeto);
  if (project.error) return fail(project.error);
  var name = String(args.nome || "").trim();
  if (!name) return fail("Falta o nome do componente.");
  pauseCloudPull(12000, "project_inventory");
  var rows = await projectModuleStore.loadInventory(project.item.id);
  var row = projectModuleStore.newInventoryItem({
    name: name,
    quantity: Number(args.quantidade) || 1,
    status: inventoryState(args.estado),
    unitCost: moneyOf(args.custo) || 0,
    category: /capital/.test(fold(args.categoria)) ? "capital" : "circulating",
    notes: args.notas || "",
  });
  await projectModuleStore.saveInventory(project.item.id, [row].concat(rows || []));
  return done("«" + name + "» entrou no inventário de «" + project.item.name + "».", ["project_inventory"]);
}

async function anotarProjeto(args) {
  var project = await projectByName(args.projeto);
  if (project.error) return fail(project.error);
  var text = String(args.texto || "").trim();
  if (!text) return fail("Falta o texto.");
  var notes = await projectModuleStore.loadNotes(project.item.id);
  var body = ((notes && notes.body) || "").trim();
  var stamp = lisbonNow().label;
  body = body ? body + "\n\n" + stamp + " — " + text : text;
  await projectModuleStore.saveNotes(project.item.id, { body: body });
  return done("Nota acrescentada a «" + project.item.name + "».", ["project_notes"]);
}

async function withStock(projectId, mutator) {
  pauseCloudPull(12000, "project_stock");
  var data = await projectModuleStore.loadStock(projectId);
  var result = await mutator(data || { items: [], apontamentos: [], next_id: 1 });
  if (result && result.error) return fail(result.error);
  await projectModuleStore.saveStock(projectId, data);
  return done(result.message, ["project_stock"]);
}

async function adicionarArtigo(args) {
  var project = await projectByName(args.projeto);
  if (project.error) return fail(project.error);
  var name = String(args.nome || "").trim();
  if (!name) return fail("Falta o nome do artigo.");
  var buy = moneyOf(args.compra);
  return withStock(project.item.id, async function(data) {
    var id = Number(data.next_id) || 1;
    data.next_id = id + 1;
    data.items = (data.items || []).concat([{
      id: id,
      nome: name,
      compra: isFinite(buy) ? buy : 0,
      venda: 0,
      venda_esperada: isFinite(moneyOf(args.venda_esperada)) ? moneyOf(args.venda_esperada) : null,
      custo_adicional: 0,
      status: "Disponível",
      data_compra: dayOf(args.dia, todayIso()) || todayIso(),
      data_venda: null,
    }]);
    return { message: "«" + name + "» entrou na loja de «" + project.item.name + "»." };
  });
}

async function venderArtigo(args) {
  var project = await projectByName(args.projeto);
  if (project.error) return fail(project.error);
  var price = moneyOf(args.venda);
  if (!isFinite(price) || price < 0) return fail("Diz o preço de venda.");
  return withStock(project.item.id, async function(data) {
    var available = (data.items || []).filter(function(item) { return item.status !== "Vendido"; });
    var picked = pickOne(available.length ? available : data.items, args.consulta, function(item) { return item.nome; }, "artigo");
    if (picked.error) return { error: picked.error };
    data.items = (data.items || []).map(function(item) {
      if (Number(item.id) !== Number(picked.item.id)) return item;
      return Object.assign({}, item, {
        status: "Vendido",
        venda: price,
        data_venda: dayOf(args.dia, todayIso()) || todayIso(),
      });
    });
    return { message: "Vendi «" + picked.item.nome + "» por " + eur(price) + "." };
  });
}

async function apontarLoja(args) {
  var project = await projectByName(args.projeto);
  if (project.error) return fail(project.error);
  var title = String(args.titulo || "").trim();
  if (!title) return fail("Falta a descrição do apontamento.");
  var amount = moneyOf(args.valor);
  return withStock(project.item.id, async function(data) {
    data.apontamentos = [{
      id: uid("ap"),
      titulo: title,
      valor: isFinite(amount) ? amount : 0,
      dia: dayOf(args.dia, todayIso()) || todayIso(),
      created: Date.now(),
    }].concat(data.apontamentos || []);
    return { message: "Apontamento «" + title + "» na loja de «" + project.item.name + "»." };
  });
}

async function marcarChegada(args) {
  var project = await shopProject(args.projeto || "resale");
  if (project.error) return fail(project.error);
  var query = String(args.consulta || "").trim();
  if (!query) return fail("Martim, qual é o modelo que chegou?");
  return withStock(project.item.id, async function(data) {
    var items = data.items || [];
    var match = fuzzyNameMatch(items, query, function(item) { return item.nome || ""; });
    if (!match.item) return { error: "Não encontrei esse modelo na loja. Diz o nome outra vez." };
    if (match.ambiguous) {
      var names = match.options.map(function(item) { return item.nome; });
      return { error: "Martim, é " + names.join(" ou ") + "?" };
    }
    data.items = items.map(function(item) {
      if (Number(item.id) !== Number(match.item.id)) return item;
      return Object.assign({}, item, { chegou: true, chegou_em: Date.now() });
    });
    return { message: "Marquei «" + match.item.nome + "» como chegado." };
  });
}

async function resumoLoja(args) {
  var project = await shopProject(args.projeto || "resale");
  if (project.error) return fail(project.error);
  var data = await projectModuleStore.loadStock(project.item.id);
  var stats = projectModuleStore.stockStats(data || {});
  var line = "No " + project.item.name + ", o lucro é " + eur(stats.lucroTotal) + ". Vendeste " + stats.vendidos + " e faturaste " + eur(stats.totalFaturado) + ".";
  return done(line, [], { navigate: "/projects/" + project.item.id + "/stock", speech: line });
}

async function renomearGrupoWishlist(args) {
  var name = String(args.nome || "").trim();
  if (!name) return fail("Falta o nome novo.");
  var groups = await wishlistStore.loadGroups();
  var picked = pickOne(groups, args.consulta, function(group) { return group.name; }, "grupo");
  if (picked.error) return fail(picked.error);
  var next = groups.map(function(group) {
    return group.id === picked.item.id ? Object.assign({}, group, { name: name, updated: Date.now() }) : group;
  });
  await wishlistStore.saveGroups(next);
  return done("O grupo passou a chamar-se «" + name + "».", ["wishlist_groups"]);
}

async function apagarGrupoWishlist(args) {
  var groups = await wishlistStore.loadGroups();
  if ((groups || []).length <= 1) return fail("Não apago o único grupo da wishlist.");
  var picked = pickOne(groups, args.consulta, function(group) { return group.name; }, "grupo");
  if (picked.error) return fail(picked.error);
  var fallback = groups.find(function(group) { return group.id !== picked.item.id; });
  var items = await wishlistStore.loadItems();
  var nextItems = (items || []).map(function(item) {
    return item.group_id === picked.item.id
      ? Object.assign({}, item, { group_id: fallback ? fallback.id : null, updated: Date.now() })
      : item;
  });
  var next = groups.filter(function(group) { return group.id !== picked.item.id; });
  await wishlistStore.deleteGroup(picked.item.id);
  await wishlistStore.saveGroups(next);
  await wishlistStore.saveItems(nextItems);
  return done("Apaguei o grupo «" + picked.item.name + "». Os desejos ficaram em «" + (fallback ? fallback.name : "nenhum") + "».", ["wishlist_groups", "wishlist_items"]);
}

async function editarProjetoFoco(args) {
  var projects = await focusStore.loadProjects();
  var picked = pickOne(projects, args.projeto, function(project) { return project.name; }, "projeto de foco");
  if (picked.error) return fail(picked.error);
  var patch = {};
  if (args.nome) patch.name = String(args.nome).trim();
  if (args.meta_horas != null && args.meta_horas !== "") patch.goal_hours = Number(args.meta_horas) || 0;
  if (args.prazo) patch.deadline = dayOf(args.prazo, "") || "";
  if (!Object.keys(patch).length) return fail("Diz o que queres mudar no projeto de foco.");
  var next = projects.map(function(project) {
    return project.id === picked.item.id ? Object.assign({}, project, patch) : project;
  });
  await focusStore.saveProjects(next);
  return done("Atualizei o foco «" + (patch.name || picked.item.name) + "».", ["focus_projects"]);
}

async function apagarProjetoFoco(args) {
  var projects = await focusStore.loadProjects();
  var picked = pickOne(projects, args.projeto, function(project) { return project.name; }, "projeto de foco");
  if (picked.error) return fail(picked.error);
  var ideas = await focusStore.loadIdeas();
  var metrics = await focusStore.loadMetrics();
  var tasks = await focusStore.loadTasks();
  await focusStore.deleteProjectFull(picked.item.id, projects, ideas, metrics, tasks);
  return done("Apaguei o foco «" + picked.item.name + "».", ["focus_projects", "study_ideas", "study_metrics", "focus_tasks"]);
}

async function apagarIdeia(args) {
  var ideas = await focusStore.loadIdeas();
  var pool = (ideas || []).filter(function(idea) { return idea.kind !== "review"; });
  if (args.projeto) {
    var project = await resolveFocusProject(args.projeto);
    if (project.error) return fail(project.error);
    pool = pool.filter(function(idea) { return idea.project_id === project.item.id; });
  }
  var picked = pickOne(pool, args.consulta, function(idea) { return idea.content; }, "ideia");
  if (picked.error) return fail(picked.error);
  await focusStore.deleteIdea(ideas, picked.item.id);
  return done("Apaguei a ideia.", ["study_ideas"]);
}

async function apagarTarefaFoco(args) {
  var tasks = await focusStore.loadTasks();
  var pool = tasks || [];
  if (args.projeto) {
    var project = await resolveFocusProject(args.projeto);
    if (project.error) return fail(project.error);
    pool = pool.filter(function(task) { return task.project_id === project.item.id; });
  }
  var picked = pickOne(pool, args.consulta, function(task) { return task.text || ""; }, "tarefa de estudo");
  if (picked.error) return fail(picked.error);
  await focusStore.deleteTask(tasks, picked.item.id);
  return done("Apaguei a tarefa de estudo.", ["focus_tasks"]);
}

async function apagarInvestimento(args) {
  var project = await projectByName(args.projeto);
  if (project.error) return fail(project.error);
  pauseCloudPull(12000, "project_investments");
  var rows = await projectModuleStore.loadInvestments(project.item.id);
  var picked = pickOne(rows, args.consulta, function(row) { return row.title; }, "movimento");
  if (picked.error) return fail(picked.error);
  await projectModuleStore.saveInvestments(project.item.id, rows.filter(function(row) { return row.id !== picked.item.id; }));
  return done("Apaguei «" + picked.item.title + "» do projeto «" + project.item.name + "».", ["project_investments"]);
}

async function apagarMeta(args) {
  var project = await projectByName(args.projeto);
  if (project.error) return fail(project.error);
  pauseCloudPull(12000, "project_kpis");
  var rows = await projectModuleStore.loadKpis(project.item.id);
  var picked = pickOne(rows, args.consulta, function(row) { return row.label; }, "meta");
  if (picked.error) return fail(picked.error);
  await projectModuleStore.saveKpis(project.item.id, rows.filter(function(row) { return row.id !== picked.item.id; }));
  return done("Apaguei a meta «" + picked.item.label + "».", ["project_kpis"]);
}

async function atualizarInventario(args) {
  var project = await projectByName(args.projeto);
  if (project.error) return fail(project.error);
  pauseCloudPull(12000, "project_inventory");
  var rows = await projectModuleStore.loadInventory(project.item.id);
  var picked = pickOne(rows, args.consulta, function(row) { return row.name; }, "componente");
  if (picked.error) return fail(picked.error);
  var patch = {};
  if (args.quantidade != null && args.quantidade !== "") patch.quantity = Number(args.quantidade) || 0;
  if (args.estado) patch.status = inventoryState(args.estado);
  if (args.custo != null && args.custo !== "") patch.unitCost = moneyOf(args.custo) || 0;
  if (!Object.keys(patch).length) return fail("Diz a quantidade, o estado ou o custo.");
  var next = rows.map(function(row) {
    return row.id === picked.item.id ? Object.assign({}, row, patch) : row;
  });
  await projectModuleStore.saveInventory(project.item.id, next);
  return done("Atualizei «" + picked.item.name + "» no inventário.", ["project_inventory"]);
}

async function apagarInventario(args) {
  var project = await projectByName(args.projeto);
  if (project.error) return fail(project.error);
  pauseCloudPull(12000, "project_inventory");
  var rows = await projectModuleStore.loadInventory(project.item.id);
  var picked = pickOne(rows, args.consulta, function(row) { return row.name; }, "componente");
  if (picked.error) return fail(picked.error);
  await projectModuleStore.saveInventory(project.item.id, rows.filter(function(row) { return row.id !== picked.item.id; }));
  return done("Tirei «" + picked.item.name + "» do inventário.", ["project_inventory"]);
}

async function editarArtigo(args) {
  var project = await projectByName(args.projeto);
  if (project.error) return fail(project.error);
  return withStock(project.item.id, async function(data) {
    var picked = pickOne(data.items || [], args.consulta, function(item) { return item.nome; }, "artigo");
    if (picked.error) return { error: picked.error };
    data.items = (data.items || []).map(function(item) {
      if (Number(item.id) !== Number(picked.item.id)) return item;
      var next = Object.assign({}, item);
      if (args.nome) next.nome = String(args.nome).trim();
      if (args.compra != null && args.compra !== "") next.compra = moneyOf(args.compra) || 0;
      if (args.venda_esperada != null && args.venda_esperada !== "") next.venda_esperada = moneyOf(args.venda_esperada) || null;
      return next;
    });
    return { message: "Atualizei «" + (args.nome || picked.item.nome) + "» na loja." };
  });
}

async function apagarArtigo(args) {
  var project = await projectByName(args.projeto);
  if (project.error) return fail(project.error);
  return withStock(project.item.id, async function(data) {
    var picked = pickOne(data.items || [], args.consulta, function(item) { return item.nome; }, "artigo");
    if (picked.error) return { error: picked.error };
    data.items = (data.items || []).filter(function(item) { return Number(item.id) !== Number(picked.item.id); });
    data.deleted_ids = (data.deleted_ids || []).concat([Number(picked.item.id)]);
    return { message: "Tirei «" + picked.item.nome + "» da loja." };
  });
}

async function apagarApontamento(args) {
  var project = await projectByName(args.projeto);
  if (project.error) return fail(project.error);
  return withStock(project.item.id, async function(data) {
    var picked = pickOne(data.apontamentos || [], args.consulta, function(item) { return item.titulo; }, "apontamento");
    if (picked.error) return { error: picked.error };
    data.apontamentos = (data.apontamentos || []).filter(function(item) { return item.id !== picked.item.id; });
    return { message: "Apaguei o apontamento «" + picked.item.titulo + "»." };
  });
}

var SINAPSE_COLORS = ["#E6E6E9", "#8FB39B", "#C4A57C", "#C89191", "#8FA4C4"];

function descendNodes(nodes, id) {
  var all = [id];
  (nodes || []).filter(function(node) { return node.parentId === id; }).forEach(function(child) {
    all = all.concat(descendNodes(nodes, child.id));
  });
  return all;
}

async function withGraph(projectName, mutator) {
  var project = await projectByName(projectName);
  if (project.error) return fail(project.error);
  var data = await synapseStore.loadProjectData(project.item.id);
  data = data || { nodes: [], conns: [], collapsed: [] };
  data.nodes = data.nodes || [];
  data.conns = data.conns || [];
  var result = await mutator(data, project.item);
  if (result && result.error) return fail(result.error);
  await synapseStore.saveProjectData(project.item.id, data);
  return done(result.message, ["synapse_nodes"]);
}

async function criarSinapse(args) {
  var name = String(args.nome || "").trim();
  if (!name) return fail("Falta o nome da sinapse.");
  return withGraph(args.projeto, async function(data) {
    var parent = null;
    if (args.pai) {
      var picked = pickOne(data.nodes, args.pai, function(node) { return node.label; }, "sinapse");
      if (picked.error) return { error: picked.error };
      parent = picked.item;
    }
    var id = uid("n");
    data.nodes = data.nodes.concat([{
      id: id,
      label: name,
      x: parent ? parent.x + 160 : 120 + data.nodes.length * 28,
      y: parent ? parent.y + 90 : 120,
      color: parent && parent.parentId ? parent.color : SINAPSE_COLORS[data.nodes.length % SINAPSE_COLORS.length],
      isChild: !!parent,
      parentId: parent ? parent.id : null,
      notes: "",
      files: [],
      links: [],
      folders: [],
      pinned: [],
    }]);
    if (parent) data.conns = data.conns.concat([{ from: parent.id, to: id }]);
    return { message: "Criei a sinapse «" + name + "»." };
  });
}

async function renomearSinapse(args) {
  var name = String(args.nome || "").trim();
  if (!name) return fail("Falta o nome novo.");
  return withGraph(args.projeto, async function(data) {
    var picked = pickOne(data.nodes, args.consulta, function(node) { return node.label; }, "sinapse");
    if (picked.error) return { error: picked.error };
    data.nodes = data.nodes.map(function(node) {
      return node.id === picked.item.id ? Object.assign({}, node, { label: name }) : node;
    });
    return { message: "A sinapse passou a chamar-se «" + name + "»." };
  });
}

async function apagarSinapse(args) {
  return withGraph(args.projeto, async function(data) {
    var picked = pickOne(data.nodes, args.consulta, function(node) { return node.label; }, "sinapse");
    if (picked.error) return { error: picked.error };
    var gone = descendNodes(data.nodes, picked.item.id);
    data.nodes = data.nodes.filter(function(node) { return gone.indexOf(node.id) < 0; });
    data.conns = data.conns.filter(function(conn) { return gone.indexOf(conn.from) < 0 && gone.indexOf(conn.to) < 0; });
    return { message: "Apaguei a sinapse «" + (picked.item.label || "sem nome") + "»." };
  });
}

async function ligarSinapses(args, remove) {
  return withGraph(args.projeto, async function(data) {
    var from = pickOne(data.nodes, args.de, function(node) { return node.label; }, "sinapse");
    if (from.error) return { error: from.error };
    var to = pickOne(data.nodes, args.para, function(node) { return node.label; }, "sinapse");
    if (to.error) return { error: to.error };
    var exists = (data.conns || []).some(function(conn) {
      return (conn.from === from.item.id && conn.to === to.item.id) || (conn.from === to.item.id && conn.to === from.item.id);
    });
    if (remove) {
      if (!exists) return { error: "Essas sinapses não estão ligadas." };
      data.conns = data.conns.filter(function(conn) {
        var pair = (conn.from === from.item.id && conn.to === to.item.id) || (conn.from === to.item.id && conn.to === from.item.id);
        return !pair;
      });
      return { message: "Desliguei «" + from.item.label + "» de «" + to.item.label + "»." };
    }
    if (!exists) data.conns = data.conns.concat([{ from: from.item.id, to: to.item.id }]);
    return { message: "Liguei «" + from.item.label + "» a «" + to.item.label + "»." };
  });
}

async function pedirVinted(args) {
  var raw = fold(args.acao).replace(/\s+/g, " ");
  var dashed = raw.replace(/ /g, "-");
  var action = VINTED_ALIAS[raw] || (VINTED_ALIAS[dashed] ? VINTED_ALIAS[dashed] : dashed);
  var allowed = {
    atualizar: true,
    "sync-anuncios": true,
    "reler-historico": true,
    "publicar-rascunhos": true,
    "analise-conta": true,
    analytics: true,
    mesa: true,
    "dar-lida": true,
    "modo-vendedor": true,
    "auto-envio": true,
    "msg-auto": true,
    "fixar-modo": true,
    "fixar-min": true,
    "modo-escuro": true,
    compra: true,
    "limpar-cache": true,
  };
  if (!allowed[action]) return fail("Não conheço essa ação da Vinted.");
  var payload = { acao: action };
  if (args.ligado != null) payload.ligado = !!args.ligado;
  if (args.texto) payload.texto = String(args.texto);
  if (action === "modo-vendedor" || action === "auto-envio" || action === "fixar-modo" || action === "fixar-min" || action === "modo-escuro" || action === "compra") {
    payload.ligado = args.ligado == null ? true : !!args.ligado;
    if (action === "compra") payload.ativo = payload.ligado;
  }
  await vintedStore.pedirComando("acao", payload);
  return done("Pedido enviado à Vinted: " + action + ".", ["vinted_comandos"]);
}

async function irPara(args) {
  var key = fold(args.destino);
  var path = DESTINATIONS[key];
  if (!path) return fail("Não conheço o destino «" + clip(args.destino, 40) + "».");
  return done("A abrir.", [], { navigate: path });
}

function projectHay(project) {
  return [project && project.name, project && project.description].filter(Boolean).join(" ");
}

function resaleRank(project) {
  var text = fold(projectHay(project));
  var score = 0;
  if (/resale|resell|ressel|ressell/.test(text)) score += 4;
  if (/sapatilh|sneaker|tenis/.test(text)) score += 4;
  if (project && project.modules && project.modules.stock) score += 1;
  return score;
}

async function abrirProjeto(args) {
  var list = await synapseStore.loadProjects() || [];
  var query = fold(args.projeto);
  if (/resale|resell|ressel|sapatilh|sneaker|tenis/.test(query)) {
    var ranked = list.map(function(project) {
      return { project: project, score: resaleRank(project) };
    }).filter(function(row) { return row.score > 0; });
    ranked.sort(function(a, b) { return b.score - a.score; });
    if (ranked.length && (ranked.length === 1 || ranked[0].score > ranked[1].score)) {
      var chosen = ranked[0].project;
      var tail = chosen.modules && chosen.modules.stock ? "/stock" : "";
      return done("A abrir «" + chosen.name + "».", [], { navigate: "/projects/" + chosen.id + tail });
    }
  }
  var picked = pickOne(list, args.projeto, projectHay, "projeto");
  if (picked.error) return fail(picked.error);
  var stock = picked.item.modules && picked.item.modules.stock ? "/stock" : "";
  return done("A abrir «" + picked.item.name + "».", [], { navigate: "/projects/" + picked.item.id + stock });
}

async function mostrarModulo(args) {
  var id = HUB_MODULES[fold(args.modulo)];
  if (!id) return fail("Não conheço esse módulo.");
  var hidden = loadHidden();
  var visible = args.visivel !== false;
  var next = hidden.filter(function(item) { return item !== id; });
  if (!visible) next.push(id);
  saveHidden(next);
  return done((visible ? "O módulo fica visível" : "Escondi o módulo") + " no hub.", []);
}

async function safeList(loader) {
  try { return await loader(); } catch (e) { return []; }
}

async function oQueTenhoHoje(args) {
  var source = args || {};
  var period = fold(source.periodo);
  var dayName = fold(source.dia);
  var today = todayIso();
  var week = /semana/.test(period) || /semana/.test(dayName);
  var focus = !week && source.dia ? (resolveDay(source.dia, today) || today) : today;
  var scope = week ? "semana" : "dia";
  var tasks = await safeList(function() { return tasksStore.loadTasksLocal(); });
  var events = [];
  try { events = flatEvents(await calendarStore.loadEvents()); } catch (e) {}
  var report = buildBrief(tasks, events, today, scope, focus);
  try {
    sessionStorage.setItem("sinapse-voice-report", JSON.stringify(report));
    window.dispatchEvent(new Event("sinapse-voice-report"));
  } catch (e) {}
  var toast = report.scope === "semana" ? "Abri a semana." : "Abri esse dia.";
  return done(toast, [], { navigate: "/relatorio", speech: report.spoken });
}

export async function loadFlatEvents() {
  return flatEvents(await calendarStore.loadEvents());
}

async function dayData() {
  var tasks = await safeList(function() { return tasksStore.loadTasksLocal(); });
  var events = [];
  try { events = await loadFlatEvents(); } catch (e) {}
  return { tasks: tasks, events: events, now: lisbonNow() };
}

async function bomDia() {
  var data = await dayData();
  var line = dayGlance(data.tasks, data.events, data.now.iso, data.now.time);
  return done(line.split(". ")[0] + ".", [], { speech: line });
}

async function aSeguir() {
  var data = await dayData();
  var events = data.events;
  try { events = flatEvents(carryOver(await calendarStore.loadEvents())); } catch { /* fica sem a noite anterior */ }
  var line = nextUp(data.tasks, events, data.now.iso, data.now.time);
  return done(line, [], { speech: line });
}

function horas(args) {
  var now = lisbonNow();
  var date = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", weekday: "long", day: "numeric", month: "long" }).format(new Date());
  if (args && args.data) return done("Hoje é " + date + ".", [], { speech: "Hoje é " + date + "." });
  return done("São " + now.time + ".", [], { speech: "São " + spokenClock(now.time) + ", " + date + "." });
}

function lembrar(args) {
  var text = String(args.texto || "").trim();
  if (!text) return perguntar({ pergunta: "Martim, lembro-te de quê?" });
  var nowMs = Date.now();
  var at = reminderAt(args, nowMs);
  if (!isFinite(at)) return perguntar({ pergunta: "Martim, a que horas te lembro?" });
  if (at <= nowMs) return fail("Essa hora já passou.");
  var item = addReminder(text, at, nowMs);
  var line = "Combinado. " + cap(reminderWhen(item.at, nowMs)) + " lembro-te de " + item.text + ".";
  return done(line, [], { speech: line });
}

function cap(text) {
  var value = String(text || "");
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : "";
}

function listarLembretes() {
  var list = loadReminders();
  if (!list.length) return done("Não tens lembretes marcados.", []);
  var nowMs = Date.now();
  var lines = list.slice(0, 6).map(function(item) { return reminderWhen(item.at, nowMs) + ", " + item.text; });
  var more = list.length > 6 ? " E mais " + (list.length - 6) + "." : "";
  var head = list.length === 1 ? "Tens um lembrete: " : "Tens " + list.length + " lembretes: ";
  return done(head + lines.join("; ") + "." + more, []);
}

function cancelarLembrete(args) {
  var list = loadReminders();
  if (!list.length) return done("Não tens lembretes marcados.", []);
  var query = String(args.consulta || "").trim();
  if (!query || /^(todos|tudo|todos os lembretes|os lembretes)$/.test(fold(query))) {
    if (!query && list.length > 1) return perguntar({ pergunta: "Martim, qual dos lembretes cancelo?" });
    saveReminders(query ? [] : list.slice(1));
    return done(query ? "Cancelei os lembretes todos." : "Cancelei o lembrete «" + list[0].text + "».", []);
  }
  var picked = pickOne(list, query, function(item) { return item.text; }, "lembrete");
  if (picked.error) return fail(picked.error);
  saveReminders(list.filter(function(item) { return item.id !== picked.item.id; }));
  return done("Cancelei o lembrete «" + picked.item.text + "».", []);
}

function avisosAgenda(args) {
  var on = args.ligado !== false && !/^(false|nao|desliga)/.test(fold(args.ligado));
  setAlertsOn(on);
  return done(on ? "Ligado. Aviso-te " + ALERT_MINUTES + " minutos antes de cada evento." : "Desliguei os avisos da agenda.", []);
}

function velocidadeVoz(args) {
  var asked = fold(args.mudanca);
  var change = /normal|habitual/.test(asked) ? "normal" : /menos|devagar|lento|abranda/.test(asked) ? "menos" : "mais";
  var current = voiceSpeed();
  var next = saveVoiceSpeed(nextSpeed(current, change));
  if (next === current) {
    var edge = change === "normal" ? "Já estou na velocidade normal." : next >= SPEED_MAX ? "Já estou no mais rápido que consigo." : next <= SPEED_MIN ? "Já estou no mais devagar que consigo." : "Já estou a essa velocidade.";
    return done(edge, [], { speech: edge });
  }
  return done("Velocidade da voz: " + speedLabel(next) + ".", [], { speech: "Passo a falar assim, Martim." });
}

function ouvirJarvis(args) {
  var on = args.ligado !== false && !/^(false|nao|desliga)/.test(fold(args.ligado));
  if (on && !wakeSupported()) return fail("Só consigo ficar à escuta de «Sina» no computador, com o Chrome.");
  setWakeOn(on);
  if (on) return done("Fico à escuta. Diz «Sina» e o pedido.", [], { speech: "Fico à escuta, Martim. Basta dizer Sina." });
  return done("Deixei de ouvir «Sina». Usa o 0sina.", [], { speech: "Deixei de ouvir. Quando precisares, escreve 0sina." });
}

function organizarDia(args) {
  var items = normalizePlanItems(args.itens);
  var fala = String(args.fala || "").trim();
  if (!items.length) fala = fala || "Diz-me tudo o que tens para hoje, Martim. Eu junto e organizo.";
  else if (!fala) fala = "Tenho " + countLine(countKinds(items)) + ". Meto tudo?";
  return done(fala, [], { plan: { itens: items, fala: fala }, speech: fala });
}

function aprenderPalavra(args) {
  var heard = String(args.ouvido || "").trim();
  if (args.esquecer) {
    var gone = forgetWord(heard);
    if (gone) shareWords();
    return done(gone ? "Esqueci «" + heard + "»." : "Não tinha «" + heard + "» guardado.", []);
  }
  var entry = learnWord(heard, args.certo);
  if (!entry) return fail("Diz o que eu ouvi e o que querias dizer.");
  shareWords();
  return done("Fica guardado: quando ouvir «" + entry.ouvido + "», percebo «" + entry.certo + "».", []);
}

/** Vai para a conta, para valer no computador e no telemóvel. */
function shareWords() {
  try { patchPrefs({ voiceWords: wordEntries() }); } catch { /* fica só neste aparelho até à próxima sincronização */ }
}

export function learnLearnedWord(heard, right) {
  var entry = learnWord(heard, right);
  if (entry) shareWords();
  return entry;
}

export function forgetLearnedWord(heard) {
  var gone = forgetWord(heard, true);
  if (gone) shareWords();
  return gone;
}

function countKinds(items) {
  var counts = {};
  (items || []).forEach(function(item) { counts[item.tipo] = (counts[item.tipo] || 0) + 1; });
  return counts;
}

function planText(value) {
  return String(value || "").replace(/;/g, ",").replace(/\|/g, " ").replace(/\s+/g, " ").trim();
}

/** Lembrete sem hora não toca; fica como tarefa de hoje para não se perder. */
function planKind(item) {
  return item.tipo === "lembrete" && !item.hora && !item.minutos ? "tarefa" : item.tipo;
}

async function planItem(item) {
  if (item.tipo === "lembrete" && planKind(item) === "lembrete") {
    return lembrar({ texto: item.titulo, minutos: item.minutos || undefined, hora: item.hora || undefined, dia: item.dia || undefined });
  }
  if (item.tipo === "lembrete") return criarTarefa({ titulo: item.titulo, coluna: "today", notas: item.detalhe });
  if (item.tipo === "evento") {
    return criarEvento({ titulo: item.titulo, dia: item.dia || todayIso(), hora: item.hora || undefined, dia_todo: !item.hora, notas: item.detalhe });
  }
  if (item.tipo === "nota") {
    var title = planText(item.titulo);
    return criarNota({ blocos: "titulo: " + title + "; texto: " + (planText(item.detalhe) || title), espaco: item.caderno || "Ideias" });
  }
  var duePlan = item.prazo ? dayOf(item.prazo, "") || null : null;
  var colPlan = item.coluna || (item.tipo === "mensagem" ? "today" : "inbox");
  colPlan = columnForDue(colPlan, duePlan, todayIso());
  return criarTarefa({
    titulo: item.titulo,
    coluna: colPlan,
    prazo: item.prazo || undefined,
    notas: item.detalhe,
  });
}

/** Grava o que ficou escolhido no menu; o que falhar é dito no fim, sem parar o resto. */
export async function commitPlan(items) {
  var picked = (items || []).filter(function(item) { return item && item.on !== false; });
  if (!picked.length) return fail("Não havia nada escolhido.");
  var counts = {};
  var problems = [];
  var i;
  for (i = 0; i < picked.length; i++) {
    var item = picked[i];
    var result;
    try { result = await planItem(item); } catch (error) {
      result = fail(error && error.message ? error.message : "falhou");
    }
    var kind = planKind(item);
    if (result && result.ok && !result.ask) counts[kind] = (counts[kind] || 0) + 1;
    else problems.push("«" + item.titulo + "»" + (result && result.ask ? ", falta a hora" : ""));
  }
  var made = countLine(counts);
  var line = made ? "Feito. Criei " + made + "." : "Não consegui criar nada.";
  if (problems.length) line += " Ficou por fazer " + problems.join(", ") + ".";
  return { ok: !!made, message: line, speech: line };
}

async function procurar(args) {
  var query = String(args.texto || "").trim();
  if (!query) return fail("Diz o que queres procurar.");
  var hits = [];
  function add(kind, label) {
    if (hits.length >= 8) return;
    if (scoreMatch(query, label) >= 40) hits.push(kind + ": " + clip(label, 80));
  }
  (await safeList(function() { return tasksStore.loadTasksLocal(); })).forEach(function(task) { add("Tarefa", task.title); });
  try { flatEvents(await calendarStore.loadEvents()).forEach(function(ev) { add("Evento", ev.title); }); } catch (e) {}
  (await safeList(function() { return wishlistStore.loadItemsLocal(); })).forEach(function(item) { add("Desejo", item.title); });
  (await safeList(function() { return synapseStore.loadProjects(); })).forEach(function(project) { add("Projeto", project.name); });
  (await safeList(function() { return journalStore.loadBlocksLocal(); })).forEach(function(block) { add("Nota", stripHtml(block.content)); });
  if (!hits.length) return done("Não encontrei «" + clip(query, 60) + "».", []);
  return done(hits.join(". ") + ".", []);
}

var HANDLERS = {
  criar_tarefa: criarTarefa,
  concluir_tarefa: concluirTarefa,
  reabrir_tarefa: reabrirTarefa,
  mover_tarefa: moverTarefa,
  editar_tarefa: editarTarefa,
  apagar_tarefa: apagarTarefa,
  limpar_tarefas: limparTarefas,
  concluir_lista: concluirLista,
  adicionar_subtarefa: adicionarSubtarefa,
  concluir_subtarefa: concluirSubtarefa,
  renomear_subtarefa: renomearSubtarefa,
  apagar_subtarefa: apagarSubtarefa,
  listar_tarefas: listarTarefas,
  criar_evento: criarEvento,
  editar_evento: editarEvento,
  mover_evento: moverEvento,
  apagar_evento: apagarEvento,
  limpar_agenda: limparAgenda,
  copiar_eventos: copiarEventos,
  listar_agenda: listarAgenda,
  criar_desejo: criarDesejo,
  marcar_desejo_comprado: function(args) { return marcarDesejo(args, true); },
  reabrir_desejo: function(args) { return marcarDesejo(args, false); },
  editar_desejo: editarDesejo,
  apagar_desejo: apagarDesejo,
  criar_grupo_wishlist: criarGrupoWishlist,
  renomear_grupo_wishlist: renomearGrupoWishlist,
  apagar_grupo_wishlist: apagarGrupoWishlist,
  listar_wishlist: listarWishlist,
  registar_gasto: function(args) { return registarMovimento(args, "expense"); },
  registar_receita: function(args) { return registarMovimento(args, "income"); },
  editar_movimento: editarMovimento,
  apagar_movimento: apagarMovimento,
  criar_categoria_financeira: criarCategoriaFinanceira,
  resumo_financeiro: resumoFinanceiro,
  criar_nota: criarNota,
  criar_espaco_notas: criarEspacoNotas,
  renomear_espaco_notas: renomearEspacoNotas,
  apagar_nota: apagarNota,
  perguntar: perguntar,
  editar_nota: editarNota,
  apagar_espaco_notas: apagarEspacoNotas,
  ocultar_nota: ocultarNota,
  iniciar_foco: iniciarFoco,
  pausar_foco: pausarFoco,
  retomar_foco: retomarFoco,
  parar_foco: pararFoco,
  criar_projeto_foco: criarProjetoFoco,
  escolher_projeto_foco: escolherProjetoFoco,
  registar_ideia: registarIdeia,
  adicionar_tarefa_foco: adicionarTarefaFoco,
  concluir_tarefa_foco: concluirTarefaFoco,
  somar_minutos_estudo: somarMinutos,
  editar_projeto_foco: editarProjetoFoco,
  apagar_projeto_foco: apagarProjetoFoco,
  apagar_ideia: apagarIdeia,
  apagar_tarefa_foco: apagarTarefaFoco,
  criar_projeto: criarProjeto,
  renomear_projeto: renomearProjeto,
  apagar_projeto: apagarProjeto,
  ativar_modulo_projeto: ativarModulo,
  registar_investimento: registarInvestimento,
  criar_meta_projeto: criarMeta,
  atualizar_meta_projeto: atualizarMeta,
  adicionar_inventario: adicionarInventario,
  anotar_projeto: anotarProjeto,
  adicionar_artigo_loja: adicionarArtigo,
  marcar_chegada: marcarChegada,
  resumo_loja: resumoLoja,
  vender_artigo_loja: venderArtigo,
  apontar_loja: apontarLoja,
  apagar_investimento: apagarInvestimento,
  apagar_meta_projeto: apagarMeta,
  atualizar_inventario: atualizarInventario,
  apagar_inventario: apagarInventario,
  editar_artigo_loja: editarArtigo,
  apagar_artigo_loja: apagarArtigo,
  apagar_apontamento_loja: apagarApontamento,
  criar_sinapse: criarSinapse,
  renomear_sinapse: renomearSinapse,
  apagar_sinapse: apagarSinapse,
  ligar_sinapses: function(args) { return ligarSinapses(args, false); },
  desligar_sinapses: function(args) { return ligarSinapses(args, true); },
  pedir_vinted: pedirVinted,
  ir_para: irPara,
  abrir_projeto: abrirProjeto,
  mostrar_modulo: mostrarModulo,
  o_que_tenho_hoje: oQueTenhoHoje,
  procurar: procurar,
  bom_dia: bomDia,
  a_seguir: aSeguir,
  horas: horas,
  lembrar: lembrar,
  listar_lembretes: listarLembretes,
  cancelar_lembrete: cancelarLembrete,
  avisos_agenda: avisosAgenda,
  velocidade_voz: velocidadeVoz,
  ouvir_jarvis: ouvirJarvis,
  organizar_dia: organizarDia,
  aprender_palavra: aprenderPalavra,
  alterar_site: function(args) { return askSiteChange(args.pedido); },
  desfazer_alteracao_site: function() { return askSiteUndo(); },
  estado_alteracao_site: function() {
    var line = siteStatusLine();
    return { ok: true, message: line };
  },
};

function lineOf(id, title, extra) {
  return "- " + id + " | " + clip(title, 90) + (extra ? " | " + extra : "");
}

var SCREENS = {
  "": "Início",
  calendar: "Calendário",
  tasks: "Tarefas",
  journal: "Notas",
  projects: "Projetos",
  synapse: "Projetos",
  wishlist: "Wishlist",
  finance: "Financeiro",
  vinted: "Vinted",
  quick: "Registo rápido",
  focus: "Estúdio de Foco",
  relatorio: "Relatório do dia",
};

var MODULE_NAMES = { documents: "documentos", investments: "investimentos", notes: "notas", analytics: "metas", inventory: "inventário", stock: "loja" };

function screenNow(projects) {
  if (typeof window === "undefined") return "desconhecido";
  var path = String(window.location.hash || "").replace(/^#/, "").split("?")[0];
  var parts = path.split("/").filter(Boolean);
  var head = parts[0] || "";
  if (head === "projects" && parts[1]) {
    var project = (projects || []).find(function(item) { return item.id === parts[1]; });
    var name = project ? project.name : "um projeto";
    return "projeto " + name + (parts[2] ? ", " + (MODULE_NAMES[parts[2]] || parts[2]) : "");
  }
  return SCREENS[head] || head;
}

export async function buildVoiceContext() {
  var now = lisbonNow();
  var lines = [
    "Agora: " + now.label + ".",
    "Data de hoje: " + now.iso + ". Hora: " + now.time + ".",
    "Amanhã: " + addDays(now.iso, 1) + ". Ontem: " + addDays(now.iso, -1) + ".",
  ];
  var thisWeek = weekBounds(now.iso);
  var lastWeek = weekBounds(addDays(thisWeek.start, -1));
  var nextWeek = weekBounds(addDays(thisWeek.end, 1));
  lines.push("Esta semana, segunda a domingo: " + thisWeek.start + " a " + thisWeek.end + ".");
  lines.push("Semana passada: " + lastWeek.start + " a " + lastWeek.end + ".");
  lines.push("Próxima semana: " + nextWeek.start + " a " + nextWeek.end + ".");
  var loaded = await Promise.all([
    tasksStore.loadTasksLocal().catch(function() { return []; }),
    calendarStore.loadEvents().catch(function() { return {}; }),
    synapseStore.loadProjects().catch(function() { return []; }),
    focusStore.loadProjects().catch(function() { return []; }),
    wishlistStore.loadItemsLocal().catch(function() { return []; }),
    journalStore.loadSpacesLocal().catch(function() { return []; }),
    journalStore.loadBlocksLocal().catch(function() { return []; }),
    resaleStock().catch(function() { return null; }),
  ]);
  var allTasks = loaded[0] || [];
  try { lines.push("Ecrã aberto agora: " + screenNow(loaded[2] || []) + "."); } catch { /* sem este dado */ }
  try {
    var timer = focusTimer.getState();
    if (timer && timer.running) {
      var focusName = ((loaded[3] || []).find(function(project) { return project.id === timer.projectId; }) || {}).name;
      lines.push(timer.phase === "focus"
        ? "Está numa sessão de foco" + (focusName ? " no projeto " + focusName : "") + ", faltam " + Math.ceil((timer.secsLeft || 0) / 60) + " min."
        : "Está numa pausa do foco.");
    }
  } catch { /* sem este dado */ }
  try { lines.push("Agora e a seguir: " + nextUp(allTasks, flatEvents(carryOver(loaded[1])), now.iso, now.time)); } catch { /* sem este dado */ }
  try {
    var words = loadWords();
    if (words.length) lines.push("Palavras que o Martim já corrigiu (ouvido → certo): " + words.map(function(item) { return item.ouvido + " → " + item.certo; }).join("; ") + ".");
  } catch { /* sem este dado */ }
  var counts = { inbox: 0, today: 0, long: 0, done: 0, longdone: 0 };
  allTasks.forEach(function(task) {
    if (counts[task.column] != null) counts[task.column] += 1;
  });
  lines.push("Tarefas por lista: inbox " + counts.inbox + ", hoje " + counts.today + ", horizonte " + counts.long + ", concluídas " + counts.done + ", horizonte concluído " + counts.longdone + ".");
  try {
    var tasks = openTasks(allTasks);
    lines.push("Tarefas abertas (" + tasks.length + "):");
    tasks.slice(0, 40).forEach(function(task) {
      var bits = [task.column, task.priority || "med", task.due || "sem prazo"];
      var steps = (task.subtasks || []).map(function(item) {
        return (item.done ? "feito: " : "") + item.title;
      }).filter(Boolean);
      if (steps.length) bits.push("passos: " + steps.join("; "));
      lines.push(lineOf(task.id, task.title, bits.join(" | ")));
    });
    if (tasks.length > 40) lines.push("… mais " + (tasks.length - 40) + " tarefas abertas.");
  } catch (e) {}
  try {
    var tomorrow = addDays(now.iso, 1);
    var lastDay = tomorrow > thisWeek.end ? tomorrow : thisWeek.end;
    var upcoming = flatEvents(loaded[1]).filter(function(ev) {
      return ev.day_key >= now.iso && ev.day_key <= lastDay;
    }).sort(function(a, b) {
      return a.day_key < b.day_key ? -1 : a.day_key > b.day_key ? 1 : String(a.time || "").localeCompare(String(b.time || ""));
    });
    lines.push("Eventos de hoje até " + lastDay + " (" + upcoming.length + "):");
    upcoming.slice(0, 40).forEach(function(ev) {
      lines.push(lineOf(ev.id, ev.title, ev.day_key + " " + eventPhrase(ev)));
    });
  } catch (e) {}
  try {
    var projects = loaded[2] || [];
    lines.push("Projetos: " + projects.slice(0, 20).map(function(project) {
      return project.name + " (" + project.id + ")";
    }).join("; "));
  } catch (e) {}
  try {
    var focus = loaded[3] || [];
    var active = focusStore.loadActiveProjectId();
    lines.push("Projetos de foco: " + focus.slice(0, 12).map(function(project) {
      return project.name + (project.id === active ? " [ativo]" : "");
    }).join("; "));
  } catch (e) {}
  try {
    var wishes = (loaded[4] || []).filter(function(item) { return !item.purchased; });
    lines.push("Wishlist por comprar: " + wishes.slice(0, 15).map(function(item) { return item.title; }).join("; "));
  } catch (e) {}
  try {
    var spaces = loaded[5] || [];
    lines.push("Cadernos de notas: " + spaces.slice(0, 12).map(function(space) { return space.title; }).join("; "));
  } catch (e) {}
  try {
    var titles = (loaded[6] || []).filter(function(block) { return block && block.type === "title"; }).map(function(block) {
      return clip(stripHtml(block.content), 60);
    }).filter(Boolean);
    if (titles.length) lines.push("Títulos de notas: " + titles.slice(-30).join("; "));
  } catch (e) {}
  try {
    var shop = loaded[7];
    if (shop && shop.names.length) lines.push("Modelos na loja do " + shop.project + " (por vender): " + shop.names.join("; "));
  } catch (e) {}
  try {
    var reminders = loadReminders();
    var nowMs = Date.now();
    if (reminders.length) {
      lines.push("Lembretes marcados: " + reminders.slice(0, 10).map(function(item) {
        return reminderWhen(item.at, nowMs) + ", " + item.text;
      }).join("; "));
    }
    lines.push("Avisos antes dos eventos: " + (alertsOn() ? "ligados" : "desligados") + ".");
    lines.push("Velocidade da voz: " + speedLabel(voiceSpeed()) + ". À escuta de «Sina»: " + (wakeOn() ? "sim" : "não") + ".");
    if (siteJob()) lines.push("Alteração ao site: " + siteStatusLine());
  } catch (e) {}
  return lines.join("\n");
}

async function resaleStock() {
  var picked = await resaleProject();
  if (picked.error) return null;
  var data = await projectModuleStore.loadStock(picked.item.id);
  var names = ((data && data.items) || []).filter(function(item) {
    return item && item.nome && item.status !== "Vendido";
  }).map(function(item) { return clip(item.nome, 50) + (item.chegou ? " (chegou)" : ""); });
  return { project: picked.item.name, names: names.slice(0, 40) };
}

function clarify(result) {
  if (!result || result.ask || result.ok) return result;
  var message = result.message || "";
  if (/\?/.test(message) || /^(falta|diz |não percebi|nao percebi|qual )/i.test(message)) {
    return { ok: true, message: message, ask: message };
  }
  return result;
}

export async function executeVoiceCalls(calls) {
  var list = calls || [];
  var question = list.find(function(call) { return call && call.name === "perguntar"; });
  if (question) {
    var qargs = question.args || {};
    if (typeof qargs === "string") {
      try { qargs = JSON.parse(qargs); } catch (e) { qargs = {}; }
    }
    return perguntar(qargs);
  }
  var results = [];
  var navigate = "";
  var i;
  for (i = 0; i < list.length && i < 12; i++) {
    var call = list[i] || {};
    var args = call.args || {};
    if (typeof args === "string") {
      try { args = JSON.parse(args); } catch (e) { args = {}; }
    }
    var handler = HANDLERS[call.name];
    var result;
    try {
      result = handler ? await handler(args || {}) : fail("Não conheço a ferramenta " + (call.name || "") + ".");
    } catch (error) {
      result = fail(error && error.message ? error.message : "Não consegui concluir o pedido.");
    }
    result = clarify(result || fail("Sem resposta."));
    if (result && result.ask) return { ok: true, message: result.ask, ask: result.ask, navigate: "" };
    if (result && result.plan) return result;
    results.push(result);
    if (result && result.navigate) navigate = result.navigate;
    if (!result || !result.ok) break;
  }
  var speech = results.map(function(result) { return result && result.speech; }).filter(Boolean).join(" ");
  var packed = {
    ok: results.length > 0 && results.every(function(result) { return result.ok; }),
    message: results.map(function(result) { return result.message; }).filter(Boolean).join(" "),
    navigate: navigate,
  };
  if (speech) packed.speech = speech;
  return packed;
}

export var VOICE_HANDLER_NAMES = Object.keys(HANDLERS);
