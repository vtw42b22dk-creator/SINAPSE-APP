import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import * as journalStore from "../lib/journalStore";
import * as attachmentsStore from "../lib/attachmentsStore";
import { PageLoader } from "../components/PageLoader";
import { HubBack } from "../components/HubBack";
import { MODULE_ENTRY_CSS } from "../lib/pageMotion";
import { useCloudSync } from "../lib/useCloudSync";
import { onSync } from "../lib/syncEvents";
import { pauseCloudPull, isCloudPullPaused } from "../lib/cloudSyncGuard";
import { RECOVERY_EVENT, shouldSkipCloudSync } from "../lib/recoveryFlags";
import { moduleColor, PALETTE, tint } from "../lib/theme";
import * as prefsStore from "../lib/prefsStore";
import { PHONE_BP } from "../lib/mobileUi";
import { MoreIcon, PlusIcon, RightIcon, TrashIcon } from "../components/icons";

var ACCENT = moduleColor("journal");
var COLORS = PALETTE;
var CAT_COLORS = ["#C89191", "#7BA3B8", "#7FBA96", "#C9A978", "#A78BB5", "#D08A6A", "#7FA8A0", "#C4B48A"];
var UNGROUPED_COLOR = "#A2A2AB";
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

var JR_CSS = [
  ".nt-root{height:100%;min-height:0;display:flex;flex-direction:column;position:relative;overflow:hidden}",
  ".nt-head{flex-shrink:0;display:flex;align-items:center;gap:12px;flex-wrap:wrap}",
  ".nt-brand{display:flex;align-items:center;gap:12px;min-width:0}",
  ".nt-tools{display:flex;align-items:center;gap:10px}",
  ".nt-warn{margin:0 32px 12px;padding:11px 14px;border-radius:12px;background:rgba(240,183,94,.12);color:var(--warn);font-size:14px}",
  ".nt-split{flex:1;min-height:0;display:grid;grid-template-columns:288px minmax(0,1fr);gap:18px;padding:0 32px 24px}",
  ".nt-list{min-height:0;overflow-y:auto;margin-left:-10px;padding-bottom:20px;user-select:none;-webkit-user-select:none;scrollbar-width:none}",
  ".nt-cat{margin-bottom:16px}",
  ".nt-cat-h{display:flex;align-items:center;gap:2px;min-height:34px;padding:0 10px 0 4px}",
  ".nt-chev-btn{width:24px;height:30px;min-height:0;border:none;background:transparent;padding:0;color:var(--faint);cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0}",
  ".nt-chev-btn svg{transition:transform var(--dur) var(--ease)}",
  ".nt-chev-btn.is-open svg{transform:rotate(90deg)}",
  ".nt-cat-label{flex:1;min-width:0;display:flex;align-items:center;gap:2px}",
  ".nt-cat-name{min-width:0;min-height:30px;border:none;background:transparent;color:var(--muted);font-size:14px;text-align:left;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0}",
  ".nt-cat-name:hover{color:var(--text)}",
  ".nt-cat-n{margin-left:auto;font-size:13px;color:var(--faint);flex-shrink:0;font-variant-numeric:tabular-nums}",
  ".nt-cat .ui-x.nt-kdot{width:28px;height:28px;min-height:0;opacity:0}",
  ".nt-cat-h:hover .nt-kdot,.nt-kdot:focus-visible{opacity:1!important}",
  ".nt-row{border-radius:14px}",
  ".nt-row:hover{background:rgba(255,255,255,.035)}",
  ".nt-row.is-on{background:var(--raise)}",
  ".nt-note{display:flex;align-items:flex-start;gap:12px;width:100%;min-width:0;padding:11px 12px;border:none;background:transparent;color:inherit;text-align:left;cursor:pointer;-webkit-touch-callout:none;touch-action:manipulation}",
  ".nt-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;margin-top:6px}",
  ".nt-note-body{min-width:0;flex:1}",
  ".nt-note-t{display:block;font-size:15px;line-height:1.3;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
  ".nt-note-s{display:block;margin-top:2px;font-size:13px;line-height:1.4;color:var(--faint);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
  ".nt-lock{width:16px;height:16px;color:var(--muted);flex-shrink:0}",
  ".nt-note.is-locked{align-items:center;color:var(--muted);font-size:14.5px}",
  ".nt-rename{flex:1;width:100%;min-width:0;padding:0;border:none;border-radius:4px;background:transparent;color:var(--text);font-size:15px;outline:none;box-shadow:0 1.5px 0 var(--mc);user-select:text;-webkit-user-select:text}",
  ".nt-addcat{display:flex;align-items:center;gap:8px;min-height:38px;margin-left:10px;padding:0;border:none;background:transparent;color:var(--faint);font-size:14px;cursor:pointer}",
  "button.nt-addcat:hover{color:var(--text)}",
  ".nt-addcat input{flex:1;min-width:0;min-height:38px}",
  ".nt-empty{padding:12px 10px;font-size:14.5px;line-height:1.5;color:var(--muted)}",
  ".nt-editor{position:relative;min-width:0;min-height:0;overflow-y:auto;border:1px solid var(--line);border-radius:var(--radius-lg);background:var(--card)}",
  ".nt-page{max-width:880px;margin:0 auto;padding:34px 40px 90px}",
  ".nt-none{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;height:100%;padding:24px;color:var(--muted);font-size:15.5px;text-align:center}",
  ".nt-gate{width:min(360px,100%)}",
  ".nt-gate-ic{display:flex;align-items:center;justify-content:center;width:52px;height:52px;margin:0 auto 16px;border-radius:16px;background:rgba(215,139,247,.15)}",
  ".nt-gate-ic .nt-lock{width:22px;height:22px;color:var(--mc)}",
  ".nt-gate h2{font-size:22px;font-weight:400;color:var(--text)}",
  ".nt-gate-p{margin:6px 0 20px;font-size:14.5px;line-height:1.5}",
  ".nt-vault-row{display:flex;gap:8px}",
  ".nt-vault-row input{flex:1;min-width:0}",
  ".nt-vault-err{margin-top:10px;font-size:14px;color:var(--neg)}",
  ".nt-ed-head{display:flex;align-items:center;gap:8px}",
  "#root .nt-title{flex:1;min-width:0;padding:0;border:none;background:transparent;color:var(--text);font-size:32px!important;font-weight:400;letter-spacing:-.025em;line-height:1.25;outline:none;text-overflow:ellipsis}",
  ".nt-title::placeholder{color:var(--faint)}",
  ".nt-ed-cat{display:inline-flex;align-items:center;gap:8px;min-height:30px;margin:2px 0 0;padding:0;border:none;background:transparent;color:var(--muted);font-size:14px;cursor:pointer}",
  ".nt-ed-cat:hover{color:var(--text)}",
  ".nt-ed-cat .nt-dot{margin:0}",
  ".nt-bar{position:sticky;top:10px;z-index:6;display:flex;align-items:center;gap:2px;flex-wrap:wrap;width:fit-content;max-width:100%;margin:18px 0 22px -6px;padding:4px;border:1px solid var(--line-2);border-radius:13px;background:#242529;box-shadow:0 8px 24px rgba(0,0,0,.25)}",
  ".nt-bar button{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-width:36px;min-height:34px;padding:0 11px;border:none;border-radius:9px;background:transparent;color:var(--muted);font-size:13.5px;cursor:pointer;white-space:nowrap}",
  ".nt-bar button:hover{background:rgba(255,255,255,.07);color:var(--text)}",
  ".nt-bar svg{width:16px;height:16px;flex-shrink:0}",
  ".nt-bar b{font-weight:600}",
  ".nt-bar i:not(.nt-sep){font-family:Georgia,serif;font-size:15px}",
  ".nt-sep{width:1px;height:18px;margin:0 5px;background:var(--line-2)}",
  ".gn-emptyblocks{padding:38px 20px;border:1px dashed var(--line-2);border-radius:var(--radius-lg);color:var(--muted);font-size:15px;text-align:center}",
  ".gn-blocks{display:flex;flex-direction:column;gap:6px}",
  ".gn-block{position:relative;margin:0 -14px;padding:10px 14px;border-radius:14px;transition:background-color var(--dur) var(--ease)}",
  ".gn-block:hover,.gn-block:focus-within{background:rgba(255,255,255,.022)}",
  ".gn-block-head{display:none;align-items:center;gap:10px;min-height:34px;color:var(--muted);font-size:14.5px;cursor:pointer;user-select:none}",
  ".gn-block-head svg{width:16px;height:16px;flex-shrink:0}",
  ".gn-block-head span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--faint)}",
  ".gn-block.is-collapsed{background:rgba(255,255,255,.03)}",
  ".gn-block.is-collapsed .gn-block-head{display:flex;padding-right:80px}",
  ".gn-block.is-collapsed>*:not(.gn-block-head):not(.gn-block-acts){display:none!important}",
  ".gn-block-acts{position:absolute;right:8px;top:8px;z-index:3;display:flex;border-radius:10px;background:#242529;opacity:0;transition:opacity var(--dur) var(--ease)}",
  ".gn-block:hover .gn-block-acts,.gn-block:focus-within .gn-block-acts,.gn-block.is-collapsed .gn-block-acts{opacity:1}",
  ".gn-block.is-collapsed .gn-block-acts{background:transparent}",
  ".gn-block-acts .ui-x{width:32px;height:32px;min-height:0}",
  ".gn-fold svg{transition:transform var(--dur) var(--ease);transform:rotate(90deg)}",
  ".gn-block.is-collapsed .gn-fold svg{transform:none}",
  ".gn-ed{outline:none;color:var(--text);overflow-wrap:anywhere}",
  ".gn-ed:empty:before{content:attr(data-placeholder);color:var(--faint);pointer-events:none}",
  ".gn-ed a{color:#dea0fa;text-underline-offset:3px}",
  ".gn-ed ul,.gn-ed ol{margin:.3em 0;padding-left:1.4em}",
  ".gn-ed b,.gn-ed strong{font-weight:600}",
  ".gn-ed h1,.gn-ed h2,.gn-ed h3{margin:.3em 0;font-size:1.3em;font-weight:450;letter-spacing:-.015em;line-height:1.35}",
  ".gn-ed--title{font-size:23px;font-weight:450;letter-spacing:-.02em;line-height:1.35;min-height:32px;padding-top:8px}",
  ".gn-ed--text{font-size:16px;line-height:1.7;min-height:54px;max-width:74ch}",
  ".gn-img{max-width:100%;border-radius:14px;display:block}",
  ".gn-upload{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;width:100%;min-height:140px;border:1px dashed var(--line-2);border-radius:14px;background:transparent;color:var(--muted);font-size:14.5px;cursor:pointer}",
  ".gn-upload:hover{border-color:rgba(255,255,255,.26);color:var(--text)}",
  ".gn-upload svg{width:22px;height:22px}",
  ".gn-upload--doc{min-height:96px}",
  ".gn-doclink{display:flex;align-items:center;gap:13px;padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.045);color:var(--text);text-decoration:none;font-size:15px}",
  ".gn-doclink:hover{background:rgba(255,255,255,.08)}",
  ".gn-doclink>span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".gn-doclink-ic{width:38px;height:38px;border-radius:11px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:rgba(215,139,247,.15);color:#dea0fa}",
  ".gn-doclink-ic svg{width:18px;height:18px}",
  ".gn-uploadmsg{margin-bottom:10px;font-size:14px;color:var(--muted)}",
  ".gn-summary{margin-top:8px;margin-bottom:8px;padding:0;border:1px solid var(--line-2);background:var(--inset);overflow:hidden}",
  ".gn-summary:hover,.gn-summary:focus-within{background:var(--inset)}",
  ".gn-summary .gn-block-head{padding-left:16px;min-height:50px}",
  ".gn-doctools{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:8px 84px 8px 10px;border-bottom:1px solid var(--line)}",
  ".gn-docfmt{display:flex;flex-wrap:wrap;align-items:center;gap:2px;min-width:0}",
  ".gn-docsep{width:1px;height:18px;background:var(--line-2);margin:0 5px;flex-shrink:0}",
  ".gn-docbtn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:34px;min-height:34px;padding:0 10px;border:none;border-radius:9px;background:transparent;color:var(--muted);font-size:13.5px;line-height:1;cursor:pointer;touch-action:manipulation}",
  ".gn-docbtn:hover{color:var(--text);background:rgba(255,255,255,.07)}",
  ".gn-docbtn.is-on{color:#dea0fa;background:rgba(215,139,247,.16)}",
  ".gn-docbtn b{font-weight:600}",
  ".gn-docbtn i{font-family:Georgia,serif;font-size:15px}",
  ".gn-docbtn u{text-underline-offset:2px}",
  ".gn-docactions{display:flex;flex-wrap:wrap;gap:4px;margin-left:auto}",
  ".gn-sheetwrap{overflow:auto}",
  ".gn-sheet{max-width:760px;margin:0 auto;min-height:420px;box-sizing:border-box;padding:40px 44px 64px;color:#e4e4e8;outline:none;font-size:16.5px;line-height:1.75;cursor:text;overflow-wrap:anywhere}",
  ".gn-sheet.is-blank:before{content:attr(data-placeholder);color:var(--faint);pointer-events:none}",
  ".gn-sheet h1{font-size:28px;line-height:1.25;margin:0 0 14px;font-weight:400;letter-spacing:-.022em;color:#fff}",
  ".gn-sheet h2{font-size:21px;line-height:1.3;margin:24px 0 8px;font-weight:450;letter-spacing:-.015em;color:#fff}",
  ".gn-sheet p,.gn-sheet div{margin:0 0 .7em}",
  ".gn-sheet ul,.gn-sheet ol{margin:0 0 .8em;padding-left:1.35em}",
  ".gn-sheet li{margin:0 0 .2em}",
  ".gn-sheet b,.gn-sheet strong{font-weight:600;color:#fff}",
  ".gn-sheet blockquote{margin:1em 0;padding:12px 18px;border-radius:12px;background:rgba(215,139,247,.09);color:#e9cdf6}",
  ".gn-sheet a{color:#dea0fa;text-underline-offset:3px}",
  ".gn-summary.is-full{position:fixed;inset:0;z-index:280;margin:0;width:100%;height:100%;border:none;border-radius:0;display:flex;flex-direction:column;padding:max(8px,env(safe-area-inset-top)) 10px env(safe-area-inset-bottom);background:#141517;color:var(--text);font-family:var(--font)}",
  ".gn-summary.is-full .gn-doctools{padding:6px 8px}",
  ".gn-summary.is-full .gn-sheetwrap{flex:1;min-height:0}",
  ".gn-summary.is-full .gn-sheet{min-height:100%}",
  ".nt-menu-bg{position:fixed;inset:0;z-index:240}",
  ".nt-menu{position:fixed;z-index:241;min-width:214px;max-width:min(280px,calc(100vw - 16px));max-height:min(420px,calc(100dvh - 24px));padding:6px;border:1px solid var(--line-2);border-radius:16px;background:var(--pop);box-shadow:var(--shadow-pop);font-family:var(--font);overflow-y:auto}",
  ".nt-menu p{padding:8px 12px 6px;font-size:13px;color:var(--faint)}",
  ".nt-menu button{display:flex;align-items:center;gap:10px;width:100%;min-height:40px;padding:0 12px;border:none;border-radius:10px;background:transparent;color:var(--text);font-size:14.5px;text-align:left;cursor:pointer}",
  ".nt-menu button:hover{background:var(--hover)}",
  ".nt-menu button.is-on{color:#dea0fa;background:rgba(215,139,247,.14)}",
  ".nt-menu button.is-danger{color:var(--neg)}",
  ".nt-menu button .nt-dot{margin:0}",
  ".nt-menu-sep{height:1px;margin:5px 8px;background:var(--line)}",
  "@media(max-width:1199px){.nt-split{grid-template-columns:250px minmax(0,1fr);padding:0 22px 12px;gap:14px}.nt-warn{margin:0 22px 12px}.nt-page{padding:26px 26px 70px}.nt-menu button{min-height:46px}}",
  "@media(max-width:719px){.nt-split{grid-template-columns:minmax(0,1fr);padding:0 14px}.nt-warn{margin:0 14px 12px}.nt-list{margin-left:-8px;margin-right:-8px}.nt-note{padding:13px 10px}.nt-note-t{font-size:16.5px}.nt-note-s{font-size:14px}.nt-editor{border:none;border-radius:0;background:transparent;margin:0 -14px}.nt-page{padding:2px 16px 60px}#root .nt-title{font-size:27px!important}.nt-bar{top:0;flex-wrap:nowrap;width:auto;margin:14px 0 18px;overflow-x:auto;scrollbar-width:none}.nt-bar button{min-height:42px;flex-shrink:0}.gn-sheet{padding:22px 18px 40px;min-height:320px}.gn-sheet h1{font-size:25px}.gn-doctools{padding:6px 84px 6px 6px}.gn-docactions{margin-left:0}.gn-docbtn{min-height:40px}}",
  "@media(hover:none){.nt-cat .ui-x.nt-kdot{opacity:1}.gn-block{padding-right:80px}.gn-block:has(.gn-upload,.gn-doclink,.gn-img){padding:46px 14px 10px}.gn-summary{padding:0!important}.gn-block-acts{opacity:1;background:transparent}.nt-kdot{width:40px!important;height:40px!important}}",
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
    '<span style="font-family:Inter,sans-serif;color:#FFFFFF;letter-spacing:-0.01em;line-height:1.6;">' +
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
    "<style>@page{size:A4;margin:2.2cm}body{font-family:Georgia,'Times New Roman',serif;font-size:12pt;line-height:1.65;color:#1D1E21}h1{font-size:22pt;line-height:1.2}h2{font-size:16pt}blockquote{margin-left:0;padding-left:12px;border-left:3px solid #F0B75E;color:#3f3a34}a{color:#2a3d66}</style>",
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
  var titleRef = useRef(null);
  var freshRef = useRef(null);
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
      if (blocks[i].id === assigned) return tint(categoryColor(blocks[i], i));
    }
    return UNGROUPED_COLOR;
  }

  function createSpace() {
    if (!isHydrated) return;
    var s = { id: journalStore.newBlock("x").id.replace("jb", "js"), title: "Nova nota", color: COLORS[spaces.length % COLORS.length], updated: Date.now() };
    var next = spaces.concat([s]);
    spacesRef.current = next;
    lastSaveAt.current = Date.now();
    pauseCloudPull(8000, "journal_spaces");
    setSpaces(next);
    freshRef.current = s.id;
    setQuery("");
    setUnlockedId(null);
    setActive(s.id);
    if (isMobile) setMobileNoteOpen(true);
    persistSpaces(next);
    if (noteBlocksRef.current.collapsed && noteBlocksRef.current.collapsed[UNGROUPED_KEY]) {
      toggleNoteBlockCollapse(UNGROUPED_KEY);
    }
  }

  useEffect(function() {
    if (!freshRef.current || freshRef.current !== active || !titleRef.current) return;
    freshRef.current = null;
    titleRef.current.focus();
    titleRef.current.select();
  }, [active, mobileNoteOpen]);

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

  function openNoteMenu(space, x, y, anchor, view) {
    if (!space) return;
    setCatMenu(null);
    var pos = placeFloatingMenu(x, y, 228, 210, anchor || null);
    setMenu({ id: space.id, x: pos.x, y: pos.y, view: view || "root", anchor: anchor || null });
  }

  function categoryName(spaceId) {
    var id = noteBlocks.assign && noteBlocks.assign[spaceId];
    var found = (noteBlocks.blocks || []).find(function(blk) { return blk.id === id; });
    return found ? found.name || "Categoria" : "Sem categoria";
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
            {secret ? <><IconLock />Nota oculta</> : (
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
          <button type="button" className={"nt-chev-btn" + (closed ? "" : " is-open")} aria-expanded={!closed} aria-label={closed ? "Abrir" : "Fechar"} onClick={function() { toggleNoteBlockCollapse(key); }}>
            <RightIcon size={14} />
          </button>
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
              <button type="button" className="ui-x nt-kdot" aria-label="Editar categoria" title="Editar categoria" onClick={function(e) { openCatMenu(opts.block, e); }}>
                <MoreIcon size={15} />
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
      <style>{MODULE_ENTRY_CSS + JR_CSS}</style>
      <header className="nt-head">
        <div className="nt-brand">
          {isMobile && mobileNoteOpen ? (
            <HubBack label="Notas" onClick={function() { setMobileNoteOpen(false); setUnlockedId(null); setGateIntent(""); }} />
          ) : null}
          {isMobile && mobileNoteOpen ? null : <h1 className="mod-h1">Notas</h1>}
        </div>
        {isMobile && mobileNoteOpen ? null : (
          <div className="nt-tools">
            <input className="nt-search page-search" value={query} onChange={function(e) { setQuery(e.target.value); }} placeholder="Procurar" aria-label="Procurar notas" />
            <button type="button" className="is-primary" onClick={createSpace}><PlusIcon size={16} />Nova nota</button>
          </div>
        )}
      </header>

      {sessionWarn ? (
        <p className="nt-warn">{sessionWarn}</p>
      ) : null}

      {!isHydrated ? <PageLoader accent={ACCENT} lines={7} /> : (
        <div className="nt-split">
            {(!isMobile || !mobileNoteOpen) ? (
              <aside className="nt-list" data-scrollable>
                {!spaces.length ? (
                  <p className="nt-empty">Ainda não há notas. Se já as tens noutro dispositivo, espera um momento pela sincronização.</p>
                ) : null}
                {renderCategory(UNGROUPED_KEY, "Sem categoria", noteGroups.ungrouped, { color: UNGROUPED_COLOR })}
                {noteBlocks.blocks.map(function(blk, index) {
                  return renderCategory(blk.id, blk.name || "Categoria", noteGroups.byBlock[blk.id] || [], {
                    color: tint(categoryColor(blk, index)),
                    block: blk,
                    always: true,
                  });
                })}
                {(query || "").trim() && spaces.length && !visibleGroupNotes(spaces).length ? (
                  <p className="nt-empty">Nada encontrado.</p>
                ) : null}
                {catForm && catForm.mode === "new" ? (
                  <div className="nt-addcat">
                    <input
                      autoFocus
                      className="ui-in"
                      value={catForm.name}
                      onChange={function(e) { setCatForm(Object.assign({}, catForm, { name: e.target.value })); }}
                      onKeyDown={function(e) {
                        if (e.key === "Enter") { e.preventDefault(); submitCatForm(); }
                        if (e.key === "Escape") { e.preventDefault(); cancelCatForm(); }
                      }}
                      placeholder="Nome da categoria"
                    />
                    <button type="button" className="ui-line-btn" onClick={submitCatForm}>Criar</button>
                  </div>
                ) : (
                  <button type="button" className="nt-addcat" onClick={addNoteBlock}><PlusIcon size={15} />Nova categoria</button>
                )}
              </aside>
            ) : null}

            {(!isMobile || mobileNoteOpen) ? (
              <section className="nt-editor" data-scrollable>
                {activeLocked ? (
                  <div className="nt-none"><form className="nt-gate" onSubmit={function(e) {
                    e.preventDefault();
                    if (!lockReady) return;
                    if ((gateDraft || "").trim() === notesLock) acceptGate();
                    else setGateError("Palavra-passe errada.");
                  }}>
                    <span className="nt-gate-ic"><IconLock /></span>
                    <h2>Nota oculta</h2>
                    <p className="nt-gate-p">Abre com a palavra-passe que definiste nas definições.</p>
                    <div className="nt-vault-row">
                      <input className="ui-in" type="password" autoComplete="off" autoFocus value={gateDraft} placeholder="Palavra-passe" onChange={function(e) { setGateDraft(e.target.value); if (gateError) setGateError(""); }} />
                      <button type="submit" className="is-primary" disabled={!lockReady}>Abrir</button>
                    </div>
                    {gateError ? <p className="nt-vault-err">{gateError}</p> : null}
                  </form></div>
                ) : !activeSpace ? (
                  <div className="nt-none">Escolhe uma nota ou começa outra.<button type="button" className="ui-line-btn" onClick={createSpace}><PlusIcon size={16} />Nova nota</button></div>
                ) : (
                  <div className="nt-page">
                    <div className="nt-ed-head">
                      <TitleInput key={activeSpace.id + ":" + activeSpace.title} inputRef={titleRef} value={activeSpace.title} onCommit={function(name) { renameSpace(activeSpace, name); }} />
                      <button type="button" className="ui-x" aria-label="Opções da nota" title="Opções da nota" onClick={function(e) {
                        var anchor = rectOf(e.currentTarget);
                        openNoteMenu(activeSpace, anchor.right - 228, anchor.bottom, anchor);
                      }}><MoreIcon size={18} /></button>
                    </div>
                    <button type="button" className="nt-ed-cat" title="Mudar de categoria" onClick={function(e) {
                      var anchor = rectOf(e.currentTarget);
                      openNoteMenu(activeSpace, anchor.left, anchor.bottom, anchor, "move");
                    }}><span className="nt-dot" style={{ background: color }} />{categoryName(activeSpace.id)}</button>
                    <div className="nt-bar" role="toolbar" aria-label="Formatar e inserir">
                      <button type="button" title="Negrito" aria-label="Negrito" onPointerDown={keepSelection} onClick={function() { format("bold"); }}><b>N</b></button>
                      <button type="button" title="Itálico" aria-label="Itálico" onPointerDown={keepSelection} onClick={function() { format("italic"); }}><i>I</i></button>
                      <button type="button" title="Ligação" onPointerDown={keepSelection} onClick={function() { var url = prompt("Link"); if (url) format("createLink", url); }}>Link</button>
                      <i className="nt-sep" aria-hidden="true" />
                      <button type="button" onClick={function() { addBlock("title"); }}><IconTitle />Título</button>
                      <button type="button" onClick={function() { addBlock("text"); }}><IconParagraph />Texto</button>
                      <button type="button" onClick={function() { addBlock("image"); }}><IconImage />Imagem</button>
                      <button type="button" onClick={function() { addBlock("document"); }}><IconDocument />Ficheiro</button>
                      <button type="button" onClick={function() { addBlock("summary"); }}><IconSummary />Resumo</button>
                    </div>
                    {activeBlocks.length === 0 ? (
                      <div className="gn-emptyblocks">Nota vazia. Junta um texto, um título ou um resumo na barra de cima.</div>
                    ) : (
                      <div className="gn-blocks">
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
                  {noteBlocks.blocks.map(function(blk, index) {
                    return (
                      <button key={blk.id} type="button" className={currentCat === blk.id ? "is-on" : ""} onClick={function() { assignNoteToBlock(space.id, blk.id); closeNoteMenu(); }}><span className="nt-dot" style={{ background: tint(categoryColor(blk, index)) }} />{blk.name}</button>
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

/** Não deixa o botão da barra roubar a seleção do texto. */
function keepSelection(e) { if (e.pointerType === "mouse") e.preventDefault(); }

function TitleInput(props) {
  var valueS = useState(props.value);
  return (
    <input
      ref={props.inputRef}
      className="nt-title"
      aria-label="Título da nota"
      placeholder="Sem título"
      value={valueS[0]}
      onChange={function(e) { valueS[1](e.target.value); }}
      onBlur={function() {
        if (valueS[0].trim()) props.onCommit(valueS[0]);
        else valueS[1](props.value);
      }}
      onKeyDown={function(e) { if (e.key === "Enter") e.currentTarget.blur(); }}
    />
  );
}

function BlockActions(props) {
  return (
    <div className="gn-block-acts">
      <button type="button" className="ui-x gn-fold" aria-expanded={!props.collapsed} aria-label={props.collapsed ? "Abrir bloco" : "Recolher bloco"} title={props.collapsed ? "Abrir" : "Recolher"} onClick={props.onToggle}><RightIcon size={15} /></button>
      <button type="button" className="ui-x is-del" aria-label="Eliminar bloco" title="Eliminar" onClick={props.onDelete}><TrashIcon size={15} /></button>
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
    <div ref={shellRef} className={"gn-block gn-summary" + (collapsed ? " is-collapsed" : "") + (full ? " is-full" : "")} style={{ "--nc": color }}>
      <div className="gn-block-head" onClick={onToggleCollapse}>
        <meta.Icon />{meta.label}<span>{stripHtml(b.content || "")}</span>
      </div>
      {full ? null : <BlockActions collapsed={collapsed} onToggle={onToggleCollapse} onDelete={function() { onDelete(b.id); }} />}
      <div className="gn-doctools">
        <div className="gn-docfmt">
          <button type="button" className={"gn-docbtn" + (fmt.bold ? " is-on" : "")} title="Negrito" aria-label="Negrito" aria-pressed={fmt.bold} onPointerDown={holdMouse} onClick={function() { apply("bold"); }}><b>N</b></button>
          <button type="button" className={"gn-docbtn" + (fmt.italic ? " is-on" : "")} title="Itálico" aria-label="Itálico" aria-pressed={fmt.italic} onPointerDown={holdMouse} onClick={function() { apply("italic"); }}><i>I</i></button>
          <button type="button" className={"gn-docbtn" + (fmt.underline ? " is-on" : "")} title="Sublinhado" aria-label="Sublinhado" aria-pressed={fmt.underline} onPointerDown={holdMouse} onClick={function() { apply("underline"); }}><u>S</u></button>
          <span className="gn-docsep" />
          <button type="button" className={"gn-docbtn" + (fmt.block === "h1" ? " is-on" : "")} title="Título" aria-label="Título" aria-pressed={fmt.block === "h1"} onPointerDown={holdMouse} onClick={function() { formatBlock("h1"); }}>H1</button>
          <button type="button" className={"gn-docbtn" + (fmt.block === "h2" ? " is-on" : "")} title="Subtítulo" aria-label="Subtítulo" aria-pressed={fmt.block === "h2"} onPointerDown={holdMouse} onClick={function() { formatBlock("h2"); }}>H2</button>
          <span className="gn-docsep" />
          <button type="button" className={"gn-docbtn" + (fmt.ul ? " is-on" : "")} title="Lista" aria-label="Lista" aria-pressed={fmt.ul} onPointerDown={holdMouse} onClick={function() { apply("insertUnorderedList"); }}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" /></svg></button>
          <button type="button" className={"gn-docbtn" + (fmt.ol ? " is-on" : "")} title="Lista numerada" aria-label="Lista numerada" aria-pressed={fmt.ol} onPointerDown={holdMouse} onClick={function() { apply("insertOrderedList"); }}>1.</button>
          <button type="button" className={"gn-docbtn" + (fmt.block === "blockquote" ? " is-on" : "")} title="Citação" aria-label="Citação" aria-pressed={fmt.block === "blockquote"} onPointerDown={holdMouse} onClick={function() { formatBlock("blockquote"); }}>“ ”</button>
          <button type="button" className="gn-docbtn" title="Ligação" aria-label="Ligação" onPointerDown={holdMouse} onClick={addLink}>Link</button>
          <button type="button" className="gn-docbtn" title="Limpar formatação" aria-label="Limpar formatação" onPointerDown={holdMouse} onClick={clearFmt}>Limpar</button>
        </div>
        <div className="gn-docactions">
          <button type="button" className="gn-docbtn" onClick={function() { syncText(); downloadResumo(latestHtml.current, downloadName); }}>Descarregar</button>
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
    setUploadMsg("A enviar");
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
    <div className={"gn-block" + (props.collapsed ? " is-collapsed" : "")} style={{ "--nc": props.color }}>
      <div className="gn-block-head" onClick={props.onToggleCollapse}>
        <meta.Icon />{meta.label}<span>{b.type === "image" || b.type === "document" ? (b.meta && b.meta.name) || "" : stripHtml(b.content || "")}</span>
      </div>
      <BlockActions collapsed={props.collapsed} onToggle={props.onToggleCollapse} onDelete={function() { props.onDelete(b.id); }} />
      {uploadMsg ? <p className="gn-uploadmsg">{uploadMsg}</p> : null}
      {b.type === "image" ? (
        <div>
          {b.content ? (
            <img src={b.content} alt={(b.meta && b.meta.name) || "Imagem"} className="gn-img" />
          ) : (
            <button type="button" className="gn-upload" onClick={function() { fileRef.current.click(); }}>
              <IconImage />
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
              <span>{(b.meta && b.meta.name) || "Documento"}</span>
            </a>
          ) : (
            <button type="button" className="gn-upload gn-upload--doc" onClick={function() { fileRef.current.click(); }}>
              <IconDocument />
              Escolher ficheiro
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
          data-placeholder={b.type === "title" ? "Título" : "Escreve aqui"}
          className={"gn-ed" + (b.type === "title" ? " gn-ed--title" : " gn-ed--text")}
        />
      )}
    </div>
  );
}
