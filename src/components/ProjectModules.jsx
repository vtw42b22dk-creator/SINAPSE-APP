import { useEffect, useMemo, useRef, useState } from "react";
import * as projectModuleStore from "../lib/projectModuleStore";
import { useCloudSync } from "../lib/useCloudSync";
import { pauseCloudPull, isCloudPullPaused } from "../lib/cloudSyncGuard";
import { onSync } from "../lib/syncEvents";
import Segmented from "./Segmented";
import { LeftIcon, ModuleIcon, PlusIcon, RightIcon, StarIcon, TrashIcon } from "./icons";

var MODULE_CSS = [
  ".pm-root{height:100%;overflow-y:auto;-webkit-overflow-scrolling:touch;color:var(--text)}",
  ".pm-wrap{max-width:1320px;margin:0 auto;padding:6px 32px 48px;animation:appearUp var(--dur-slow) var(--ease)}",
  ".pm-head{display:flex;align-items:center;justify-content:space-between;gap:12px 16px;margin-bottom:16px;flex-wrap:wrap}",
  ".pm-head-t{display:flex;align-items:center;gap:12px;min-width:0}",
  ".pm-head-ic{display:flex;align-items:center;justify-content:center;width:40px;height:40px;flex-shrink:0;border-radius:12px;background:var(--raise);color:var(--mc)}",
  ".pm-head h2{font-size:19px;font-weight:400}",
  ".pm-head .sub{margin-top:1px;font-size:13.5px;color:var(--faint)}",
  ".pm-input{width:100%;min-height:42px;color-scheme:dark}",
  ".pm-label{display:block;margin-bottom:6px;font-size:13px;color:var(--muted)}",
  ".pm-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:16px}",
  ".pm-stat{padding:16px 18px}",
  ".pm-stat-l{font-size:13px;color:var(--muted)}",
  ".pm-stat-v{margin-top:7px;font-size:23px;font-weight:400;letter-spacing:-.02em;line-height:1.15;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}",
  ".pm-stat-s{margin-top:5px;font-size:13px;color:var(--faint)}",
  ".pm-duo{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:16px;align-items:start}",
  ".pm-side{display:flex;flex-direction:column;gap:16px;min-width:0}",
  ".pm-card{padding:20px 22px}",
  ".pm-card>h3,.pm-sec{font-size:18px;font-weight:400}",
  ".pm-sec{margin:26px 0 12px}",
  ".pm-fields{display:grid;gap:12px;margin-top:14px}",
  ".pm-fields .pm-btn{min-height:44px}",
  ".pm-row{display:flex;align-items:center;gap:14px;min-height:54px;border-top:1px solid var(--line)}",
  ".pm-card>h3+.pm-row{margin-top:12px}",
  ".pm-row>div{flex:1;min-width:0}",
  ".pm-row h4{font-size:14.5px;font-weight:400;line-height:1.35;overflow-wrap:anywhere}",
  ".pm-row .meta{font-size:13px;color:var(--faint);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}",
  ".pm-num{font-variant-numeric:tabular-nums;white-space:nowrap}",
  ".pm-inv{display:grid;grid-template-columns:minmax(0,1fr) 84px 110px 128px 92px 36px;gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--line)}",
  ".pm-inv.is-th{padding:0 0 8px;border:none;font-size:13px;color:var(--muted)}",
  ".pm-inv .pm-num{text-align:right}",
  "#root .pm-inv .pm-input{min-height:38px;padding:7px 11px}",
  ".pm-status{width:100%;height:38px;min-height:0;padding:0 28px 0 13px;border:none;border-radius:999px;font-size:13px;cursor:pointer;appearance:none;-webkit-appearance:none;background-repeat:no-repeat;background-position:calc(100% - 11px) 50%;background-size:9px;outline:none}",
  ".pm-pager{display:flex;gap:10px;align-items:center;justify-content:center;padding-top:14px;font-size:13.5px;color:var(--muted)}",
  ".pm-empty{padding:44px 20px;text-align:center;font-size:14.5px}",
  ".pm-none{padding:30px 0 14px;text-align:center;font-size:14px;color:var(--faint)}",
  ".pm-notes-grid{display:grid;grid-template-columns:270px minmax(0,1fr);gap:16px;align-items:start}",
  ".pm-notes-aside{display:flex;flex-direction:column;gap:2px;padding:10px}",
  ".pm-note-item{display:flex;align-items:center;gap:2px;padding:9px 4px 9px 12px;border-radius:10px;cursor:pointer}",
  ".pm-note-item:hover{background:var(--hover)}",
  ".pm-note-item.on{background:var(--raise)}",
  ".pm-note-item>div{flex:1;min-width:0}",
  ".pm-note-item h4{font-size:14.5px;font-weight:400;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".pm-note-item p{font-size:13px;color:var(--faint);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".pm-note-item .ui-x{width:30px;height:30px}",
  ".pm-note-item .is-fav{color:var(--mc)}",
  ".pm-note-item .is-fav svg{fill:currentColor}",
  "@media(hover:hover) and (pointer:fine){.pm-note-item .ui-x:not(.is-fav){opacity:0}.pm-note-item:hover .ui-x,.pm-note-item .ui-x:focus-visible{opacity:1}.pm-row>.ui-x{opacity:0}.pm-row:hover>.ui-x,.pm-row>.ui-x:focus-visible{opacity:1}}",
  ".pm-sheet{padding:22px 26px 16px}",
  ".pm-sheet input{width:100%;padding:0 0 12px;border:none;background:none;color:var(--text);font-size:24px;font-weight:400;letter-spacing:-.02em;outline:none}",
  ".pm-sheet textarea{display:block;width:100%;min-height:min(56vh,520px);padding:14px 0;border:solid var(--line);border-width:1px 0;background:none;color:var(--text);font-size:15.5px;line-height:1.7;outline:none;resize:vertical}",
  ".pm-sheet>p{padding-top:12px;font-size:13px;color:var(--faint)}",
  ".pm-hero{display:flex;align-items:center;gap:22px;flex-wrap:wrap;margin-bottom:16px}",
  ".pm-hero-ring{width:84px;height:84px;flex-shrink:0;border-radius:50%;display:flex;align-items:center;justify-content:center}",
  ".pm-hero-ring i{width:66px;height:66px;border-radius:50%;background:#191a1d;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:19px}",
  ".pm-hero dl{display:flex;gap:34px;margin:0}",
  ".pm-hero dt{font-size:13px;color:var(--muted)}",
  ".pm-hero dd{margin:3px 0 0;font-size:25px;letter-spacing:-.02em}",
  ".pm-hero dd small{font-size:15px;color:var(--faint)}",
  ".pm-kpi-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:12px}",
  ".pm-kpi{padding:16px 18px}",
  ".pm-kpi-top{display:flex;align-items:center;gap:6px;margin:0 -8px 10px 0}",
  ".pm-kpi-top input{flex:1;min-width:0;padding:4px 0;border:none;border-bottom:1px solid transparent;background:none;color:var(--text);font-size:17px;outline:none}",
  ".pm-kpi-top input:hover,.pm-kpi-top input:focus{border-bottom-color:var(--line-2)}",
  ".pm-kpi-pct{display:flex;align-items:center;justify-content:space-between;font-size:22px;letter-spacing:-.02em}",
  ".pm-kpi-bar{height:7px;margin:10px 0 14px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden}",
  ".pm-kpi-bar i{display:block;height:100%;border-radius:99px;background:var(--lime);transition:width .4s ease}",
  ".pm-kpi-inputs{display:grid;grid-template-columns:1fr 1fr;gap:10px}",
  ".pm-kpi-remain{margin-top:11px;font-size:13px;color:var(--faint)}",
  "@media(max-width:1199px){.pm-wrap{padding:6px 22px 28px}.pm-duo{grid-template-columns:minmax(0,1fr)}.pm-side{order:-1}}",
  "@media(max-width:899px){.pm-notes-grid{grid-template-columns:minmax(0,1fr)}.pm-notes-aside{max-height:232px;overflow-y:auto}.pm-inv.is-th{display:none}.pm-inv{grid-template-columns:72px minmax(0,1fr) minmax(0,1fr) 42px;padding:12px 0}.pm-inv>:nth-child(1){grid-column:1/4;grid-row:1}.pm-inv>:nth-child(6){grid-column:4;grid-row:1}.pm-inv>:nth-child(2){grid-column:1}.pm-inv>:nth-child(3){grid-column:2}.pm-inv>:nth-child(4){grid-column:3/5}.pm-inv>:nth-child(5){grid-column:1/5;text-align:left;color:var(--muted);font-size:13.5px}}",
  "@media(max-width:719px){.pm-wrap{padding:4px 14px 24px}.pm-stats{grid-template-columns:1fr 1fr;gap:10px}.pm-stat{padding:14px}.pm-stat-v{font-size:19px}.pm-card,.pm-sheet{padding:16px}.pm-hero dl{gap:22px}}",
].join("");

var STATUS_META = {
  missing: { label: "Em falta", color: "#F0B75E" },
  acquired: { label: "Adquirido", color: "#5FD08A" },
  depleted: { label: "Esgotado", color: "#F2778A" },
};

function localId(prefix) {
  return (prefix || "n") + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function lastNoteKey(projectId) {
  return "sinapse-project-note-v1:" + projectId;
}

function readLastNote(projectId) {
  try { return localStorage.getItem(lastNoteKey(projectId)) || ""; } catch (e) { return ""; }
}

function writeLastNote(projectId, id) {
  try {
    if (id) localStorage.setItem(lastNoteKey(projectId), id);
  } catch (e) {}
}

export function fmtEuro(n) {
  return (n || 0).toLocaleString("pt-PT", { style: "currency", currency: "EUR" });
}
function fmtNum(n) {
  return (Math.round((n || 0) * 100) / 100).toLocaleString("pt-PT");
}

export function ModuleShell(props) {
  return (
    <div className="pm-root mod-main">
      <style>{MODULE_CSS}</style>
      <div className="pm-wrap">
        <div className="pm-head">
          <div className="pm-head-t">
            <div className="pm-head-ic"><ModuleIcon id={props.id} size={20} /></div>
            <div style={{ minWidth: 0 }}>
              <h2>{props.title}</h2>
              {props.subtitle && <p className="sub">{props.subtitle}</p>}
            </div>
          </div>
          {props.action || null}
        </div>
        {props.children}
      </div>
    </div>
  );
}

export function PrimaryBtn(props) {
  return <button type="button" className="pm-btn is-primary" onClick={props.onClick}>{props.children}</button>;
}

/** tone: "pos", "neg" ou "warn"; sem tom o valor fica neutro. */
export function Stat(props) {
  return (
    <div className="pm-stat">
      <p className="pm-stat-l">{props.label}</p>
      <p className="pm-stat-v" style={props.tone ? { color: "var(--" + props.tone + ")" } : null}>{props.value}</p>
      {props.sub ? <p className="pm-stat-s">{props.sub}</p> : null}
      {props.children || null}
    </div>
  );
}

function sign(v) { return v < 0 ? "neg" : "pos"; }

function StatusSelect(props) {
  var meta = STATUS_META[props.value] || STATUS_META.missing;
  var arrow = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='9' height='9' viewBox='0 0 8 8'%3E%3Cpath fill='%23A0A0A8' d='M1 2l3 3 3-3'/%3E%3C/svg%3E\")";
  return (
    <select value={props.value} onChange={function(e) { props.onChange(e.target.value); }} className="pm-status"
      aria-label="Estado" style={{ color: meta.color, backgroundColor: meta.color + "22", backgroundImage: arrow }}>
      <option value="missing">Em falta</option>
      <option value="acquired">Adquirido</option>
      <option value="depleted">Esgotado</option>
    </select>
  );
}

export function ProjectInvestments(props) {
  var projectId = props.projectId;
  var rowsS = useState([]);
  var rows = rowsS[0], setRows = rowsS[1];
  var pageS = useState(0);
  var page = pageS[0], setPage = pageS[1];
  var titleS = useState("");
  var title = titleS[0], setTitle = titleS[1];
  var amountS = useState("");
  var amount = amountS[0], setAmount = amountS[1];
  var typeS = useState("debit");
  var type = typeS[0], setType = typeS[1];
  var PAGE = 12;

  useEffect(function() {
    projectModuleStore.loadInvestments(projectId).then(setRows);
    return onSync(function(detail) {
      if (!detail || !detail.forceLocal) return;
      if (detail.table && detail.table !== "project_investments" && detail.table !== "*") return;
      projectModuleStore.loadInvestments(projectId).then(setRows);
    });
  }, [projectId]);

  useCloudSync({
    tables: ["project_investments"],
    intervalMs: 2500,
    shouldSkip: function() { return isCloudPullPaused("project_investments"); },
    onPull: function() { return projectModuleStore.loadInvestments(projectId).then(setRows); },
    onPush: function() { return projectModuleStore.saveInvestments(projectId, rows); },
  });

  function persist(next) {
    pauseCloudPull(8000, "project_investments");
    setRows(next);
    projectModuleStore.saveInvestments(projectId, next);
  }

  function addRow() {
    var amt = parseFloat(String(amount).replace(",", "."));
    if (!title.trim() || isNaN(amt) || amt <= 0) return;
    persist([projectModuleStore.newInvestment({ title: title.trim(), amount: amt, type: type })].concat(rows));
    setTitle("");
    setAmount("");
  }

  function removeRow(id) {
    persist(rows.filter(function(r) { return r.id !== id; }));
  }

  var totals = useMemo(function() { return projectModuleStore.investmentTotals(rows); }, [rows]);
  var pages = Math.max(1, Math.ceil(rows.length / PAGE));
  var slice = rows.slice(page * PAGE, page * PAGE + PAGE);

  return (
    <ModuleShell id="investments" title="Investimentos" subtitle="O que entrou e saiu deste projeto">
      <div className="pm-stats">
        <Stat label="Injetado" value={fmtEuro(totals.injected)} />
        <Stat label="Retorno" value={fmtEuro(totals.returned)} />
        <Stat label="Saldo" value={fmtEuro(totals.net)} tone={sign(totals.net)} />
        <Stat label="ROI" value={(totals.roi >= 0 ? "+" : "") + totals.roi.toFixed(1).replace(".", ",") + "%"} tone={sign(totals.roi)} />
      </div>

      <div className="pm-duo">
        <section className="pm-card">
          <h3>Movimentos</h3>
          {rows.length === 0 ? <p className="pm-none">Ainda sem movimentos.</p> : slice.map(function(r) {
            var credit = r.type === "credit";
            return (
              <article key={r.id} className="pm-row">
                <div>
                  <h4>{r.title}</h4>
                  <p className="meta">{r.day ? r.day.split("-").reverse().join("/") : ""}</p>
                </div>
                <span className={"ui-pill" + (credit ? " is-pos" : "")}>{credit ? "Crédito" : "Débito"}</span>
                <span className="pm-num" style={credit ? { color: "var(--pos)" } : null}>{credit ? "+" : "−"}{fmtEuro(r.amount)}</span>
                <button type="button" className="ui-x is-del" aria-label={"Apagar " + r.title} onClick={function() { removeRow(r.id); }}><TrashIcon /></button>
              </article>
            );
          })}
          {pages > 1 && (
            <div className="pm-pager">
              <button type="button" className="ui-x" aria-label="Página anterior" disabled={page <= 0} onClick={function() { setPage(page - 1); }}><LeftIcon /></button>
              <span>{page + 1} de {pages}</span>
              <button type="button" className="ui-x" aria-label="Página seguinte" disabled={page >= pages - 1} onClick={function() { setPage(page + 1); }}><RightIcon /></button>
            </div>
          )}
        </section>

        <aside className="pm-side">
          <section className="pm-card">
            <h3>Registar movimento</h3>
            <div className="pm-fields">
              <Segmented label="Tipo" options={[{ id: "debit", label: "Débito" }, { id: "credit", label: "Crédito" }]} value={type} onChange={setType} />
              <input className="pm-input" value={title} onChange={function(e) { setTitle(e.target.value); }} placeholder="Descrição" aria-label="Descrição" onKeyDown={function(e) { if (e.key === "Enter") addRow(); }} />
              <input className="pm-input" value={amount} onChange={function(e) { setAmount(e.target.value); }} inputMode="decimal" placeholder="Valor €" aria-label="Valor em euros" onKeyDown={function(e) { if (e.key === "Enter") addRow(); }} />
              <PrimaryBtn onClick={addRow}>Registar</PrimaryBtn>
            </div>
          </section>
        </aside>
      </div>
    </ModuleShell>
  );
}

function parseNotesList(body) {
  if (!body) return [];
  if (body.charAt(0) === "[") {
    try {
      var arr = JSON.parse(body);
      if (Array.isArray(arr)) {
        return arr.map(function(n) {
          return { id: n.id || localId("note"), title: n.title || "Sem título", body: n.body || "", updated: n.updated || Date.now(), fav: !!n.fav };
        });
      }
    } catch (e) {}
  }
  // Conteúdo antigo (texto simples) → uma única nota
  return [{ id: localId("note"), title: "Nota", body: body, updated: Date.now() }];
}

export function ProjectNotes(props) {
  var projectId = props.projectId;
  var notesS = useState([]);
  var notes = notesS[0], setNotes = notesS[1];
  var activeS = useState(null);
  var activeId = activeS[0], setActiveId = activeS[1];
  var savedS = useState(true);
  var saved = savedS[0], setSaved = savedS[1];
  var saveTimer = useRef(null);
  var dirtyRef = useRef(false);

  useCloudSync({
    tables: ["project_notes"],
    intervalMs: 2500,
    shouldSkip: function() { return dirtyRef.current || isCloudPullPaused("project_notes"); },
    onPull: function() {
      if (dirtyRef.current) return Promise.resolve();
      return projectModuleStore.loadNotes(projectId).then(function(d) {
        var list = parseNotesList(d.body || "");
        setNotes(list);
      });
    },
    onPush: function() {
      return projectModuleStore.saveNotes(projectId, { body: JSON.stringify(notes) });
    },
  });

  useEffect(function() {
    function load() {
      if (dirtyRef.current) return;
      projectModuleStore.loadNotes(projectId).then(function(d) {
        var list = parseNotesList(d.body || "");
        setNotes(list);
        setActiveId(function(prev) {
          if (prev && list.some(function(n) { return n.id === prev; })) return prev;
          var saved = readLastNote(projectId);
          if (saved && list.some(function(n) { return n.id === saved; })) return saved;
          return list.length ? list[0].id : null;
        });
        setSaved(true);
      });
    }
    load();
    function onVis() {
      if (document.visibilityState === "visible") load();
    }
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", load);
    window.addEventListener("online", load);
    var stopSync = onSync(function(detail) {
      if (!detail || !detail.forceLocal) return;
      if (detail.table && detail.table !== "project_notes" && detail.table !== "*") return;
      load();
    });
    return function() {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", load);
      window.removeEventListener("online", load);
      stopSync();
    };
  }, [projectId]);

  useEffect(function() {
    if (activeId) writeLastNote(projectId, activeId);
  }, [projectId, activeId]);

  function persist(next) {
    dirtyRef.current = true;
    pauseCloudPull(8000, "project_notes");
    setNotes(next);
    setSaved(false);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(function() {
      projectModuleStore.saveNotes(projectId, { body: JSON.stringify(next) }).then(function() {
        dirtyRef.current = false;
        setSaved(true);
      });
    }, 500);
  }

  function addNote() {
    var n = { id: localId("note"), title: "Nova nota", body: "", updated: Date.now() };
    var next = [n].concat(notes);
    persist(next);
    setActiveId(n.id);
  }

  function updateNote(id, patch) {
    persist(notes.map(function(n) { return n.id === id ? Object.assign({}, n, patch, { updated: Date.now() }) : n; }));
  }

  function toggleFav(e, id) {
    e.stopPropagation();
    persist(notes.map(function(n) { return n.id === id ? Object.assign({}, n, { fav: !n.fav }) : n; }));
  }

  function removeNote(e, id) {
    e.stopPropagation();
    if (!window.confirm("Apagar esta nota?")) return;
    var next = notes.filter(function(n) { return n.id !== id; });
    persist(next);
    if (activeId === id) setActiveId(next.length ? next[0].id : null);
  }

  var active = notes.find(function(n) { return n.id === activeId; }) || null;
  var words = active && active.body.trim() ? active.body.trim().split(/\s+/).length : 0;
  var displayNotes = notes.slice().sort(function(a, b) { return (b.fav ? 1 : 0) - (a.fav ? 1 : 0); });
  var favCount = notes.filter(function(n) { return n.fav; }).length;

  return (
    <ModuleShell id="notes" title="Notas" subtitle={notes.length + (notes.length === 1 ? " nota" : " notas") + (favCount ? ", " + favCount + (favCount === 1 ? " favorita" : " favoritas") : "")}
      action={(
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span className={"ui-pill" + (saved ? " is-pos" : "")}>{saved ? "Guardado" : "A guardar…"}</span>
          <PrimaryBtn onClick={addNote}><PlusIcon />Nova nota</PrimaryBtn>
        </div>
      )}>
      {notes.length === 0 ? (
        <div className="pm-empty">Ainda sem notas. Cria a primeira.</div>
      ) : (
        <div className="pm-notes-grid">
          <div className="ui-card pm-notes-aside">
            {displayNotes.map(function(n) {
              var preview = (n.body || "").replace(/[#*`>-]/g, "").trim().slice(0, 40) || "Vazia";
              return (
                <div key={n.id} className={"pm-note-item" + (n.id === activeId ? " on" : "")} onClick={function() { setActiveId(n.id); }}>
                  <div>
                    <h4>{n.title || "Sem título"}</h4>
                    <p>{preview}</p>
                  </div>
                  <button type="button" className={"ui-x" + (n.fav ? " is-fav" : "")} onClick={function(e) { toggleFav(e, n.id); }} aria-pressed={!!n.fav} aria-label="Favorita" title={n.fav ? "Tirar dos favoritos" : "Pôr nos favoritos"}><StarIcon size={15} /></button>
                  <button type="button" className="ui-x is-del" onClick={function(e) { removeNote(e, n.id); }} aria-label={"Apagar " + (n.title || "nota")} title="Apagar"><TrashIcon size={15} /></button>
                </div>
              );
            })}
          </div>
          {active && (
            <div className="ui-card pm-sheet">
              <input value={active.title} onChange={function(e) { updateNote(active.id, { title: e.target.value }); }} placeholder="Título" aria-label="Título da nota" />
              <textarea value={active.body}
                onChange={function(e) { updateNote(active.id, { body: e.target.value }); }}
                aria-label="Texto da nota"
                placeholder="Escreve aqui. Podes usar # para títulos e - para listas." />
              <p>{words} {words === 1 ? "palavra" : "palavras"}</p>
            </div>
          )}
        </div>
      )}
    </ModuleShell>
  );
}

function kpiStatusMeta(pct) {
  if (pct >= 100) return { label: "Concluído", tone: " is-pos" };
  if (pct >= 60) return { label: "Bom caminho", tone: " is-lime" };
  if (pct >= 25) return { label: "Em progresso", tone: " is-warn" };
  return { label: "A começar", tone: "" };
}

export function ProjectAnalytics(props) {
  var projectId = props.projectId;
  var kpisS = useState([]);
  var kpis = kpisS[0], setKpis = kpisS[1];
  var invS = useState([]);
  var investments = invS[0], setInvestments = invS[1];
  var itemsS = useState([]);
  var items = itemsS[0], setItems = itemsS[1];

  useEffect(function() {
    function reload(table) {
      if (table === "project_kpis" || table === "*") projectModuleStore.loadKpis(projectId).then(setKpis);
      if (table === "project_investments" || table === "*") projectModuleStore.loadInvestments(projectId).then(setInvestments);
      if (table === "project_inventory" || table === "*") projectModuleStore.loadInventory(projectId).then(setItems);
    }
    reload("*");
    return onSync(function(detail) {
      if (!detail || !detail.forceLocal) return;
      reload(detail.table || "*");
    });
  }, [projectId]);

  useCloudSync({
    tables: ["project_kpis", "project_investments", "project_inventory"],
    intervalMs: 2500,
    shouldSkip: function() { return isCloudPullPaused("project_kpis"); },
    onPull: function() {
      return Promise.all([
        projectModuleStore.loadKpis(projectId).then(setKpis),
        projectModuleStore.loadInvestments(projectId).then(setInvestments),
        projectModuleStore.loadInventory(projectId).then(setItems),
      ]);
    },
  });

  function persist(next) {
    pauseCloudPull(8000, "project_kpis");
    setKpis(next);
    projectModuleStore.saveKpis(projectId, next);
  }
  function addKpi() { persist(kpis.concat([projectModuleStore.newKpi()])); }
  function updateKpi(id, patch) { persist(kpis.map(function(k) { return k.id === id ? Object.assign({}, k, patch) : k; })); }
  function removeKpi(id) { persist(kpis.filter(function(k) { return k.id !== id; })); }

  var fin = useMemo(function() { return projectModuleStore.investmentTotals(investments); }, [investments]);
  var hasFin = fin.injected > 0 || fin.returned > 0;

  var invStats = useMemo(function() {
    var capital = 0, circ = 0, missing = 0;
    items.forEach(function(r) {
      var v = (r.quantity || 0) * (r.unitCost || 0);
      if (r.category === "capital") capital += v; else circ += v;
      if (r.status === "missing") missing++;
    });
    return { count: items.length, capital: capital, circ: circ, total: capital + circ, missing: missing };
  }, [items]);

  var kpiOverview = useMemo(function() {
    if (!kpis.length) return { avg: 0, reached: 0, sorted: [] };
    var sum = 0, reached = 0;
    var withPct = kpis.map(function(k) {
      var pct = k.target > 0 ? Math.min(100, (k.current / k.target) * 100) : 0;
      sum += pct;
      if (pct >= 100) reached++;
      return Object.assign({}, k, { _pct: pct });
    });
    withPct.sort(function(a, b) { return b._pct - a._pct; });
    return { avg: Math.round(sum / kpis.length), reached: reached, sorted: withPct };
  }, [kpis]);

  return (
    <ModuleShell id="analytics" title="Analytics" subtitle="Metas, contas e stock num só olhar"
      action={<PrimaryBtn onClick={addKpi}><PlusIcon />Nova meta</PrimaryBtn>}>

      {kpis.length > 0 && (
        <div className="pm-hero pm-card">
          <div className="pm-hero-ring" role="img" aria-label={"Média de " + kpiOverview.avg + "%"} style={{ background: "conic-gradient(var(--lime) " + (kpiOverview.avg * 3.6) + "deg,rgba(255,255,255,0.08) 0)" }}>
            <i>{kpiOverview.avg}%</i>
          </div>
          <dl>
            <div><dt>Metas atingidas</dt><dd>{kpiOverview.reached}<small> de {kpis.length}</small></dd></div>
            <div><dt>Em curso</dt><dd>{kpis.length - kpiOverview.reached}</dd></div>
          </dl>
        </div>
      )}

      {kpis.length === 0 ? (
        <div className="pm-empty">Cria a primeira meta. As contas e o inventário aparecem aqui sozinhos quando os registares.</div>
      ) : (
        <div className="pm-kpi-grid">
          {kpiOverview.sorted.map(function(k) {
            var pct = k._pct;
            var sm = kpiStatusMeta(pct);
            var remaining = Math.max(0, (k.target || 0) - (k.current || 0));
            return (
              <div key={k.id} className="pm-kpi">
                <div className="pm-kpi-top">
                  <input value={k.label} aria-label="Nome da meta" onChange={function(e) { updateKpi(k.id, { label: e.target.value }); }} />
                  <button type="button" className="ui-x is-del" aria-label={"Apagar " + k.label} onClick={function() { removeKpi(k.id); }}><TrashIcon /></button>
                </div>
                <div className="pm-kpi-pct"><span>{pct.toFixed(0)}%</span><span className={"ui-pill" + sm.tone} style={{ letterSpacing: 0 }}>{sm.label}</span></div>
                <div className="pm-kpi-bar"><i style={{ width: pct + "%" }} /></div>
                <div className="pm-kpi-inputs">
                  <label>
                    <span className="pm-label">Atual</span>
                    <input type="number" className="pm-input" value={k.current} onChange={function(e) { updateKpi(k.id, { current: +e.target.value }); }} />
                  </label>
                  <label>
                    <span className="pm-label">Meta</span>
                    <input type="number" className="pm-input" value={k.target} onChange={function(e) { updateKpi(k.id, { target: +e.target.value }); }} />
                  </label>
                </div>
                <p className="pm-kpi-remain">{pct >= 100 ? "Meta atingida" : "Faltam " + fmtNum(remaining) + (k.unit ? " " + k.unit : "")}</p>
              </div>
            );
          })}
        </div>
      )}

      {hasFin && (
        <>
          <h3 className="pm-sec">Contas</h3>
          <div className="pm-stats">
            <Stat label="Injetado" value={fmtEuro(fin.injected)} />
            <Stat label="Retorno" value={fmtEuro(fin.returned)} />
            <Stat label="Saldo" value={fmtEuro(fin.net)} tone={sign(fin.net)} />
            <Stat label="ROI" value={(fin.roi >= 0 ? "+" : "") + fin.roi.toFixed(0) + "%"} tone={sign(fin.roi)} />
          </div>
        </>
      )}

      {invStats.count > 0 && (
        <>
          <h3 className="pm-sec">Inventário</h3>
          <div className="pm-stats">
            <Stat label="Capital fixo" value={fmtEuro(invStats.capital)} />
            <Stat label="Stock circulante" value={fmtEuro(invStats.circ)} />
            <Stat label="Valor total" value={fmtEuro(invStats.total)} />
            <Stat label="Em falta" value={invStats.missing} tone={invStats.missing > 0 ? "warn" : ""} />
          </div>
        </>
      )}
    </ModuleShell>
  );
}

var INV_CATS = {
  circulating: { label: "Stock circulante", hint: "Produtos e consumíveis" },
  capital: { label: "Capital", hint: "Equipamento que fica" },
};

export function ProjectInventory(props) {
  var projectId = props.projectId;
  var rowsS = useState([]);
  var rows = rowsS[0], setRows = rowsS[1];
  var catS = useState("circulating");
  var cat = catS[0], setCat = catS[1];

  useEffect(function() {
    projectModuleStore.loadInventory(projectId).then(setRows);
    return onSync(function(detail) {
      if (!detail || !detail.forceLocal) return;
      if (detail.table && detail.table !== "project_inventory" && detail.table !== "*") return;
      projectModuleStore.loadInventory(projectId).then(setRows);
    });
  }, [projectId]);

  useCloudSync({
    tables: ["project_inventory"],
    intervalMs: 2500,
    shouldSkip: function() { return isCloudPullPaused("project_inventory"); },
    onPull: function() { return projectModuleStore.loadInventory(projectId).then(setRows); },
    onPush: function() { return projectModuleStore.saveInventory(projectId, rows); },
  });

  function persist(next) {
    pauseCloudPull(8000, "project_inventory");
    setRows(next);
    projectModuleStore.saveInventory(projectId, next);
  }
  function addItem() { persist([projectModuleStore.newInventoryItem({ name: "Novo item", category: cat })].concat(rows)); }
  function updateItem(id, patch) { persist(rows.map(function(r) { return r.id === id ? Object.assign({}, r, patch) : r; })); }
  function removeItem(id) { persist(rows.filter(function(r) { return r.id !== id; })); }

  var totals = useMemo(function() {
    var capital = 0, circ = 0, missing = 0;
    rows.forEach(function(r) {
      var v = (r.quantity || 0) * (r.unitCost || 0);
      if (r.category === "capital") capital += v; else circ += v;
      if (r.status === "missing") missing++;
    });
    return { capital: capital, circ: circ, missing: missing, total: capital + circ };
  }, [rows]);

  var catMeta = INV_CATS[cat];
  var visible = rows.filter(function(r) { return (r.category || "circulating") === cat; });

  return (
    <ModuleShell id="inventory" title="Inventário" subtitle={catMeta.hint}
      action={<PrimaryBtn onClick={addItem}><PlusIcon />Novo item</PrimaryBtn>}>
      <div className="pm-stats">
        <Stat label="Capital fixo" value={fmtEuro(totals.capital)} />
        <Stat label="Stock circulante" value={fmtEuro(totals.circ)} />
        <Stat label="Valor total" value={fmtEuro(totals.total)} />
        <Stat label="Em falta" value={totals.missing} tone={totals.missing > 0 ? "warn" : ""} />
      </div>

      <div style={{ marginBottom: 14 }}>
        <Segmented label="Categoria" options={["circulating", "capital"].map(function(c) { return { id: c, label: INV_CATS[c].label }; })} value={cat} onChange={setCat} />
      </div>

      {visible.length === 0 ? (
        <div className="pm-empty">Ainda nada em {catMeta.label.toLowerCase()}.</div>
      ) : (
        <div className="pm-card">
          <div className="pm-inv is-th"><span>Item</span><span>Quantidade</span><span>Custo unitário</span><span>Estado</span><span className="pm-num">Valor</span><span /></div>
          {visible.map(function(r) {
            return (
              <article key={r.id} className="pm-inv">
                <input className="pm-input" value={r.name} aria-label="Nome do item" onChange={function(e) { updateItem(r.id, { name: e.target.value }); }} placeholder="Nome do item" />
                <input type="number" min={0} className="pm-input" aria-label="Quantidade" value={r.quantity} onChange={function(e) { updateItem(r.id, { quantity: +e.target.value }); }} />
                <input type="number" min={0} step="0.01" className="pm-input" aria-label="Custo unitário" value={r.unitCost} onChange={function(e) { updateItem(r.id, { unitCost: +e.target.value }); }} />
                <StatusSelect value={r.status} onChange={function(v) { updateItem(r.id, { status: v }); }} />
                <span className="pm-num">{fmtEuro((r.quantity || 0) * (r.unitCost || 0))}</span>
                <button type="button" className="ui-x is-del" aria-label={"Apagar " + r.name} onClick={function() { removeItem(r.id); }}><TrashIcon /></button>
              </article>
            );
          })}
        </div>
      )}
    </ModuleShell>
  );
}
