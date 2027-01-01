import { createPortal } from "react-dom";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../lib/AuthContext";
import * as focusStore from "../lib/focusStore";
import * as focusTimer from "../lib/focusTimer";
import { MODULE_ENTRY_CSS } from "../lib/pageMotion";
import { PageLoader } from "../components/PageLoader";
import { MICRO_CSS } from "../lib/microUi";
import { moduleColor, tint } from "../lib/theme";
import { useCloudSync } from "../lib/useCloudSync";
import { isCloudPullPaused } from "../lib/cloudSyncGuard";
import { onSync } from "../lib/syncEvents";
import Segmented from "../components/Segmented";
import BarChart from "../components/hub/BarChart";
import { CheckIcon, CloseIcon, FocusGlyph, InboxIcon, LeftIcon, PauseIcon, PlayIcon, PlusIcon, ResetIcon, TrashIcon } from "../components/icons";

var ACCENT = moduleColor("focus");
var AMBER = "#F0B75E";

var ICONS = ["◈", "◷", "✦", "◇", "⌘", "€", "▦", "◉", "✎", "◆"];
var CLOCK_STYLES = [
  { id: "digital", label: "Digital" },
  { id: "analog", label: "Analógico" },
  { id: "ring", label: "Anel" },
  { id: "blocks", label: "Blocos" },
];

var SECTIONS = [
  { id: "clock", label: "Relógio" },
  { id: "time", label: "Tempo" },
  { id: "notes", label: "Notas" },
  { id: "analytics", label: "Análise" },
  { id: "tasks", label: "Tarefas" },
];

var FX_CSS = [
  MICRO_CSS,
  ".fs-root{height:100%;min-height:0;overflow-y:auto;color:var(--text)}",
  ".fs-head .ui-seg{max-width:100%;overflow-x:auto;scrollbar-width:none}",
  ".fs-titles{display:flex;align-items:center;gap:13px;min-width:0}",
  ".fs-titles h1{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".fs-titles p{margin-top:2px;font-size:14.5px;color:var(--muted)}",
  ".fs-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:16px}",
  ".fs-proj{display:flex;flex-direction:column;gap:18px;min-height:206px;padding:20px;border:1px solid var(--line);border-radius:var(--radius-lg);background:var(--card);cursor:pointer;transition:border-color var(--dur) var(--ease),opacity var(--dur) var(--ease)}",
  ".fs-proj:hover{border-color:var(--line-2)}",
  ".fs-proj.is-drag{opacity:.42}",
  ".fs-proj-top{display:flex;align-items:center;gap:13px;min-width:0}",
  ".fs-proj-top>div{flex:1;min-width:0}",
  ".fs-proj-ic{display:flex;align-items:center;justify-content:center;flex-shrink:0;width:46px;height:46px;border-radius:14px;background:color-mix(in srgb,var(--pc) 19%,transparent);color:var(--pc)}",
  ".fs-proj h2{font-size:18px;font-weight:400;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".fs-proj-top p{margin-top:2px;font-size:14px;color:var(--muted)}",
  ".fs-goal-l{display:flex;justify-content:space-between;gap:10px;font-size:13.5px;color:var(--muted)}",
  ".fs-goal-l b{font-weight:450;color:var(--text)}",
  ".fs-bar{height:7px;margin-top:9px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden}",
  ".fs-bar i{display:block;height:100%;border-radius:99px;background:var(--lime);transition:width var(--dur-slow) var(--ease)}",
  ".fs-proj-foot{display:flex;align-items:center;gap:4px;margin-top:auto}",
  ".fs-proj-foot .ui-line-btn{margin-right:auto}",
  ".fs-proj--add{align-items:center;justify-content:center;gap:12px;border:1px dashed var(--line-2);background:transparent;color:var(--muted);font-size:15px}",
  ".fs-h2{margin:34px 0 12px;font-size:20px;font-weight:400;line-height:1.25}",
  ".fs-passed{border-radius:var(--radius-lg);transition:background-color var(--dur) var(--ease)}",
  ".fs-passed.is-hot{background:rgba(215,139,247,.1);box-shadow:0 0 0 1.5px var(--mc)}",
  ".fs-passed-list{padding:4px 18px;border:1px solid var(--line);border-radius:var(--radius-lg);background:var(--card)}",
  ".fs-passed-row{display:flex;align-items:center;gap:13px;min-height:62px;border-top:1px solid var(--line);cursor:pointer}",
  ".fs-passed-row:first-child{border-top:none}",
  ".fs-passed-row .fs-proj-ic{width:36px;height:36px;border-radius:11px}",
  ".fs-passed-row h3{flex:1;min-width:0;font-size:15.5px;font-weight:400;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".fs-passed-row>span:not(.fs-proj-ic){color:var(--faint);font-size:14px;font-variant-numeric:tabular-nums}",
  ".fs-passed-empty{display:flex;align-items:center;justify-content:center;min-height:92px;padding:16px;border:1px dashed var(--line-2);border-radius:var(--radius-lg);text-align:center;color:var(--faint);font-size:14.5px}",
  ".fs-duo{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:16px;align-items:start}",
  ".fs-side{display:flex;flex-direction:column;gap:16px;min-width:0}",
  ".fs-card{padding:20px;border:1px solid var(--line);border-radius:var(--radius-lg);background:var(--card);min-width:0}",
  ".fs-card>h2{margin-bottom:14px;font-size:18px;font-weight:400}",
  ".fs-clockcard{display:flex;flex-direction:column;align-items:center;gap:26px;min-height:min(680px,calc(100dvh - 140px));padding:22px}",
  ".fs-modes{display:flex;justify-content:center;gap:7px;flex-wrap:wrap}",
  ".fs-modes .ui-chip span{color:var(--faint);font-variant-numeric:tabular-nums}",
  ".fs-modes .ui-chip.is-on span{color:inherit;opacity:.75}",
  ".fs-clockmid{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;width:100%}",
  ".fs-phase{display:inline-flex;align-items:center;gap:9px;font-size:16px;color:var(--muted)}",
  ".fs-phase i{width:9px;height:9px;border-radius:50%;background:var(--glow)}",
  ".fs-clock{position:relative;display:flex;align-items:center;justify-content:center;width:100%;min-height:300px;--d:300px}",
  ".fs-digital{font-weight:300;font-size:calc(var(--d)*.25);letter-spacing:-.045em;line-height:1;color:#fff;font-variant-numeric:tabular-nums}",
  ".fs-digital--big{font-size:calc(var(--d)*.46)}",
  ".fs-round{position:relative;width:var(--d);height:var(--d);display:flex;align-items:center;justify-content:center}",
  ".fs-round svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}",
  ".fs-round-track{fill:none;stroke:rgba(255,255,255,.07);stroke-width:7}",
  ".fs-round-prog{fill:none;stroke:var(--glow);stroke-width:7;stroke-linecap:round;transition:stroke-dashoffset .9s linear}",
  ".fs-tick{stroke:rgba(255,255,255,.22);stroke-width:1.4;stroke-linecap:round}",
  ".fs-tick.is-big{stroke:rgba(255,255,255,.6);stroke-width:2}",
  ".fs-hand{stroke-linecap:round;transform-origin:70px 70px}",
  ".fs-blocks{display:flex;gap:calc(var(--d)*.026);align-items:center;justify-content:center}",
  ".fs-block{display:flex;align-items:center;justify-content:center;width:calc(var(--d)*.25);height:calc(var(--d)*.36);border-radius:calc(var(--d)*.06);background:#232428;box-shadow:inset 0 0 0 1px var(--line);font-size:calc(var(--d)*.22);font-weight:300;font-variant-numeric:tabular-nums}",
  ".fs-block-sep{font-size:calc(var(--d)*.15);color:var(--faint)}",
  ".fs-controls{display:flex;align-items:center;gap:12px}",
  ".fs-play{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-width:184px;min-height:56px;padding:0 28px;border:none;border-radius:999px;background:var(--lime);color:var(--on-lime);font-size:17px;font-weight:500;cursor:pointer;transition:background-color var(--dur) var(--ease),transform var(--dur-fast) var(--ease)}",
  ".fs-play:hover{background:#c8ea4e}",
  ".fs-play:active{transform:scale(.97)}",
  ".fs-play.is-run{background:rgba(255,255,255,.1);color:var(--text)}",
  ".fs-play.is-run:hover{background:rgba(255,255,255,.16)}",
  ".fs-round-btn{display:inline-flex;align-items:center;justify-content:center;width:56px;height:56px;padding:0;border:none;border-radius:50%;background:rgba(255,255,255,.07);color:var(--text);cursor:pointer}",
  ".fs-round-btn:hover{background:rgba(255,255,255,.13)}",
  ".fs-custom{display:flex;gap:12px;width:min(340px,100%)}",
  ".fs-custom label{flex:1}",
  ".fs-custom .ui-lbl{margin-top:0}",
  ".fs-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:16px}",
  ".fs-stat{padding:16px 18px;border:1px solid var(--line);border-radius:var(--radius-lg);background:var(--card)}",
  ".fs-stat p{font-size:14px;color:var(--muted)}",
  ".fs-stat strong{display:block;margin-top:7px;font-size:25px;font-weight:350;letter-spacing:-.025em;font-variant-numeric:tabular-nums}",
  ".fs-mini{display:flex;gap:10px;margin-bottom:6px}",
  ".fs-mini div{flex:1}",
  ".fs-mini p{font-size:13.5px;color:var(--muted)}",
  ".fs-mini strong{display:block;margin-top:3px;font-size:22px;font-weight:350;letter-spacing:-.025em}",
  ".fs-form{display:grid;grid-template-columns:1fr 1fr;gap:0 12px;max-width:620px}",
  ".fs-form label:last-of-type{grid-column:1/-1}",
  ".fs-input{width:100%;min-height:42px}",
  ".fs-help{margin-top:16px;font-size:14px;line-height:1.5;color:var(--faint)}",
  ".fs-add{display:flex;gap:8px;margin-bottom:8px}",
  ".fs-add .ui-x{width:42px;height:42px;border:1px solid var(--line-2)}",
  ".fs-add .ui-x:disabled{opacity:.4;cursor:default}",
  ".fs-empty{padding:18px 0 8px;color:var(--faint);font-size:14.5px}",
  ".fs-task{display:flex;align-items:center;gap:12px;min-height:50px;border-top:1px solid var(--line)}",
  ".fs-task:first-child{border-top:none}",
  ".fs-task>span{flex:1;min-width:0;font-size:15px;line-height:1.35;overflow-wrap:anywhere}",
  ".fs-task.done>span{color:var(--faint);text-decoration:line-through}",
  ".fs-task-check{display:flex;align-items:center;justify-content:center;flex-shrink:0;width:22px;height:22px;min-height:0;padding:0;border:1.5px solid rgba(255,255,255,.28);border-radius:50%;background:transparent;color:var(--on-lime);cursor:pointer}",
  ".fs-task-check:hover{border-color:var(--lime)}",
  ".fs-task-check.on{border-color:var(--lime);background:var(--lime)}",
  ".fs-idea{display:flex;align-items:flex-start;gap:12px;padding:13px 0;border-top:1px solid var(--line);font-size:15px;line-height:1.5}",
  ".fs-idea:first-child{border-top:none}",
  ".fs-idea>div{flex:1;min-width:0;white-space:pre-wrap;overflow-wrap:anywhere}",
  ".fs-idea time{display:block;margin-top:2px;font-size:13px;color:var(--faint)}",
  ".fs-area{width:100%;min-height:min(440px,48vh);resize:vertical;line-height:1.65}",
  "#root .fs-area{padding:16px;font-size:16px}",
  ".fs-row{display:flex;align-items:center;gap:12px;margin-top:12px}",
  ".fs-goal-foot{display:flex;gap:6px 22px;flex-wrap:wrap;margin-top:12px;font-size:14px;color:var(--muted)}",
  ".fs-goal-foot b{font-weight:450;color:var(--text)}",
  ".fs-log{display:grid;grid-template-columns:minmax(96px,1.2fr) 1fr 1fr 2fr;align-items:center;gap:12px;min-height:46px;border-top:1px solid var(--line);font-size:14.5px;font-variant-numeric:tabular-nums}",
  ".fs-log.is-h{border-top:none;min-height:30px;color:var(--faint);font-size:13.5px}",
  ".fs-log span:last-child{color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".fs-icons{display:flex;gap:8px;flex-wrap:wrap}",
  ".fs-iconchip{display:flex;align-items:center;justify-content:center;width:44px;height:44px;padding:0;border:1px solid var(--line-2);border-radius:13px;background:transparent;color:var(--muted);cursor:pointer}",
  ".fs-iconchip.on{border-color:transparent;background:rgba(215,139,247,.18);color:#dea0fa}",
  ".fs-colorchip{width:32px;height:32px;min-height:0;padding:0;border:none;border-radius:50%;cursor:pointer}",
  ".fs-colorchip.on{box-shadow:0 0 0 3px var(--pop),0 0 0 5px currentColor}",
  ".fs-colors{display:flex;gap:13px;flex-wrap:wrap}",
  ".fs-tog{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:48px;margin-top:14px;padding:0;border:none;background:transparent;color:var(--text);font-size:15px;text-align:left;cursor:pointer}",
  ".fs-immersive{position:fixed;inset:0;z-index:200;display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:20px;padding:max(28px,env(safe-area-inset-top)) 20px max(34px,env(safe-area-inset-bottom));background:radial-gradient(75% 60% at 50% 46%,color-mix(in srgb,var(--glow) 15%,#101113),#0d0e10 72%);color:var(--text);animation:appearIn var(--dur-slow) var(--ease)}",
  ".fs-immersive>p{font-size:16px;color:var(--muted)}",
  ".fs-immersive .fs-round-prog,.fs-immersive .fs-round-track{stroke-width:4}",
  ".fs-immersive .fs-clock{--d:min(78vw,58vh,560px);min-height:0}",
  ".fs-immersive-foot{display:flex;flex-direction:column;align-items:center;gap:18px;transition:opacity .4s var(--ease)}",
  ".fs-immersive-foot small{font-size:13.5px;color:var(--faint)}",
  ".fs-immersive:not(.is-open) .fs-immersive-foot{opacity:.42}",
  ".fs-immersive:hover .fs-immersive-foot{opacity:1}",
  ".fs-phase-flash{position:fixed;inset:0;z-index:210;pointer-events:none;background:radial-gradient(circle at 50% 45%,rgba(215,139,247,.24),transparent 65%);animation:uiFlash .85s var(--ease) both}",
  ".fs-phase-flash--break{background:radial-gradient(circle at 50% 45%,rgba(240,183,94,.24),transparent 65%)}",
  "@media(max-width:1199px){.fs-duo{grid-template-columns:minmax(0,1fr)}.fs-clockcard{min-height:560px}.fs-side{display:grid;grid-template-columns:1fr 1fr}.fs-task-check{width:26px;height:26px}.fs-iconchip{width:48px;height:48px}}",
  "@media(max-width:719px){.fs-grid{grid-template-columns:minmax(0,1fr);gap:12px}.fs-proj{min-height:0}.fs-side{display:flex;gap:12px}.fs-duo{gap:12px}.fs-clockcard{min-height:0;padding:18px 14px 24px;gap:22px}.fs-clock{--d:min(74vw,290px);min-height:min(74vw,290px)}.fs-stats{grid-template-columns:1fr 1fr;gap:10px}.fs-stat{padding:14px}.fs-log{grid-template-columns:1.1fr .8fr .7fr 1.3fr;gap:8px;font-size:14px}.fs-head .ui-seg{width:100%}.fs-head .ui-seg button{flex:1 0 auto;padding:0 11px}.fs-modes{flex-wrap:nowrap;justify-content:flex-start;max-width:100%;overflow-x:auto;scrollbar-width:none}.fs-modes .ui-chip{flex-shrink:0}.fs-titles h1{font-size:22px!important}.fs-immersive-foot small{display:none}.fs-work-head{position:relative}.fs-work-head .ui-head-tools{width:100%}.fs-work-head .fs-titles{padding-right:44px}.fs-work-head .ui-x.is-del{position:absolute;top:8px;right:0}}",
  "@media(max-width:400px){.fs-play{min-width:150px}}",
].join("");

function playBeep(freq) {
  try {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    var ctx = new Ctx();
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.frequency.value = freq || 760;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
    osc.start(); osc.stop(ctx.currentTime + 0.5);
    osc.onended = function() { try { ctx.close(); } catch (e) {} };
  } catch (e) {}
}

function weekdayShort(dayKey) {
  var p = dayKey.split("-");
  var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  return d.toLocaleDateString("pt-PT", { weekday: "short" }).replace(".", "");
}

function dayLabel(dayKey, today) {
  if (dayKey === today) return "Hoje";
  var p = String(dayKey || "").split("-");
  var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  return isNaN(d) ? dayKey : d.toLocaleDateString("pt-PT", { day: "numeric", month: "long" });
}

function fmtHours(min) {
  var h = Math.floor(min / 60);
  var m = min % 60;
  if (!h) return m + " min";
  if (!m) return h + "h";
  return h + "h " + m + "m";
}

function reviewDraftKey(projectId) {
  return "focus-review-draft:" + projectId;
}

/* --------------------------- VISUALIZAÇÕES RELÓGIO --------------------------- */

function DigitalClock(props) {
  return <div className="fs-digital fs-digital--big">{focusTimer.fmtClock(props.secs)}</div>;
}

function AnalogClock(props) {
  var total = props.total || 1;
  var minAngle = (total - props.secs) / total * 360;
  var secAngle = (60 - props.secs % 60) / 60 * 360;
  return (
    <div className="fs-round" role="img" aria-label={focusTimer.fmtClock(props.secs)}>
      <svg viewBox="0 0 140 140" aria-hidden="true">
        {Array.from({ length: 60 }, function(_, i) {
          var big = i % 5 === 0;
          return <line key={i} className={"fs-tick" + (big ? " is-big" : "")} x1="70" y1="6" x2="70" y2={big ? 14 : 10} transform={"rotate(" + i * 6 + " 70 70)"} />;
        })}
        <line className="fs-hand" x1="70" y1="70" x2="70" y2="32" stroke="var(--glow)" strokeWidth="4" transform={"rotate(" + minAngle + " 70 70)"} />
        <line className="fs-hand" x1="70" y1="78" x2="70" y2="22" stroke="#fff" strokeWidth="1.4" transform={"rotate(" + secAngle + " 70 70)"} />
        <circle cx="70" cy="70" r="4" fill="#fff" />
      </svg>
    </div>
  );
}

function RingClock(props) {
  var r = 64;
  var c = 2 * Math.PI * r;
  var pct = props.total > 0 ? props.secs / props.total : 0;
  return (
    <div className="fs-round">
      <svg viewBox="0 0 140 140" aria-hidden="true">
        <circle className="fs-round-track" cx="70" cy="70" r={r} />
        <circle className="fs-round-prog" cx="70" cy="70" r={r} strokeDasharray={c} strokeDashoffset={c * (1 - pct)} transform="rotate(-90 70 70)" />
      </svg>
      <div className="fs-digital">{focusTimer.fmtClock(props.secs)}</div>
    </div>
  );
}

function BlocksClock(props) {
  return (
    <div className="fs-blocks" role="img" aria-label={focusTimer.fmtClock(props.secs)}>
      {focusTimer.fmtClock(props.secs).split("").map(function(ch, i) {
        if (ch === ":") return <span key={i} className="fs-block-sep">:</span>;
        return <span key={i} className="fs-block">{ch}</span>;
      })}
    </div>
  );
}

function ClockDisplay(props) {
  var common = { secs: props.secs, total: props.total };
  var inner = <DigitalClock {...common} />;
  if (props.style === "analog") inner = <AnalogClock {...common} />;
  else if (props.style === "ring") inner = <RingClock {...common} />;
  else if (props.style === "blocks") inner = <BlocksClock {...common} />;
  return <div className="fs-clock">{inner}</div>;
}

function ImmersiveSession(props) {
  if (!props.active) return null;
  return createPortal(
    <div className={"fs-immersive" + (props.showControls ? " is-open" : "")} style={{ "--glow": props.phaseColor }} onClick={props.onToggleControls} role="presentation">
      <p>{props.phase === "focus" ? props.name : "Pausa"}</p>
      <ClockDisplay style={props.clockStyle} secs={props.secsLeft} total={props.phaseTotal} />
      <div className="fs-immersive-foot" onClick={function(e) { e.stopPropagation(); }}>
        <div className="fs-controls">
          <button type="button" className="fs-round-btn" onClick={props.onReset} aria-label="Recomeçar" title="Recomeçar"><ResetIcon size={20} /></button>
          <button type="button" className={"fs-play" + (props.running ? " is-run" : "")} onClick={props.onPause}>
            {props.running ? <><PauseIcon size={19} />Pausar</> : <><PlayIcon size={19} />Continuar</>}
          </button>
          <button type="button" className="fs-round-btn" onClick={props.onExitImmersive} aria-label="Sair do ecrã inteiro" title="Sair do ecrã inteiro"><CloseIcon size={20} /></button>
        </div>
        <small>Espaço pausa e continua</small>
      </div>
    </div>,
    document.body
  );
}

/* ------------------------------ SELETOR PROJETOS ------------------------------ */

function renderFocusCard(p, opts) {
  var prog = focusStore.goalProgress(p, opts.metrics || []);
  return (
    <article
      key={p.id}
      className={"fs-proj" + (opts.dragId === p.id ? " is-drag" : "")}
      style={{ "--pc": tint(p.color) }}
      draggable={!!opts.canDrag}
      onClick={function() { opts.onSelect(p); }}
      onDragStart={function(e) {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", p.id);
        if (opts.onDragStart) opts.onDragStart();
      }}
      onDragOver={opts.onDragOver}
      onDrop={opts.onDrop}
      onDragEnd={opts.onDragEnd}
    >
      <div className="fs-proj-top">
        <span className="fs-proj-ic"><FocusGlyph glyph={p.icon} size={22} /></span>
        <div>
          <h2>{p.name}</h2>
          <p>{prog.studied ? fmtHours(prog.studied) + " de estudo" : "Ainda por começar"}</p>
        </div>
      </div>
      <div>
        <p className="fs-goal-l">{prog.goalMin > 0 ? <><span>Meta de {p.goal_hours}h</span><b>{prog.pct}%</b></> : <span>Sem meta definida</span>}</p>
        <div className="fs-bar"><i style={{ width: (prog.goalMin > 0 ? Math.min(100, prog.pct) : 0) + "%" }} /></div>
      </div>
      <div className="fs-proj-foot">
        <button type="button" className="ui-line-btn" onClick={function(e) { e.stopPropagation(); if (opts.onQuickStart) opts.onQuickStart(p); }}><PlayIcon size={15} />Iniciar</button>
        <button type="button" className="ui-x" title="Mover para os que já passaram" aria-label={"Arquivar " + p.name} onClick={function(e) { opts.onArchive(e, p); }}><InboxIcon size={17} /></button>
        <button type="button" className="ui-x is-del" title="Eliminar projeto" aria-label={"Eliminar " + p.name} onClick={function(e) { opts.onDelete(e, p); }}><TrashIcon size={17} /></button>
      </div>
    </article>
  );
}

function ProjectPicker(props) {
  var modalS = useState(false);
  var modalOpen = modalS[0], setModalOpen = modalS[1];
  var nameS = useState("");
  var name = nameS[0], setName = nameS[1];
  var iconS = useState("◈");
  var icon = iconS[0], setIcon = iconS[1];
  var colorS = useState(focusStore.PROJECT_COLORS[0]);
  var color = colorS[0], setColor = colorS[1];
  var goalS = useState("");
  var goal = goalS[0], setGoal = goalS[1];
  var deadlineS = useState("");
  var deadline = deadlineS[0], setDeadline = deadlineS[1];
  var hasGoalS = useState(false);
  var hasGoal = hasGoalS[0], setHasGoal = hasGoalS[1];
  var shelfS = useState(focusStore.loadShelf);
  var shelf = shelfS[0];
  useEffect(function() {
    function onPrefs() { shelfS[1](focusStore.loadShelf()); }
    window.addEventListener("sinapse-prefs", onPrefs);
    return function() { window.removeEventListener("sinapse-prefs", onPrefs); };
  }, []);
  var dragIdS = useState(null);
  var dragId = dragIdS[0], setDragId = dragIdS[1];
  var hotPassS = useState(false);
  var hotPass = hotPassS[0], setHotPass = hotPassS[1];
  var split = focusStore.splitProjects(props.projects, shelf);
  var canDrag = false;
  try { canDrag = window.matchMedia("(hover: hover) and (pointer: fine)").matches; } catch (e) {}

  function persistShelf(next) {
    shelfS[1](focusStore.saveShelf(next));
  }

  function openCreate() {
    setName(""); setIcon("◈"); setColor(focusStore.PROJECT_COLORS[props.projects.length % focusStore.PROJECT_COLORS.length]);
    setGoal(""); setDeadline(""); setHasGoal(false); setModalOpen(true);
  }

  function create() {
    if (!name.trim()) return;
    var p = focusStore.newProject(name.trim(), {
      icon: icon, color: color,
      goal_hours: hasGoal ? Math.max(0, parseFloat(goal) || 0) : 0,
      deadline: hasGoal ? deadline : "",
    });
    props.onCreate(p);
    persistShelf({
      order: [p.id].concat(shelf.order.filter(function(id) { return id !== p.id; })),
      archived: shelf.archived.filter(function(id) { return id !== p.id; }),
    });
    setModalOpen(false);
    props.onSelect(p);
  }

  function archiveProject(e, p) {
    e.stopPropagation();
    persistShelf({
      order: shelf.order.filter(function(id) { return id !== p.id; }),
      archived: [p.id].concat(shelf.archived.filter(function(id) { return id !== p.id; })),
    });
  }

  function restoreProject(e, p) {
    e.stopPropagation();
    persistShelf({
      archived: shelf.archived.filter(function(id) { return id !== p.id; }),
      order: [p.id].concat(shelf.order.filter(function(id) { return id !== p.id; })),
    });
  }

  function reorderActive(fromId, toId) {
    if (!fromId || !toId || fromId === toId) return;
    var ids = split.active.map(function(p) { return p.id; });
    var from = ids.indexOf(fromId);
    var to = ids.indexOf(toId);
    if (from < 0 || to < 0) return;
    ids.splice(from, 1);
    ids.splice(to, 0, fromId);
    persistShelf({ order: ids, archived: shelf.archived });
  }

  function removeProject(e, p) {
    e.stopPropagation();
    if (!props.onDelete) return;
    var studied = fmtHours(focusStore.totalMinutes(props.metricsByProject[p.id] || []));
    var msg = "Eliminar o projeto \"" + p.name + "\"?\n\nSerão apagados também os registos de estudo (" + studied + "), notas e tarefas associados. Esta acção fica guardada.";
    if (!window.confirm(msg)) return;
    props.onDelete(p);
  }

  return (
    <div className="fs-root" data-scrollable>
      <style>{MODULE_ENTRY_CSS + FX_CSS}</style>
      <div className="ui-page">
        <header className="ui-head">
          <h1 className="mod-h1">Estúdio de foco</h1>
          <div className="ui-head-tools">
            <button type="button" className="is-primary" onClick={openCreate}><PlusIcon size={16} />Novo projeto</button>
          </div>
        </header>
        <main className="ui-page-body">
          <div className="fs-grid">
            {split.active.map(function(p) {
              return renderFocusCard(p, {
                canDrag: canDrag,
                dragId: dragId,
                onSelect: props.onSelect,
                onDelete: removeProject,
                onArchive: archiveProject,
                onQuickStart: props.onQuickStart,
                metrics: props.metricsByProject[p.id] || [],
                onDragStart: function() { setDragId(p.id); },
                onDragOver: function(e) { e.preventDefault(); },
                onDrop: function(e) {
                  e.preventDefault();
                  reorderActive(dragId, p.id);
                  setDragId(null);
                },
                onDragEnd: function() { setDragId(null); setHotPass(false); },
              });
            })}
            <button type="button" className="fs-proj fs-proj--add" onClick={openCreate}><PlusIcon size={22} />Novo projeto</button>
          </div>

          <h2 className="fs-h2">Já passaram</h2>
          <div
            className={"fs-passed" + (hotPass ? " is-hot" : "")}
            onDragOver={function(e) { if (!dragId) return; e.preventDefault(); setHotPass(true); }}
            onDragLeave={function() { setHotPass(false); }}
            onDrop={function(e) {
              e.preventDefault();
              setHotPass(false);
              if (!dragId) return;
              var p = props.projects.find(function(x) { return x.id === dragId; });
              if (p) archiveProject(e, p);
              setDragId(null);
            }}
          >
            {split.passed.length ? (
              <div className="fs-passed-list">
                {split.passed.map(function(p) {
                  return (
                    <div key={p.id} className="fs-passed-row" style={{ "--pc": tint(p.color) }} onClick={function() { props.onSelect(p); }}>
                      <span className="fs-proj-ic"><FocusGlyph glyph={p.icon} size={18} /></span>
                      <h3>{p.name}</h3>
                      <span>{fmtHours(focusStore.totalMinutes(props.metricsByProject[p.id] || []))}</span>
                      <button type="button" className="ui-x" title="Voltar aos ativos" aria-label={"Voltar a pôr " + p.name + " nos ativos"} onClick={function(e) { restoreProject(e, p); }}><ResetIcon size={17} /></button>
                      <button type="button" className="ui-x is-del" title="Eliminar projeto" aria-label={"Eliminar " + p.name} onClick={function(e) { removeProject(e, p); }}><TrashIcon size={17} /></button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="fs-passed-empty">{canDrag ? "Arrasta para aqui os projetos que já acabaste." : "Os projetos que arquivares ficam aqui."}</p>
            )}
          </div>
        </main>
      </div>

      {modalOpen && (
        <div className="ui-sheet-bg" onClick={function(e) { if (e.target === e.currentTarget) setModalOpen(false); }}>
          <div className="ui-sheet" role="dialog" aria-modal="true" aria-label="Novo projeto de foco">
            <div className="ui-sheet-hd">
              <h2>Novo projeto de foco</h2>
              <button type="button" className="ui-x" aria-label="Fechar" onClick={function() { setModalOpen(false); }}><CloseIcon size={18} /></button>
            </div>
            <div className="ui-sheet-body">
              <label><span className="ui-lbl">Nome</span>
                <input className="fs-input" value={name} onChange={function(e) { setName(e.target.value); }} onKeyDown={function(e) { if (e.key === "Enter") create(); }} placeholder="Exame de Cálculo" autoFocus /></label>
              <p className="ui-lbl">Ícone</p>
              <div className="fs-icons">
                {ICONS.map(function(ic) {
                  return <button key={ic} type="button" className={"fs-iconchip" + (icon === ic ? " on" : "")} aria-label="Ícone" aria-pressed={icon === ic} onClick={function() { setIcon(ic); }}><FocusGlyph glyph={ic} size={20} /></button>;
                })}
              </div>
              <p className="ui-lbl">Cor</p>
              <div className="fs-colors">
                {focusStore.PROJECT_COLORS.map(function(c) {
                  return <button key={c} type="button" className={"fs-colorchip" + (color === c ? " on" : "")} aria-label="Cor" aria-pressed={color === c} style={{ background: tint(c), color: tint(c) }} onClick={function() { setColor(c); }} />;
                })}
              </div>
              <button type="button" role="switch" aria-checked={hasGoal} className={"fs-tog" + (hasGoal ? " is-on" : "")} onClick={function() { setHasGoal(!hasGoal); }}>Definir uma meta de horas<i className="ui-switch" aria-hidden="true" /></button>
              {hasGoal ? (
                <div className="fs-form">
                  <label><span className="ui-lbl">Horas</span>
                    <input type="number" min={0} className="fs-input" value={goal} onChange={function(e) { setGoal(e.target.value); }} placeholder="40" /></label>
                  <label style={{ gridColumn: "auto" }}><span className="ui-lbl">Até</span>
                    <input type="date" className="fs-input" value={deadline} onChange={function(e) { setDeadline(e.target.value); }} /></label>
                </div>
              ) : null}
            </div>
            <div className="ui-sheet-foot">
              <button type="button" className="ui-line-btn" onClick={function() { setModalOpen(false); }}>Cancelar</button>
              <button type="button" className="is-primary" disabled={!name.trim()} onClick={create}>Criar e abrir</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------ WORKSPACE PRINCIPAL ------------------------------ */

export default function Focus() {
  var auth = useAuth();

  var hydratedS = useState(false);
  var isHydrated = hydratedS[0], setIsHydrated = hydratedS[1];
  var projectsS = useState([]);
  var projects = projectsS[0], setProjects = projectsS[1];
  var activeProjectS = useState(null);
  var activeProject = activeProjectS[0], setActiveProject = activeProjectS[1];

  var allMetricsS = useState([]);
  var allMetrics = allMetricsS[0], setAllMetrics = allMetricsS[1];
  var allIdeasS = useState([]);
  var allIdeas = allIdeasS[0], setAllIdeas = allIdeasS[1];
  var allTasksS = useState([]);
  var allTasks = allTasksS[0], setAllTasks = allTasksS[1];

  var metricsRef = useRef([]);
  var ideasRef = useRef([]);
  var tasksRef = useRef([]);
  var projectsRef = useRef([]);

  var sidebarTabS = useState("clock");
  var sidebarTab = sidebarTabS[0], setSidebarTab = sidebarTabS[1];
  var notesTabS = useState("ideas");
  var notesTab = notesTabS[0], setNotesTab = notesTabS[1];

  var timerS = useState(focusTimer.getState());
  var timer = timerS[0], setTimer = timerS[1];

  var ideaInputS = useState("");
  var ideaInput = ideaInputS[0], setIdeaInput = ideaInputS[1];
  var reviewS = useState("");
  var reviewText = reviewS[0], setReviewText = reviewS[1];
  var syncS = useState("idle");
  var syncStatus = syncS[0], setSyncStatus = syncS[1];
  var taskInputS = useState("");
  var taskInput = taskInputS[0], setTaskInput = taskInputS[1];
  var reviewDirtyRef = useRef(false);
  var reviewTimerRef = useRef(0);
  var immersiveCtrlS = useState(false);
  var immersiveControls = immersiveCtrlS[0], setImmersiveControls = immersiveCtrlS[1];
  var immersiveDismissS = useState(false);
  var immersiveDismissed = immersiveDismissS[0], setImmersiveDismissed = immersiveDismissS[1];
  var phaseFlashS = useState(null);
  var phaseFlash = phaseFlashS[0], setPhaseFlash = phaseFlashS[1];
  var prevPhaseRef = useRef(focusTimer.getState().phase);

  var today = focusStore.dayKey();
  var accent = activeProject ? tint(activeProject.color) : ACCENT;
  var phaseColor = timer.phase === "focus" ? accent : AMBER;

  var projectMetrics = useMemo(function() {
    if (!activeProject) return [];
    return allMetrics.filter(function(m) { return m.project_id === activeProject.id; });
  }, [allMetrics, activeProject]);

  var projectIdeas = useMemo(function() {
    if (!activeProject) return [];
    return allIdeas.filter(function(i) { return i.project_id === activeProject.id; });
  }, [allIdeas, activeProject]);

  var projectTasks = useMemo(function() {
    if (!activeProject) return [];
    return allTasks.filter(function(t) { return t.project_id === activeProject.id; });
  }, [allTasks, activeProject]);

  var metricsByProject = useMemo(function() {
    var map = {};
    allMetrics.forEach(function(m) {
      if (!map[m.project_id]) map[m.project_id] = [];
      map[m.project_id].push(m);
    });
    return map;
  }, [allMetrics]);

  var creditMinutes = useCallback(function(min) {
    if (!activeProject || !min) return;
    var next = focusStore.addMinutesToDay(metricsRef.current, activeProject.id, today, min);
    metricsRef.current = next;
    setAllMetrics(next);
    focusStore.saveMetrics(next);
  }, [activeProject, today]);

  useEffect(function() {
    function onVoiceFocus(event) {
      var id = event && event.detail && event.detail.projectId;
      if (!id) return;
      focusStore.loadProjects().then(function(list) {
        var project = (list || []).find(function(item) { return item.id === id; });
        if (project) setActiveProject(project);
      });
    }
    window.addEventListener("sinapse-voice-focus", onVoiceFocus);
    return function() { window.removeEventListener("sinapse-voice-focus", onVoiceFocus); };
  }, []);

  useEffect(function() {
    focusTimer.setTimerHandlers({
      onFocusCredit: function(min) { playBeep(880); creditMinutes(min); },
      onPhaseChange: function() { playBeep(520); },
    });
    return focusTimer.subscribe(function(s) { setTimer(Object.assign({}, s)); });
  }, [creditMinutes]);

  useEffect(function() {
    var alive = true;
    Promise.all([
      focusStore.loadProjects().then(focusStore.ensureDefaultProject),
      focusStore.loadMetrics(),
      focusStore.loadIdeas(),
      focusStore.loadTasks(),
    ]).then(function(res) {
      if (!alive) return;
      projectsRef.current = res[0];
      metricsRef.current = res[1];
      ideasRef.current = res[2];
      tasksRef.current = res[3];
      setProjects(res[0]);
      setAllMetrics(res[1]);
      setAllIdeas(res[2]);
      setAllTasks(res[3]);
    }).finally(function() {
      if (alive) setIsHydrated(true);
    });
    return function() { alive = false; };
  }, []);

  var reloadFocus = useCallback(function() {
    return Promise.all([
      focusStore.loadProjects(),
      focusStore.loadMetrics(),
      focusStore.loadIdeas(),
      focusStore.loadTasks(),
    ]).then(function(res) {
      projectsRef.current = res[0];
      metricsRef.current = res[1];
      tasksRef.current = res[3];
      setProjects(res[0]);
      setAllMetrics(res[1]);
      setAllTasks(res[3]);
      if (!reviewDirtyRef.current) {
        ideasRef.current = res[2];
        setAllIdeas(res[2]);
      }
    });
  }, []);

  useCloudSync({
    tables: ["focus_projects", "focus_tasks", "study_ideas", "study_metrics"],
    intervalMs: 4000,
    shouldSkip: function() {
      return !isHydrated
        || isCloudPullPaused("focus_projects")
        || isCloudPullPaused("focus_tasks")
        || isCloudPullPaused("study_ideas")
        || isCloudPullPaused("study_metrics");
    },
    onPull: reloadFocus,
  });

  useEffect(function() {
    if (!isHydrated) return undefined;
    return onSync(function(detail) {
      var table = detail && detail.table;
      if (table && table !== "*" && table !== "focus_projects" && table !== "focus_tasks" && table !== "study_ideas" && table !== "study_metrics") return;
      reloadFocus();
    });
  }, [isHydrated, reloadFocus]);

  useEffect(function() {
    if (!activeProject) return;
    focusStore.saveActiveProjectId(activeProject.id);
    focusTimer.bindProject(activeProject.id);
    if (reviewDirtyRef.current) return;
    var remote = focusStore.reviewTextFor(allIdeas, activeProject.id);
    var local = "";
    try { local = localStorage.getItem(reviewDraftKey(activeProject.id)) || ""; } catch (e) {}
    if (!remote && local.trim()) {
      var migrated = focusStore.upsertReview(ideasRef.current, activeProject.id, local);
      ideasRef.current = migrated.ideas;
      setAllIdeas(migrated.ideas);
      focusStore.saveIdeas(migrated.ideas);
      setReviewText(local);
      return;
    }
    setReviewText(remote);
  }, [activeProject, allIdeas]);

  useEffect(function() { metricsRef.current = allMetrics; }, [allMetrics]);
  useEffect(function() { ideasRef.current = allIdeas; }, [allIdeas]);
  useEffect(function() { tasksRef.current = allTasks; }, [allTasks]);
  useEffect(function() { projectsRef.current = projects; }, [projects]);

  function selectProject(p) {
    setActiveProject(p);
    focusTimer.bindProject(p.id);
  }

  function exitProject() {
    setActiveProject(null);
    focusStore.saveActiveProjectId("");
  }

  function createProject(p) {
    var next = projectsRef.current.concat([p]);
    projectsRef.current = next;
    setProjects(next);
    focusStore.saveProjects(next);
  }

  async function removeProject(p) {
    if (!p || !p.id) return;
    var res = await focusStore.deleteProjectFull(
      p.id,
      projectsRef.current,
      ideasRef.current,
      metricsRef.current,
      tasksRef.current
    );
    projectsRef.current = res.projects;
    ideasRef.current = res.ideas;
    metricsRef.current = res.metrics;
    tasksRef.current = res.tasks;
    setProjects(res.projects);
    setAllIdeas(res.ideas);
    setAllMetrics(res.metrics);
    setAllTasks(res.tasks);
    if (activeProject && activeProject.id === p.id) {
      setActiveProject(null);
      focusStore.saveActiveProjectId("");
    }
    if (focusTimer.getState().projectId === p.id) {
      focusTimer.resetTimer();
      focusTimer.bindProject(null);
    }
  }

  function selectMode(id) {
    focusTimer.configureTimer({ modeId: id, running: false, phase: "focus" });
    var presets = focusTimer.getModePresets();
    var m = presets.find(function(x) { return x.id === id; }) || presets[0];
    var f = id === "custom" ? timer.customFocus : m.focus;
    focusTimer.configureTimer({ secsLeft: f * 60 });
  }

  function handlePause() {
    if (timer.running) {
      var credit = focusTimer.pauseTimer();
      if (credit > 0) creditMinutes(credit);
      setImmersiveControls(false);
    } else {
      setImmersiveDismissed(false);
      focusTimer.startTimer();
    }
  }

  function handleReset() {
    var credit = focusTimer.resetTimer();
    if (credit > 0) creditMinutes(credit);
    setImmersiveControls(false);
    setImmersiveDismissed(false);
  }

  function quickStartProject(p) {
    setActiveProject(p);
    focusTimer.bindProject(p.id);
    focusTimer.configureTimer({ modeId: "pomodoro", phase: "focus", running: false, secsLeft: 25 * 60 });
    setSidebarTab("clock");
    setImmersiveDismissed(false);
    setTimeout(function() {
      focusTimer.startTimer();
    }, 80);
  }

  useEffect(function() {
    if (prevPhaseRef.current !== timer.phase) {
      setPhaseFlash(timer.phase);
      var t = setTimeout(function() { setPhaseFlash(null); }, 900);
      prevPhaseRef.current = timer.phase;
      return function() { clearTimeout(t); };
    }
  }, [timer.phase]);

  useEffect(function() {
    if (!activeProject) return;
    function onKey(e) {
      var tag = e.target && e.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.code === "Space") {
        e.preventDefault();
        if (timer.running) {
          var credit = focusTimer.pauseTimer();
          if (credit > 0) creditMinutes(credit);
          setImmersiveControls(false);
        } else {
          setImmersiveDismissed(false);
          focusTimer.startTimer();
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return function() { window.removeEventListener("keydown", onKey); };
  }, [activeProject, timer.running, creditMinutes]);

  function addIdea(kind) {
    if (!activeProject || !ideaInput.trim()) return;
    var n = focusStore.newIdea(ideaInput.trim(), activeProject.id, kind || "idea");
    var next = [n].concat(ideasRef.current);
    ideasRef.current = next;
    setAllIdeas(next);
    setIdeaInput("");
    focusStore.saveIdeas(next);
  }

  function removeIdea(id) {
    focusStore.deleteIdea(ideasRef.current, id).then(function(next) {
      ideasRef.current = next;
      setAllIdeas(next);
    });
  }

  function onReviewChange(val) {
    setReviewText(val);
    if (!activeProject) return;
    reviewDirtyRef.current = true;
    var projectId = activeProject.id;
    try { localStorage.setItem(reviewDraftKey(projectId), val); } catch (e) {}
    if (syncStatus !== "idle") setSyncStatus("idle");
    clearTimeout(reviewTimerRef.current);
    reviewTimerRef.current = setTimeout(function() {
      var result = focusStore.upsertReview(ideasRef.current, projectId, val);
      ideasRef.current = result.ideas;
      setAllIdeas(result.ideas);
      var finish = function() { reviewDirtyRef.current = false; };
      if (result.removedId) {
        focusStore.deleteIdea(result.ideas, result.removedId).finally(finish);
        return;
      }
      focusStore.saveIdeas(result.ideas).finally(finish);
    }, 700);
  }

  function syncToDiary() {
    if (!activeProject || !reviewText.trim()) return;
    setSyncStatus("sending");
    focusStore.syncNoteToDiary(reviewText, activeProject.name).then(function(res) {
      setSyncStatus(res.ok ? "sent" : "error");
      if (!res.ok) setTimeout(function() { setSyncStatus("idle"); }, 4000);
      else setTimeout(function() { setSyncStatus("idle"); }, 3500);
    });
  }

  function updateTodayMetric(patch) {
    if (!activeProject) return;
    var prev = metricsRef.current;
    var cur = prev.find(function(m) { return m.project_id === activeProject.id && m.day_key === today; });
    var next = cur
      ? prev.map(function(m) { return m.project_id === activeProject.id && m.day_key === today ? Object.assign({}, m, patch, { updated: Date.now() }) : m; })
      : prev.concat([Object.assign(focusStore.newMetric(today, activeProject.id), patch)]);
    metricsRef.current = next;
    setAllMetrics(next);
    focusStore.saveMetrics(next);
  }

  function addTask() {
    if (!activeProject || !taskInput.trim()) return;
    var t = focusStore.newTask(taskInput.trim(), activeProject.id);
    var next = [t].concat(tasksRef.current);
    tasksRef.current = next;
    setAllTasks(next);
    setTaskInput("");
    focusStore.saveTasks(next);
  }

  function toggleTask(id) {
    var next = tasksRef.current.map(function(t) {
      return t.id === id ? Object.assign({}, t, { done: !t.done, updated: Date.now() }) : t;
    });
    tasksRef.current = next;
    setAllTasks(next);
    focusStore.saveTasks(next);
  }

  function removeTask(id) {
    focusStore.deleteTask(tasksRef.current, id).then(function(next) {
      tasksRef.current = next;
      setAllTasks(next);
    });
  }

  if (!isHydrated) {
    return (
      <div className="pl-screen">
        <PageLoader accent={ACCENT} label="Estúdio" />
      </div>
    );
  }

  if (!activeProject) {
    return (
      <ProjectPicker
        projects={projects}
        metricsByProject={metricsByProject}
        onSelect={selectProject}
        onCreate={createProject}
        onDelete={removeProject}
        onQuickStart={quickStartProject}
      />
    );
  }

  var presets = focusTimer.getModePresets();
  var focusMin = timer.modeId === "custom" ? Math.max(1, timer.customFocus || 1) : (presets.find(function(m) { return m.id === timer.modeId; }) || presets[0]).focus;
  var breakMin = timer.modeId === "custom" ? Math.max(1, timer.customBreak || 1) : (presets.find(function(m) { return m.id === timer.modeId; }) || presets[0]).break;
  var phaseTotal = (timer.phase === "focus" ? focusMin : breakMin) * 60;
  var progress = phaseTotal > 0 ? Math.max(0, Math.min(100, (1 - timer.secsLeft / phaseTotal) * 100)) : 0;
  var todayMetric = projectMetrics.find(function(m) { return m.day_key === today; }) || focusStore.newMetric(today, activeProject.id);
  var week = focusStore.lastDays(projectMetrics, 7);
  var goal = focusStore.goalProgress(activeProject, projectMetrics);
  var ideasOnly = projectIdeas.filter(function(i) { return i.kind !== "review"; });
  var dis = !isHydrated;
  var showImmersive = timer.running && !immersiveDismissed;

  var weekTotal = week.reduce(function(s, d) { return s + d.minutes; }, 0);
  var openTasks = projectTasks.filter(function(t) { return !t.done; }).length;

  var tasksView = (
    <>
      <div className="fs-add">
        <input className="fs-input" value={taskInput} disabled={dis} placeholder="Nova tarefa" aria-label="Nova tarefa"
          onChange={function(e) { setTaskInput(e.target.value); }} onKeyDown={function(e) { if (e.key === "Enter") addTask(); }} />
        <button type="button" className="ui-x" aria-label="Juntar tarefa" disabled={dis || !taskInput.trim()} onClick={addTask}><PlusIcon size={18} /></button>
      </div>
      {projectTasks.length === 0 ? <p className="fs-empty">Ainda sem tarefas neste projeto.</p> : (
        <div>
          {projectTasks.map(function(t) {
            return (
              <div key={t.id} className={"fs-task" + (t.done ? " done" : "")}>
                <button type="button" className={"fs-task-check" + (t.done ? " on" : "")} aria-pressed={!!t.done} aria-label={(t.done ? "Reabrir " : "Concluir ") + t.text}
                  onClick={function() { toggleTask(t.id); }}>{t.done ? <CheckIcon size={13} /> : null}</button>
                <span>{t.text}</span>
                <button type="button" className="ui-x is-del" aria-label={"Eliminar " + t.text} onClick={function() { removeTask(t.id); }}><TrashIcon size={16} /></button>
              </div>
            );
          })}
        </div>
      )}
    </>
  );

  var ideaField = (
    <div className="fs-add">
      <input className="fs-input" value={ideaInput} disabled={dis} placeholder="Aponta e volta ao foco" aria-label="Nova ideia"
        onChange={function(e) { setIdeaInput(e.target.value); }} onKeyDown={function(e) { if (e.key === "Enter") addIdea("idea"); }} />
      <button type="button" className="ui-x" aria-label="Guardar ideia" disabled={dis || !ideaInput.trim()} onClick={function() { addIdea("idea"); }}><PlusIcon size={18} /></button>
    </div>
  );

  function renderIdeas(list) {
    return list.map(function(it) {
      return (
        <div key={it.id} className="fs-idea">
          <div>{it.content}<time>{dayLabel(it.day_key, today)}</time></div>
          <button type="button" className="ui-x is-del" aria-label="Eliminar ideia" onClick={function() { removeIdea(it.id); }}><TrashIcon size={16} /></button>
        </div>
      );
    });
  }

  return (
    <div className="fs-root" data-scrollable style={{ "--glow": phaseColor }}>
      <style>{MODULE_ENTRY_CSS + FX_CSS}</style>
      {phaseFlash ? <div className={"fs-phase-flash fs-phase-flash--" + phaseFlash} aria-hidden="true" /> : null}

      <ImmersiveSession
        active={showImmersive}
        name={activeProject.name}
        running={timer.running}
        phase={timer.phase}
        phaseColor={phaseColor}
        clockStyle={timer.clockStyle}
        secsLeft={timer.secsLeft}
        phaseTotal={phaseTotal}
        showControls={immersiveControls}
        onToggleControls={function() { setImmersiveControls(function(v) { return !v; }); }}
        onPause={handlePause}
        onReset={handleReset}
        onExitImmersive={function() { setImmersiveDismissed(true); setImmersiveControls(false); }}
      />

      <div className="ui-page">
        <header className="ui-head fs-head fs-work-head">
          <div className="fs-titles">
            <button type="button" className="ui-x" onClick={exitProject} aria-label="Voltar aos projetos" title="Voltar aos projetos"><LeftIcon size={19} /></button>
            <span className="fs-proj-ic" style={{ "--pc": accent }}><FocusGlyph glyph={activeProject.icon} size={22} /></span>
            <div style={{ minWidth: 0 }}>
              <h1 className="mod-h1">{activeProject.name}</h1>
              <p>{timer.running ? "Sessão a decorrer" : todayMetric.minutes ? fmtHours(todayMetric.minutes) + " hoje" : "Ainda sem estudo hoje"}</p>
            </div>
          </div>
          <div className="ui-head-tools">
            <Segmented label="Secções" value={sidebarTab} onChange={setSidebarTab} options={SECTIONS} />
            <button type="button" className="ui-x is-del" title="Eliminar projeto" aria-label="Eliminar projeto"
              onClick={function() {
                if (!window.confirm("Eliminar \"" + activeProject.name + "\" e todos os dados associados?")) return;
                removeProject(activeProject);
              }}><TrashIcon size={17} /></button>
          </div>
        </header>

        <main className="ui-page-body">
          <div key={sidebarTab} className="ui-fade-in">
          {sidebarTab === "clock" && (
            <div className="fs-duo">
              <section className="fs-card fs-clockcard" aria-label="Relógio">
                <div className="fs-modes">
                  {presets.map(function(m) {
                    var on = timer.modeId === m.id;
                    return (
                      <button key={m.id} type="button" className={"ui-chip" + (on ? " is-on" : "")} aria-pressed={on} onClick={function() { selectMode(m.id); }}>
                        {m.label}{m.id === "custom" ? null : <span>{m.focus}/{m.break}</span>}
                      </button>
                    );
                  })}
                </div>
                {timer.modeId === "custom" && (
                  <div className="fs-custom">
                    <label><span className="ui-lbl">Foco, em minutos</span>
                      <input type="number" min={1} max={180} className="fs-input" value={timer.customFocus} disabled={timer.running}
                        onChange={function(e) { focusTimer.configureTimer({ customFocus: Math.max(1, parseInt(e.target.value, 10) || 1) }); }} /></label>
                    <label><span className="ui-lbl">Pausa, em minutos</span>
                      <input type="number" min={1} max={180} className="fs-input" value={timer.customBreak} disabled={timer.running}
                        onChange={function(e) { focusTimer.configureTimer({ customBreak: Math.max(1, parseInt(e.target.value, 10) || 1) }); }} /></label>
                  </div>
                )}
                <div className="fs-clockmid">
                  <p className="fs-phase"><i />{timer.phase === "focus" ? focusMin + " minutos de foco" : breakMin + " minutos de pausa"}</p>
                  <ClockDisplay style={timer.clockStyle} secs={timer.secsLeft} total={phaseTotal} />
                  <div className="fs-controls">
                    <button type="button" className={"fs-play" + (timer.running ? " is-run" : "")} disabled={dis} onClick={handlePause}>
                      {timer.running ? <><PauseIcon size={19} />Pausar</> : <><PlayIcon size={19} />{progress > 0 ? "Continuar" : "Iniciar"}</>}
                    </button>
                    <button type="button" className="fs-round-btn" disabled={dis} onClick={handleReset} aria-label="Recomeçar" title="Recomeçar"><ResetIcon size={20} /></button>
                  </div>
                </div>
                <Segmented label="Estilo do relógio" value={timer.clockStyle} onChange={function(id) { focusTimer.setClockStyle(id); }} options={CLOCK_STYLES} />
              </section>
              <aside className="fs-side">
                <section className="fs-card">
                  <h2>Hoje</h2>
                  <div className="fs-mini">
                    <div><p>Estudo</p><strong>{fmtHours(todayMetric.minutes)}</strong></div>
                    <div><p>Páginas</p><strong>{todayMetric.pages || 0}</strong></div>
                    <div><p>Semana</p><strong>{fmtHours(weekTotal)}</strong></div>
                  </div>
                  {goal.goalMin > 0 ? (
                    <div style={{ marginTop: 16 }}>
                      <p className="fs-goal-l"><span>Meta de {activeProject.goal_hours}h</span><b>{goal.pct}%</b></p>
                      <div className="fs-bar"><i style={{ width: Math.min(100, goal.pct) + "%" }} /></div>
                    </div>
                  ) : null}
                </section>
                <section className="fs-card"><h2>{openTasks ? "Tarefas, " + openTasks + " por fazer" : "Tarefas"}</h2>{tasksView}</section>
                <section className="fs-card"><h2>Ideia rápida</h2>{ideaField}{renderIdeas(ideasOnly.slice(0, 2))}</section>
              </aside>
            </div>
          )}

          {sidebarTab === "time" && (
            <>
              <div className="fs-stats">
                <div className="fs-stat"><p>Hoje</p><strong>{fmtHours(todayMetric.minutes)}</strong></div>
                <div className="fs-stat"><p>Total do projeto</p><strong>{fmtHours(goal.studied)}</strong></div>
                <div className="fs-stat"><p>Páginas hoje</p><strong>{todayMetric.pages || 0}</strong></div>
                <div className="fs-stat"><p>Sessão atual</p><strong>{timer.phase === "focus" ? focusTimer.elapsedFocusMinutes(timer) + " min" : "Em pausa"}</strong></div>
              </div>
              <section className="fs-card">
                <h2>Acertar o dia de hoje</h2>
                <div className="fs-form">
                  <label><span className="ui-lbl">Minutos</span>
                    <input type="number" min={0} className="fs-input" value={todayMetric.minutes} disabled={dis}
                      onChange={function(e) { updateTodayMetric({ minutes: Math.max(0, parseInt(e.target.value, 10) || 0) }); }} /></label>
                  <label><span className="ui-lbl">Páginas lidas</span>
                    <input type="number" min={0} className="fs-input" value={todayMetric.pages} disabled={dis}
                      onChange={function(e) { updateTodayMetric({ pages: Math.max(0, parseInt(e.target.value, 10) || 0) }); }} /></label>
                  <label><span className="ui-lbl">Matéria</span>
                    <input className="fs-input" value={todayMetric.subject} disabled={dis} placeholder="Integrais por partes"
                      onChange={function(e) { updateTodayMetric({ subject: e.target.value }); }} /></label>
                </div>
                <p className="fs-help">O relógio só soma o tempo de foco. As pausas não contam.</p>
              </section>
            </>
          )}

          {sidebarTab === "notes" && (
            <section className="fs-card">
              <div style={{ marginBottom: 18 }}>
                <Segmented label="Tipo de nota" value={notesTab} onChange={setNotesTab} options={[{ id: "ideas", label: "Ideias" }, { id: "review", label: "Revisão" }]} />
              </div>
              {notesTab === "ideas" ? (
                <>
                  {ideaField}
                  {ideasOnly.length === 0 ? <p className="fs-empty">Ainda sem ideias apontadas.</p> : <div>{renderIdeas(ideasOnly)}</div>}
                </>
              ) : (
                <>
                  <textarea className="fs-input fs-area" value={reviewText} disabled={dis} aria-label="Notas de revisão"
                    placeholder="O que é importante rever nesta matéria"
                    onChange={function(e) { onReviewChange(e.target.value); }} />
                  <div className="fs-row">
                    <button type="button" className="ui-line-btn" disabled={!reviewText.trim() || syncStatus === "sending" || !auth.user} onClick={syncToDiary}>
                      {syncStatus === "sending" ? "A enviar" : "Enviar para as Notas"}
                    </button>
                    {syncStatus === "sent" ? <span className="ui-pill is-pos">Enviado</span> : syncStatus === "error" ? <span className="ui-pill is-neg">Não foi possível enviar</span> : null}
                  </div>
                </>
              )}
            </section>
          )}

          {sidebarTab === "analytics" && (
            <>
              <div className="fs-stats">
                <div className="fs-stat"><p>Total estudado</p><strong>{fmtHours(goal.studied)}</strong></div>
                <div className="fs-stat"><p>Média por dia</p><strong>{Math.round(weekTotal / 7)} min</strong></div>
                <div className="fs-stat"><p>Melhor dia</p><strong>{fmtHours(Math.max.apply(null, week.map(function(d) { return d.minutes; })))}</strong></div>
                <div className="fs-stat"><p>Tarefas feitas</p><strong>{projectTasks.length - openTasks} de {projectTasks.length}</strong></div>
              </div>

              {goal.goalMin > 0 ? (
                <section className="fs-card" style={{ marginBottom: 16 }}>
                  <p className="fs-goal-l"><span>Meta de {activeProject.goal_hours}h{activeProject.deadline ? " até " + new Date(activeProject.deadline).toLocaleDateString("pt-PT", { day: "numeric", month: "long" }) : ""}</span><b>{goal.pct}%</b></p>
                  <div className="fs-bar"><i style={{ width: Math.min(100, goal.pct) + "%" }} /></div>
                  <div className="fs-goal-foot">
                    <span>Faltam <b>{fmtHours(goal.remaining)}</b></span>
                    {goal.daysLeft != null ? <span><b>{goal.daysLeft}</b> dias até ao fim</span> : null}
                    {goal.daysLeft != null && goal.daysLeft > 0 ? <span>Ritmo de <b>{Math.ceil(goal.remaining / goal.daysLeft)} min</b> por dia</span> : null}
                  </div>
                </section>
              ) : null}

              <section className="fs-card" style={{ marginBottom: 16 }}>
                <h2>Últimos 7 dias</h2>
                <BarChart items={week.map(function(d) { return { key: d.day_key, label: weekdayShort(d.day_key), full: dayLabel(d.day_key, today), value: d.minutes }; })}
                  format={fmtHours} axis={function(v) { return Math.round(v) + "m"; }} unit={1} />
              </section>

              <section className="fs-card">
                <h2>Registo diário</h2>
                {projectMetrics.length ? (
                  <div>
                    <div className="fs-log is-h"><span>Dia</span><span>Tempo</span><span>Páginas</span><span>Matéria</span></div>
                    {projectMetrics.slice().sort(function(a, b) { return b.day_key.localeCompare(a.day_key); }).slice(0, 14).map(function(m) {
                      return <div key={m.id} className="fs-log"><span>{dayLabel(m.day_key, today)}</span><span>{fmtHours(m.minutes)}</span><span>{m.pages || 0}</span><span>{m.subject}</span></div>;
                    })}
                  </div>
                ) : <p className="fs-empty">Os dias de estudo aparecem aqui.</p>}
              </section>
            </>
          )}

          {sidebarTab === "tasks" && <section className="fs-card">{tasksView}</section>}
          </div>
        </main>
      </div>
    </div>
  );
}

export function FocusIcon() {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
      <circle cx="24" cy="24" r="14" stroke="currentColor" strokeWidth="2"/>
      <path d="M24 14v10l6 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
    </svg>
  );
}
