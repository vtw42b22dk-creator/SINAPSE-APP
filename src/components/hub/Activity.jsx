import { useState } from "react";
import Segmented from "../Segmented";

var KINDS = [
  { id: "tudo", label: "Tudo" },
  { id: "evento", label: "Eventos" },
  { id: "tarefa", label: "Tarefas" },
  { id: "dinheiro", label: "Dinheiro" },
];
var SORTS = [
  { id: "perto", label: "Mais perto de hoje" },
  { id: "recente", label: "Mais recentes" },
  { id: "antigo", label: "Mais antigos" },
  { id: "valor", label: "Maior valor" },
];
var RANK = { evento: 0, tarefa: 1, dinheiro: 2 };
var STEP = 8;

function clean(text) {
  return String(text || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function distance(row, today) {
  var d = Math.round((new Date(row.day + "T12:00:00") - new Date(today + "T12:00:00")) / 86400000);
  return d >= 0 ? d : -d + 0.5;
}

function sorted(rows, how, today) {
  return rows.slice().sort(function(a, b) {
    if (how === "valor") return Math.abs(b.amount || 0) - Math.abs(a.amount || 0);
    if (how === "recente") return b.day.localeCompare(a.day) || a.time.localeCompare(b.time);
    if (how === "antigo") return a.day.localeCompare(b.day) || a.time.localeCompare(b.time);
    return distance(a, today) - distance(b, today) || RANK[a.kind] - RANK[b.kind] || a.time.localeCompare(b.time);
  });
}

/** Eventos, tarefas e movimentos numa só tabela. */
export default function Activity(props) {
  var kindS = useState("tudo");
  var sortS = useState("perto");
  var queryS = useState("");
  var limitS = useState(STEP);
  var kind = kindS[0], sort = sortS[0], query = queryS[0], limit = limitS[0];
  var needle = clean(query.trim());
  var rows = sorted(props.rows.filter(function(r) {
    if (kind !== "tudo" && r.kind !== kind) return false;
    return !needle || clean(r.title + " " + r.type + " " + r.detail).indexOf(needle) >= 0;
  }), sort, props.today);

  function pick(setter) {
    return function(value) { setter(value); limitS[1](STEP); };
  }

  return (
    <section className="ui-card hb-act" aria-label="Atividade">
      <div className="hb-head hb-act-head">
        <h2>Atividade</h2>
        <div className="hb-tools">
          <input type="search" className="page-search" placeholder="Procurar" aria-label="Procurar na atividade" value={query} onChange={function(e) { pick(queryS[1])(e.target.value); }} />
          <Segmented label="Filtrar" options={KINDS} value={kind} onChange={pick(kindS[1])} />
          <select className="hb-select" aria-label="Ordenar" value={sort} onChange={function(e) { pick(sortS[1])(e.target.value); }}>
            {SORTS.map(function(s) { return <option key={s.id} value={s.id}>{s.label}</option>; })}
          </select>
        </div>
      </div>
      {rows.length ? (
        <div className="hb-table" role="table" aria-label="Atividade">
          <div className="hb-tr hb-th" role="row">
            <span role="columnheader">Data</span><span role="columnheader">Descrição</span><span role="columnheader">Tipo</span>
            <span role="columnheader">Detalhe</span><span role="columnheader">Valor</span><span role="columnheader">Estado</span>
          </div>
          {rows.slice(0, limit).map(function(r) {
            return (
              <button key={r.id} type="button" role="row" className="hb-tr" onClick={function() { props.onOpen(r.path); }}>
                <span role="cell" className="hb-td-date">{r.date}{r.time ? <em>{r.time}</em> : null}</span>
                <span role="cell" className="hb-td-title">{r.title}</span>
                <span role="cell" className="hb-td-type">{r.type}</span>
                <span role="cell" className="hb-td-detail">{r.detail}</span>
                <span role="cell" className={"hb-td-val" + (r.value ? "" : " is-none")}>{r.value || "—"}</span>
                <span role="cell" className="hb-td-state"><i className={"ui-pill " + r.tone}>{r.state}</i></span>
              </button>
            );
          })}
        </div>
      ) : <p className="hb-empty">{props.rows.length ? "Nada com este filtro." : "Ainda não há eventos, tarefas nem movimentos por perto."}</p>}
      {rows.length > limit ? <button type="button" className="hb-more" onClick={function() { limitS[1](limit + STEP * 2); }}>Mostrar mais {Math.min(STEP * 2, rows.length - limit)}</button> : null}
    </section>
  );
}
