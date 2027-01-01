/* eslint-disable no-unused-vars, no-empty */
import { useState, useEffect, useMemo, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/AuthContext";
import { MICRO_CSS } from "../lib/microUi";
import { onSync } from "../lib/syncEvents";
import * as focusStore from "../lib/focusStore";
import UserMenu from "../components/UserMenu";
import Activity from "../components/hub/Activity";
import BarChart from "../components/hub/BarChart";
import { GoalCard, LastSales, WaitingPairs } from "../components/hub/Store";
import Segmented from "../components/Segmented";
import { HUB_CSS } from "../components/hub/hubCss";
import { readLocal } from "../lib/cloudStore";
import * as tasksStore from "../lib/tasksStore";
import * as journalStore from "../lib/journalStore";
import * as wishlistStore from "../lib/wishlistStore";
import * as synapseStore from "../lib/synapseStore";
import * as projectModuleStore from "../lib/projectModuleStore";
import { resaleOverview } from "../lib/resaleStats";
import { readStockUi, writeStockUi } from "../lib/stockUi";
import {
  loadHubOrder,
  saveHubOrder,
  loadHidden,
  saveHidden,
  NAV_EVENT,
} from "../lib/navModules.jsx";
import { loadNotesLock, patchPrefs } from "../lib/prefsStore";
import { PHONE_BP } from "../lib/mobileUi";

function pad2(n) { return n < 10 ? "0" + n : "" + n; }
function dayKey(d) {
  d = d || new Date();
  return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
}
function eur(v) {
  var n = Math.round(Number(v) || 0);
  return n.toLocaleString("pt-PT", { maximumFractionDigits: 0, minimumFractionDigits: 0, useGrouping: false }) + " €";
}
function cents(v) {
  return (Number(v) || 0).toLocaleString("pt-PT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}
function canDesktopReorder() {
  try { return window.matchMedia("(hover: hover) and (pointer: fine)").matches; } catch (e) { return true; }
}

function NotesLockSetting() {
  var draftS = useState("");
  var msgS = useState("");
  var showS = useState(false);
  var draft = draftS[0], setDraft = draftS[1];
  var msg = msgS[0], setMsg = msgS[1];
  var show = showS[0], setShow = showS[1];

  useEffect(function() {
    var alive = true;
    loadNotesLock().then(function(value) { if (alive) setDraft(value || "eeeeee"); });
    return function() { alive = false; };
  }, []);

  function save(e) {
    e.preventDefault();
    var next = (draft || "").trim();
    if (!next) {
      setMsg("Escreve uma palavra-passe.");
      return;
    }
    patchPrefs({ notesLock: next });
    setDraft(next);
    setMsg("Guardada. Fica igual nos outros dispositivos.");
  }

  return (
    <form className="hb-lock" onSubmit={save}>
      <h2>Notas ocultas</h2>
      <p>Palavra-passe para voltar a ver uma nota ocultada. A predefinida é eeeeee.</p>
      <div className="hb-lock-row">
        <input
          className="ui-in"
          type={show ? "text" : "password"}
          autoComplete="new-password"
          aria-label="Palavra-passe das notas"
          value={draft}
          onChange={function(e) { setDraft(e.target.value); if (msg) setMsg(""); }}
        />
        <button type="button" className="ui-line-btn" onClick={function() { setShow(!show); }}>{show ? "Esconder" : "Mostrar"}</button>
      </div>
      <button type="submit" className="ui-line-btn is-primary">Guardar</button>
      {msg ? <p className="hb-lock-msg" role="status">{msg}</p> : null}
    </form>
  );
}
var MONTH_PT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
var WEEK_PT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function weekDays(now) {
  var date = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  var day = date.getDay();
  var diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  var out = [];
  for (var i = 0; i < 7; i++) {
    var d = new Date(date.getFullYear(), date.getMonth(), date.getDate() + i);
    out.push({ date: d, label: WEEK_PT[d.getDay()] });
  }
  return out;
}

function sortDayEvents(list) {
  return (list || []).slice().sort(function(a, b) {
    if (a.allDay && !b.allDay) return -1;
    if (!a.allDay && b.allDay) return 1;
    return String(a.time || "").localeCompare(String(b.time || ""));
  });
}

function WeekStrip(props) {
  var byDay = props.byDay || {};
  var today = dayKey();
  var selS = useState(today);
  var sel = selS[0], setSel = selS[1];
  var days = weekDays(new Date());
  var list = sortDayEvents(byDay[sel]);
  return (
    <section className="ui-card hub-week" aria-label="Semana">
      <div className="hub-week-days">
        {days.map(function(d) {
          var key = dayKey(d.date);
          var count = (byDay[key] || []).length;
          return (
            <button
              key={key}
              type="button"
              className={"hub-week-day" + (key === sel ? " is-on" : "") + (key === today ? " is-today" : "") + (count ? " has" : "")}
              aria-pressed={key === sel}
              onClick={function() { setSel(key); }}
            >
              <small>{d.label}</small>
              <b>{d.date.getDate()}</b>
              <span className="hub-week-dot" />
            </button>
          );
        })}
      </div>
      <div className="hub-week-list">
        {list.length ? list.map(function(ev, i) {
          return (
            <button key={i} type="button" className="hub-row" onClick={props.onOpen}>
              <p className="hub-row-t">{ev.title || "Evento"}</p>
              <span className="hub-row-m">{ev.allDay ? "todo o dia" : (ev.time || "")}</span>
            </button>
          );
        }) : <p className="hub-empty">Nada neste dia.</p>}
      </div>
    </section>
  );
}

function getGreeting() {
  var h = new Date().getHours();
  if (h < 6) return "Boa madrugada";
  if (h < 12) return "Bom dia";
  if (h < 20) return "Boa tarde";
  return "Boa noite";
}
function resaleScore(p) {
  var t = ((p && p.name) || "") + " " + ((p && p.description) || "");
  t = t.toLowerCase();
  if (/ressel|resell|ressell|resale|sapatilh|sneaker|t[eé]nis|flip|streetwear/.test(t)) return 2;
  if (p && p.modules && p.modules.stock) return 1;
  return 0;
}
function sneakerItems(data) {
  var names = ((data && data.items) || []).map(function(i) { return i.nome || i.name || ""; }).join(" ").toLowerCase();
  return /samba|jordan|nike|adidas|dunk|yeezy|sapatilh|air max|force|nb |new balance/.test(names);
}
function localStockBlobs() {
  var out = [];
  try {
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (!k || k.indexOf("project-module-v1:stock:") !== 0) continue;
      try {
        var data = JSON.parse(localStorage.getItem(k) || "{}");
        var parts = k.split(":");
        out.push({ id: parts[2], data: data });
      } catch (e) {}
    }
  } catch (e) {}
  return out;
}

function Clock() {
  var tS = useState(function() { return new Date(); });
  var time = tS[0], setTime = tS[1];
  useEffect(function() {
    var i = setInterval(function() { setTime(new Date()); }, 1000);
    return function() { clearInterval(i); };
  }, [setTime]);
  var h = pad2(time.getHours()), m = pad2(time.getMinutes());
  return (
    <p className="hb-date">
      {time.toLocaleDateString("pt-PT", { weekday: "long" })}, {time.toLocaleDateString("pt-PT", { day: "numeric", month: "long" })}
      <span className="hb-time">{h}:{m}</span>
    </p>
  );
}

function addDays(n) {
  var d = new Date();
  return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
}

function shortDate(key) {
  var d = new Date(key + "T12:00:00");
  return d.getDate() + " " + MONTH_PT[d.getMonth()];
}

function whenLabel(key) {
  if (key === addDays(0)) return "Hoje";
  if (key === addDays(1)) return "Amanhã";
  if (key === addDays(-1)) return "Ontem";
  return shortDate(key);
}

function hours(min) {
  var h = Math.floor(min / 60), m = Math.round(min % 60);
  if (!h) return m + " min";
  return h + " h" + (m ? " " + pad2(m) : "");
}

/** Variação em % face ao período anterior; null quando não há com que comparar. */
function change(now, before) {
  if (!before) return null;
  return (now - before) / Math.abs(before) * 100;
}

function activityRows(byDay, tasks) {
  var today = addDays(0), out = [];
  Object.keys(byDay).forEach(function(key) {
    if (key < today || key > addDays(14)) return;
    byDay[key].forEach(function(ev, i) {
      out.push({ id: "e" + key + i, kind: "evento", day: key, date: whenLabel(key), time: ev.allDay ? "" : (ev.time || ""), title: ev.title || "Evento", type: "Evento", detail: ev.allDay ? "Todo o dia" : "Calendário", state: key === today ? "Hoje" : "Marcado", tone: "is-accent", path: "/calendar" });
    });
  });
  tasks.forEach(function(t) {
    if (t.column !== "today" && !(t.due && t.column !== "done")) return;
    var late = t.due && t.due < today;
    var key = t.due || today;
    out.push({ id: "t" + t.id, kind: "tarefa", day: key, date: whenLabel(key), time: "", title: t.title || "Tarefa", type: "Tarefa", detail: t.column === "today" ? "Lista Hoje" : "Com prazo", state: late ? "Atrasada" : t.column === "today" ? "Para hoje" : "Por fazer", tone: late ? "is-neg" : t.column === "today" ? "is-accent" : "", path: "/tasks" });
  });
  return out;
}

var RANGES = [{ id: "1m", label: "30 dias" }, { id: "3m", label: "3 meses" }, { id: "1a", label: "1 ano" }];
var SERIES = [{ id: "lucro", label: "Lucro" }, { id: "vendas", label: "Vendas" }];

/** Agrupa um mapa dia→valor: 7 ou 30 dias, 13 semanas ou 12 meses. */
function buckets(daily, range) {
  var out = [], i;
  if (range === "1a") {
    var now = new Date();
    for (i = 11; i >= 0; i--) {
      var first = new Date(now.getFullYear(), now.getMonth() - i, 1);
      var prefix = dayKey(first).slice(0, 7);
      var month = Object.keys(daily).reduce(function(s, k) { return k.slice(0, 7) === prefix ? s + daily[k] : s; }, 0);
      out.push({ key: prefix, label: MONTH_PT[first.getMonth()], full: MONTH_PT[first.getMonth()] + " " + first.getFullYear(), value: month });
    }
    return out;
  }
  if (range === "3m") {
    for (i = 12; i >= 0; i--) {
      var sum = 0;
      for (var d = 6; d >= 0; d--) sum += daily[addDays(-(i * 7 + d))] || 0;
      var from = addDays(-(i * 7 + 6)), to = addDays(-i * 7);
      out.push({ key: from, label: i % 2 ? "" : shortDate(to), full: shortDate(from) + " a " + shortDate(to), value: sum });
    }
    return out;
  }
  var n = range === "1m" ? 30 : 7;
  for (i = n - 1; i >= 0; i--) {
    var key = addDays(-i), date = new Date(key + "T12:00:00");
    out.push({ key: key, label: n === 7 ? WEEK_PT[date.getDay()] : i % 5 ? "" : shortDate(key), full: WEEK_PT[date.getDay()] + ", " + shortDate(key), value: daily[key] || 0 });
  }
  return out;
}

function pairs(n) {
  return Math.round(n) + (Math.round(n) === 1 ? " par" : " pares");
}

/** Lucro e vendas da loja. Com os valores escondidos só se vê o número de vendas. */
function StoreChart(props) {
  var rangeS = useState("3m"), seriesS = useState("lucro");
  var range = rangeS[0], series = props.hidden ? "vendas" : seriesS[0];
  var money = series === "lucro";
  var items = useMemo(function() { return buckets(props.daily[series], range); }, [series, range, props.daily]);
  var total = items.reduce(function(s, i) { return s + i.value; }, 0);
  return (
    <section className="ui-card hb-growth" aria-label={money ? "Lucro da loja" : "Vendas da loja"}>
      <div className="hb-head">
        <h2>{money ? "Lucro da loja" : "Vendas da loja"}</h2>
        <span className="hb-sum">{money ? eur(total) : pairs(total)}</span>
        <div className="hb-tools">
          {props.hidden ? null : <Segmented label="Dados" options={SERIES} value={series} onChange={seriesS[1]} />}
          <Segmented label="Período" options={RANGES} value={range} onChange={rangeS[1]} />
        </div>
      </div>
      <BarChart key={series + range} items={items} format={money ? cents : pairs}
        axis={function(v) { return money ? Math.round(v).toLocaleString("pt-PT") + " €" : (Math.round(v * 10) / 10).toLocaleString("pt-PT"); }} />
    </section>
  );
}

/** Sem loja com dados, o Início mostra o foco da semana. */
function FocusChart(props) {
  var items = useMemo(function() { return buckets(props.daily, "7d"); }, [props.daily]);
  return (
    <section className="ui-card hb-growth" aria-label="Tempo de foco">
      <div className="hb-head">
        <h2>Tempo de foco</h2>
        <span className="hb-sum">{hours(items.reduce(function(s, i) { return s + i.value; }, 0))}</span>
      </div>
      <BarChart items={items} format={hours} unit={60}
        axis={function(v) { return v >= 60 ? (Math.round(v / 6) / 10).toLocaleString("pt-PT") + " h" : Math.round(v) + " m"; }} />
    </section>
  );
}

function Stat(props) {
  var pill = props.pill;
  return (
    <button type="button" className="ui-card hb-stat" onClick={props.onClick}>
      <span className="hb-stat-k">{props.label}</span>
      <span className="hb-stat-v"><b>{props.value}</b>{pill ? <i className={"ui-pill " + (pill.tone || "")} title={pill.title}>{pill.text}</i> : null}</span>
    </button>
  );
}

function deltaPill(pct, title) {
  if (pct == null || !isFinite(pct)) return null;
  var n = Math.round(pct);
  if (Math.abs(n) > 999) n = n > 0 ? 999 : -999;
  return { text: (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n) + "%", tone: n === 0 ? "" : n > 0 ? "is-pos" : "is-neg", title: title };
}

async function loadSnapshot() {
  var today = dayKey();
  var tasks = [];
  var events = [];
  var byDay = {};
  var spaces = [];
  var items = [];
  var projects = [];
  var metrics = [];
  try { tasks = await tasksStore.pullTasks(); } catch (e) {
    try { tasks = await tasksStore.loadTasksLocal(); } catch (err) {}
  }
  try {
    var raw = await readLocal("sinapse-calendar-v3", []);
    function pushEv(key, r) {
      if (!key) return;
      var ev = { title: r.title, time: r.time, allDay: !!(r.allDay || r.all_day) };
      if (!byDay[key]) byDay[key] = [];
      byDay[key].push(ev);
    }
    if (raw && !Array.isArray(raw) && typeof raw === "object") {
      Object.keys(raw).forEach(function(k) {
        (raw[k] || []).forEach(function(r) { pushEv(k, r); });
      });
    } else {
      (raw || []).forEach(function(r) { pushEv(r.day_key || r.dayKey, r); });
    }
    Object.keys(byDay).forEach(function(k) { byDay[k] = sortDayEvents(byDay[k]); });
    events = (byDay[today] || []).slice();
  } catch (e) {}
  try { spaces = await journalStore.loadSpacesLocal(); } catch (e) {}
  try { items = await wishlistStore.loadItemsLocal(); } catch (e) {}
  try {
    projects = await readLocal("sinapse-projects-v1", []);
    if (!projects || !projects.length) projects = await synapseStore.loadProjects();
  } catch (e) {}
  try { metrics = await focusStore.loadMetrics(); } catch (e) {}

  var boardTasks = (tasks || []).filter(function(t) {
    return t.column === "inbox" || t.column === "today";
  });
  var dueToday = (tasks || []).filter(function(t) { return t.column === "today"; });
  var wishOpen = (items || []).filter(function(i) { return !i.purchased; });
  events.sort(function(a, b) {
    if (a.allDay && !b.allDay) return -1;
    if (!a.allDay && b.allDay) return 1;
    return String(a.time || "").localeCompare(String(b.time || ""));
  });

  var resaleId = null;
  var resalePath = "/projects";
  var ranked = (projects || []).map(function(p) {
    return { p: p, s: resaleScore(p) };
  }).filter(function(x) { return x.s > 0; }).sort(function(a, b) { return b.s - a.s; });
  var blobs = localStockBlobs();
  var stockData = null;
  blobs.forEach(function(b) {
    if (!stockData || sneakerItems(b.data)) stockData = b.data;
  });
  if (ranked.length) {
    resaleId = ranked[0].p.id;
    resalePath = "/projects/" + ranked[0].p.id + ((ranked[0].p.modules && ranked[0].p.modules.stock) ? "/stock" : "");
    try {
      var pulled = await projectModuleStore.loadStock(ranked[0].p.id);
      if (pulled && pulled.items && pulled.items.length) stockData = pulled;
    } catch (e) {}
  } else if (blobs.length === 1 && (projects || []).length === 1) {
    resaleId = projects[0].id;
    resalePath = "/projects/" + projects[0].id;
  }
  var store = stockData && stockData.items && stockData.items.length ? resaleOverview(stockData, today) : null;

  var focusDaily = {};
  metrics.forEach(function(m) { focusDaily[m.day_key] = (focusDaily[m.day_key] || 0) + (Number(m.minutes) || 0); });
  function focusSum(from, to) {
    return Object.keys(focusDaily).reduce(function(s, k) { return k >= from && k <= to ? s + focusDaily[k] : s; }, 0);
  }
  return {
    today: today,
    focus7: focusSum(addDays(-6), today),
    focusChange: change(focusSum(addDays(-6), today), focusSum(addDays(-13), addDays(-7))),
    focusDaily: focusDaily,
    late: (tasks || []).filter(function(t) { return t.due && t.due < today && t.column !== "done"; }).length,
    activity: activityRows(byDay, tasks || []),
    openTasks: boardTasks.length,
    dueTodayCount: dueToday.length,
    dueToday: dueToday.slice(0, 12),
    events: events.slice(0, 6),
    byDay: byDay,
    notes: (spaces || []).length,
    wishes: wishOpen.length,
    projects: (projects || []).length,
    store: store,
    resalePath: resalePath,
    resaleId: resaleId,
  };
}

export default function Hub() {
  var navigate = useNavigate();
  var loc = useLocation();
  var auth = useAuth();
  var vwS = useState(window.innerWidth);
  var isMobile = vwS[0] < PHONE_BP;
  var screen = /view=settings/.test(loc.search || "") ? "settings" : "hub";

  useEffect(function() {
    function onResize() { vwS[1](window.innerWidth); }
    window.addEventListener("resize", onResize);
    return function() { window.removeEventListener("resize", onResize); };
  }, []);

  var who = auth.user && auth.user.email ? auth.user.email.split("@")[0] : "Martim";
  who = who.charAt(0).toUpperCase() + who.slice(1);
  var canReorder = !isMobile && canDesktopReorder();
  var modsS = useState(loadHubOrder);
  var mods = modsS[0], setMods = modsS[1];
  var hiddenS = useState(loadHidden);
  var hidden = hiddenS[0], setHidden = hiddenS[1];

  useEffect(function() {
    function onNav() {
      setMods(loadHubOrder());
      setHidden(loadHidden());
    }
    window.addEventListener(NAV_EVENT, onNav);
    return function() { window.removeEventListener(NAV_EVENT, onNav); };
  }, []);

  var hiddenSet = {};
  hidden.forEach(function(id) { hiddenSet[id] = true; });
  var snapS = useState(null);
  var snap = snapS[0], setSnap = snapS[1];
  var dragIdS = useState(null);
  var dragId = dragIdS[0], setDragId = dragIdS[1];
  var overIdS = useState(null);
  var overId = overIdS[0], setOverId = overIdS[1];
  var dragLockRef = useRef(false);
  var dragIdRef = useRef(null);

  useEffect(function() {
    var alive = true;
    var aLer = false;
    var outraVez = false;
    function ler() {
      if (aLer) { outraVez = true; return; }
      aLer = true;
      loadSnapshot().then(function(s) { if (alive) setSnap(s); }).catch(function() {}).finally(function() {
        aLer = false;
        if (outraVez && alive) { outraVez = false; ler(); }
      });
    }
    ler();
    var id = setInterval(ler, 20000);
    window.addEventListener("focus", ler);
    var soon = 0;
    var off = onSync(function() {
      clearTimeout(soon);
      soon = setTimeout(ler, 400);
    });
    return function() {
      alive = false;
      clearInterval(id);
      clearTimeout(soon);
      off();
      window.removeEventListener("focus", ler);
    };
  }, []);

  function toggleModule(id) {
    setHidden(function(prev) {
      var next = prev.indexOf(id) >= 0
        ? prev.filter(function(x) { return x !== id; })
        : prev.concat([id]);
      saveHidden(next);
      return next;
    });
  }

  function moveModule(fromId, toId) {
    if (!fromId || !toId || fromId === toId) return;
    setMods(function(prev) {
      var next = prev.slice();
      var from = -1, to = -1;
      next.forEach(function(m, i) {
        if (m.id === fromId) from = i;
        if (m.id === toId) to = i;
      });
      if (from < 0 || to < 0) return prev;
      var item = next.splice(from, 1)[0];
      next.splice(to, 0, item);
      saveHubOrder(next);
      return next;
    });
  }

  var hideS = useState({});
  var resaleId = snap && snap.resaleId;
  var hideValues = !!resaleId && (hideS[0][resaleId] != null ? hideS[0][resaleId] : readStockUi(resaleId).hidden);
  function toggleValues() {
    var next = {};
    next[resaleId] = !hideValues;
    writeStockUi(resaleId, { hidden: !hideValues });
    hideS[1](next);
  }
  var store = snap && snap.store;
  var focusStat = snap ? <Stat label="Foco, 7 dias" value={hours(snap.focus7)} pill={deltaPill(snap.focusChange, "Face aos 7 dias anteriores")} onClick={function() { navigate("/focus"); }} /> : null;
  var taskStat = snap ? <Stat label="Tarefas abertas" value={snap.openTasks} pill={snap.late ? { text: snap.late + (snap.late === 1 ? " atrasada" : " atrasadas"), tone: "is-neg" } : snap.dueTodayCount ? { text: snap.dueTodayCount + " hoje", tone: "is-accent" } : null} onClick={function() { navigate("/tasks"); }} /> : null;
  function openStore() { navigate(snap.resalePath || "/projects"); }

  var settings = screen === "settings";
  return (
    <div className="hub-root hub-scroll" data-scrollable>
      <style>{MICRO_CSS + HUB_CSS}</style>
      <div className={"hub-inner" + (settings ? " is-settings" : "")}>
        <header className="hb-top">
          <div>
            <h1>{settings ? "Definições" : getGreeting() + ", " + who}</h1>
            {settings ? <p className="hb-date">A barra lateral, as notas ocultas e os atalhos.</p> : <Clock />}
          </div>
          <UserMenu />
        </header>

        {settings ? (
          <div className="hb-set">
            <section className="ui-card" aria-label="Módulos">
              <div className="hb-head"><h2>Módulos na barra</h2></div>
              <p className="hb-lead">Ocultar um módulo não apaga nada. {canReorder ? "Arrasta para mudar a ordem." : ""}</p>
              {mods.map(function(mod) {
                var on = !hiddenSet[mod.id];
                return (
                  <div
                    key={mod.id}
                    className={"hb-tog" + (dragId === mod.id ? " is-dragging" : "") + (overId === mod.id && dragId && dragId !== mod.id ? " is-over" : "") + (on ? "" : " is-off")}
                    draggable={canReorder}
                    onDragStart={function(e) {
                      if (!canReorder) { e.preventDefault(); return; }
                      dragLockRef.current = true;
                      dragIdRef.current = mod.id;
                      setDragId(mod.id);
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", mod.id);
                    }}
                    onDragOver={function(e) {
                      if (!canReorder) return;
                      e.preventDefault();
                      setOverId(mod.id);
                    }}
                    onDrop={function(e) {
                      if (!canReorder) return;
                      e.preventDefault();
                      moveModule(dragIdRef.current, mod.id);
                      setDragId(null);
                      setOverId(null);
                    }}
                    onDragEnd={function() {
                      dragIdRef.current = null;
                      setDragId(null);
                      setOverId(null);
                      setTimeout(function() { dragLockRef.current = false; }, 150);
                    }}
                  >
                    <span className="hb-tog-ic" aria-hidden="true"><mod.Icon /></span>
                    <span className="hb-tog-t"><b>{mod.name}</b><span>{mod.desc}</span></span>
                    <button type="button" role="switch" aria-checked={on} aria-label={mod.name + " na barra"} className={"hb-switch" + (on ? " is-on" : "")} onClick={function() { toggleModule(mod.id); }}><i /></button>
                  </div>
                );
              })}
            </section>
            <div className="hb-set-side">
              <section className="ui-card" aria-label="Notas ocultas"><NotesLockSetting /></section>
              <button type="button" className="ui-card hb-go" onClick={function() { navigate("/quick"); }}>
                <span><b>Atalhos iPhone</b><span>Regista gastos e recursos num toque, com o modelo para a app Atalhos.</span></span>
                <span aria-hidden="true">›</span>
              </button>
            </div>
          </div>
        ) : !snap ? (
          <div className="hb-stats is-five" aria-hidden="true">
            {[0, 1, 2, 3, 4].map(function(i) { return <div key={i} className="ui-card hb-stat skel" />; })}
          </div>
        ) : (
          <div className="hb-main" data-stagger>
            {store ? (
              <div className="hb-stats is-five">
                <Stat label="Lucro, 30 dias" value={hideValues ? "•••" : eur(store.now.lucro)} pill={hideValues ? null : deltaPill(change(store.now.lucro, store.before.lucro), "Face aos 30 dias anteriores")} onClick={openStore} />
                <Stat label="Vendas, 30 dias" value={store.now.vendas} pill={deltaPill(change(store.now.vendas, store.before.vendas), "Face aos 30 dias anteriores")} onClick={openStore} />
                <Stat label="Margem, 30 dias" value={hideValues ? "•••" : store.now.margem == null ? "Sem vendas" : Math.round(store.now.margem) + "%"} onClick={openStore} />
                <Stat label="Pares em stock" value={store.emStock} pill={store.aCaminho ? { text: store.aCaminho + " a caminho", tone: "is-accent" } : null} onClick={openStore} />
                <Stat label="Investido em stock" value={hideValues ? "•••" : eur(store.capital)} onClick={openStore} />
              </div>
            ) : (
              <div className="hb-stats is-three">
                {focusStat}{taskStat}
                <Stat label="Eventos hoje" value={snap.events.length} onClick={function() { navigate("/calendar"); }} />
              </div>
            )}
            {store ? (
              <>
                <div className="hb-duo">
                  <StoreChart daily={store.daily} hidden={hideValues} />
                  <GoalCard store={store} hidden={hideValues} onToggle={resaleId ? toggleValues : null} eur={eur} />
                </div>
                <div className="hb-half">
                  <WaitingPairs rows={store.parados} hidden={hideValues} onOpen={openStore} eur={eur} />
                  <LastSales rows={store.vendas} hidden={hideValues} onOpen={openStore} eur={eur} when={whenLabel} />
                </div>
              </>
            ) : <FocusChart daily={snap.focusDaily} />}
            <WeekStrip byDay={snap.byDay} onOpen={function() { navigate("/calendar"); }} />
            <Activity rows={snap.activity} today={snap.today} onOpen={navigate} />
            {store ? <div className="hb-stats is-two">{focusStat}{taskStat}</div> : null}
            <p className="hb-foot">{snap.projects + " projetos, " + snap.notes + " notas e " + snap.wishes + " na wishlist"}</p>
          </div>
        )}
      </div>
    </div>
  );
}
