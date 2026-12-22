import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import * as journalStore from "../lib/journalStore";
import * as attachmentsStore from "../lib/attachmentsStore";
import { PageLoader } from "../components/PageLoader";
import { HubBack, HUB_BACK_CSS } from "../components/HubBack";
import { MODULE_ENTRY_CSS } from "../lib/pageMotion";
import { useCloudSync } from "../lib/useCloudSync";
import { onSync } from "../lib/syncEvents";
import { pauseCloudPull, isCloudPullPaused } from "../lib/cloudSyncGuard";
import { RECOVERY_EVENT, shouldSkipCloudSync } from "../lib/recoveryFlags";
import { moduleColor, moduleGlow, PALETTE } from "../lib/theme";
import * as prefsStore from "../lib/prefsStore";
import { GLASS_CSS } from "../lib/glassUi";
import { PHONE_BP } from "../lib/mobileUi";

var ACCENT = moduleColor("journal");
var COLORS = PALETTE;
var CAT_COLORS = ["#C89191", "#7BA3B8", "#7FBA96", "#C9A978", "#A78BB5", "#D08A6A", "#7FA8A0", "#C4B48A"];
var UNGROUPED_COLOR = "#A89F92";
var UNGROUPED_KEY = "__none__";

function categoryColor(block, index) {
  if (block && typeof block.color === "string" && block.color) return block.color;
  return CAT_COLORS[(index || 0) % CAT_COLORS.length];
}

function nextCategoryColor(blocks) {
  var used = {};
  (blocks || []).forEach(function(block, index) { used[categoryColor(block, index)] = true; });
  for (var i = 0; i < CAT_COLORS.length; i++) {
    if (!used[CAT_COLORS[i]]) return CAT_COLORS[i];
  }
  return CAT_COLORS[(blocks || []).length % CAT_COLORS.length];
}
var JOURNAL_FONT = "'Manrope', sans-serif";
var JOURNAL_LETTER_SPACING = "0.04em";
var JOURNAL_LINE_HEIGHT = 1.75;
var JOURNAL_TEXT = {
  fontFamily: JOURNAL_FONT,
  color: "#EDEDEF",
  letterSpacing: JOURNAL_LETTER_SPACING,
  lineHeight: JOURNAL_LINE_HEIGHT,
};

var JR_CSS = [
  GLASS_CSS,
  ".nt-root{height:100%;min-height:0;display:flex;flex-direction:column;background:transparent;color:#EDE8DF;font-family:'Manrope',sans-serif;position:relative;overflow:hidden}",
  ".nt-head{flex-shrink:0;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:16px 22px 12px;z-index:20;position:relative;isolation:isolate;background:rgba(255,255,255,.05);backdrop-filter:blur(40px) saturate(1.85);-webkit-backdrop-filter:blur(40px) saturate(1.85);box-shadow:inset 0 1px 0 rgba(255,255,255,.4),inset 0 -1px 1px rgba(0,0,0,.22);border-bottom:1px solid rgba(255,255,255,.1)}",
  ".nt-brand{display:flex;align-items:baseline;gap:10px;min-width:0}",
  ".nt-brand h1{margin:0;font-family:'Syne',sans-serif;font-size:22px;font-weight:700;letter-spacing:-.04em;color:#EDE8DF}",
  ".nt-count{font-family:'Manrope',sans-serif;font-size:10px;letter-spacing:.8px;color:#7A756C}",
  ".nt-tools{display:flex;align-items:center;gap:8px;min-width:0;flex:0 0 auto;margin-left:auto;justify-content:flex-end}",
  ".nt-search{outline:none}",
  ".nt-new{display:flex;align-items:center;gap:8px;min-width:0}",
  ".nt-new input{width:min(180px,28vw);background:transparent;border:none;border-bottom:1px solid rgba(255,255,255,.16);color:#EDE8DF;padding:8px 2px;font-family:'Manrope',sans-serif;font-size:13px;outline:none}",
  ".nt-new input:focus{border-bottom-color:var(--mc)}",
  ".nt-new-btn{width:36px;height:36px;border:1px solid color-mix(in srgb,var(--mc) 40%,transparent);background:color-mix(in srgb,var(--mc) 14%,transparent);color:var(--mc);cursor:pointer;font-size:18px;line-height:1}",
  ".nt-rail{flex-shrink:0;display:flex;align-items:center;gap:6px;padding:10px 22px;overflow-x:auto;border-bottom:1px solid rgba(255,255,255,.06);z-index:12}",
  ".nt-chip{flex-shrink:0;display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.03);color:#8A857C;cursor:pointer;font-family:'Manrope',sans-serif;font-size:12.5px;white-space:nowrap;border-radius:999px}",
  ".nt-chip:hover{color:#EDE8DF;border-color:rgba(255,255,255,.2)}",
  ".nt-chip.is-on{color:#EDE8DF;background:color-mix(in srgb,var(--mc) 18%,rgba(255,255,255,.05));border-color:color-mix(in srgb,var(--mc) 40%,transparent)}",
  ".nt-chip.is-hot{outline:1px dashed color-mix(in srgb,var(--mc) 55%,transparent);outline-offset:2px}",
  ".nt-chip b{font-weight:500;font-family:'Manrope',sans-serif;font-size:10px;color:#7A756C}",
  ".nt-chip-x{border:none;background:transparent;color:#6A655E;cursor:pointer;padding:0 0 0 2px;font-size:14px;line-height:1}",
  ".nt-chip-x:hover{color:#C08C8C}",
  ".nt-chip-add{border-style:dashed}",
  ".nt-split{flex:1;min-height:0;display:grid;grid-template-columns:300px minmax(0,1fr)}",
  ".nt-list{min-height:0;overflow-y:auto;padding:8px 8px 28px;border-right:1px solid rgba(255,255,255,.07);user-select:none;-webkit-user-select:none}",
  ".nt-cat{margin:0 0 4px}",
  ".nt-cat-h{display:flex;align-items:center;gap:4px;min-height:30px;padding:2px 2px 2px 0}",
  ".nt-chev-btn{width:18px;height:24px;border:none;background:transparent;padding:0;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0}",
  ".nt-chev{width:0;height:0;border-top:3px solid transparent;border-bottom:3px solid transparent;border-left:4px solid #8A857C;display:block;transition:transform .15s ease}",
  ".nt-chev.is-open{transform:rotate(90deg)}",
  ".nt-dot-cat{width:7px;height:7px;margin-top:0}",
  ".nt-cat-label{flex:1;min-width:0;display:flex;align-items:center;gap:2px}",
  ".nt-cat-name{flex:0 1 auto;min-width:0;max-width:100%;text-align:left;border:none;background:transparent;color:#EDE8DF;font-family:'Manrope',sans-serif;font-size:12.5px;font-weight:600;letter-spacing:.01em;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:4px 0}",
  ".nt-cat-n{margin-left:auto;font-family:'Manrope',sans-serif;font-size:10px;color:#7A756C;flex-shrink:0;font-variant-numeric:tabular-nums}",
  ".nt-kdot{width:16px;height:22px;border:none;background:transparent;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:0;flex-shrink:0;opacity:.5}",
  ".nt-kdot i{display:block;width:2px;height:2px;border-radius:50%;background:#C8C2B8}",
  ".nt-kdot:hover{opacity:1}",
  ".nt-cat-rename{flex:1;min-width:0}",
  ".nt-addcat{margin:8px 4px 0}",
  ".nt-lock{width:16px;height:16px;color:#C8C2B8;flex-shrink:0;display:block}",
  ".nt-note.is-locked{align-items:center;min-height:28px}",
  ".nt-gate{max-width:380px;padding-top:8px}",
  ".nt-gate-l{margin:0 0 8px;font-family:'Manrope',sans-serif;font-size:10px;letter-spacing:1.2px;text-transform:uppercase;color:#7A756C}",
  ".nt-gate-p{margin:0 0 18px;font-size:14px;line-height:1.5;color:#A0988C}",
  ".nt-vault-row{display:flex;align-items:center;gap:8px}",
  ".nt-vault-row input{flex:1;min-width:0;background:transparent;border:none;border-bottom:1px solid rgba(255,255,255,.16);color:#EDE8DF;padding:8px 2px;font-family:'Manrope',sans-serif;font-size:13px;outline:none}",
  ".nt-vault-row input:focus{border-bottom-color:var(--mc)}",
  ".nt-vault-go{border:none;background:transparent;color:var(--mc);cursor:pointer;font-family:'Manrope',sans-serif;font-size:12px;padding:6px 0;white-space:nowrap}",
  ".nt-vault-go:disabled{opacity:.4;cursor:default}",
  ".nt-vault-err{margin:6px 0 0;font-size:11px;color:#C08C8C}",
  ".nt-empty{margin:28px 12px;font-size:13px;line-height:1.55;color:#7A756C}",
  ".nt-row{display:flex;align-items:flex-start;gap:6px;padding:10px 8px;border-bottom:1px solid rgba(255,255,255,.05)}",
  ".nt-row.is-on{background:color-mix(in srgb,var(--nc,#EDE8DF) 12%,rgba(255,255,255,.04))}",
  ".nt-row:hover{background:rgba(255,255,255,.04)}",
  ".nt-note{flex:1;min-width:0;display:flex;align-items:flex-start;gap:10px;padding:2px 0;border:none;background:transparent;color:inherit;text-align:left;cursor:pointer;font-family:inherit;-webkit-touch-callout:none;touch-action:manipulation}",
  ".nt-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;margin-top:6px}",
  ".nt-note-body{min-width:0;flex:1}",
  ".nt-note-t{display:block;font-size:14px;font-weight:600;letter-spacing:-.02em;color:#EDE8DF;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
  ".nt-note-s{margin-top:3px;font-size:12px;line-height:1.4;color:#7A756C;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
  ".nt-drag{cursor:grab;color:#5A5A62;font-size:12px;line-height:1;user-select:none;flex-shrink:0;margin-top:5px}",
  ".nt-note-x{display:none}",
  ".nt-menu-bg{position:fixed;inset:0;z-index:240}",
  ".nt-menu{position:fixed;isolation:isolate;z-index:241;min-width:214px;max-width:min(280px,calc(100vw - 16px));max-height:min(420px,calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 24px));padding:8px;background:rgba(255,255,255,.06);border:1px solid transparent;border-radius:16px;backdrop-filter:blur(40px) saturate(1.85);-webkit-backdrop-filter:blur(40px) saturate(1.85);box-shadow:inset 0 1px 0 rgba(255,255,255,.5),inset 0 -1px 1px rgba(0,0,0,.3),inset 0 0 24px rgba(255,255,255,.04);overflow-x:hidden;overflow-y:auto}",
  ".nt-menu::before{content:'';position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;z-index:3;background:linear-gradient(145deg,rgba(255,255,255,.55),rgba(255,255,255,.1) 40%,rgba(255,255,255,.2));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}",
  ".nt-menu > *{position:relative;z-index:4}",
  ".nt-menu p{margin:0 0 4px;padding:6px 10px 4px;font-family:'Manrope',sans-serif;font-size:10px;letter-spacing:1.2px;text-transform:uppercase;color:#7A756C}",
  ".nt-menu button{display:block;width:100%;text-align:left;padding:10px 12px;border:none;background:transparent;color:#EDE8DF;cursor:pointer;font-family:'Manrope',sans-serif;font-size:14px}",
  ".nt-menu button:hover,.nt-menu button.is-on{background:rgba(255,255,255,.06)}",
  ".nt-menu button.is-on{color:var(--mc)}",
  ".nt-menu button.is-danger{color:#C08C8C}",
  ".nt-menu-sep{height:1px;margin:6px 8px;background:rgba(255,255,255,.08)}",
  ".nt-rename{width:100%;background:transparent;border:none;border-bottom:1px solid color-mix(in srgb,var(--nc,#EDE8DF) 55%,transparent);color:#EDE8DF;font-family:'Manrope',sans-serif;font-size:14px;font-weight:600;padding:4px 0;outline:none;user-select:text;-webkit-user-select:text}",
  ".nt-editor{min-width:0;min-height:0;overflow-y:auto;padding:28px 36px 80px}",
  ".nt-ed-head{display:flex;align-items:center;gap:12px;margin-bottom:18px}",
  ".nt-ed-head h2{margin:0;font-family:'Syne',sans-serif;font-size:clamp(26px,3.6vw,40px);font-weight:700;letter-spacing:-.045em;line-height:1.1;overflow-wrap:anywhere}",
  ".nt-fmt{display:inline-flex;gap:2px;padding:3px;margin-bottom:14px;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.03)}",
  ".nt-fmt button{background:transparent;border:none;color:#8A857C;cursor:pointer;font-family:'Manrope',sans-serif;font-size:11px;padding:7px 12px}",
  ".nt-fmt button:hover{color:#EDE8DF;background:rgba(255,255,255,.06)}",
  ".nt-insert{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:22px}",
  ".nt-insert button{display:inline-flex;align-items:center;gap:7px;padding:8px 13px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.035);color:#A0988C;cursor:pointer;font-family:'Manrope',sans-serif;font-size:12.5px;backdrop-filter:blur(18px)}",
  ".nt-insert button:hover{color:var(--mc);border-color:color-mix(in srgb,var(--mc) 40%,transparent);background:color-mix(in srgb,var(--mc) 10%,transparent)}",
  ".nt-insert svg{width:14px;height:14px}",
  ".nt-catform{display:flex;align-items:center;gap:8px;padding:0 8px}",
  ".nt-catform input{width:160px;background:transparent;border:none;border-bottom:1px solid color-mix(in srgb,var(--mc) 50%,transparent);color:#EDE8DF;padding:6px 2px;font-size:13px;outline:none}",
  ".jr-lbl{font-family:'Manrope',sans-serif;font-size:10px;letter-spacing:1.8px;text-transform:uppercase;color:#6E6E76;margin:0}",

  /* ---------- ambient field ---------- */
  ".gn-field{position:absolute;top:0;left:0;right:0;height:min(900px,100vh);overflow:hidden;pointer-events:none;z-index:0}",
  ".gn-orb{position:absolute;border-radius:50%;filter:blur(90px)}",
  ".gn-orb--a{width:50vw;height:50vw;max-width:520px;max-height:520px;top:-16%;left:-12%;animation:haloBreatheSlow 10s var(--ease) infinite,driftA 26s ease-in-out infinite}",
  ".gn-orb--b{width:38vw;height:38vw;max-width:400px;max-height:400px;top:30%;right:-10%;opacity:.6;animation:haloBreatheSlow 12s var(--ease) infinite -4s,driftB 30s ease-in-out infinite}",

  /* ---------- header ---------- */
  ".gn-header{position:sticky;top:0;z-index:20;background:rgba(255,255,255,.08);backdrop-filter:blur(40px) saturate(1.85);-webkit-backdrop-filter:blur(40px) saturate(1.85);box-shadow:inset 0 1px 0 rgba(255,255,255,.4);border-bottom:1px solid rgba(255,255,255,.12);border-radius:0 0 24px 24px}",
  ".gn-hbtn{background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);border-radius:999px;color:#A0A0A8;padding:9px 14px;cursor:pointer;font-family:'Manrope',sans-serif;font-size:12px;letter-spacing:.3px;flex-shrink:0;transition:color var(--dur) var(--ease),background var(--dur) var(--ease),border-color var(--dur) var(--ease)}",
  ".gn-hbtn:hover{color:#EDEDEF;background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.22)}",

  /* ---------- sidebar ---------- */
  ".gn-sidehead{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 16px}",
  ".gn-addblk{display:inline-flex;align-items:center;gap:6px;background:color-mix(in srgb,var(--mc) 10%,transparent);border:1px solid color-mix(in srgb,var(--mc) 30%,transparent);border-radius:999px;color:var(--mc);padding:7px 13px;cursor:pointer;font-family:'Manrope',sans-serif;font-size:10.5px;letter-spacing:.4px;transition:background var(--dur) var(--ease),transform var(--dur-fast) var(--ease)}",
  ".gn-addblk:hover{background:color-mix(in srgb,var(--mc) 20%,transparent);transform:translateY(-1px)}",
  ".gn-addblk svg{width:12px;height:12px}",

  ".gn-drop{display:flex;flex-direction:column;gap:6px;border-radius:16px;padding:5px;transition:background var(--dur) var(--ease)}",
  ".gn-drop.is-hot{background:color-mix(in srgb,var(--mc) 10%,transparent);outline:1px dashed color-mix(in srgb,var(--mc) 50%,transparent);outline-offset:2px}",

  ".gn-noterow{display:flex;align-items:center;gap:6px}",
  ".gn-drag{cursor:grab;color:#5A5A62;font-size:12px;line-height:1;user-select:none;flex-shrink:0}",
  ".gn-note{flex:1;min-width:0;display:flex;align-items:center;gap:10px;text-align:left;cursor:pointer;background:rgba(255,255,255,.022);border:1px solid rgba(255,255,255,.055);border-radius:13px;padding:9px 11px;font-family:'Manrope',sans-serif;transition:background var(--dur) var(--ease),border-color var(--dur) var(--ease)}",
  ".gn-note:hover{border-color:rgba(255,255,255,.16)}",
  ".gn-note.is-on{background:color-mix(in srgb,var(--nc) 16%,transparent);border-color:color-mix(in srgb,var(--nc) 48%,transparent)}",
  ".gn-avatar{width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:600;border:1px solid;flex-shrink:0}",
  ".gn-notetitle{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px}",

  ".gn-group{padding:10px;transition:border-color var(--dur) var(--ease),background var(--dur) var(--ease)}",
  ".gn-group.is-hot{border-color:color-mix(in srgb,var(--mc) 45%,transparent);background:color-mix(in srgb,var(--mc) 8%,transparent)}",
  ".gn-group-head{display:flex;align-items:center;gap:7px}",
  ".gn-chevron{background:none;border:none;color:#6E6E76;cursor:pointer;display:flex;align-items:center;justify-content:center;width:18px;flex-shrink:0;padding:0}",
  ".gn-group-name{flex:1;min-width:0;text-align:left;background:none;border:none;color:#EDEDEF;cursor:pointer;font-family:'Manrope',sans-serif;font-size:11px;letter-spacing:1px;text-transform:uppercase;font-weight:600;line-height:1.3;display:flex;align-items:center;gap:7px}",
  ".gn-group-name svg{width:13px;height:13px;opacity:.7;flex-shrink:0}",
  ".gn-group-name span:first-of-type{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".gn-count{background:rgba(255,255,255,.06);border-radius:999px;padding:1px 7px;font-size:9.5px;color:#8A8A90;font-weight:400;letter-spacing:0;flex-shrink:0}",
  ".gn-group-body{display:flex;flex-direction:column;gap:6px;margin-top:10px}",
  ".gn-hint{margin:0;padding:12px 8px;font-size:11px;color:#6E6E76;font-family:'Manrope',sans-serif;letter-spacing:.4px;line-height:1.5;text-align:center}",

  ".gn-x{display:flex;align-items:center;justify-content:center;border:none;background:transparent;color:#6E6E76;cursor:pointer;flex-shrink:0;line-height:1;padding:0;border-radius:50%;transition:color var(--dur) var(--ease),background var(--dur) var(--ease)}",
  ".gn-x:hover{color:#C08C8C;background:rgba(192,140,140,.12)}",

  ".gn-newnote{display:flex;gap:8px;margin-top:18px}",
  ".gn-newnote-btn{width:38px;height:38px;flex-shrink:0;border-radius:50%;background:color-mix(in srgb,var(--mc) 14%,transparent);border:1px solid color-mix(in srgb,var(--mc) 38%,transparent);color:var(--mc);cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center;transition:background var(--dur) var(--ease),transform var(--dur-fast) var(--ease),filter var(--dur) var(--ease)}",
  ".gn-newnote-btn:hover{background:color-mix(in srgb,var(--mc) 26%,transparent);filter:drop-shadow(0 0 10px var(--mc))}",
  ".gn-catbtn{flex-shrink:0;width:36px;height:36px;border:none;border-radius:10px;background:rgba(255,255,255,.04);color:#8A8A90;cursor:pointer;display:none;align-items:center;justify-content:center;padding:0}",
  ".gn-catbtn svg{width:15px;height:15px}",
  ".gn-catbtn.is-on{color:var(--mc);background:color-mix(in srgb,var(--mc) 14%,transparent)}",
  ".gn-noterow-wrap{display:flex;flex-direction:column;gap:6px}",
  ".gn-catmenu{display:flex;flex-direction:column;gap:6px;padding:10px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1)}",
  ".gn-catmenu p{margin:0 0 4px;font-family:'Manrope',sans-serif;font-size:10px;letter-spacing:1.2px;text-transform:uppercase;color:#8A8A90}",
  ".gn-catmenu button{text-align:left;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:10px;color:#EDEDEF;padding:11px 12px;min-height:44px;font-family:'Manrope',sans-serif;font-size:13px;cursor:pointer}",
  ".gn-catmenu button.is-on{color:var(--mc);border-color:color-mix(in srgb,var(--mc) 40%,transparent)}",
  ".gn-cats-empty{margin:0;padding:14px 10px;font-size:12px;color:#6E6E76;line-height:1.5;font-family:'Manrope',sans-serif}",
  ".gn-catform{display:flex;gap:8px;align-items:center;margin:0 0 12px}",
  ".gn-catform .gn-input{flex:1;min-width:0}",
  ".gn-catform-ok{width:38px;height:38px;flex-shrink:0;border-radius:50%;background:color-mix(in srgb,var(--mc) 14%,transparent);border:1px solid color-mix(in srgb,var(--mc) 38%,transparent);color:var(--mc);cursor:pointer;font-size:16px}",
  ".gn-rename-in{width:100%;min-width:0;background:transparent;border:none;border-bottom:1px solid color-mix(in srgb,var(--mc) 45%,transparent);color:#EDEDEF;font:inherit;letter-spacing:inherit;text-transform:uppercase;outline:none;padding:4px 0}",

  ".gn-input{width:100%;background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.09);border-radius:999px;color:#EDEDEF;padding:11px 15px;outline:none;box-sizing:border-box;font-family:'Manrope',sans-serif;letter-spacing:0.04em;transition:border-color var(--dur) var(--ease),background var(--dur) var(--ease)}",
  ".gn-input:focus{border-color:color-mix(in srgb,var(--mc) 55%,transparent);background:rgba(255,255,255,.05)}",

  /* ---------- canvas ---------- */
  ".gn-canvashead{margin-bottom:20px;display:flex;align-items:center;gap:11px}",
  ".gn-dot{width:10px;height:10px;border-radius:50%;flex-shrink:0;filter:drop-shadow(0 0 8px var(--nc))}",

  ".gn-fmtbar{display:inline-flex;gap:2px;padding:4px;border-radius:999px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);margin-bottom:16px}",
  ".gn-fmtbtn{background:transparent;border:none;color:#A0A0A8;cursor:pointer;font-family:'Manrope',sans-serif;font-size:11.5px;padding:8px 14px;border-radius:999px;transition:color var(--dur) var(--ease),background var(--dur) var(--ease)}",
  ".gn-fmtbtn:hover{color:#EDEDEF;background:rgba(255,255,255,.06)}",

  ".gn-insertbar{display:flex;gap:8px;flex-wrap:wrap;padding:12px;margin-bottom:20px}",
  ".gn-insert{display:flex;align-items:center;gap:7px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:999px;color:#A0A0A8;padding:8px 14px 8px 11px;cursor:pointer;font-family:'Manrope',sans-serif;font-size:11px;letter-spacing:.2px;transition:color var(--dur) var(--ease),background var(--dur) var(--ease),border-color var(--dur) var(--ease),transform var(--dur-fast) var(--ease)}",
  ".gn-insert:hover{color:var(--mc);background:color-mix(in srgb,var(--mc) 12%,transparent);border-color:color-mix(in srgb,var(--mc) 38%,transparent);transform:translateY(-1px)}",
  ".gn-insert svg{width:15px;height:15px;flex-shrink:0}",

  ".gn-emptyblocks{border-radius:var(--radius-xl);border:1.5px dashed rgba(255,255,255,.12);min-height:220px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:#6E6E76;text-align:center;padding:32px;font-family:'Manrope',sans-serif;font-size:13px;letter-spacing:0.04em;line-height:1.6}",

  ".gn-block{position:relative;padding:20px 22px 20px 25px;transition:border-color var(--dur) var(--ease)}",
  ".gn-block::before{content:'';position:absolute;left:0;top:14px;bottom:14px;width:3px;border-radius:3px;background:var(--nc);opacity:.6}",
  ".gn-block:hover{border-color:rgba(255,255,255,.15)}",
  ".gn-block-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px;cursor:default;user-select:none}",
  ".gn-block.is-collapsed{padding-bottom:14px}",
  ".gn-block.is-collapsed .gn-block-head{margin-bottom:0;cursor:pointer}",
  ".gn-block.is-collapsed > *:not(.gn-block-head){display:none!important}",
  ".gn-block-fold{margin-left:auto;font-size:10px;color:#6E6E76;font-family:'Manrope',sans-serif;letter-spacing:.3px;opacity:0;transition:opacity var(--dur) var(--ease)}",
  ".gn-block.is-collapsed .gn-block-fold,.gn-block-head:hover .gn-block-fold{opacity:1}",
  ".gn-type{display:inline-flex;align-items:center;gap:6px;color:#8A8A90;font-family:'Manrope',sans-serif;font-size:9.5px;letter-spacing:1.4px;text-transform:uppercase}",
  ".gn-type svg{width:13px;height:13px;opacity:.8}",
  ".gn-block .gn-x{width:26px;height:26px;font-size:15px;opacity:0;transition:opacity var(--dur) var(--ease),color var(--dur) var(--ease),background var(--dur) var(--ease)}",
  ".gn-block:hover .gn-x{opacity:1}",

  ".gn-ed{outline:none;color:#EDEDEF;line-height:1.75}",
  ".gn-ed:empty:before{content:attr(data-placeholder);color:#6E6E76;pointer-events:none}",
  ".gn-ed a{color:#EDEDEF;text-underline-offset:3px}",
  ".gn-ed--title{font-size:24px;font-weight:600;line-height:1.3;min-height:36px}",
  ".gn-ed--text{font-size:15px;font-weight:400;min-height:90px;max-width:74ch}",

  ".gn-upload{width:100%;min-height:150px;border-radius:16px;border:1.5px dashed rgba(255,255,255,.13);background:rgba(255,255,255,.015);color:#8A8A90;cursor:pointer;font-family:'Manrope',sans-serif;font-size:12.5px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;transition:border-color var(--dur) var(--ease),color var(--dur) var(--ease),background var(--dur) var(--ease)}",
  ".gn-upload:hover{border-color:color-mix(in srgb,var(--nc) 55%,transparent);color:var(--nc);background:color-mix(in srgb,var(--nc) 5%,transparent)}",
  ".gn-upload--doc{min-height:100px}",
  ".gn-upload-ic{width:38px;height:38px;border-radius:50%;border:1px solid rgba(255,255,255,.14);display:flex;align-items:center;justify-content:center;transition:border-color var(--dur) var(--ease),filter var(--dur) var(--ease)}",
  ".gn-upload-ic svg{width:18px;height:18px}",
  ".gn-upload:hover .gn-upload-ic{border-color:color-mix(in srgb,var(--nc) 55%,transparent);filter:drop-shadow(0 0 10px var(--nc))}",

  ".gn-doclink{display:flex;align-items:center;gap:12px;padding:14px 16px;border-radius:14px;border:1px solid rgba(255,255,255,.09);background:rgba(255,255,255,.03);color:#EDEDEF;text-decoration:none;font-size:13.5px;transition:border-color var(--dur) var(--ease),background var(--dur) var(--ease)}",
  ".gn-doclink:hover{border-color:color-mix(in srgb,var(--nc) 45%,transparent);background:color-mix(in srgb,var(--nc) 8%,transparent)}",
  ".gn-doclink-ic{width:34px;height:34px;border-radius:10px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--nc) 16%,transparent);color:var(--nc)}",
  ".gn-doclink-ic svg{width:17px;height:17px}",

  ".gn-uploadmsg{margin:0 0 10px;font-size:11.5px;color:#A0A0A8;line-height:1.5;font-family:'Manrope',sans-serif}",

  ".gn-summary .gn-block-head,.gn-summary .gn-doctools,.gn-summary .gn-sheetwrap{position:relative;z-index:4}",
  ".gn-doctools{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 12px}",
  ".gn-docfmt{display:flex;flex-wrap:wrap;align-items:center;gap:4px;min-width:0}",
  ".gn-docsep{width:1px;height:16px;background:rgba(255,255,255,.14);margin:0 3px;flex-shrink:0}",
  ".gn-docbtn{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);color:#C8C2B8;cursor:pointer;font-family:'Manrope',sans-serif;font-size:12px;line-height:1;padding:7px 10px;border-radius:999px;min-height:32px;touch-action:manipulation}",
  ".gn-docbtn:hover{color:#F4F0E8;border-color:rgba(255,255,255,.22)}",
  ".gn-docbtn:focus-visible{outline:1px solid var(--mc);outline-offset:1px}",
  ".gn-docbtn.is-on{color:var(--nc);border-color:color-mix(in srgb,var(--nc) 50%,transparent);background:color-mix(in srgb,var(--nc) 16%,transparent)}",
  ".gn-docbtn b{font-weight:700}",
  ".gn-docbtn i{font-style:italic;font-family:Georgia,serif}",
  ".gn-docbtn u{text-underline-offset:2px}",
  ".gn-docactions{display:flex;flex-wrap:wrap;gap:6px;margin-left:auto}",
  ".gn-docbtn--go{color:#F4F0E8;border-color:color-mix(in srgb,var(--mc) 45%,transparent);background:color-mix(in srgb,var(--mc) 16%,transparent)}",
  ".gn-sheetwrap{background:rgba(0,0,0,.28);border-radius:18px;padding:22px 14px 32px;overflow:auto}",
  ".gn-sheet{width:min(100%,740px);margin:0 auto;min-height:480px;box-sizing:border-box;padding:52px 58px 72px;background:#F7F4EE;color:#1C1916;border-radius:2px;box-shadow:0 16px 50px rgba(0,0,0,.35);outline:none;font-family:Georgia,'Times New Roman',serif;font-size:17px;line-height:1.75;letter-spacing:0;cursor:text;overflow-wrap:anywhere}",
  ".gn-sheet::selection{background:#D9CDB4;color:#1C1916}",
  ".gn-sheet.is-blank:before{content:attr(data-placeholder);color:#A39E94;pointer-events:none;font-family:'Manrope',sans-serif;font-size:15px}",
  ".gn-sheet h1{font-family:'Syne',Georgia,sans-serif;font-size:32px;line-height:1.15;margin:0 0 14px;font-weight:700;letter-spacing:-.03em}",
  ".gn-sheet h2{font-family:'Syne',Georgia,sans-serif;font-size:22px;line-height:1.25;margin:22px 0 8px;font-weight:700;letter-spacing:-.02em}",
  ".gn-sheet p,.gn-sheet div{margin:0 0 .7em}",
  ".gn-sheet ul,.gn-sheet ol{margin:0 0 .8em;padding-left:1.35em}",
  ".gn-sheet li{margin:0 0 .2em}",
  ".gn-sheet blockquote{margin:.8em 0;padding:0 0 0 14px;border-left:3px solid #C4B48A;color:#3F3A34}",
  ".gn-sheet a{color:#2A3D66}",
  ".gn-summary.is-full{position:fixed;inset:0;z-index:280;margin:0;width:100%;height:100%;max-height:100%;border-radius:0;display:flex;flex-direction:column;padding:max(14px,env(safe-area-inset-top)) 18px max(18px,env(safe-area-inset-bottom));background:#0E0E12;overflow:hidden;box-shadow:none}",
  ".gn-summary.is-full::before,.gn-summary.is-full::after{display:none}",
  ".gn-summary.is-full .gn-block-fold{display:none}",
  ".gn-summary.is-full .gn-x{opacity:1}",
  ".gn-summary.is-full .gn-sheetwrap{flex:1;min-height:0;border-radius:0;background:transparent;padding:6px 0 28px}",
  ".gn-summary.is-full .gn-sheet{min-height:calc(100% - 8px);width:min(820px,100%)}",

  /* ---------- responsive ---------- */
  "@media(max-width:1199px){",
  ".nt-head{padding:max(12px,env(safe-area-inset-top)) 12px 12px;flex-wrap:wrap}",
  ".nt-tools{flex-basis:100%;justify-content:stretch}",
  ".nt-search,.nt-new{flex:1;min-width:0}",
  ".nt-vault-row input{font-size:16px}",
  ".nt-search{width:auto}",
  ".nt-new input{width:auto;flex:1;min-width:0}",
  ".nt-rail{padding:8px 12px;gap:6px}",
  ".nt-split{grid-template-columns:1fr}",
  ".nt-list{border-right:none;padding:8px 8px 88px}",
  ".nt-editor{padding:18px 16px 80px}",
  ".nt-note-x{display:none}",
  ".nt-note-s{-webkit-line-clamp:1}",
  ".gn-field{height:min(640px,70vh)}",
  ".gn-orb--a{width:70vw;height:70vw;max-width:none;max-height:none}",
  ".gn-orb--b{width:55vw;height:55vw;max-width:none;max-height:none}",
  ".gn-header{padding-top:max(10px,env(safe-area-inset-top))!important}",
  ".gn-hbtn{min-height:42px;padding:10px 14px;font-size:13px}",
  ".gn-sidehead{margin-bottom:14px}",
  ".gn-addblk{min-height:40px;padding:9px 14px;font-size:12px}",
  ".gn-addblk svg{width:14px;height:14px}",
  ".gn-note{padding:12px;border-radius:14px;min-height:48px}",
  ".gn-avatar{width:28px;height:28px;font-size:12px}",
  ".gn-notetitle{font-size:15px}",
  ".gn-group{padding:12px}",
  ".gn-group-name{font-size:12px;min-height:36px}",
  ".gn-chevron{width:32px;height:32px}",
  ".gn-chevron svg{width:16px;height:16px}",
  ".gn-count{padding:3px 9px;font-size:11px}",
  ".gn-x{opacity:1!important;width:36px!important;height:36px!important;font-size:18px!important}",
  ".gn-catbtn{display:none}",
  ".gn-catmenu button{min-height:46px;font-size:14px}",
  ".gn-newnote{gap:10px;margin-top:16px;position:sticky;bottom:0;padding-bottom:max(8px,env(safe-area-inset-bottom));background:linear-gradient(transparent,rgba(9,9,10,.92) 30%)}",
  ".gn-newnote-btn{width:48px;height:48px;font-size:20px}",
  ".gn-input{font-size:16px!important;min-height:48px;padding:12px 16px}",
  ".gn-canvashead{margin-bottom:14px;gap:10px}",
  ".gn-fmtbar{width:100%;display:flex;margin-bottom:12px;overflow-x:auto;-webkit-overflow-scrolling:touch}",
  ".gn-fmtbtn{flex:1;min-height:42px;padding:10px 12px;font-size:13px;white-space:nowrap}",
  ".gn-insertbar{gap:8px;padding:10px;margin-bottom:16px;justify-content:stretch}",
  ".gn-insert{flex:1 1 calc(50% - 8px);justify-content:center;min-height:44px;padding:10px 12px;font-size:12px}",
  ".gn-insert svg{width:16px;height:16px}",
  ".gn-emptyblocks{min-height:180px;padding:28px 18px;font-size:13px}",
  ".gn-block{padding:16px 16px 16px 20px}",
  ".gn-block .gn-x{opacity:1}",
  ".gn-ed--text{font-size:16px!important;-webkit-text-size-adjust:100%}",
  ".gn-ed--title{font-size:22px!important}",
  ".gn-upload{min-height:140px;font-size:14px;padding:18px}",
  ".gn-upload--doc{min-height:110px}",
  ".gn-doclink{padding:14px;min-height:52px;font-size:14px}",
  ".gn-sheet{padding:28px 18px 40px;min-height:360px;font-size:16px}",
  ".gn-sheet h1{font-size:26px}",
  ".gn-sheet h2{font-size:20px}",
  ".gn-docbtn{min-height:40px;padding:8px 12px}",
  ".gn-docactions{margin-left:0;width:100%}",
  ".gn-docactions .gn-docbtn{flex:1}",
  ".gn-summary.is-full{padding:max(10px,env(safe-area-inset-top)) 10px max(12px,env(safe-area-inset-bottom))}",
  "@media(min-width:720px) and (max-width:1199px){",
  ".nt-split{grid-template-columns:minmax(220px,280px) minmax(0,1fr)}",
  ".nt-list{border-right:1px solid rgba(255,255,255,.08);padding:10px 8px 24px}",
  ".nt-editor{padding:22px 22px 64px}",
  "}",
  "}",
  "@media(pointer:coarse){",
  ".gn-hbtn{min-height:44px}",
  ".gn-addblk{min-height:44px}",
  ".gn-note{min-height:48px}",
  ".gn-block .gn-x,.gn-noterow .gn-x{opacity:1}",
  ".gn-insert{min-height:44px}",
  ".gn-fmtbtn{min-height:44px}",
  ".nt-kdot{width:32px;height:36px;opacity:.8}",
  ".nt-chev-btn{width:32px;height:36px}",
  "}",
  "@media(hover:none){",
  ".gn-block:hover{border-color:rgba(255,255,255,.09)}",
  ".gn-insert:hover{transform:none}",
  ".gn-addblk:hover{transform:none}",
  "}",
].join("");

var SAVE_DEBOUNCE_MS = 400;

function rectOf(el) {
  if (!el || !el.getBoundingClientRect) return null;
  var r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
}

function placeFloatingMenu(x, y, width, height, anchor) {
  var vv = window.visualViewport;
  var ox = vv ? vv.offsetLeft : 0;
  var oy = vv ? vv.offsetTop : 0;
  var vw = vv ? vv.width : window.innerWidth;
  var vh = vv ? vv.height : window.innerHeight;
  var pad = 8;
  var floor = vh - pad;
  try {
    var dock = document.querySelector(".sh-dock");
    if (dock) {
      var dr = dock.getBoundingClientRect();
      var wide = dr.width >= Math.min(vw, 320) * 0.7;
      if (dr.height > 24 && wide && dr.top > vh * 0.4 && dr.top < vh) {
        floor = Math.min(floor, dr.top - pad);
      }
    }
  } catch (e) {}
  var left = Number(x) || 0;
  var top = Number(y) || 0;
  var coarse = false;
  try { coarse = window.matchMedia("(pointer: coarse)").matches; } catch (e) {}
  var useAnchor = !!(anchor && (coarse || vw < 900 || top < 8 || left < 2));
  if (useAnchor) {
    left = anchor.left;
    top = anchor.bottom + 6;
    if (top + height > floor) top = anchor.top - height - 6;
  }
  if (left + width > vw - pad) left = vw - width - pad;
  if (left < pad) left = pad;
  if (top + height > floor) top = Math.max(pad, floor - height);
  if (top < pad) top = pad;
  return { x: Math.round(left + ox), y: Math.round(top + oy) };
}

function newNoteBlockId() {
  return "nb" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
function stripHtml(html) {
  return String(html || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}
function noteSnippet(spaceId, allBlocks) {
  var list = (allBlocks || []).filter(function(b) { return b.space_id === spaceId; }).sort(function(a, b) { return (a.order_index || 0) - (b.order_index || 0); });
  for (var i = 0; i < list.length; i++) {
    if (list[i].type !== "title" && list[i].type !== "text" && list[i].type !== "summary") continue;
    var t = stripHtml(list[i].content || "");
    if (t) return t;
  }
  return "";
}

function handleJournalCopy(e) {
  var target = e.target;
  if (target && target.closest && target.closest(".gn-sheet")) return;
  var sel = window.getSelection();
  if (!sel || sel.isCollapsed || !sel.toString().trim()) return;
  var text = sel.toString();
  var html =
    '<span style="font-family:Manrope,sans-serif;color:#FFFFFF;letter-spacing:-0.01em;line-height:1.6;">' +
    escapeHtml(text).replace(/\n/g, "<br/>") +
    "</span>";
  e.clipboardData.setData("text/plain", text);
  e.clipboardData.setData("text/html", html);
  e.preventDefault();
}

/* --------------------------------- ícones --------------------------------- */

function IconLock() {
  return (
    <svg className="nt-lock" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}
function IconTitle(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" {...props}>
      <path d="M5 6h14M5 12h9M5 18h6" />
    </svg>
  );
}
function IconParagraph(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" {...props}>
      <path d="M4 6h16M4 12h16M4 18h10" />
    </svg>
  );
}
function IconImage(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="M4 17l5-5 3.5 3.5L17 10l3 3" />
    </svg>
  );
}
function IconDocument(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M7 3h7l4 4v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
      <path d="M14 3v4h4" />
      <path d="M9 13h6M9 17h6" />
    </svg>
  );
}
function IconSummary(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M7 3.5h6.2L18 8.2V19a1.2 1.2 0 0 1-1.2 1.2H7.2A1.2 1.2 0 0 1 6 19V4.7A1.2 1.2 0 0 1 7.2 3.5H7Z" />
      <path d="M13 3.6V8h4.2" />
      <path d="M8.5 12h7" strokeWidth="2.2" />
      <path d="M8.5 15.4h5.2M8.5 18.2h3.4" />
    </svg>
  );
}
function IconExpand(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="14" height="14" {...props}>
      <path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />
    </svg>
  );
}
function IconFolder(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M3.5 6.5a1 1 0 0 1 1-1h5l2 2.2h8a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1Z" />
    </svg>
  );
}
function IconChevron(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      width="13" height="13" style={{ transform: props.open ? "rotate(90deg)" : "none", transition: "transform var(--dur) var(--ease)" }}>
      <path d="M9 5l7 7-7 7" />
    </svg>
  );
}

var LAST_JOURNAL_KEY = "sinapse-journal-last-v1";

function loadJournalLast() {
  try {
    var raw = JSON.parse(localStorage.getItem(LAST_JOURNAL_KEY) || "null");
    if (!raw || typeof raw !== "object") return { id: "", open: false };
    return { id: raw.id || "", open: !!raw.open };
  } catch (e) {
    return { id: "", open: false };
  }
}

function saveJournalLast(id, open) {
  try { localStorage.setItem(LAST_JOURNAL_KEY, JSON.stringify({ id: id || "", open: !!open })); } catch (e) {}
}

function blockTypeMeta(type) {
  if (type === "title") return { label: "Título", Icon: IconTitle };
  if (type === "image") return { label: "Imagem", Icon: IconImage };
  if (type === "document") return { label: "Documento", Icon: IconDocument };
  if (type === "summary") return { label: "Resumo", Icon: IconSummary };
  return { label: "Texto", Icon: IconParagraph };
}

function resumoFileName(title) {
  var base = String(title || "").replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim();
  if (!base) base = "Resumo";
  return base.slice(0, 80);
}

function safeLink(url) {
  var u = String(url || "").trim();
  if (!u || /^\s*javascript:/i.test(u)) return "";
  if (/^(https?:|mailto:|tel:)/i.test(u)) return u;
  if (/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(u)) return "mailto:" + u;
  return "https://" + u.replace(/^\/+/, "");
}

function tryCmd(cmd, value) {
  try {
    return document.execCommand(cmd, false, value == null ? null : value);
  } catch (err) {
    void err;
    return false;
  }
}

function downloadResumo(html, title) {
  var name = resumoFileName(title);
  var body = String(html || "").replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "");
  var doc = [
    "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>",
    "<head><meta charset='utf-8'><title>", escapeHtml(name), "</title>",
    "<style>@page{size:A4;margin:2.2cm}body{font-family:Georgia,'Times New Roman',serif;font-size:12pt;line-height:1.65;color:#1c1916}h1{font-size:22pt;line-height:1.2}h2{font-size:16pt}blockquote{margin-left:0;padding-left:12px;border-left:3px solid #c4b48a;color:#3f3a34}a{color:#2a3d66}</style>",
    "</head><body>",
    body,
    "</body></html>",
  ].join("");
  var blob = new Blob(["\ufeff", doc], { type: "application/msword" });
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a");
  a.href = url;
  a.download = name + ".doc";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function() { URL.revokeObjectURL(url); }, 1500);
}

export default function Journal() {
  var vwS = useState(window.innerWidth);
  var viewportW = vwS[0], setViewportW = vwS[1];
  var isMobile = viewportW < PHONE_BP;
  var spS = useState([]);
  var spaces = spS[0], setSpaces = spS[1];
  var blS = useState([]);
  var blocks = blS[0], setBlocks = blS[1];
  var activeS = useState(null);
  var active = activeS[0], setActive = activeS[1];
  var titleS = useState("");
  var newTitle = titleS[0], setNewTitle = titleS[1];
  var hydratedS = useState(false);
  var isHydrated = hydratedS[0], setIsHydrated = hydratedS[1];
  var sessionWarnS = useState("");
  var sessionWarn = sessionWarnS[0], setSessionWarn = sessionWarnS[1];
  var noteBlocksS = useState(function() { return { blocks: [], assign: {}, collapsed: {}, hidden: {} }; });
  var noteBlocks = noteBlocksS[0], setNoteBlocks = noteBlocksS[1];
  var mobileNoteOpenS = useState(function() { return loadJournalLast().open; });
  var mobileNoteOpen = mobileNoteOpenS[0], setMobileNoteOpen = mobileNoteOpenS[1];
  var menuS = useState(null);
  var menu = menuS[0], setMenu = menuS[1];
  var catMenuS = useState(null);
  var catMenu = catMenuS[0], setCatMenu = catMenuS[1];
  var unlockedIdS = useState(null);
  var unlockedId = unlockedIdS[0], setUnlockedId = unlockedIdS[1];
  var gateDraftS = useState("");
  var gateDraft = gateDraftS[0], setGateDraft = gateDraftS[1];
  var gateErrorS = useState("");
  var gateError = gateErrorS[0], setGateError = gateErrorS[1];
  var gateIntentS = useState("");
  var gateIntent = gateIntentS[0], setGateIntent = gateIntentS[1];
  var notesLockS = useState("eeeeee");
  var notesLock = notesLockS[0], setNotesLock = notesLockS[1];
  var lockReadyS = useState(false);
  var lockReady = lockReadyS[0], setLockReady = lockReadyS[1];
  var renameIdS = useState(null);
  var renameId = renameIdS[0], setRenameId = renameIdS[1];
  var renameValS = useState("");
  var renameVal = renameValS[0], setRenameVal = renameValS[1];
  var skipClickRef = useRef(false);
  var pressTimerRef = useRef(0);
  var pressPosRef = useRef(null);
  var catFormS = useState(null);
  var catForm = catFormS[0], setCatForm = catFormS[1];
  var queryS = useState("");
  var query = queryS[0], setQuery = queryS[1];
  var catFormRef = useRef(null);
  var skipCatBlurRef = useRef(false);
  var saveSpacesTimer = useRef(null);
  var saveBlocksTimer = useRef(null);
  var blocksRef = useRef([]);
  var spacesRef = useRef([]);
  var noteBlocksRef = useRef({ blocks: [], assign: {}, collapsed: {}, hidden: {} });
  var isHydratedRef = useRef(false);
  var editingBlockRef = useRef(null);
  var flushHandlersRef = useRef({});
  var skipSaveRef = useRef(false);
  var lastSaveAt = useRef(0);
  var lastDeleteAt = useRef(0);
  var noteLayoutDirtyRef = useRef(false);
  var canvasCollapsedS = useState({});
  var canvasCollapsed = canvasCollapsedS[0], setCanvasCollapsed = canvasCollapsedS[1];

  useEffect(function() {
    setCanvasCollapsed({});
  }, [active]);

  useEffect(function() {
    if (!isHydrated || !active) return;
    saveJournalLast(active, mobileNoteOpen);
  }, [isHydrated, active, mobileNoteOpen]);

  function toggleCanvasBlockCollapse(id) {
    setCanvasCollapsed(function(prev) {
      var next = Object.assign({}, prev);
      next[id] = !next[id];
      return next;
    });
  }

  function getEditingSnapshot() {
    var id = editingBlockRef.current;
    if (!id) return null;
    return blocksRef.current.find(function(b) { return b.id === id; }) || null;
  }

  function applyNoteLayout(layout) {
    if (!layout) return;
    var cur = noteBlocksRef.current || {};
    if ((cur.updated || 0) > (layout.updated || 0)) return;
    if (noteLayoutDirtyRef.current && (cur.updated || 0) >= (layout.updated || 0)) return;
    var next = {
      blocks: layout.blocks || [],
      assign: layout.assign || {},
      collapsed: layout.collapsed || {},
      hidden: layout.hidden || {},
      updated: layout.updated || 0,
      schema: layout.schema || 0,
    };
    noteBlocksRef.current = next;
    journalStore.holdLayout(next);
    setNoteBlocks(next);
  }

  function applyJournalData(spacesList, blocksList) {
    var spaceMap = {};
    (spacesList || []).forEach(function(s) {
      if (s && s.id && s.id !== "__journal_cats__") spaceMap[s.id] = s;
    });
    (spacesRef.current || []).forEach(function(s) {
      if (!s || !s.id || s.id === "__journal_cats__") return;
      var cur = spaceMap[s.id];
      if (!cur) {
        if (Date.now() - (s.updated || 0) < 90 * 1000) spaceMap[s.id] = s;
        return;
      }
      if ((s.updated || 0) > (cur.updated || 0)) spaceMap[s.id] = s;
    });
    var seenSpaces = {};
    var nextSpaces = [];
    (spacesList || []).forEach(function(s) {
      if (!s || !s.id || s.id === "__journal_cats__" || seenSpaces[s.id]) return;
      seenSpaces[s.id] = true;
      nextSpaces.push(spaceMap[s.id] || s);
    });
    Object.keys(spaceMap).forEach(function(id) {
      if (!seenSpaces[id]) nextSpaces.push(spaceMap[id]);
    });
    spacesRef.current = nextSpaces;
    setSpaces(nextSpaces);
    var blockMap = {};
    (blocksList || []).forEach(function(b) {
      if (b && b.id) blockMap[b.id] = b;
    });
    (blocksRef.current || []).forEach(function(b) {
      if (!b || !b.id) return;
      var cur = blockMap[b.id];
      if (!cur) {
        if (Date.now() - (b.updated || 0) < 90 * 1000) blockMap[b.id] = b;
        return;
      }
      if ((b.updated || 0) > (cur.updated || 0)) blockMap[b.id] = Object.assign({}, cur, b);
    });
    var seenBlocks = {};
    var nextBlocks = [];
    (blocksList || []).forEach(function(b) {
      if (!b || !b.id || seenBlocks[b.id]) return;
      seenBlocks[b.id] = true;
      nextBlocks.push(blockMap[b.id] || b);
    });
    Object.keys(blockMap).forEach(function(id) {
      if (!seenBlocks[id]) nextBlocks.push(blockMap[id]);
    });
    blocksRef.current = nextBlocks;
    journalStore.holdBlocks(nextBlocks);
    setBlocks(nextBlocks);
    setActive(function(prev) {
      if (prev && nextSpaces.some(function(s) { return s.id === prev; })) return prev;
      var saved = loadJournalLast();
      if (saved.id && nextSpaces.some(function(s) { return s.id === saved.id; })) return saved.id;
      return nextSpaces[0] ? nextSpaces[0].id : null;
    });
  }

  var loadFromCloud = useCallback(function() {
    flushAllEditors();
    skipSaveRef.current = true;
    return Promise.all([
      journalStore.loadSpacesLocal(),
      journalStore.loadBlocksLocal(),
      journalStore.loadNoteLayoutLocal(),
    ]).then(function(local) {
      applyJournalData(local[0], local[1]);
      applyNoteLayout(local[2]);
      return journalStore.syncJournal(getEditingSnapshot()).then(function(sync) {
        applyJournalData(sync.spaces, sync.blocks);
        applyNoteLayout(sync.layout);
      });
    }).finally(function() {
      isHydratedRef.current = true;
      setIsHydrated(true);
      setTimeout(function() { skipSaveRef.current = false; }, 200);
    });
  }, []);

  var syncFromCloud = useCallback(function() {
    if (editingBlockRef.current) return Promise.resolve();
    if (noteLayoutDirtyRef.current) return Promise.resolve();
    if (isCloudPullPaused("journal_note_layout") || isCloudPullPaused("journal_spaces") || isCloudPullPaused("journal_blocks")) {
      return Promise.resolve();
    }
    if (Date.now() - lastDeleteAt.current < 12000) return Promise.resolve();
    if (Date.now() - lastSaveAt.current < 4000) return Promise.resolve();
    skipSaveRef.current = true;
    return journalStore.syncJournal(getEditingSnapshot()).then(function(sync) {
      applyJournalData(sync.spaces, sync.blocks);
      applyNoteLayout(sync.layout);
      lastSaveAt.current = Date.now();
      setTimeout(function() { skipSaveRef.current = false; }, 150);
    }).catch(function() {
      skipSaveRef.current = false;
    });
  }, []);

  useCloudSync({
    tables: ["journal_spaces", "journal_blocks", "journal_note_layout"],
    intervalMs: 10000,
    shouldSkip: function() {
      if (!isHydratedRef.current) return true;
      if (shouldSkipCloudSync()) return true;
      if (editingBlockRef.current) return true;
      if (noteLayoutDirtyRef.current) return true;
      if (isCloudPullPaused("journal_note_layout") || isCloudPullPaused("journal_spaces") || isCloudPullPaused("journal_blocks")) return true;
      if (Date.now() - lastDeleteAt.current < 12000) return true;
      if (Date.now() - lastSaveAt.current < 4000) return true;
      return false;
    },
    onPull: syncFromCloud,
    onPush: function() {
      flushAllEditors();
      skipSaveRef.current = true;
      return persistAll().finally(function() {
        lastSaveAt.current = Date.now();
        setTimeout(function() { skipSaveRef.current = false; }, 150);
      });
    },
  });

  function reloadLocalOnly() {
    skipSaveRef.current = true;
    isHydratedRef.current = false;
    setIsHydrated(false);
    return Promise.all([journalStore.loadSpacesLocal(), journalStore.loadBlocksLocal(), journalStore.loadNoteLayoutLocal()]).then(function(local) {
      applyJournalData(local[0], local[1]);
      applyNoteLayout(local[2]);
    }).finally(function() {
      isHydratedRef.current = true;
      setIsHydrated(true);
      setTimeout(function() { skipSaveRef.current = false; }, 200);
    });
  }

  function finishHydration(sync) {
    if (sync) applyJournalData(sync[0], sync[1]);
    isHydratedRef.current = true;
    setIsHydrated(true);
    setTimeout(function() { skipSaveRef.current = false; }, 200);
  }

  useEffect(function() {
    var alive = true;
    skipSaveRef.current = true;
    isHydratedRef.current = false;
    setIsHydrated(false);
    Promise.all([journalStore.loadSpacesLocal(), journalStore.loadBlocksLocal(), journalStore.loadNoteLayoutLocal()])
      .then(function(local) {
        if (!alive) return;
        applyJournalData(local[0], local[1]);
        applyNoteLayout(local[2]);
        if (shouldSkipCloudSync()) return null;
        return journalStore.syncJournal(getEditingSnapshot());
      })
      .then(function(sync) {
        if (!alive) return;
        if (sync) {
          applyJournalData(sync.spaces, sync.blocks);
          applyNoteLayout(sync.layout);
        }
        finishHydration(null);
      })
      .catch(function() {
        if (!alive) return;
        finishHydration(null);
      });
    function onRecovered() {
      if (!alive) return;
      reloadLocalOnly();
    }
    window.addEventListener(RECOVERY_EVENT, onRecovered);
    return function() {
      alive = false;
      window.removeEventListener(RECOVERY_EVENT, onRecovered);
    };
  }, []);

  function flushAllEditors() {
    Object.keys(flushHandlersRef.current).forEach(function(id) {
      var fn = flushHandlersRef.current[id];
      if (fn) fn();
    });
  }

  function reportSave(res) {
    if (!res) return;
    if (res.emergency || (res.spaces && res.spaces.emergency) || (res.blocks && res.blocks.emergency)) {
      setSessionWarn("Sessão expirada — as notas foram guardadas neste dispositivo. Inicia sessão no Hub para sincronizar.");
      return;
    }
    if (res.ok && res.cloud !== false) {
      lastSaveAt.current = Date.now();
      setSessionWarn("");
      try { sessionStorage.removeItem("sinapse-last-cloud-error"); } catch (e) {}
    } else if (res.error && !/schema cache|could not find the table|journal_note_layout|does not exist|PGRST205/i.test(res.error)) {
      setSessionWarn("Nuvem: " + res.error);
    } else if (res.error) {
      setSessionWarn("");
    }
  }

  async function persistSpaces(nextSpaces) {
    if (!isHydratedRef.current) return;
    var rows = nextSpaces || spacesRef.current;
    spacesRef.current = rows;
    lastSaveAt.current = Date.now();
    reportSave(await journalStore.saveSpaces(rows, noteBlocksRef.current));
  }

  async function persistBlocks(nextBlocks) {
    if (!isHydratedRef.current) return;
    var rows = nextBlocks || blocksRef.current;
    blocksRef.current = rows;
    journalStore.holdBlocks(rows);
    lastSaveAt.current = Date.now();
    pauseCloudPull(5000, "journal_blocks");
    reportSave(await journalStore.saveBlocks(rows, noteBlocksRef.current));
  }

  async function persistAll(nextSpaces, nextBlocks) {
    if (!isHydratedRef.current) return;
    var spaceRows = nextSpaces || spacesRef.current;
    var blockRows = nextBlocks || blocksRef.current;
    spacesRef.current = spaceRows;
    blocksRef.current = blockRows;
    journalStore.holdBlocks(blockRows);
    journalStore.holdLayout(noteBlocksRef.current);
    lastSaveAt.current = Date.now();
    reportSave(await journalStore.saveAll(spaceRows, blockRows, noteBlocksRef.current));
  }

  useEffect(function() {
    function onResize() {
      var w = window.innerWidth;
      setViewportW(w);
      if (w >= PHONE_BP) setMobileNoteOpen(false);
    }
    window.addEventListener("resize", onResize);
    return function() { window.removeEventListener("resize", onResize); };
  }, []);

  useEffect(function() {
    var alive = true;
    function pullLock() {
      prefsStore.loadNotesLock().then(function(value) {
        if (!alive) return;
        if (value) setNotesLock(value);
        setLockReady(true);
      });
    }
    pullLock();
    window.addEventListener("sinapse-prefs", pullLock);
    return function() {
      alive = false;
      window.removeEventListener("sinapse-prefs", pullLock);
    };
  }, []);

  useEffect(function() { spacesRef.current = spaces; }, [spaces]);
  useEffect(function() {
    var cur = noteBlocksRef.current || {};
    if ((noteBlocks.updated || 0) >= (cur.updated || 0)) noteBlocksRef.current = noteBlocks;
  }, [noteBlocks]);
  useEffect(function() { catFormRef.current = catForm; }, [catForm]);

  useEffect(function() {
    if (!isHydrated) return;
    return onSync(function(detail) {
      var table = detail && detail.table;
      if (table && table !== "*" && table !== "journal_spaces" && table !== "journal_blocks" && table !== "journal_note_layout") return;
      if (detail && detail.forceLocal) {
        clearTimeout(saveBlocksTimer.current);
        skipSaveRef.current = true;
        Promise.all([
          journalStore.loadSpacesLocal(),
          journalStore.loadBlocksLocal(),
          journalStore.loadNoteLayoutLocal(),
        ]).then(function(local) {
          applyJournalData(local[0], local[1]);
          applyNoteLayout(local[2]);
          setTimeout(function() { skipSaveRef.current = false; }, 300);
        });
        return;
      }
      syncFromCloud();
    });
  }, [isHydrated, syncFromCloud]);

  var layoutSaveToken = useRef(0);

  function commitNoteLayout(updater) {
    var prev = noteBlocksRef.current || { blocks: [], assign: {}, collapsed: {}, hidden: {} };
    var next = typeof updater === "function" ? updater(prev) : updater;
    next = {
      blocks: (next && next.blocks) || [],
      assign: (next && next.assign) || {},
      collapsed: (next && next.collapsed) || {},
      hidden: next && next.hidden != null ? next.hidden : ((prev && prev.hidden) || {}),
      schema: (next && next.schema) || 2,
      updated: Date.now(),
    };
    var token = ++layoutSaveToken.current;
    noteBlocksRef.current = next;
    journalStore.holdLayout(next);
    noteLayoutDirtyRef.current = true;
    lastSaveAt.current = Date.now();
    pauseCloudPull(8000, "journal_note_layout");
    pauseCloudPull(8000, "journal_spaces");
    pauseCloudPull(8000, "journal_blocks");
    setNoteBlocks(next);
    journalStore.saveNoteLayout(next).then(function(res) {
      reportSave(res);
    }).finally(function() {
      if (layoutSaveToken.current === token) noteLayoutDirtyRef.current = false;
    });
  }

  var flushNowRef = useRef(function() {});
  flushNowRef.current = function() {
    flushAllEditors();
    if (!isHydratedRef.current) return Promise.resolve();
    clearTimeout(saveBlocksTimer.current);
    clearTimeout(saveSpacesTimer.current);
    return persistAll(spacesRef.current, blocksRef.current);
  };

  useEffect(function() {
    function onLeave() { flushNowRef.current(); }
    function onVis() {
      if (document.visibilityState === "hidden") onLeave();
    }
    window.addEventListener("pagehide", onLeave);
    window.addEventListener("beforeunload", onLeave);
    document.addEventListener("visibilitychange", onVis);
    return function() {
      window.removeEventListener("pagehide", onLeave);
      window.removeEventListener("beforeunload", onLeave);
      document.removeEventListener("visibilitychange", onVis);
      onLeave();
    };
  }, []);

  function registerFlush(id, fn) {
    flushHandlersRef.current[id] = fn;
  }
  function unregisterFlush(id) {
    delete flushHandlersRef.current[id];
  }

  var activeSpace = spaces.find(function(s) { return s.id === active; }) || spaces[0];
  var activeLocked = !!(activeSpace && noteIsHidden(activeSpace) && unlockedId !== activeSpace.id);
  var color = activeLocked ? UNGROUPED_COLOR : colorForSpace(activeSpace);
  var activeBlocks = useMemo(function() {
    return blocks.filter(function(b) { return b.space_id === active; }).sort(function(a, b) { return a.order_index - b.order_index; });
  }, [blocks, active]);
  var noteGroups = useMemo(function() {
    var valid = {};
    noteBlocks.blocks.forEach(function(b) { valid[b.id] = true; });
    var byBlock = {};
    var ungrouped = [];
    spaces.forEach(function(s) {
      var bid = noteBlocks.assign[s.id];
      if (bid && valid[bid]) {
        if (!byBlock[bid]) byBlock[bid] = [];
        byBlock[bid].push(s);
      } else {
        ungrouped.push(s);
      }
    });
    return { byBlock: byBlock, ungrouped: ungrouped };
  }, [spaces, noteBlocks]);
  function noteIsHidden(space) {
    return !!(space && noteBlocks.hidden && noteBlocks.hidden[space.id]);
  }

  function noteMatchesQuery(space) {
    var q = (query || "").trim().toLowerCase();
    if (!q) return true;
    return ((space && space.title) || "").toLowerCase().indexOf(q) >= 0;
  }

  function visibleGroupNotes(list) {
    return (list || []).filter(function(space) {
      if (noteIsHidden(space)) return true;
      return noteMatchesQuery(space);
    });
  }

  function colorForSpace(space) {
    if (!space) return ACCENT;
    var blocks = noteBlocks.blocks || [];
    var assigned = noteBlocks.assign && noteBlocks.assign[space.id];
    for (var i = 0; i < blocks.length; i++) {
      if (blocks[i].id === assigned) return categoryColor(blocks[i], i);
    }
    return UNGROUPED_COLOR;
  }

  function createSpace() {
    if (!isHydrated) return;
    if (!newTitle.trim()) return;
    var s = { id: journalStore.newBlock("x").id.replace("jb", "js"), title: newTitle.trim(), color: COLORS[spaces.length % COLORS.length], updated: Date.now() };
    var next = spaces.concat([s]);
    spacesRef.current = next;
    lastSaveAt.current = Date.now();
    pauseCloudPull(8000, "journal_spaces");
    setSpaces(next);
    setActive(s.id);
    setNewTitle("");
    if (isMobile) setMobileNoteOpen(true);
    persistSpaces(next);
    if (noteBlocksRef.current.collapsed && noteBlocksRef.current.collapsed[UNGROUPED_KEY]) {
      toggleNoteBlockCollapse(UNGROUPED_KEY);
    }
  }

  function renameSpace(space, name) {
    var nextName = (name || "").trim();
    if (!space || !nextName || nextName === space.title) return;
    var next = spaces.map(function(s) {
      return s.id === space.id ? Object.assign({}, s, { title: nextName, updated: Date.now() }) : s;
    });
    spacesRef.current = next;
    setSpaces(next);
    persistSpaces(next);
  }

  function closeNoteMenu() {
    setMenu(null);
  }

  function openNoteMenu(space, x, y, anchor) {
    if (!space) return;
    setCatMenu(null);
    var pos = placeFloatingMenu(x, y, 228, 210, anchor || null);
    setMenu({ id: space.id, x: pos.x, y: pos.y, view: "root", anchor: anchor || null });
  }

  function openCatMenu(block, event) {
    event.stopPropagation();
    event.preventDefault();
    setMenu(null);
    var rect = event.currentTarget.getBoundingClientRect();
    var anchor = { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
    var pos = placeFloatingMenu(rect.left, rect.bottom, 176, 96, anchor);
    setCatMenu({ id: block.id, x: pos.x, y: pos.y });
  }

  function clearPressTimer() {
    if (pressTimerRef.current) {
      clearTimeout(pressTimerRef.current);
      pressTimerRef.current = 0;
    }
    pressPosRef.current = null;
  }

  async function removeSpace(space) {
    if (!space) return;
    var hiddenNote = !!(noteBlocks.hidden && noteBlocks.hidden[space.id] && unlockedId !== space.id);
    if (!window.confirm(hiddenNote ? "Eliminar esta nota oculta e todo o seu conteúdo?" : "Eliminar a nota \"" + space.title + "\" e todo o seu conteúdo?")) return;
    commitNoteLayout(function(prev) {
      var assign = Object.assign({}, prev.assign || {});
      var hidden = Object.assign({}, prev.hidden || {});
      delete assign[space.id];
      delete hidden[space.id];
      return Object.assign({}, prev, { assign: assign, hidden: hidden });
    });
    var nextSpaces = spaces.filter(function(s) { return s.id !== space.id; });
    if (!nextSpaces.length) nextSpaces = [{ id: journalStore.newBlock("x").id.replace("jb", "js"), title: "Livre", color: ACCENT, updated: Date.now() }];
    blocks.filter(function(b) { return b.space_id === space.id && b.meta && b.meta.attachment; }).forEach(function(b) {
      attachmentsStore.deleteAttachment(b.meta.attachment);
    });
    var deletedBlockIds = blocks.filter(function(b) { return b.space_id === space.id; }).map(function(b) { return b.id; });
    var nextBlocks = blocks.filter(function(b) { return b.space_id !== space.id; });
    clearTimeout(saveSpacesTimer.current);
    clearTimeout(saveBlocksTimer.current);
    flushAllEditors();
    spacesRef.current = nextSpaces;
    blocksRef.current = nextBlocks;
    journalStore.holdBlocks(nextBlocks);
    setSpaces(nextSpaces);
    setBlocks(nextBlocks);
    if (active === space.id) setActive(nextSpaces[0] ? nextSpaces[0].id : null);
    lastDeleteAt.current = Date.now();
    await journalStore.deleteSpaceAndBlocks(space.id, deletedBlockIds);
    await persistAll(nextSpaces, nextBlocks);
    setTimeout(function() { skipSaveRef.current = false; }, 200);
  }

  function addBlock(type) {
    if (!isHydrated || !active) return;
    var next = blocksRef.current.concat([journalStore.newBlock(active, type)]);
    blocksRef.current = next;
    journalStore.holdBlocks(next);
    setBlocks(next);
    persistBlocks(next);
  }

  function patchBlockNow(id, patch) {
    var updated = patch && patch.updated ? patch.updated : Date.now();
    var found = false;
    var next = (blocksRef.current || []).map(function(b) {
      if (!b || b.id !== id) return b;
      found = true;
      return Object.assign({}, b, patch || {}, { updated: updated });
    });
    if (!found) return null;
    blocksRef.current = next;
    journalStore.holdBlocks(next);
    return next;
  }

  function scheduleBlocksSave() {
    clearTimeout(saveBlocksTimer.current);
    saveBlocksTimer.current = setTimeout(function() {
      persistBlocks(blocksRef.current);
    }, SAVE_DEBOUNCE_MS);
  }

  function updateBlock(id, patch) {
    if (!isHydratedRef.current) return;
    var next = patchBlockNow(id, patch);
    if (!next) return;
    setBlocks(next);
    scheduleBlocksSave();
  }

  function onLiveDraft(id, html, commit) {
    if (!isHydratedRef.current) return;
    var cur = (blocksRef.current || []).find(function(b) { return b && b.id === id; });
    if (!cur || (cur.content || "") === (html || "")) {
      if (commit) scheduleBlocksSave();
      return;
    }
    var next = patchBlockNow(id, { content: html });
    if (commit && next) setBlocks(next);
    scheduleBlocksSave();
  }

  async function removeBlock(id) {
    var block = blocksRef.current.find(function(b) { return b.id === id; });
    if (block && block.meta && block.meta.attachment) attachmentsStore.deleteAttachment(block.meta.attachment);
    var next = blocksRef.current.filter(function(b) { return b.id !== id; });
    clearTimeout(saveBlocksTimer.current);
    blocksRef.current = next;
    journalStore.holdBlocks(next);
    setBlocks(next);
    lastDeleteAt.current = Date.now();
    await journalStore.deleteRemoteBlock(id);
    await persistBlocks(next);
  }

  function addNoteBlock() {
    if (catForm && catForm.mode === "new") {
      cancelCatForm();
      return;
    }
    setCatForm({ mode: "new", id: null, name: "" });
  }

  function renameNoteBlock(id) {
    var blk = noteBlocks.blocks.find(function(x) { return x.id === id; });
    if (!blk) return;
    setCatForm({ mode: "rename", id: id, name: blk.name || "" });
  }

  function cancelCatForm() {
    skipCatBlurRef.current = true;
    catFormRef.current = null;
    setCatForm(null);
  }

  function submitCatForm() {
    var form = catFormRef.current || catForm;
    if (!form) return;
    var name = (form.name || "").trim();
    if (!name) return;
    if (form.mode === "rename" && form.id) {
      var renameId = form.id;
      commitNoteLayout(function(prev) {
        return Object.assign({}, prev, {
          blocks: (prev.blocks || []).map(function(x) {
            return x.id === renameId ? Object.assign({}, x, { name: name }) : x;
          }),
        });
      });
    } else {
      commitNoteLayout(function(prev) {
        return Object.assign({}, prev, {
          blocks: (prev.blocks || []).concat([{ id: newNoteBlockId(), name: name, color: nextCategoryColor(prev.blocks) }]),
        });
      });
    }
    skipCatBlurRef.current = true;
    catFormRef.current = null;
    setCatForm(null);
  }

  function deleteNoteBlock(id) {
    if (!window.confirm("Eliminar esta categoria? As notas dentro dela voltam para \"Sem categoria\".")) return;
    commitNoteLayout(function(prev) {
      var assign = Object.assign({}, prev.assign);
      Object.keys(assign).forEach(function(sid) { if (assign[sid] === id) delete assign[sid]; });
      var collapsed = Object.assign({}, prev.collapsed);
      delete collapsed[id];
      return { blocks: (prev.blocks || []).filter(function(x) { return x.id !== id; }), assign: assign, collapsed: collapsed };
    });
  }

  function assignNoteToBlock(spaceId, blockId) {
    commitNoteLayout(function(prev) {
      var assign = Object.assign({}, prev.assign);
      if (blockId) assign[spaceId] = blockId; else delete assign[spaceId];
      return Object.assign({}, prev, { assign: assign });
    });
  }

  function setNoteHidden(spaceId, hidden) {
    if (hidden) {
      setUnlockedId(function(cur) { return cur === spaceId ? null : cur; });
      if (renameId === spaceId) setRenameId(null);
    }
    commitNoteLayout(function(prev) {
      var map = Object.assign({}, prev.hidden || {});
      if (hidden) map[spaceId] = 1;
      else delete map[spaceId];
      return Object.assign({}, prev, { hidden: map });
    });
  }

  function toggleNoteBlockCollapse(id) {
    commitNoteLayout(function(prev) {
      var collapsed = Object.assign({}, prev.collapsed);
      collapsed[id] = !collapsed[id];
      return Object.assign({}, prev, { collapsed: collapsed });
    });
  }

  function beginGate(spaceId, intent) {
    if (unlockedId !== spaceId) setUnlockedId(null);
    setGateIntent(intent || "");
    setGateDraft("");
    setGateError("");
    setActive(spaceId);
    if (isMobile) setMobileNoteOpen(true);
  }

  function acceptGate() {
    var id = active;
    var intent = gateIntent;
    setUnlockedId(id);
    setGateDraft("");
    setGateError("");
    setGateIntent("");
    if (intent === "show") setNoteHidden(id, false);
    if (intent === "rename") {
      var space = spaces.find(function(s) { return s.id === id; });
      if (space) {
        setRenameVal(space.title || "");
        setRenameId(space.id);
      }
    }
  }

  function openNote(spaceId) {
    var space = spaces.find(function(s) { return s.id === spaceId; });
    if (space && noteIsHidden(space) && unlockedId !== spaceId) {
      beginGate(spaceId, "");
      return;
    }
    if (unlockedId && unlockedId !== spaceId) setUnlockedId(null);
    setGateIntent("");
    setActive(spaceId);
    if (isMobile) setMobileNoteOpen(true);
  }

  function renderNoteItem(s, dotColor) {
    var on = active === s.id;
    var snippet = noteSnippet(s.id, blocks);
    var renaming = renameId === s.id;
    var paint = dotColor || UNGROUPED_COLOR;
    var secret = noteIsHidden(s);
    return (
      <div key={s.id} className={"nt-row" + (on && (!isMobile || mobileNoteOpen) ? " is-on" : "")} style={{ "--nc": paint }}>
        {renaming ? (
          <div className="nt-note">
            <span className="nt-dot" style={{ background: paint }} />
            <input
              className="nt-rename"
              autoFocus
              value={renameVal}
              onChange={function(e) { setRenameVal(e.target.value); }}
              onBlur={function() {
                renameSpace(s, renameVal);
                setRenameId(null);
              }}
              onKeyDown={function(e) {
                if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); }
                if (e.key === "Escape") { e.preventDefault(); setRenameId(null); }
              }}
            />
          </div>
        ) : (
          <button
            type="button"
            className={"nt-note" + (secret ? " is-locked" : "")}
            aria-label={secret ? "Nota oculta" : undefined}
            onClick={function() {
              if (skipClickRef.current) { skipClickRef.current = false; return; }
              openNote(s.id);
            }}
            onContextMenu={function(e) {
              e.preventDefault();
              e.stopPropagation();
              if (pressTimerRef.current) {
                clearTimeout(pressTimerRef.current);
                pressTimerRef.current = 0;
              }
              skipClickRef.current = true;
              var anchor = rectOf(e.currentTarget);
              openNoteMenu(s, e.clientX, e.clientY, anchor);
            }}
            onPointerDown={function(e) {
              if (e.pointerType === "mouse" && e.button !== 0) return;
              var el = e.currentTarget;
              pressPosRef.current = { x: e.clientX, y: e.clientY };
              if (pressTimerRef.current) clearTimeout(pressTimerRef.current);
              pressTimerRef.current = setTimeout(function() {
                pressTimerRef.current = 0;
                skipClickRef.current = true;
                var anchor = rectOf(el);
                openNoteMenu(s, anchor ? anchor.left : 16, anchor ? anchor.bottom : 16, anchor);
              }, 480);
            }}
            onPointerMove={function(e) {
              var start = pressPosRef.current;
              if (!start || !pressTimerRef.current) return;
              var dx = e.clientX - start.x;
              var dy = e.clientY - start.y;
              if ((dx * dx + dy * dy) > 100) {
                clearTimeout(pressTimerRef.current);
                pressTimerRef.current = 0;
              }
            }}
            onPointerUp={function() {
              if (pressTimerRef.current) {
                clearTimeout(pressTimerRef.current);
                pressTimerRef.current = 0;
              }
              pressPosRef.current = null;
            }}
            onPointerCancel={function() {
              if (pressTimerRef.current) {
                clearTimeout(pressTimerRef.current);
                pressTimerRef.current = 0;
              }
              pressPosRef.current = null;
            }}
          >
            {secret ? <IconLock /> : (
              <>
                <span className="nt-dot" style={{ background: paint }} />
                <span className="nt-note-body">
                  <span className="nt-note-t">{s.title}</span>
                  {snippet ? <span className="nt-note-s">{snippet}</span> : null}
                </span>
              </>
            )}
          </button>
        )}
      </div>
    );
  }

  useEffect(function() {
    if (!menu && !catMenu) return;
    function onKey(e) {
      if (e.key === "Escape") { closeNoteMenu(); setCatMenu(null); }
    }
    function onScroll() { closeNoteMenu(); setCatMenu(null); }
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    return function() {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [menu, catMenu]);

  function format(cmd, value) {
    document.execCommand(cmd, false, value || null);
  }

  function renderCategory(key, label, items, opts) {
    var shown = visibleGroupNotes(items);
    var searching = !!(query || "").trim();
    if (searching && !shown.length) return null;
    if (!opts.always && !shown.length) return null;
    var closed = !!(noteBlocks.collapsed && noteBlocks.collapsed[key]);
    var renaming = opts.block && catForm && catForm.mode === "rename" && catForm.id === opts.block.id;
    var paint = opts.color || UNGROUPED_COLOR;
    return (
      <section key={key} className="nt-cat">
        <div className="nt-cat-h">
          <button type="button" className="nt-chev-btn" aria-label={closed ? "Abrir" : "Fechar"} onClick={function() { toggleNoteBlockCollapse(key); }}>
            <span className={"nt-chev" + (closed ? "" : " is-open")} />
          </button>
          <span className="nt-dot nt-dot-cat" style={{ background: paint }} />
          <span className="nt-cat-label">
            {renaming ? (
              <input
                className="nt-rename nt-cat-rename"
                autoFocus
                value={catForm.name}
                onChange={function(e) { setCatForm(Object.assign({}, catForm, { name: e.target.value })); }}
                onBlur={function() {
                  if (skipCatBlurRef.current) { skipCatBlurRef.current = false; return; }
                  submitCatForm();
                }}
                onKeyDown={function(e) {
                  if (e.key === "Enter") { e.preventDefault(); submitCatForm(); }
                  if (e.key === "Escape") { e.preventDefault(); cancelCatForm(); }
                }}
              />
            ) : (
              <button type="button" className="nt-cat-name" onClick={function() { toggleNoteBlockCollapse(key); }}>{label}</button>
            )}
            {opts.block ? (
              <button type="button" className="nt-kdot" aria-label="Editar categoria" title="Editar categoria" onClick={function(e) { openCatMenu(opts.block, e); }}>
                <i /><i /><i />
              </button>
            ) : null}
          </span>
          <span className="nt-cat-n">{shown.length}</span>
        </div>
        {closed ? null : shown.map(function(s) { return renderNoteItem(s, paint); })}
      </section>
    );
  }

  return (
    <div className="nt-root" onCopyCapture={handleJournalCopy} style={{ "--mc": ACCENT }}>
      <style>{MODULE_ENTRY_CSS + HUB_BACK_CSS + JR_CSS}</style>
      <div className="gn-field" aria-hidden="true">
        <span className="gn-orb gn-orb--a" style={{ background: moduleGlow(ACCENT) }} />
        <span className="gn-orb gn-orb--b" style={{ background: moduleGlow(ACCENT, "14") }} />
      </div>

      <header className="nt-head">
        <div className="nt-brand">
          {isMobile && mobileNoteOpen ? (
            <HubBack label="Notas" onClick={function() { setMobileNoteOpen(false); setUnlockedId(null); setGateIntent(""); }} />
          ) : null}
          <h1>{isMobile && mobileNoteOpen && activeSpace && !activeLocked ? activeSpace.title : "Notas"}</h1>
          {isMobile && mobileNoteOpen ? null : <span className="nt-count">{spaces.length}</span>}
        </div>
        {isMobile && mobileNoteOpen ? null : (
          <div className="nt-tools">
            <input className="nt-search page-search" value={query} onChange={function(e) { setQuery(e.target.value); }} placeholder="Procurar…" />
            <div className="nt-new">
              <input value={newTitle} onChange={function(e) { setNewTitle(e.target.value); }} onKeyDown={function(e) { if (e.key === "Enter") createSpace(); }} placeholder="Nova nota…" />
              <button type="button" className="nt-new-btn" onClick={createSpace} title="Criar nota">+</button>
            </div>
          </div>
        )}
      </header>

      {sessionWarn ? (
        <div style={{ padding: "8px 22px 0", fontSize: 12, color: "#C4A57C", fontFamily: JOURNAL_FONT, position: "relative", zIndex: 1 }}>{sessionWarn}</div>
      ) : null}

      {!isHydrated ? <PageLoader accent={ACCENT} lines={7} /> : (
        <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", pointerEvents: "auto", position: "relative", zIndex: 1 }}>
          <div className="nt-split">
            {(!isMobile || !mobileNoteOpen) ? (
              <aside className="nt-list" data-scrollable>
                {!spaces.length ? (
                  <p className="nt-empty">Ainda não há notas. Cria a primeira em cima — se já as tens noutro dispositivo, espera um momento a sincronizar.</p>
                ) : null}
                {renderCategory(UNGROUPED_KEY, "Sem categoria", noteGroups.ungrouped, { color: UNGROUPED_COLOR })}
                {noteBlocks.blocks.map(function(blk, index) {
                  return renderCategory(blk.id, blk.name || "Categoria", noteGroups.byBlock[blk.id] || [], {
                    color: categoryColor(blk, index),
                    block: blk,
                    always: true,
                  });
                })}
                {(query || "").trim() && spaces.length && !visibleGroupNotes(spaces).length ? (
                  <p className="nt-empty">Nada encontrado.</p>
                ) : null}
                {catForm && catForm.mode === "new" ? (
                  <div className="nt-catform nt-addcat">
                    <input
                      autoFocus
                      value={catForm.name}
                      onChange={function(e) { setCatForm(Object.assign({}, catForm, { name: e.target.value })); }}
                      onKeyDown={function(e) {
                        if (e.key === "Enter") { e.preventDefault(); submitCatForm(); }
                        if (e.key === "Escape") { e.preventDefault(); cancelCatForm(); }
                      }}
                      placeholder="Nome da categoria"
                    />
                    <button type="button" className="nt-vault-go" onClick={submitCatForm}>Criar</button>
                  </div>
                ) : (
                  <button type="button" className="nt-chip nt-chip-add nt-addcat" onClick={addNoteBlock}>+ Categoria</button>
                )}
              </aside>
            ) : null}

            {(!isMobile || mobileNoteOpen) ? (
              <section className="nt-editor" data-scrollable>
                {activeLocked ? (
                  <form className="nt-gate" onSubmit={function(e) {
                    e.preventDefault();
                    if (!lockReady) return;
                    if ((gateDraft || "").trim() === notesLock) acceptGate();
                    else setGateError("Palavra-passe errada.");
                  }}>
                    <p className="nt-gate-l">Nota oculta</p>
                    <p className="nt-gate-p">Para abrir, usa a palavra-passe das definições.</p>
                    <div className="nt-vault-row">
                      <input type="password" autoComplete="off" autoFocus value={gateDraft} placeholder="Palavra-passe" onChange={function(e) { setGateDraft(e.target.value); if (gateError) setGateError(""); }} />
                      <button type="submit" className="nt-vault-go" disabled={!lockReady}>Entrar</button>
                    </div>
                    {gateError ? <p className="nt-vault-err">{gateError}</p> : null}
                  </form>
                ) : !activeSpace ? (
                  <p className="nt-empty">Escolhe uma nota à esquerda, ou cria uma nova.</p>
                ) : (
                  <div>
                    <div
                      className="nt-ed-head"
                      onContextMenu={function(e) {
                        e.preventDefault();
                        var anchor = rectOf(e.currentTarget);
                        openNoteMenu(activeSpace, e.clientX, e.clientY, anchor);
                      }}
                    >
                      <span className="nt-dot" style={{ background: color, width: 10, height: 10, marginTop: 8 }} />
                      <h2>{activeSpace.title}</h2>
                    </div>
                    <div className="nt-fmt">
                      <button type="button" onClick={function() { format("bold"); }}>{isMobile ? "N" : "Negrito"}</button>
                      <button type="button" onClick={function() { format("italic"); }}>{isMobile ? "I" : "Itálico"}</button>
                      <button type="button" onClick={function() { var url = prompt("Link"); if (url) format("createLink", url); }}>{isMobile ? "Link" : "Hiperligação"}</button>
                    </div>
                    <div className="nt-insert">
                      <button type="button" onClick={function() { addBlock("title"); }}><IconTitle /> Título</button>
                      <button type="button" onClick={function() { addBlock("text"); }}><IconParagraph /> Texto</button>
                      <button type="button" onClick={function() { addBlock("image"); }}><IconImage /> {isMobile ? "Img" : "Imagem"}</button>
                      <button type="button" onClick={function() { addBlock("document"); }}><IconDocument /> {isMobile ? "Doc" : "Documento"}</button>
                      <button type="button" onClick={function() { addBlock("summary"); }}><IconSummary /> Resumo</button>
                    </div>
                    {activeBlocks.length === 0 ? (
                      <div className="gn-emptyblocks">Adiciona um título, texto ou resumo para começar.</div>
                    ) : (
                      <div data-stagger style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                        {activeBlocks.map(function(b) {
                          if (b.type === "summary") {
                            return (
                              <SummaryDoc
                                key={b.id}
                                block={b}
                                color={color}
                                downloadName={activeSpace ? activeSpace.title : ""}
                                collapsed={!!canvasCollapsed[b.id]}
                                onToggleCollapse={function() { toggleCanvasBlockCollapse(b.id); }}
                                onChange={updateBlock}
                                onDelete={removeBlock}
                                onEditStart={function(id) { editingBlockRef.current = id; }}
                                onEditEnd={function() { editingBlockRef.current = null; }}
                                onLiveDraft={onLiveDraft}
                                registerFlush={registerFlush}
                                unregisterFlush={unregisterFlush}
                                editingEnabled={isHydrated}
                              />
                            );
                          }
                          return (
                            <JournalBlock
                              key={b.id}
                              block={b}
                              color={color}
                              collapsed={!!canvasCollapsed[b.id]}
                              onToggleCollapse={function() { toggleCanvasBlockCollapse(b.id); }}
                              onChange={updateBlock}
                              onDelete={removeBlock}
                              onEditStart={function(id) { editingBlockRef.current = id; }}
                              onEditEnd={function() { editingBlockRef.current = null; }}
                              onLiveDraft={onLiveDraft}
                              registerFlush={registerFlush}
                              unregisterFlush={unregisterFlush}
                              editingEnabled={isHydrated}
                            />
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </section>
            ) : null}
          </div>
        </div>
      )}

      {menu ? createPortal((function() {
        var space = spaces.find(function(s) { return s.id === menu.id; });
        if (!space) return null;
        var currentCat = noteBlocks.assign[space.id];
        var secret = noteIsHidden(space);
        var picking = menu.view === "move";
        return (
          <div
            className="nt-menu-bg"
            onClick={closeNoteMenu}
            onContextMenu={function(e) { e.preventDefault(); closeNoteMenu(); }}
          >
            <div className="nt-menu" style={{ left: menu.x, top: menu.y, "--mc": ACCENT }} onClick={function(e) { e.stopPropagation(); }}>
              {picking ? (
                <div>
                  <p>Mudar de categoria</p>
                  <button type="button" className={!currentCat ? "is-on" : ""} onClick={function() { assignNoteToBlock(space.id, null); closeNoteMenu(); }}>Sem categoria</button>
                  {noteBlocks.blocks.map(function(blk) {
                    return (
                      <button key={blk.id} type="button" className={currentCat === blk.id ? "is-on" : ""} onClick={function() { assignNoteToBlock(space.id, blk.id); closeNoteMenu(); }}>{blk.name}</button>
                    );
                  })}
                </div>
              ) : (
                <div>
                  <button type="button" onClick={function() {
                    var anchor = menu.anchor;
                    var pos = anchor ? placeFloatingMenu(anchor.left, anchor.bottom, 228, 280, anchor) : { x: menu.x, y: menu.y };
                    setMenu(Object.assign({}, menu, { view: "move", x: pos.x, y: pos.y }));
                  }}>Mudar de categoria</button>
                  <button type="button" onClick={function() {
                    if (!secret) {
                      setNoteHidden(space.id, true);
                      closeNoteMenu();
                      return;
                    }
                    if (unlockedId !== space.id) {
                      beginGate(space.id, "show");
                      closeNoteMenu();
                      return;
                    }
                    setNoteHidden(space.id, false);
                    closeNoteMenu();
                  }}>{secret ? "Mostrar nota" : "Ocultar nota"}</button>
                  <div className="nt-menu-sep" />
                  <button type="button" onClick={function() {
                    if (secret && unlockedId !== space.id) {
                      beginGate(space.id, "rename");
                      closeNoteMenu();
                      return;
                    }
                    setRenameVal(space.title || "");
                    setRenameId(space.id);
                    closeNoteMenu();
                  }}>Mudar nome</button>
                  <button type="button" className="is-danger" onClick={function() { closeNoteMenu(); removeSpace(space); }}>Eliminar</button>
                </div>
              )}
            </div>
          </div>
        );
      })(), document.body) : null}

      {catMenu ? createPortal((function() {
        var blk = (noteBlocks.blocks || []).find(function(b) { return b.id === catMenu.id; });
        if (!blk) return null;
        return (
          <div className="nt-menu-bg" onClick={function() { setCatMenu(null); }} onContextMenu={function(e) { e.preventDefault(); setCatMenu(null); }}>
            <div className="nt-menu" style={{ left: catMenu.x, top: catMenu.y, "--mc": ACCENT }} onClick={function(e) { e.stopPropagation(); }}>
              <button type="button" onClick={function() { renameNoteBlock(blk.id); setCatMenu(null); }}>Renomear</button>
              <button type="button" className="is-danger" onClick={function() { setCatMenu(null); deleteNoteBlock(blk.id); }}>Eliminar</button>
            </div>
          </div>
        );
      })(), document.body) : null}
    </div>
  );
}

function SummaryDoc(props) {
  var b = props.block;
  var registerFlush = props.registerFlush;
  var unregisterFlush = props.unregisterFlush;
  var onChange = props.onChange;
  var onDelete = props.onDelete;
  var onEditStart = props.onEditStart;
  var onEditEnd = props.onEditEnd;
  var onToggleCollapse = props.onToggleCollapse;
  var downloadName = props.downloadName;
  var editingEnabled = props.editingEnabled;
  var collapsed = props.collapsed;
  var color = props.color;
  var editorRef = useRef(null);
  var shellRef = useRef(null);
  var latestHtml = useRef(b.content || "");
  var saveTimer = useRef(null);
  var focusedRef = useRef(false);
  var rangeRef = useRef(null);
  var syncRef = useRef(function() {});
  var fullS = useState(false);
  var full = fullS[0], setFull = fullS[1];
  var blankS = useState(function() { return !stripHtml(b.content || ""); });
  var blank = blankS[0], setBlank = blankS[1];
  var fmtS = useState({ bold: false, italic: false, underline: false, ul: false, ol: false, block: "" });
  var fmt = fmtS[0], setFmt = fmtS[1];
  var meta = blockTypeMeta("summary");

  function rememberRange() {
    var el = editorRef.current;
    var sel = window.getSelection();
    if (!el || !sel || !sel.rangeCount) return;
    var node = sel.anchorNode;
    if (!node || !el.contains(node)) return;
    var saved = null;
    try {
      saved = sel.getRangeAt(0).cloneRange();
    } catch (err) {
      void err;
    }
    if (saved) rangeRef.current = saved;
  }

  function restoreRange() {
    var el = editorRef.current;
    if (!el) return;
    el.focus();
    var range = rangeRef.current;
    if (!range) return;
    var sel = window.getSelection();
    if (!sel) return;
    sel.removeAllRanges();
    try {
      sel.addRange(range);
    } catch (err) {
      void err;
    }
  }

  function readFmt() {
    var next = { bold: false, italic: false, underline: false, ul: false, ol: false, block: "" };
    try {
      next.bold = !!document.queryCommandState("bold");
      next.italic = !!document.queryCommandState("italic");
      next.underline = !!document.queryCommandState("underline");
      next.ul = !!document.queryCommandState("insertUnorderedList");
      next.ol = !!document.queryCommandState("insertOrderedList");
      next.block = String(document.queryCommandValue("formatBlock") || "").replace(/[<>]/g, "").toLowerCase();
    } catch (err) {
      void err;
    }
    setFmt(function(prev) {
      if (prev.bold === next.bold && prev.italic === next.italic && prev.underline === next.underline && prev.ul === next.ul && prev.ol === next.ol && prev.block === next.block) return prev;
      return next;
    });
  }

  var onLiveRef = useRef(function() {});

  function publish(commit) {
    var html = editorRef.current ? editorRef.current.innerHTML : latestHtml.current;
    latestHtml.current = html;
    if (onLiveRef.current) onLiveRef.current(b.id, html, !!commit);
    if (commit) onChange(b.id, { content: html });
  }

  function syncFromDom() {
    var html = editorRef.current ? editorRef.current.innerHTML : latestHtml.current;
    latestHtml.current = html;
    var empty = !stripHtml(html);
    setBlank(function(prev) { return prev === empty ? prev : empty; });
    if (onLiveRef.current) onLiveRef.current(b.id, html, false);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(function() { publish(true); }, 280);
  }

  function syncText() {
    clearTimeout(saveTimer.current);
    publish(true);
  }

  useEffect(function() {
    syncRef.current = syncText;
    onLiveRef.current = props.onLiveDraft;
  });

  useLayoutEffect(function() {
    var el = editorRef.current;
    if (!el) return;
    el.innerHTML = b.content || "";
    latestHtml.current = el.innerHTML;
    tryCmd("styleWithCSS", false);
    tryCmd("defaultParagraphSeparator", "p");
  // Conteúdo só quando o bloco muda: repor o HTML a cada gravação perde o cursor.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [b.id]);

  useLayoutEffect(function() {
    var el = editorRef.current;
    if (!el) return;
    var html = latestHtml.current || "";
    if (html && el.innerHTML !== html) el.innerHTML = html;
  }, [full]);

  useEffect(function() {
    if (stripHtml(b.content || "")) return;
    if (Date.now() - (b.updated || 0) > 4000) return;
    var node = shellRef.current;
    if (node && node.scrollIntoView) node.scrollIntoView({ block: "center", behavior: "smooth" });
    if (editorRef.current) editorRef.current.focus();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [b.id]);

  useEffect(function() {
    return function() {
      clearTimeout(saveTimer.current);
      if (onLiveRef.current) onLiveRef.current(b.id, latestHtml.current, true);
      syncRef.current();
    };
  }, [b.id]);

  useEffect(function() {
    var id = b.id;
    function flush() { syncRef.current(); }
    if (registerFlush) registerFlush(id, flush);
    return function() {
      if (unregisterFlush) unregisterFlush(id);
    };
  }, [b.id, registerFlush, unregisterFlush]);

  useEffect(function() {
    function onSel() {
      if (!focusedRef.current) return;
      rememberRange();
      readFmt();
    }
    document.addEventListener("selectionchange", onSel);
    return function() { document.removeEventListener("selectionchange", onSel); };
  });

  useEffect(function() {
    if (!full) return undefined;
    var node = shellRef.current;
    var prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e) {
      if (e.key === "Escape") setFull(false);
    }
    function onFs() {
      if (!document.fullscreenElement) setFull(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFs);
    return function() {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFs);
      var fs = document.fullscreenElement;
      if (fs && node && (fs === node || fs.contains(node)) && document.exitFullscreen) {
        document.exitFullscreen().catch(function() { return null; });
      }
    };
  }, [full, setFull]);

  function apply(cmd, value) {
    restoreRange();
    tryCmd("styleWithCSS", false);
    tryCmd(cmd, value);
    syncFromDom();
    rememberRange();
    readFmt();
  }

  function formatBlock(tag) {
    restoreRange();
    if (!tryCmd("formatBlock", tag)) tryCmd("formatBlock", "<" + tag + ">");
    syncFromDom();
    rememberRange();
    readFmt();
  }

  function addLink() {
    rememberRange();
    var url = safeLink(window.prompt("Link") || "");
    if (!url) return;
    apply("createLink", url);
  }

  function clearFmt() {
    restoreRange();
    tryCmd("removeFormat", null);
    tryCmd("formatBlock", "p");
    syncFromDom();
    rememberRange();
    readFmt();
  }

  function enterFull() {
    rememberRange();
    flushSync(function() { setFull(true); });
    restoreRange();
    var node = shellRef.current;
    if (node && !document.fullscreenElement && node.requestFullscreen) {
      node.requestFullscreen().catch(function() { return null; });
    }
  }

  function leaveFull() {
    rememberRange();
    flushSync(function() { setFull(false); });
    restoreRange();
  }

  function holdMouse(e) {
    if (e.pointerType === "mouse") e.preventDefault();
  }

  var node = (
    <div ref={shellRef} className={"gn-block glass gn-summary" + (collapsed ? " is-collapsed" : "") + (full ? " is-full" : "")} style={{ "--nc": color }}>
      <div
        className="gn-block-head"
        title={full ? "Resumo" : "Duplo clique para minimizar"}
        onDoubleClick={function(e) {
          if (full) return;
          if (e.target.closest(".gn-x")) return;
          if (onToggleCollapse) onToggleCollapse();
        }}
      >
        <span className="gn-type"><meta.Icon /> {meta.label}</span>
        <span className="gn-block-fold">{collapsed ? "Expandir" : "Minimizar"}</span>
        <button type="button" className="gn-x" aria-label="Eliminar resumo" onClick={function() { onDelete(b.id); }} style={{ width: 26, height: 26, fontSize: 15 }}>×</button>
      </div>
      <div className="gn-doctools">
        <div className="gn-docfmt">
          <button type="button" className={"gn-docbtn" + (fmt.bold ? " is-on" : "")} title="Negrito" aria-label="Negrito" aria-pressed={fmt.bold} onPointerDown={holdMouse} onClick={function() { apply("bold"); }}><b>N</b></button>
          <button type="button" className={"gn-docbtn" + (fmt.italic ? " is-on" : "")} title="Itálico" aria-label="Itálico" aria-pressed={fmt.italic} onPointerDown={holdMouse} onClick={function() { apply("italic"); }}><i>I</i></button>
          <button type="button" className={"gn-docbtn" + (fmt.underline ? " is-on" : "")} title="Sublinhado" aria-label="Sublinhado" aria-pressed={fmt.underline} onPointerDown={holdMouse} onClick={function() { apply("underline"); }}><u>S</u></button>
          <span className="gn-docsep" />
          <button type="button" className={"gn-docbtn" + (fmt.block === "h1" ? " is-on" : "")} title="Título" aria-label="Título" aria-pressed={fmt.block === "h1"} onPointerDown={holdMouse} onClick={function() { formatBlock("h1"); }}>H1</button>
          <button type="button" className={"gn-docbtn" + (fmt.block === "h2" ? " is-on" : "")} title="Subtítulo" aria-label="Subtítulo" aria-pressed={fmt.block === "h2"} onPointerDown={holdMouse} onClick={function() { formatBlock("h2"); }}>H2</button>
          <span className="gn-docsep" />
          <button type="button" className={"gn-docbtn" + (fmt.ul ? " is-on" : "")} title="Lista" aria-label="Lista" aria-pressed={fmt.ul} onPointerDown={holdMouse} onClick={function() { apply("insertUnorderedList"); }}>Lista</button>
          <button type="button" className={"gn-docbtn" + (fmt.ol ? " is-on" : "")} title="Lista numerada" aria-label="Lista numerada" aria-pressed={fmt.ol} onPointerDown={holdMouse} onClick={function() { apply("insertOrderedList"); }}>1.</button>
          <button type="button" className={"gn-docbtn" + (fmt.block === "blockquote" ? " is-on" : "")} title="Citação" aria-label="Citação" aria-pressed={fmt.block === "blockquote"} onPointerDown={holdMouse} onClick={function() { formatBlock("blockquote"); }}>“ ”</button>
          <button type="button" className="gn-docbtn" title="Ligação" aria-label="Ligação" onPointerDown={holdMouse} onClick={addLink}>Link</button>
          <button type="button" className="gn-docbtn" title="Limpar formatação" aria-label="Limpar formatação" onPointerDown={holdMouse} onClick={clearFmt}>Limpar</button>
        </div>
        <div className="gn-docactions">
          <button type="button" className="gn-docbtn gn-docbtn--go" onClick={function() { syncText(); downloadResumo(latestHtml.current, downloadName); }}>Descarregar</button>
          {full ? (
            <button type="button" className="gn-docbtn" onClick={leaveFull}>Sair</button>
          ) : (
            <button type="button" className="gn-docbtn" onClick={enterFull}><IconExpand /> Ecrã inteiro</button>
          )}
        </div>
      </div>
      <div className="gn-sheetwrap">
        <div
          ref={editorRef}
          className={"gn-sheet" + (blank ? " is-blank" : "")}
          contentEditable={editingEnabled !== false}
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Resumo"
          spellCheck
          data-placeholder="Começa a escrever o resumo…"
          onInput={syncFromDom}
          onFocus={function() {
            focusedRef.current = true;
            tryCmd("styleWithCSS", false);
            tryCmd("defaultParagraphSeparator", "p");
            if (onEditStart) onEditStart(b.id);
          }}
          onBlur={function() {
            focusedRef.current = false;
            syncText();
            if (onEditEnd) onEditEnd();
          }}
        />
      </div>
    </div>
  );

  if (full && typeof document !== "undefined") return createPortal(node, document.body);
  return node;
}


function JournalBlock(props) {
  var b = props.block;
  var fileRef = useRef(null);
  var editorRef = useRef(null);
  var latestHtml = useRef(b.content || "");
  var pushedRef = useRef(b.content || "");
  var saveTimer = useRef(null);
  var focusedRef = useRef(false);
  var onChangeRef = useRef(props.onChange);
  var onLiveRef = useRef(props.onLiveDraft);
  onChangeRef.current = props.onChange;
  onLiveRef.current = props.onLiveDraft;
  var uploadS = useState("");
  var uploadMsg = uploadS[0], setUploadMsg = uploadS[1];
  var meta = blockTypeMeta(b.type);

  useEffect(function() {
    if (!editorRef.current || b.type === "image" || b.type === "document") return;
    var next = b.content || "";
    var current = editorRef.current.innerHTML || "";
    var empty = !current || current === "<br>" || current === "<div><br></div>";
    if (focusedRef.current && !empty) return;
    latestHtml.current = next;
    pushedRef.current = next;
    if (current !== next) editorRef.current.innerHTML = next;
  }, [b.id, b.type, b.content]);

  function pushContent() {
    var html = latestHtml.current;
    if (html === pushedRef.current) return;
    pushedRef.current = html;
    if (onChangeRef.current) onChangeRef.current(b.id, { content: html });
  }

  function onInput(e) {
    latestHtml.current = e.currentTarget.innerHTML;
    if (onLiveRef.current) onLiveRef.current(b.id, latestHtml.current, false);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(pushContent, 280);
  }

  function syncText() {
    clearTimeout(saveTimer.current);
    if (onLiveRef.current) onLiveRef.current(b.id, latestHtml.current, true);
    pushContent();
  }

  useEffect(function() {
    return function() {
      clearTimeout(saveTimer.current);
      if (onLiveRef.current) onLiveRef.current(b.id, latestHtml.current, true);
    };
  }, [b.id]);

  useEffect(function() {
    if (props.registerFlush) props.registerFlush(b.id, syncText);
    return function() {
      if (props.unregisterFlush) props.unregisterFlush(b.id);
    };
  }, [b.id]);

  async function onFile(e) {
    var f = e.target.files && e.target.files[0];
    if (!f) return;
    e.target.value = "";
    setUploadMsg("A enviar...");
    var uploaded = await attachmentsStore.uploadAttachment(f, "journal_block", b.id, { block_id: b.id, space_id: b.space_id });
    if (uploaded.uploadError && uploaded.localOnly) {
      setUploadMsg("Guardado só neste dispositivo: " + uploaded.uploadError);
    } else if (uploaded.uploadError) {
      setUploadMsg("Erro: " + uploaded.uploadError);
      return;
    } else {
      setUploadMsg(uploaded.localOnly ? "Guardado localmente (sem nuvem)" : "Guardado");
    }
    var url = uploaded.url || uploaded.data || "";
    props.onChange(b.id, {
      content: url,
      meta: { name: f.name, attachment: attachmentsStore.stripAttachmentRef(uploaded) },
    });
    setTimeout(function() { setUploadMsg(""); }, 2800);
  }

  return (
    <div className={"gn-block glass" + (props.collapsed ? " is-collapsed" : "")} style={{ "--nc": props.color }}>
      <div
        className="gn-block-head"
        title="Duplo clique para minimizar"
        onDoubleClick={function(e) {
          if (e.target.closest(".gn-x")) return;
          if (props.onToggleCollapse) props.onToggleCollapse();
        }}
      >
        <span className="gn-type"><meta.Icon /> {meta.label}</span>
        <span className="gn-block-fold">{props.collapsed ? "Expandir" : "Minimizar"}</span>
        <button type="button" className="gn-x" onClick={function() { props.onDelete(b.id); }} style={{ width: 26, height: 26, fontSize: 15 }}>×</button>
      </div>
      {uploadMsg ? <p className="gn-uploadmsg">{uploadMsg}</p> : null}
      {b.type === "image" ? (
        <div>
          {b.content ? (
            <img src={b.content} alt={(b.meta && b.meta.name) || "Imagem"} style={{ maxWidth: "100%", borderRadius: 14, display: "block" }} />
          ) : (
            <button type="button" className="gn-upload" onClick={function() { fileRef.current.click(); }}>
              <span className="gn-upload-ic"><IconImage /></span>
              Escolher imagem
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={onFile} />
        </div>
      ) : b.type === "document" ? (
        <div>
          {b.content ? (
            <a href={b.content} download={b.meta && b.meta.name} className="gn-doclink">
              <span className="gn-doclink-ic"><IconDocument /></span>
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{(b.meta && b.meta.name) || "Documento"}</span>
            </a>
          ) : (
            <button type="button" className="gn-upload gn-upload--doc" onClick={function() { fileRef.current.click(); }}>
              <span className="gn-upload-ic"><IconDocument /></span>
              Escolher documento
            </button>
          )}
          <input ref={fileRef} type="file" style={{ display: "none" }} onChange={onFile} />
        </div>
      ) : (
        <div
          ref={editorRef}
          contentEditable={props.editingEnabled !== false}
          suppressContentEditableWarning
          onInput={onInput}
          onFocus={function() {
            focusedRef.current = true;
            if (props.onEditStart) props.onEditStart(b.id);
          }}
          onBlur={function() {
            focusedRef.current = false;
            syncText();
            if (props.onEditEnd) props.onEditEnd();
          }}
          data-placeholder={b.type === "title" ? "Título" : "Escreve aqui..."}
          className={"gn-ed" + (b.type === "title" ? " gn-ed--title" : " gn-ed--text")}
          style={{
            outline: "none",
            ...JOURNAL_TEXT,
            lineHeight: b.type === "title" ? 1.3 : JOURNAL_LINE_HEIGHT,
          }}
        />
      )}
    </div>
  );
}
