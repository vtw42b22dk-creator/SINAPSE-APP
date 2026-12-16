import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { HubBack, HUB_BACK_CSS } from "../components/HubBack";
import { COLORS } from "../lib/theme";

var KEY = "sinapse-voice-report";

var CSS = [
  HUB_BACK_CSS,
  ".br-scroll{height:100%;overflow:auto;color:" + COLORS.text + ";font-family:'Manrope',sans-serif}",
  ".br{max-width:760px;margin:0 auto;padding:28px 22px 120px}",
  ".br-kicker{margin:18px 0 0;font-size:11px;letter-spacing:1.8px;text-transform:uppercase;color:" + COLORS.faint + "}",
  ".br h1{margin:8px 0 0;font-family:'Syne',sans-serif;font-weight:700;font-size:clamp(36px,6vw,56px);letter-spacing:-.05em;line-height:.95}",
  ".br-range{margin:8px 0 0;color:" + COLORS.muted + ";font-size:14px}",
  ".br-said{margin:22px 0 0;padding:16px 18px;border-radius:22px;background:linear-gradient(168deg,rgba(255,255,255,.14),rgba(8,8,14,.42));border:1px solid rgba(255,255,255,.12);color:" + COLORS.text + ";line-height:1.5;font-size:15px}",
  ".br-day{margin-top:22px}",
  ".br-day h2{margin:0 0 8px;font-family:'Syne',sans-serif;font-size:18px;letter-spacing:-.03em}",
  ".br-day h2 small{display:block;margin-top:2px;font-family:'Manrope',sans-serif;font-size:11px;font-weight:500;letter-spacing:.4px;text-transform:uppercase;color:" + COLORS.faint + "}",
  ".br-row{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.06);font-size:15px}",
  ".br-row span{color:" + COLORS.faint + ";font-size:12px;flex-shrink:0}",
  ".br-empty{margin:0;color:" + COLORS.faint + ";font-size:14px}",
  ".br-foot{margin:22px 0 0;color:" + COLORS.muted + ";font-size:14px}",
].join("");

function readReport() {
  try {
    var data = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (!data || !data.title) return null;
    return data;
  } catch {
    return null;
  }
}

function rows(list, empty) {
  if (!list || !list.length) return <p className="br-empty">{empty}</p>;
  return list.map(function(item, index) {
    return (
      <div className="br-row" key={index}>
        <b>{item.title}</b>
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
  useEffect(function() {
    function refresh() { setReport(readReport()); }
    window.addEventListener("sinapse-voice-report", refresh);
    return function() { window.removeEventListener("sinapse-voice-report", refresh); };
  }, [setReport]);
  return (
    <div className="br-scroll">
      <style>{CSS}</style>
      <div className="br">
        <HubBack label="Início" onClick={function() { navigate("/"); }} />
        {report ? (
          <div>
            <p className="br-kicker">Relatório</p>
            <h1>{report.title}</h1>
            <p className="br-range">{report.range}</p>
            <p className="br-said">{report.spoken}</p>
            {report.overdue && report.overdue.length ? (
              <section className="br-day">
                <h2>Atrasadas</h2>
                {rows(report.overdue, "")}
              </section>
            ) : null}
            {(report.days || []).map(function(day) {
              var quiet = !day.tasks.length && !day.events.length;
              return (
                <section className="br-day" key={day.iso}>
                  <h2>{day.label}</h2>
                  {day.events.length ? rows(day.events, "") : null}
                  {day.tasks.length ? rows(day.tasks, "") : null}
                  {quiet ? <p className="br-empty">Nada marcado.</p> : null}
                </section>
              );
            })}
            {report.inbox ? <p className="br-foot">{report.inbox === 1 ? "Há mais uma tarefa na inbox, sem dia." : "Há mais " + report.inbox + " tarefas na inbox, sem dia."}</p> : null}
          </div>
        ) : (
          <div>
            <p className="br-kicker">Relatório</p>
            <h1>Ainda vazio</h1>
            <p className="br-range">Pede por voz o que tens hoje, ou o que tens esta semana.</p>
          </div>
        )}
      </div>
    </div>
  );
}
