import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useAuth } from "../lib/AuthContext";
import * as taskStore from "../lib/tasksStore";
import { PageLoader } from "../components/PageLoader";
import { HubBack } from "../components/HubBack";
import { CheckIcon, ClockIcon, CloseIcon, InboxIcon, PencilIcon, PlusIcon, SunIcon, TrashIcon } from "../components/icons";
import { hasTouchPrimary, COMPACT_BP } from "../lib/mobileUi";
import { MICRO_CSS } from "../lib/microUi";
import { moduleColor } from "../lib/theme";
import { supabase } from "../lib/supabase";
import { onSync } from "../lib/syncEvents";
import { isCloudPullPaused } from "../lib/cloudSyncGuard";
import { dueDayLabel, splitHojeColumn, weekAheadTasks } from "../lib/taskDue";

var ACCENT = moduleColor("tasks");
var COLUMNS = [
  { id: "inbox", label: "Inbox" },
  { id: "today", label: "Hoje" },
  { id: "done", label: "Concluído" },
];
var MOBILE_VIEWS = [
  { id: "inbox", label: "Inbox", Icon: InboxIcon, hint: "Tudo o que apanhaste", columns: ["inbox"] },
  { id: "today", label: "Hoje", Icon: SunIcon, hint: "O foco do dia", columns: ["today"] },
  { id: "done", label: "Concluídas", Icon: CheckIcon, hint: "O que já fechaste", columns: ["done"] },
];
var PRIORITIES = [
  { id: "low", label: "Baixa", tone: "" },
  { id: "med", label: "Média", tone: " is-warn" },
  { id: "high", label: "Alta", tone: " is-neg" },
];

var SAVE_DEBOUNCE_MS = 900;

var TASKS_CSS = [
  MICRO_CSS,
  ".tk-page{min-height:100%;color:var(--text);position:relative;overflow-x:hidden}",
  ".tk-sum{display:flex;align-items:center;gap:14px;margin-bottom:18px;font-size:13.5px;color:var(--muted)}",
  ".tk-progress{flex:0 0 200px;height:6px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden}",
  ".tk-progress i{display:block;height:100%;border-radius:99px;background:var(--lime);transition:width var(--dur-slow) var(--ease)}",
  ".tk-sum b{color:var(--text);font-weight:450}",
  ".tk-focus-btn.is-on{border-color:transparent!important;background:rgba(215,139,247,.16)!important;color:#dea0fa!important}",
  ".tk-board{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;align-items:start}",
  ".tk-col{min-width:0;padding:14px;border:1px solid var(--line);border-radius:var(--radius-lg);background:rgba(255,255,255,.015)}",
  ".tk-col.is-over{border-color:rgba(215,139,247,.5)}",
  ".tk-col-head{display:flex;align-items:center;gap:9px;min-height:32px;margin-bottom:12px;padding:0 4px}",
  ".tk-col-head h2{font-size:16.5px;font-weight:450}",
  ".tk-clear{margin-left:auto;min-height:32px;padding:0 10px;border:none;border-radius:9px;background:transparent;color:var(--faint);cursor:pointer;font-size:13px}",
  ".tk-clear:hover{background:rgba(242,119,138,.12);color:var(--neg)}",
  ".tk-cards{display:flex;flex-direction:column;gap:9px;min-height:72px}",
  ".tk-card{display:flex;align-items:flex-start;gap:12px;padding:14px;position:relative}",
  ".tk-card.is-done{background:transparent!important}",
  ".tk-card.is-done .tk-title{color:var(--faint);text-decoration:line-through;text-decoration-color:rgba(255,255,255,.25)}",
  ".tk-check{position:relative;display:flex;align-items:center;justify-content:center;width:21px;height:21px;min-height:0;flex-shrink:0;margin-top:1px;padding:0;border:1.5px solid rgba(255,255,255,.3);border-radius:50%;background:transparent;color:var(--on-lime);cursor:pointer}",
  ".tk-check::after{content:'';position:absolute;inset:-10px}",
  ".tk-check:hover{border-color:var(--lime)}",
  ".tk-check.on{background:var(--lime);border-color:var(--lime);animation:uiPop .3s var(--ease)}",
  ".tk-main{flex:1;min-width:0}",
  ".tk-title{font-size:15px;line-height:1.4;overflow-wrap:anywhere}",
  ".tk-notes{margin-top:4px;font-size:13.5px;line-height:1.5;color:var(--muted);overflow-wrap:anywhere;white-space:pre-line}",
  ".tk-notes.is-min{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-clamp:2}",
  ".tk-notes-tog{min-height:0;margin-top:4px;padding:0;border:none;background:none;color:var(--mc);font-size:13px;cursor:pointer}",
  ".tk-subs{display:flex;flex-direction:column;gap:7px;margin:11px 0 0;padding:0;list-style:none}",
  ".tk-sub{display:flex;align-items:flex-start;gap:9px;font-size:13.5px;line-height:1.35;color:var(--muted)}",
  ".tk-sub .tk-check{width:17px;height:17px;margin-top:0}",
  ".tk-sub .tk-check::after{inset:-5px -8px}",
  ".tk-sub.on>span{color:var(--faint);text-decoration:line-through}",
  ".tk-meta{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:11px}",
  ".tk-move{width:100%;min-height:42px;margin-top:12px;padding:0 10px;border:1px solid var(--line-2);border-radius:10px;background:var(--inset);color:var(--text);color-scheme:dark}",
  ".tk-week{padding-top:12px}",
  ".tk-week-h{margin:0 4px 9px;font-size:13.5px;color:var(--muted)}",
  ".tk-week>.tk-card+.tk-card{margin-top:9px}",
  ".tk-act{display:flex;margin:-5px -6px 0 0}",
  ".tk-act>button{display:flex;align-items:center;justify-content:center;min-width:30px;height:30px;min-height:0;padding:0 7px;border:none;border-radius:8px;background:transparent;color:var(--faint);font-size:13px;cursor:pointer}",
  ".tk-act>button:hover{background:var(--hover);color:var(--text)}",
  ".tk-act>.is-del:hover{background:rgba(242,119,138,.14);color:var(--neg)}",
  "@media(hover:hover) and (pointer:fine){.tk-act{position:absolute;top:9px;right:9px;margin:0;border-radius:9px;background:#1d1e21;opacity:0;transition:opacity var(--dur) var(--ease)}.tk-card:hover .tk-act,.tk-card:focus-within .tk-act{opacity:1}}",
  ".tk-empty{padding:26px 12px;border:1px dashed var(--line-2);border-radius:14px;text-align:center;font-size:14px;color:var(--faint)}",
  ".tk-warn{margin-bottom:14px;padding:11px 14px;border-radius:12px;background:rgba(240,183,94,.1);color:var(--warn);font-size:13.5px}",
  ".tk-long-lead{max-width:62ch;margin-bottom:16px;font-size:14.5px;color:var(--muted)}",
  ".tk-long-list{display:flex;flex-direction:column;gap:9px;max-width:780px}",
  ".tk-tabs{display:flex;flex-direction:column;gap:10px}",
  ".tk-tab{display:flex;align-items:center;gap:14px;width:100%;padding:16px;cursor:pointer}",
  ".tk-tab>i{display:flex;align-items:center;justify-content:center;width:42px;height:42px;border-radius:12px;background:var(--raise);color:var(--mc)}",
  ".tk-tab p{font-size:17px}",
  ".tk-tab small{display:block;margin-top:1px;font-size:13.5px;color:var(--faint)}",
  ".tk-tab b{margin-left:auto;font-size:22px;font-weight:400;font-variant-numeric:tabular-nums}",
  ".tk-fab{position:fixed;z-index:40;right:16px;bottom:calc(var(--sh-dock,0px) + 16px);display:flex;align-items:center;justify-content:center;width:56px;height:56px;border:none;border-radius:50%;background:var(--lime);color:var(--on-lime);box-shadow:0 10px 30px rgba(0,0,0,.5);cursor:pointer}",
  "#root .tk-sheet-title{padding:13px 14px;font-size:16px}",
  ".ui-sheet .tk-in{width:100%;color-scheme:dark}",
  ".tk-switch{display:flex;align-items:center;justify-content:space-between;gap:14px;width:100%;margin-top:12px;padding:11px 14px;border:1px solid var(--line-2);border-radius:12px;background:var(--inset);color:var(--text);text-align:left;cursor:pointer}",
  ".tk-switch b{display:block;font-weight:450;font-size:14.5px}",
  ".tk-switch span span{display:block;font-size:13px;color:var(--faint)}",
  ".tk-draft-subs{list-style:none;margin:0 0 8px;padding:0}",
  ".tk-draft-sub{display:flex;align-items:center;gap:8px;min-height:38px;border-bottom:1px solid var(--line);font-size:14.5px}",
  ".tk-draft-sub span{flex:1;min-width:0;overflow-wrap:anywhere}",
  ".tk-draft-sub button{width:34px;height:34px;display:flex;align-items:center;justify-content:center;border:none;border-radius:8px;background:transparent;color:var(--faint);cursor:pointer}",
  ".tk-draft-sub button:hover{color:var(--neg)}",
  ".tk-sub-add{display:flex;gap:8px}",
  ".tk-sub-add .tk-in{flex:1;min-width:0}",
  "@media(max-width:1199px){.tk-board{grid-template-columns:1fr;gap:18px}.tk-col{padding:0;border:none;background:none}.tk-act>button{min-width:42px;height:42px}.tk-act{margin:-10px -8px 0 0}.tk-body{padding-bottom:96px}.tk-page .tk-search-row{order:5}}",
  "@media(max-width:719px){.tk-progress{flex:1}}",
].join("");

function uid() { return "t" + Date.now() + Math.random().toString(36).slice(2, 7); }
function pad(n) { return n < 10 ? "0" + n : "" + n; }
function todayKey() {
  var t = new Date();
  return t.getFullYear() + "-" + pad(t.getMonth() + 1) + "-" + pad(t.getDate());
}
function TaskCard(props) {
  var t = props.task, p = PRIORITIES.find(function(x) { return x.id === t.priority; }) || PRIORITIES[0];
  var done = props.col === "done" || props.col === "longdone";
  var overdue = t.due && t.due < todayKey() && !done;
  var mob = props.isMobile;
  var notesOpenS = useState(false);
  var notesOpen = notesOpenS[0], setNotesOpen = notesOpenS[1];
  var overflowS = useState(false);
  var overflow = overflowS[0], setOverflow = overflowS[1];
  var notesRef = useRef(null);
  var notes = t.notes || "";

  useEffect(function() {
    setNotesOpen(false);
  }, [notes]);

  useEffect(function() {
    var el = notesRef.current;
    if (!el || !notes || notesOpen) return;
    function measure() {
      if (!notesRef.current) return;
      setOverflow(notesRef.current.scrollHeight > notesRef.current.clientHeight + 1);
    }
    var id = requestAnimationFrame(measure);
    return function() { cancelAnimationFrame(id); };
  }, [notes, notesOpen, mob]);
  return (
    <article
      className={"tk-card" + (done ? " is-done" : "") + (overdue ? " is-late" : "")}
      draggable={!props.readOnly && !props.lockDrag}
      onDragStart={function(e) { if (props.readOnly || props.lockDrag) return; e.dataTransfer.setData("text/task-id", t.id); }}
      style={{ cursor: props.readOnly || props.lockDrag ? "default" : "grab" }}>
      <button type="button" className={"tk-check" + (done ? " on" : "")} onClick={function() { props.onToggle(t.id); }}
        aria-pressed={done} aria-label={(done ? "Reabrir " : "Concluir ") + t.title} title={done ? "Reabrir" : "Concluir"}>{done ? <CheckIcon size={13} /> : null}</button>
      <div className="tk-main">
        <p className="tk-title">{t.title}</p>
        {notes ? (
          <div>
            <p ref={notesRef} className={"tk-notes" + (!notesOpen ? " is-min" : "")}>{notes}</p>
            {(overflow || notesOpen) ? (
              <button type="button" className="tk-notes-tog" onClick={function(e) {
                e.preventDefault();
                e.stopPropagation();
                setNotesOpen(!notesOpen);
              }}>{notesOpen ? "Mostrar menos" : "Mostrar mais"}</button>
            ) : null}
          </div>
        ) : null}
        {(t.subtasks || []).length > 0 && (
          <ul className="tk-subs">
            {t.subtasks.map(function(st) {
              return (
                <li key={st.id} className={"tk-sub" + (st.done ? " on" : "")}>
                  <button type="button" className={"tk-check" + (st.done ? " on" : "")} aria-pressed={!!st.done} aria-label={st.title}
                    onClick={function(e) { e.stopPropagation(); if (props.onToggleSubtask) props.onToggleSubtask(st.id); }}>{st.done ? <CheckIcon size={11} /> : null}</button>
                  <span>{st.title}</span>
                </li>
              );
            })}
          </ul>
        )}
        {!done || t.due || (t.tags || []).length ? (
          <div className="tk-meta">
            {!done ? <span className={"ui-pill" + p.tone}>{p.label}</span> : null}
            {t.due && (
              <span className={"ui-pill" + (overdue ? " is-neg" : "")}>
                {props.when && !overdue ? props.when : (overdue ? "Atrasada, " : "") + t.due.split("-").reverse().join("/")}
              </span>
            )}
            {(t.tags || []).map(function(tag) {
              return <span key={tag} className="ui-pill">{tag}</span>;
            })}
          </div>
        ) : null}
        {props.onMove && props.lockDrag ? (
          <select className="tk-move" value={props.col} aria-label="Mover tarefa"
            onChange={function(e) { props.onMove(t.id, e.target.value); }}>
            {COLUMNS.map(function(c) {
              return <option key={c.id} value={c.id}>{c.label}</option>;
            })}
          </select>
        ) : null}
      </div>
      {!props.readOnly && (
        <div className="tk-act">
          {props.onRelease ? (
            <button type="button" title="Voltar ao quadro" onClick={function() { props.onRelease(t.id); }}>Pôr no quadro</button>
          ) : null}
          <button type="button" aria-label={"Editar " + t.title} title="Editar" onClick={function() { props.onEdit(t); }}><PencilIcon /></button>
          <button type="button" className="is-del" aria-label={"Apagar " + t.title} title="Apagar" onClick={function() { props.onDelete(t.id); }}><TrashIcon /></button>
        </div>
      )}
    </article>
  );
}

export default function Tasks() {
  var auth = useAuth();
  var vwS = useState(window.innerWidth);
  var viewportW = vwS[0], setViewportW = vwS[1];
  var isMobile = viewportW < COMPACT_BP;
  var isTouch = hasTouchPrimary();
  var touchCreate = isMobile || isTouch;
  var tS = useState([]);
  var tasks = tS[0], setTasks = tS[1];
  var loadedS = useState(false);
  var loaded = loadedS[0], setLoaded = loadedS[1];
  var qS = useState("");
  var query = qS[0], setQuery = qS[1];
  var focusS = useState(false);
  var focusToday = focusS[0], setFocusToday = focusS[1];
  var draftS = useState({ title: "", notes: "", priority: "med", due: "", tags: "", column: "inbox", subtasks: [], horizon: false });
  var subDraftS = useState("");
  var subDraft = subDraftS[0], setSubDraft = subDraftS[1];
  var draft = draftS[0], setDraft = draftS[1];
  var editIdS = useState(null);
  var editId = editIdS[0], setEditId = editIdS[1];
  var showFormS = useState(false);
  var showForm = showFormS[0], setShowForm = showFormS[1];
  var mobileTabS = useState(null);
  var mobileTab = mobileTabS[0], setMobileTab = mobileTabS[1];
  var zoneS = useState("board");
  var zone = zoneS[0], setZone = zoneS[1];
  var showLong = zone === "long" || mobileTab === "long";

  var tasksRef = useRef([]);
  var isHydratedRef = useRef(false);
  var skipSaveRef = useRef(false);
  var saveTimerRef = useRef(null);
  var lastSaveAt = useRef(0);
  var lastDeleteAt = useRef(0);
  var dirtyRef = useRef(false);
  var syncWarnS = useState("");
  var syncWarn = syncWarnS[0], setSyncWarn = syncWarnS[1];

  function commitTasks(next) {
    tasksRef.current = next;
    setTasks(next);
  }

  function reportSave(res) {
    if (!res) return;
    if (res.emergency) {
      setSyncWarn("Sessão expirada — tarefas guardadas neste dispositivo. Inicia sessão no Hub para sincronizar.");
      return;
    }
    if (res.ok && res.cloud) {
      lastSaveAt.current = Date.now();
      setSyncWarn("");
    } else if (res.error) {
      setSyncWarn("Nuvem: " + res.error);
    }
  }

  var syncFromCloud = useCallback(function() {
    if (!isHydratedRef.current) return Promise.resolve();
    if (dirtyRef.current) return Promise.resolve();
    if (isCloudPullPaused("tasks")) return Promise.resolve();
    if (Date.now() - lastDeleteAt.current < 4000) return Promise.resolve();
    return taskStore.pullTasks().then(function(merged) {
      if (skipSaveRef.current || dirtyRef.current) return;
      skipSaveRef.current = true;
      commitTasks(merged);
      setTimeout(function() { skipSaveRef.current = false; }, 150);
    }).catch(function() {});
  }, []);

  function persistDebounced() {
    if (!isHydratedRef.current || skipSaveRef.current) return;
    dirtyRef.current = true;
    clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(function() {
      if (skipSaveRef.current) return;
      taskStore.saveTasks(tasksRef.current).then(function(res) {
        dirtyRef.current = false;
        reportSave(res);
      });
    }, SAVE_DEBOUNCE_MS);
  }

  function persistNow(next) {
    if (!isHydratedRef.current) return Promise.resolve();
    var list = next || tasksRef.current;
    tasksRef.current = list;
    setTasks(list);
    dirtyRef.current = true;
    return taskStore.saveTasksNow(list).then(function(res) {
      dirtyRef.current = false;
      reportSave(res);
    });
  }

  useEffect(function() {
    var alive = true;
    skipSaveRef.current = true;
    isHydratedRef.current = false;
    taskStore.loadTasksLocal()
      .then(function(local) {
        if (!alive) return;
        commitTasks(local);
        return taskStore.loadTasks();
      })
      .then(function(merged) {
        if (!alive) return;
        commitTasks(merged || []);
      })
      .finally(function() {
        if (!alive) return;
        setLoaded(true);
        isHydratedRef.current = true;
        setTimeout(function() { skipSaveRef.current = false; }, 200);
      });
    return function() { alive = false; };
  }, []);

  useEffect(function() {
    if (!loaded) return;
    return onSync(function(detail) {
      var table = detail && detail.table;
      if (table && table !== "*" && table !== "tasks") return;
      if (detail && detail.forceLocal) {
        clearTimeout(saveTimerRef.current);
        dirtyRef.current = false;
        skipSaveRef.current = true;
        taskStore.loadTasksLocal().then(function(local) {
          commitTasks(local || []);
          setTimeout(function() { skipSaveRef.current = false; }, 300);
        });
        return;
      }
      syncFromCloud();
    });
  }, [loaded, syncFromCloud]);

  useEffect(function() {
    function onResize() {
      var w = window.innerWidth;
      setViewportW(w);
      if (w >= COMPACT_BP) setMobileTab(null);
    }
    window.addEventListener("resize", onResize);
    return function() { window.removeEventListener("resize", onResize); };
  }, []);

  useEffect(function() {
    if (!loaded || !isHydratedRef.current) return;
    tasksRef.current = tasks;
    persistDebounced();
    return function() { clearTimeout(saveTimerRef.current); };
  }, [tasks, loaded]);

  useEffect(function() {
    if (!loaded) return;
    function flush() {
      if (!isHydratedRef.current || !dirtyRef.current) return;
      clearTimeout(saveTimerRef.current);
      dirtyRef.current = false;
      taskStore.saveTasksNow(tasksRef.current).then(reportSave);
    }
    function onVis() {
      if (!isHydratedRef.current) return;
      if (document.visibilityState === "hidden") flush();
      else syncFromCloud();
    }
    window.addEventListener("beforeunload", flush);
    window.addEventListener("focus", syncFromCloud);
    document.addEventListener("visibilitychange", onVis);
    var timer = setInterval(function() {
      if (document.visibilityState === "visible") syncFromCloud();
    }, 12000);
    var channel = null;
    if (supabase && auth.user) {
      channel = supabase.channel("sync-tasks-" + auth.user.id.slice(0, 8));
      channel.on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, function() {
        syncFromCloud();
      });
      channel.subscribe();
    }
    return function() {
      window.removeEventListener("beforeunload", flush);
      window.removeEventListener("focus", syncFromCloud);
      document.removeEventListener("visibilitychange", onVis);
      clearInterval(timer);
      if (channel) {
        try { supabase.removeChannel(channel); } catch (e) {}
      }
    };
  }, [loaded, syncFromCloud, auth.user && auth.user.id]);

  var stats = useMemo(function() {
    var board = tasks.filter(function(t) { return !taskStore.isLongTerm(t); });
    var done = board.filter(function(t) { return t.column === "done"; }).length;
    var today = board.filter(function(t) { return t.column === "today"; }).length;
    var longDone = tasks.filter(function(t) { return t.column === "longdone"; }).length;
    var longTotal = tasks.filter(function(t) { return taskStore.isLongTerm(t); }).length;
    return {
      total: board.length,
      done: done,
      today: today,
      pct: board.length ? Math.round((done / board.length) * 100) : 0,
      longDone: longDone,
      longTotal: longTotal,
      longPct: longTotal ? Math.round((longDone / longTotal) * 100) : 0,
    };
  }, [tasks]);

  var filtered = useMemo(function() {
    var q = query.trim().toLowerCase();
    var inLong = zone === "long" || mobileTab === "long";
    return tasks.filter(function(t) {
      var long = taskStore.isLongTerm(t);
      if (inLong !== long) return false;
      if (!inLong && focusToday && t.column !== "today") return false;
      if (!q) return true;
      return (t.title && t.title.toLowerCase().indexOf(q) >= 0) || (t.notes && t.notes.toLowerCase().indexOf(q) >= 0);
    });
  }, [tasks, query, focusToday, zone, mobileTab]);

  function tasksInCol(col) {
    return filtered.filter(function(t) { return t.column === col; }).sort(function(a, b) {
      var po = { high: 0, med: 1, low: 2 };
      return (po[a.priority] || 1) - (po[b.priority] || 1);
    });
  }

  function hojeSections(todayList) {
    var split = splitHojeColumn(todayList, tk);
    var seen = {};
    split.week.forEach(function(t) { seen[t.id] = true; });
    weekAheadTasks(filtered, tk).forEach(function(t) {
      if (t.column === "inbox" && !seen[t.id]) {
        split.week.push(t);
        seen[t.id] = true;
      }
    });
    split.week.sort(function(a, b) {
      return a.due < b.due ? -1 : a.due > b.due ? 1 : 0;
    });
    return split;
  }

  function countMobileView(viewId) {
    var v = MOBILE_VIEWS.find(function(x) { return x.id === viewId; });
    if (!v) return 0;
    return v.columns.reduce(function(n, col) { return n + tasksInCol(col).length; }, 0);
  }

  var activeMobileView = useMemo(function() {
    if (!isMobile || !mobileTab) return null;
    return MOBILE_VIEWS.find(function(v) { return v.id === mobileTab; }) || null;
  }, [isMobile, mobileTab]);

  var visibleColumns = useMemo(function() {
    if (isMobile && activeMobileView) {
      return COLUMNS.filter(function(c) { return activeMobileView.columns.indexOf(c.id) >= 0; });
    }
    if (isMobile && !mobileTab) return [];
    return COLUMNS;
  }, [isMobile, activeMobileView, mobileTab]);

  var resetDraft = useCallback(function() {
    setDraft({ title: "", notes: "", priority: "med", due: "", tags: "", column: "inbox", subtasks: [], horizon: false });
    setSubDraft("");
    setEditId(null);
    setShowForm(false);
  }, []);

  function columnForSave(d) {
    var column = d.column || "inbox";
    if (column === "doing") column = "today";
    if (d.horizon) {
      if (column === "done" || column === "longdone") return "longdone";
      return "long";
    }
    if (column === "long") return "inbox";
    if (column === "longdone") return "done";
    return column;
  }

  function setHorizon(on) {
    var next = { horizon: !!on };
    if (!on && taskStore.isLongTerm({ column: draft.column })) next.column = draft.column === "longdone" ? "done" : "inbox";
    setDraft(Object.assign({}, draft, next));
  }

  function openLong() {
    setZone("long");
    setMobileTab("long");
    resetDraft();
  }

  function closeLong() {
    setZone("board");
    setMobileTab(null);
    resetDraft();
  }

  function openComposer() {
    var horizon = zone === "long" || mobileTab === "long";
    setEditId(null);
    setSubDraft("");
    setDraft({
      title: "",
      notes: "",
      priority: "med",
      due: "",
      tags: "",
      column: horizon ? "long" : (activeMobileView && activeMobileView.id === "today" ? "today" : activeMobileView && activeMobileView.id === "done" ? "done" : "inbox"),
      subtasks: [],
      horizon: horizon,
    });
    setShowForm(true);
  }

  function saveTask(fromDraft) {
    var d = fromDraft && typeof fromDraft.title === "string" ? fromDraft : draft;
    if (!d.title || !d.title.trim()) return;
    var tags = (d.tags || "").split(",").map(function(s) { return s.trim(); }).filter(Boolean).slice(0, 4);
    var item = {
      id: editId || uid(),
      title: d.title.trim(),
      notes: (d.notes || "").trim(),
      priority: d.priority,
      due: d.due || null,
      tags: tags,
      subtasks: d.subtasks || [],
      column: columnForSave(d),
      created: editId ? undefined : Date.now(),
      updated: Date.now(),
    };
    var next;
    if (editId) {
      next = tasksRef.current.map(function(t) {
        return t.id === editId ? taskStore.touchTask(t, item) : t;
      });
    } else {
      next = tasksRef.current.concat([Object.assign({}, item, { created: Date.now() })]);
    }
    skipSaveRef.current = true;
    clearTimeout(saveTimerRef.current);
    persistNow(next).finally(function() {
      setTimeout(function() { skipSaveRef.current = false; }, 150);
    });
    resetDraft();
  }

  function startEdit(t) {
    setEditId(t.id);
    setDraft({
      title: t.title,
      notes: t.notes || "",
      priority: t.priority || "med",
      due: t.due || "",
      tags: (t.tags || []).join(", "),
      subtasks: (t.subtasks || []).slice(),
      column: t.column,
      horizon: taskStore.isLongTerm(t),
    });
    setShowForm(true);
  }

  function clearColumn(colId) {
    var list = tasksInCol(colId);
    if (!list.length) return;
    var label = colId === "inbox" ? "Inbox" : "Concluídas";
    if (!window.confirm("Apagar todas as " + list.length + " tarefas em «" + label + "»? Esta acção não pode ser desfeita.")) return;
    var ids = list.map(function(t) { return t.id; });
    var prev = tasksRef.current;
    var next = prev.filter(function(t) { return ids.indexOf(t.id) < 0; });
    skipSaveRef.current = true;
    clearTimeout(saveTimerRef.current);
    commitTasks(next);
    if (editId && ids.indexOf(editId) >= 0) resetDraft();
    taskStore.deleteTasksByIds(prev, ids).finally(function() {
      lastDeleteAt.current = Date.now();
      setTimeout(function() { skipSaveRef.current = false; }, 200);
    });
  }

  function deleteTask(id) {
    if (!window.confirm("Apagar esta tarefa?")) return;
    var prev = tasksRef.current;
    var next = prev.filter(function(t) { return t.id !== id; });
    skipSaveRef.current = true;
    clearTimeout(saveTimerRef.current);
    commitTasks(next);
    if (editId === id) resetDraft();
    taskStore.deleteTaskById(prev, id).finally(function() {
      lastDeleteAt.current = Date.now();
      setTimeout(function() { skipSaveRef.current = false; }, 200);
    });
  }

  function toggleDone(id) {
    setTasks(function(prev) {
      return prev.map(function(t) {
        if (t.id !== id) return t;
        if (t.column === "long") return taskStore.touchTask(t, { column: "longdone" });
        if (t.column === "longdone") return taskStore.touchTask(t, { column: "long" });
        if (t.column === "done") return taskStore.touchTask(t, { column: "today" });
        return taskStore.touchTask(t, { column: "done" });
      });
    });
  }

  function releaseToBoard(id) {
    setTasks(function(prev) {
      return prev.map(function(t) {
        if (t.id !== id) return t;
        var column = t.column === "longdone" ? "done" : "inbox";
        return taskStore.touchTask(t, { column: column });
      });
    });
  }

  function longTasksSorted() {
    var po = { high: 0, med: 1, low: 2 };
    return filtered.slice().sort(function(a, b) {
      var ad = a.column === "longdone" ? 1 : 0;
      var bd = b.column === "longdone" ? 1 : 0;
      if (ad !== bd) return ad - bd;
      return (po[a.priority] || 1) - (po[b.priority] || 1);
    });
  }

  function addSubtask() {
    if (!subDraft.trim()) return;
    setDraft(Object.assign({}, draft, {
      subtasks: (draft.subtasks || []).concat([{ id: uid(), title: subDraft.trim(), done: false }]),
    }));
    setSubDraft("");
  }

  function removeSubtask(id) {
    setDraft(Object.assign({}, draft, {
      subtasks: (draft.subtasks || []).filter(function(s) { return s.id !== id; }),
    }));
  }

  function toggleSubtask(taskId, subId) {
    setTasks(function(prev) {
      return prev.map(function(t) {
        if (t.id !== taskId) return t;
        return taskStore.touchTask(t, {
          subtasks: (t.subtasks || []).map(function(s) {
            return s.id === subId ? Object.assign({}, s, { done: !s.done }) : s;
          }),
        });
      });
    });
  }

  function onDrop(col, e) {
    e.preventDefault();
    var id = e.dataTransfer.getData("text/task-id");
    if (!id) return;
    moveTask(id, col);
  }

  function moveTask(id, col) {
    if (!id || !col) return;
    setTasks(function(prev) {
      return prev.map(function(t) { return t.id === id ? taskStore.touchTask(t, { column: col }) : t; });
    });
  }

  var tk = todayKey();

  return (
    <div className="mod-main tk-page" style={{ "--mc": ACCENT }}>
      <style>{TASKS_CSS}</style>
      <div className="ui-page">
      <header className="ui-head">
        {showLong ? (
          <HubBack label="Tarefas" onClick={closeLong} />
        ) : isMobile && mobileTab ? (
          <HubBack label="Listas" onClick={function() { setMobileTab(null); }} />
        ) : null}
        <h1 className="mod-h1">
          {showLong ? "Longo prazo" : isMobile && activeMobileView ? activeMobileView.label : "Tarefas"}
        </h1>
        {!(isMobile && !mobileTab) ? (
          <div className="tk-search-row">
            <input className="page-search" type="search" aria-label="Procurar tarefas" value={query} onChange={function(e) { setQuery(e.target.value); }} placeholder="Procurar" />
          </div>
        ) : null}
        {!(isMobile && !mobileTab) && !showLong ? (
          <button type="button" className={"tk-focus-btn" + (focusToday ? " is-on" : "")} aria-pressed={focusToday} onClick={function() { setFocusToday(!focusToday); }}>
            Foco hoje
          </button>
        ) : null}
        {!showLong && !(isMobile && !mobileTab) ? (
          <button type="button" className="ui-line-btn" style={{ order: 3 }} onClick={openLong}>
            Longo prazo {stats.longTotal ? <span className="ui-pill" style={{ height: 20, padding: "0 7px", marginRight: -5 }}>{stats.longTotal}</span> : null}
          </button>
        ) : null}
        {!isMobile ? (
          <button type="button" className="tk-new-btn" onClick={openComposer}><PlusIcon />Nova tarefa</button>
        ) : null}
      </header>

      <div data-scrollable className="ui-page-body tk-body">
        {!loaded ? <PageLoader accent={ACCENT} lines={6} /> : (
        <>
        {syncWarn ? (
          <p className="tk-warn">{syncWarn}</p>
        ) : null}
        <div className="tk-sum">
          <div className="tk-progress" role="progressbar" aria-label="Concluídas" aria-valuemin={0} aria-valuemax={100} aria-valuenow={showLong ? stats.longPct : stats.pct}>
            <i style={{ width: (showLong ? stats.longPct : stats.pct) + "%" }} />
          </div>
          <p>{showLong
            ? <><b>{stats.longDone} de {stats.longTotal}</b> concluídas</>
            : <><b>{stats.done} de {stats.total}</b> concluídas, {stats.today} para hoje</>}</p>
        </div>

        {isMobile && !mobileTab ? (
          <div data-stagger className="tk-tabs">
            {MOBILE_VIEWS.map(function(v) {
              return (
                <button key={v.id} type="button" className="ui-card tk-tab" onClick={function() { setZone("board"); setMobileTab(v.id); }}>
                  <i><v.Icon size={20} /></i>
                  <span><p>{v.label}</p><small>{v.hint}</small></span>
                  <b>{countMobileView(v.id)}</b>
                </button>
              );
            })}
            <button type="button" className="ui-card tk-tab" onClick={openLong}>
              <i><ClockIcon size={20} /></i>
              <span><p>Longo prazo</p><small>Fora das listas do dia a dia</small></span>
              <b>{stats.longTotal}</b>
            </button>
          </div>
        ) : showLong ? (
          <div>
            <p className="tk-long-lead">Estas tarefas ficam só aqui, fora do quadro. Podes editá-las ou pô-las no quadro quando chegar a altura.</p>
            {stats.longDone > 0 ? (
              <div style={{ marginBottom: 14 }}>
                <button type="button" className="tk-clear" style={{ margin: "0 0 0 -10px" }} onClick={function() {
                  var list = tasksRef.current.filter(function(t) { return t.column === "longdone"; });
                  if (!list.length) return;
                  if (!window.confirm("Apagar as " + list.length + " tarefas de longo prazo já concluídas?")) return;
                  var ids = list.map(function(t) { return t.id; });
                  var prev = tasksRef.current;
                  skipSaveRef.current = true;
                  clearTimeout(saveTimerRef.current);
                  commitTasks(prev.filter(function(t) { return ids.indexOf(t.id) < 0; }));
                  if (editId && ids.indexOf(editId) >= 0) resetDraft();
                  taskStore.deleteTasksByIds(prev, ids).finally(function() {
                    lastDeleteAt.current = Date.now();
                    setTimeout(function() { skipSaveRef.current = false; }, 200);
                  });
                }}>Apagar concluídas</button>
              </div>
            ) : null}
            <div className="tk-long-list" data-stagger>
              {longTasksSorted().length === 0 ? (
                <p className="tk-empty">Ainda não há tarefas a longo prazo. Cria uma e marca «Longo prazo».</p>
              ) : longTasksSorted().map(function(t) {
                return (
                  <TaskCard key={t.id} task={t} col={t.column} isMobile={isMobile} lockDrag onEdit={startEdit} onDelete={deleteTask} onToggle={toggleDone} onRelease={releaseToBoard} onToggleSubtask={function(sid) { toggleSubtask(t.id, sid); }} />
                );
              })}
            </div>
          </div>
        ) : (
        <div className="tk-board">
          {visibleColumns.map(function(col) {
            var list = tasksInCol(col.id);
            var hoje = col.id === "today" ? hojeSections(list) : null;
            var mainList = hoje ? hoje.main : list;
            var weekList = hoje ? hoje.week : [];
            var colCount = mainList.length + weekList.length;
            return (
              <section key={col.id} className="tk-col" aria-label={col.label}
                onDragOver={function(e) { e.preventDefault(); e.currentTarget.classList.add("is-over"); }}
                onDragLeave={function(e) { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.classList.remove("is-over"); }}
                onDrop={function(e) { e.currentTarget.classList.remove("is-over"); onDrop(col.id, e); }}>
                <div className="tk-col-head">
                  {!isMobile ? <h2>{col.label}</h2> : null}
                  <span className="ui-pill">{colCount}</span>
                  {(col.id === "inbox" || col.id === "done") && list.length > 0 ? (
                    <button type="button" className="tk-clear" onClick={function() { clearColumn(col.id); }}>Apagar tudo</button>
                  ) : null}
                </div>
                <div data-stagger className="tk-cards">
                  {mainList.length === 0 && !weekList.length ? (
                    <p className="tk-empty">
                      {isMobile ? "Ainda não há tarefas aqui." : "Arrasta uma tarefa para aqui"}
                    </p>
                  ) : mainList.map(function(t) {
                    return (
                      <TaskCard key={t.id} task={t} col={col.id} isMobile={isMobile} lockDrag={touchCreate} onEdit={startEdit} onDelete={deleteTask} onToggle={toggleDone} onMove={moveTask} onToggleSubtask={function(sid) { toggleSubtask(t.id, sid); }} />
                    );
                  })}
                  {weekList.length ? (
                    <div className="tk-week">
                      <p className="tk-week-h">Esta semana</p>
                      {weekList.map(function(t) {
                        return (
                          <TaskCard key={t.id} task={t} col={t.column} when={dueDayLabel(t.due, tk)} isMobile={isMobile} lockDrag={touchCreate} onEdit={startEdit} onDelete={deleteTask} onToggle={toggleDone} onMove={moveTask} onToggleSubtask={function(sid) { toggleSubtask(t.id, sid); }} />
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              </section>
            );
          })}
        </div>
        )}
        </>
        )}
      </div>
      </div>

      {showForm ? (
        <div className="ui-sheet-bg" onClick={resetDraft}>
          <div className="ui-sheet" role="dialog" aria-modal="true" aria-label={editId ? "Editar tarefa" : "Nova tarefa"} onClick={function(e) { e.stopPropagation(); }}>
            <div className="ui-sheet-hd">
              <h2>{editId ? "Editar tarefa" : "Nova tarefa"}</h2>
              <button type="button" className="ui-x" aria-label="Fechar" onClick={resetDraft}><CloseIcon size={18} /></button>
            </div>
            <div className="ui-sheet-body">
            <input
              className="tk-in tk-sheet-title"
              value={draft.title}
              autoFocus
              placeholder="O que tens de fazer?"
              onChange={function(e) { setDraft(Object.assign({}, draft, { title: e.target.value })); }}
            />
            <p className="ui-lbl">Onde</p>
            {!draft.horizon ? (
              <div className="ui-chips">
                {COLUMNS.map(function(c) {
                  return (
                    <button key={c.id} type="button" className={"ui-chip" + (draft.column === c.id ? " is-on" : "")}
                      onClick={function() { setDraft(Object.assign({}, draft, { column: c.id, horizon: false })); }}>
                      {c.label}
                    </button>
                  );
                })}
              </div>
            ) : null}
            <button type="button" className={"tk-switch" + (draft.horizon ? " is-on" : "")} onClick={function() { setHorizon(!draft.horizon); }}>
              <span><b>Longo prazo</b><span>Fora do quadro diário</span></span>
              <i className="ui-switch" aria-hidden="true" />
            </button>
            <p className="ui-lbl">Prioridade</p>
            <div className="ui-chips">
              {PRIORITIES.map(function(p) {
                return (
                  <button key={p.id} type="button" className={"ui-chip" + (draft.priority === p.id ? " is-on" : "")}
                    onClick={function() { setDraft(Object.assign({}, draft, { priority: p.id })); }}>
                    {p.label}
                  </button>
                );
              })}
            </div>
            <p className="ui-lbl">Prazo e notas</p>
            <input className="tk-in ui-in" type="date" aria-label="Prazo" value={draft.due} onChange={function(e) { setDraft(Object.assign({}, draft, { due: e.target.value })); }} />
            <textarea className="tk-in ui-in" value={draft.notes} rows={2} placeholder="Notas" aria-label="Notas"
              onChange={function(e) { setDraft(Object.assign({}, draft, { notes: e.target.value })); }}
              style={{ marginTop: 8, resize: "vertical" }} />
            <p className="ui-lbl">Passos</p>
            {(draft.subtasks || []).length ? (
              <ul className="tk-draft-subs">
                {(draft.subtasks || []).map(function(st) {
                  return (
                    <li key={st.id} className="tk-draft-sub">
                      <span>{st.title}</span>
                      <button type="button" aria-label="Remover passo" onClick={function() { removeSubtask(st.id); }}><CloseIcon /></button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
            <div className="tk-sub-add">
              <input className="tk-in ui-in" value={subDraft} placeholder="Adicionar um passo"
                onChange={function(e) { setSubDraft(e.target.value); }}
                onKeyDown={function(e) {
                  if (e.key === "Enter") { e.preventDefault(); addSubtask(); }
                }} />
              <button type="button" className="ui-line-btn" style={{ minHeight: 42 }} onClick={addSubtask}>Adicionar</button>
            </div>
            </div>
            <div className="ui-sheet-foot">
              <button type="button" className="ui-line-btn" onClick={resetDraft}>Cancelar</button>
              <button type="button" className="tk-save" onClick={function() { saveTask(); }}>{editId ? "Guardar" : "Adicionar"}</button>
            </div>
          </div>
        </div>
      ) : null}

      {touchCreate ? (
        <button type="button" className="tk-fab" aria-label="Nova tarefa" onClick={openComposer}><PlusIcon size={24} /></button>
      ) : null}
    </div>
  );
}
