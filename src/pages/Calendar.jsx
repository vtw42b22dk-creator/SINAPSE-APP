/* eslint-disable no-unused-vars, no-empty */
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import * as calendarStore from "../lib/calendarStore";
import * as tasksStore from "../lib/tasksStore";
import { dueDayLabel, indexTasksByDue, tasksWithDueOn } from "../lib/taskDue";
import { useCloudSync } from "../lib/useCloudSync";
import { MICRO_CSS, attachSwipe } from "../lib/microUi";
import { PageLoader } from "../components/PageLoader";
import { HubBack, HUB_BACK_CSS } from "../components/HubBack";
import { moduleColor, moduleGlow, MODULE_GLOW_CSS } from "../lib/theme";
import { carryOver, dayGap, eventEnd, layoutAllDaySpans, shiftDayKey, spanMinutes } from "../lib/calendarSpans";
import { isCloudPullPaused } from "../lib/cloudSyncGuard";
import { onSync } from "../lib/syncEvents";
import { hasTouchPrimary, COMPACT_BP } from "../lib/mobileUi";

var ACCENT = moduleColor("calendar");
var WEEKDAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
var COLORS = ["#E6E6E9", "#A0A0A8", "#8FB39B", "#C4A57C", "#C08C8C", "#8FA8C4"];
var HOUR_H = 56;
var WK_HOUR_H = 48;
var HOURS = 24;
var WK_START = 6;
var SNAP = 15;
var MIN_DURS = [15, 30, 45, 60, 90, 120, 180];

var CHRO_CSS_END = ".ch-end-hint{margin:8px 0 0;font-size:12px;color:#A0A0A8;line-height:1.45}.ch-wk-ev--cont{opacity:.78}";
var CHRO_CSS = [
  MICRO_CSS,
  MODULE_GLOW_CSS,
  "@keyframes chIn{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}",
  "@keyframes chSlideL{from{opacity:0;transform:translateX(32px)}to{opacity:1;transform:none}}",
  "@keyframes chSlideR{from{opacity:0;transform:translateX(-32px)}to{opacity:1;transform:none}}",
  "@keyframes chNow{0%,100%{opacity:1}50%{opacity:.6}}",
  "@keyframes chDrift{0%,100%{transform:translate(0,0) scale(1)}50%{transform:translate(-4%,4%) scale(1.08)}}",
  ".ch-root{height:100%;min-height:0;display:flex;flex-direction:column;background:transparent;color:#EDE8DF;font-family:'Manrope',sans-serif;overflow:clip;position:relative}",
  ".ch-glow{position:absolute;border-radius:50%;pointer-events:none;filter:blur(90px);opacity:.55;z-index:0;animation:chDrift 20s ease-in-out infinite;transition:background 1s var(--ease)}",
  ".ch-glow--a{width:440px;height:440px;top:-10%;right:-8%}",
  ".ch-glow--b{width:320px;height:320px;bottom:6%;left:-6%;opacity:.32;animation-delay:-9s}",
  ".ch-head{flex-shrink:0;padding:14px 22px 12px;display:flex;flex-direction:column;gap:10px;border-bottom:none;z-index:30;position:relative;background:rgba(255,255,255,.1);backdrop-filter:blur(40px) saturate(1.85);-webkit-backdrop-filter:blur(40px) saturate(1.85);box-shadow:inset 0 1px 0 rgba(255,255,255,.45);border-radius:0}",
  ".ch-head-top{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}",
  ".ch-brand{display:flex;align-items:center;gap:12px;min-width:0}",
  ".ch-brand-txt{min-width:0}",
  ".ch-brand h1{margin:0;font-family:'Syne',sans-serif;font-size:22px;font-weight:700;letter-spacing:-.04em;line-height:1.15;color:#fff;text-transform:none}",
  ".ch-head-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap}",
  ".ch-new{padding:8px 14px;border:1px solid color-mix(in srgb,var(--mc) 40%,transparent);background:color-mix(in srgb,var(--mc) 12%,transparent);color:var(--mc);font-family:'Manrope',sans-serif;font-size:13px;font-weight:600;cursor:pointer;border-radius:999px}",
  ".ch-new:hover{background:color-mix(in srgb,var(--mc) 20%,transparent)}",
  ".ch-hero{min-width:0}",
  ".ch-day-num,.ch-month-title,.ch-week-hero{display:none}",
  ".ch-day-meta{margin:4px 0 0;font-size:13px;color:#8A857C;text-transform:capitalize;letter-spacing:.01em;line-height:1.35}",
  ".ch-day-meta em{font-style:normal;color:var(--mc);font-size:11px;letter-spacing:.08em;text-transform:uppercase;margin-right:8px;font-weight:600}",
  ".ch-hero-nav{display:flex;align-items:center;gap:10px;flex-wrap:wrap}",
  ".ch-nav{display:inline-flex;align-items:center;gap:6px;flex-shrink:0}",
  ".ch-nav-btn{width:36px;height:36px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);color:#A0988C;border-radius:50%;cursor:pointer;font-size:18px;line-height:1;padding:0}",
  ".ch-nav-btn:hover{color:#EDE8DF;background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.18)}",
  ".ch-nav-today{padding:7px 12px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);color:#A0988C;border-radius:999px;cursor:pointer;font-family:'Manrope',sans-serif;font-size:12.5px;font-weight:600}",
  ".ch-nav-today:hover{color:var(--mc);border-color:color-mix(in srgb,var(--mc) 45%,transparent)}",
  ".ch-modes{display:flex;gap:3px;padding:3px;background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.08);border-radius:999px}",
  ".ch-mode{padding:8px 14px;border:none;background:transparent;color:#7A756C;font-family:'Manrope',sans-serif;font-size:13px;font-weight:500;cursor:pointer;border-radius:999px}",
  ".ch-mode:hover{color:#EDE8DF}",
  ".ch-mode.is-on{color:#fff;background:rgba(255,255,255,.22);font-weight:600;box-shadow:inset 0 1px 0 rgba(255,255,255,.45)}",
  ".ch-mode:active{transform:scale(.96)}",
  ".ch-btn{padding:11px 16px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);color:#A0988C;font-family:'Manrope',sans-serif;font-size:13px;cursor:pointer;border-radius:var(--radius-sm)}",
  ".ch-rail{flex-shrink:0;display:flex;gap:4px;overflow-x:auto;padding:10px 18px 12px;-webkit-overflow-scrolling:touch;scrollbar-width:none;border-bottom:1px solid rgba(255,255,255,.06)}",
  ".ch-rail::-webkit-scrollbar{display:none}",
  ".ch-rail-day{flex:0 0 auto;display:flex;flex-direction:column;align-items:center;gap:6px;padding:6px 8px;border:none;background:transparent;color:#7A756C;cursor:pointer;font-family:'Manrope',sans-serif}",
  ".ch-rail-day:hover{color:#A0988C}",
  ".ch-rail-day.is-on{color:var(--mc)}",
  ".ch-rail-day.is-today .ch-rail-n{box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--mc) 55%,transparent)}",
  ".ch-rail-dow{font-size:10px;letter-spacing:.08em;opacity:.7;font-weight:600;text-transform:uppercase}",
  ".ch-rail-n{width:38px;height:38px;display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:600;font-family:'Syne',sans-serif;line-height:1;border-radius:50%}",
  ".ch-rail-day.is-on .ch-rail-n{background:var(--mc);color:#0C0C0E}",
  ".ch-rail-dot{width:4px;height:4px;border-radius:50%;background:var(--mc);opacity:0}",
  ".ch-rail-day.has-ev .ch-rail-dot{opacity:.75}",
  ".ch-rail-day.is-on .ch-rail-dot{opacity:0}",
  ".ch-body{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}",
  ".ch-stage{flex:1;min-height:0;overflow:hidden;display:flex;flex-direction:column}",
  ".ch-stage--left{animation:chSlideL .36s var(--ease) both}",
  ".ch-stage--right{animation:chSlideR .36s var(--ease) both}",
  ".ch-stream-wrap{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:8px 18px 88px}",
  ".ch-allday{padding:4px 0 10px;margin-bottom:8px;display:flex;flex-direction:column;gap:6px}",
  ".ch-allday-lbl{margin:0 0 2px;font-size:10px;font-family:'Manrope',sans-serif;letter-spacing:.12em;color:rgba(255,255,255,.4);text-transform:uppercase;font-weight:600}",
  ".ch-allday-row{display:flex;align-items:center;gap:10px;width:100%;min-height:36px;padding:0 12px;border:none;border-radius:12px;background:color-mix(in srgb,var(--ec) 22%,rgba(255,255,255,.04));box-shadow:inset 0 1px 0 rgba(255,255,255,.28);text-align:left;cursor:pointer}",
  ".ch-allday-row:hover{background:color-mix(in srgb,var(--ec) 32%,rgba(255,255,255,.06))}",
  ".ch-allday-bar{width:8px;height:8px;flex-shrink:0;background:var(--ec);border-radius:50%}",
  ".ch-allday-title{margin:0;font-size:13.5px;font-weight:600;color:#fff;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".ch-track{position:relative;margin-left:52px;min-height:" + (HOURS * HOUR_H) + "px}",
  ".ch-hour{position:absolute;left:-52px;right:0;height:" + HOUR_H + "px;border-top:1px solid rgba(255,255,255,.05);cursor:ns-resize;pointer-events:none}",
  ".ch-hour-lbl{position:absolute;left:-52px;top:-8px;width:44px;text-align:right;font-size:11px;font-family:'Manrope',sans-serif;font-variant-numeric:tabular-nums;color:#7A756C;pointer-events:none;font-weight:500}",
  ".ch-track{touch-action:pan-y}",
  ".ch-track.is-paint{cursor:ns-resize;user-select:none;touch-action:none}",
  ".ch-draft{position:absolute;left:0;right:0;z-index:12;pointer-events:none;border-radius:10px;overflow:hidden;border:1px dashed color-mix(in srgb,var(--mc) 55%,transparent);background:color-mix(in srgb,var(--mc) 16%,transparent)}",
  ".ch-draft-lbl{margin:0;padding:8px 12px;font-size:12px;font-family:'Manrope',sans-serif;font-weight:600;color:var(--mc)}",
  ".ch-now{position:absolute;left:-56px;right:0;height:2px;background:var(--mc);z-index:20;pointer-events:none;animation:chNow 2.4s ease infinite;filter:drop-shadow(0 0 6px var(--mc))}",
  ".ch-now-dot{position:absolute;left:0;top:-4px;width:8px;height:8px;border-radius:50%;background:var(--mc)}",
  ".ch-now-time{position:absolute;left:-52px;top:-9px;font-size:10px;font-family:'Manrope',sans-serif;font-variant-numeric:tabular-nums;color:var(--mc);font-weight:600}",
  ".ch-ev{position:absolute;left:0;right:auto;z-index:10;display:flex;align-items:stretch;min-height:32px;cursor:grab;touch-action:pan-y;border-radius:10px;overflow:hidden;font-family:'Manrope',sans-serif}",
  ".ch-ev.is-drag{touch-action:none;cursor:grabbing}",
  ".ch-ev:hover{filter:brightness(1.08);z-index:15}",
  ".ch-ev.is-edit{outline:1px solid var(--mc);outline-offset:2px;z-index:25}",
  ".ch-ev--open{min-height:36px}",
  ".ch-ev--open .ch-ev-body{background:linear-gradient(180deg,color-mix(in srgb,var(--ec) 18%,transparent),color-mix(in srgb,var(--ec) 4%,transparent))}",
  ".ch-ev-bar{width:4px;flex-shrink:0;background:var(--ec)}",
  ".ch-ev-body{flex:1;min-width:0;padding:8px 12px 9px;background:color-mix(in srgb,var(--ec) 14%,rgba(255,255,255,.03))}",
  ".ch-ev-time{margin:0;font-size:11px;font-weight:600;color:var(--ec);letter-spacing:.02em;font-variant-numeric:tabular-nums}",
  ".ch-ev-title{margin:3px 0 0;font-size:14px;font-weight:600;color:#EDE8DF;line-height:1.3;letter-spacing:-.02em;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}",
  ".ch-resize{position:absolute;left:0;right:0;bottom:0;height:10px;cursor:ns-resize;z-index:4}",
  ".ch-resize:hover{background:linear-gradient(transparent,color-mix(in srgb,var(--ec) 28%,transparent))}",
  ".ch-wk{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}",
  ".ch-wk-board{min-width:100%}",
  ".ch-wk-board--mob{min-width:640px}",
  ".ch-wk-strip-row{display:grid;grid-template-columns:52px repeat(7,minmax(0,1fr));position:relative;z-index:14;background:transparent;border-bottom:none}",
  ".ch-wk-strip-gap{grid-column:1}",
  ".ch-wk-strip-cell{grid-column:span 1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:62px;padding:10px 0 8px;border:none;background:transparent;cursor:pointer;font-family:'Manrope',sans-serif;position:relative;border-radius:0}",
  ".ch-wk-strip-cell:hover .ch-wk-strip-num{background:rgba(255,255,255,.1)}",
  ".ch-wk-strip-dow{font-size:10px;color:rgba(255,255,255,.48);letter-spacing:.12em;font-weight:650;text-transform:uppercase}",
  ".ch-wk-strip-cell.is-on .ch-wk-strip-dow{color:#fff}",
  ".ch-wk-strip-num{width:30px;height:30px;display:flex;align-items:center;justify-content:center;font-size:14px;color:#fff;line-height:1;font-weight:700;font-family:'Syne',sans-serif;border-radius:50%;background:transparent}",
  ".ch-wk-strip-cell.is-today:not(.is-on) .ch-wk-strip-num{box-shadow:inset 0 0 0 1.5px var(--mc)}",
  ".ch-wk-strip-cell.is-on .ch-wk-strip-num,.ch-wk-strip-cell.is-on:hover .ch-wk-strip-num{background:#fff;color:#16161c;box-shadow:0 6px 16px rgba(0,0,0,.22)}",
  ".ch-wk-load{display:none}",
  ".ch-wk-scroll{flex:1;min-height:0;overflow-x:hidden;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}",
  ".ch-wk-pin{position:sticky;top:0;z-index:14;background:linear-gradient(180deg,rgba(255,255,255,.08),rgba(255,255,255,.03));backdrop-filter:blur(32px) saturate(1.8);-webkit-backdrop-filter:blur(32px) saturate(1.8);border-bottom:none;border-radius:0 0 32px 32px;overflow:hidden;box-shadow:inset 0 -1px 0 rgba(255,255,255,.14)}",
  ".ch-wk-pin .ch-wk-strip-row{position:relative;top:auto;border-bottom:none}",
  ".ch-wk-allday{display:grid;grid-template-columns:52px repeat(7,minmax(0,1fr));gap:0;padding:0 0 8px;align-items:stretch;background:transparent;border-top:1px solid rgba(255,255,255,.08)}",
  ".ch-wk-allday-lbl{grid-column:1;align-self:center;font-size:10px;font-family:'Manrope',sans-serif;color:rgba(255,255,255,.42);text-align:right;padding:0 8px 0 0;font-weight:600;letter-spacing:.04em}",
  ".ch-wk-allday-col{min-width:0;pointer-events:none;align-self:stretch;min-height:100%}",
  ".ch-wk-allday-col.is-on{background:rgba(255,255,255,.08)}",
  ".ch-wk-allday-chip{position:relative;z-index:1;margin:4px 6px;padding:0 12px;height:24px;border:none;background:color-mix(in srgb,var(--ec) 38%,rgba(22,26,38,.72));color:#fff;font-family:'Manrope',sans-serif;font-size:12.5px;font-weight:600;letter-spacing:.01em;text-transform:none;text-align:left;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;border-radius:999px;align-self:center}",
  ".ch-wk-allday-chip.is-span{border-radius:999px}",
  ".ch-wk-allday-chip:hover{filter:brightness(1.06)}",
  ".ch-wk-grid{display:grid;grid-template-columns:52px repeat(7,minmax(0,1fr));min-height:" + (HOURS * WK_HOUR_H) + "px}",
  ".ch-wk-gutter{position:relative;grid-column:1;border-right:1px solid rgba(255,255,255,.06)}",
  ".ch-wk-gutter-lbl{position:absolute;right:8px;font-size:11px;font-family:'Manrope',sans-serif;font-variant-numeric:tabular-nums;color:#7A756C;font-weight:500}",
  ".ch-wk-cols{grid-column:2/-1;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));position:relative;min-width:0}",
  ".ch-wk-col{position:relative;border-left:1px solid rgba(255,255,255,.06);min-height:" + (HOURS * WK_HOUR_H) + "px}",
  ".ch-wk-col:first-child{border-left:none}",
  ".ch-wk-col.is-on{background:rgba(255,255,255,.04)}",
  ".ch-wk-col.is-today:not(.is-on){background:transparent}",
  ".ch-wk-hour{position:absolute;left:0;right:0;border-top:1px solid rgba(255,255,255,.05);cursor:ns-resize;touch-action:pan-y}",
  ".ch-wk-col{touch-action:pan-y}",
  ".ch-wk-strip-row--plain{grid-template-columns:repeat(7,minmax(0,1fr))}",
  ".ch-dayfocus{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}",
  ".ch-dayfocus .ch-wk-strip-row{position:relative;top:auto;flex-shrink:0}",
  ".ch-dayfocus .ch-stream-wrap{flex:1}",
  ".ch-halves-wrap{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}",
  ".ch-halves{flex:1;min-height:0;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:minmax(0,1fr);overflow:auto}",
  ".ch-half{min-width:0;min-height:0;display:flex;flex-direction:column;overflow:hidden;border-left:1px solid rgba(255,255,255,.08)}",
  ".ch-half:first-child{border-left:none}",
  ".ch-half-h{flex-shrink:0;display:flex;align-items:baseline;justify-content:space-between;gap:10px;padding:12px 16px 8px}",
  ".ch-half-h b{font-family:'Syne',sans-serif;font-size:13px;font-weight:700;letter-spacing:-.02em;color:#EDE8DF}",
  ".ch-half-h span{font-family:'Manrope',sans-serif;font-size:12px;color:#7A756C}",
  ".ch-half .ch-stream-wrap{flex:1;min-height:0;padding:14px 12px 28px 8px;overflow-x:hidden}",
  ".ch-half .ch-track{margin-left:46px}",
  ".ch-half .ch-hour{left:-46px}",
  ".ch-half .ch-hour-lbl{left:0;top:6px;width:40px;text-align:right}",
  ".ch-half .ch-now{left:0}",
  ".ch-half .ch-now-time{left:-44px;top:4px;width:40px;text-align:right}",
  ".ch-ev--cont{opacity:.72}",
  "@media(max-width:1199px){.ch-halves{grid-template-columns:1fr;grid-template-rows:none}.ch-half{min-height:68vh;border-left:none;border-top:1px solid rgba(255,255,255,.08)}.ch-half:first-child{border-top:none}}",
  ".ch-root.is-pad .ch-wk-hour,.ch-root.is-pad .ch-wk-col,.ch-root.is-pad .ch-track{touch-action:none;-webkit-user-select:none;user-select:none}",
  ".ch-root.is-pad .ch-wk-gutter,.ch-root.is-pad .ch-wk-strip-row{touch-action:pan-y}",
  ".ch-wk-col.is-paint{cursor:ns-resize;user-select:none;touch-action:none}",
  ".ch-wk-now{position:absolute;left:0;right:0;height:2px;background:var(--mc);z-index:18;pointer-events:none;animation:chNow 2.4s ease infinite;filter:drop-shadow(0 0 6px var(--mc))}",
  ".ch-wk-now-dot{position:absolute;left:-4px;top:-4px;width:8px;height:8px;border-radius:50%;background:var(--mc)}",
  ".ch-wk-ev{position:absolute;z-index:10;display:flex;min-height:28px;cursor:grab;touch-action:pan-y;overflow:hidden;border-radius:8px;font-family:'Manrope',sans-serif}",
  ".ch-wk-ev.is-drag{touch-action:none;cursor:grabbing}",
  ".ch-wk-ev:hover{filter:brightness(1.08);z-index:16}",
  ".ch-wk-ev.is-edit{z-index:24;outline:1px solid var(--mc);outline-offset:1px}",
  ".ch-wk-ev-bar{width:3px;flex-shrink:0;background:var(--ec)}",
  ".ch-wk-ev-body{flex:1;min-width:0;padding:6px 8px;background:color-mix(in srgb,var(--ec) 16%,rgba(255,255,255,.03))}",
  ".ch-wk-ev-t{margin:0;font-size:11px;font-weight:600;color:var(--ec);line-height:1.2;font-variant-numeric:tabular-nums}",
  ".ch-wk-ev-n{margin:2px 0 0;font-size:12.5px;font-weight:600;color:#EDE8DF;line-height:1.25;letter-spacing:-.02em;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}",
  ".ch-wk-ev--open .ch-wk-ev-body{background:linear-gradient(180deg,color-mix(in srgb,var(--ec) 18%,transparent),color-mix(in srgb,var(--ec) 4%,transparent))}",
  ".ch-wk-resize{position:absolute;left:0;right:0;bottom:0;height:8px;cursor:ns-resize;z-index:4}",
  ".ch-wk-ev--ghost{opacity:.55;pointer-events:none;z-index:30}",
  ".ch-wk-scroll-h{overflow-x:auto;overflow-y:auto}",
  ".ch-week-hero span{display:none}",
  ".ch-month{flex:1;overflow-y:auto;padding:12px 18px 40px;-webkit-overflow-scrolling:touch}",
  ".ch-month-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;margin-bottom:4px}",
  ".ch-month-wd{text-align:center;font-size:11px;font-family:'Manrope',sans-serif;color:#7A756C;padding:6px 0 8px;letter-spacing:.08em;text-transform:uppercase;font-weight:600}",
  ".ch-month-cell{min-height:104px;display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-start;gap:6px;padding:8px;border:1px solid transparent;background:linear-gradient(168deg,rgba(255,255,255,.12),rgba(255,255,255,.03) 42%,rgba(8,8,14,.35));backdrop-filter:blur(28px) saturate(1.7);-webkit-backdrop-filter:blur(28px) saturate(1.7);color:rgba(255,255,255,.78);font-family:'Manrope',sans-serif;cursor:pointer;border-radius:18px;position:relative;text-align:left;box-shadow:inset 0 1px 0 rgba(255,255,255,.5),inset 0 -1px 1px rgba(0,0,0,.35);overflow:hidden}",
  ".ch-month-cell:hover{color:#fff;background:linear-gradient(168deg,rgba(255,255,255,.16),rgba(255,255,255,.05) 42%,rgba(8,8,14,.32))}",
  ".ch-month-cell.is-out{opacity:.28}",
  ".ch-month-cell.is-today{border-color:color-mix(in srgb,var(--mc) 40%,transparent)}",
  ".ch-month-cell.is-today .ch-month-n{color:var(--mc)}",
  ".ch-month-cell.is-on{background:color-mix(in srgb,var(--mc) 14%,transparent);border-color:color-mix(in srgb,var(--mc) 35%,transparent)}",
  ".ch-month-cell.is-on.is-today{background:color-mix(in srgb,var(--mc) 22%,transparent)}",
  ".ch-month-cell.is-on.is-today .ch-month-n{color:var(--mc)}",
  ".ch-month-top{display:flex;align-items:center;justify-content:space-between;gap:4px;width:100%}",
  ".ch-month-n{font-size:14px;line-height:1;width:26px;height:26px;display:flex;align-items:center;justify-content:center;border-radius:50%;font-family:'Syne',sans-serif;font-weight:700;flex-shrink:0}",
  ".ch-day-tasks{width:22px;height:22px;padding:0;border:none;border-radius:8px;background:rgba(127,186,150,.18);color:#9FD4B5;font-size:12px;line-height:1;cursor:pointer;flex-shrink:0;display:flex;align-items:center;justify-content:center}",
  ".ch-day-tasks:hover{background:rgba(127,186,150,.32);color:#fff}",
  ".ch-wk-strip-head{display:flex;align-items:center;justify-content:center;gap:5px;width:100%}",
  ".ch-rail-row{display:flex;align-items:center;gap:4px}",
  ".ch-task-sheet-bg{position:fixed;inset:0;z-index:80;background:rgba(4,4,8,.55);display:flex;align-items:flex-end;justify-content:center;padding:16px}",
  ".ch-task-sheet{width:min(420px,100%);max-height:70vh;overflow:auto;border-radius:24px 24px 20px 20px;padding:18px 18px 14px;background:linear-gradient(168deg,rgba(255,255,255,.14),rgba(8,8,14,.72));border:1px solid rgba(255,255,255,.12)}",
  ".ch-task-sheet h3{margin:0;font-family:'Syne',sans-serif;font-size:20px}",
  ".ch-task-sheet p{margin:6px 0 14px;font-size:13px;color:#A0A0A8}",
  ".ch-task-row{width:100%;text-align:left;padding:10px 12px;margin:0 0 6px;border:1px solid rgba(255,255,255,.08);border-radius:14px;background:rgba(255,255,255,.04);color:#EDEDEF;font-family:'Manrope',sans-serif;cursor:pointer}",
  ".ch-task-row strong{display:block;font-size:15px;font-weight:560}",
  ".ch-task-row span{font-size:12px;color:#9FD4B5;margin-top:4px;display:block}",
  ".ch-task-actions{display:flex;gap:8px;margin-top:12px}",
  ".ch-task-actions button{flex:1;padding:10px;border-radius:999px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);color:#EDEDEF;font-family:'Manrope',sans-serif;cursor:pointer}",
  ".ch-month-cell.is-today .ch-month-n{background:var(--mc);color:#0C0C0E}",
  ".ch-month-cell.is-on.is-today .ch-month-n{background:var(--mc);color:#0C0C0E}",
  ".ch-month-dots{display:flex;gap:3px;height:4px;align-items:center;min-height:4px}",
  ".ch-month-dot{width:5px;height:5px;border-radius:50%;background:var(--ec);opacity:.9}",
  ".ch-month-evs{display:flex;flex-direction:column;gap:3px;width:100%;min-width:0}",
  ".ch-month-ev{display:block;width:100%;max-width:100%;text-align:left;font-size:11.5px;line-height:1.25;padding:3px 6px;border:none;border-radius:7px;background:color-mix(in srgb,var(--ec) 22%,transparent);color:#EDE8DF;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;cursor:pointer;font-family:'Manrope',sans-serif;font-weight:600}",
  ".ch-month-more{font-size:10.5px;color:#7A756C;padding:0 4px;font-weight:600}",
  ".ch-month-bars{display:flex;gap:2px;height:3px;align-items:flex-end}",
  ".ch-month-bar{width:3px;background:var(--ec);opacity:.7}",
  ".ch-sheet-bg{position:fixed;inset:0;z-index:100;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center;animation:chIn var(--dur-fast) var(--ease) both;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}",
  ".ch-sheet-bg--desk{align-items:center;padding:20px}",
  ".ch-sheet{position:relative;isolation:isolate;width:100%;max-height:88vh;overflow-y:auto;background:linear-gradient(168deg,rgba(255,255,255,.14),rgba(255,255,255,.04) 40%,rgba(8,8,14,.55));border:1px solid transparent;border-bottom:none;padding:24px 22px max(28px,env(safe-area-inset-bottom));animation:uiSlideUp var(--dur-slow) var(--ease) both;backdrop-filter:blur(48px) saturate(1.9);-webkit-backdrop-filter:blur(48px) saturate(1.9);box-shadow:inset 0 1px 0 rgba(255,255,255,.6),inset 0 -1px 1px rgba(0,0,0,.4),0 18px 48px rgba(0,0,0,.4);border-radius:28px 28px 0 0}",
  ".ch-sheet::before{content:'';position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;z-index:3;background:linear-gradient(145deg,rgba(255,255,255,.55),rgba(255,255,255,.1) 35%,rgba(255,255,255,.04) 55%,rgba(255,255,255,.18));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}",
  ".ch-sheet--desk{width:min(440px,94vw);max-height:90vh;border-radius:18px;border-bottom:1px solid rgba(255,255,255,.12)}",
  ".ch-sheet-lbl{margin:0 0 18px;font-size:22px;font-family:'Syne',sans-serif;letter-spacing:-.04em;color:#EDE8DF;font-weight:700;text-transform:none}",
  ".ch-field{margin-bottom:16px}",
  ".ch-lbl{display:block;font-size:11px;font-family:'Manrope',sans-serif;letter-spacing:.08em;color:#7A756C;margin-bottom:8px;text-transform:uppercase;font-weight:600}",
  ".ch-in{width:100%;box-sizing:border-box;background:transparent;border:none;border-bottom:1px solid rgba(255,255,255,.14);color:#EDE8DF;padding:12px 2px;font-size:16px;font-family:inherit;outline:none}",
  ".ch-in:focus{border-bottom-color:var(--mc)}",
  ".ch-row2{display:grid;grid-template-columns:1fr 1fr;gap:16px}",
  "@media(max-width:1199px){.ch-row2{grid-template-columns:1fr}}",
  ".ch-colors{display:flex;gap:12px;flex-wrap:wrap}",
  ".ch-color{width:26px;height:26px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0}",
  ".ch-color:hover{transform:scale(1.12)}",
  ".ch-color.is-on{border-color:#EDE8DF;transform:scale(1.08)}",
  ".ch-rep{display:flex;gap:6px;position:relative;z-index:2}",
  ".ch-rep-btn{flex:1;min-height:40px;padding:8px 4px;border:1px solid rgba(255,255,255,.14)!important;border-radius:10px!important;background:rgba(255,255,255,.04)!important;color:#7A756C;font-family:'Manrope',sans-serif;font-size:12.5px;font-weight:600;cursor:pointer;touch-action:manipulation;position:relative;z-index:2}",
  ".ch-rep-btn:hover:not(.is-base){color:#EDE8DF;border-color:rgba(255,255,255,.24)!important}",
  ".ch-rep-btn.is-on{color:var(--rc)!important;border-color:color-mix(in srgb,var(--rc) 55%,transparent)!important;background:color-mix(in srgb,var(--rc) 18%,transparent)!important}",
  ".ch-rep-btn.is-base{color:var(--rc)!important;border-color:color-mix(in srgb,var(--rc) 70%,transparent)!important;background:color-mix(in srgb,var(--rc) 24%,transparent)!important;cursor:default!important;opacity:1!important}",
  ".ch-dup{padding:10px 4px;border:none;border-bottom:1px solid rgba(255,255,255,.18);background:transparent;color:#A0988C;font-family:'Manrope',sans-serif;font-size:13px;font-weight:600;cursor:pointer}",
  ".ch-dup:hover{color:var(--mc);border-bottom-color:var(--mc)}",
  ".ch-mins{display:flex;flex-wrap:wrap;gap:6px}",
  ".ch-min{padding:8px 12px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.03);color:#7A756C;font-family:'Manrope',sans-serif;font-size:12.5px;font-weight:600;cursor:pointer;border-radius:999px}",
  ".ch-min.is-on{color:#0C0C0E;background:var(--mc);border-color:var(--mc)}",
  ".ch-sheet-actions{display:flex;gap:14px;margin-top:22px;flex-wrap:wrap;align-items:center}",
  ".ch-save{padding:10px 16px;border:none;background:var(--mc);color:#0C0C0E;font-family:'Manrope',sans-serif;font-size:13.5px;font-weight:700;cursor:pointer;border-radius:999px}",
  ".ch-del{padding:10px 4px;border:none;border-bottom:1px solid rgba(192,140,140,.4);background:transparent;color:#C08C8C;font-size:13px;cursor:pointer;font-family:inherit;font-weight:600}",
  ".ch-cancel{padding:10px 4px;border:none;background:transparent;color:#7A756C;font-size:13px;cursor:pointer;font-family:inherit;font-weight:600}",
  ".ch-month-org{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;display:flex;flex-direction:column}",
  ".ch-month-org .ch-month{flex:none;overflow:visible;padding:8px 14px 0}",
  ".ch-month-org .ch-month-cell{min-height:52px;align-items:center;padding:6px 4px}",
  ".ch-month-org .ch-month-evs{display:none}",
  ".ch-month-org .ch-agenda{flex:none;overflow:visible;padding:6px 16px 110px}",
  ".ch-ag-daylbl{margin:18px 4px 12px;padding:0 2px;font-family:'Syne',sans-serif;font-size:16px;letter-spacing:-.03em;color:#EDE8DF;font-weight:700;text-transform:none}",
  ".ch-agenda{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:10px 16px 110px}",
  ".ch-ag-empty{margin:8px 0 0;padding:28px 8px;text-align:left;border:none;color:#7A756C;font-size:15px;line-height:1.55}",
  ".ch-ag-card{display:flex;align-items:center;gap:14px;width:100%;text-align:left;padding:14px 12px;margin-bottom:8px;border:1px solid transparent;border-radius:18px;background:linear-gradient(168deg,rgba(255,255,255,.1),rgba(8,8,14,.28));backdrop-filter:blur(24px);box-shadow:inset 0 1px 0 rgba(255,255,255,.45),inset 0 -1px 1px rgba(0,0,0,.3);cursor:pointer;color:inherit}",
  ".ch-ag-card:hover{border-color:rgba(255,255,255,.14);background:rgba(255,255,255,.05)}",
  ".ch-ag-when{flex-shrink:0;width:52px;font-family:'Manrope',sans-serif;font-size:12.5px;font-weight:700;color:var(--ec);letter-spacing:.01em;line-height:1.3;font-variant-numeric:tabular-nums}",
  ".ch-ag-bar{width:3px;align-self:stretch;min-height:28px;border-radius:3px;background:var(--ec);flex-shrink:0}",
  ".ch-ag-title{margin:0;font-size:16px;font-weight:600;color:#EDE8DF;line-height:1.35}",
  ".ch-ag-notes{margin:4px 0 0;font-size:13px;color:#7A756C;line-height:1.4}",
  ".ch-ag-add{width:100%;min-height:48px;margin-top:8px;border:1px dashed color-mix(in srgb,var(--mc) 40%,transparent);border-radius:14px;background:color-mix(in srgb,var(--mc) 8%,transparent);color:var(--mc);font-family:'Manrope',sans-serif;font-size:13.5px;font-weight:600;cursor:pointer}",
  ".ch-fab{position:fixed;z-index:50;right:20px;bottom:max(20px,env(safe-area-inset-bottom));width:56px;height:56px;border:none;border-radius:50%;background:var(--mc);color:#0C0C0E;font-size:28px;font-weight:400;line-height:1;cursor:pointer}",
  ".ch-fab:hover{transform:scale(1.06)}",
  ".ch-fab:active{transform:scale(.94)}",
  "@media(max-width:1199px){.ch-head{padding:12px 14px 10px;padding-top:max(12px,env(safe-area-inset-top));gap:10px}.ch-brand h1{font-size:22px}.ch-head-top{flex-direction:column;align-items:stretch;gap:10px}.ch-head-tools{width:100%;justify-content:space-between}.ch-mode{flex:1;text-align:center;padding:9px 10px;font-size:13px}.ch-modes{flex:1}.ch-rail{padding:8px 10px 10px}.ch-month-cell{min-height:48px;align-items:center;justify-content:center;padding:6px 2px;border-radius:12px}.ch-month-n{font-size:14px}.ch-ag-title{font-size:15.5px}.ch-month{padding:8px 10px 24px}.ch-month-grid{gap:4px}}",
  "@media(pointer:coarse){",
  ".ch-nav-btn{width:44px;height:44px;font-size:20px}",
  ".ch-new{min-height:44px;font-size:14px;padding:10px 14px}",
  ".ch-mode{min-height:42px;padding:10px 14px}",
  ".ch-resize,.ch-wk-resize{height:22px}",
  ".ch-ev,.ch-wk-ev{min-height:36px}",
  ".ch-fab{display:flex;align-items:center;justify-content:center}",
  "}",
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
  return (ev.time || "") + " · " + durationLabel(dur);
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
            var c = ev.color || ACCENT;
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
          var c = ev.color || ACCENT;
          var top = ((seg.viewStart - fromMin) / 60) * hourH;
          var h = Math.max(28, (seg.viewDur / 60) * hourH - 2);
          var isEdit = props.editId === ev.id;
          var open = isOpenEnd(ev);
          var box = evBlockStyle(seg, hourH, 2);
          return (
            <div key={ev.id} className={"ch-ev" + (isEdit ? " is-edit" : "") + (open ? " ch-ev--open" : "") + (seg.anchor ? "" : " ch-ev--cont")} style={{
              "--ec": c, top: top, height: h, left: box.left, width: box.width,
            }} onPointerDown={function(e) {
              if (!seg.anchor) { e.stopPropagation(); props.onEventClick(ev, dayKey); return; }
              onEvPointerDown(e, ev);
            }}>
              <span className="ch-ev-bar" />
              <div className="ch-ev-body">
                <p className="ch-ev-time">{eventTimeLabel(ev, seg.dur)}</p>
                <p className="ch-ev-title">{ev.title || "Sem título"}</p>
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
        <div className="ch-allday" style={{ margin: "0 16px" }}>
          <p className="ch-allday-lbl">Dia todo</p>
          {allDay.map(function(ev) {
            var c = ev.color || ACCENT;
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
          <header className="ch-half-h"><b>MANHÃ</b><span>até 12:00 · {countFrom(0)}</span></header>
          <DayStream {...shared} fromHour={0} toHour={12} />
        </section>
        <section className="ch-half">
          <header className="ch-half-h"><b>TARDE</b><span>desde 12:00 · {countFrom(12)}</span></header>
          <DayStream {...shared} fromHour={12} toHour={24} />
        </section>
      </div>
    </div>
  );
}

function dayLoadMinutes(dayKey, events) {
  return (events[dayKey] || []).reduce(function(sum, ev) {
    if (ev.allDay) return sum + 240;
    return sum + Math.min(evDuration(ev), 1440 - timeToMin(ev.time));
  }, 0);
}

function formatWeekRange(weekDays) {
  var a = parseKey(weekDays[0]), b = parseKey(weekDays[6]);
  var da = new Date(a.y, a.m, a.d), db = new Date(b.y, b.m, b.d);
  if (a.m === b.m) return da.getDate() + "–" + db.getDate() + " " + da.toLocaleDateString("pt-PT", { month: "short" });
  return da.toLocaleDateString("pt-PT", { day: "numeric", month: "short" }) + " – " + db.toLocaleDateString("pt-PT", { day: "numeric", month: "short" });
}

function eventFace(title) {
  var raw = String(title || "").replace(/\s+/g, " ").trim();
  if (!raw) return "·";
  var lower = raw.toLocaleLowerCase("pt-PT");
  return lower.charAt(0).toLocaleUpperCase("pt-PT") + lower.slice(1);
}

function WeekStrip(props) {
  var tapRef = useRef({ key: "", at: 0 });
  var maxLoad = useMemo(function() {
    return Math.max(60, Math.max.apply(null, props.weekDays.map(function(k) { return dayLoadMinutes(k, props.events); })));
  }, [props.weekDays, props.events]);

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
        var load = dayLoadMinutes(k, props.events);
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
            <span className="ch-wk-load"><i style={{ width: Math.round(load / maxLoad * 100) + "%", opacity: load ? 1 : 0.12 }} /></span>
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
              <span className="ch-wk-allday-lbl" style={{ gridColumn: 1, gridRow: "1 / -1" }}>todo</span>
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
                      "--ec": span.ev.color || ACCENT,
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
                    {eventFace(span.ev.title)}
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
                  <span key={h} className="ch-wk-gutter-lbl" style={{ top: h * WK_HOUR_H - 5 }}>{pad(h)}</span>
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
                    var c = ev.color || ACCENT;
                    var top = (seg.start / 60) * WK_HOUR_H;
                    var h = Math.max(20, (Math.min(seg.dur, 1440 - seg.start) / 60) * WK_HOUR_H - 1);
                    var compact = h < 26;
                    var isEdit = props.editId === ev.id;
                    var open = isOpenEnd(ev);
                    var cols = Math.max(1, seg.cols);
                    var span = Math.max(1, seg.span || 1);
                    return (
                      <div key={ev.id} className={"ch-wk-ev" + (isEdit ? " is-edit" : "") + (open ? " ch-wk-ev--open" : "") + (ev.carry ? " ch-wk-ev--cont" : "")} style={{
                        "--ec": c, top: top, height: h,
                        left: "calc(" + (seg.col / cols * 100) + "% + 1px)",
                        width: "calc(" + (span / cols * 100) + "% - 2px)",
                      }} onPointerDown={function(e) {
                        if (ev.carry) { e.stopPropagation(); props.onEventClick(ev, k); return; }
                        onEvPointerDown(e, ev, k, dayIdx);
                      }}>
                        <span className="ch-wk-ev-bar" />
                        <div className="ch-wk-ev-body">
                          {!compact ? <p className="ch-wk-ev-t">{ev.carry ? carryLabel(ev) : open ? (ev.time + " →") : ev.time + nightTail(ev)}</p> : null}
                          <p className="ch-wk-ev-n">{ev.title || "·"}</p>
                        </div>
                      </div>
                    );
                  })}
                  {preview && preview.dayIdx === dayIdx ? (
                    <div className="ch-wk-ev ch-wk-ev--ghost" style={{
                      "--ec": preview.color,
                      top: (preview.minutes / 60) * WK_HOUR_H,
                      height: Math.max(20, (preview.dur / 60) * WK_HOUR_H - 1),
                      left: 1, right: 1,
                    }}>
                      <span className="ch-wk-ev-bar" />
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
    <button type="button" className="ch-day-tasks ui-tap" title={n + " tarefa(s) com prazo neste dia"}
      aria-label={"Ver " + n + " tarefas"}
      onClick={function(e) {
        e.stopPropagation();
        e.preventDefault();
        if (props.onOpen) props.onOpen();
      }}>
      ☑
    </button>
  );
}

function DayTasksSheet(props) {
  if (!props.open) return null;
  var label = dueDayLabel(props.dayKey, props.todayKey);
  return (
    <div className="ch-task-sheet-bg" onClick={props.onClose}>
      <div className="ch-task-sheet" role="dialog" aria-modal="true" onClick={function(e) { e.stopPropagation(); }}>
        <h3>Tarefas · {label}</h3>
        <p>Prazo neste dia. Os eventos do calendário ficam na grelha.</p>
        {(props.tasks || []).map(function(t) {
          return (
            <button key={t.id} type="button" className="ch-task-row ui-tap" onClick={props.onOpenTasks}>
              <strong>{t.title || "Sem título"}</strong>
              <span>{t.column === "today" ? "Hoje" : t.column === "inbox" ? "Inbox" : t.column}</span>
            </button>
          );
        })}
        <div className="ch-task-actions">
          <button type="button" className="ui-tap" onClick={props.onOpenTasks}>Abrir Tarefas</button>
          <button type="button" className="ui-tap" onClick={props.onClose}>Fechar</button>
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
                    return <i key={j} className="ch-month-dot" style={{ "--ec": ev.color || ACCENT }} />;
                  })}
                </span>
              ) : (
                <span className="ch-month-evs">
                  {evs.slice(0, 3).map(function(ev) {
                    return (
                      <span key={ev.id} className="ch-month-ev" style={{ "--ec": ev.color || ACCENT }}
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
        <p className="ch-ag-empty">Nada neste dia.</p>
      ) : list.map(function(ev) {
        return (
          <button key={ev.id} type="button" className="ch-ag-card" style={{ "--ec": ev.color || ACCENT }}
            onClick={function() { props.onEventClick(ev, props.dayKey); }}>
            <span className="ch-ag-when">{ev.allDay ? "dia" : ev.carry ? carryLabel(ev) : isOpenEnd(ev) ? ((ev.time || "") + " →") : (ev.time || "") + nightTail(ev)}</span>
            <span className="ch-ag-bar" />
            <span>
              <p className="ch-ag-title">{ev.title || "Sem título"}</p>
              {ev.notes ? <p className="ch-ag-notes">{ev.notes}</p> : null}
            </span>
          </button>
        );
      })}
      <button type="button" className="ch-ag-add" onClick={function() { props.onAdd(); }}>+ Novo evento neste dia</button>
    </div>
  );
}

function EventSheet(props) {
  if (!props.open) return null;
  var p = props;
  var ev = p.draft;
  var baseDow = weekdayIndex(p.dayKey);
  var repeatDays = p.repeatDays || emptyRepeatDays();
  var accent = ev.color || ACCENT;
  var endDay = ev.endDay || p.dayKey;
  var span = spanMinutes(p.dayKey, ev.time || "09:00", endDay, ev.endTime || "10:00");
  var ends = eventEnd(p.dayKey, ev.time || "09:00", span);
  var endHint = ends.days
    ? "Acaba " + (ends.days === 1 ? "no dia seguinte" : new Date(ends.day + "T12:00:00").toLocaleDateString("pt-PT", { weekday: "long", day: "numeric", month: "short" })) + " às " + ends.time + " · " + durationLabel(span)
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
    <div className={"ch-sheet-bg" + (p.isMobile ? "" : " ch-sheet-bg--desk")} onClick={p.onClose}>
      <div className={"ch-sheet" + (p.isMobile ? "" : " ch-sheet--desk")} onClick={function(e) { e.stopPropagation(); }}>
        <p className="ch-sheet-lbl">{p.isEdit ? "Editar evento" : "Novo evento"}</p>
        <div className="ch-field">
          <input className="ch-in ui-in" value={ev.title} onChange={function(e) { p.setDraft(Object.assign({}, ev, { title: e.target.value })); }}
            placeholder="Título" autoFocus onKeyDown={function(e) { if (e.key === "Enter") p.onSave(); if (e.key === "Escape") p.onClose(); }} />
        </div>
        <div className="ch-field">
          <label className="ch-lbl">Data</label>
          <input type="date" className="ch-in ui-in" value={p.dayKey}
            onChange={function(e) { if (e.target.value) p.onDayChange(e.target.value); }} />
        </div>
        <div className="ch-field" style={{ display: "flex", flexWrap: "wrap", gap: 18, marginBottom: 16 }}>
          <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: "#A0A0A8", cursor: "pointer" }}>
            <input type="checkbox" checked={ev.allDay} onChange={function(e) {
              p.setDraft(Object.assign({}, ev, { allDay: e.target.checked, openEnd: e.target.checked ? false : ev.openEnd }));
            }} />
            Dia todo
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: ev.allDay ? "#6E6E76" : "#A0A0A8", cursor: ev.allDay ? "default" : "pointer" }}>
            <input type="checkbox" checked={!!ev.openEnd && !ev.allDay} disabled={ev.allDay} onChange={function(e) {
              var on = e.target.checked;
              var dur = Math.max(SNAP, Number(ev.duration) || durationFromTimes(ev.time, ev.endTime) || 30);
              p.setDraft(Object.assign({}, ev, {
                openEnd: on,
                allDay: false,
                duration: dur,
                endTime: on ? ev.endTime : addMinutes(ev.time || "09:00", dur),
              }));
            }} />
            Sem hora de fim
          </label>
        </div>
        {!ev.allDay ? (
          <div className={ev.openEnd ? "ch-field" : "ch-row2 ch-field"}>
            <div>
              <label className="ch-lbl">Início</label>
              <input type="time" className="ch-in ui-in" value={ev.time || "09:00"}
                onChange={function(e) { p.setDraft(ev.openEnd ? Object.assign({}, ev, { time: e.target.value }) : withTimes({ time: e.target.value })); }} />
            </div>
            {!ev.openEnd ? (
              <div>
                <label className="ch-lbl">Fim</label>
                <input type="time" className="ch-in ui-in" value={ev.endTime || "10:00"}
                  onChange={function(e) { p.setDraft(withTimes({ endTime: e.target.value })); }} />
              </div>
            ) : (
              <div>
                <label className="ch-lbl">Duração mínima</label>
                <div className="ch-mins">
                  {MIN_DURS.map(function(m) {
                    var on = Math.max(SNAP, Number(ev.duration) || 30) === m;
                    return (
                      <button key={m} type="button" className={"ch-min ui-tap" + (on ? " is-on" : "")}
                        onClick={function() { p.setDraft(Object.assign({}, ev, { duration: m })); }}>
                        {durationLabel(m)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : null}
        {!ev.allDay && !ev.openEnd ? (
          <div className="ch-field">
            <label className="ch-lbl">Acaba no dia</label>
            <input type="date" className="ch-in ui-in ch-end-day" value={endDay} min={p.dayKey}
              onChange={function(e) { if (e.target.value) p.setDraft(Object.assign({}, ev, { endDay: e.target.value < p.dayKey ? p.dayKey : e.target.value, autoEnd: false })); }} />
            {endHint ? <p className="ch-end-hint">{endHint}</p> : null}
          </div>
        ) : null}
        <div className="ch-field">
          <label className="ch-lbl">Notas</label>
          <textarea className="ch-in ui-in" rows={3} value={ev.notes || ""} placeholder="Opcional…"
            onChange={function(e) { p.setDraft(Object.assign({}, ev, { notes: e.target.value })); }}
            style={{ resize: "vertical", lineHeight: 1.55 }} />
        </div>
        <div className="ch-field">
          <label className="ch-lbl">Cor</label>
          <div className="ch-colors">
            {COLORS.map(function(c) {
              return (
                <button key={c} type="button" className={"ch-color ui-tap" + (ev.color === c ? " is-on" : "")}
                  style={{ background: c, color: c }} onClick={function() { p.setDraft(Object.assign({}, ev, { color: c })); }} aria-label="Cor" />
              );
            })}
          </div>
        </div>
        <div className="ch-field">
          <label className="ch-lbl">Copiar para outros dias da semana</label>
          <p style={{ margin: "0 0 10px", fontSize: 12, color: "#6E6E76", lineHeight: 1.45 }}>
            {ev.allDay
              ? "O dia base fica marcado. Dias seguidos de um evento de dia todo aparecem como uma faixa contínua no topo da semana."
              : "O dia base fica marcado. Toca nos outros dias para duplicar o evento na mesma semana."}
          </p>
          <div className="ch-rep" style={{ "--rc": accent }}>
            {WEEKDAYS.map(function(w, i) {
              var isBase = i === baseDow;
              var on = repeatDays[i];
              return (
                <button key={w} type="button" aria-pressed={isBase || on}
                  className={"ch-rep-btn ui-tap" + (isBase ? " is-base" : on ? " is-on" : "")}
                  title={isBase ? "Dia base" : "Copiar para " + w}
                  onPointerDown={function(e) { e.stopPropagation(); }}
                  onClick={function(e) {
                    e.stopPropagation();
                    if (!isBase) p.toggleRepeat(i);
                  }}>{w.slice(0, 1)}</button>
              );
            })}
          </div>
        </div>
        <div className="ch-sheet-actions">
          <button type="button" className="ch-save ui-tap" onClick={p.onSave}>{p.isEdit ? "Guardar" : "Criar"}</button>
          {p.isEdit ? <button type="button" className="ch-dup ui-tap" onClick={p.onDuplicate}>Duplicar neste dia</button> : null}
          {p.isEdit ? <button type="button" className="ch-del ui-tap" onClick={p.onDelete}>Apagar</button> : null}
          <button type="button" className="ch-cancel ui-tap" onClick={p.onClose}>Cancelar</button>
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
      draft: { id: uid(), title: "", notes: "", color: ACCENT, allDay: false, openEnd: false, time: t, endTime: end, endDay: key, duration: Math.max(SNAP, durationFromTimes(t, end)) },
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
        id: ev.id, title: ev.title || "", notes: ev.notes || "", color: ev.color || ACCENT,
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
      color: sheet.draft.color || ACCENT,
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
        <style>{HUB_BACK_CSS + CHRO_CSS}</style>
        <div className="pl-screen"><PageLoader accent={ACCENT} label="Calendário" /></div>
      </div>
    );
  }

  var stageClass = "ch-stage" + (navDir > 0 ? " ch-stage--left" : navDir < 0 ? " ch-stage--right" : "");
  var monthName = new Date(view.y, view.m, 1).toLocaleDateString("pt-PT", { month: "long" });
  var headTitle = mode === "week" && !focusDay
    ? weekRangeLabel
    : mode === "month"
      ? monthName
      : (selected === todayKey ? "Hoje" : dayDate.toLocaleDateString("pt-PT", { weekday: "long" }));
  var headMeta = mode === "week" && !focusDay
    ? dayDate.toLocaleDateString("pt-PT", { month: "long", year: "numeric" })
    : mode === "month"
      ? (String(view.y) + (selected === todayKey ? " · hoje" : " · " + dayDate.toLocaleDateString("pt-PT", { weekday: "long", day: "numeric" })))
      : dayDate.toLocaleDateString("pt-PT", { day: "numeric", month: "long", year: "numeric" });
  var navPrev = mode === "week" && !focusDay ? function() { shiftWeek(-1); } : mode === "month" ? function() { shiftMonth(-1); } : function() { shiftDay(-1); };
  var navNext = mode === "week" && !focusDay ? function() { shiftWeek(1); } : mode === "month" ? function() { shiftMonth(1); } : function() { shiftDay(1); };
  var navBackLabel = mode === "week" && !focusDay ? "Semana anterior" : mode === "month" ? "Mês anterior" : "Dia anterior";
  var navFwdLabel = mode === "week" && !focusDay ? "Semana seguinte" : mode === "month" ? "Mês seguinte" : "Dia seguinte";

  return (
    <div className={"ch-root" + (isPad ? " is-pad" : "")} data-scrollable style={{ "--mc": ACCENT }}>
      <style>{HUB_BACK_CSS + CHRO_CSS + CHRO_CSS_END}</style>
      <div className="ch-glow ch-glow--a" style={{ background: moduleGlow(ACCENT) }} aria-hidden="true" />
      <div className="ch-glow ch-glow--b" style={{ background: moduleGlow(ACCENT, "12") }} aria-hidden="true" />
      <div className="ch-glow ch-glow--c" style={{ width: 260, height: 260, top: "45%", left: "40%", opacity: 0.22, background: moduleGlow(ACCENT, "0e"), animationDelay: "-15s" }} aria-hidden="true" />

      <header className="ch-head">
        <div className="ch-head-top">
          <div className="ch-brand">
            <HubBack />
            <div className="ch-brand-txt">
              <h1 className="mod-h1">Calendário</h1>
              <p className="ch-day-meta">{headTitle} · {headMeta}</p>
            </div>
          </div>
          <div className="ch-head-tools">
            <div className="ch-nav" aria-label="Navegar calendário">
              <button type="button" className="ch-nav-btn ui-tap" onClick={navPrev} aria-label={navBackLabel}>‹</button>
              <button type="button" className="ch-nav-btn ui-tap" onClick={navNext} aria-label={navFwdLabel}>›</button>
              <button type="button" className="ch-nav-today ui-tap" onClick={goToday}>Hoje</button>
              {focusDay ? <button type="button" className="ch-nav-today ui-tap" onClick={closeDayFocus}>Semana</button> : null}
            </div>
            <div className="ch-modes" role="tablist">
              {(isMobile
                ? [{ id: "line", label: "Dia" }, { id: "month", label: "Mês" }]
                : [{ id: "line", label: "Dia" }, { id: "week", label: "Semana" }, { id: "month", label: "Mês" }]
              ).map(function(m) {
                return (
                  <button key={m.id} type="button" role="tab" aria-selected={mode === m.id}
                    className={"ch-mode ui-tap ch-mode--" + m.id + (mode === m.id ? " is-on" : "")}
                    onClick={function() { setFocusDay(null); setMode(m.id); setNavDir(0); }}>{m.label}</button>
                );
              })}
            </div>
            {!isMobile ? (
              <button type="button" className="ch-new ui-tap" onClick={function() { openCreate(); }}>+ Evento</button>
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
                <p className="ch-ag-daylbl">{dayDate.toLocaleDateString("pt-PT", { weekday: "long", day: "numeric" })}</p>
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
        <button type="button" className="ch-fab ui-tap" onClick={function() { openCreate(); }} aria-label="Novo evento">+</button>
      ) : null}

      <DayTasksSheet open={!!taskDayKey} dayKey={taskDayKey || todayKey} todayKey={todayKey} tasks={taskSheetList} onClose={closeTasksDay} onOpenTasks={goTasksModule} />

      {sheet ? (
        <EventSheet
          open={true}
          isMobile={isMobile || isTouch}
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
