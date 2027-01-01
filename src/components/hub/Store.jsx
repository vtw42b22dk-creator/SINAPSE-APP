import { EyeIcon } from "../icons";

var SHOWN = 5;

function signed(v, eur) {
  return (v > 0 ? "+" : "") + eur(v);
}

function ListHead(props) {
  return (
    <button type="button" className="hb-head hb-head-btn" onClick={props.onOpen}><h2>{props.title}</h2><span aria-hidden="true">›</span></button>
  );
}

/** Lucro acumulado face ao objetivo da Loja; sem objetivo, só o total. */
export function GoalCard(props) {
  var store = props.store, eur = props.eur, hidden = props.hidden;
  var share = store.meta ? Math.max(0, Math.min(1, store.lucro / store.meta)) : 0;
  var arc = "M18 118A100 100 0 0 1 218 118";
  return (
    <section className="ui-card hb-goal" aria-label="A loja até hoje">
      <div className="hb-head">
        <h2>{store.meta ? "Objetivo" : "Lucro total"}</h2>
        {props.onToggle ? (
          <button type="button" className={"hb-eye" + (hidden ? " is-on" : "")} aria-pressed={hidden} aria-label={hidden ? "Mostrar valores" : "Esconder valores"} title={hidden ? "Mostrar valores" : "Esconder valores"} onClick={props.onToggle}><EyeIcon /></button>
        ) : null}
      </div>
      {store.meta ? (
        <div className="hb-arc">
          <svg viewBox="0 0 236 128" role="img" aria-label={hidden ? "Objetivo escondido" : Math.round(store.lucro / store.meta * 100) + "% do objetivo"}>
            <defs><linearGradient id="hb-arc-g" x1="0" x2="1"><stop offset="0" stopColor="#ff4500" /><stop offset="1" stopColor="#ff9d2b" /></linearGradient></defs>
            <path d={arc} stroke="rgba(255,255,255,.08)" />
            {share > 0 && !hidden ? <path d={arc} pathLength="100" stroke="url(#hb-arc-g)" strokeDasharray={share * 100 + " 200"} /> : null}
          </svg>
          <div className="hb-arc-in"><b>{hidden ? "•••" : eur(store.lucro)}</b><span>{hidden ? "Valores escondidos" : "de " + eur(store.meta) + " de lucro"}</span></div>
        </div>
      ) : <div className="hb-total"><b>{hidden ? "•••" : eur(store.lucro)}</b><span>{store.vendidos + (store.vendidos === 1 ? " par vendido" : " pares vendidos")}</span></div>}
      <dl className="hb-facts">
        <div><dt>Lucro médio por par</dt><dd>{hidden ? "•••" : store.media == null ? "Sem vendas" : eur(store.media)}</dd></div>
        <div><dt>Tempo médio até vender</dt><dd>{store.diasAteVender == null ? "Sem vendas" : store.diasAteVender + (store.diasAteVender === 1 ? " dia" : " dias")}</dd></div>
        <div><dt>Lucro esperado do stock</dt><dd>{hidden ? "•••" : store.esperado == null ? "Sem preços" : eur(store.esperado)}</dd></div>
      </dl>
    </section>
  );
}

/** O stock por vender, do mais antigo para o mais recente. */
export function WaitingPairs(props) {
  var rows = props.rows.slice(0, SHOWN);
  return (
    <section className="ui-card hb-list" aria-label="Por vender há mais tempo">
      <ListHead title="Por vender há mais tempo" onOpen={props.onOpen} />
      {rows.length ? rows.map(function(r) {
        var bits = [];
        if (!props.hidden) bits.push("Custou " + props.eur(r.compra));
        if (!props.hidden && r.ganho != null) bits.push("lucro esperado " + props.eur(r.ganho));
        if (!r.chegou) bits.push(bits.length ? "a caminho" : "A caminho");
        return (
          <div key={r.id} className="hb-pair">
            <div><b>{r.nome || "Sem nome"}</b>{bits.length ? <small>{bits.join(", ")}</small> : null}</div>
            <span className={"ui-pill " + (r.dias > 30 ? "is-warn" : "")}>{r.dias === 0 ? "Hoje" : r.dias + (r.dias === 1 ? " dia" : " dias")}</span>
          </div>
        );
      }) : <p className="hb-empty">Não tens pares por vender.</p>}
    </section>
  );
}

export function LastSales(props) {
  var rows = props.rows.slice(0, SHOWN);
  return (
    <section className="ui-card hb-list" aria-label="Últimas vendas">
      <ListHead title="Últimas vendas" onOpen={props.onOpen} />
      {rows.length ? rows.map(function(r) {
        return (
          <div key={r.id} className="hb-pair">
            <div><b>{r.nome || "Sem nome"}</b><small>{props.when(r.dia) + (props.hidden ? "" : ", por " + props.eur(r.venda))}</small></div>
            {props.hidden ? null : <span className={"ui-pill " + (r.lucro < 0 ? "is-neg" : "is-pos")}>{signed(r.lucro, props.eur)}</span>}
          </div>
        );
      }) : <p className="hb-empty">Ainda não há vendas registadas.</p>}
    </section>
  );
}
