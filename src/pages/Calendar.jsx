/* eslint-disable no-unused-vars, no-empty */
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import * as calendarStore from "../lib/calendarStore";
import * as tasksStore from "../lib/tasksStore";
import { dueDayLabel, indexTasksByDue, tasksWithDueOn } from "../lib/taskDue";
import { useCloudSync } from "../lib/useCloudSync";
import { MICRO_CSS, attachSwipe } from "../lib/microUi";
import Segmented from "../components/Segmented";
import { CheckIcon, CloseIcon, LeftIcon, PlusIcon, RightIcon, TrashIcon } from "../components/icons";
import { PageLoader } from "../components/PageLoader";
import { HubBack } from "../components/HubBack";
import { moduleColor, tint } from "../lib/theme";
import { carryOver, dayGap, eventEnd, layoutAllDaySpans, shiftDayKey, spanMinutes } from "../lib/calendarSpans";
import { isCloudPullPaused } from "../lib/cloudSyncGuard";
import { onSync } from "../lib/syncEvents";
import { hasTouchPrimary, COMPACT_BP } from "../lib/mobileUi";

var ACCENT = moduleColor("calendar");
/* Cor guardada nos eventos novos: a voz reconhece as cores por estes valores. */
var NEW_COLOR = "#7BA3B8";
var WEEKDAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
var COLORS = ["#E6E6E9", "#A0A0A8", "#8FB39B", "#C4A57C", "#C08C8C", "#8FA8C4"];
var HOUR_H = 56;
var WK_HOUR_H = 48;
var HOURS = 24;
var WK_START = 6;
var SNAP = 15;
var MIN_DURS = [15, 30, 45, 60, 90, 120, 180];

var CHRO_CSS = [
  MICRO_CSS,
  ".ch-wk-grid,.ch-wk-col{min-height:" + (HOURS * WK_HOUR_H) + "px}",
  "@keyframes chSlideL{from{opacity:0;transform:translateX(18px)}to{opacity:1;transform:none}}",
  "@keyframes chSlideR{from{opacity:0;transform:translateX(-18px)}to{opacity:1;transform:none}}",
  ".ch-root{height:100%;min-height:0;display:flex;flex-direction:column;color:var(--text);overflow:clip;position:relative}",
  ".ch-head{flex-shrink:0;z-index:30}",
  ".ch-head-top{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}",
  ".ch-brand{display:flex;align-items:center;gap:12px;min-width:0}",
  ".ch-brand-txt{min-width:0}",
  ".ch-head-tools{display:flex;align-items:center;gap:10px;flex-wrap:wrap}",
  ".ch-day-meta{margin:3px 0 0;font-size:14.5px;color:var(--muted);line-height:1.35}",
  ".ch-nav{display:inline-flex;align-items:center;gap:2px;flex-shrink:0}",
  ".ch-nav-today{min-height:36px;padding:0 13px;border:none;border-radius:10px;background:transparent;color:var(--muted);cursor:pointer;font-size:13.5px}",
  ".ch-nav-today:hover{color:var(--text);background:var(--hover)}",
  ".ch-rail{flex-shrink:0;display:flex;gap:2px;overflow-x:auto;padding:0 28px 14px;scrollbar-width:none}",
  ".ch-rail::-webkit-scrollbar{display:none}",
  ".ch-rail-day{flex:1 0 46px;display:flex;flex-direction:column;align-items:center;gap:5px;padding:8px 4px;border:none;border-radius:14px;background:transparent;color:var(--muted);cursor:pointer}",
  ".ch-rail-day:hover{background:var(--hover)}",
  ".ch-rail-day.is-on{background:rgba(215,139,247,.16);color:#dea0fa}",
  ".ch-rail-dow{font-size:12px;color:var(--faint)}",
  ".ch-rail-day.is-on .ch-rail-dow{color:inherit}",
  ".ch-rail-row{position:relative;display:flex}",
  ".ch-rail-n{min-width:28px;height:28px;display:flex;align-items:center;justify-content:center;font-size:16px;line-height:1;color:var(--text);border-radius:50%;font-variant-numeric:tabular-nums}",
  ".ch-rail-day.is-on .ch-rail-n{color:inherit}",
  ".ch-rail-day.is-today .ch-rail-n{background:var(--mc);color:#1b1020}",
  ".ch-rail-dot{width:4px;height:4px;border-radius:50%;background:var(--faint);opacity:0}",
  ".ch-rail-day.has-ev .ch-rail-dot{opacity:1}",
  ".ch-body{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden;padding:0 32px 24px}",
  ".ch-stage{flex:1;min-height:0;overflow:hidden;display:flex;flex-direction:column}",
  ".ch-stage--left{animation:chSlideL .3s var(--ease) both}",
  ".ch-stage--right{animation:chSlideR .3s var(--ease) both}",
  ".ch-wk,.ch-dayfocus,.ch-stage>.ch-stream-wrap{flex:1;min-height:0;border:1px solid var(--line);border-radius:var(--radius-lg);background:#17181b}",
  ".ch-wk,.ch-dayfocus{display:flex;flex-direction:column;overflow:hidden}",
  ".ch-stream-wrap{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:18px 22px 40px}",
  ".ch-allday{padding:0 0 14px;display:flex;flex-direction:column;gap:6px}",
  ".ch-allday-lbl{font-size:13px;color:var(--faint)}",
  ".ch-allday-row{display:flex;align-items:center;gap:10px;width:100%;min-height:38px;padding:0 13px;border:none;border-radius:11px;background:color-mix(in srgb,var(--ec) 20%,#1b1c1f);text-align:left;cursor:pointer}",
  ".ch-allday-row:hover{background:color-mix(in srgb,var(--ec) 30%,#1b1c1f)}",
  ".ch-allday-bar{width:8px;height:8px;flex-shrink:0;background:var(--ec);border-radius:50%}",
  ".ch-allday-title{font-size:14px;color:var(--text);line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".ch-track{position:relative;margin-left:56px;touch-action:pan-y}",
  ".ch-hour{position:absolute;left:0;right:0;border-top:1px solid var(--line);pointer-events:none}",
  ".ch-hour-lbl{position:absolute;left:-56px;top:-9px;width:44px;font-size:12.5px;font-variant-numeric:tabular-nums;color:var(--faint)}",
  ".ch-track.is-paint{cursor:ns-resize;user-select:none;touch-action:none}",
  ".ch-draft{position:absolute;left:0;right:0;z-index:12;pointer-events:none;border-radius:11px;overflow:hidden;background:rgba(215,139,247,.22);box-shadow:inset 0 0 0 1.5px var(--mc)}",
  ".ch-draft-lbl{padding:6px 12px;font-size:13px;color:#eac4fb}",
  ".ch-now,.ch-wk-now{position:absolute;left:0;right:0;height:2px;border-radius:2px;background:var(--mc);z-index:18;pointer-events:none}",
  ".ch-now-dot,.ch-wk-now-dot{position:absolute;left:-4px;top:-4px;width:10px;height:10px;border-radius:50%;background:var(--mc);box-shadow:0 0 0 3px rgba(215,139,247,.22)}",
  ".ch-now-time{position:absolute;left:-56px;top:-9px;padding-right:8px;background:#17181b;font-size:12.5px;font-variant-numeric:tabular-nums;color:var(--mc)}",
  ".ch-ev,.ch-wk-ev{position:absolute;z-index:10;cursor:grab;touch-action:pan-y;overflow:hidden;border-radius:11px;background:color-mix(in srgb,var(--ec) 30%,#191a1d);transition:background-color var(--dur) var(--ease)}",
  ".ch-wk-ev{border-radius:10px}",
  ".ch-ev.is-drag,.ch-wk-ev.is-drag{touch-action:none;cursor:grabbing}",
  ".ch-ev:hover,.ch-wk-ev:hover{background:color-mix(in srgb,var(--ec) 40%,#191a1d);z-index:16}",
  ".ch-ev.is-edit,.ch-wk-ev.is-edit{z-index:25;box-shadow:0 0 0 1.5px var(--ec)}",
  ".ch-ev--open,.ch-wk-ev--open{background:linear-gradient(180deg,color-mix(in srgb,var(--ec) 26%,#1a1b1e),color-mix(in srgb,var(--ec) 6%,#17181b))}",
  ".ch-ev--cont,.ch-wk-ev--cont{opacity:.72}",
  ".ch-ev-body{padding:8px 13px}",
  ".ch-ev-title{font-size:14.5px;color:#fff;line-height:1.3;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}",
  ".ch-ev-time{margin-top:2px;font-size:13px;color:color-mix(in srgb,var(--ec) 74%,#fff);font-variant-numeric:tabular-nums}",
  ".ch-wk-ev-body{padding:6px 9px}",
  ".ch-wk-ev-n{font-size:13.5px;color:#fff;line-height:1.25;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow-wrap:anywhere}",
  ".ch-wk-ev-t{margin-top:2px;font-size:12.5px;color:color-mix(in srgb,var(--ec) 74%,#fff);line-height:1.2;font-variant-numeric:tabular-nums}",
  ".is-short>.ch-ev-body,.is-short>.ch-wk-ev-body{display:flex;align-items:center;gap:8px;height:100%;padding-top:0;padding-bottom:0}",
  ".is-short .ch-ev-title,.is-short .ch-wk-ev-n{display:block;min-width:0;white-space:nowrap;text-overflow:ellipsis}",
  ".is-short .ch-ev-time,.is-short .ch-wk-ev-t{margin:0;flex-shrink:0}",
  ".ch-wk-ev--ghost{opacity:.75;pointer-events:none;z-index:30}",
  ".ch-resize{position:absolute;left:0;right:0;bottom:0;height:10px;cursor:ns-resize;z-index:4}",
  ".ch-wk-board{min-width:100%}",
  ".ch-wk-board--mob{min-width:640px}",
  ".ch-wk-strip-row{display:grid;grid-template-columns:56px repeat(7,minmax(0,1fr));position:relative}",
  ".ch-wk-strip-row--plain{grid-template-columns:repeat(7,minmax(0,1fr));flex-shrink:0;border-bottom:1px solid var(--line)}",
  ".ch-wk-strip-cell{display:flex;align-items:center;justify-content:center;gap:8px;min-height:56px;padding:0 4px;border:none;background:transparent;cursor:pointer;color:var(--muted)}",
  ".ch-wk-strip-cell:hover{color:var(--text)}",
  ".ch-wk-strip-dow{font-size:13.5px}",
  ".ch-wk-strip-head{display:flex;align-items:center;gap:6px}",
  ".ch-wk-strip-num{min-width:32px;height:32px;display:flex;align-items:center;justify-content:center;font-size:17px;color:var(--text);line-height:1;border-radius:50%;font-variant-numeric:tabular-nums}",
  ".ch-wk-strip-cell.is-on .ch-wk-strip-dow{color:var(--text)}",
  ".ch-wk-strip-cell.is-on .ch-wk-strip-num{background:var(--raise)}",
  ".ch-wk-strip-cell.is-today .ch-wk-strip-num{background:var(--mc);color:#1b1020}",
  ".ch-wk-scroll{flex:1;min-height:0;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;scrollbar-gutter:stable}",
  ".ch-wk-scroll-h{overflow-x:auto}",
  ".ch-wk-pin{position:sticky;top:0;z-index:19;background:#1b1c1f;border-bottom:1px solid var(--line)}",
  ".ch-wk-allday{display:grid;grid-template-columns:56px repeat(7,minmax(0,1fr));padding:0 0 7px;align-items:stretch}",
  ".ch-wk-allday-lbl{align-self:center;padding-left:14px;font-size:12px;line-height:1.1;color:var(--faint)}",
  ".ch-wk-allday-col{min-width:0;pointer-events:none}",
  ".ch-wk-allday-chip{position:relative;z-index:1;align-self:center;height:26px;min-height:0;min-width:0;margin:0 3px;padding:0 11px;border:none;border-radius:9px;background:color-mix(in srgb,var(--ec) 28%,#1b1c1f);color:#fff;font-size:13px;text-align:left;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".ch-wk-allday-chip:hover{background:color-mix(in srgb,var(--ec) 38%,#1b1c1f)}",
  ".ch-wk-grid{display:grid;grid-template-columns:56px repeat(7,minmax(0,1fr))}",
  ".ch-wk-gutter{position:relative}",
  ".ch-wk-gutter-lbl{position:absolute;left:14px;font-size:12.5px;font-variant-numeric:tabular-nums;color:var(--faint)}",
  ".ch-wk-cols{grid-column:2/-1;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));position:relative;min-width:0}",
  ".ch-wk-col{position:relative;border-left:1px solid var(--line);touch-action:pan-y}",
  ".ch-wk-col.is-on{background:rgba(255,255,255,.018)}",
  ".ch-wk-col.is-today{background:rgba(215,139,247,.045)}",
  ".ch-wk-hour{position:absolute;left:0;right:0;border-top:1px solid rgba(255,255,255,.045);touch-action:pan-y}",
  ".ch-wk-hour:hover{background:rgba(255,255,255,.025)}",
  ".ch-wk-col.is-paint{cursor:ns-resize;user-select:none;touch-action:none}",
  ".ch-halves-wrap{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}",
  ".ch-halves-wrap>.ch-allday{margin:14px 22px 0}",
  ".ch-halves{flex:1;min-height:0;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:minmax(0,1fr);overflow:auto}",
  ".ch-half{min-width:0;min-height:0;display:flex;flex-direction:column;overflow:hidden;border-left:1px solid var(--line)}",
  ".ch-half:first-child{border-left:none}",
  ".ch-half-h{flex-shrink:0;display:flex;align-items:baseline;justify-content:space-between;gap:10px;padding:16px 22px 4px}",
  ".ch-half-h b{font-size:17px;font-weight:400}",
  ".ch-half-h span{font-size:13.5px;color:var(--faint)}",
  ".ch-root.is-pad .ch-wk-hour,.ch-root.is-pad .ch-wk-col,.ch-root.is-pad .ch-track{touch-action:none;-webkit-user-select:none;user-select:none}",
  ".ch-root.is-pad .ch-wk-gutter,.ch-root.is-pad .ch-wk-strip-row{touch-action:pan-y}",
  ".ch-month{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column}",
  ".ch-month-grid{flex:1;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));grid-auto-rows:minmax(104px,1fr);grid-template-rows:auto;gap:8px}",
  ".ch-month-wd{align-self:center;padding:0 0 2px 10px;font-size:13.5px;color:var(--faint)}",
  ".ch-month-cell{display:flex;flex-direction:column;gap:5px;padding:8px;border:1px solid var(--line);border-radius:14px;background:var(--card);cursor:pointer;min-width:0;overflow:hidden;transition:border-color var(--dur) var(--ease)}",
  ".ch-month-cell:hover{border-color:var(--line-2)}",
  ".ch-month-cell.is-out{opacity:.4;background:transparent}",
  ".ch-month-cell.is-on{border-color:rgba(215,139,247,.55)}",
  ".ch-month-top{display:flex;align-items:center;justify-content:space-between;gap:4px;width:100%}",
  ".ch-month-n{min-width:27px;height:27px;display:flex;align-items:center;justify-content:center;font-size:15px;line-height:1;border-radius:50%;font-variant-numeric:tabular-nums}",
  ".ch-month-cell.is-today .ch-month-n{background:var(--mc);color:#1b1020}",
  ".ch-month-dots{display:flex;gap:3px;align-items:center;min-height:5px}",
  ".ch-month-dot{width:5px;height:5px;border-radius:50%;background:var(--ec)}",
  ".ch-month-evs{display:flex;flex-direction:column;gap:3px;width:100%;min-width:0}",
  ".ch-month-ev{display:block;max-width:100%;padding:3px 8px;border-radius:7px;background:color-mix(in srgb,var(--ec) 22%,#1b1c1f);color:#fff;font-size:12.5px;line-height:1.35;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}",
  ".ch-month-ev:hover{background:color-mix(in srgb,var(--ec) 34%,#1b1c1f)}",
  ".ch-month-more{padding-left:8px;font-size:12.5px;color:var(--faint)}",
  ".ch-day-tasks{display:inline-flex;align-items:center;gap:3px;height:22px;min-height:0;padding:0 7px 0 5px;border:none;border-radius:999px;background:rgba(185,220,60,.15);color:#c3e24f;font-size:12px;line-height:1;cursor:pointer;flex-shrink:0;font-variant-numeric:tabular-nums}",
  ".ch-day-tasks:hover{background:rgba(185,220,60,.28)}",
  ".ch-rail .ch-day-tasks,.ch-month-org .ch-day-tasks{position:absolute;justify-content:center;width:17px;height:17px;padding:0}",
  ".ch-rail .ch-day-tasks{right:-9px;top:-5px}",
  ".ch-rail .ch-day-tasks span,.ch-month-org .ch-day-tasks span{display:none}",
  ".ch-task-row{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:50px;padding:8px 0;border:none;border-top:1px solid var(--line);background:transparent;color:var(--text);font-size:15px;text-align:left;cursor:pointer}",
  ".ch-task-row:first-child{border-top:none}",
  ".ch-task-row span{font-size:13.5px;color:var(--faint)}",
  ".ch-row2{display:grid;grid-template-columns:1fr 1fr;gap:0 12px}",
  ".ch-row2 .ui-lbl{margin-top:18px}",
  ".ch-title-in{margin-bottom:2px}",
  "#root .ch-title-in{min-height:50px;font-size:17px}",
  ".ch-tog{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:46px;padding:0;border:none;background:transparent;color:var(--text);font-size:15px;text-align:left;cursor:pointer}",
  ".ch-tog+.ch-tog{border-top:1px solid var(--line)}",
  ".ch-tog:disabled{opacity:.4;cursor:default}",
  ".ch-togs{margin-top:12px}",
  ".ch-hint{margin-top:8px;font-size:13.5px;line-height:1.45;color:var(--faint)}",
  ".ch-colors{display:flex;gap:12px;flex-wrap:wrap}",
  ".ch-color{width:30px;height:30px;min-height:0;border:none;border-radius:50%;cursor:pointer;padding:0}",
  ".ch-color.is-on{box-shadow:0 0 0 3px var(--pop),0 0 0 5px currentColor}",
  ".ch-rep{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}",
  ".ch-rep .ui-chip{justify-content:center;padding:0;touch-action:manipulation}",
  ".ch-rep .is-base{border-color:transparent;background:var(--mc);color:#1b1020;cursor:default}",
  ".ch-foot-del{margin-right:auto}",
  ".ch-month-org{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column}",
  ".ch-month-org .ch-month{flex:none;overflow:visible}",
  ".ch-month-org .ch-month-grid{gap:2px;grid-auto-rows:54px}",
  ".ch-month-org .ch-month-wd{padding:0 0 4px;text-align:center}",
  ".ch-month-org .ch-month-cell{align-items:center;gap:4px;padding:6px 2px;border:none;border-radius:13px;background:transparent;position:relative}",
  ".ch-month-org .ch-month-cell.is-on{background:rgba(215,139,247,.16)}",
  ".ch-month-org .ch-month-top{justify-content:center}",
  ".ch-month-org .ch-day-tasks{right:2px;top:2px}",
  ".ch-month-org .ch-agenda{flex:none;overflow:visible}",
  ".ch-ag-daylbl{margin:20px 2px 12px;font-size:20px;line-height:1.25}",
  ".ch-agenda{flex:1;min-height:0;overflow-y:auto;padding-bottom:96px}",
  ".ch-ag-empty{padding:30px 16px;border:1px dashed var(--line-2);border-radius:var(--radius-lg);text-align:center;color:var(--muted);font-size:15px}",
  ".ch-ag-list{border:1px solid var(--line);border-radius:var(--radius-lg);background:var(--card);padding:4px 16px}",
  ".ch-ag-card{display:flex;align-items:center;gap:13px;width:100%;min-height:58px;padding:10px 0;border:none;border-top:1px solid var(--line);background:transparent;color:var(--text);text-align:left;cursor:pointer}",
  ".ch-ag-card:first-child{border-top:none}",
  ".ch-ag-bar{width:9px;height:9px;border-radius:50%;background:var(--ec);flex-shrink:0}",
  ".ch-ag-txt{flex:1;min-width:0}",
  ".ch-ag-title{font-size:16px;line-height:1.3;overflow-wrap:anywhere}",
  ".ch-ag-notes{margin-top:2px;font-size:13.5px;color:var(--faint);line-height:1.4}",
  ".ch-ag-when{flex-shrink:0;font-size:14px;color:var(--muted);font-variant-numeric:tabular-nums}",
  ".ch-ag-add{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:50px;margin-top:12px;border:1px dashed var(--line-2);border-radius:var(--radius-lg);background:transparent;color:var(--muted);font-size:14.5px;cursor:pointer}",
  "#root .ch-fab{position:fixed;z-index:50;right:18px;bottom:max(20px,env(safe-area-inset-bottom));width:56px;height:56px;padding:0;border-radius:18px;box-shadow:0 12px 30px rgba(0,0,0,.45)}",
  "@media(max-width:1399px) and (min-width:1200px){.ch-wk-strip-cell .ch-day-tasks svg{display:none}.ch-wk-strip-cell .ch-day-tasks{padding:0 7px}}",
  "@media(max-width:1199px){.ch-body{padding:0 22px 12px}.ch-rail{padding:0 18px 12px}.ch-head-tools{width:100%;justify-content:space-between}.ch-halves{grid-template-columns:1fr;grid-template-rows:none}.ch-half{min-height:68vh;border-left:none;border-top:1px solid var(--line)}.ch-half:first-child{border-top:none}.ch-month-grid{gap:5px}.ch-month-cell{min-height:54px}}",
  "@media(max-width:719px){.ch-body{padding:0 14px 6px}.ch-rail{padding:0 8px 12px}.ch-month-org .ch-month-grid{grid-auto-rows:50px}.ch-rep .ui-chip{font-size:13px}}",
  "@media(pointer:coarse){.ch-resize{height:22px}}",
].join("");


function uid() { return "e" + Date.now() + Math.random().toString(36).slice(2, 7); }
function pad(n) { return n < 10 ? "0" + n : "" + n; }
function dateKey(y, m, d) { return y + "-" + pad(m + 1) + "-" + pad(d); }
function parseKey(k) {
  var p = k.split("-");
  return { y: +p[0], m: +p[1] - 1, d: +p[2] };
}
function weekKeys(anchorKey) {
  var p = parseKey(anchorKey);
  var d = new Date(p.y, p.m, p.d);
  var dow = (d.getDay() + 6) % 7;
  var mon = new Date(p.y, p.m, p.d - dow);
  var keys = [];
  for (var i = 0; i < 7; i++) {
    var x = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i);
    keys.push(dateKey(x.getFullYear(), x.getMonth(), x.getDate()));
  }
  return keys;
}
function weekdayIndex(key) {
  var p = parseKey(key);
  return (new Date(p.y, p.m, p.d).getDay() + 6) % 7;
}
function emptyRepeatDays() {
  return [false, false, false, false, false, false, false];
}
function monthDayKeys(view) {
  var first = new Date(view.y, view.m, 1);
  var start = (first.getDay() + 6) % 7;
  var daysInMonth = new Date(view.y, view.m + 1, 0).getDate();
  var cells = [];
  var prevDays = new Date(view.y, view.m, 0).getDate();
  for (var i = start - 1; i >= 0; i--) {
    cells.push({ d: prevDays - i, m: view.m - 1, y: view.m === 0 ? view.y - 1 : view.y, outside: true });
  }
  for (var d = 1; d <= daysInMonth; d++) {
    cells.push({ d: d, m: view.m, y: view.y, outside: false });
  }
  while (cells.length % 7 !== 0 || cells.length < 42) {
    var n = cells.length - start - daysInMonth + 1;
    cells.push({ d: n, m: view.m + 1, y: view.m === 11 ? view.y + 1 : view.y, outside: true });
  }
  return cells.map(function(c) {
    return Object.assign({}, c, { key: dateKey(c.y, c.m, c.d) });
  });
}
function sortEvents(list) {
  return list.slice().sort(function(a, b) {
    if (!!a.allDay !== !!b.allDay) return a.allDay ? -1 : 1;
    return (a.time || "").localeCompare(b.time || "");
  });
}
function timeToMin(t) {
  if (!t) return 0;
  var p = t.split(":");
  return (+p[0]) * 60 + (+p[1] || 0);
}
function minToTime(m) {
  m = Math.max(0, Math.min(1439, m));
  return pad(Math.floor(m / 60)) + ":" + pad(m % 60);
}
function snapMin(m) { return Math.round(m / SNAP) * SNAP; }
function isOpenEnd(ev) { return !!(ev && !ev.allDay && (ev.openEnd || ev.duration === 0)); }
function evDuration(ev) {
  if (ev.allDay) return 1440;
  return Math.max(SNAP, Number(ev.duration) || (isOpenEnd(ev) ? 30 : 60));
}
function durationLabel(minutes) {
  if (minutes >= 60) {
    var h = Math.floor(minutes / 60), r = minutes % 60;
    return r ? h + "h " + r + "m" : h + "h";
  }
  return minutes + " min";
}
function addMinutes(t, minutes) { return minToTime(timeToMin(t) + minutes); }
function eventEndTime(ev) {
  if (ev.allDay || !ev.time || isOpenEnd(ev)) return null;
  return eventEnd("2000-01-01", ev.time, evDuration(ev)).time;
}
function nightTail(ev) {
  if (ev.allDay || !ev.time || isOpenEnd(ev)) return "";
  var days = eventEnd("2000-01-01", ev.time, evDuration(ev)).days;
  return days ? " (+" + days + ")" : "";
}
function carryLabel(ev) {
  return ev.carry.until ? "até " + ev.carry.until : "continua";
}
function durationFromTimes(start, end) {
  return Math.max(SNAP, snapMin(timeToMin(end) - timeToMin(start)));
}
function formatEventTime(ev) {
  if (ev.allDay) return "Dia todo";
  if (ev.carry) return carryLabel(ev);
  if (isOpenEnd(ev)) return (ev.time || "") + " →";
  return ev.time + " – " + eventEndTime(ev) + nightTail(ev);
}
function layoutDayEvents(list) {
  var timed = (list || []).filter(function(ev) { return !ev.allDay && ev.time; }).map(function(ev) {
    var start = timeToMin(ev.time);
    var dur = evDuration(ev);
    return { ev: ev, start: start, end: start + dur, dur: dur };
  });
  timed.sort(function(a, b) {
    if (a.start !== b.start) return a.start - b.start;
    return b.dur - a.dur;
  });
  var colEnds = [];
  timed.forEach(function(item) {
    var col = 0;
    for (var i = 0; i < colEnds.length; i++) {
      if (colEnds[i] <= item.start) { col = i; break; }
      col = i + 1;
    }
    if (col >= colEnds.length) colEnds.push(item.end);
    else colEnds[col] = item.end;
    item.col = col;
  });
  var n = timed.length;
  var parent = timed.map(function(_, i) { return i; });
  function find(i) { return parent[i] === i ? i : (parent[i] = find(parent[i])); }
  function union(a, b) { a = find(a); b = find(b); if (a !== b) parent[a] = b; }
  function overlaps(a, b) { return a.start < b.end && b.start < a.end; }
  for (var i = 0; i < n; i++) {
    for (var j = i + 1; j < n; j++) {
      if (overlaps(timed[i], timed[j])) union(i, j);
    }
  }
  var groupMax = {};
  timed.forEach(function(item, i) {
    var g = find(i);
    groupMax[g] = Math.max(groupMax[g] || 0, item.col + 1);
  });
  return timed.map(function(item, i) {
    var g = find(i);
    var cols = groupMax[g] || 1;
    var occupied = {};
    timed.forEach(function(other, j) {
      if (j === i || find(j) !== g || !overlaps(item, other)) return;
      occupied[other.col] = true;
    });
    var span = 1;
    for (var c = item.col + 1; c < cols; c++) {
      if (occupied[c]) break;
      span++;
    }
    return { ev: item.ev, start: item.start, dur: item.dur, col: item.col, cols: cols, span: span };
  });
}
function scrollToNow(el, dayKey, todayKey, smooth) {
  if (!el || dayKey !== todayKey) return;
  var t = new Date();
  var top = (t.getHours() * 60 + t.getMinutes()) / 60 * HOUR_H - el.clientHeight * 0.3;
  if (smooth && el.scrollTo) el.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  else el.scrollTop = Math.max(0, top);
}

function eventTimeLabel(ev, dur) {
  if (ev.carry) return carryLabel(ev);
  if (isOpenEnd(ev)) return (ev.time || "") + " →";
  if (nightTail(ev)) return ev.time + " – " + eventEndTime(ev) + nightTail(ev);
  return (ev.time || "") + ", " + durationLabel(dur);
}

function evBlockStyle(seg, hourH, gapPx) {
  var cols = Math.max(1, seg.cols);
  var span = Math.max(1, seg.span || 1);
  var gap = gapPx == null ? 2 : gapPx;
  return {
    left: (seg.col / cols * 100) + "%",
    width: "calc(" + (span / cols * 100) + "% - " + gap + "px)",
  };
}

var PAINT_HOLD_MS = 280;
var PAINT_SLOP = 14;

function pointerIsTouch(e) {
  return e.pointerType === "touch" || e.pointerType === "pen";
}

function listenWindowPointers(onMove, onUp, onCancel) {
  var moveOpts = { capture: true, passive: false };
  var upOpts = { capture: true };
  window.addEventListener("pointermove", onMove, moveOpts);
  window.addEventListener("pointerup", onUp, upOpts);
  window.addEventListener("pointercancel", onCancel, upOpts);
  return function() {
    window.removeEventListener("pointermove", onMove, moveOpts);
    window.removeEventListener("pointerup", onUp, upOpts);
    window.removeEventListener("pointercancel", onCancel, upOpts);
  };
}

function capturePointer(el, pointerId) {
  if (!el || pointerId == null || !el.setPointerCapture) return;
  try { el.setPointerCapture(pointerId); } catch (e) {}
}

function releasePointer(el, pointerId) {
  if (!el || pointerId == null || !el.releasePointerCapture) return;
  try { if (el.hasPointerCapture && el.hasPointerCapture(pointerId)) el.releasePointerCapture(pointerId); } catch (e) {}
}

function detectPad(width) {
  try {
    if (!width || width < 720) return false;
    var touchPoints = navigator.maxTouchPoints || 0;
    if (touchPoints < 1) return false;
    var ua = navigator.userAgent || "";
    if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return true;
    return !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  } catch (e) {
    return false;
  }
}

/**
 * Rato e iPad: pressionar e arrastar cria o intervalo logo.
 * Telemóvel: scroll livre; toque curto cria 1h; manter ~280ms e arrastar define a duração.
 */
function startSlotPaint(e, opts) {
  var origin = opts.origin;
  if (origin == null) return;
  var touch = pointerIsTouch(e);
  var direct = !touch || !!opts.directPaint;
  var pointerId = e.pointerId;
  var captureEl = opts.captureEl;
  var holdTimer = 0;
  var painting = direct;
  var aborted = false;
  var startY = e.clientY;
  var startX = e.clientX;
  var moved = false;
  var stopListen = null;

  if (direct) {
    e.preventDefault();
    capturePointer(captureEl, pointerId);
    if (opts.onDraft) opts.onDraft(origin, 60);
  } else {
    holdTimer = setTimeout(function() {
      holdTimer = 0;
      if (aborted) return;
      painting = true;
      capturePointer(captureEl, pointerId);
      if (opts.onDraft) opts.onDraft(origin, 60);
    }, PAINT_HOLD_MS);
  }

  function minsFrom(pe) {
    return opts.readMins(pe);
  }

  function onMove(pe) {
    if (aborted) return;
    var dx = pe.clientX - startX;
    var dy = pe.clientY - startY;
    if (!painting) {
      if (Math.abs(dx) > PAINT_SLOP || Math.abs(dy) > PAINT_SLOP) {
        aborted = true;
        clearTimeout(holdTimer);
        if (stopListen) stopListen();
        if (opts.onAbort) opts.onAbort();
      }
      return;
    }
    pe.preventDefault();
    if (Math.abs(dy) > 6) moved = true;
    var current = minsFrom(pe);
    if (current == null) return;
    var a = Math.min(origin, current);
    var b = Math.max(origin, current);
    var dur = Math.max(SNAP, b - a);
    if (!moved || dur < SNAP) dur = 60;
    if (opts.onDraft) opts.onDraft(a, dur);
  }

  function end(pe, fromCancel) {
    if (stopListen) stopListen();
    clearTimeout(holdTimer);
    releasePointer(captureEl, pointerId);
    if (opts.onClear) opts.onClear();
    if (aborted) return;
    if (fromCancel && !painting) return;
    var current = origin;
    if (moved && pe) {
      var read = minsFrom(pe);
      if (read != null) current = read;
    }
    if (opts.onCommit) opts.onCommit(origin, current, moved);
  }

  stopListen = listenWindowPointers(onMove, function(pe) { end(pe, false); }, function(pe) { end(pe, true); });
}

/* ── Timeline do dia ── */
function DayStream(props) {
  var scrollRef = useRef(null);
  var trackRef = useRef(null);
  var dragRef = useRef(null);
  var draftS = useState(null);
  var draftRange = draftS[0], setDraftRange = draftS[1];
  var tickS = useState(0);
  useEffect(function() {
    var id = setInterval(function() { tickS[1](Date.now()); }, 1000);
    return function() { clearInterval(id); };
  }, []);

  var dayKey = props.dayKey;
  var hourH = props.hourH || HOUR_H;
  var fromHour = props.fromHour == null ? 0 : props.fromHour;
  var toHour = props.toHour == null ? HOURS : props.toHour;
  var fromMin = fromHour * 60;
  var toMin = toHour * 60;
  var split = props.fromHour != null || props.toHour != null;
  var allDay = useMemo(function() {
    if (props.hideAllDay) return [];
    return sortEvents((props.events[dayKey] || []).filter(function(ev) { return ev.allDay; }));
  }, [dayKey, props.events, props.hideAllDay]);
  var laid = useMemo(function() {
    return layoutDayEvents(props.events[dayKey] || []).map(function(seg) {
      var end = seg.start + seg.dur;
      if (end <= fromMin || seg.start >= toMin) return null;
      var viewStart = Math.max(seg.start, fromMin);
      var viewEnd = Math.min(end, toMin);
      return Object.assign({}, seg, {
        viewStart: viewStart,
        viewDur: Math.max(1, viewEnd - viewStart),
        anchor: seg.start >= fromMin && seg.start < toMin && !seg.ev.carry,
      });
    }).filter(Boolean);
  }, [dayKey, props.events, fromMin, toMin]);

  var nowTop = useMemo(function() {
    if (dayKey !== props.todayKey) return null;
    var t = new Date();
    var mins = t.getHours() * 60 + t.getMinutes();
    if (mins < fromMin || mins >= toMin) return null;
    return ((mins - fromMin) / 60) * hourH;
  }, [dayKey, props.todayKey, tickS[0], fromMin, toMin, hourH]);

  useEffect(function() {
    var el = trackRef.current;
    if (!el || !props.directPaint) return;
    function onTouchStart(ev) {
      if (ev.target && ev.target.closest && ev.target.closest(".ch-ev, .ch-allday-row")) return;
      if (ev.cancelable) ev.preventDefault();
    }
    el.addEventListener("touchstart", onTouchStart, { passive: false });
    return function() { el.removeEventListener("touchstart", onTouchStart); };
  }, [props.directPaint]);

  useEffect(function() {
    var el = scrollRef.current;
    if (!el) return;
    if (split) {
      var nowMin = new Date().getHours() * 60 + new Date().getMinutes();
      if (dayKey === props.todayKey && nowMin >= fromMin && nowMin < toMin) {
        el.scrollTop = Math.max(0, ((nowMin - fromMin) / 60) * hourH - el.clientHeight * 0.28);
        return;
      }
      var prefer = fromHour < 12 ? Math.max(fromHour, 7) : fromHour;
      el.scrollTop = Math.max(0, (prefer - fromHour) * hourH);
      return;
    }
    if (dayKey === props.todayKey) {
      scrollToNow(el, dayKey, props.todayKey, !!props.scrollNow);
      return;
    }
    if (props.anchorHour != null) el.scrollTop = props.anchorHour * hourH;
  }, [dayKey, props.todayKey, props.scrollNow, props.anchorHour, split, fromHour, fromMin, toMin, hourH]);

  function posFromY(clientY) {
    var el = trackRef.current;
    if (!el) return null;
    var r = el.getBoundingClientRect();
    var y = Math.max(0, Math.min(r.height, clientY - r.top));
    var mins = fromMin + Math.floor(y / hourH) * 60 + Math.round(((y % hourH) / hourH) * 60);
    return snapMin(Math.max(fromMin, Math.min(toMin, mins)));
  }

  function openRange(origin, current, moved) {
    var end = current == null ? origin : current;
    var a = Math.min(origin, end);
    var b = Math.max(origin, end);
    var dur = moved ? Math.max(SNAP, b - a) : 60;
    if (props.onSlotRange) props.onSlotRange(dayKey, a, a + dur);
    else props.onSlotClick(dayKey, a);
  }

  function onTrackPointerDown(e) {
    if (props.readOnly) return;
    if (e.button != null && e.button !== 0) return;
    if (e.target && e.target.closest && e.target.closest(".ch-ev")) return;
    var origin = posFromY(e.clientY);
    if (origin == null) return;
    startSlotPaint(e, {
      origin: origin,
      directPaint: props.directPaint,
      captureEl: trackRef.current,
      readMins: function(pe) { return posFromY(pe.clientY); },
      onDraft: function(start, dur) { setDraftRange({ start: start, dur: dur }); },
      onClear: function() { setDraftRange(null); },
      onCommit: function(from, to, moved) { openRange(from, to, moved); },
    });
  }

  function onEvPointerDown(e, ev) {
    if (props.readOnly) return;
    e.stopPropagation();
    var startMin = timeToMin(ev.time);
    var dur = evDuration(ev);
    var touch = pointerIsTouch(e);
    var startY = e.clientY;
    var startX = e.clientX;
    var holdTimer = 0;
    var dragging = !touch;
    var aborted = false;
    var moved = false;
    var stopListen = null;
    if (!touch) e.preventDefault();
    dragRef.current = { kind: "move", id: ev.id, startMin: startMin, dur: dur, openEnd: isOpenEnd(ev) };
    if (touch) {
      holdTimer = setTimeout(function() {
        holdTimer = 0;
        if (aborted) return;
        dragging = true;
        capturePointer(trackRef.current, e.pointerId);
      }, PAINT_HOLD_MS);
    } else {
      capturePointer(trackRef.current, e.pointerId);
    }
    function onMove(pe) {
      if (aborted || !dragRef.current) return;
      var dx = pe.clientX - startX;
      var dy = pe.clientY - startY;
      if (!dragging) {
        if (Math.abs(dx) > PAINT_SLOP || Math.abs(dy) > PAINT_SLOP) {
          aborted = true;
          clearTimeout(holdTimer);
          if (stopListen) stopListen();
          dragRef.current = null;
        }
        return;
      }
      if (Math.abs(dy) > 8) moved = true;
    }
    function onUp(pe) {
      if (stopListen) stopListen();
      clearTimeout(holdTimer);
      releasePointer(trackRef.current, e.pointerId);
      if (aborted || !dragRef.current || dragRef.current.kind !== "move") return;
      var d = dragRef.current;
      dragRef.current = null;
      if (!moved) { props.onEventClick(ev, dayKey); return; }
      var mins = posFromY(pe.clientY);
      if (mins != null && props.onMove) {
        var room = d.startMin + d.dur > 1440 ? SNAP : d.dur;
        mins = Math.max(fromMin, Math.min(toMin - room, mins));
        mins = Math.max(0, Math.min(1440 - room, mins));
        props.onMove(ev.id, dayKey, dayKey, minToTime(mins), d.dur);
      }
    }
    stopListen = listenWindowPointers(onMove, onUp, function(pe) {
      if (!dragging) {
        aborted = true;
        clearTimeout(holdTimer);
        if (stopListen) stopListen();
        dragRef.current = null;
        return;
      }
      onUp(pe);
    });
  }

  function onResizePointerDown(e, ev) {
    if (props.readOnly || isOpenEnd(ev)) return;
    e.stopPropagation();
    e.preventDefault();
    var startDur = evDuration(ev);
    var startMin = timeToMin(ev.time);
    dragRef.current = { kind: "resize", id: ev.id, startDur: startDur, startMin: startMin, startY: e.clientY, dur: startDur };
    setDraftRange({ start: startMin, dur: startDur, live: true });
    function onMove(pe) {
      if (!dragRef.current || dragRef.current.kind !== "resize") return;
      var delta = snapMin(((pe.clientY - dragRef.current.startY) / hourH) * 60);
      var dur = Math.max(SNAP, Math.min(Math.max(1440 - startMin, startDur), startDur + delta));
      dragRef.current.dur = dur;
      setDraftRange({ start: startMin, dur: dur, live: true });
    }
    function onUp() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      var d = dragRef.current;
      dragRef.current = null;
      setDraftRange(null);
      if (!d || d.kind !== "resize" || !props.onMove) return;
      props.onMove(ev.id, dayKey, dayKey, ev.time, d.dur);
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  return (
    <div ref={scrollRef} className="ch-stream-wrap">
      {allDay.length > 0 ? (
        <div className="ch-allday">
          <p className="ch-allday-lbl">Dia todo</p>
          {allDay.map(function(ev) {
            var c = tint(ev.color || ACCENT);
            return (
              <button key={ev.id} type="button" className="ch-allday-row ui-tap" style={{ "--ec": c }}
                onClick={function() { props.onEventClick(ev, dayKey); }}>
                <span className="ch-allday-bar" />
                <span className="ch-allday-title">{ev.title || "Sem título"}</span>
              </button>
            );
          })}
        </div>
      ) : null}
      <div ref={trackRef} className={"ch-track" + (draftRange ? " is-paint" : "")} style={{ minHeight: (toHour - fromHour) * hourH }} onPointerDown={onTrackPointerDown}>
        {Array.from({ length: toHour - fromHour }, function(_, i) {
          var h = fromHour + i;
          return (
            <div key={h} className="ch-hour" style={{ top: i * hourH, height: hourH }}>
              <span className="ch-hour-lbl">{pad(h)}:00</span>
            </div>
          );
        })}
        {nowTop != null ? (
          <div className="ch-now" style={{ top: nowTop }}>
            <span className="ch-now-dot" />
            <span className="ch-now-time">{pad(new Date().getHours())}:{pad(new Date().getMinutes())}</span>
          </div>
        ) : null}
        {laid.map(function(seg) {
          var ev = seg.ev;
          var c = tint(ev.color || ACCENT);
          var top = ((seg.viewStart - fromMin) / 60) * hourH;
          var h = Math.max(28, (seg.viewDur / 60) * hourH - 2);
          var isEdit = props.editId === ev.id;
          var open = isOpenEnd(ev);
          var box = evBlockStyle(seg, hourH, 2);
          return (
            <div key={ev.id} className={"ch-ev" + (isEdit ? " is-edit" : "") + (open ? " ch-ev--open" : "") + (seg.anchor ? "" : " ch-ev--cont") + (h < 50 ? " is-short" : "")} style={{
              "--ec": c, top: top, height: h, left: box.left, width: box.width,
            }} onPointerDown={function(e) {
              if (!seg.anchor) { e.stopPropagation(); props.onEventClick(ev, dayKey); return; }
              onEvPointerDown(e, ev);
            }}>
              <div className="ch-ev-body">
                <p className="ch-ev-title">{ev.title || "Sem título"}</p>
                <p className="ch-ev-time">{eventTimeLabel(ev, seg.dur)}</p>
              </div>
              {seg.anchor && !open ? <span className="ch-resize" onPointerDown={function(e) { onResizePointerDown(e, ev); }} /> : null}
            </div>
          );
        })}
        {draftRange ? (
          <div className="ch-draft" style={{
            top: ((draftRange.start - fromMin) / 60) * hourH,
            height: Math.max(24, (draftRange.dur / 60) * hourH - 2),
          }}>
            <p className="ch-draft-lbl">{minToTime(draftRange.start)} – {minToTime(draftRange.start + draftRange.dur)}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function eventCount(n) { return n === 0 ? "Livre" : n === 1 ? "1 evento" : n + " eventos"; }

function DayHalves(props) {
  var allDay = sortEvents((props.events[props.dayKey] || []).filter(function(ev) { return ev.allDay; }));
  function countFrom(hour) {
    return (props.events[props.dayKey] || []).filter(function(ev) {
      if (ev.allDay || !ev.time) return false;
      var start = timeToMin(ev.time);
      return start >= hour * 60 && start < (hour < 12 ? 12 : 24) * 60;
    }).length;
  }
  var shared = {
    dayKey: props.dayKey,
    todayKey: props.todayKey,
    events: props.events,
    editId: props.editId,
    scrollNow: props.scrollNow,
    directPaint: props.directPaint,
    readOnly: props.readOnly,
    hideAllDay: true,
    onEventClick: props.onEventClick,
    onSlotClick: props.onSlotClick,
    onSlotRange: props.onSlotRange,
    onMove: props.onMove,
  };
  return (
    <div className="ch-halves-wrap">
      {allDay.length > 0 ? (
        <div className="ch-allday">
          <p className="ch-allday-lbl">Dia todo</p>
          {allDay.map(function(ev) {
            var c = tint(ev.color || ACCENT);
            return (
              <button key={ev.id} type="button" className="ch-allday-row ui-tap" style={{ "--ec": c }}
                onClick={function() { props.onEventClick(ev, props.dayKey); }}>
                <span className="ch-allday-bar" />
                <span className="ch-allday-title">{ev.title || "Sem título"}</span>
              </button>
            );
          })}
        </div>
      ) : null}
      <div className="ch-halves">
        <section className="ch-half">
          <header className="ch-half-h"><b>Manhã</b><span>{eventCount(countFrom(0))}</span></header>
          <DayStream {...shared} fromHour={0} toHour={12} />
        </section>
        <section className="ch-half">
          <header className="ch-half-h"><b>Tarde</b><span>{eventCount(countFrom(12))}</span></header>
          <DayStream {...shared} fromHour={12} toHour={24} />
        </section>
      </div>
    </div>
  );
}

function longDate(key, options) {
  var p = parseKey(key);
  return new Date(p.y, p.m, p.d).toLocaleDateString("pt-PT", options);
}

function firstUpper(s) { return s.charAt(0).toLocaleUpperCase("pt-PT") + s.slice(1); }

function formatWeekRange(weekDays) {
  var a = parseKey(weekDays[0]), b = parseKey(weekDays[6]);
  var end = longDate(weekDays[6], { day: "numeric", month: "long", year: "numeric" });
  return (a.m === b.m ? a.d : longDate(weekDays[0], { day: "numeric", month: "long" })) + " a " + end;
}

function WeekStrip(props) {
  var tapRef = useRef({ key: "", at: 0 });

  function openFocused(k) {
    tapRef.current = { key: "", at: 0 };
    if (props.onFocusDay) props.onFocusDay(k);
  }

  function onCellClick(k) {
    var now = Date.now();
    var last = tapRef.current;
    if (props.onFocusDay && last.key === k && now - last.at < 420) {
      openFocused(k);
      return;
    }
    tapRef.current = { key: k, at: now };
    props.onSelectDay(k);
  }

  return (
    <div className={"ch-wk-strip-row" + (props.plain ? " ch-wk-strip-row--plain" : "")} role="tablist" aria-label="Dias da semana">
      {props.plain ? null : <div className="ch-wk-strip-gap" aria-hidden="true" />}
      {props.weekDays.map(function(k, i) {
        var p = parseKey(k);
        var isOn = k === props.selected;
        var isToday = k === props.todayKey;
        return (
          <button key={k} type="button" role="tab" aria-selected={isOn}
            className={"ch-wk-strip-cell ui-tap" + (isOn ? " is-on" : "") + (isToday ? " is-today" : "")}
            title="Duplo clique para organizar este dia"
            onClick={function() { onCellClick(k); }}
            onDoubleClick={function(e) { e.preventDefault(); openFocused(k); }}>
            <span className="ch-wk-strip-dow">{WEEKDAYS[i]}</span>
            <span className="ch-wk-strip-head">
              <span className="ch-wk-strip-num">{p.d}</span>
              <DayTaskBtn count={(props.tasksByDue[k] || []).length} onOpen={function() { props.onTasksDay(k); }} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

function WeekPlanner(props) {
  var scrollRef = useRef(null);
  var gridRef = useRef(null);
  var dragRef = useRef(null);
  var previewS = useState(null);
  var preview = previewS[0], setPreview = previewS[1];
  var tickS = useState(0);
  useEffect(function() {
    var id = setInterval(function() { tickS[1](Date.now()); }, 1000);
    return function() { clearInterval(id); };
  }, []);

  useEffect(function() {
    var el = gridRef.current;
    if (!el || !props.directPaint) return;
    function onTouchStart(ev) {
      if (ev.target && ev.target.closest && ev.target.closest(".ch-wk-ev")) return;
      if (ev.cancelable) ev.preventDefault();
    }
    el.addEventListener("touchstart", onTouchStart, { passive: false });
    return function() { el.removeEventListener("touchstart", onTouchStart); };
  }, [props.directPaint]);

  var weekDays = props.weekDays;

  var allDayLayout = useMemo(function() {
    return layoutAllDaySpans(weekDays, props.events);
  }, [weekDays, props.events]);
  var hasAllDay = allDayLayout.spans.length > 0;

  var nowLine = useMemo(function() {
    var idx = weekDays.indexOf(props.todayKey);
    if (idx < 0) return null;
    var t = new Date();
    return { dayIdx: idx, top: (t.getHours() * 60 + t.getMinutes()) / 60 * WK_HOUR_H };
  }, [weekDays, props.todayKey, tickS[0]]);

  useEffect(function() {
    var el = scrollRef.current;
    if (!el) return;
    var head = el.querySelector(".ch-wk-strip-row");
    var allday = el.querySelector(".ch-wk-allday");
    var offset = (head ? head.offsetHeight : 0) + (allday ? allday.offsetHeight : 0);
    el.scrollLeft = 0;
    if (weekDays.indexOf(props.todayKey) >= 0) {
      var t = new Date();
      var top = offset + (t.getHours() * 60 + t.getMinutes()) / 60 * WK_HOUR_H - el.clientHeight * 0.25;
      if (props.scrollNow) el.scrollTo({ top: Math.max(0, top), left: 0, behavior: "smooth" });
      else el.scrollTop = Math.max(0, top);
    } else {
      el.scrollTop = offset + WK_START * WK_HOUR_H;
    }
  }, [weekDays[0], props.todayKey, props.scrollNow, hasAllDay]);

  function posFromPointer(clientX, clientY, dur) {
    var el = gridRef.current;
    if (!el) return null;
    var r = el.getBoundingClientRect();
    var x = clientX - r.left;
    var y = clientY - r.top;
    var colW = r.width / 7;
    var dayIdx = Math.floor(x / colW);
    if (dayIdx < 0 || dayIdx > 6) return null;
    var mins = snapMin(Math.floor(y / WK_HOUR_H) * 60 + Math.round(((y % WK_HOUR_H) / WK_HOUR_H) * 60));
    mins = Math.max(0, Math.min(HOURS * 60 - (dur || 15), mins));
    return { dayIdx: dayIdx, minutes: mins, key: weekDays[dayIdx] };
  }

  function onColPointerDown(e, dayIdx) {
    if (props.readOnly || dragRef.current) return;
    if (e.button != null && e.button !== 0) return;
    var p = posFromPointer(e.clientX, e.clientY, 15);
    if (!p) return;
    startSlotPaint(e, {
      origin: p.minutes,
      directPaint: props.directPaint,
      captureEl: gridRef.current,
      readMins: function(pe) {
        var np = posFromPointer(pe.clientX, pe.clientY, 15);
        return np ? np.minutes : null;
      },
      onDraft: function(start, dur) {
        setPreview({ kind: "create", dayIdx: dayIdx, minutes: start, dur: dur, color: ACCENT, title: minToTime(start) + " – " + minToTime(start + dur) });
      },
      onClear: function() { setPreview(null); },
      onCommit: function(from, to, moved) {
        var a = Math.min(from, to == null ? from : to);
        var b = Math.max(from, to == null ? from : to);
        var dur = moved ? Math.max(SNAP, b - a) : 60;
        var key = weekDays[dayIdx];
        if (props.onSlotRange) props.onSlotRange(key, a, a + dur);
        else props.onSlotClick(key, a);
      },
    });
  }

  function onEvPointerDown(e, ev, dayKey, dayIdx) {
    if (props.readOnly) return;
    e.stopPropagation();
    var touch = pointerIsTouch(e);
    var dur = evDuration(ev);
    var startMin = timeToMin(ev.time);
    var startX = e.clientX;
    var startY = e.clientY;
    var holdTimer = 0;
    var dragging = !touch;
    var aborted = false;
    var moved = false;
    var stopListen = null;
    if (!touch) e.preventDefault();
    var room = startMin + dur > 1440 ? SNAP : dur;
    dragRef.current = { kind: "move", id: ev.id, fromKey: dayKey, dayIdx: dayIdx, dur: dur, room: room, color: ev.color || ACCENT, title: ev.title };
    if (touch) {
      holdTimer = setTimeout(function() {
        holdTimer = 0;
        if (aborted) return;
        dragging = true;
        capturePointer(gridRef.current, e.pointerId);
        setPreview({ id: ev.id, dayIdx: dayIdx, minutes: startMin, dur: Math.min(dur, 1440 - startMin), color: ev.color || ACCENT, title: ev.title });
      }, PAINT_HOLD_MS);
    } else {
      capturePointer(gridRef.current, e.pointerId);
      setPreview({ id: ev.id, dayIdx: dayIdx, minutes: startMin, dur: Math.min(dur, 1440 - startMin), color: ev.color || ACCENT, title: ev.title });
    }

    function onMove(pe) {
      if (aborted || !dragRef.current) return;
      var dx = pe.clientX - startX;
      var dy = pe.clientY - startY;
      if (!dragging) {
        if (Math.abs(dx) > PAINT_SLOP || Math.abs(dy) > PAINT_SLOP) {
          aborted = true;
          clearTimeout(holdTimer);
          if (stopListen) stopListen();
          dragRef.current = null;
        }
        return;
      }
      if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
      var np = posFromPointer(pe.clientX, pe.clientY, dragRef.current.room);
      if (np) setPreview({ id: dragRef.current.id, dayIdx: np.dayIdx, minutes: np.minutes, dur: Math.min(dragRef.current.dur, 1440 - np.minutes), color: dragRef.current.color, title: dragRef.current.title });
    }
    function onUp(pe) {
      if (stopListen) stopListen();
      clearTimeout(holdTimer);
      releasePointer(gridRef.current, e.pointerId);
      if (aborted || !dragRef.current) return;
      var d = dragRef.current;
      dragRef.current = null;
      setPreview(null);
      if (!moved) { props.onEventClick(ev, dayKey); return; }
      var np = posFromPointer(pe.clientX, pe.clientY, d.room);
      if (np && props.onMove) {
        var mins = Math.max(0, Math.min(1440 - d.room, np.minutes));
        props.onMove(d.id, d.fromKey, np.key, minToTime(mins), d.dur);
        props.onSelectDay(np.key);
      }
    }
    stopListen = listenWindowPointers(onMove, onUp, function(pe) {
      if (!dragging) {
        aborted = true;
        clearTimeout(holdTimer);
        if (stopListen) stopListen();
        dragRef.current = null;
        setPreview(null);
        return;
      }
      onUp(pe);
    });
  }

  return (
    <div className="ch-wk">
      <div ref={scrollRef} className={"ch-wk-scroll" + (props.isMobile ? " ch-wk-scroll-h" : "")}>
        <div className={"ch-wk-board" + (props.isMobile ? " ch-wk-board--mob" : "")}>
          <div className="ch-wk-pin">
          <WeekStrip weekDays={weekDays} selected={props.selected} todayKey={props.todayKey} events={props.events} tasksByDue={props.tasksByDue} onTasksDay={props.onTasksDay} onSelectDay={props.onSelectDay} onFocusDay={props.onFocusDay} />
          {hasAllDay ? (
            <div className="ch-wk-allday" style={{ gridTemplateRows: "repeat(" + allDayLayout.lanes + ", 30px)" }}>
              <span className="ch-wk-allday-lbl" style={{ gridColumn: 1, gridRow: "1 / -1" }}>Dia todo</span>
              {weekDays.map(function(day, i) {
                var colOn = day === props.selected;
                return <div key={day} className={"ch-wk-allday-col" + (colOn ? " is-on" : "")} style={{ gridColumn: i + 2, gridRow: "1 / -1" }} />;
              })}
              {allDayLayout.spans.map(function(span) {
                var spanning = span.end > span.start;
                return (
                  <button key={span.id} type="button"
                    className={"ch-wk-allday-chip ui-tap" + (spanning ? " is-span" : "")}
                    style={{
                      "--ec": tint(span.ev.color || ACCENT),
                      gridColumn: (span.start + 2) + " / " + (span.end + 3),
                      gridRow: span.lane + 1,
                    }}
                    onClick={function(e) {
                      var rect = e.currentTarget.getBoundingClientRect();
                      var cols = span.end - span.start + 1;
                      var ratio = rect.width ? (e.clientX - rect.left) / rect.width : 0;
                      var offset = Math.min(cols - 1, Math.max(0, Math.floor(ratio * cols)));
                      var dayIndex = span.start + offset;
                      var day = weekDays[dayIndex] || span.dayKey;
                      var match = (props.events[day] || []).find(function(ev) { return span.ids.indexOf(ev.id) >= 0; });
                      props.onSelectDay(day);
                      props.onEventClick(match || span.ev, day);
                    }}>
                    {span.ev.title || "Sem título"}
                  </button>
                );
              })}
            </div>
          ) : null}
          </div>
          <div className="ch-wk-grid">
            <div className="ch-wk-gutter">
              {Array.from({ length: HOURS }, function(_, h) {
                return (
                  <span key={h} className="ch-wk-gutter-lbl" style={{ top: h * WK_HOUR_H - 9, display: h ? "block" : "none" }}>{pad(h)}:00</span>
                );
              })}
            </div>
            <div ref={gridRef} className="ch-wk-cols">
            {weekDays.map(function(k, dayIdx) {
              var laid = layoutDayEvents(props.events[k] || []);
              var isOn = k === props.selected;
              var isToday = k === props.todayKey;
              return (
                <div key={k} className={"ch-wk-col" + (isOn ? " is-on" : "") + (isToday ? " is-today" : "") + (preview && preview.kind === "create" && preview.dayIdx === dayIdx ? " is-paint" : "")}
                  onPointerDown={function(e) {
                    if (e.target !== e.currentTarget && !e.target.classList.contains("ch-wk-hour")) return;
                    onColPointerDown(e, dayIdx);
                  }}>
                  {Array.from({ length: HOURS }, function(_, h) {
                    return (
                      <div key={h} className="ch-wk-hour" style={{ top: h * WK_HOUR_H, height: WK_HOUR_H }}
                        onPointerDown={function(e) { e.stopPropagation(); onColPointerDown(e, dayIdx); }} />
                    );
                  })}
                  {nowLine && nowLine.dayIdx === dayIdx ? (
                    <div className="ch-wk-now" style={{ top: nowLine.top }}><span className="ch-wk-now-dot" /></div>
                  ) : null}
                  {laid.map(function(seg) {
                    var ev = seg.ev;
                    if (preview && preview.id === ev.id) return null;
                    var c = tint(ev.color || ACCENT);
                    var top = (seg.start / 60) * WK_HOUR_H;
                    var h = Math.max(20, (Math.min(seg.dur, 1440 - seg.start) / 60) * WK_HOUR_H - 1);
                    var compact = h < 42;
                    var isEdit = props.editId === ev.id;
                    var open = isOpenEnd(ev);
                    var cols = Math.max(1, seg.cols);
                    var span = Math.max(1, seg.span || 1);
                    return (
                      <div key={ev.id} className={"ch-wk-ev" + (isEdit ? " is-edit" : "") + (open ? " ch-wk-ev--open" : "") + (ev.carry ? " ch-wk-ev--cont" : "") + (compact ? " is-short" : "")} style={{
                        "--ec": c, top: top, height: h,
                        left: "calc(" + (seg.col / cols * 100) + "% + 1px)",
                        width: "calc(" + (span / cols * 100) + "% - 2px)",
                      }} onPointerDown={function(e) {
                        if (ev.carry) { e.stopPropagation(); props.onEventClick(ev, k); return; }
                        onEvPointerDown(e, ev, k, dayIdx);
                      }}>
                        <div className="ch-wk-ev-body">
                          <p className="ch-wk-ev-n">{ev.title || "Sem título"}</p>
                          {!compact ? <p className="ch-wk-ev-t">{ev.carry ? carryLabel(ev) : open ? (ev.time + " →") : ev.time + nightTail(ev)}</p> : null}
                        </div>
                      </div>
                    );
                  })}
                  {preview && preview.dayIdx === dayIdx ? (
                    <div className="ch-wk-ev ch-wk-ev--ghost" style={{
                      "--ec": tint(preview.color),
                      top: (preview.minutes / 60) * WK_HOUR_H,
                      height: Math.max(20, (preview.dur / 60) * WK_HOUR_H - 1),
                      left: 1, right: 1,
                    }}>
                      <div className="ch-wk-ev-body"><p className="ch-wk-ev-n">{preview.title || "Mover"}</p></div>
                    </div>
                  ) : null}
                </div>
              );
            })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function DayTaskBtn(props) {
  var n = props.count || 0;
  if (!n) return null;
  return (
    <button type="button" className="ch-day-tasks ui-tap" title={n + (n === 1 ? " tarefa" : " tarefas") + " com prazo neste dia"}
      aria-label={"Ver " + n + " tarefas"}
      onClick={function(e) {
        e.stopPropagation();
        e.preventDefault();
        if (props.onOpen) props.onOpen();
      }}>
      <CheckIcon size={12} /><span>{n}</span>
    </button>
  );
}

function DayTasksSheet(props) {
  if (!props.open) return null;
  var label = dueDayLabel(props.dayKey, props.todayKey);
  return (
    <div className="ui-sheet-bg" onClick={function(e) { if (e.target === e.currentTarget) props.onClose(); }}>
      <div className="ui-sheet" role="dialog" aria-modal="true" aria-label={"Tarefas, " + label}>
        <div className="ui-sheet-hd">
          <h2>Tarefas para {label.toLocaleLowerCase("pt-PT")}</h2>
          <button type="button" className="ui-x" aria-label="Fechar" onClick={props.onClose}><CloseIcon size={18} /></button>
        </div>
        <div className="ui-sheet-body">
          {(props.tasks || []).map(function(t) {
            return (
              <button key={t.id} type="button" className="ch-task-row" onClick={props.onOpenTasks}>
                {t.title || "Sem título"}
                <span>{t.column === "today" ? "Hoje" : t.column === "inbox" ? "Entrada" : t.column === "week" ? "Esta semana" : ""}</span>
              </button>
            );
          })}
        </div>
        <div className="ui-sheet-foot">
          <button type="button" className="is-primary" onClick={props.onOpenTasks}>Abrir tarefas</button>
        </div>
      </div>
    </div>
  );
}

function MonthBoard(props) {
  var cells = useMemo(function() { return monthDayKeys(props.view); }, [props.view]);
  var compact = !!props.compactDots;
  return (
    <div className="ch-month">
      <div className="ch-month-grid">
        {WEEKDAYS.map(function(w) {
          return <div key={w} className="ch-month-wd">{compact ? w.slice(0, 1) : w}</div>;
        })}
        {cells.map(function(cell, i) {
          var k = cell.key;
          var evs = props.events[k] || [];
          var isOn = k === props.selected;
          var isToday = k === props.todayKey;
          var extra = evs.length - 3;
          return (
            <div key={k + i} role="button" tabIndex={0}
              className={"ch-month-cell" + (cell.outside ? " is-out" : "") + (isOn ? " is-on" : "") + (isToday ? " is-today" : "")}
              onClick={function() { props.onSelectDay(k, cell); }}
              onKeyDown={function(e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); props.onSelectDay(k, cell); } }}>
              <div className="ch-month-top">
                <span className="ch-month-n">{cell.d}</span>
                <DayTaskBtn count={(props.tasksByDue[k] || []).length} onOpen={function() { props.onTasksDay(k); }} />
              </div>
              {compact ? (
                <span className="ch-month-dots">
                  {evs.slice(0, 3).map(function(ev, j) {
                    return <i key={j} className="ch-month-dot" style={{ "--ec": tint(ev.color || ACCENT) }} />;
                  })}
                </span>
              ) : (
                <span className="ch-month-evs">
                  {evs.slice(0, 3).map(function(ev) {
                    return (
                      <span key={ev.id} className="ch-month-ev" style={{ "--ec": tint(ev.color || ACCENT) }}
                        onClick={function(e) {
                          e.stopPropagation();
                          if (props.onEventClick) props.onEventClick(ev, k);
                        }}>
                        {ev.title || "Sem título"}
                      </span>
                    );
                  })}
                  {extra > 0 ? <span className="ch-month-more">+{extra}</span> : null}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MonthRail(props) {
  var cells = useMemo(function() { return monthDayKeys(props.view); }, [props.view]);
  var railRef = useRef(null);
  useEffect(function() {
    var el = railRef.current;
    if (!el) return;
    var btn = el.querySelector("[data-sel='1']");
    if (btn && btn.scrollIntoView) btn.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [props.selected, props.view]);
  return (
    <div ref={railRef} className="ch-rail" role="tablist">
      {cells.filter(function(c) { return !c.outside; }).map(function(cell) {
        var k = cell.key;
        var hasEv = (props.events[k] || []).length > 0;
        var isOn = k === props.selected;
        var isToday = k === props.todayKey;
        var dow = WEEKDAYS[(new Date(cell.y, cell.m, cell.d).getDay() + 6) % 7];
        return (
          <button key={k} type="button" role="tab" aria-selected={isOn} data-sel={isOn ? "1" : "0"}
            className={"ch-rail-day ui-tap" + (isOn ? " is-on" : "") + (isToday ? " is-today" : "") + (hasEv ? " has-ev" : "")}
            onClick={function() { props.onSelectDay(k, cell); }}>
            <span className="ch-rail-dow">{dow}</span>
            <span className="ch-rail-row">
              <span className="ch-rail-n">{cell.d}</span>
              <DayTaskBtn count={(props.tasksByDue[k] || []).length} onOpen={function() { props.onTasksDay(k); }} />
            </span>
            <span className="ch-rail-dot" />
          </button>
        );
      })}
    </div>
  );
}

function MobileAgenda(props) {
  var list = sortEvents(props.events[props.dayKey] || []);
  return (
    <div className="ch-agenda">
      {list.length === 0 ? (
        <p className="ch-ag-empty">Dia livre, sem nada marcado.</p>
      ) : (
        <div className="ch-ag-list">
          {list.map(function(ev) {
            return (
              <button key={ev.id} type="button" className="ch-ag-card" style={{ "--ec": tint(ev.color || ACCENT) }}
                onClick={function() { props.onEventClick(ev, props.dayKey); }}>
                <span className="ch-ag-bar" />
                <span className="ch-ag-txt">
                  <p className="ch-ag-title">{ev.title || "Sem título"}</p>
                  {ev.notes ? <p className="ch-ag-notes">{ev.notes}</p> : null}
                </span>
                <span className="ch-ag-when">{ev.allDay ? "Dia todo" : ev.carry ? carryLabel(ev) : isOpenEnd(ev) ? ((ev.time || "") + " →") : (ev.time || "") + nightTail(ev)}</span>
              </button>
            );
          })}
        </div>
      )}
      <button type="button" className="ch-ag-add" onClick={function() { props.onAdd(); }}><PlusIcon size={16} />Novo evento neste dia</button>
    </div>
  );
}

function EventSheet(props) {
  if (!props.open) return null;
  var p = props;
  var ev = p.draft;
  var baseDow = weekdayIndex(p.dayKey);
  var repeatDays = p.repeatDays || emptyRepeatDays();
  var endDay = ev.endDay || p.dayKey;
  var span = spanMinutes(p.dayKey, ev.time || "09:00", endDay, ev.endTime || "10:00");
  var ends = eventEnd(p.dayKey, ev.time || "09:00", span);
  var endHint = ends.days
    ? "Acaba " + (ends.days === 1 ? "no dia seguinte" : new Date(ends.day + "T12:00:00").toLocaleDateString("pt-PT", { weekday: "long", day: "numeric", month: "short" })) + " às " + ends.time + ", " + durationLabel(span)
    : "";

  /** Um fim antes do início passa para o dia seguinte; se deixar de ser preciso, volta. */
  function withTimes(patch) {
    var next = Object.assign({}, ev, patch);
    var day = next.endDay || p.dayKey;
    var before = timeToMin(next.endTime || "00:00") <= timeToMin(next.time || "00:00");
    if (day === p.dayKey && before) {
      next.endDay = shiftDayKey(p.dayKey, 1);
      next.autoEnd = true;
    } else if (next.autoEnd && !before && dayGap(p.dayKey, day) === 1) {
      next.endDay = p.dayKey;
      next.autoEnd = false;
    }
    return next;
  }

  return (
    <div className="ui-sheet-bg" onClick={function(e) { if (e.target === e.currentTarget) p.onClose(); }}>
      <div className="ui-sheet" role="dialog" aria-modal="true" aria-label={p.isEdit ? "Editar evento" : "Novo evento"}>
        <div className="ui-sheet-hd">
          <h2>{p.isEdit ? "Editar evento" : "Novo evento"}</h2>
          <button type="button" className="ui-x" aria-label="Fechar" onClick={p.onClose}><CloseIcon size={18} /></button>
        </div>
        <div className="ui-sheet-body">
          <input className="ch-in ui-in ch-title-in" value={ev.title} onChange={function(e) { p.setDraft(Object.assign({}, ev, { title: e.target.value })); }}
            placeholder="O que vais marcar?" aria-label="Título" autoFocus onKeyDown={function(e) { if (e.key === "Enter") p.onSave(); if (e.key === "Escape") p.onClose(); }} />

          <div className="ch-togs">
            <button type="button" role="switch" aria-checked={!!ev.allDay} className={"ch-tog" + (ev.allDay ? " is-on" : "")} onClick={function() {
              p.setDraft(Object.assign({}, ev, { allDay: !ev.allDay, openEnd: ev.allDay ? ev.openEnd : false }));
            }}>Dia todo<i className="ui-switch" aria-hidden="true" /></button>
            {!ev.allDay ? (
              <button type="button" role="switch" aria-checked={!!ev.openEnd} className={"ch-tog" + (ev.openEnd ? " is-on" : "")} onClick={function() {
                var on = !ev.openEnd;
                var dur = Math.max(SNAP, Number(ev.duration) || durationFromTimes(ev.time, ev.endTime) || 30);
                p.setDraft(Object.assign({}, ev, {
                  openEnd: on,
                  allDay: false,
                  duration: dur,
                  endTime: on ? ev.endTime : addMinutes(ev.time || "09:00", dur),
                }));
              }}>Sem hora de fim<i className="ui-switch" aria-hidden="true" /></button>
            ) : null}
          </div>

          <div className="ch-row2">
            <label style={ev.allDay ? { gridColumn: "1 / -1" } : null}>
              <span className="ui-lbl">{ev.allDay || ev.openEnd ? "Dia" : "Começa"}</span>
              <input type="date" className="ch-in ui-in" value={p.dayKey}
                onChange={function(e) { if (e.target.value) p.onDayChange(e.target.value); }} />
            </label>
            {!ev.allDay ? (
              <label>
                <span className="ui-lbl">Às</span>
                <input type="time" className="ch-in ui-in" value={ev.time || "09:00"}
                  onChange={function(e) { p.setDraft(ev.openEnd ? Object.assign({}, ev, { time: e.target.value }) : withTimes({ time: e.target.value })); }} />
              </label>
            ) : null}
            {!ev.allDay && !ev.openEnd ? (
              <>
                <label>
                  <span className="ui-lbl">Acaba</span>
                  <input type="date" className="ch-in ui-in ch-end-day" value={endDay} min={p.dayKey}
                    onChange={function(e) { if (e.target.value) p.setDraft(Object.assign({}, ev, { endDay: e.target.value < p.dayKey ? p.dayKey : e.target.value, autoEnd: false })); }} />
                </label>
                <label>
                  <span className="ui-lbl">Às</span>
                  <input type="time" className="ch-in ui-in" value={ev.endTime || "10:00"}
                    onChange={function(e) { p.setDraft(withTimes({ endTime: e.target.value })); }} />
                </label>
              </>
            ) : null}
          </div>
          {!ev.allDay && !ev.openEnd && endHint ? <p className="ch-hint">{endHint}</p> : null}

          {!ev.allDay && ev.openEnd ? (
            <>
              <p className="ui-lbl">Duração mínima</p>
              <div className="ui-chips">
                {MIN_DURS.map(function(m) {
                  var on = Math.max(SNAP, Number(ev.duration) || 30) === m;
                  return (
                    <button key={m} type="button" className={"ui-chip" + (on ? " is-on" : "")} aria-pressed={on}
                      onClick={function() { p.setDraft(Object.assign({}, ev, { duration: m })); }}>
                      {durationLabel(m)}
                    </button>
                  );
                })}
              </div>
            </>
          ) : null}

          <p className="ui-lbl">Cor</p>
          <div className="ch-colors">
            {COLORS.map(function(c) {
              return (
                <button key={c} type="button" className={"ch-color" + (ev.color === c ? " is-on" : "")} aria-pressed={ev.color === c}
                  style={{ background: tint(c), color: tint(c) }} onClick={function() { p.setDraft(Object.assign({}, ev, { color: c })); }} aria-label="Cor" />
              );
            })}
          </div>

          <label>
            <span className="ui-lbl">Notas</span>
            <textarea className="ch-in ui-in" rows={3} value={ev.notes || ""} placeholder="Opcional"
              onChange={function(e) { p.setDraft(Object.assign({}, ev, { notes: e.target.value })); }}
              style={{ resize: "vertical", lineHeight: 1.5 }} />
          </label>

          <p className="ui-lbl">Repetir noutros dias desta semana</p>
          <div className="ch-rep">
            {WEEKDAYS.map(function(w, i) {
              var isBase = i === baseDow;
              var on = repeatDays[i];
              return (
                <button key={w} type="button" aria-pressed={isBase || on}
                  className={"ui-chip" + (isBase ? " is-base" : on ? " is-on" : "")}
                  title={isBase ? "Dia do evento" : "Copiar para " + w}
                  onPointerDown={function(e) { e.stopPropagation(); }}
                  onClick={function(e) {
                    e.stopPropagation();
                    if (!isBase) p.toggleRepeat(i);
                  }}>{w}</button>
              );
            })}
          </div>
          {ev.allDay ? <p className="ch-hint">Dias seguidos aparecem como uma só faixa no topo da semana.</p> : null}
        </div>
        <div className="ui-sheet-foot">
          {p.isEdit ? <button type="button" className="ui-x is-del ch-foot-del" onClick={p.onDelete} aria-label="Apagar evento" title="Apagar evento"><TrashIcon size={18} /></button> : null}
          {p.isEdit ? <button type="button" className="ui-line-btn" onClick={p.onDuplicate}>Duplicar</button> : null}
          <button type="button" className="is-primary" onClick={p.onSave}>{p.isEdit ? "Guardar" : "Criar evento"}</button>
        </div>
      </div>
    </div>
  );
}

function freshTodayParts() {
  var t = new Date();
  return { y: t.getFullYear(), m: t.getMonth(), d: t.getDate(), key: dateKey(t.getFullYear(), t.getMonth(), t.getDate()) };
}

export default function Calendar() {
  var navigate = useNavigate();
  var vwS = useState(typeof window !== "undefined" ? window.innerWidth : 1024);
  var isMobile = vwS[0] < COMPACT_BP;
  var isTouch = hasTouchPrimary();
  var todayS = useState(freshTodayParts);
  var todayKey = todayS[0].key;

  var viewS = useState(function() {
    var t = freshTodayParts();
    return { y: t.y, m: t.m };
  });
  var view = viewS[0], setView = viewS[1];
  var selS = useState(todayKey);
  var selected = selS[0], setSelected = selS[1];
  var evS = useState({});
  var events = evS[0], setEvents = evS[1];
  var taskS = useState([]);
  var tasks = taskS[0], setTasks = taskS[1];
  var taskDayS = useState(null);
  var taskDayKey = taskDayS[0], setTaskDayKey = taskDayS[1];
  var loadedS = useState(false);
  var loaded = loadedS[0], setLoaded = loadedS[1];
  var modeS = useState(function() {
    return (typeof window !== "undefined" && window.innerWidth < COMPACT_BP) ? "month" : "week";
  });
  var mode = modeS[0], setMode = modeS[1];
  var focusS = useState(null);
  var focusDay = focusS[0], setFocusDay = focusS[1];
  var isPad = detectPad(vwS[0]);
  var navDirS = useState(0);
  var navDir = navDirS[0], setNavDir = navDirS[1];
  var scrollNowS = useState(0);
  var scrollNow = scrollNowS[0], bumpScrollNow = scrollNowS[1];
  var sheetS = useState(null);
  var sheet = sheetS[0], setSheet = sheetS[1];
  var stageRef = useRef(null);
  var skipSaveRef = useRef(false);
  var didHydrateRef = useRef(false);
  var eventsRef = useRef(events);
  eventsRef.current = events;

  var weekDays = useMemo(function() { return weekKeys(selected); }, [selected]);
  var shown = useMemo(function() { return carryOver(events); }, [events]);
  var tasksByDue = useMemo(function() { return indexTasksByDue(tasks); }, [tasks]);
  var taskSheetList = useMemo(function() {
    return taskDayKey ? tasksWithDueOn(tasks, taskDayKey) : [];
  }, [tasks, taskDayKey]);
  var selParsed = parseKey(selected);
  var dayDate = new Date(selParsed.y, selParsed.m, selParsed.d);

  useEffect(function() {
    Promise.all([
      calendarStore.loadEvents(),
      tasksStore.loadTasksLocal().catch(function() { return []; }),
    ]).then(function(ready) {
      skipSaveRef.current = true;
      setEvents(ready[0]);
      setTasks(ready[1] || []);
      setLoaded(true);
    });
  }, []);

  useCloudSync({
    tables: ["tasks"],
    intervalMs: 5000,
    shouldSkip: function() { return !loaded || isCloudPullPaused("tasks"); },
    onPull: function() {
      return tasksStore.loadTasksLocal().then(function(data) { setTasks(data || []); });
    },
  });

  useEffect(function() {
    if (!loaded) return;
    return onSync(function(detail) {
      if (!detail || !detail.forceLocal) return;
      var table = detail.table;
      if (table && table !== "*" && table !== "tasks") return;
      tasksStore.loadTasksLocal().then(function(data) { setTasks(data || []); });
    });
  }, [loaded]);

  function openTasksDay(k) {
    if ((tasksByDue[k] || []).length) setTaskDayKey(k);
  }

  function closeTasksDay() {
    setTaskDayKey(null);
  }

  function goTasksModule() {
    closeTasksDay();
    navigate("/tasks");
  }

  useCloudSync({
    tables: ["calendar_events"],
    intervalMs: 4000,
    shouldSkip: function() { return !loaded || isCloudPullPaused("calendar_events"); },
    onPull: function() {
      return calendarStore.loadEvents().then(function(data) {
        skipSaveRef.current = true;
        setEvents(data);
      });
    },
    onPush: function() {
      if (!loaded || skipSaveRef.current || isCloudPullPaused("calendar_events")) return Promise.resolve();
      return calendarStore.saveEvents(eventsRef.current);
    },
  });

  useEffect(function() {
    if (!loaded) return;
    return onSync(function(detail) {
      if (!detail || !detail.forceLocal) return;
      var table = detail.table;
      if (table && table !== "*" && table !== "calendar_events") return;
      skipSaveRef.current = true;
      calendarStore.loadEvents().then(function(data) {
        setEvents(data || {});
        setTimeout(function() { skipSaveRef.current = false; }, 300);
      });
    });
  }, [loaded]);

  useEffect(function() {
    function tickToday() { todayS[1](freshTodayParts()); }
    tickToday();
    var id = setInterval(tickToday, 60000);
    return function() { clearInterval(id); };
  }, []);

  useEffect(function() {
    var p = parseKey(selected);
    setView(function(v) {
      if (v.y === p.y && v.m === p.m) return v;
      return { y: p.y, m: p.m };
    });
  }, [selected]);

  useEffect(function() {
    function onResize() { vwS[1](window.innerWidth); }
    window.addEventListener("resize", onResize);
    return function() { window.removeEventListener("resize", onResize); };
  }, []);

  useEffect(function() {
    if (isMobile && mode === "week") setMode("month");
    if (isMobile) setFocusDay(null);
  }, [isMobile]);

  useEffect(function() {
    if (!loaded) return;
    if (!didHydrateRef.current) {
      didHydrateRef.current = true;
      skipSaveRef.current = false;
      return;
    }
    if (skipSaveRef.current) {
      skipSaveRef.current = false;
      return;
    }
    calendarStore.saveEvents(events);
  }, [events, loaded]);

  function shiftWeek(delta) {
    setNavDir(delta > 0 ? 1 : -1);
    var p = parseKey(selected);
    var d = new Date(p.y, p.m, p.d + delta * 7);
    setSelected(dateKey(d.getFullYear(), d.getMonth(), d.getDate()));
    setView({ y: d.getFullYear(), m: d.getMonth() });
  }

  function shiftDay(delta) {
    setNavDir(delta > 0 ? 1 : -1);
    var p = parseKey(selected);
    var d = new Date(p.y, p.m, p.d + delta);
    var key = dateKey(d.getFullYear(), d.getMonth(), d.getDate());
    setSelected(key);
    setView({ y: d.getFullYear(), m: d.getMonth() });
    setFocusDay(function(cur) { return cur ? key : null; });
  }

  function goToday() {
    var t = freshTodayParts();
    todayS[1](t);
    setNavDir(0);
    setSelected(t.key);
    setView({ y: t.y, m: t.m });
    setFocusDay(function(cur) { return cur ? t.key : null; });
  }

  function jumpNow() {
    bumpScrollNow(function(n) { return n + 1; });
    if (mode === "week") {
      if (weekDays.indexOf(todayKey) < 0) goToday();
      else {
        if (selected !== todayKey) setSelected(todayKey);
        setFocusDay(function(cur) { return cur ? todayKey : null; });
      }
      return;
    }
    if (selected !== todayKey) goToday();
  }

  var weekRangeLabel = useMemo(function() { return formatWeekRange(weekDays); }, [weekDays]);

  function shiftMonth(delta) {
    setNavDir(delta > 0 ? 1 : -1);
    var m = view.m + delta;
    var y = view.y;
    if (m < 0) { m = 11; y--; }
    if (m > 11) { m = 0; y++; }
    var last = new Date(y, m + 1, 0).getDate();
    var d = Math.min(selParsed.d, last);
    setView({ y: y, m: m });
    setSelected(dateKey(y, m, d));
  }

  var onSwipePrev = useCallback(function() {
    if (mode === "week" && !focusDay) shiftWeek(-1);
    else if (mode === "month") shiftMonth(-1);
    else shiftDay(-1);
  }, [mode, selected, view, selParsed.d, focusDay]);
  var onSwipeNext = useCallback(function() {
    if (mode === "week" && !focusDay) shiftWeek(1);
    else if (mode === "month") shiftMonth(1);
    else shiftDay(1);
  }, [mode, selected, view, selParsed.d, focusDay]);

  useEffect(function() {
    var el = stageRef.current;
    if (!el || mode === "week") return;
    return attachSwipe(el, { onSwipeLeft: onSwipeNext, onSwipeRight: onSwipePrev });
  }, [onSwipePrev, onSwipeNext, mode]);

  useEffect(function() {
    function onKey(e) {
      if (sheet) return;
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
      if (e.key === "ArrowLeft") { e.preventDefault(); onSwipePrev(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); onSwipeNext(); }
      else if (e.key === "t" || e.key === "T") { e.preventDefault(); goToday(); }
      else if (e.key === "n" || e.key === "N") { e.preventDefault(); jumpNow(); }
      else if (e.key === "c" || e.key === "C") { e.preventDefault(); openCreate(); }
    }
    window.addEventListener("keydown", onKey);
    return function() { window.removeEventListener("keydown", onKey); };
  }, [sheet, onSwipePrev, onSwipeNext, selected]);

  function selectDay(k, cell) {
    setSelected(k);
    if (cell && cell.outside) setView({ y: cell.y, m: cell.m });
    else {
      var p = parseKey(k);
      setView({ y: p.y, m: p.m });
    }
    setFocusDay(function(cur) { return cur ? k : null; });
    if (mode === "month" && !isMobile) setMode("line");
  }

  function openDayFocus(k) {
    var p = parseKey(k);
    setSelected(k);
    setView({ y: p.y, m: p.m });
    setFocusDay(k);
    setMode("week");
    setNavDir(0);
  }

  function closeDayFocus() {
    setFocusDay(null);
    setMode("week");
    setNavDir(0);
  }

  function openCreate(slotMin, endMin, dayKey) {
    var key = dayKey || selected;
    var t = slotMin != null ? minToTime(slotMin) : "09:00";
    var end = endMin != null ? minToTime(endMin) : addMinutes(t, 60);
    if (timeToMin(end) <= timeToMin(t)) end = addMinutes(t, 60);
    if (dayKey) setSelected(dayKey);
    setSheet({
      isEdit: false,
      dayKey: key,
      repeatDays: emptyRepeatDays(),
      draft: { id: uid(), title: "", notes: "", color: NEW_COLOR, allDay: false, openEnd: false, time: t, endTime: end, endDay: key, duration: Math.max(SNAP, durationFromTimes(t, end)) },
    });
  }

  function openEdit(ev, dayKey) {
    if (ev && ev.carry) {
      dayKey = ev.carry.from;
      ev = ev.carry.ev;
    }
    var ends = eventEnd(dayKey, ev.time || "09:00", evDuration(ev));
    setSelected(dayKey);
    var p = parseKey(dayKey);
    setView({ y: p.y, m: p.m });
    setSheet({
      isEdit: true,
      dayKey: dayKey,
      repeatDays: emptyRepeatDays(),
      draft: {
        id: ev.id, title: ev.title || "", notes: ev.notes || "", color: ev.color || NEW_COLOR,
        allDay: !!ev.allDay, openEnd: isOpenEnd(ev), time: ev.time || "09:00",
        duration: Math.max(SNAP, Number(ev.duration) || 30),
        endTime: isOpenEnd(ev) ? addMinutes(ev.time || "09:00", Math.max(SNAP, Number(ev.duration) || 30)) : (eventEndTime(ev) || addMinutes(ev.time || "09:00", evDuration(ev))),
        endDay: isOpenEnd(ev) || ev.allDay ? dayKey : ends.day,
      },
    });
  }

  function closeSheet() { setSheet(null); }

  function saveSheet() {
    if (!sheet || !sheet.draft.title.trim()) return;
    var minDur = Math.max(SNAP, Number(sheet.draft.duration) || 30);
    var item = {
      id: sheet.draft.id,
      title: sheet.draft.title.trim(),
      notes: (sheet.draft.notes || "").trim(),
      color: sheet.draft.color || NEW_COLOR,
      allDay: !!sheet.draft.allDay,
      openEnd: !sheet.draft.allDay && !!sheet.draft.openEnd,
      time: sheet.draft.allDay ? null : sheet.draft.time,
      duration: sheet.draft.allDay ? null : (sheet.draft.openEnd ? minDur : Math.max(SNAP, snapMin(spanMinutes(sheet.dayKey, sheet.draft.time, sheet.draft.endDay || sheet.dayKey, sheet.draft.endTime)))),
      updated: Date.now(),
    };
    var rep = sheet.repeatDays || emptyRepeatDays();
    var anchorWeek = weekKeys(sheet.dayKey);
    var targets = [sheet.dayKey];
    anchorWeek.forEach(function(k, i) {
      if (rep[i] && k !== sheet.dayKey) targets.push(k);
    });
    setEvents(function(prev) {
      var next = Object.assign({}, prev);
      if (sheet.isEdit) {
        Object.keys(next).forEach(function(k) {
          next[k] = (next[k] || []).filter(function(e) { return e.id !== item.id; });
          if (!next[k].length) delete next[k];
        });
      }
      targets.forEach(function(k) {
        var copy = Object.assign({}, item, { id: k === sheet.dayKey ? item.id : uid() });
        next[k] = sortEvents((next[k] || []).concat([copy]));
      });
      return next;
    });
    setSelected(sheet.dayKey);
    closeSheet();
  }

  function duplicateFromSheet() {
    if (!sheet || !sheet.isEdit) return;
    var dup = Object.assign({}, sheet.draft, { id: uid(), updated: Date.now() });
    var key = sheet.dayKey;
    setEvents(function(prev) {
      var next = Object.assign({}, prev);
      next[key] = sortEvents((next[key] || []).concat([dup]));
      return next;
    });
    closeSheet();
  }

  function deleteFromSheet() {
    if (!sheet || !sheet.isEdit) return;
    var id = sheet.draft.id;
    var next = Object.assign({}, events);
    Object.keys(next).forEach(function(k) {
      next[k] = (next[k] || []).filter(function(e) { return e.id !== id; });
      if (!next[k].length) delete next[k];
    });
    setEvents(next);
    calendarStore.deleteEventById(next, id).catch(function() {});
    closeSheet();
  }

  function moveEvent(id, fromKey, toKey, newTime, dur) {
    setEvents(function(prev) {
      var next = Object.assign({}, prev);
      var ev = null;
      next[fromKey] = (next[fromKey] || []).filter(function(e) {
        if (e.id === id) { ev = e; return false; }
        return true;
      });
      if (!ev) return prev;
      if (!next[fromKey] || !next[fromKey].length) delete next[fromKey];
      var updated = Object.assign({}, ev, {
        time: newTime,
        duration: isOpenEnd(ev) ? Math.max(SNAP, Number(ev.duration) || dur || 30) : dur,
        openEnd: isOpenEnd(ev),
        allDay: false,
        updated: Date.now(),
      });
      next[toKey] = sortEvents((next[toKey] || []).concat([updated]));
      return next;
    });
    setSelected(toKey);
  }

  function onSlotClick(dayKey, mins) {
    openCreate(mins, null, dayKey);
  }

  function onSlotRange(dayKey, startMin, endMin) {
    openCreate(startMin, endMin, dayKey);
  }

  if (!loaded) {
    return (
      <div className="ch-root">
        <style>{CHRO_CSS}</style>
        <div className="pl-screen"><PageLoader accent={ACCENT} label="Calendário" /></div>
      </div>
    );
  }

  var stageClass = "ch-stage" + (navDir > 0 ? " ch-stage--left" : navDir < 0 ? " ch-stage--right" : "");
  var monthName = new Date(view.y, view.m, 1).toLocaleDateString("pt-PT", { month: "long" });
  var headText = mode === "week" && !focusDay
    ? weekRangeLabel
    : mode === "month"
      ? firstUpper(monthName) + " de " + view.y
      : (selected === todayKey ? "Hoje, " : "") + dayDate.toLocaleDateString("pt-PT", { weekday: "long", day: "numeric", month: "long" });
  var navPrev = mode === "week" && !focusDay ? function() { shiftWeek(-1); } : mode === "month" ? function() { shiftMonth(-1); } : function() { shiftDay(-1); };
  var navNext = mode === "week" && !focusDay ? function() { shiftWeek(1); } : mode === "month" ? function() { shiftMonth(1); } : function() { shiftDay(1); };
  var navBackLabel = mode === "week" && !focusDay ? "Semana anterior" : mode === "month" ? "Mês anterior" : "Dia anterior";
  var navFwdLabel = mode === "week" && !focusDay ? "Semana seguinte" : mode === "month" ? "Mês seguinte" : "Dia seguinte";

  return (
    <div className={"ch-root" + (isPad ? " is-pad" : "")} data-scrollable style={{ "--mc": ACCENT }}>
      <style>{CHRO_CSS}</style>

      <header className="ch-head">
        <div className="ch-head-top">
          <div className="ch-brand">
            <HubBack />
            <div className="ch-brand-txt">
              <h1 className="mod-h1">Calendário</h1>
              <p className="ch-day-meta">{firstUpper(headText)}</p>
            </div>
          </div>
          <div className="ch-head-tools">
            <div className="ch-nav" aria-label="Navegar calendário">
              <button type="button" className="ui-x" onClick={navPrev} aria-label={navBackLabel} title={navBackLabel}><LeftIcon size={18} /></button>
              <button type="button" className="ch-nav-today" onClick={goToday}>Hoje</button>
              <button type="button" className="ui-x" onClick={navNext} aria-label={navFwdLabel} title={navFwdLabel}><RightIcon size={18} /></button>
              {focusDay ? <button type="button" className="ch-nav-today" onClick={closeDayFocus}>Voltar à semana</button> : null}
            </div>
            <Segmented label="Vista" value={mode} onChange={function(id) { setFocusDay(null); setMode(id); setNavDir(0); }}
              options={[{ id: "line", label: "Dia" }].concat(isMobile ? [] : [{ id: "week", label: "Semana" }], [{ id: "month", label: "Mês" }])} />
            {!isMobile ? (
              <button type="button" className="is-primary" onClick={function() { openCreate(); }}><PlusIcon size={16} />Novo evento</button>
            ) : null}
          </div>
        </div>
      </header>

      {mode === "line" ? (
        <MonthRail view={view} selected={selected} todayKey={todayKey} events={shown} tasksByDue={tasksByDue} onTasksDay={openTasksDay} onSelectDay={selectDay} />
      ) : null}

      <div className="ch-body">
        <div ref={stageRef} className={stageClass} key={mode}>
          {mode === "month" ? (
            isMobile ? (
              <div className="ch-month-org">
                <MonthBoard view={view} selected={selected} todayKey={todayKey} events={shown} tasksByDue={tasksByDue} onTasksDay={openTasksDay} onSelectDay={selectDay} compactDots />
                <h2 className="ch-ag-daylbl">{firstUpper(dayDate.toLocaleDateString("pt-PT", { weekday: "long", day: "numeric", month: "long" }))}</h2>
                <MobileAgenda dayKey={selected} events={shown} onEventClick={openEdit} onAdd={function() { openCreate(); }} />
              </div>
            ) : (
              <MonthBoard view={view} selected={selected} todayKey={todayKey} events={shown} tasksByDue={tasksByDue} onTasksDay={openTasksDay} onSelectDay={selectDay} onEventClick={openEdit} />
            )
          ) : mode === "week" && !isMobile && focusDay ? (
            <div className="ch-dayfocus">
              <WeekStrip plain weekDays={weekDays} selected={focusDay} todayKey={todayKey} events={shown} tasksByDue={tasksByDue} onTasksDay={openTasksDay} onSelectDay={selectDay} onFocusDay={openDayFocus} />
              <DayHalves dayKey={focusDay} todayKey={todayKey} events={shown} editId={sheet && sheet.isEdit ? sheet.draft.id : null}
                scrollNow={scrollNow} directPaint={isPad} readOnly={false}
                onEventClick={openEdit} onSlotClick={onSlotClick} onSlotRange={onSlotRange} onMove={moveEvent} />
            </div>
          ) : mode === "week" && !isMobile ? (
            <WeekPlanner weekDays={weekDays} selected={selected} todayKey={todayKey} events={shown} tasksByDue={tasksByDue} onTasksDay={openTasksDay}
              isMobile={isMobile} directPaint={isPad} scrollNow={scrollNow} editId={sheet && sheet.isEdit ? sheet.draft.id : null}
              readOnly={false} onSelectDay={selectDay} onFocusDay={openDayFocus} onEventClick={openEdit} onSlotClick={onSlotClick} onSlotRange={onSlotRange} onMove={moveEvent} />
          ) : isMobile ? (
            <MobileAgenda dayKey={selected} events={shown} onEventClick={openEdit} onAdd={function() { openCreate(); }} />
          ) : (
            <DayStream dayKey={selected} todayKey={todayKey} events={shown} editId={sheet && sheet.isEdit ? sheet.draft.id : null}
              scrollNow={scrollNow} directPaint={isPad} readOnly={false}
              onEventClick={openEdit} onSlotClick={onSlotClick} onSlotRange={onSlotRange} onMove={moveEvent} />
          )}
        </div>
      </div>

      {isMobile || isTouch ? (
        <button type="button" className="ch-fab ui-tap" onClick={function() { openCreate(); }} aria-label="Novo evento"><PlusIcon size={24} /></button>
      ) : null}

      <DayTasksSheet open={!!taskDayKey} dayKey={taskDayKey || todayKey} todayKey={todayKey} tasks={taskSheetList} onClose={closeTasksDay} onOpenTasks={goTasksModule} />

      {sheet ? (
        <EventSheet
          open={true}
          isEdit={sheet.isEdit}
          dayKey={sheet.dayKey}
          draft={sheet.draft}
          setDraft={function(d) { setSheet(Object.assign({}, sheet, { draft: d })); }}
          repeatDays={sheet.repeatDays}
          toggleRepeat={function(i) {
            if (!sheet || i === weekdayIndex(sheet.dayKey)) return;
            setSheet(function(prev) {
              if (!prev) return prev;
              var n = (prev.repeatDays || emptyRepeatDays()).slice();
              n[i] = !n[i];
              return Object.assign({}, prev, { repeatDays: n });
            });
          }}
          onDayChange={function(k) {
            var endDay = sheet.draft.endDay ? shiftDayKey(sheet.draft.endDay, dayGap(sheet.dayKey, k)) : k;
            setSheet(Object.assign({}, sheet, { dayKey: k, repeatDays: emptyRepeatDays(), draft: Object.assign({}, sheet.draft, { endDay: endDay }) }));
            setSelected(k);
            var p = parseKey(k);
            setView({ y: p.y, m: p.m });
          }}
          onSave={saveSheet}
          onDuplicate={duplicateFromSheet}
          onDelete={deleteFromSheet}
          onClose={closeSheet}
        />
      ) : null}
    </div>
  );
}
