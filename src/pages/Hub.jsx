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
import Donut from "../components/hub/Donut";
import Segmented from "../components/Segmented";
import { HUB_CSS } from "../components/hub/hubCss";
import { readLocal } from "../lib/cloudStore";
import * as tasksStore from "../lib/tasksStore";
import * as journalStore from "../lib/journalStore";
import * as wishlistStore from "../lib/wishlistStore";
import * as financeStore from "../lib/financeStore";
import * as incomeStore from "../lib/incomeStore";
import * as projectModuleStore from "../lib/projectModuleStore";
import { categoryBreakdown, financeStats, sumRows } from "../lib/financeSequences";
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

function between(rows, from, to) {
  return (rows || []).filter(function(r) { return r.day >= from && r.day <= to; });
}

/** Variação em % face ao período anterior; null quando não há com que comparar. */
function change(now, before) {
  if (!before) return null;
  return (now - before) / Math.abs(before) * 100;
}

function activityRows(byDay, tasks, expenses, incomes) {
  var today = addDays(0), out = [];
  Object.keys(byDay).forEach(function(key) {
    if (key < today || key > addDays(14)) return;
    byDay[key].forEach(function(ev, i) {
      out.push({ id: "e" + key + i, kind: "evento", day: key, date: whenLabel(key), time: ev.allDay ? "" : (ev.time || ""), title: ev.title || "Evento", type: "Evento", detail: ev.allDay ? "Todo o dia" : "Calendário", state: key === today ? "Hoje" : "Marcado", tone: "is-orchid", path: "/calendar" });
    });
  });
  tasks.forEach(function(t) {
    if (t.column !== "today" && !(t.due && t.column !== "done")) return;
    var late = t.due && t.due < today;
    var key = t.due || today;
    out.push({ id: "t" + t.id, kind: "tarefa", day: key, date: whenLabel(key), time: "", title: t.title || "Tarefa", type: "Tarefa", detail: t.column === "today" ? "Lista Hoje" : "Com prazo", state: late ? "Atrasada" : t.column === "today" ? "Para hoje" : "Por fazer", tone: late ? "is-neg" : t.column === "today" ? "is-lime" : "", path: "/tasks" });
  });
  function money(rows, sign) {
    between(rows, addDays(-30), today).forEach(function(r) {
      var value = Number(r.amount) || 0;
      out.push({ id: (sign < 0 ? "x" : "i") + r.id, kind: "dinheiro", day: r.day, date: whenLabel(r.day), time: "", title: r.title || (sign < 0 ? "Gasto" : "Recurso"), type: sign < 0 ? "Gasto" : "Recurso", detail: (r.categories || [r.category]).filter(Boolean).join(", "), amount: value, value: (sign < 0 ? "−" : "+") + cents(value), state: sign < 0 ? "Pago" : "Recebido", tone: sign < 0 ? "" : "is-pos", path: "/finance" });
    });
  }
  money(expenses, -1);
  money(incomes, 1);
  return out;
}

var RANGES = [{ id: "7d", label: "7d" }, { id: "1m", label: "1m" }, { id: "3m", label: "3m" }];
var SERIES = [{ id: "foco", label: "Foco" }, { id: "gastos", label: "Gastos" }];

/** Agrupa um mapa dia→valor: 7 dias, 30 dias ou 13 semanas. */
function buckets(daily, range) {
  var out = [], i;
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

function GrowthCard(props) {
  var rangeS = useState("7d"), seriesS = useState("foco");
  var range = rangeS[0], series = seriesS[0];
  var focus = series === "foco";
  var items = useMemo(function() { return buckets(focus ? props.focusDaily : props.spentDaily, range); }, [focus, range, props.focusDaily, props.spentDaily]);
  var total = items.reduce(function(s, i) { return s + i.value; }, 0);
  return (
    <section className="ui-card hb-growth" aria-label={focus ? "Tempo de foco" : "Gastos"}>
      <div className="hb-head">
        <h2>{focus ? "Tempo de foco" : "Gastos"}</h2>
        <span className="hb-sum">{focus ? hours(total) : eur(total)}</span>
        <div className="hb-tools">
          <Segmented label="Dados" options={SERIES} value={series} onChange={seriesS[1]} />
          <Segmented label="Período" options={RANGES} value={range} onChange={rangeS[1]} />
        </div>
      </div>
      <BarChart key={series + range} items={items} format={focus ? hours : cents} unit={focus ? 60 : 1}
        axis={focus ? function(v) { return v >= 60 ? (Math.round(v / 6) / 10).toLocaleString("pt-PT") + " h" : Math.round(v) + " m"; } : function(v) { return (v < 10 ? Math.round(v * 10) / 10 : Math.round(v)).toLocaleString("pt-PT") + " €"; }} />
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

/** upGood: subir é bom (saldo, foco) ou mau (gastos). */
function deltaPill(pct, upGood, title) {
  if (pct == null || !isFinite(pct)) return null;
  var n = Math.round(pct);
  if (Math.abs(n) > 999) n = n > 0 ? 999 : -999;
  return { text: (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n) + "%", tone: n === 0 ? "" : (n > 0) === upGood ? "is-pos" : "is-neg", title: title };
}

/** pull: vai à nuvem buscar os movimentos; só é preciso ao abrir. */
async function loadSnapshot(pull) {
  var today = dayKey();
  var tasks = [];
  var events = [];
  var byDay = {};
  var spaces = [];
  var items = [];
  var projects = [];
  var expenses = [];
  var incomes = [];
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
  try { projects = await readLocal("sinapse-projects-v1", []); } catch (e) {}
  try { expenses = await (pull ? financeStore.pullExpenses() : financeStore.loadExpenses()); } catch (e) {}
  try { incomes = await (pull ? incomeStore.pullIncomes() : incomeStore.loadIncomes()); } catch (e) {}
  try { metrics = await focusStore.loadMetrics(); } catch (e) {}

  var boardTasks = (tasks || []).filter(function(t) {
    return t.column === "inbox" || t.column === "today";
  });
  var dueToday = (tasks || []).filter(function(t) { return t.column === "today"; });
  var wishOpen = (items || []).filter(function(i) { return !i.purchased; });
  var stats = financeStats(expenses, incomes);
  events.sort(function(a, b) {
    if (a.allDay && !b.allDay) return -1;
    if (!a.allDay && b.allDay) return 1;
    return String(a.time || "").localeCompare(String(b.time || ""));
  });

  var resaleId = null;
  var resalePath = "/projects";
  var lucro = null;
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
  if (stockData && stockData.items && stockData.items.length) lucro = projectModuleStore.stockStats(stockData).lucroTotal;

  var focusDaily = {}, spentDaily = {};
  metrics.forEach(function(m) { focusDaily[m.day_key] = (focusDaily[m.day_key] || 0) + (Number(m.minutes) || 0); });
  expenses.forEach(function(r) { spentDaily[r.day] = (spentDaily[r.day] || 0) + (Number(r.amount) || 0); });
  function focusSum(from, to) {
    return Object.keys(focusDaily).reduce(function(s, k) { return k >= from && k <= to ? s + focusDaily[k] : s; }, 0);
  }
  var ex30 = between(expenses, addDays(-29), today), exPrev = between(expenses, addDays(-59), addDays(-30));
  var net30 = sumRows(between(incomes, addDays(-29), today)) - sumRows(ex30);
  var netPrev = sumRows(between(incomes, addDays(-59), addDays(-30))) - sumRows(exPrev);

  return {
    today: today,
    net30: net30,
    netChange: change(net30, netPrev),
    spent30: sumRows(ex30),
    spentChange: change(sumRows(ex30), sumRows(exPrev)),
    focus7: focusSum(addDays(-6), today),
    focusChange: change(focusSum(addDays(-6), today), focusSum(addDays(-13), addDays(-7))),
    focusDaily: focusDaily,
    spentDaily: spentDaily,
    categories: categoryBreakdown(ex30),
    late: (tasks || []).filter(function(t) { return t.due && t.due < today && t.column !== "done"; }).length,
    activity: activityRows(byDay, tasks || [], expenses, incomes),
    openTasks: boardTasks.length,
    dueTodayCount: dueToday.length,
    dueToday: dueToday.slice(0, 12),
    events: events.slice(0, 6),
    byDay: byDay,
    notes: (spaces || []).length,
    wishes: wishOpen.length,
    projects: (projects || []).length,
    saldo: stats.saldo,
    lucro: lucro,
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
    function ler(pull) {
      if (aLer) { outraVez = true; return; }
      aLer = true;
      loadSnapshot(pull === true).then(function(s) { if (alive) setSnap(s); }).catch(function() {}).finally(function() {
        aLer = false;
        if (outraVez && alive) { outraVez = false; ler(); }
      });
    }
    ler(true);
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
          <div className="hb-stats" aria-hidden="true">
            {[0, 1, 2, 3].map(function(i) { return <div key={i} className="ui-card hb-stat skel" />; })}
          </div>
        ) : (
          <div className="hb-main" data-stagger>
            <div className={"hb-stats" + (snap.lucro != null ? " is-five" : "")}>
              <Stat label="Saldo, 30 dias" value={eur(snap.net30)} pill={deltaPill(snap.netChange, true, "Face aos 30 dias anteriores")} onClick={function() { navigate("/finance"); }} />
              <Stat label="Gastos, 30 dias" value={eur(snap.spent30)} pill={deltaPill(snap.spentChange, false, "Face aos 30 dias anteriores")} onClick={function() { navigate("/finance"); }} />
              <Stat label="Foco, 7 dias" value={hours(snap.focus7)} pill={deltaPill(snap.focusChange, true, "Face aos 7 dias anteriores")} onClick={function() { navigate("/focus"); }} />
              <Stat label="Tarefas abertas" value={snap.openTasks} pill={snap.late ? { text: snap.late + (snap.late === 1 ? " atrasada" : " atrasadas"), tone: "is-neg" } : snap.dueTodayCount ? { text: snap.dueTodayCount + " hoje", tone: "is-lime" } : null} onClick={function() { navigate("/tasks"); }} />
              {snap.lucro != null ? <Stat label="Lucro da loja" value={eur(snap.lucro)} onClick={function() { navigate(snap.resalePath || "/projects"); }} /> : null}
            </div>
            <WeekStrip byDay={snap.byDay} onOpen={function() { navigate("/calendar"); }} />
            <div className="hb-duo">
              <GrowthCard focusDaily={snap.focusDaily} spentDaily={snap.spentDaily} />
              <section className="ui-card hb-break" aria-label="Gastos por categoria">
                <button type="button" className="hb-head hb-head-btn" onClick={function() { navigate("/finance"); }}><h2>Para onde vai</h2><span aria-hidden="true">›</span></button>
                {snap.categories.length ? <Donut items={snap.categories} format={eur} /> : <p className="hb-empty">Sem gastos nos últimos 30 dias.</p>}
              </section>
            </div>
            <Activity rows={snap.activity} today={snap.today} onOpen={navigate} />
            <p className="hb-foot">{snap.projects + " projetos, " + snap.notes + " notas e " + snap.wishes + " na wishlist"}</p>
          </div>
        )}
      </div>
    </div>
  );
}
