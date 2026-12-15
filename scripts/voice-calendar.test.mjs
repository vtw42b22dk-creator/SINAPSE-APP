import assert from "node:assert/strict";
import test from "node:test";
import { daysBetween, sameColor, weekBounds } from "../src/lib/voiceMatch.js";

test("a semana começa à segunda", function() {
  assert.deepEqual(weekBounds("2026-12-15"), { start: "2026-12-14", end: "2026-12-20" });
  assert.deepEqual(weekBounds("2026-12-14"), { start: "2026-12-14", end: "2026-12-20" });
  assert.deepEqual(weekBounds("2026-12-20"), { start: "2026-12-14", end: "2026-12-20" });
  assert.deepEqual(weekBounds("2026-12-13"), { start: "2026-12-07", end: "2026-12-13" });
});

test("uma semana de diferença são sete dias", function() {
  assert.equal(daysBetween("2026-12-07", "2026-12-14"), 7);
  assert.equal(daysBetween("2026-12-14", "2026-12-14"), 0);
});

test("azul apanha os dois azuis do calendário", function() {
  assert.equal(sameColor("#7BA3B8", "azul"), true);
  assert.equal(sameColor("#8FA8C4", "azul"), true);
  assert.equal(sameColor("#8fb39b", "azul"), false);
  assert.equal(sameColor("#8FB39B", "verde"), true);
  assert.equal(sameColor("#C4A57C", "dourado"), true);
  assert.equal(sameColor("#8FA8C4", ""), true);
});
