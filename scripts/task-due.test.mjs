import assert from "node:assert/strict";
import test from "node:test";
import { columnForDue, weekAheadTasks } from "../src/lib/taskDue.js";
import { weekBounds } from "../src/lib/voiceMatch.js";

test("prazo na semana mete coluna hoje", function() {
  var today = "2026-12-18";
  var bounds = weekBounds(today);
  assert.equal(columnForDue("inbox", bounds.end, today), "today");
  assert.equal(columnForDue("inbox", today, today), "today");
});

test("weekAheadTasks ignora concluídas", function() {
  var today = "2026-12-18";
  var fri = weekBounds(today).end;
  var list = weekAheadTasks([
    { column: "today", due: fri, title: "a" },
    { column: "done", due: fri, title: "b" },
  ], today);
  assert.equal(list.length, 1);
  assert.equal(list[0].title, "a");
});