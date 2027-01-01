/* eslint-disable no-unused-vars, no-empty */
import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import * as synapseStore from "../lib/synapseStore";
import * as taskStore from "../lib/tasksStore";
import * as journalStore from "../lib/journalStore";
import * as attachmentsStore from "../lib/attachmentsStore";
import * as wishlistStore from "../lib/wishlistStore";
import * as financeStore from "../lib/financeStore";
import { DOC_RECENT_CSS } from "../lib/pageMotion";
import { PageLoader } from "../components/PageLoader";
import { tint } from "../lib/theme";
import Segmented from "../components/Segmented";
import { BranchIcon, CheckIcon, CloseIcon, CursorIcon, FileIcon, FitIcon, FolderIcon, HelpIcon, JoinIcon, LinkIcon, MinusIcon, MoreIcon, PaletteIcon, PencilIcon, PlusIcon, SearchIcon, StarIcon, TrashIcon, UploadIcon } from "../components/icons";
import { onSync } from "../lib/syncEvents";

var DOC_ACCEPT = "image/jpeg,image/png,image/jpg,.jpg,.jpeg,.png,.pdf,application/pdf";
var DOC_RECENT_MS = 15 * 60 * 1000;

function isAllowedDocFile(f) {
  if (!f) return false;
  var name = (f.name || "").toLowerCase();
  if (/\.(pdf|jpe?g|png)$/i.test(name)) return true;
  var mime = (f.type || "").toLowerCase();
  return mime === "application/pdf" || /^image\/(jpeg|png|jpg)$/.test(mime);
}

function inferDocFileType(file, uploaded) {
  var name = ((uploaded && uploaded.name) || file.name || "").toLowerCase();
  if (/\.(jpe?g|png)$/i.test(name) || uploaded.type === "image") return "image";
  if (/\.pdf$/i.test(name) || file.type === "application/pdf") return "pdf";
  return "file";
}

function sortDocsRecent(list) {
  return (list || []).slice().sort(function(a, b) { return (b.ts || 0) - (a.ts || 0); });
}

function isDocRecent(f) {
  return !!(f && f.recentUntil && f.recentUntil > Date.now());
}

// ═══════════════════════════════════════════
// SINAPSE'S v2.1 — The Neural Workspace
// ═══════════════════════════════════════════

var ALL_COLORS = ["#E6E6E9","#D2D2D7","#B9B9C0","#A0A0A8","#8A8A92","#6E6E76","#8FB39B","#7E9C8A","#C4A57C","#A98F6D","#C08C8C","#A67878","#8FA8C4","#7A8FA8","#9C93B0","#B0AFA6"];

function pickDifferentColor(parentColor) {
  var filtered = ALL_COLORS.filter(function(c) { return c !== parentColor; });
  return filtered[Math.floor(Math.random() * filtered.length)];
}

var _uid = Date.now();
function uid() { return "n" + (_uid++); }
function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

var SK = "synapse-v6";
async function doSave(d) {
  var payload = JSON.stringify(d);
  try {
    if (window.storage && window.storage.set) {
      await window.storage.set(SK, payload);
      return;
    }
  } catch (e) {}
  try { localStorage.setItem(SK, payload); } catch (e) {}
}
async function doLoad() {
  try {
    if (window.storage && window.storage.get) {
      var r = await window.storage.get(SK);
      if (r && r.value) return JSON.parse(r.value);
    }
  } catch (e) {}
  try {
    var raw = localStorage.getItem(SK);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}

function bez(x1, y1, x2, y2) {
  var dx = x2 - x1, dy = y2 - y1;
  return "M"+x1+","+y1+" C"+(x1+dx*0.4)+","+(y1+dy*0.12)+" "+(x2-dx*0.4)+","+(y2-dy*0.12)+" "+x2+","+y2;
}

function useDevice() {
  var st = useState(window.innerWidth);
  var w = st[0], setW = st[1];
  useEffect(function() {
    function h() { setW(window.innerWidth); }
    window.addEventListener("resize", h);
    return function() { window.removeEventListener("resize", h); };
  }, []);
  if (w < 720) return "mobile";
  if (w < 1200) return "tablet";
  return "desktop";
}

// Word-wrap helper: splits label into lines, never breaking words
function wrapLabel(label, maxCharsPerLine) {
  if (!label) return ["\u2026"];
  var words = label.split(" ");
  var lines = [];
  var current = "";
  for (var i = 0; i < words.length; i++) {
    var word = words[i];
    if (current.length === 0) {
      current = word;
    } else if (current.length + 1 + word.length <= maxCharsPerLine) {
      current = current + " " + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current.length > 0) lines.push(current);
  // Max 3 lines
  if (lines.length > 3) {
    lines = lines.slice(0, 3);
    lines[2] = lines[2].slice(0, maxCharsPerLine - 1) + "\u2026";
  }
  return lines;
}

var SY_CSS = [
  ".sy{position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;background-image:radial-gradient(circle,rgba(255,255,255,.075) 1px,transparent 1.2px);color:var(--text)}",
  ".sy-tools{position:absolute;z-index:20;top:4px;right:28px;display:flex;align-items:center;gap:2px;padding:4px;border:1px solid var(--line-2);border-radius:999px;background:var(--pop);box-shadow:0 8px 24px rgba(0,0,0,.28)}",
  ".sy-tools button{display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;padding:0;border:none;border-radius:999px;background:transparent;color:var(--muted);cursor:pointer}",
  ".sy-tools button:hover{background:var(--hover);color:var(--text)}",
  ".sy-tools button.is-on{background:rgba(215,139,247,.18);color:#dea0fa}",
  ".sy-tools i{width:1px;height:20px;margin:0 4px;background:var(--line-2)}",
  ".sy-tools .sy-pct{width:54px;font-size:13.5px;font-variant-numeric:tabular-nums}",
  ".sy-node{transition:stroke .25s ease,fill-opacity .25s ease}",
  ".sy-name{width:100%;height:100%;padding:0 10px;border:1px solid var(--mc);border-radius:11px;background:#111214;color:var(--text);font-family:var(--font);text-align:center;outline:none}",
  "#root .sy-name{font-size:14px!important}",
  ".sy-hint{position:absolute;z-index:25;left:50%;bottom:22px;transform:translateX(-50%);padding:11px 18px;border:1px solid var(--line-2);border-radius:999px;background:var(--pop);box-shadow:var(--shadow-pop);font-size:14.5px;white-space:nowrap}",
  ".sy-empty{position:absolute;z-index:15;top:46%;left:50%;width:min(360px,86%);transform:translate(-50%,-50%);text-align:center}",
  ".sy-empty h2{font-size:22px;font-weight:400}",
  ".sy-empty p{margin:8px 0 20px;font-size:15px;line-height:1.55;color:var(--muted)}",
  ".sy-help{position:absolute;z-index:22;top:62px;right:28px;width:276px;padding:10px 18px 14px;border:1px solid var(--line-2);border-radius:var(--radius-lg);background:var(--pop);box-shadow:var(--shadow-pop)}",
  ".sy-help div{display:flex;justify-content:space-between;gap:16px;padding:9px 0;border-top:1px solid var(--line);font-size:14px}",
  ".sy-help div:first-child{border-top:none}",
  ".sy-help dt{color:var(--muted)}",
  ".sy-help dd{margin:0}",
  ".sy-fab{position:absolute;z-index:25;right:16px;bottom:16px;display:flex;align-items:center;justify-content:center;width:56px;height:56px;padding:0;border:none;border-radius:20px;background:var(--lime);color:var(--on-lime);box-shadow:0 10px 26px rgba(0,0,0,.4);cursor:pointer;transition:transform var(--dur) var(--ease)}",
  ".sy-fab.is-on{transform:rotate(45deg)}",
  ".sy-dock{position:absolute;z-index:26;left:12px;right:12px;bottom:12px;display:flex;justify-content:space-between;gap:4px;max-width:520px;margin:0 auto;padding:6px;border:1px solid var(--line-2);border-radius:22px;background:var(--pop);box-shadow:var(--shadow-pop)}",
  ".sy-dock button{display:flex;flex:1;flex-direction:column;align-items:center;justify-content:center;gap:5px;min-height:58px;padding:0;border:none;border-radius:16px;background:transparent;color:var(--text);font-size:12.5px;cursor:pointer}",
  ".sy-dock button:active{background:var(--hover)}",
  ".sy-menu{position:fixed;z-index:60;min-width:214px;padding:6px;border:1px solid var(--line-2);border-radius:16px;background:var(--pop);box-shadow:var(--shadow-pop);animation:appearIn var(--dur-fast) var(--ease)}",
  ".sy-menu button,.ui-sheet .sy-mi{display:flex;align-items:center;gap:12px;width:100%;min-height:40px;padding:0 12px;border:none;border-radius:10px;background:transparent;color:var(--text);font-size:14.5px;text-align:left;cursor:pointer}",
  ".ui-sheet .sy-mi{min-height:52px;font-size:16px}",
  ".sy-menu button:hover,.ui-sheet .sy-mi:hover{background:var(--hover)}",
  ".sy-menu button svg,.ui-sheet .sy-mi svg{color:var(--muted)}",
  ".sy-menu button.is-danger,.sy-menu button.is-danger svg,.ui-sheet .sy-mi.is-danger,.ui-sheet .sy-mi.is-danger svg{color:var(--neg)}",
  ".sy-sep{height:1px;margin:5px 8px;background:var(--line)}",
  ".sy-search{align-items:flex-start!important;padding-top:13vh!important}",
  ".sy-search-in{display:flex;align-items:center;gap:12px;padding:6px 12px 6px 20px;color:var(--muted)}",
  ".sy-search-in input{flex:1;min-width:0;height:52px;border:none;background:none;color:var(--text);font-family:var(--font);outline:none}",
  "#root .sy-search-in input{font-size:17px!important}",
  ".sy-results{padding:6px;border-top:1px solid var(--line);overflow:auto}",
  ".sy-results button{display:flex;align-items:center;gap:13px;width:100%;min-height:52px;padding:8px 14px;border:none;border-radius:12px;background:transparent;color:var(--text);font-size:15px;text-align:left;cursor:pointer}",
  ".sy-results button:hover{background:var(--hover)}",
  ".sy-results i{flex-shrink:0;width:11px;height:11px;border-radius:50%}",
  ".sy-results span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".sy-results small{display:block;margin-top:2px;font-size:13px;color:var(--faint);overflow:hidden;text-overflow:ellipsis}",
  ".sy-results p{padding:22px;text-align:center;color:var(--faint);font-size:14.5px}",
  ".sy-panel{width:min(980px,100%)!important;height:min(760px,88vh);max-height:none!important;user-select:text}",
  ".sy-ph{display:flex;align-items:center;gap:14px;padding:20px 18px 14px 24px}",
  ".sy-ph-ic{display:flex;align-items:center;justify-content:center;flex-shrink:0;width:46px;height:46px;border-radius:50%;border:1.5px solid color-mix(in srgb,var(--pc) 65%,transparent);background:color-mix(in srgb,var(--pc) 22%,transparent)}",
  ".sy-ph>div{flex:1;min-width:0}",
  ".sy-ph h2{font-size:22px;font-weight:400;line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".sy-ph p{margin-top:3px;font-size:14px;color:var(--muted)}",
  ".sy-tabs{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 24px 16px}",
  ".sy-tabs .ui-seg{max-width:100%;overflow-x:auto;scrollbar-width:none}",
  ".sy-tabs .ui-seg button{flex-shrink:0}",
  ".sy-find{display:flex;align-items:center;gap:9px;flex:0 1 250px;min-width:0;height:42px;padding:0 14px;border:1px solid var(--line-2);border-radius:999px;color:var(--faint)}",
  ".sy-find input{flex:1;min-width:0;border:none;background:none;color:var(--text);font-family:var(--font);outline:none}",
  "#root .sy-find input{font-size:14.5px}",
  ".sy-pb{flex:1;min-height:0;overflow:auto;padding:4px 24px 26px}",
  ".sy-cols{display:grid;grid-template-columns:1fr 1fr;gap:14px}",
  ".sy-card{min-width:0;padding:18px;border:1px solid var(--line);border-radius:var(--radius-lg);background:var(--card)}",
  ".sy-card.is-wide{grid-column:1/-1}",
  ".sy-card h3,.sy-h3{margin-bottom:12px;font-size:17px;font-weight:400}",
  ".sy-h3{display:flex;align-items:center;gap:10px;margin:24px 0 8px}",
  ".sy-h3 svg{color:var(--muted)}",
  ".sy-h3 span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".sy-acts{display:grid;grid-template-columns:1fr 1fr;gap:9px}",
  ".sy-acts button{display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;gap:18px;min-height:88px;padding:14px;border:1px solid var(--line);border-radius:var(--radius-md);background:var(--inset);color:var(--text);font-size:14.5px;text-align:left;cursor:pointer}",
  ".sy-acts button:hover{border-color:var(--line-2);background:var(--raise)}",
  ".sy-acts svg{color:var(--muted)}",
  ".sy-area{display:block;width:100%;min-height:185px;resize:vertical;line-height:1.65}",
  ".sy-area.is-big{min-height:min(420px,48vh)}",
  "#root .sy-area{padding:14px;font-size:15.5px}",
  ".sy-none{padding:14px 0;color:var(--faint);font-size:14.5px;line-height:1.5}",
  ".sy-drop{display:flex;align-items:center;justify-content:center;gap:14px;width:100%;min-height:96px;margin-bottom:10px;padding:16px;border:1.5px dashed var(--line-2);border-radius:var(--radius-lg);background:transparent;color:var(--text);font-size:15px;text-align:left;cursor:pointer}",
  ".sy-drop small{display:block;margin-top:2px;font-size:13.5px;color:var(--faint)}",
  ".sy-drop svg{color:var(--muted)}",
  ".sy-drop:hover,.sy-drop.is-over{border-color:var(--mc);background:rgba(215,139,247,.07)}",
  ".sy-line{display:flex;align-items:center;gap:12px;min-height:58px;border-top:1px solid var(--line)}",
  ".sy-line:first-child{border-top:none}",
  ".sy-line>a,.sy-line>div{flex:1;min-width:0;color:var(--text);font-size:15px;text-decoration:none}",
  ".sy-line p{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".sy-line a:hover p{text-decoration:underline;text-underline-offset:3px}",
  ".sy-line small{display:block;margin-top:1px;font-size:13px;color:var(--faint);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".sy-line.is-done p{color:var(--faint);text-decoration:line-through}",
  ".sy-th{display:flex;align-items:center;justify-content:center;flex-shrink:0;width:40px;height:40px;border-radius:11px;background:rgba(255,255,255,.06);color:var(--muted);object-fit:cover}",
  ".sy-star.is-on{color:var(--warn)}",
  ".sy-star.is-on svg path{fill:currentColor}",
  ".sy-check{display:flex;align-items:center;justify-content:center;flex-shrink:0;width:22px;height:22px;min-height:0;padding:0;border:1.5px solid rgba(255,255,255,.28);border-radius:50%;background:transparent;color:var(--on-lime);cursor:pointer}",
  ".sy-check.is-on{border-color:var(--lime);background:var(--lime)}",
  ".sy-row{display:flex;align-items:center;gap:9px;flex-wrap:wrap}",
  ".sy-row .ui-in{flex:1;min-width:150px;min-height:42px}",
  ".sy-form{display:grid;gap:9px;margin:0 0 14px;padding:16px;border:1px solid var(--line-2);border-radius:var(--radius-lg)}",
  ".sy-status{margin:0 24px 12px;font-size:14px;color:var(--muted)}",
  "@media(max-width:1199px){.sy-tools{right:16px}.sy-help{right:16px}.sy-check{width:26px;height:26px}}",
  "@media(max-width:719px){.sy-tools{top:0;left:16px;right:16px;justify-content:space-between}.sy-tools button{width:42px;height:42px}.sy-help{left:16px;width:auto}.sy-panel{width:100%!important;height:calc(100dvh - 24px)}.sy-ph{padding:16px 12px 12px 18px}.sy-ph h2{font-size:20px}.sy-tabs{flex-direction:column;align-items:stretch;padding:0 16px 12px}.sy-tabs .ui-seg button{flex:1 0 auto;padding:0 12px}.sy-find{flex:0 0 44px}.sy-pb{padding:2px 16px 24px}.sy-cols{grid-template-columns:minmax(0,1fr)}.sy-status{margin:0 18px 12px}}",
].join("");

// ═══ Connection Line ═══
function ConnLine(props) {
  var path = bez(props.x1, props.y1, props.x2, props.y2);
  return (
    <g>
      <path d={path} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5"/>
      <path d={path} fill="none" stroke="transparent" strokeWidth="22" style={{cursor:"pointer"}} onContextMenu={props.onCtx}/>
    </g>
  );
}

// ═══ Node Circle ═══
function NodeCircle(props) {
  var node = props.node, isSel = props.isSel, isConn = props.isConn;
  var editing = props.editId === node.id;
  var mobile = !!props.mobile;

  var r = node.isChild ? 36 : 48;
  var c = tint(node.color);
  var iref = useRef(null);
  var labS = useState(node.label); var lab = labS[0], setLab = labS[1];
  var lpRef = useRef(null);
  var movedRef = useRef(false);
  var fc = (node.files ? node.files.length : 0) + (node.links ? node.links.length : 0);

  var lines = wrapLabel(node.label, node.isChild ? 9 : 12);
  var longest = Math.max.apply(null, lines.map(function(l) { return l.length; }));
  var size = clamp((r * 2 - 14) / (longest * 0.54), 9, node.isChild ? 12.5 : 14.5);
  var lineH = size * 1.2;

  useEffect(function() { setLab(node.label); }, [node.label]);
  useEffect(function() { if (editing && iref.current) { iref.current.focus(); iref.current.select(); } }, [editing]);

  return (
    <g style={{cursor: editing ? "text" : "grab"}}
      onPointerDown={function(e) {
        if (editing) return;
        movedRef.current = false;
        if (e.pointerType === "touch" && !mobile) {
          lpRef.current = setTimeout(function() {
            if (!movedRef.current) props.onCtx({preventDefault:function(){},stopPropagation:function(){},clientX:e.clientX,clientY:e.clientY}, node.id);
          }, 550);
        }
        props.onPD(e, node.id);
      }}
      onPointerMove={function() { movedRef.current = true; if (lpRef.current) clearTimeout(lpRef.current); }}
      onPointerUp={function(e) { if (lpRef.current) clearTimeout(lpRef.current); if (!movedRef.current && !editing) props.onTap(e, node.id); }}
      onContextMenu={function(e) { props.onCtx(e, node.id); }}
    >
      {(isSel || isConn) && (
        <circle cx={node.x} cy={node.y} r={r+6} fill="none" stroke={c} strokeOpacity={isConn ? 1 : 0.45} strokeWidth="1.5" strokeDasharray={isConn?"6 5":undefined}>
          {isConn && <animate attributeName="stroke-dashoffset" from="0" to="-22" dur="1s" repeatCount="indefinite"/>}
        </circle>
      )}
      <circle cx={node.x} cy={node.y} r={r} fill="#191A1D"/>
      <circle className="sy-node" cx={node.x} cy={node.y} r={r} fill={c} fillOpacity={isSel ? 0.3 : 0.2} stroke={c} strokeOpacity={isSel ? 1 : 0.6} strokeWidth="1.5"/>
      {editing ? (
        <foreignObject x={node.x-80} y={node.y-20} width={160} height={40}>
          <input ref={iref} className="sy-name" value={lab} aria-label="Nome do nó" onChange={function(e){setLab(e.target.value);}}
            onBlur={function(){props.onCommit(node.id,lab);}}
            onKeyDown={function(e){if(e.key==="Enter")props.onCommit(node.id,lab);if(e.key==="Escape")props.onCommit(node.id,node.label);}}/>
        </foreignObject>
      ) : (
        <text textAnchor="middle" fill="#F3F3F5" fontSize={size} fontFamily="var(--font)" fontWeight="450" style={{pointerEvents:"none",userSelect:"none"}}>
          {lines.map(function(line, i) {
            return <tspan key={i} x={node.x} y={node.y + size * 0.35 + (i - (lines.length - 1) / 2) * lineH}>{line}</tspan>;
          })}
        </text>
      )}
      {fc > 0 && (
        <g style={{pointerEvents:"none"}}>
          <circle cx={node.x+r*0.72} cy={node.y-r*0.72} r={11} fill="#F3F3F5" stroke="#111214" strokeWidth="3"/>
          <text x={node.x+r*0.72} y={node.y-r*0.72+0.5} textAnchor="middle" dominantBaseline="central" fill="#111214" fontSize="11" fontFamily="var(--font)" fontWeight="550">{fc}</text>
        </g>
      )}
      {node.notes && node.notes.length > 0 && <circle cx={node.x-r*0.72} cy={node.y-r*0.72} r={6} fill={c} stroke="#111214" strokeWidth="3"/>}
      {props.hasHid && (
        <g style={{pointerEvents:"none"}}>
          <circle cx={node.x} cy={node.y+r} r={11} fill="#2A2B30" stroke="#111214" strokeWidth="3"/>
          <path d={"M"+(node.x-4)+" "+(node.y+r)+"h8M"+node.x+" "+(node.y+r-4)+"v8"} stroke="#F3F3F5" strokeWidth="1.6" strokeLinecap="round"/>
        </g>
      )}
    </g>
  );
}

function ToolBtn(props) {
  return <button type="button" className={(props.active ? "is-on" : "") + (props.className ? " " + props.className : "")} title={props.title} aria-label={props.title} aria-pressed={props.active} onClick={props.onClick}>{props.children}</button>;
}

// ═══ Context Menu ═══
function CtxMenu(props) {
  var ref = useRef(null);
  var pS = useState({x:props.x,y:props.y}); var pos = pS[0], setPos = pS[1];
  useEffect(function() {
    if (!ref.current) return;
    var r = ref.current.getBoundingClientRect();
    setPos({x:clamp(props.x,8,window.innerWidth-r.width-8),y:clamp(props.y,8,window.innerHeight-r.height-8)});
  }, [props.x, props.y]);

  var items = props.items.map(function(it, i) {
    if (it.sep) return <div key={i} className="sy-sep"/>;
    return <button key={i} type="button" className={"sy-mi" + (it.danger ? " is-danger" : "")} onClick={function(){it.action();props.onClose();}}>{it.icon}{it.label}</button>;
  });
  function block(e) { e.preventDefault(); props.onClose(); }

  if (props.mobile) return (
    <div className="ui-sheet-bg" data-no-canvas-zoom onClick={props.onClose} onContextMenu={block}>
      <div className="ui-sheet" onClick={function(e){e.stopPropagation();}}><div className="ui-sheet-body" style={{paddingTop:12}}>{items}</div></div>
    </div>
  );
  return (
    <>
      <div style={{position:"fixed",inset:0,zIndex:55}} onClick={props.onClose} onContextMenu={block}/>
      <div ref={ref} className="sy-menu" data-no-canvas-zoom style={{left:pos.x,top:pos.y}} onContextMenu={function(e){e.preventDefault();}}>{items}</div>
    </>
  );
}

// ═══ Search Bar ═══
function SearchBar(props) {
  var qS = useState(""); var q = qS[0], setQ = qS[1];
  var ref = useRef(null);
  useEffect(function() { if (ref.current) ref.current.focus(); }, []);

  var results = useMemo(function() {
    var lq = q.trim().toLowerCase();
    return props.nodes.filter(function(n) {
      return !lq || (n.label && n.label.toLowerCase().indexOf(lq) >= 0) || (n.notes && n.notes.toLowerCase().indexOf(lq) >= 0);
    }).slice(0, 8);
  }, [q, props.nodes]);

  function pick(id) { props.onSelect(id); props.onClose(); }

  return (
    <div className="ui-sheet-bg sy-search" onClick={props.onClose} data-no-canvas-zoom>
      <div className="ui-sheet" role="dialog" aria-label="Procurar no mapa" onClick={function(e){e.stopPropagation();}}>
        <div className="sy-search-in">
          <SearchIcon size={19}/>
          <input ref={ref} value={q} onChange={function(e){setQ(e.target.value);}} onKeyDown={function(e){if(e.key==="Enter"&&results[0])pick(results[0].id);}} placeholder="Procurar no mapa" aria-label="Procurar no mapa"/>
          <button type="button" className="ui-x" aria-label="Fechar" onClick={props.onClose}><CloseIcon size={18}/></button>
        </div>
        <div className="sy-results" data-scrollable>
          {results.map(function(n) {
            return (
              <button key={n.id} type="button" onClick={function(){pick(n.id);}}>
                <i style={{background:tint(n.color)}}/>
                <span>{n.label||"Sem nome"}{n.notes ? <small>{n.notes.slice(0,80)}</small> : null}</span>
              </button>
            );
          })}
          {results.length === 0 ? <p>{q ? "Nenhum nó com esse nome." : "O mapa ainda está vazio."}</p> : null}
        </div>
      </div>
    </div>
  );
}

// ═══ Knowledge Pop-up ═══
function DocPanel(props) {
  var node = props.node, device = props.device;
  var tS = useState("home"); var tab = tS[0], setTab = tS[1];
  var fileRef = useRef(null);
  var uploadFolderRef = useRef(null);
  var nlS = useState(""); var newLink = nlS[0], setNewLink = nlS[1];
  var nltS = useState(""); var nlt = nltS[0], setNlt = nltS[1];
  var alS = useState(false); var addingLink = alS[0], setAddingLink = alS[1];
  var nfS = useState(""); var newFolder = nfS[0], setNewFolder = nfS[1];
  var afS = useState(false); var addingFolder = afS[0], setAddingFolder = afS[1];
  var qS = useState(""); var q = qS[0], setQ = qS[1];
  var taskS = useState([]); var tasks = taskS[0], setTasks = taskS[1];
  var ntS = useState(""); var newTask = ntS[0], setNewTask = ntS[1];
  var jsS = useState([]); var journalSpaces = jsS[0], setJournalSpaces = jsS[1];
  var jselS = useState(""); var journalSpaceId = jselS[0], setJournalSpaceId = jselS[1];
  var jstS = useState(""); var journalStatus = jstS[0], setJournalStatus = jstS[1];
  var upS = useState(""); var uploadStatus = upS[0], setUploadStatus = upS[1];
  var dragS = useState(false); var dragOver = dragS[0], setDragOver = dragS[1];
  var wlS = useState([]); var wishlistItems = wlS[0], setWishlistItems = wlS[1];
  var exS = useState([]); var expenseItems = exS[0], setExpenseItems = exS[1];

  var files = node.files || [], links = node.links || [], folders = node.folders || [], pinned = node.pinned || [], notes = node.notes || "";
  var linkedWishlist = node.linkedWishlist || [];
  var linkedExpenses = node.linkedExpenses || [];
  var isMobile = device === "mobile";
  function sync(patch) { props.onUpdate(Object.assign({}, node, patch)); }

  useEffect(function() {
    taskStore.loadTasks().then(setTasks);
    journalStore.loadSpaces().then(function(list) {
      setJournalSpaces(list);
      if (list[0]) setJournalSpaceId(list[0].id);
    });
    wishlistStore.loadItems().then(setWishlistItems);
    financeStore.loadExpenses().then(setExpenseItems);
  }, [node.id]);

  function linkWishlist(item) {
    if (linkedWishlist.find(function(x) { return x.id === item.id; })) return;
    sync({ linkedWishlist: linkedWishlist.concat([{ id: item.id, title: item.title }]) });
  }
  function linkExpense(item) {
    if (linkedExpenses.find(function(x) { return x.id === item.id; })) return;
    sync({ linkedExpenses: linkedExpenses.concat([{ id: item.id, title: item.title, amount: item.amount }]) });
  }
  function unlinkWishlist(id) { sync({ linkedWishlist: linkedWishlist.filter(function(x) { return x.id !== id; }) }); }
  function unlinkExpense(id) { sync({ linkedExpenses: linkedExpenses.filter(function(x) { return x.id !== id; }) }); }

  function onDragOverZone(e) { e.preventDefault(); setDragOver(true); }
  function onDragLeaveZone() { setDragOver(false); }
  function onDropZone(e) {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length) addFile({ target: { files: e.dataTransfer.files, value: "" } });
  }

  function pickFiles(folderId) {
    uploadFolderRef.current = folderId || null;
    if (fileRef.current) fileRef.current.click();
  }

  async function addFile(e) {
    var fl = e.target.files;
    if (!fl || !fl.length) return;
    e.target.value = "";
    var folderId = uploadFolderRef.current;
    var valid = [];
    var invalid = [];
    Array.from(fl).forEach(function(f) {
      if (isAllowedDocFile(f)) valid.push(f);
      else invalid.push(f);
    });
    if (invalid.length) {
      setUploadStatus("Formato inválido (usa PDF, JPG ou PNG): " + invalid.map(function(f) { return f.name; }).join(", "));
      setTimeout(function() { setUploadStatus(""); }, 4000);
    }
    if (!valid.length) return;
    setUploadStatus("A enviar " + valid.length + " ficheiro" + (valid.length > 1 ? "s" : ""));
    var ownerId = (props.projectId || "local") + ":" + node.id;
    var now = Date.now();
    var uploaded = await Promise.all(valid.map(function(f) {
      return attachmentsStore.uploadAttachment(f, "synapse_node", ownerId, { project_id: props.projectId, node_id: node.id, folder_id: folderId || null });
    }));
    var failed = uploaded.filter(function(f) { return f.uploadError && !f.url && !f.data; });
    if (failed.length) {
      setUploadStatus("Erro: " + (failed[0].uploadError || "upload falhou"));
      return;
    }
    var localOnly = uploaded.some(function(f) { return f.localOnly; });
    setUploadStatus(localOnly ? "Guardado só neste aparelho. Entra na conta para sincronizar." : "Ficheiros guardados");
    setTimeout(function() { setUploadStatus(""); }, 2800);
    var added = uploaded.map(function(f, i) {
      return Object.assign({}, attachmentsStore.stripFileForSave(f), {
        folderId: folderId || null,
        data: f.localOnly ? (f.data || f.url) : undefined,
        ts: now + i,
        recentUntil: now + DOC_RECENT_MS,
        type: inferDocFileType(valid[i], f),
        mime_type: valid[i].type || "",
      });
    });
    sync({ files: sortDocsRecent(added.concat(files)) });
  }
  function rmFile(fid) {
    var file = files.find(function(f){return f.id===fid;});
    attachmentsStore.deleteAttachment(file);
    sync({files:files.filter(function(f){return f.id!==fid;}),pinned:pinned.filter(function(p){return p.id!==fid;})});
  }
  function togglePin(item) {
    var ex = pinned.find(function(p){return p.id===item.id;});
    sync({pinned: ex ? pinned.filter(function(p){return p.id!==item.id;}) : pinned.concat([{id:item.id,type:item.type||"file",name:item.name||item.title}])});
  }
  function addLinkFn() {
    if (!newLink.trim()) return;
    sync({links:links.concat([{id:uid(),url:newLink.trim(),title:nlt.trim()||newLink.trim(),ts:Date.now()}])});
    setNewLink("");setNlt("");setAddingLink(false);
  }
  function rmLink(lid) { sync({links:links.filter(function(l){return l.id!==lid;}),pinned:pinned.filter(function(p){return p.id!==lid;})}); }
  function addFolderFn() {
    if (!newFolder.trim()) return;
    sync({folders:folders.concat([{id:uid(),name:newFolder.trim()}])});
    setNewFolder("");setAddingFolder(false);
  }
  function rmFolder(fid) {
    files.filter(function(f){return f.folderId===fid;}).forEach(function(f){attachmentsStore.deleteAttachment(f);});
    sync({folders:folders.filter(function(f){return f.id!==fid;}),files:files.filter(function(f){return f.folderId!==fid;})});
  }
  async function addNodeTask() {
    if (!newTask.trim()) return;
    var next = await taskStore.createLinkedTask(tasks, {
      title: newTask.trim(),
      notes: "Criada na sinapse: " + (node.label || "Sem nome"),
      column: "inbox",
      source_type: "synapse",
      source_id: node.id + "-" + Date.now(),
      synapse_project_id: props.projectId,
      synapse_node_id: node.id,
    });
    setTasks(next);
    setNewTask("");
  }
  async function toggleNodeTask(tid) {
    var next = tasks.map(function(t){return t.id===tid?Object.assign({},t,{column:t.column==="done"?"inbox":"done"}):t;});
    setTasks(next);
    await taskStore.saveTasks(next);
  }
  async function sendNoteToJournal() {
    if (!notes.trim()) return;
    var target = journalSpaceId || (journalSpaces[0] && journalSpaces[0].id);
    if (!target) return;
    setJournalStatus("A enviar");
    await journalStore.appendBlock(target, "text", notes.trim().replace(/\n/g, "<br>"), {
      source_type: "synapse",
      source_id: node.id,
      synapse_project_id: props.projectId,
      synapse_node_id: node.id,
      synapse_label: node.label || "Sem nome",
      created_from: "quick_note",
    });
    setJournalStatus("Enviado");
    setTimeout(function(){ setJournalStatus(""); }, 2200);
  }

  var lq = q.trim().toLowerCase();
  var visibleFiles = files.filter(function(f){ return !lq || f.name.toLowerCase().indexOf(lq)>=0; });
  var visibleLinks = links.filter(function(l){ return !lq || (l.title||"").toLowerCase().indexOf(lq)>=0 || (l.url||"").toLowerCase().indexOf(lq)>=0; });
  var unfiledFiles = sortDocsRecent(visibleFiles.filter(function(f){return !f.folderId;}));
  var quick = pinned.map(function(p) {
    return files.find(function(f){return f.id===p.id;}) || links.find(function(l){return l.id===p.id;}) || null;
  }).filter(Boolean);
  var nodeTasks = tasks.filter(function(t){return t.synapse_node_id===node.id;});

  function starBtn(item, on) {
    return <button type="button" className={"ui-x sy-star" + (on ? " is-on" : "")} aria-pressed={!!on} title="Favorito" aria-label={"Favorito " + item.name} onClick={function(){togglePin(item);}}><StarIcon size={17}/></button>;
  }
  function fileRow(f) {
    var isPinned = pinned.find(function(p){return p.id===f.id;});
    var kind = f.type === "image" ? "Imagem" : f.type === "pdf" ? "PDF" : "Documento";
    var when = f.ts ? new Date(f.ts).toLocaleString("pt-PT", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "";
    return (
      <div key={f.id} className={"sy-line" + (isDocRecent(f) ? " doc-recent-row" : "")}>
        {f.type==="image" ? <img className="sy-th" src={f.url||f.data} alt=""/> : <span className="sy-th"><FileIcon size={19}/></span>}
        <a href={f.url||f.data} target="_blank" rel="noopener noreferrer" download={f.name}><p>{f.name}</p><small>{kind}{when ? ", " + when : ""}</small></a>
        {isDocRecent(f) && !isMobile ? <span className="ui-pill is-lime">Novo</span> : null}
        {starBtn(f, isPinned)}
        <button type="button" className="ui-x is-del" aria-label={"Apagar " + f.name} title="Apagar" onClick={function(){rmFile(f.id);}}><TrashIcon size={16}/></button>
      </div>
    );
  }
  function linkRow(l) {
    var isPinned = pinned.find(function(p){return p.id===l.id;});
    return (
      <div key={l.id} className="sy-line">
        <span className="sy-th"><LinkIcon size={19}/></span>
        <a href={l.url} target="_blank" rel="noopener noreferrer"><p>{l.title}</p><small>{l.url}</small></a>
        {starBtn({id:l.id,type:"link",name:l.title}, isPinned)}
        <button type="button" className="ui-x is-del" aria-label={"Apagar " + l.title} title="Apagar" onClick={function(){rmLink(l.id);}}><TrashIcon size={16}/></button>
      </div>
    );
  }
  function linkedRow(key, label, sub, onRemove) {
    return <div key={key} className="sy-line"><div><p>{label}</p><small>{sub}</small></div><button type="button" className="ui-x" aria-label={"Desligar " + label} onClick={onRemove}><CloseIcon size={16}/></button></div>;
  }

  var c = tint(node.color);
  return (
    <div className="ui-sheet-bg" data-no-canvas-zoom onClick={props.onClose}>
      <div className="ui-sheet sy-panel" role="dialog" aria-modal="true" aria-label={node.label||"Sem nome"} style={{"--pc":c}} onClick={function(e){e.stopPropagation();}}>
        <header className="sy-ph">
          <span className="sy-ph-ic" aria-hidden="true"/>
          <div>
            <h2>{node.label||"Sem nome"}</h2>
            <p>{files.length} ficheiro{files.length!==1?"s":""} e {links.length} link{links.length!==1?"s":""}</p>
          </div>
          <button type="button" className="ui-x" aria-label="Fechar" onClick={props.onClose}><CloseIcon size={19}/></button>
        </header>
        <div className="sy-tabs">
          <Segmented label="Secções do nó" value={tab} onChange={setTab} options={[{id:"home",label:"Resumo"},{id:"files",label:"Ficheiros"},{id:"links",label:"Links"},{id:"tasks",label:"Tarefas"},{id:"notes",label:"Notas"}]}/>
          {tab==="files"||tab==="links" ? <label className="sy-find"><SearchIcon size={16}/><input value={q} onChange={function(e){setQ(e.target.value);}} placeholder="Procurar" aria-label="Procurar ficheiros e links"/></label> : null}
        </div>
        {uploadStatus ? <p className="sy-status" role="status">{uploadStatus}</p> : null}

        <div className="sy-pb" data-scrollable>
          {tab==="home" && (
            <div className="sy-cols">
              <section className="sy-card">
                <h3>Juntar</h3>
                <div className="sy-acts">
                  <button type="button" onClick={function(){pickFiles(null);}}><UploadIcon size={19}/>Ficheiros</button>
                  <button type="button" onClick={function(){setTab("links");setAddingLink(true);}}><LinkIcon size={19}/>Link</button>
                  <button type="button" onClick={function(){setTab("tasks");}}><CheckIcon size={19}/>Tarefa</button>
                  <button type="button" onClick={function(){setTab("files");setAddingFolder(true);}}><FolderIcon size={19}/>Pasta</button>
                </div>
              </section>
              <section className="sy-card">
                <h3>Nota</h3>
                <textarea className="ui-in sy-area" value={notes} onChange={function(e){sync({notes:e.target.value});}} placeholder="Ideias, contexto, próximos passos" aria-label="Nota"/>
              </section>
              <section className="sy-card">
                <h3>Favoritos</h3>
                {quick.length===0 ? <p className="sy-none">Marca um ficheiro ou link com a estrela para o teres aqui à mão.</p> : <div>{quick.map(function(it){return it.name?fileRow(it):linkRow(it);})}</div>}
              </section>
              <section className="sy-card">
                <h3>Ligado a</h3>
                <div>
                  {linkedWishlist.map(function(l) { return linkedRow("wl-"+l.id, l.title, "Wishlist", function(){unlinkWishlist(l.id);}); })}
                  {linkedExpenses.map(function(l) { return linkedRow("ex-"+l.id, l.title, "Gasto" + (l.amount!=null ? " de " + Number(l.amount).toLocaleString("pt-PT",{minimumFractionDigits:2,maximumFractionDigits:2}) + " €" : ""), function(){unlinkExpense(l.id);}); })}
                </div>
                <div className="sy-row" style={{marginTop:linkedWishlist.length||linkedExpenses.length?12:0}}>
                  <select className="ui-in" value="" aria-label="Ligar a um item da wishlist" onChange={function(e){var it=wishlistItems.find(function(x){return x.id===e.target.value;}); if(it) linkWishlist(it);}}>
                    <option value="">Item da wishlist</option>
                    {wishlistItems.filter(function(i){return !i.purchased;}).map(function(i){return <option key={i.id} value={i.id}>{i.title}</option>;})}
                  </select>
                  <select className="ui-in" value="" aria-label="Ligar a um gasto" onChange={function(e){var it=expenseItems.find(function(x){return x.id===e.target.value;}); if(it) linkExpense(it);}}>
                    <option value="">Gasto</option>
                    {expenseItems.slice(0,40).map(function(i){return <option key={i.id} value={i.id}>{i.title}</option>;})}
                  </select>
                </div>
              </section>
            </div>
          )}
          {tab==="files" && (
            <>
              <button type="button" className={"sy-drop" + (dragOver ? " is-over" : "")} onDragOver={onDragOverZone} onDragLeave={onDragLeaveZone} onDrop={onDropZone} onClick={function(){pickFiles(null);}}>
                <UploadIcon size={22}/><span>{isMobile ? "Escolher ficheiros" : "Arrasta ficheiros para aqui ou clica para escolher"}<small>PDF, JPG ou PNG</small></span>
              </button>
              {unfiledFiles.length ? <div>{unfiledFiles.map(fileRow)}</div> : <p className="sy-none">{lq ? "Nenhum ficheiro com esse nome." : "Ainda sem ficheiros soltos."}</p>}
              {folders.map(function(folder){
                var ff = sortDocsRecent(visibleFiles.filter(function(f){return f.folderId===folder.id;}));
                return (
                  <section key={folder.id}>
                    <h3 className="sy-h3"><FolderIcon size={19}/><span>{folder.name}</span>
                      <button type="button" className="ui-x" title="Juntar ficheiro" aria-label={"Juntar ficheiro a " + folder.name} onClick={function(){pickFiles(folder.id);}}><PlusIcon size={17}/></button>
                      <button type="button" className="ui-x is-del" title="Apagar pasta" aria-label={"Apagar pasta " + folder.name} onClick={function(){rmFolder(folder.id);}}><TrashIcon size={16}/></button>
                    </h3>
                    {ff.length ? <div>{ff.map(fileRow)}</div> : <p className="sy-none">Pasta vazia.</p>}
                  </section>
                );
              })}
              <div className="sy-row" style={{marginTop:18}}>
                {addingFolder ? (
                  <>
                    <input className="ui-in" value={newFolder} onChange={function(e){setNewFolder(e.target.value);}} placeholder="Nome da pasta" aria-label="Nome da pasta" autoFocus onKeyDown={function(e){if(e.key==="Enter")addFolderFn();}}/>
                    <button type="button" className="ui-line-btn" onClick={function(){setAddingFolder(false);setNewFolder("");}}>Cancelar</button>
                    <button type="button" className="is-primary" disabled={!newFolder.trim()} onClick={addFolderFn}>Criar</button>
                  </>
                ) : <button type="button" className="ui-line-btn" onClick={function(){setAddingFolder(true);}}><FolderIcon size={16}/>Nova pasta</button>}
              </div>
            </>
          )}
          {tab==="links" && (
            <>
              {addingLink ? (
                <div className="sy-form">
                  <input className="ui-in" value={newLink} onChange={function(e){setNewLink(e.target.value);}} placeholder="https://" aria-label="Endereço" autoFocus onKeyDown={function(e){if(e.key==="Enter")addLinkFn();}}/>
                  <input className="ui-in" value={nlt} onChange={function(e){setNlt(e.target.value);}} placeholder="Título, se quiseres" aria-label="Título" onKeyDown={function(e){if(e.key==="Enter")addLinkFn();}}/>
                  <div className="sy-row" style={{justifyContent:"flex-end"}}>
                    <button type="button" className="ui-line-btn" onClick={function(){setAddingLink(false);setNewLink("");setNlt("");}}>Cancelar</button>
                    <button type="button" className="is-primary" disabled={!newLink.trim()} onClick={addLinkFn}>Guardar</button>
                  </div>
                </div>
              ) : null}
              {visibleLinks.length ? <div>{visibleLinks.map(linkRow)}</div> : <p className="sy-none">{lq ? "Nenhum link com esse nome." : "Guarda aqui pesquisas e páginas que queiras voltar a abrir."}</p>}
              {addingLink ? null : <div className="sy-row" style={{marginTop:14}}><button type="button" className="ui-line-btn" onClick={function(){setAddingLink(true);}}><PlusIcon size={16}/>Novo link</button></div>}
            </>
          )}
          {tab==="tasks" && (
            <>
              <div className="sy-row">
                <input className="ui-in" value={newTask} onChange={function(e){setNewTask(e.target.value);}} onKeyDown={function(e){if(e.key==="Enter")addNodeTask();}} placeholder="Nova tarefa" aria-label="Nova tarefa"/>
                <button type="button" className="is-primary" disabled={!newTask.trim()} onClick={addNodeTask}>Juntar</button>
              </div>
              {nodeTasks.length ? (
                <div style={{marginTop:8}}>
                  {nodeTasks.map(function(t){
                    var done = t.column==="done";
                    return (
                      <div key={t.id} className={"sy-line" + (done ? " is-done" : "")}>
                        <button type="button" className={"sy-check" + (done ? " is-on" : "")} aria-pressed={done} aria-label={(done ? "Reabrir " : "Concluir ") + t.title} onClick={function(){toggleNodeTask(t.id);}}>{done ? <CheckIcon size={13}/> : null}</button>
                        <div><p>{t.title}</p></div>
                      </div>
                    );
                  })}
                </div>
              ) : <p className="sy-none">As tarefas que criares aqui aparecem também na página Tarefas.</p>}
            </>
          )}
          {tab==="notes" && (
            <>
              <textarea className="ui-in sy-area is-big" value={notes} onChange={function(e){sync({notes:e.target.value});}} placeholder="Escreve à vontade" aria-label="Notas"/>
              <div className="sy-row" style={{marginTop:12}}>
                <select className="ui-in" style={{maxWidth:260}} value={journalSpaceId} aria-label="Nota de destino" onChange={function(e){setJournalSpaceId(e.target.value);}}>
                  {journalSpaces.map(function(s){return <option key={s.id} value={s.id}>{s.title}</option>;})}
                </select>
                <button type="button" className="ui-line-btn" onClick={sendNoteToJournal} disabled={!notes.trim() || !journalSpaceId}>Enviar para as Notas</button>
                {journalStatus ? <span className="ui-pill is-pos">{journalStatus}</span> : null}
              </div>
            </>
          )}
        </div>
        <input ref={fileRef} type="file" multiple accept={DOC_ACCEPT} style={{display:"none"}} onChange={addFile}/>
      </div>
      <style>{DOC_RECENT_CSS}</style>
    </div>
  );
}

// ══════════════════════════════════════════════
// MAIN
// ══════════════════════════════════════════════
export default function Synapse(props) {
  var routeProjectId = props && props.projectId;
  var device = useDevice();
  var isMob = device==="mobile", isTab = device==="tablet";
  var touchUI = isMob || isTab;
  var svgRef = useRef(null);
  var workspaceRef = useRef(null);
  var nS = useState([]); var nodes = nS[0], setNodes = nS[1];
  var cS = useState([]); var conns = cS[0], setConns = cS[1];
  var selS = useState(null); var sel = selS[0], setSel = selS[1];
  var cfS = useState(null); var connFrom = cfS[0], setConnFrom = cfS[1];
  var panS = useState({x:0,y:0}); var pan = panS[0], setPan = panS[1];
  var zS = useState(1); var zoom = zS[0], setZoom = zS[1];
  var dS = useState(null); var drag = dS[0], setDrag = dS[1];
  var ipS = useState(false); var isPanning = ipS[0], setIsPanning = ipS[1];
  var eS = useState(null); var editId = eS[0], setEditId = eS[1];
  var dnS = useState(null); var docNode = dnS[0], setDocNode = dnS[1];
  var colS = useState(new Set()); var collapsed = colS[0], setCollapsed = colS[1];
  var ctxS = useState(null); var ctx = ctxS[0], setCtx = ctxS[1];
  var tlS = useState("select"); var tool = tlS[0], setTool = tlS[1];
  var hlS = useState(false); var help = hlS[0], setHelp = hlS[1];
  var ldS = useState(false); var loaded = ldS[0], setLoaded = ldS[1];
  var srS = useState(false); var search = srS[0], setSearch = srS[1];
  var mpS = useState({x:0,y:0}); var mousePos = mpS[0], setMousePos = mpS[1];
  var plS = useState(false); var placing = plS[0], setPlacing = plS[1];
  var prS = useState([]); var projects = prS[0], setProjects = prS[1];
  var apS = useState(null); var activeProject = apS[0], setActiveProject = apS[1];
  var dragOff = useRef({x:0,y:0});
  var panStart = useRef({x:0,y:0});
  var didDrag = useRef(false);
  var lastTap = useRef({});
  var tapTimers = useRef({});
  var saveTimer = useRef(null);
  var touchRef = useRef({fingers:0});
  var hydratingRef = useRef(false);
  var needFit = useRef(false);
  var lastSavedKey = useRef("");
  var lastLocalEdit = useRef(0);

  useEffect(function() {
    function h(e) { if (svgRef.current && svgRef.current.contains(e.target)) e.preventDefault(); }
    document.addEventListener("contextmenu", h);
    return function() { document.removeEventListener("contextmenu", h); };
  }, []);

  useEffect(function() {
    synapseStore.loadProjects().then(function(list) {
      if (list.length) { setProjects(list); setLoaded(true); return; }
      doLoad().then(function(old) {
        var p = synapseStore.newProject("Principal");
        setProjects([p]);
        synapseStore.saveProjects([p]);
        if (old && old.nodes && old.nodes.length) synapseStore.saveProjectData(p.id, old);
        setLoaded(true);
      });
    });
  }, []);

  useEffect(function() {
    if (!routeProjectId || !projects.length) return;
    var match = projects.find(function(p) { return p.id === routeProjectId; });
    if (match) setActiveProject(match);
  }, [routeProjectId, projects]);

  var refreshProjectData = useCallback(function(silent) {
    if (!activeProject) return Promise.resolve();
    if (!silent) setLoaded(false);
    hydratingRef.current = true;
    return synapseStore.loadProjectData(activeProject.id).then(function(d) {
      var nextNodes = d.nodes || [];
      var nextConns = d.conns || [];
      var nextCollapsed = d.collapsed || activeProject.collapsed || [];
      lastSavedKey.current = JSON.stringify({nodes:nextNodes,conns:nextConns,collapsed:nextCollapsed});
      setNodes(nextNodes);
      setConns(nextConns);
      setCollapsed(new Set(nextCollapsed));
      if (!silent) needFit.current = true;
      setLoaded(true);
      setTimeout(function(){ hydratingRef.current = false; }, 0);
    }).catch(function() {
      hydratingRef.current = false;
      if (!silent) setLoaded(true);
    });
  }, [activeProject]);

  useEffect(function() {
    refreshProjectData();
  }, [activeProject && activeProject.id]);

  useEffect(function() {
    return onSync(function(detail) {
      if (!detail || !detail.forceLocal) return;
      if (detail.table && detail.table !== "synapse_nodes" && detail.table !== "*") return;
      refreshProjectData(true);
    });
  }, [refreshProjectData]);

  useEffect(function() {
    if (!activeProject || !loaded) return;
    function canRefresh() {
      return !editId && !docNode && !ctx && !drag && !placing && !connFrom;
    }
    function doRefresh() {
      if (Date.now() - lastLocalEdit.current < 8000) return;
      if (document.visibilityState === "visible" && canRefresh()) refreshProjectData(true);
    }
    function onVisible() {
      if (Date.now() - lastLocalEdit.current < 8000) return;
      if (document.visibilityState === "visible" && canRefresh()) refreshProjectData(true);
    }
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", doRefresh);
    return function() {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", doRefresh);
    };
  }, [activeProject, loaded, editId, docNode, ctx, drag, placing, connFrom, refreshProjectData]);

  useEffect(function() {
    if (!loaded || !activeProject) return;
    if (hydratingRef.current) return;
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(function() {
      var data = {nodes:nodes,conns:conns,collapsed:Array.from(collapsed)};
      var key = JSON.stringify(data);
      if (key === lastSavedKey.current) return;
      lastSavedKey.current = key;
      synapseStore.saveProjectData(activeProject.id, data);
      var nextProjects = projects.map(function(p){return p.id===activeProject.id?Object.assign({},p,{collapsed:data.collapsed}):p;});
      setProjects(nextProjects);
      synapseStore.saveProjects(nextProjects);
    }, 500);
  }, [nodes, conns, collapsed, loaded, activeProject]);

  var s2c = useCallback(function(sx, sy) {
    var r = svgRef.current ? svgRef.current.getBoundingClientRect() : null;
    if (!r) return {x:sx,y:sy};
    return {x:(sx-r.left-pan.x)/zoom, y:(sy-r.top-pan.y)/zoom};
  }, [pan, zoom]);

  var hidden = useMemo(function() {
    var h = new Set();
    function hideKids(pid) { nodes.forEach(function(n) { if(n.parentId===pid){h.add(n.id);hideKids(n.id);} }); }
    collapsed.forEach(function(id){hideKids(id);});
    return h;
  }, [nodes, collapsed]);

  // CHANGED: color system — first children get different colors, grandchildren inherit parent color
  var createNode = useCallback(function(x, y, parentId) {
    var parent = parentId ? nodes.find(function(n){return n.id===parentId;}) : null;
    var nc;
    if (parent) {
      // Check if parent is a root node (no parentId) = first-level children get different colors
      if (!parent.parentId) {
        nc = pickDifferentColor(parent.color);
      } else {
        // Grandchildren and deeper: inherit parent's color
        nc = parent.color;
      }
    } else {
      var rc = nodes.filter(function(n){return !n.isChild;}).length;
      nc = ALL_COLORS[rc % ALL_COLORS.length];
    }
    var id = uid();
    var nn = {id:id,label:"",x:x,y:y,color:nc,isChild:!!parentId,parentId:parentId||null,notes:"",files:[],links:[],folders:[],pinned:[]};
    lastLocalEdit.current = Date.now();
    setNodes(function(p){return p.concat([nn]);});
    if (parentId) {
      setConns(function(p){return p.concat([{from:parentId,to:id}]);});
      setCollapsed(function(p){var s=new Set(p);s.delete(parentId);return s;});
    }
    setEditId(id);
    setHelp(false); setPlacing(false);
    return id;
  }, [nodes]);

  var commitLabel = useCallback(function(nid, lab) {
    setNodes(function(p){return p.map(function(n){return n.id===nid?Object.assign({},n,{label:lab.trim()||"Sem nome"}):n;});});
    setEditId(null);
  }, []);

  function renameNode(nid) {
    setEditId(nid);
  }

  var deleteNode = useCallback(function(nid) {
    function desc(id) { var a=[id]; nodes.filter(function(n){return n.parentId===id;}).forEach(function(ch){a=a.concat(desc(ch.id));}); return a; }
    var all = desc(nid);
    setNodes(function(p){return p.filter(function(n){return all.indexOf(n.id)<0;});});
    setConns(function(p){return p.filter(function(c){return all.indexOf(c.from)<0&&all.indexOf(c.to)<0;});});
    if(sel===nid)setSel(null);
    if(docNode&&docNode.id===nid)setDocNode(null);
    setCollapsed(function(p){var s=new Set(p);all.forEach(function(i){s.delete(i);});return s;});
  }, [nodes, sel, docNode]);

  var updateNode = useCallback(function(u) {
    lastLocalEdit.current = Date.now();
    setNodes(function(p){return p.map(function(n){return n.id===u.id?u:n;});});
    if(docNode&&docNode.id===u.id)setDocNode(u);
  }, [docNode]);

  // CHANGED: recolor node + all descendants (children, grandchildren, etc.)
  var recolorNode = useCallback(function(nid) {
    var node = nodes.find(function(n){return n.id===nid;});
    if (!node) return;
    var newColor = pickDifferentColor(node.color);
    // Collect all descendants
    function getDesc(id) {
      var a = [];
      nodes.filter(function(n){return n.parentId===id;}).forEach(function(ch){
        a.push(ch.id);
        a = a.concat(getDesc(ch.id));
      });
      return a;
    }
    var descIds = getDesc(nid);
    setNodes(function(p){
      return p.map(function(n){
        if (n.id === nid) return Object.assign({}, n, {color: newColor});
        if (descIds.indexOf(n.id) >= 0) return Object.assign({}, n, {color: newColor});
        return n;
      });
    });
  }, [nodes]);

  var addChild = useCallback(function(pid) {
    var p = nodes.find(function(n){return n.id===pid;});
    if(!p)return;
    var ch = nodes.filter(function(n){return n.parentId===pid;});
    var ang = ch.length*(Math.PI*2/Math.max(ch.length+1,3))+Math.PI/6;
    var d = 110+Math.random()*25;
    createNode(p.x+Math.cos(ang)*d, p.y+Math.sin(ang)*d, pid);
  }, [nodes, createNode]);

  var navigateTo = useCallback(function(nid) {
    var n = nodes.find(function(nd){return nd.id===nid;});
    if(!n)return;
    var current = n, toExp = [];
    while(current&&current.parentId){toExp.push(current.parentId);current=nodes.find(function(nd){return nd.id===current.parentId;});}
    if(toExp.length)setCollapsed(function(p){var s=new Set(p);toExp.forEach(function(i){s.delete(i);});return s;});
    var rect = svgRef.current?svgRef.current.getBoundingClientRect():null;
    if(rect)setPan({x:rect.width/2-n.x*zoom, y:rect.height/2-n.y*zoom});
    setSel(nid);
  }, [nodes, zoom]);

  // CHANGED: double-click only collapses, never opens doc panel
  var onNodePD = useCallback(function(e, nid) {
    if(e.button&&e.button!==0)return;
    if(e.stopPropagation)e.stopPropagation();
    didDrag.current = false;
    var now = Date.now(), last = lastTap.current[nid]||0;
    lastTap.current[nid] = now;
    // Double click/tap = collapse only
    if(now-last<350){
      clearTimeout(tapTimers.current[nid]);
      setCollapsed(function(p){var s=new Set(p);if(s.has(nid))s.delete(nid);else s.add(nid);return s;});
      return;
    }
    if(tool==="connect"){setConnFrom(nid);return;}
    var n=nodes.find(function(nd){return nd.id===nid;});if(!n)return;
    var pos=s2c(e.clientX,e.clientY);
    dragOff.current={x:pos.x-n.x,y:pos.y-n.y};
    setDrag(nid);
  }, [nodes, s2c, tool]);

  // CHANGED: single tap opens doc panel, but not if we just double-tapped
  var onNodeTap = useCallback(function(e, nid) {
    if(e.button&&e.button!==0)return;
    if(connFrom&&connFrom!==nid){
      var ex=conns.some(function(c){return(c.from===connFrom&&c.to===nid)||(c.from===nid&&c.to===connFrom);});
      if(!ex)setConns(function(p){return p.concat([{from:connFrom,to:nid}]);});
      setConnFrom(null);setTool("select");return;
    }
    setSel(nid);setCtx(null);
    if (touchUI) setPlacing(false);
    if(!didDrag.current&&editId!==nid){
      clearTimeout(tapTimers.current[nid]);
      tapTimers.current[nid]=setTimeout(function(){
        // Only open doc if no double-click happened
        var now2 = Date.now();
        var last2 = lastTap.current[nid] || 0;
        // If the last tap was recent (double-click window), skip
        if (now2 - last2 < 100) return;
        var n=nodes.find(function(nd){return nd.id===nid;});
        if(n)setDocNode(n);
      },450);
    }
  }, [connFrom, conns, nodes, editId, touchUI]);

  var onNodeCtx = useCallback(function(e, nid) {
    e.preventDefault();if(e.stopPropagation)e.stopPropagation();
    setCtx({type:"node",x:e.clientX,y:e.clientY,nodeId:nid});setSel(nid);
  }, []);

  var onConnCtx = useCallback(function(e, ci) {
    e.preventDefault();if(e.stopPropagation)e.stopPropagation();
    setCtx({type:"conn",x:e.clientX,y:e.clientY,connIdx:ci});
  }, []);

  // CHANGED: right-click on canvas cancels connect mode / placing mode
  var onCanvasCtx = useCallback(function(e) {
    e.preventDefault();
    // If in connect mode or placing mode, cancel instead of showing menu
    if (connFrom || placing) {
      setConnFrom(null);
      setPlacing(false);
      setTool("select");
      return;
    }
    var pos=s2c(e.clientX,e.clientY);
    setCtx({type:"canvas",x:e.clientX,y:e.clientY,cx:pos.x,cy:pos.y});
  }, [s2c, connFrom, placing]);

  var onCanvasClick = useCallback(function(e) {
    if(e.target!==svgRef.current&&e.target.tagName!=="rect")return;
    if(placing){var pos=s2c(e.clientX,e.clientY);createNode(pos.x,pos.y);return;}
    if(connFrom){setConnFrom(null);return;}
    setSel(null);setCtx(null);setDocNode(null);
  }, [connFrom, placing, s2c, createNode]);

  var onCanvasMD = useCallback(function(e) {
    if(e.button===1||(e.button===0&&e.altKey)||(e.button===0&&(e.target===svgRef.current||e.target.tagName==="rect"))){
      e.preventDefault();setIsPanning(true);
      panStart.current={x:e.clientX-pan.x,y:e.clientY-pan.y};
    }
  }, [pan]);

  var onMM = useCallback(function(e) {
    var pos=s2c(e.clientX,e.clientY);
    setMousePos(pos);
    if(drag){
      didDrag.current=true;
      setNodes(function(p){return p.map(function(n){return n.id===drag?Object.assign({},n,{x:pos.x-dragOff.current.x,y:pos.y-dragOff.current.y}):n;});});
    }
    if(isPanning)setPan({x:e.clientX-panStart.current.x,y:e.clientY-panStart.current.y});
  }, [drag, isPanning, s2c]);

  var onMU = useCallback(function(){setDrag(null);setIsPanning(false);}, []);

  var onWheel = useCallback(function(e) {
    if (e.target && e.target.closest && e.target.closest("[data-no-canvas-zoom]")) return;
    e.preventDefault();
    e.stopPropagation();
    var dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 16;
    else if (e.deltaMode === 2) dy *= window.innerHeight;
    var d = dy > 0 ? 0.92 : 1.08;
    if (e.ctrlKey) d = dy > 0 ? 0.94 : 1.06;
    var rect = svgRef.current ? svgRef.current.getBoundingClientRect() : null;
    if (!rect) return;
    var mx = e.clientX - rect.left, my = e.clientY - rect.top;
    setZoom(function(z) {
      var nz = clamp(z * d, 0.12, 5);
      var sc = nz / z;
      setPan(function(p) { return { x: mx - sc * (mx - p.x), y: my - sc * (my - p.y) }; });
      return nz;
    });
  }, []);

  useEffect(function() {
    if (!loaded) return;
    var el = workspaceRef.current;
    if (!el) return;
    function handler(e) { onWheel(e); }
    el.addEventListener("wheel", handler, { passive: false });
    return function() { el.removeEventListener("wheel", handler); };
  }, [onWheel, loaded]);

  var onTouchStart = useCallback(function(e) {
    var ts=e.touches;
    touchRef.current.fingers=ts.length;
    if(ts.length===2){
      var dx=ts[0].clientX-ts[1].clientX,dy=ts[0].clientY-ts[1].clientY;
      touchRef.current={fingers:2,startDist:Math.hypot(dx,dy),startZoom:zoom,startPan:{x:pan.x,y:pan.y},startMid:{x:(ts[0].clientX+ts[1].clientX)/2,y:(ts[0].clientY+ts[1].clientY)/2}};
    } else if(ts.length===1&&!drag){
      var tgt=e.target;
      if(tgt===svgRef.current||tgt.tagName==="rect"){
        touchRef.current={fingers:1,startPan:{x:pan.x,y:pan.y},startX:ts[0].clientX,startY:ts[0].clientY,moved:false};
      }
    }
  }, [zoom, pan, drag]);

  var onTouchMove = useCallback(function(e) {
    var ts=e.touches, tr=touchRef.current;
    if(ts.length===2&&tr.fingers===2){
      e.preventDefault();
      var dx=ts[0].clientX-ts[1].clientX,dy=ts[0].clientY-ts[1].clientY;
      var dist=Math.hypot(dx,dy), scale=dist/tr.startDist;
      var nz=clamp(tr.startZoom*scale,0.12,5);
      var midX=(ts[0].clientX+ts[1].clientX)/2,midY=(ts[0].clientY+ts[1].clientY)/2;
      var rect=svgRef.current?svgRef.current.getBoundingClientRect():null;if(!rect)return;
      var mx=tr.startMid.x-rect.left,my=tr.startMid.y-rect.top;
      var s2=nz/tr.startZoom;
      setPan({x:mx-s2*(mx-tr.startPan.x)+(midX-tr.startMid.x),y:my-s2*(my-tr.startPan.y)+(midY-tr.startMid.y)});
      setZoom(nz);
    } else if(ts.length===1&&tr.fingers===1&&!drag){
      var ddx=ts[0].clientX-tr.startX,ddy=ts[0].clientY-tr.startY;
      if(Math.abs(ddx)+Math.abs(ddy)>5)tr.moved=true;
      if(tr.moved)setPan({x:tr.startPan.x+ddx,y:tr.startPan.y+ddy});
    }
    if(ts.length===1&&drag){
      var pos=s2c(ts[0].clientX,ts[0].clientY);
      didDrag.current=true;
      setNodes(function(p){return p.map(function(n){return n.id===drag?Object.assign({},n,{x:pos.x-dragOff.current.x,y:pos.y-dragOff.current.y}):n;});});
    }
  }, [drag, s2c, touchUI]);

  var onTouchEnd = useCallback(function(e) {
    var tr = touchRef.current;
    if (placing && tr && tr.fingers === 1 && !tr.moved && !drag) {
      var touch = e && e.changedTouches && e.changedTouches[0];
      if (touch) {
        var pos = s2c(touch.clientX, touch.clientY);
        createNode(pos.x, pos.y);
        setPlacing(false);
      }
    }
    touchRef.current.fingers = 0;
    setDrag(null);
  }, [placing, drag, s2c, createNode]);

  var vis = nodes.filter(function(n){return !hidden.has(n.id);});
  var visCon = conns.filter(function(c){return !hidden.has(c.from)&&!hidden.has(c.to);});
  var withHidden = useMemo(function(){
    var s=new Set();
    collapsed.forEach(function(id){if(nodes.some(function(n){return n.parentId===id;}))s.add(id);});
    return s;
  }, [nodes, collapsed]);

  // CHANGED: added "Mudar cor" option to context menu
  function ctxItems() {
    if(!ctx)return[];
    if(ctx.type==="canvas") return [{icon:<PlusIcon size={17}/>,label:"Novo nó",action:function(){createNode(ctx.cx,ctx.cy);}}];
    if(ctx.type==="node") return [
      {icon:<BranchIcon size={17}/>,label:"Novo nó ligado",action:function(){addChild(ctx.nodeId);}},
      {icon:<PlusIcon size={17}/>,label:"Novo nó solto",action:function(){var n=nodes.find(function(nd){return nd.id===ctx.nodeId;});if(!n)return;var a=Math.random()*Math.PI*2;createNode(n.x+Math.cos(a)*160,n.y+Math.sin(a)*160);}},
      {sep:true},
      {icon:<FileIcon size={17}/>,label:"Abrir",action:function(){var n=nodes.find(function(nd){return nd.id===ctx.nodeId;});if(n)setDocNode(n);}},
      {icon:<PencilIcon size={17}/>,label:"Mudar o nome",action:function(){renameNode(ctx.nodeId);}},
      {icon:<PaletteIcon size={17}/>,label:"Mudar a cor",action:function(){recolorNode(ctx.nodeId);}},
      {icon:<JoinIcon size={17}/>,label:"Ligar a outro",action:function(){setConnFrom(ctx.nodeId);setTool("connect");}},
      {sep:true},
      {icon:<TrashIcon size={17}/>,label:"Apagar",danger:true,action:function(){deleteNode(ctx.nodeId);}},
    ];
    if(ctx.type==="conn") return [{icon:<TrashIcon size={17}/>,label:"Tirar a ligação",danger:true,action:function(){setConns(function(p){return p.filter(function(_,i){return i!==ctx.connIdx;});});}}];
    return[];
  }

  useEffect(function() {
    function h(e) {
      if(e.key==="/"&&!e.ctrlKey&&!e.metaKey&&!editId&&!/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)){e.preventDefault();setSearch(true);}
      if(e.key==="k"&&(e.ctrlKey||e.metaKey)){e.preventDefault();setSearch(true);}
      if(e.key==="Escape"){setSearch(false);setCtx(null);setDocNode(null);setConnFrom(null);setPlacing(false);setTool("select");}
    }
    window.addEventListener("keydown",h);
    return function(){window.removeEventListener("keydown",h);};
  }, [editId]);

  var fitView = useCallback(function() {
    var rect = svgRef.current ? svgRef.current.getBoundingClientRect() : null;
    if (!rect || !rect.width || !vis.length) { setZoom(1); setPan({x:0,y:0}); return; }
    var xs = vis.map(function(n){return n.x;}), ys = vis.map(function(n){return n.y;});
    var x0 = Math.min.apply(null, xs) - 80, x1 = Math.max.apply(null, xs) + 80;
    var y0 = Math.min.apply(null, ys) - 80, y1 = Math.max.apply(null, ys) + 80;
    var z = clamp(Math.min(rect.width / (x1 - x0), (rect.height - 60) / (y1 - y0)), 0.35, 1.25);
    setZoom(z);
    setPan({x: rect.width / 2 - (x0 + x1) / 2 * z, y: 50 + (rect.height - 50) / 2 - (y0 + y1) / 2 * z});
  }, [vis]);

  useEffect(function() {
    if (!loaded || !needFit.current || !svgRef.current) return;
    needFit.current = false;
    fitView();
  }, [loaded, nodes, fitView]);

  if(!loaded || !activeProject) return (
    <div className="pl-screen">
      <PageLoader label="Documentos" />
    </div>
  );

  var selectedNode = sel ? nodes.find(function(n) { return n.id === sel; }) : null;
  function newCentered() {
    var r = svgRef.current.getBoundingClientRect();
    var p = s2c(r.left + r.width / 2, r.top + r.height / 2);
    createNode(p.x, p.y);
  }

  return (
    <div ref={workspaceRef} className="sy" style={{backgroundSize:28*zoom+"px "+28*zoom+"px",backgroundPosition:pan.x+"px "+pan.y+"px"}}>
      <style>{SY_CSS}</style>

      <div className="sy-tools" data-no-canvas-zoom role="toolbar" aria-label="Ferramentas do mapa">
        {!touchUI && (
          <>
            <ToolBtn title="Selecionar e mover" active={tool==="select"} onClick={function(){setTool("select");setConnFrom(null);}}><CursorIcon size={18}/></ToolBtn>
            <ToolBtn title="Ligar dois nós" active={tool==="connect"} onClick={function(){setTool(tool==="connect"?"select":"connect");setConnFrom(null);}}><JoinIcon size={18}/></ToolBtn>
            <ToolBtn title="Novo nó" active={placing} onClick={function(){setPlacing(!placing);}}><PlusIcon size={18}/></ToolBtn>
            <i/>
          </>
        )}
        <ToolBtn title="Procurar no mapa" onClick={function(){setSearch(true);}}><SearchIcon size={18}/></ToolBtn>
        <i/>
        <ToolBtn title="Afastar" onClick={function(){setZoom(function(z){return clamp(z/1.2,0.2,4);});}}><MinusIcon size={18}/></ToolBtn>
        <ToolBtn title="Voltar a 100%" className="sy-pct" onClick={function(){setZoom(1);}}>{Math.round(zoom*100)}%</ToolBtn>
        <ToolBtn title="Aproximar" onClick={function(){setZoom(function(z){return clamp(z*1.2,0.2,4);});}}><PlusIcon size={18}/></ToolBtn>
        <ToolBtn title="Ver tudo" onClick={fitView}><FitIcon size={18}/></ToolBtn>
        <i/>
        <ToolBtn title="Ajuda" active={help} onClick={function(){setHelp(!help);}}><HelpIcon size={19}/></ToolBtn>
      </div>

      {touchUI && !selectedNode && !connFrom && <button type="button" className={"sy-fab" + (placing ? " is-on" : "")} aria-label={placing ? "Cancelar" : "Novo nó"} onClick={function(){setPlacing(!placing);}}><PlusIcon size={24}/></button>}
      {placing || connFrom || tool==="connect" ? <p className="sy-hint" role="status">{placing ? (touchUI ? "Toca onde queres o nó" : "Clica onde queres o nó") : connFrom ? "Escolhe o nó a ligar" : "Clica no primeiro nó"}</p> : null}
      {touchUI && selectedNode && !docNode && !ctx && !connFrom && (
        <div className="sy-dock" data-no-canvas-zoom>
          <button type="button" onClick={function(){setDocNode(selectedNode);}}><FileIcon size={20}/>Abrir</button>
          <button type="button" onClick={function(){addChild(selectedNode.id);}}><BranchIcon size={20}/>Ligado</button>
          <button type="button" onClick={function(){renameNode(selectedNode.id);}}><PencilIcon size={20}/>Nome</button>
          <button type="button" onClick={function(){setCtx({type:"node",x:0,y:0,nodeId:selectedNode.id});}}><MoreIcon size={20}/>Mais</button>
          <button type="button" onClick={function(){setSel(null);}}><CloseIcon size={20}/>Fechar</button>
        </div>
      )}

      {nodes.length===0 && !placing && (
        <div className="sy-empty">
          <h2>O mapa está vazio</h2>
          <p>Cada nó guarda ficheiros, links, tarefas e notas. Liga-os como fizer mais sentido.</p>
          <button type="button" className="is-primary" onClick={newCentered}><PlusIcon size={16}/>Criar o primeiro nó</button>
        </div>
      )}

      {help && (
        <dl className="sy-help" data-no-canvas-zoom>
          {(touchUI?[["Abrir um nó","Toque"],["Fechar ramos","Dois toques"],["Aproximar","Dois dedos"],["Andar pelo mapa","Arrastar"]]:[["Abrir um nó","Clique"],["Menu","Botão direito"],["Fechar ramos","Duplo clique"],["Aproximar","Roda do rato"],["Andar pelo mapa","Arrastar"],["Procurar","Ctrl K"]]).map(function(pair){
            return <div key={pair[0]}><dt>{pair[0]}</dt><dd>{pair[1]}</dd></div>;
          })}
        </dl>
      )}

      <svg ref={svgRef} width="100%" height="100%" style={{position:"absolute",inset:0,cursor:connFrom||placing?"crosshair":isPanning?"grabbing":"default",touchAction:"none"}}
        onWheel={onWheel}
        onClick={onCanvasClick} onContextMenu={onCanvasCtx}
        onMouseMove={onMM} onMouseUp={onMU} onMouseDown={onCanvasMD} onMouseLeave={onMU}
        onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
        <rect width="100%" height="100%" fill="transparent"/>
        <g transform={"translate("+pan.x+","+pan.y+") scale("+zoom+")"}>
          {visCon.map(function(cn){
            var f=nodes.find(function(n){return n.id===cn.from;}),t=nodes.find(function(n){return n.id===cn.to;});
            if(!f||!t)return null;
            var ci=conns.findIndex(function(c){return c.from===cn.from&&c.to===cn.to;});
            return <ConnLine key={cn.from+"-"+cn.to} x1={f.x} y1={f.y} x2={t.x} y2={t.y} c1={tint(f.color)} c2={tint(t.color)} ck={cn.from+cn.to} onCtx={function(e){onConnCtx(e,ci);}}/>;
          })}
          {connFrom && (function(){
            var f=nodes.find(function(n){return n.id===connFrom;});
            if(!f)return null;
            return <line x1={f.x} y1={f.y} x2={mousePos.x} y2={mousePos.y} stroke="#D78BF7" strokeWidth="1.5" strokeDasharray="6 4"><animate attributeName="stroke-dashoffset" from="0" to="-20" dur="1s" repeatCount="indefinite"/></line>;
          })()}
          {vis.map(function(n){
            return <NodeCircle key={n.id} node={n} mobile={touchUI} isSel={sel===n.id} isConn={connFrom===n.id} hasHid={withHidden.has(n.id)} editId={editId} onCommit={commitLabel} onPD={onNodePD} onCtx={onNodeCtx} onTap={onNodeTap}/>;
          })}
        </g>
      </svg>

      {ctx && <CtxMenu x={ctx.x} y={ctx.y} mobile={touchUI} items={ctxItems()} onClose={function(){setCtx(null);}}/>}
      {search && <SearchBar nodes={nodes} onSelect={navigateTo} onClose={function(){setSearch(false);}}/>}
      {docNode && <DocPanel node={docNode} projectId={activeProject && activeProject.id} onClose={function(){setDocNode(null);}} onUpdate={updateNode} device={device}/>}
    </div>
  );
}