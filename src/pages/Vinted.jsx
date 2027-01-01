import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { PageLoader } from "../components/PageLoader";
import Segmented from "../components/Segmented";
import BarChart from "../components/hub/BarChart";
import { ArrowIcon, CloseIcon, DownIcon, LeftIcon, PencilIcon, PlusIcon, RightIcon, TagIcon, TrashIcon, UpIcon } from "../components/icons";
import { MODULE_ENTRY_CSS } from "../lib/pageMotion";
import { useVintedPonte } from "../lib/useVintedPonte";
import { contarPropostas, filtrarConversasAtivas } from "../lib/vintedConversas";
import { VINTED_ACCENT, VINTED_SECTIONS, eur, haQuanto } from "../lib/vintedNav";
import { COMPACT_BP } from "../lib/mobileUi";

var DIAS = [["seg", "Segunda"], ["ter", "Terça"], ["qua", "Quarta"], ["qui", "Quinta"], ["sex", "Sexta"], ["sáb", "Sábado"], ["dom", "Domingo"]];

var VIN_CSS = [
  MODULE_ENTRY_CSS,
  ".vin-root{height:100%;min-height:0;overflow-x:hidden;overflow-y:auto;color:var(--text)}",
  ".vin-state{display:flex;align-items:center;gap:9px;margin-top:3px;font-size:14.5px;color:var(--muted)}",
  ".vin-state i{flex-shrink:0;width:8px;height:8px;border-radius:50%;background:var(--faint)}",
  ".vin-state.is-on i{background:var(--pos)}",
  ".vin-note{margin:0 0 16px;padding:14px 18px;border:1px solid var(--line-2);border-radius:var(--radius-md);font-size:14.5px;line-height:1.5;color:var(--muted)}",
  ".vin-note.err{border-color:rgba(242,119,138,.3);color:var(--neg)}",
  ".vin-two{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:16px;align-items:start}",
  ".vin-two.is-even{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}",
  ".vin-col{display:flex;flex-direction:column;gap:16px;min-width:0}",
  ".vin-card{min-width:0;padding:20px;border:1px solid var(--line);border-radius:var(--radius-lg);background:var(--card)}",
  ".vin-card-hd{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:8px}",
  ".vin-card-hd>div:first-child{min-width:0}",
  ".vin-card h2{font-size:18px;font-weight:400;line-height:1.3}",
  ".vin-card-hd p{margin-top:2px;font-size:14px;line-height:1.45;color:var(--muted)}",
  ".vin-acts{display:flex;align-items:center;gap:8px;flex-wrap:wrap}",
  ".vin-stats{display:grid;grid-template-columns:1fr 1fr;gap:12px}",
  ".vin-stat{display:block;min-width:0;padding:18px;border:1px solid var(--line);border-radius:var(--radius-lg);background:var(--card);color:var(--text);text-align:left;cursor:pointer;transition:border-color var(--dur) var(--ease)}",
  ".vin-stat:hover{border-color:var(--line-2)}",
  ".vin-stat.is-on{border-color:rgba(215,139,247,.55);background:rgba(215,139,247,.08)}",
  ".vin-stat span,.vin-stat small{display:block;font-size:14px;color:var(--muted)}",
  ".vin-stat b{display:block;margin:9px 0 5px;font-size:clamp(22px,2vw,28px);font-weight:350;letter-spacing:-.03em;line-height:1.1;white-space:nowrap}",
  ".vin-row{display:flex;align-items:center;gap:13px;min-width:0;min-height:64px;padding:10px 0;border-top:1px solid var(--line);color:var(--text);text-decoration:none}",
  ".vin-row:first-child{border-top:none}",
  ".vin-row>div:not(.vin-acts){flex:1;min-width:0}",
  ".vin-row h3{font-size:15.5px;font-weight:400;line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".vin-row p{margin-top:2px;font-size:14px;line-height:1.45;color:var(--muted);overflow:hidden;text-overflow:ellipsis}",
  ".vin-row p.is-one{white-space:nowrap}",
  ".vin-row p.is-pre{white-space:pre-wrap}",
  ".vin-row time{flex-shrink:0;font-size:13.5px;color:var(--faint)}",
  "a.vin-row:hover h3{text-decoration:underline;text-underline-offset:3px}",
  ".vin-foto{flex-shrink:0;width:46px;height:46px;border-radius:12px;background:rgba(255,255,255,.06);object-fit:cover}",
  "span.vin-foto{display:flex;align-items:center;justify-content:center;color:var(--faint)}",
  ".vin-age .ui-pill{flex-shrink:0}",
  ".vin-age.is-oculto{opacity:.6}",
  ".vin-filter{margin:0 0 8px;flex-wrap:wrap}",
  ".vin-filter .ui-chip b{font-weight:400;opacity:.65}",
  ".vin-sw{display:flex;align-items:center;justify-content:space-between;gap:16px;width:100%;min-height:62px;padding:10px 0;border:none;border-top:1px solid var(--line);background:none;color:var(--text);text-align:left;cursor:pointer}",
  ".vin-sw:first-child,.vin-card-hd+.vin-sw{border-top:none}",
  ".vin-sw:disabled{opacity:.5;cursor:default}",
  ".vin-sw strong{display:block;font-size:15.5px;font-weight:400}",
  ".vin-sw span{display:block;margin-top:2px;font-size:14px;line-height:1.4;color:var(--muted)}",
  ".vin-field{width:100%;min-height:42px}",
  "textarea.vin-field{resize:vertical;line-height:1.55}",
  ".vin-pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}",
  ".vin-foot{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}",
  ".vin-empty{padding:12px 0 6px;font-size:14.5px;line-height:1.5;color:var(--faint)}",
  ".vin-form{display:grid;gap:10px;margin-top:12px;padding:16px;border:1px solid var(--line-2);border-radius:var(--radius-md)}",
  ".vin-form .ui-lbl{margin:4px 0 7px}",
  ".vin-row>.vin-form{margin:0}",
  ".vin-h3{margin:20px 0 4px;font-size:15.5px;font-weight:400;color:var(--muted)}",
  ".vin-tabs{margin-bottom:16px;max-width:100%;overflow-x:auto;scrollbar-width:none}",
  ".vin-big{display:flex;align-items:center;justify-content:space-between;gap:18px;width:100%;padding:4px 0;border:none;background:none;color:var(--text);text-align:left;cursor:pointer}",
  ".vin-big strong{display:block;font-size:24px;font-weight:350;letter-spacing:-.02em}",
  ".vin-big span{display:block;margin-top:4px;font-size:14.5px;line-height:1.45;color:var(--muted)}",
  ".vin-big .ui-switch{transform:scale(1.25);transform-origin:right center}",
  ".vin-cal-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:4px 0 10px}",
  ".vin-cal-head strong{font-size:16px;font-weight:400}",
  ".vin-cal-dow,.vin-cal-days,.vin-cal-lane{display:grid;grid-template-columns:repeat(7,minmax(0,1fr))}",
  ".vin-cal-dow{padding-bottom:8px;text-align:center;font-size:13px;color:var(--faint)}",
  ".vin-cal-week{min-height:50px;padding-bottom:6px;border-top:1px solid var(--line)}",
  ".vin-cal-cell{display:flex;align-items:center;justify-content:center;width:28px;height:28px;margin:5px auto 2px;border-radius:50%;font-size:13.5px;color:var(--muted);font-variant-numeric:tabular-nums}",
  ".vin-cal-cell.is-today{background:var(--mc);color:#1b1020}",
  ".vin-cal-lane{margin-top:3px;min-height:24px}",
  ".vin-cal-bar{display:block;min-width:0;height:24px;margin:0 2px;padding:0 9px;border-radius:8px;background:color-mix(in srgb,var(--bc) 24%,#1b1c1f);color:color-mix(in srgb,var(--bc) 78%,#fff);font-size:12.5px;line-height:24px;text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  "a.vin-cal-bar:hover{background:color-mix(in srgb,var(--bc) 36%,#1b1c1f)}",
  "@media(max-width:1199px){.vin-two,.vin-two.is-even{grid-template-columns:minmax(0,1fr)}.vin-stats.is-four{grid-template-columns:repeat(4,1fr)}}",
  "@media(max-width:719px){.vin-two,.vin-col{gap:12px}.vin-card{padding:16px}.vin-stats,.vin-stats.is-four{grid-template-columns:1fr 1fr;gap:10px}.vin-stat{padding:14px}.vin-stat b{font-size:22px}.vin-head .ui-head-tools{width:100%}.vin-head .ui-head-tools>*{flex:1}.vin-tabs .ui-seg{width:max-content;min-width:100%}.vin-tabs .ui-seg button{flex:1 0 auto;padding:0 13px}.vin-age{flex-wrap:wrap}.vin-age>div{flex-basis:calc(100% - 60px)!important}.vin-age .ui-pill{margin-left:59px}.vin-age .ui-line-btn{margin-left:auto}.vin-two.is-rev .vin-col:last-child{order:-1}}",
].join("");

function quando(ts, agora) {
  var t = haQuanto(ts, agora);
  if (!t || t === "agora") return t;
  return / (min|h)$/.test(t) ? "há " + t : t;
}

export default function Vinted() {
  var params = useParams();
  var secao = params.secao || "overview";
  if (secao !== "overview" && !VINTED_SECTIONS.some(function(s) { return s.id === secao; })) secao = "overview";
  var ponte = useVintedPonte();
  var vwS = useState(typeof window !== "undefined" ? window.innerWidth : 1200);
  var isMobile = vwS[0] < COMPACT_BP;

  useEffect(function() {
    function onResize() { vwS[1](window.innerWidth); }
    window.addEventListener("resize", onResize);
    return function() { window.removeEventListener("resize", onResize); };
  }, [vwS]);

  var meta = VINTED_SECTIONS.find(function(s) { return s.id === secao; }) || VINTED_SECTIONS[0];
  var payload = ponte.payload || {};

  return (
    <div className="vin-root" data-scrollable style={{ "--mc": VINTED_ACCENT }}>
      <style>{VIN_CSS}</style>
      <div className="ui-page">
        <header className="ui-head vin-head">
          <div style={{ minWidth: 0 }}>
            <h1 className="mod-h1">{secao === "overview" ? "Vinted" : meta.label}</h1>
            <p className={"vin-state" + (ponte.ligado ? " is-on" : "")}><i />{ponte.ligado ? "Aberta no computador" : "Desligada no computador"}{payload.at ? ", lida " + quando(payload.at, ponte.agora) : ""}</p>
          </div>
          <div className="ui-head-tools">
            <a className="ui-line-btn" href={ponte.origem + "/"} target="_blank" rel="noreferrer">Abrir a Vinted</a>
            <button type="button" className="is-primary" disabled={ponte.busy || ponte.aCorrer} onClick={function() { ponte.pedir("atualizar"); }}>
              {ponte.aCorrer ? (ponte.ligado ? "A ler a Vinted" : "À espera do PC") : "Atualizar"}
            </button>
          </div>
        </header>

        <main className="ui-page-body">
          {ponte.loading ? <PageLoader accent={VINTED_ACCENT} /> : null}
          {!ponte.loading && ponte.erro ? <p className="vin-note">{ponte.erro}</p> : null}
          {ponte.aviso ? <p className="vin-note" role="status">{ponte.aviso}</p> : null}
          {ponte.ultimoErro ? <p className="vin-note err" role="alert">{ponte.ultimoErro}</p> : null}
          {!ponte.loading && !ponte.ligado ? <p className="vin-note">Abre a Vinted no Chrome do computador para ligar, desligar e enviar a partir daqui.</p> : null}

          {!ponte.loading && !ponte.erro ? (
            <div key={secao} className="ui-fade-in">
              {secao === "overview" ? <Overview payload={payload} ponte={ponte} />
                : secao === "mensagens" ? <Mensagens ponte={ponte} msgs={payload.mensagens || {}} anuncios={payload.anuncios} isMobile={isMobile} />
                : secao === "venda" ? <Venda ponte={ponte} payload={payload} isMobile={isMobile} />
                : secao === "analise" ? <Analise ponte={ponte} payload={payload} isMobile={isMobile} />
                : <Compra ponte={ponte} compra={payload.compra || {}} />}
            </div>
          ) : null}
        </main>
      </div>
    </div>
  );
}

function Overview(props) {
  var payload = props.payload;
  var ponte = props.ponte;
  var semana = payload.semana || {};
  var kpis = payload.kpis || {};
  var porDia = Array.isArray(semana.porDia) ? semana.porDia : [];
  var listaS = useState("vendas");
  var lista = listaS[0], setLista = listaS[1];
  var novidades = payload.novidades || [];
  var vistas = {
    vendas: { titulo: "Vendas da semana", itens: payload.vendasSemana || [] },
    compras: { titulo: "Compras da semana", itens: payload.comprasSemana || [] },
    total: { titulo: "Todas as vendas", itens: payload.vendas || [] },
    gasto: { titulo: "Todas as compras", itens: payload.compras || [] },
  };
  function plural(n, s) { return n + " " + s + (n === 1 ? "" : "s"); }

  return (
    <div className="vin-two">
      <div className="vin-col">
        <Card titulo="Vendas por dia" lead={semana.rotulo || "Esta semana"}>
          <BarChart items={DIAS.map(function(d, i) { return { key: d[0], label: d[0], full: d[1], value: Number(porDia[i]) || 0 }; })}
            format={function(v) { return plural(v, "venda"); }} axis={function(v) { return Number.isInteger(v) ? v : ""; }} />
        </Card>
        <Card titulo="O que mudou">
          {novidades.map(function(n, i) {
            return (
              <div key={i} className="vin-row">
                <div><h3>{n.texto}</h3>{n.sub ? <p>{n.sub}</p> : null}</div>
                {n.podeRelaunch ? <button type="button" className="ui-line-btn" disabled={ponte.busy} onClick={function() { ponte.pedir("relaunch", { id: n.id, titulo: n.titulo }); }}>Republicar</button> : null}
                {n.href ? <a className="ui-line-btn" href={n.href} target="_blank" rel="noreferrer">Abrir</a> : null}
              </div>
            );
          })}
          {novidades.length ? null : <p className="vin-empty">Nada de novo desde a última visita.</p>}
        </Card>
      </div>
      <div className="vin-col">
        <div className="vin-stats is-four">
          <Stat on={lista === "vendas"} titulo="Vendas" valor={String(semana.vendas || 0)} sub={eur(semana.valorVendas)} onClick={function() { setLista("vendas"); }} />
          <Stat on={lista === "compras"} titulo="Compras" valor={String(semana.compras || 0)} sub={eur(semana.valorCompras)} onClick={function() { setLista("compras"); }} />
          <Stat on={lista === "total"} titulo="Faturação" valor={eur(kpis.faturacao)} sub={plural(kpis.vendasTotal || 0, "venda")} onClick={function() { setLista("total"); }} />
          <Stat on={lista === "gasto"} titulo="Investido" valor={eur(kpis.valorCompras)} sub={plural(kpis.comprasTotal || 0, "compra")} onClick={function() { setLista("gasto"); }} />
        </div>
        <Card titulo={vistas[lista].titulo}>
          <Lista itens={vistas[lista].itens} agora={ponte.agora} vazio="Sem entradas nesta leitura." />
        </Card>
      </div>
    </div>
  );
}

function Mensagens(props) {
  var msgs = props.msgs || {};
  var isMobile = Boolean(props.isMobile);
  var subS = useState("conversas");
  var sub = subS[0], setSub = subS[1];
  var msgS = useState(msgs.texto || "");
  var msg = msgS[0], setMsg = msgS[1];
  var qrS = useState({ titulo: "", texto: "", i: -1, edTitulo: "", edTexto: "", nova: false });
  var qr = qrS[0], setQr = qrS[1];
  var ponte = props.ponte;
  var textoBot = msgs.texto || msgs.padrao || msgs.textoPadrao || msgs.template || "";
  var conversas = filtrarConversasAtivas(msgs.porResponder || [], props.anuncios, textoBot);
  var propostas = contarPropostas(conversas);
  var tabs = [{ id: "conversas", label: "Conversas" }, { id: "vendedor", label: "Modo vendedor" }, { id: "fixar", label: "Fixar" }, { id: "respostas", label: "Respostas" }];
  if (isMobile) tabs = tabs.filter(function(it) { return it.id !== "fixar"; });
  function muda(campos) { setQr(Object.assign({}, qr, campos)); }

  useEffect(function() {
    if (isMobile && sub === "fixar") setSub("conversas");
  }, [isMobile, sub, setSub]);

  useEffect(function() {
    setMsg(function(atual) {
      return document.activeElement && document.activeElement.id === "vin-msg" ? atual : (msgs.texto || "");
    });
  }, [msgs.texto, setMsg]);

  return (
    <div>
      <div className="vin-tabs"><Segmented label="Mensagens" value={sub} onChange={setSub} options={tabs} /></div>

      {sub === "conversas" ? (
        <Card titulo="Quem te respondeu" lead={propostas ? propostas + (propostas === 1 ? " proposta" : " propostas") + " à espera" : "Só anúncios ainda ativos"} tools={(
          <>
            <button type="button" className="ui-line-btn" disabled={ponte.busy} onClick={function() { ponte.pedir("mesa"); }}>Analisar</button>
            <button type="button" className="ui-line-btn" disabled={ponte.busy} onClick={function() { ponte.pedir("dar-lida"); }}>Marcar como lidas</button>
            <a className="ui-line-btn" href={ponte.origem + "/inbox"} target="_blank" rel="noreferrer">Caixa de entrada<ArrowIcon size={15} /></a>
          </>
        )}>
          <Lista itens={conversas} agora={ponte.agora} conversa vazio="Ninguém à espera de resposta." />
        </Card>
      ) : null}

      {sub === "vendedor" ? (
        <div className="vin-two is-even">
          <Card titulo="Envio a quem põe favorito">
            <Switch
              nome="Modo vendedor"
              detalhe={ponte.pendente ? "A aplicar no computador" : msgs.vendedor ? "Escreve só se a conversa ainda estiver vazia" : "Parado, não envia nada"}
              ligado={Boolean(msgs.vendedor)}
              onClick={function() { ponte.pedir("modo-vendedor", { ligado: !msgs.vendedor }); }}
            />
            <Switch
              nome="Envio automático"
              detalhe={(msgs.contador || 0) + " enviadas, " + ((msgs.fila || []).length) + " à espera"}
              ligado={Boolean(msgs.auto)}
              disabled={!msgs.vendedor}
              onClick={function() { ponte.pedir("auto-envio", { ligado: !msgs.auto }); }}
            />
          </Card>
          <Card titulo="Mensagem automática" lead="Se ficar vazia, segue a mensagem padrão.">
            <textarea id="vin-msg" className="vin-field" rows={5} value={msg} aria-label="Mensagem automática" onChange={function(e) { setMsg(e.target.value); }} placeholder="Olá, obrigado pelo favorito" />
            <div className="vin-foot"><button type="button" className="is-primary" disabled={ponte.busy} onClick={function() { ponte.pedir("msg-auto", { texto: msg }); }}>Guardar</button></div>
          </Card>
        </div>
      ) : null}

      {sub === "fixar" && !isMobile ? (
        <div className="vin-two is-even">
          <Card titulo="Conversas fixadas" lead="Ficam no topo da caixa de entrada.">
            {(msgs.fixadas || []).map(function(f, i, arr) {
              return (
                <div key={f.id} className="vin-row">
                  <Foto src={f.foto} />
                  <div><h3>{f.titulo}</h3><p className="is-one">{f.previa}</p></div>
                  <div className="vin-acts" style={{ gap: 0 }}>
                    <button type="button" className="ui-x" title="Subir" aria-label={"Subir " + f.titulo} disabled={ponte.busy || i === 0} onClick={function() { ponte.pedir("fix-subir", { id: f.id }); }}><UpIcon size={17} /></button>
                    <button type="button" className="ui-x" title="Descer" aria-label={"Descer " + f.titulo} disabled={ponte.busy || i === arr.length - 1} onClick={function() { ponte.pedir("fix-descer", { id: f.id }); }}><DownIcon size={17} /></button>
                    <button type="button" className="ui-x is-del" title="Tirar" aria-label={"Tirar " + f.titulo} disabled={ponte.busy} onClick={function() { ponte.pedir("fix-tirar", { id: f.id }); }}><CloseIcon size={17} /></button>
                  </div>
                </div>
              );
            })}
            {(msgs.fixadas || []).length ? null : <p className="vin-empty">Ainda não há conversas fixadas.</p>}
          </Card>
          <Card titulo="Na página da Vinted">
            <Switch nome="Botão Fixar" detalhe="Aparece em cada conversa" ligado={Boolean(msgs.fixar)} onClick={function() { ponte.pedir("fixar-modo", { ligado: !msgs.fixar }); }} />
            <Switch nome="Fixadas em barra compacta" detalhe="Ocupam menos espaço no topo" ligado={Boolean(msgs.fixarMin)} onClick={function() { ponte.pedir("fixar-min", { ligado: !msgs.fixarMin }); }} />
          </Card>
        </div>
      ) : null}

      {sub === "respostas" ? (
        <Card titulo="Respostas rápidas" lead="Aparecem ao lado de cada conversa na Vinted." tools={(
          <>
            <button type="button" className="ui-line-btn" disabled={ponte.busy} onClick={function() { ponte.confirmar("qr-repor", function() { ponte.pedir("qr-repor"); }); }}>{ponte.conf === "qr-repor" ? "Confirmar" : "Repor originais"}</button>
            {qr.nova ? null : <button type="button" className="ui-line-btn" onClick={function() { muda({ nova: true }); }}><PlusIcon size={16} />Nova resposta</button>}
          </>
        )}>
          {qr.nova ? (
            <div className="vin-form" style={{ marginBottom: 10 }}>
              <input className="vin-field" placeholder="Título" aria-label="Título" autoFocus value={qr.titulo} onChange={function(e) { muda({ titulo: e.target.value }); }} />
              <textarea className="vin-field" rows={3} placeholder="Texto" aria-label="Texto" value={qr.texto} onChange={function(e) { muda({ texto: e.target.value }); }} />
              <div className="vin-acts">
                <button type="button" className="is-primary" disabled={ponte.busy || !qr.texto.trim()} onClick={function() { ponte.pedir("qr-guardar", { novo: true, titulo: qr.titulo, texto: qr.texto }); muda({ titulo: "", texto: "", nova: false }); }}>Juntar</button>
                <button type="button" className="ui-line-btn" onClick={function() { muda({ nova: false }); }}>Cancelar</button>
              </div>
            </div>
          ) : null}
          <div>
            {(msgs.respostas || []).map(function(r, i) {
              if (qr.i === i) return (
                <div key={r.id || i} className="vin-row">
                  <div className="vin-form">
                    <input className="vin-field" aria-label="Título" value={qr.edTitulo} onChange={function(e) { muda({ edTitulo: e.target.value }); }} />
                    <textarea className="vin-field" rows={3} aria-label="Texto" value={qr.edTexto} onChange={function(e) { muda({ edTexto: e.target.value }); }} />
                    <div className="vin-acts">
                      <button type="button" className="is-primary" disabled={ponte.busy} onClick={function() { ponte.pedir("qr-guardar", { i: i, titulo: qr.edTitulo, texto: qr.edTexto }); muda({ i: -1 }); }}>Guardar</button>
                      <button type="button" className="ui-line-btn" onClick={function() { muda({ i: -1 }); }}>Cancelar</button>
                    </div>
                  </div>
                </div>
              );
              return (
                <div key={r.id || i} className="vin-row">
                  <div><h3>{r.titulo}</h3><p className="is-pre">{r.texto}</p></div>
                  <Editar nome={r.titulo} onClick={function() { muda({ i: i, edTitulo: r.titulo, edTexto: r.texto }); }} />
                  <Apagar ponte={ponte} id={"qr-" + i} nome={r.titulo} onConfirm={function() { ponte.pedir("qr-apagar", { i: i }); }} />
                </div>
              );
            })}
          </div>
          {(msgs.respostas || []).length || qr.nova ? null : <p className="vin-empty">Guarda aqui o que escreves mais vezes.</p>}
        </Card>
      ) : null}
    </div>
  );
}

function Venda(props) {
  var payload = props.payload || {};
  var ponte = props.ponte;
  var isMobile = Boolean(props.isMobile);
  var rascunhos = payload.rascunhos || [];
  var quota = payload.quota;
  return (
    <div className={isMobile ? "" : "vin-two"}>
      <Card titulo="Rascunhos" lead={rascunhos.length ? rascunhos.length + " à espera" : null} tools={(
        <>
          <button type="button" className="ui-line-btn" disabled={ponte.busy} onClick={function() { ponte.pedir("sync-anuncios"); }}>Sincronizar</button>
          {rascunhos.length && !isMobile ? <button type="button" className="ui-line-btn" disabled={ponte.busy} onClick={function() { ponte.pedir("publicar-rascunhos"); }}>Publicar um a um</button> : null}
        </>
      )}>
        <Lista itens={rascunhos} agora={ponte.agora} rascunho vazio="Sem rascunhos nesta leitura." />
      </Card>
      {isMobile ? null : (
        <Card titulo="Publicar" lead="A página de venda tem a IA e o agendamento.">
          <div className="vin-foot" style={{ marginTop: 8 }}><a className="is-primary" href={ponte.origem + "/items/new"} target="_blank" rel="noreferrer"><PlusIcon size={16} />Artigo novo</a></div>
          {quota ? (
            <>
              <h3 className="vin-h3">IA usada hoje</h3>
              <div className="vin-row"><div><h3>Rápida</h3></div><time>{quota.rapido.used} de {quota.rapido.limit}</time></div>
              <div className="vin-row"><div><h3>Qualidade</h3></div><time>{quota.qualidade.used} de {quota.qualidade.limit}</time></div>
            </>
          ) : null}
        </Card>
      )}
    </div>
  );
}

function corAnuncio(a) {
  if (a && a.oculto) return "oculto";
  if (a && a.cor) return a.cor;
  var d = a && a.dias;
  if (d == null || !Number.isFinite(Number(d))) return "sem";
  if (d >= 5) return "vermelho";
  if (d >= 4) return "amarelo";
  return "verde";
}

var FAIXAS = { verde: ["Em dia", "is-pos"], amarelo: ["Atenção", "is-warn"], vermelho: ["Republicar", "is-neg"], oculto: ["Ocultos", ""], sem: ["Sem data", ""] };

function Analise(props) {
  var payload = props.payload || {};
  var ponte = props.ponte;
  var isMobile = Boolean(props.isMobile);
  var filtroS = useState("todos");
  var filtro = filtroS[0], setFiltro = filtroS[1];
  var itens = (payload.anuncios || []).map(function(a) { return { a: a, faixa: corAnuncio(a) }; });
  var visiveis = filtro === "todos" ? itens : itens.filter(function(x) { return x.faixa === filtro; });
  var envios = payload.envios || [];
  var aCaminho = envios.filter(function(e) { return e && e.estado !== "por-enviar"; });
  var porEnviar = envios.filter(function(e) { return e && e.estado === "por-enviar"; });
  var escuro = Boolean((payload.mensagens || {}).escuro);

  return (
    <div className="vin-two is-even">
      <Card titulo="Anúncios" tools={(
        <>
          <button type="button" className="ui-line-btn" disabled={ponte.busy} onClick={function() { ponte.pedir("analise-conta"); }}>Analisar conta</button>
          <button type="button" className="ui-line-btn" disabled={ponte.busy} onClick={function() { ponte.pedir("analytics"); }}>Ler visitas</button>
        </>
      )}>
        <div className="ui-chips vin-filter">
          {[["todos", "Todos"]].concat(Object.keys(FAIXAS).map(function(k) { return [k, FAIXAS[k][0]]; })).map(function(o) {
            var n = o[0] === "todos" ? itens.length : itens.filter(function(x) { return x.faixa === o[0]; }).length;
            if (!n && o[0] !== filtro) return null;
            return <button key={o[0]} type="button" className={"ui-chip" + (filtro === o[0] ? " is-on" : "")} aria-pressed={filtro === o[0]} onClick={function() { setFiltro(o[0]); }}>{o[1]}<b>{n}</b></button>;
          })}
        </div>
        <div>
          {visiveis.map(function(x) {
            var a = x.a;
            return (
              <div key={a.id} className={"vin-row vin-age is-" + x.faixa}>
                <Foto src={a.foto} />
                <div>
                  <h3>{a.titulo}</h3>
                  <p className="is-one">{[a.preco != null ? eur(a.preco) : "", (a.favs || 0) + " favoritos", (a.views || 0) + " visitas"].filter(Boolean).join(", ")}</p>
                </div>
                {x.faixa === "oculto" ? <span className="ui-pill">Oculto</span> : a.dias != null ? <span className={"ui-pill " + FAIXAS[x.faixa][1]}>{a.dias} {Number(a.dias) === 1 ? "dia" : "dias"}</span> : null}
                <button type="button" className="ui-line-btn" disabled={ponte.busy} onClick={function() { ponte.pedir("relaunch", { id: a.id, titulo: a.titulo }); }}>Republicar</button>
              </div>
            );
          })}
        </div>
        {visiveis.length ? null : <p className="vin-empty">Nenhum anúncio para mostrar.</p>}
      </Card>
      <div className="vin-col">
        <Card titulo="Envios">
          <EnviosCalendario itens={aCaminho} />
          <h3 className="vin-h3">{porEnviar.length ? porEnviar.length + " por enviar" : "Nada por enviar"}</h3>
          {porEnviar.length ? <Lista itens={porEnviar} agora={ponte.agora} envio /> : null}
        </Card>
        {isMobile ? null : (
          <Card titulo="Extensão">
            <Switch nome="Modo escuro na Vinted" detalhe="Muda as cores do site no Chrome" ligado={escuro} onClick={function() { ponte.pedir("modo-escuro", { ligado: !escuro }); }} />
            <div className="vin-foot">
              <button type="button" className="ui-line-btn" disabled={ponte.busy} onClick={function() { ponte.confirmar("cache", function() { ponte.pedir("limpar-cache"); }); }}>{ponte.conf === "cache" ? "Confirmar limpeza" : "Limpar cache"}</button>
              <button type="button" className="ui-line-btn" disabled={ponte.busy} onClick={function() { ponte.confirmar("reler", function() { ponte.pedir("reler-historico"); }); }}>{ponte.conf === "reler" ? "Confirmar releitura" : "Reler histórico"}</button>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

var COMPRA_ESTADOS = ["Novo com etiquetas", "Novo sem etiquetas", "Muito bom", "Bom"];
var COMPRA_INTERVALOS = ["6", "8", "10", "15", "30"];
var BUSCA_VAZIA = { nome: "", texto: "", precoMin: "", precoMax: "", tamanhoDe: "", tamanhoAte: "" };

function linhaNumeros(b) {
  var partes = [];
  if (b.precoMin != null && b.precoMin !== "" && b.precoMax != null && b.precoMax !== "") partes.push(b.precoMin + "–" + b.precoMax + " €");
  else if (b.precoMin != null && b.precoMin !== "") partes.push("desde " + b.precoMin + " €");
  else if (b.precoMax != null && b.precoMax !== "") partes.push("até " + b.precoMax + " €");
  if (b.tamanhoDe && b.tamanhoAte) partes.push("nº " + b.tamanhoDe + "–" + b.tamanhoAte);
  else if (b.tamanhoDe) partes.push("nº desde " + b.tamanhoDe);
  else if (b.tamanhoAte) partes.push("nº até " + b.tamanhoAte);
  return partes.join(", ");
}

function payloadNumeros(src) {
  function n(v) {
    var t = String(v == null ? "" : v).trim().replace(",", ".");
    if (!t) return null;
    var x = Number(t);
    return Number.isFinite(x) ? x : null;
  }
  return {
    precoMin: n(src.precoMin),
    precoMax: n(src.precoMax),
    tamanhoDe: String(src.tamanhoDe || "").trim(),
    tamanhoAte: String(src.tamanhoAte || "").trim(),
  };
}

/** Campos de uma busca, para criar e para editar. */
function BuscaForm(props) {
  var v = props.valor;
  function campo(chave, dica, extra) {
    return <input className="vin-field" inputMode={extra ? "decimal" : undefined} autoFocus={chave === "texto"} placeholder={dica} aria-label={dica} value={v[chave] || ""} onChange={function(e) { var next = Object.assign({}, v); next[chave] = e.target.value; props.onChange(next); }} />;
  }
  return (
    <div className="vin-form">
      {campo("texto", "O que procurar")}
      {campo("nome", "Nome da busca")}
      <div><span className="ui-lbl">Preço em euros</span><div className="vin-pair">{campo("precoMin", "Mínimo", true)}{campo("precoMax", "Máximo", true)}</div></div>
      <div><span className="ui-lbl">Número</span><div className="vin-pair">{campo("tamanhoDe", "Desde 42", true)}{campo("tamanhoAte", "Até 43.5", true)}</div></div>
      <p className="vin-empty" style={{ padding: 0 }}>O que ficar vazio usa o filtro geral.</p>
      <div className="vin-acts">
        <button type="button" className="is-primary" disabled={props.busy || !String(v.texto || "").trim()} onClick={props.onSave}>{props.nova ? "Juntar busca" : "Guardar"}</button>
        <button type="button" className="ui-line-btn" onClick={props.onCancel}>Cancelar</button>
      </div>
    </div>
  );
}

function Compra(props) {
  var compra = props.compra || {};
  var ponte = props.ponte;
  var novaS = useState(false);
  var nova = novaS[0], setNova = novaS[1];
  var buscaS = useState(BUSCA_VAZIA);
  var busca = buscaS[0], setBusca = buscaS[1];
  var editS = useState(null);
  var edit = editS[0], setEdit = editS[1];
  var filtS = useState(function() {
    return {
      intervaloSeg: String(compra.intervaloSeg || 6),
      precoMin: compra.precoMin == null ? "" : String(compra.precoMin),
      precoMax: compra.precoMax == null ? "" : String(compra.precoMax),
      tamanhos: Array.isArray(compra.tamanhos) ? compra.tamanhos.join(", ") : "",
      estados: Array.isArray(compra.estados) ? compra.estados.slice() : [],
      excluir: Array.isArray(compra.excluir) ? compra.excluir.join(", ") : "",
    };
  });
  var filt = filtS[0];
  var setFilt = filtS[1];
  var filtAssinatura = [
    compra.intervaloSeg,
    compra.precoMin,
    compra.precoMax,
    (compra.tamanhos || []).join(","),
    (compra.estados || []).join("|"),
    (compra.excluir || []).join("|"),
  ].join("::");

  useEffect(function() {
    var el = typeof document !== "undefined" ? document.activeElement : null;
    if (el && el.classList && el.classList.contains("vin-field")) return;
    setFilt({
      intervaloSeg: String(compra.intervaloSeg || 6),
      precoMin: compra.precoMin == null ? "" : String(compra.precoMin),
      precoMax: compra.precoMax == null ? "" : String(compra.precoMax),
      tamanhos: Array.isArray(compra.tamanhos) ? compra.tamanhos.join(", ") : "",
      estados: Array.isArray(compra.estados) ? compra.estados.slice() : [],
      excluir: Array.isArray(compra.excluir) ? compra.excluir.join(", ") : "",
    });
  }, [filtAssinatura]);

  function guardarFiltros() {
    if (!filt) return;
    var tamanhos = String(filt.tamanhos || "").split(/[,;\s]+/).map(function(x) { return x.trim(); }).filter(Boolean).slice(0, 20);
    var excluir = String(filt.excluir || "").split(/[,;]+/).map(function(x) { return x.trim(); }).filter(Boolean).slice(0, 40);
    var precoMin = String(filt.precoMin || "").trim() === "" ? null : Number(filt.precoMin);
    var precoMax = String(filt.precoMax || "").trim() === "" ? null : Number(filt.precoMax);
    ponte.pedir("compra-filtros", {
      intervaloSeg: Number(filt.intervaloSeg) || 6,
      precoMin: Number.isFinite(precoMin) ? precoMin : null,
      precoMax: Number.isFinite(precoMax) ? precoMax : null,
      tamanhos: tamanhos,
      estados: filt.estados || [],
      excluir: excluir,
    });
  }

  function guardarEdicao() {
    if (!edit || !edit.id) return;
    ponte.pedir("compra-busca", Object.assign({
      editar: true,
      id: edit.id,
      nome: edit.nome,
      texto: edit.texto,
    }, payloadNumeros(edit)));
    setEdit(null);
  }

  var buscas = compra.buscas || [];

  return (
    <div className="vin-two is-even">
      <div className="vin-col">
        <section className="vin-card">
          <button type="button" role="switch" aria-checked={Boolean(compra.ativo)} className={"vin-big" + (compra.ativo ? " is-on" : "")} onClick={function() { ponte.pedir("compra", { ativo: !compra.ativo }); }}>
            <span style={{ margin: 0, color: "inherit" }}>
              <strong>{compra.ativo ? "À caça" : "Caça parada"}</strong>
              <span>{ponte.pendente ? "A aplicar no computador" : compra.ativo ? (compra.alertasHoje || 0) + " alertas hoje, a procurar a cada " + (compra.intervaloSeg || 6) + " segundos" : "Liga para receber alertas no Telegram"}</span>
            </span>
            <i className="ui-switch" aria-hidden="true" />
          </button>
        </section>
        <Card titulo="Buscas" lead={buscas.length + " de 10"} tools={nova || buscas.length >= 10 ? null : <button type="button" className="ui-line-btn" onClick={function() { setNova(true); setEdit(null); }}><PlusIcon size={16} />Nova busca</button>}>
          {nova ? <BuscaForm nova valor={busca} busy={ponte.busy} onChange={setBusca} onCancel={function() { setNova(false); }}
            onSave={function() { ponte.pedir("compra-busca", Object.assign({ nome: busca.nome, texto: busca.texto }, payloadNumeros(busca))); setBusca(BUSCA_VAZIA); setNova(false); }} /> : null}
          <div>
            {buscas.map(function(b) {
              if (edit && edit.id === b.id) return <div key={b.id} className="vin-row"><div><BuscaForm valor={edit} busy={ponte.busy} onChange={setEdit} onCancel={function() { setEdit(null); }} onSave={guardarEdicao} /></div></div>;
              return (
                <div key={b.id} className="vin-row">
                  <div><h3>{b.nome || b.texto}</h3><p>{[b.texto && b.texto !== b.nome ? b.texto : "", linhaNumeros(b)].filter(Boolean).join(", ") || "Usa o filtro geral"}</p></div>
                  <Editar nome={b.nome || b.texto} onClick={function() { setNova(false); setEdit({ id: b.id, nome: b.nome || "", texto: b.texto || "", precoMin: b.precoMin == null ? "" : String(b.precoMin), precoMax: b.precoMax == null ? "" : String(b.precoMax), tamanhoDe: b.tamanhoDe || "", tamanhoAte: b.tamanhoAte || "" }); }} />
                  <Apagar ponte={ponte} id={"b-" + b.id} nome={b.nome || b.texto} onConfirm={function() { ponte.pedir("compra-busca", { remover: true, id: b.id }); }} />
                </div>
              );
            })}
          </div>
          {buscas.length || nova ? null : <p className="vin-empty">Cria uma busca para começar a receber alertas.</p>}
        </Card>
        <Card titulo="Últimos alertas"><Lista itens={compra.feed || []} agora={ponte.agora} vazio="Os alertas aparecem aqui." /></Card>
      </div>
      <Card titulo="Filtro geral" lead="Vale para todas as buscas. O preço e o número de cada busca têm prioridade.">
        <p className="ui-lbl" style={{ marginTop: 10 }}>Procurar a cada</p>
        <div className="ui-chips">
          {COMPRA_INTERVALOS.map(function(v) {
            return <button key={v} type="button" className={"ui-chip" + (filt.intervaloSeg === v ? " is-on" : "")} aria-pressed={filt.intervaloSeg === v} onClick={function() { setFilt(Object.assign({}, filt, { intervaloSeg: v })); }}>{v} s</button>;
          })}
        </div>
        <p className="ui-lbl">Preço em euros</p>
        <div className="vin-pair">
          <input className="vin-field" inputMode="decimal" placeholder="Mínimo" aria-label="Preço mínimo" value={filt.precoMin} onChange={function(e) { setFilt(Object.assign({}, filt, { precoMin: e.target.value })); }} />
          <input className="vin-field" inputMode="decimal" placeholder="Máximo" aria-label="Preço máximo" value={filt.precoMax} onChange={function(e) { setFilt(Object.assign({}, filt, { precoMax: e.target.value })); }} />
        </div>
        <label><span className="ui-lbl">Tamanhos</span>
          <input className="vin-field" placeholder="42, 42.5, 43" value={filt.tamanhos} onChange={function(e) { setFilt(Object.assign({}, filt, { tamanhos: e.target.value })); }} /></label>
        <p className="ui-lbl">Estado</p>
        <div className="ui-chips">
          {COMPRA_ESTADOS.map(function(nome) {
            var on = (filt.estados || []).indexOf(nome) >= 0;
            return <button key={nome} type="button" className={"ui-chip" + (on ? " is-on" : "")} aria-pressed={on} onClick={function() {
              setFilt(Object.assign({}, filt, { estados: on ? filt.estados.filter(function(x) { return x !== nome; }) : (filt.estados || []).concat([nome]) }));
            }}>{nome}</button>;
          })}
        </div>
        <label><span className="ui-lbl">Palavras a excluir</span>
          <input className="vin-field" placeholder="réplica, fake, defeito" value={filt.excluir} onChange={function(e) { setFilt(Object.assign({}, filt, { excluir: e.target.value })); }} /></label>
        <div className="vin-foot"><button type="button" className="is-primary" disabled={ponte.busy} onClick={guardarFiltros}>Guardar filtro</button></div>
      </Card>
    </div>
  );
}

function inicioMes(d) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function chaveDia(ts) {
  var d = new Date(ts);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function meiaNoite(ts) {
  var d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function semanasDoMes(y, m) {
  var primeiro = new Date(y, m, 1);
  var cursor = new Date(y, m, 1 - ((primeiro.getDay() + 6) % 7));
  var semanas = [];
  var fimMes = new Date(y, m + 1, 0).getTime();
  while (semanas.length < 6) {
    var dias = [];
    var i;
    for (i = 0; i < 7; i++) {
      dias.push(new Date(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
    semanas.push(dias);
    if (cursor.getTime() > fimMes && cursor.getMonth() !== m) break;
  }
  return semanas;
}

function EnviosCalendario(props) {
  var itens = props.itens || [];
  var mesS = useState(function() { return inicioMes(new Date()); });
  var mes = mesS[0], setMes = mesS[1];
  var y = mes.getFullYear();
  var m = mes.getMonth();
  var hoje = chaveDia(Date.now());
  var cores = ["#82B4FF", "#5FD08A", "#F0B75E", "#D78BF7", "#F2778A", "#B9DC3C"];
  var envios = itens.map(function(e, idx) {
    var a = Number(e.inicioTs) || Number(e.fimTs) || 0;
    var b = Number(e.fimTs) || Number(e.inicioTs) || 0;
    if (a && a < 1e12) a *= 1000;
    if (b && b < 1e12) b *= 1000;
    if (!a && !b) return null;
    if (!a) a = b;
    if (!b) b = a;
    if (b < a) { var t = a; a = b; b = t; }
    return {
      id: e.id || String(idx),
      titulo: e.titulo || "Envio",
      url: e.url || "",
      cor: cores[idx % cores.length],
      inicio: meiaNoite(a),
      fim: meiaNoite(b),
    };
  }).filter(Boolean).sort(function(a, b) { return a.inicio - b.inicio; });
  var faixas = [];
  envios.forEach(function(envio) {
    var i;
    for (i = 0; i < faixas.length; i++) {
      if (faixas[i] < envio.inicio) break;
    }
    envio.faixa = i;
    faixas[i] = envio.fim;
  });
  var semanas = semanasDoMes(y, m);
  var rotulo = mes.toLocaleDateString("pt-PT", { month: "long", year: "numeric" });
  rotulo = rotulo.charAt(0).toUpperCase() + rotulo.slice(1);
  var algum = false;

  return (
    <div>
      <div className="vin-cal-head">
        <button type="button" className="ui-x" aria-label="Mês anterior" onClick={function() { setMes(new Date(y, m - 1, 1)); }}><LeftIcon size={18} /></button>
        <strong>{rotulo}</strong>
        <button type="button" className="ui-x" aria-label="Mês seguinte" onClick={function() { setMes(new Date(y, m + 1, 1)); }}><RightIcon size={18} /></button>
      </div>
      <div className="vin-cal-dow" aria-hidden="true">{DIAS.map(function(d) { return <span key={d[0]}>{d[0]}</span>; })}</div>
      {semanas.map(function(dias, si) {
        var nFaixas = 0;
        var segmentos = [];
        envios.forEach(function(envio) {
          var de = -1;
          var ate = -1;
          dias.forEach(function(d, col) {
            var ts = meiaNoite(d.getTime());
            if (ts >= envio.inicio && ts <= envio.fim && d.getMonth() === m) {
              if (de < 0) de = col;
              ate = col;
            }
          });
          if (de < 0) return;
          algum = true;
          if (envio.faixa + 1 > nFaixas) nFaixas = envio.faixa + 1;
          segmentos.push({ envio: envio, de: de, ate: ate, primeiro: meiaNoite(dias[de].getTime()) === envio.inicio || de === 0 || dias[de].getDate() === 1 });
        });
        var lanes = [];
        var li;
        for (li = 0; li < nFaixas; li++) lanes.push([]);
        segmentos.forEach(function(seg) { lanes[seg.envio.faixa].push(seg); });
        return (
          <div key={si} className="vin-cal-week">
            <div className="vin-cal-days">
              {dias.map(function(d) {
                var k = chaveDia(d.getTime());
                return <div key={k} className={"vin-cal-cell" + (k === hoje ? " is-today" : "")}>{d.getMonth() === m ? d.getDate() : ""}</div>;
              })}
            </div>
            {lanes.map(function(segs, faixa) {
              return (
                <div key={faixa} className="vin-cal-lane">
                  {segs.map(function(seg) {
                    var estilo = { gridColumn: (seg.de + 1) + " / " + (seg.ate + 2), "--bc": seg.envio.cor };
                    var nome = seg.primeiro ? seg.envio.titulo : "";
                    if (seg.envio.url) return <a key={seg.envio.id} className="vin-cal-bar" href={seg.envio.url} target="_blank" rel="noreferrer" style={estilo} title={seg.envio.titulo}>{nome}</a>;
                    return <div key={seg.envio.id} className="vin-cal-bar" style={estilo} title={seg.envio.titulo}>{nome}</div>;
                  })}
                </div>
              );
            })}
          </div>
        );
      })}
      {algum ? null : <p className="vin-empty">Nenhuma chegada marcada neste mês.</p>}
    </div>
  );
}

function Stat(props) {
  return (
    <button type="button" className={"vin-stat" + (props.on ? " is-on" : "")} aria-pressed={props.on} onClick={props.onClick}>
      <span>{props.titulo}</span><b>{props.valor}</b><small>{props.sub}</small>
    </button>
  );
}

function Card(props) {
  return (
    <section className="vin-card">
      <div className="vin-card-hd">
        <div><h2>{props.titulo}</h2>{props.lead ? <p>{props.lead}</p> : null}</div>
        {props.tools ? <div className="vin-acts">{props.tools}</div> : null}
      </div>
      {props.children}
    </section>
  );
}

function Switch(props) {
  return (
    <button type="button" role="switch" aria-checked={props.ligado} className={"vin-sw" + (props.ligado ? " is-on" : "")} disabled={props.disabled} onClick={props.onClick}>
      <span style={{ margin: 0 }}><strong style={{ color: "var(--text)" }}>{props.nome}</strong><span>{props.detalhe}</span></span>
      <i className="ui-switch" aria-hidden="true" />
    </button>
  );
}

function Foto(props) {
  return props.src ? <img className="vin-foto" src={props.src} alt="" /> : <span className="vin-foto"><TagIcon size={19} /></span>;
}

function Editar(props) {
  return <button type="button" className="ui-x" title="Editar" aria-label={"Editar " + props.nome} onClick={props.onClick}><PencilIcon size={17} /></button>;
}

function Apagar(props) {
  var ponte = props.ponte;
  function pedir() { ponte.confirmar(props.id, props.onConfirm); }
  if (ponte.conf === props.id) return <button type="button" className="ui-line-btn" disabled={ponte.busy} onClick={pedir}>Confirmar</button>;
  return <button type="button" className="ui-x is-del" title="Apagar" aria-label={"Apagar " + props.nome} disabled={ponte.busy} onClick={pedir}><TrashIcon size={17} /></button>;
}

function Lista(props) {
  var itens = props.itens || [];
  if (!itens.length) return <p className="vin-empty">{props.vazio || "Nada para mostrar."}</p>;
  return (
    <div>
      {itens.map(function(e, i) {
        var titulo = props.conversa ? (e.comprador || "Comprador") : (e.titulo || "Artigo");
        var partes = props.envio ? [e.nota]
          : props.conversa ? [e.oferta ? "Propõe " + eur(e.oferta) : e.previa, e.artigo]
          : props.rascunho ? [e.preco != null ? eur(e.preco) : "", e.marca, e.tamanho]
          : [e.valor != null ? eur(e.valor) : e.preco != null ? eur(e.preco) : "", e.estado === "curso" ? "em curso" : ""];
        var sub = partes.filter(Boolean).join(", ");
        var ts = props.envio || props.rascunho ? "" : quando(e.ts || e.at || e.quando, props.agora);
        var miolo = <><Foto src={e.foto} /><div><h3>{titulo}</h3>{sub ? <p className="is-one">{sub}</p> : null}</div>{ts ? <time>{ts}</time> : null}</>;
        if (!e.url) return <div key={e.id || i} className="vin-row">{miolo}</div>;
        return <a key={e.id || i} className="vin-row" href={e.url} target="_blank" rel="noreferrer">{miolo}</a>;
      })}
    </div>
  );
}
