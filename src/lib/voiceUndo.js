import {
  deleteRemoteIds,
  replaceRows,
  scopedKey,
  writeLocalAllowEmpty,
} from "./cloudStore";
import { pauseCloudPull } from "./cloudSyncGuard";
import { emitSync } from "./syncEvents";

var TABLES = [
  { key: "sinapse-tasks-v2", table: "tasks" },
  { key: "sinapse-calendar-v3", table: "calendar_events" },
  { key: "wishlist-items-v1", table: "wishlist_items" },
  { key: "wishlist-groups-v1", table: "wishlist_groups" },
  { key: "expenses-v1", table: "expenses" },
  { key: "finance-categories-v1", table: "finance_categories" },
  { key: "incomes-v1", table: "incomes" },
  { key: "income-categories-v1", table: "income_categories" },
  { key: "journal-blocks-v1", table: "journal_blocks" },
  { key: "journal-spaces-v1", table: "journal_spaces" },
  { key: "journal-note-layout-v1", table: "journal_note_layout" },
  { key: "focus-projects-v1", table: "focus_projects" },
  { key: "study-ideas-v1", table: "study_ideas" },
  { key: "study-metrics-v1", table: "study_metrics" },
  { key: "focus-tasks-v1", table: "focus_tasks" },
  { key: "sinapse-projects-v1", table: "synapse_projects" },
  { key: "sinapse-hub-hidden-v1", table: "" },
  { key: "sinapse-hub-order-v1", table: "" },
];

var MEMORY = [];

function readBag(bag, key) {
  return Object.prototype.hasOwnProperty.call(bag, key) ? bag[key] : null;
}

export async function captureVoiceState() {
  var bag = {};
  var i;
  for (i = 0; i < TABLES.length; i++) {
    var base = TABLES[i].key;
    var sk = await scopedKey(base);
    bag[sk] = localStorage.getItem(sk);
    bag[base] = localStorage.getItem(base);
    var tomb = base + "-deleted-v1";
    var tsk = await scopedKey(tomb);
    bag[tsk] = localStorage.getItem(tsk);
  }
  var pending = await scopedKey("sinapse-pending-deletes-v1");
  bag[pending] = localStorage.getItem(pending);
  for (i = 0; i < localStorage.length; i++) {
    var name = localStorage.key(i);
    if (name && name.indexOf("project-module-v1") >= 0) bag[name] = localStorage.getItem(name);
  }
  return bag;
}

export function rememberVoiceUndo(before, after) {
  if (!before || !after) return false;
  if (JSON.stringify(before) === JSON.stringify(after)) return false;
  MEMORY.push({ before: before, after: after });
  if (MEMORY.length > 6) MEMORY.shift();
  return true;
}

function parseRows(raw) {
  if (!raw) return [];
  try {
    var data = JSON.parse(raw);
    return Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

function rowIds(rows) {
  var out = [];
  (rows || []).forEach(function(row) {
    if (row && row.id) out.push(row.id);
  });
  return out;
}

function restoreBag(before, after) {
  Object.keys(before).forEach(function(key) {
    if (before[key] == null) localStorage.removeItem(key);
    else localStorage.setItem(key, before[key]);
  });
  Object.keys(after).forEach(function(key) {
    if (!Object.prototype.hasOwnProperty.call(before, key)) localStorage.removeItem(key);
  });
}

export async function undoLastVoice() {
  var frame = MEMORY.pop();
  if (!frame) return { ok: false, message: "Não há nada para desfazer." };
  restoreBag(frame.before, frame.after);
  var i;
  for (i = 0; i < TABLES.length; i++) {
    var item = TABLES[i];
    if (!item.table) continue;
    var sk = await scopedKey(item.key);
    if (readBag(frame.before, sk) === readBag(frame.after, sk)) continue;
    pauseCloudPull(90000, item.table);
    var beforeRows = parseRows(readBag(frame.before, sk));
    var afterRows = parseRows(readBag(frame.after, sk));
    if (!beforeRows || !afterRows) {
      emitSync(item.table, { forceLocal: true });
      continue;
    }
    var kept = {};
    rowIds(beforeRows).forEach(function(id) { kept[id] = true; });
    var added = rowIds(afterRows).filter(function(id) { return !kept[id]; });
    if (added.length) await deleteRemoteIds(item.table, added);
    if (beforeRows.length) await replaceRows(item.table, item.key, beforeRows, { pruneOrphans: false });
    else await writeLocalAllowEmpty(item.key, []);
    emitSync(item.table, { forceLocal: true });
  }
  try { window.dispatchEvent(new Event("sinapse-nav-change")); } catch { /* sem janela */ }
  return { ok: true, message: "Voltei atrás." };
}
