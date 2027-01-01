import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Segmented from "../components/Segmented";
import { PageLoader } from "../components/PageLoader";
import * as calendarStore from "../lib/calendarStore";
import * as tasksStore from "../lib/tasksStore";
import { dayKey } from "../lib/focusStore";
import { buildBrief } from "../lib/voiceBrief";
import { flatEvents } from "../lib/voiceExecute";

/** A Sina deixa aqui o dia ou a semana que pediste. */
var KEY = "sinapse-voice-report";

var CSS = [
  ".br{height:100%;min-height:0;overflow-y:auto;color:var(--text)}",
  ".br-range{margin-top:3px;font-size:14.5px;color:var(--muted)}",
  ".br-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px;margin-bottom:16px}",
  ".br-days button{display:flex;flex-direction:column;align-items:center;gap:5px;min-height:82px;padding:11px 4px;border:1px solid var(--line);border-radius:var(--radius-md);background:var(--card);color:var(--text);cursor:pointer;transition:border-color var(--dur) var(--ease)}",
  ".br-days button:hover{border-color:var(--line-2)}",
  ".br-days button.is-on{border-color:transparent;background:rgba(215,139,247,.18);color:#e9c2fb}",
  ".br-days span{font-size:13.5px;color:var(--muted)}",
  ".br-days .is-on span{color:inherit}",
  ".br-days b{font-size:21px;font-weight:350;line-height:1.1;font-variant-numeric:tabular-nums}",
  ".br-days .is-today b{color:var(--lime)}",
  ".br-days i{display:flex;gap:3px;height:5px}",
  ".br-days i u{width:5px;height:5px;border-radius:50%;background:var(--muted)}",
  ".br-two{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:16px;align-items:start}",
  ".br-col{display:flex;flex-direction:column;gap:16px;min-width:0}",
  ".br-card{min-width:0;padding:20px;border:1px solid var(--line);border-radius:var(--radius-lg);background:var(--card)}",
  ".br-card h2{margin-bottom:8px;font-size:18px;font-weight:400}",
  ".br-lead{font-size:19px;font-weight:350;line-height:1.5;letter-spacing:-.01em}",
  ".br-row{display:flex;align-items:center;gap:14px;width:100%;min-height:52px;padding:8px 0;border:none;border-top:1px solid var(--line);background:none;color:var(--text);font-size:15.5px;line-height:1.35;text-align:left;cursor:pointer}",
  ".br-row:first-of-type{border-top:none}",
  ".br-row:hover span{text-decoration:underline;text-underline-offset:3px}",
  ".br-row time{flex-shrink:0;width:78px;font-size:14.5px;color:var(--mc);font-variant-numeric:tabular-nums}",
  ".br-row>i{flex-shrink:0;width:18px;height:18px;border:1.5px solid rgba(255,255,255,.28);border-radius:50%}",
  ".br-row span{flex:1;min-width:0}",
  ".br-row small{flex-shrink:0;font-size:13.5px;color:var(--faint)}",
  ".br-row small.is-late{color:var(--warn)}",
  ".br-free{padding:10px 0;font-size:15px;color:var(--faint)}",
  "@media(max-width:1199px){.br-two{grid-template-columns:minmax(0,1fr)}}",
  "@media(max-width:719px){.br-days{gap:5px}.br-days button{min-height:72px;padding:9px 0;border-radius:14px}.br-days b{font-size:18px}.br-two,.br-col{gap:12px}.br-card{padding:16px}.br-lead{font-size:17.5px}.br-row time{width:66px}}",
].join("");

function readAsked() {
  try {
    var data = JSON.parse(sessionStorage.getItem(KEY) || "null");
    return data && data.focus ? { scope: data.scope, focus: data.focus } : null;
  } catch {
    return null;
  }
}

function cap(text) {
  var value = String(text || "");
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : "";
}

function loadSources() {
  return Promise.all([
    tasksStore.loadTasksLocal().catch(function() { return []; }),
    calendarStore.loadEvents().then(flatEvents).catch(function() { return []; }),
  ]).then(function(res) { return { tasks: res[0], events: res[1] }; });
}

export default function Brief() {
  var navigate = useNavigate();
  var today = dayKey();
  var viewS = useState(function() { return readAsked() || { scope: "dia", focus: today }; });
  var view = viewS[0], setView = viewS[1];
  var dataS = useState(null);
  var data = dataS[0], setData = dataS[1];

  useEffect(function() {
    var alive = true;
    function load() {
      loadSources().then(function(next) { if (alive) setData(next); });
    }
    function asked() {
      var next = readAsked();
      if (next) setView(next);
      load();
    }
    load();
    window.addEventListener("sinapse-voice-report", asked);
    return function() { alive = false; window.removeEventListener("sinapse-voice-report", asked); };
  }, [setData, setView]);

  var report = useMemo(function() {
    return data ? buildBrief(data.tasks, data.events, today, view.scope, view.focus) : null;
  }, [data, today, view]);

  if (!report) return <div className="pl-screen"><PageLoader label="Relatório" /></div>;

  var week = view.scope === "semana";
  var shown = week ? report.days : report.days.filter(function(d) { return d.iso === view.focus; });
  var late = week || view.focus === today ? report.overdue : [];

  return (
    <div className="br" data-scrollable>
      <style>{CSS}</style>
      <div className="ui-page">
        <header className="ui-head">
          <div>
            <h1 className="mod-h1">{week ? "Esta semana" : cap(report.title)}</h1>
            <p className="br-range">{report.range}</p>
          </div>
          <div className="ui-head-tools">
            <Segmented label="Período" value={view.scope} options={[{ id: "dia", label: "Dia" }, { id: "semana", label: "Semana" }]}
              onChange={function(id) { setView({ scope: id, focus: id === "semana" ? today : view.focus }); }} />
          </div>
        </header>
        <main className="ui-page-body">
          <div className="br-days">
            {report.days.map(function(d) {
              var on = !week && d.iso === view.focus;
              var n = Math.min(3, d.events.length + d.tasks.length);
              return (
                <button key={d.iso} type="button" className={(on ? "is-on" : "") + (d.today ? " is-today" : "")} aria-pressed={on} aria-label={d.label} onClick={function() { setView({ scope: "dia", focus: d.iso }); }}>
                  <span>{d.short}</span><b>{Number(d.number)}</b><i>{Array.from({ length: n }, function(_, i) { return <u key={i} />; })}</i>
                </button>
              );
            })}
          </div>
          <div className="br-two">
            <div className="br-col">
              {shown.map(function(d) {
                var free = !d.events.length && !d.tasks.length;
                if (week && free) return null;
                return (
                  <section key={d.iso} className="br-card">
                    <h2>{week ? cap(d.label) : "Agenda"}</h2>
                    {free ? <p className="br-free">Dia livre.</p> : null}
                    {d.events.map(function(ev, i) {
                      return <button key={"e" + i} type="button" className="br-row" onClick={function() { navigate("/calendar"); }}><time>{ev.when}</time><span>{ev.title}</span></button>;
                    })}
                    {d.tasks.map(function(task, i) {
                      return <button key={"t" + i} type="button" className="br-row" onClick={function() { navigate("/tasks"); }}><i /><span>{task.title}</span>{task.hint === "Atrasada" ? <small className="is-late">Atrasada</small> : null}</button>;
                    })}
                  </section>
                );
              })}
              {week && !shown.some(function(d) { return d.events.length || d.tasks.length; }) ? <section className="br-card"><p className="br-free">Semana livre.</p></section> : null}
            </div>
            <div className="br-col">
              <section className="br-card"><h2>Resumo</h2><p className="br-lead">{report.spoken}</p></section>
              {late.length ? (
                <section className="br-card">
                  <h2>Ainda por fazer</h2>
                  {late.map(function(item, i) {
                    return <button key={i} type="button" className="br-row" onClick={function() { navigate("/tasks"); }}><i /><span>{item.title}</span><small>{item.hint}</small></button>;
                  })}
                </section>
              ) : null}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
