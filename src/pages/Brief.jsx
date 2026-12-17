import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { HubBack, HUB_BACK_CSS } from "../components/HubBack";
import { COLORS, MODULE_COLORS } from "../lib/theme";

var KEY = "sinapse-voice-report";
var CAL = MODULE_COLORS.calendar;
var TASK = MODULE_COLORS.tasks;

var CSS = [
  HUB_BACK_CSS,
  ".br-scroll{height:100%;overflow:auto;color:" + COLORS.text + ";font-family:'Manrope',sans-serif}",
  ".br{max-width:820px;margin:0 auto;padding:32px 22px 128px}",
  ".br-kicker{margin:22px 0 0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:" + COLORS.faint + "}",
  ".br-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-top:8px}",
  ".br h1{margin:0;font-family:'Syne',sans-serif;font-weight:700;font-size:clamp(34px,6vw,52px);letter-spacing:-.05em;line-height:.95}",
  ".br-range{margin:0;color:" + COLORS.muted + ";font-size:13px;text-align:right}",
  ".br-lead{margin:18px 0 0;max-width:62ch;color:" + COLORS.muted + ";font-size:16px;line-height:1.55}",
  ".br-week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px;margin-top:28px}",
  ".br-chip{appearance:none;border:1px solid transparent;border-radius:22px;padding:12px 4px 10px;background:linear-gradient(180deg,rgba(255,255,255,.1),rgba(8,8,14,.28));color:inherit;cursor:pointer;font-family:inherit;min-width:0}",
  ".br-chip small{display:block;font-size:10px;letter-spacing:.6px;text-transform:uppercase;color:" + COLORS.faint + "}",
  ".br-chip b{display:block;margin-top:6px;font-family:'Syne',sans-serif;font-size:20px;font-weight:700;letter-spacing:-.04em;line-height:1}",
  ".br-chip i{display:block;margin-top:8px;height:14px;font-style:normal;font-size:11px;color:" + CAL + "}",
  ".br-chip.is-today b{color:" + COLORS.text + "}",
  ".br-chip.is-on{background:rgba(255,255,255,.16);box-shadow:inset 0 1px 0 rgba(255,255,255,.35)}",
  ".br-card{margin-top:22px;padding:8px 22px 18px;border-radius:28px;background:linear-gradient(168deg,rgba(255,255,255,.14),rgba(255,255,255,.04) 42%,rgba(8,8,14,.4));box-shadow:inset 0 1px 0 rgba(255,255,255,.28)}",
  ".br-block{padding-top:16px}",
  ".br-block h2{margin:0;font-family:'Syne',sans-serif;font-size:13px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;color:" + COLORS.faint + "}",
  ".br-row{display:flex;align-items:baseline;justify-content:space-between;gap:18px;padding:15px 0;border-bottom:1px solid rgba(255,255,255,.06)}",
  ".br-row:last-child{border-bottom:none}",
  ".br-row b{font-weight:560;font-size:16.5px;letter-spacing:-.02em;line-height:1.35}",
  ".br-row span{color:" + COLORS.faint + ";font-size:13px;flex-shrink:0}",
  ".br-row.is-task b{color:" + COLORS.text + "}",
  ".br-dot{display:inline-block;width:7px;height:7px;margin-right:10px;border-radius:50%;background:" + CAL + ";transform:translateY(-1px)}",
  ".br-row.is-task .br-dot{background:" + TASK + "}",
  ".br-empty{margin:12px 0 4px;color:" + COLORS.faint + ";font-size:15px;line-height:1.5}",
  ".br-late{margin-top:18px;padding:16px 18px;border-radius:22px;background:rgba(201,169,120,.08)}",
  ".br-late h2{margin:0 0 4px;font-family:'Syne',sans-serif;font-size:13px;letter-spacing:.4px;text-transform:uppercase;color:" + COLORS.warning + "}",
  ".br-foot{margin:18px 4px 0;color:" + COLORS.muted + ";font-size:14px;line-height:1.5}",
  "@media(max-width:719px){.br{padding:22px 14px 120px}.br-week{gap:4px}.br-chip{border-radius:16px;padding:10px 2px 8px}.br-chip b{font-size:16px}.br-card{padding:6px 16px 14px}}",
].join("");

function readReport() {
  try {
    var data = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (!data || !data.days || !data.days.length) return null;
    return data;
  } catch {
    return null;
  }
}

function List(props) {
  if (!props.items.length) return <p className="br-empty">{props.empty}</p>;
  return props.items.map(function(item, index) {
    return (
      <div className={"br-row" + (props.task ? " is-task" : "")} key={props.task ? "t" + index : "e" + index}>
        <b><i className="br-dot" />{item.title}</b>
        <span>{item.when || item.hint || ""}</span>
      </div>
    );
  });
}

export default function Brief() {
  var navigate = useNavigate();
  var reportS = useState(readReport);
  var report = reportS[0];
  var setReport = reportS[1];
  var pickS = useState(function() {
    var first = readReport();
    return first && (first.focus || first.today) || "";
  });
  var pick = pickS[0];
  var setPick = pickS[1];
  useEffect(function() {
    function refresh() {
      var next = readReport();
      setReport(next);
      if (next && next.focus) setPick(next.focus);
    }
    window.addEventListener("sinapse-voice-report", refresh);
    return function() { window.removeEventListener("sinapse-voice-report", refresh); };
  }, [setReport, setPick]);
  var day = report && report.days.filter(function(item) { return item.iso === pick; })[0];
  if (!day && report) day = report.days[0];
  var showSpeech = report && day && day.iso === report.focus;
  var showLate = report && day && day.iso === report.today && report.overdue && report.overdue.length;
  return (
    <div className="br-scroll">
      <style>{CSS}</style>
      <div className="br">
        <HubBack label="Início" onClick={function() { navigate("/"); }} />
        {report && day ? (
          <div>
            <p className="br-kicker">Relatório</p>
            <div className="br-head">
              <h1>{day.label.charAt(0).toUpperCase() + day.label.slice(1)}</h1>
              <p className="br-range">{report.range}</p>
            </div>
            {showSpeech ? <p className="br-lead">{report.spoken}</p> : null}
            <div className="br-week" role="tablist" aria-label="Dias da semana">
              {report.days.map(function(item) {
                var count = item.tasks.length + item.events.length;
                var on = item.iso === day.iso;
                return (
                  <button
                    key={item.iso}
                    type="button"
                    className={"br-chip" + (on ? " is-on" : "") + (item.today ? " is-today" : "")}
                    onClick={function() { setPick(item.iso); }}
                    aria-pressed={on}
                  >
                    <small>{item.short}</small>
                    <b>{String(Number(item.number))}</b>
                    <i>{count ? String(count) : "·"}</i>
                  </button>
                );
              })}
            </div>
            <div className="br-card">
              <section className="br-block">
                <h2>Agenda</h2>
                <List items={day.events} empty="Nada na agenda." />
              </section>
              <section className="br-block">
                <h2>Tarefas</h2>
                <List items={day.tasks} task empty="Nada para fazer neste dia." />
              </section>
            </div>
            {showLate ? (
              <section className="br-late">
                <h2>Ainda atrasadas</h2>
                <List items={report.overdue} task empty="" />
              </section>
            ) : null}
            {day.today && report.inbox ? <p className="br-foot">{report.inbox === 1 ? "Há mais uma tarefa na inbox, sem dia." : "Há mais " + report.inbox + " tarefas na inbox, sem dia."}</p> : null}
          </div>
        ) : (
          <div>
            <p className="br-kicker">Relatório</p>
            <h1>Ainda vazio</h1>
            <p className="br-lead">Pede o que tens hoje, numa sexta, ou nesta semana.</p>
          </div>
        )}
      </div>
    </div>
  );
}
