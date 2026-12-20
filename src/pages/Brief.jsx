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
  ".br{max-width:760px;margin:0 auto;padding:32px 22px 128px}",
  ".br-kicker{margin:22px 0 0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:" + COLORS.faint + "}",
  ".br h1{margin:8px 0 0;font-family:'Syne',sans-serif;font-weight:700;font-size:clamp(34px,6vw,52px);letter-spacing:-.05em;line-height:.95}",
  ".br-range{margin:10px 0 0;color:" + COLORS.muted + ";font-size:14px}",
  ".br-lead{margin:18px 0 0;padding:16px 18px;border-radius:20px;background:rgba(255,255,255,.05);color:" + COLORS.muted + ";font-size:16.5px;line-height:1.55}",
  ".br-week{margin-top:22px;border-radius:28px;overflow:hidden;background:linear-gradient(180deg,rgba(255,255,255,.1),rgba(8,8,14,.32));box-shadow:inset 0 1px 0 rgba(255,255,255,.24)}",
  ".br-day{display:grid;grid-template-columns:92px 1fr;gap:10px;width:100%;padding:15px 16px;border:none;border-bottom:1px solid rgba(255,255,255,.06);background:transparent;color:inherit;font-family:inherit;text-align:left;cursor:pointer}",
  ".br-day:last-child{border-bottom:none}",
  ".br-day.is-free{align-items:center;padding-top:12px;padding-bottom:12px}",
  ".br-day.is-today{background:rgba(123,163,184,.1);box-shadow:inset 3px 0 0 " + CAL + "}",
  ".br-day.is-on{background:rgba(255,255,255,.07)}",
  ".br-day.is-today.is-on{background:rgba(123,163,184,.16)}",
  ".br-when b{display:block;font-family:'Syne',sans-serif;font-size:16px;font-weight:700;letter-spacing:-.03em;text-transform:capitalize}",
  ".br-when span{color:" + COLORS.faint + ";font-size:13px}",
  ".br-fill em{font-style:normal;color:" + COLORS.faint + ";font-size:14px}",
  ".br-day.is-free .br-fill{display:flex;align-items:center;justify-content:flex-end;gap:10px}",
  ".br-hoje{display:block;margin-bottom:6px;font-style:normal;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:" + CAL + "}",
  ".br-day.is-free .br-hoje{display:inline;margin:0}",
  ".br-ev{display:grid;grid-template-columns:5.4rem 1fr;gap:8px;align-items:baseline;margin-top:8px}",
  ".br-ev:first-of-type{margin-top:2px}",
  ".br-ev time{color:" + CAL + ";font-size:13px;font-variant-numeric:tabular-nums}",
  ".br-ev strong{font-weight:560;font-size:16.5px;letter-spacing:-.02em;line-height:1.3}",
  ".br-do{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:10px 0 0}",
  ".br-do span{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:" + TASK + "}",
  ".br-do i{font-style:normal;padding:4px 9px;border-radius:999px;background:rgba(127,186,150,.14);font-size:13.5px}",
  ".br-late{margin-top:16px;padding:14px 16px 8px;border-radius:20px;background:rgba(201,169,120,.08)}",
  ".br-late h2{margin:0;font-family:'Syne',sans-serif;font-size:13px;letter-spacing:.4px;text-transform:uppercase;color:" + COLORS.warning + "}",
  ".br-late p{margin:10px 0 8px;font-size:15.5px}",
  ".br-late small{display:block;margin-top:2px;color:" + COLORS.faint + ";font-size:12px}",
  ".br-foot{margin:16px 4px 0;color:" + COLORS.muted + ";font-size:14px;line-height:1.5}",
  "@media(max-width:1099px){.br{padding:22px 14px 120px}.br-day{grid-template-columns:78px 1fr;padding:13px 12px}.br-when b{font-size:15px}.br-ev{grid-template-columns:4.6rem 1fr}.br-ev strong{font-size:15.5px}}",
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

function cap(text) {
  var value = String(text || "");
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : "";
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
  var day = report && report.days.filter(function(item) { return item.iso === (pick || report.focus); })[0];
  if (!day && report) day = report.days[0];
  var title = report && report.scope === "semana" ? "Esta semana" : (day ? cap(day.label) : "");
  var showAside = report && (report.scope === "semana" || report.focus === report.today);
  return (
    <div className="br-scroll">
      <style>{CSS}</style>
      <div className="br">
        <HubBack label="Início" onClick={function() { navigate("/"); }} />
        {report && day ? (
          <div>
            <p className="br-kicker">Relatório</p>
            <h1>{title}</h1>
            <p className="br-range">{report.range}</p>
            {report.spoken ? <p className="br-lead">{report.spoken}</p> : null}
            <div className="br-week">
              {report.days.map(function(item) {
                var free = !item.events.length && !item.tasks.length;
                var on = item.iso === day.iso;
                return (
                  <button
                    key={item.iso}
                    type="button"
                    className={"br-day" + (free ? " is-free" : "") + (item.today ? " is-today" : "") + (on ? " is-on" : "")}
                    onClick={function() { setPick(item.iso); }}
                    aria-pressed={on}
                  >
                    <div className="br-when">
                      <b>{cap(item.name || item.short || "")}</b>
                      <span>{String(Number(item.number || 0))}</span>
                    </div>
                    <div className="br-fill">
                      {item.today ? <i className="br-hoje">Hoje</i> : null}
                      {free ? <em>Livre</em> : null}
                      {item.events.map(function(ev, index) {
                        return (
                          <div className="br-ev" key={"e" + index}>
                            <time>{ev.when || ""}</time>
                            <strong>{ev.title}</strong>
                          </div>
                        );
                      })}
                      {item.tasks.length ? (
                        <div className="br-do">
                          <span>Para fazer</span>
                          {item.tasks.map(function(task, index) {
                            return <i key={"t" + index}>{task.title}</i>;
                          })}
                        </div>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
            {showAside && report.overdue && report.overdue.length ? (
              <section className="br-late">
                <h2>Ainda por fazer</h2>
                {report.overdue.map(function(item, index) {
                  return (
                    <p key={index}>{item.title}{item.hint ? <small>{item.hint}</small> : null}</p>
                  );
                })}
              </section>
            ) : null}
            {showAside && report.inbox ? <p className="br-foot">{report.inbox === 1 ? "Na inbox fica uma coisa sem dia." : "Na inbox ficam " + report.inbox + " coisas sem dia."}</p> : null}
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
