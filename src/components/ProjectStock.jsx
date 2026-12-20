import { useEffect, useMemo, useRef, useState } from "react";
import * as projectModuleStore from "../lib/projectModuleStore";
import { ModuleShell, PrimaryBtn } from "./ProjectModules";
import { useCloudSync } from "../lib/useCloudSync";
import { pauseCloudPull, isCloudPullPaused } from "../lib/cloudSyncGuard";
import { onSync } from "../lib/syncEvents";

var MC = "#8FA8C4";

var STOCK_CSS = [
  ".pm-wrap{padding:14px 16px 40px!important}",
  ".pm-head{margin-bottom:10px!important;align-items:center!important}",
  ".ps-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}",
  ".ps-hide.on{background:#2A2A30;border-color:rgba(255,255,255,.42);color:#fff}",
  ".ps-top{margin-bottom:8px}",
  ".ps-add{display:grid;grid-template-columns:1fr 110px auto;gap:8px;align-items:end}",
  ".ps-week{margin:0 0 10px}",
  ".ps-week-h{margin:0 0 2px;font-size:10px;font-family:'Manrope',sans-serif;color:#A0A0A8;letter-spacing:.4px;text-transform:uppercase}",
  ".ps-week-h span{color:#6E6E76;letter-spacing:0;text-transform:none;font-weight:400;margin-left:8px}",
  ".ps-week .ps-stats{grid-template-columns:repeat(3,minmax(0,1fr));margin:0}",
  ".ps-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:0 0 8px}",
  ".ps-stat{min-width:0;padding:8px 0;border-bottom:1px solid rgba(255,255,255,0.08)}",
  ".ps-stat p{margin:0;font-size:9px;font-family:'Manrope',sans-serif;color:#6E6E76;letter-spacing:.5px;text-transform:uppercase}",
  ".ps-stat b{display:block;margin-top:5px;font-size:16px;font-family:'Manrope',sans-serif;font-weight:600;line-height:1.15;word-break:break-word}",
  ".ps-meta{padding:8px 0;margin:0 0 8px;border-bottom:1px solid rgba(255,255,255,0.08)}",
  ".ps-meta-row{display:flex;align-items:center;justify-content:space-between;gap:12px}",
  ".ps-meta-bar{height:7px;border-radius:999px;background:rgba(255,255,255,0.08);overflow:hidden;margin:8px 0 0}",
  ".ps-meta-fill{height:100%;border-radius:999px;background:#8FA8C4}",
  ".ps-ghost{border:none;border-bottom:1px solid rgba(255,255,255,0.2);background:transparent;color:#A0A0A8;font-family:'Manrope',sans-serif;font-size:11px;padding:6px 2px;cursor:pointer}",
  ".ps-charts{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:0 0 10px}",
  ".ps-chart h3{margin:0 0 4px;font-size:10px;font-family:'Manrope',sans-serif;color:#A0A0A8;letter-spacing:.4px}",
  ".ps-chart svg{width:100%;height:auto;display:block}",
  ".ps-tabs{display:flex;gap:8px;margin:0 0 6px;flex-wrap:wrap}",
  ".ps-tabs .pm-seg{flex-wrap:wrap}",
  ".ps-hint{margin:0 0 12px;font-size:12px;line-height:1.5;color:#A0A0A8}",
  ".ps-check{display:flex;align-items:center;gap:8px;font-size:13px;color:#A0A0A8;cursor:pointer}",
  ".ps-check input{accent-color:#C4A57C}",
  ".ps-h{margin:0 0 2px;padding:0;font-size:11px;font-family:'Manrope',sans-serif;font-weight:600;letter-spacing:.8px;text-transform:uppercase;color:#A0A0A8}",
  ".ps-list{display:flex;flex-direction:column;margin:0}",
  ".ps-list.marks{padding-left:22px}",
  ".ps-line{position:relative}",
  ".ps-clock{position:absolute;left:-20px;top:9px;width:14px;height:14px;color:#C4A57C;pointer-events:none}",
  ".ps-card{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 10px;padding:8px 0;border-bottom:1px solid rgba(255,255,255,0.08)}",
  ".ps-card h4{margin:0;font-size:13.5px;font-weight:500;line-height:1.25;overflow-wrap:anywhere}",
  ".ps-card h4.suspenso{color:#E07070}",
  ".ps-menu{position:fixed;z-index:90;min-width:188px;background:#141416;border:1px solid rgba(255,255,255,0.12);border-radius:12px;padding:6px;box-shadow:0 16px 40px rgba(0,0,0,0.5)}",
  ".ps-menu button{display:block;width:100%;text-align:left;border:none;background:transparent;color:#EDEDEF;font-family:'Manrope',sans-serif;font-size:12px;padding:10px 12px;border-radius:8px;cursor:pointer}",
  ".ps-menu button:hover{background:rgba(255,255,255,0.06)}",
  ".ps-menu button.on{color:#E07070}",
  ".ps-menu button.limit.on{color:#C4A57C}",
  ".ps-card .meta{margin:3px 0 0;font-size:11px;font-family:'Manrope',sans-serif;color:#A0A0A8;line-height:1.35;overflow-wrap:anywhere}",
  ".ps-acts{display:flex;flex-direction:row;gap:14px;align-items:center;flex-wrap:wrap}",
  ".ps-link{border:none;background:none;padding:0;font-family:'Manrope',sans-serif;font-size:11px;font-weight:500;letter-spacing:.2px;cursor:pointer;color:#A0A0A8}",
  ".ps-link.sell{color:#8FB39B}",
  ".ps-link.arrive{color:#C4A57C}",
  ".ps-link.del{color:#C08C8C}",
  ".ps-stat-sub{display:block;margin-top:4px;font-size:11px;font-family:'Manrope',sans-serif;font-weight:500;color:#A0A0A8}",
  ".ps-expect{display:inline-flex;align-items:center;margin-top:6px;border:1px solid rgba(196,165,124,0.45);background:transparent;color:#C4A57C;font-family:'Manrope',sans-serif;font-size:10px;font-weight:600;letter-spacing:.2px;padding:3px 8px;border-radius:999px;cursor:pointer;line-height:1.2}",
  ".ps-expect:hover{background:rgba(196,165,124,0.12)}",
  ".ps-sheet.expect{width:min(480px,100%);max-height:min(88vh,760px);display:flex;flex-direction:column;overflow:hidden}",
  ".ps-expect-list{overflow:auto;flex:1 1 auto;min-height:0;margin:0 0 8px}",
  ".ps-expect-row{display:grid;grid-template-columns:minmax(0,1fr) 96px;gap:8px 10px;align-items:center;padding:8px 0;border-bottom:1px solid rgba(255,255,255,0.08)}",
  ".ps-expect-row h4{margin:0;font-size:13.5px;font-weight:500;line-height:1.25;overflow-wrap:anywhere}",
  ".ps-expect-row .meta{margin:3px 0 0;font-size:11px;font-family:'Manrope',sans-serif;color:#A0A0A8;line-height:1.35}",
  ".ps-expect-row .pm-input{min-height:36px;padding:8px 10px}",
  ".ps-expect-sum{margin:0;font-family:'Manrope',sans-serif;font-size:12px;color:#A0A0A8}",
  ".ps-expect-sum b{font-weight:600}",
  ".ps-err{margin:0 0 8px;font-size:12px;color:#C08C8C;font-family:'Manrope',sans-serif}",
  ".ps-ok{margin:0 0 8px;font-size:12px;color:#8FB39B;font-family:'Manrope',sans-serif}",
  ".ps-empty{padding:10px 0;font-size:12px;color:#6E6E76}",
  ".ps-sheet-bk{position:fixed;inset:0;z-index:80;background:rgba(0,0,0,0.62);display:flex;align-items:flex-end;justify-content:center;padding:12px}",
  ".ps-sheet{width:min(440px,100%);background:#0E0E10;border:1px solid rgba(255,255,255,0.12);border-radius:18px 18px 12px 12px;padding:18px 16px 16px}",
  ".ps-sheet h3{margin:0 0 14px;font-family:'Manrope',sans-serif;font-size:14px;font-weight:600}",
  ".ps-sheet .row{display:flex;flex-direction:column;gap:10px}",
  ".ps-sheet .acts{display:flex;gap:8px;margin-top:14px}",
  ".ps-more{margin:12px 0 0;font-size:11px;color:#6E6E76;background:none;border:none;cursor:pointer;font-family:'Manrope',sans-serif}",
  "@media(max-width:1099px){",
  ".ps-add{grid-template-columns:1fr 1fr}.ps-add .pm-btn{grid-column:1/-1;justify-content:center;min-height:44px}",
  ".ps-stats{grid-template-columns:1fr 1fr;gap:6px}",
  ".ps-week .ps-stats{grid-template-columns:1fr 1fr}",
  ".ps-stat b{font-size:15px}",
  ".ps-charts{grid-template-columns:1fr;gap:8px}",
  ".ps-card{grid-template-columns:1fr;padding:8px 0 10px}",
  ".ps-link{min-height:32px;font-size:12px}",
  ".ps-expect{min-height:28px;font-size:11px}",
  ".ps-sheet-bk{padding:0}.ps-sheet{border-radius:18px 18px 0 0;padding:18px 16px 22px}",
  "}",
  "@media(min-width:1100px){.ps-sheet-bk{align-items:center}.ps-sheet{border-radius:16px}}",
].join("");

function parseMoney(raw) {
  if (raw == null || String(raw).trim() === "") return 0;
  var n = parseFloat(String(raw).replace("€", "").replace(/\s/g, "").replace(",", "."));
  return isNaN(n) ? NaN : n;
}

function todayKey() {
  var t = new Date();
  var m = t.getMonth() + 1;
  var d = t.getDate();
  return t.getFullYear() + "-" + (m < 10 ? "0" + m : m) + "-" + (d < 10 ? "0" + d : d);
}

function nowMs() {
  return Date.now();
}

function apontamentoId() {
  return "ap_" + nowMs().toString(36) + Math.random().toString(36).slice(2, 6);
}

function ClockMark() {
  return (
    <svg className="ps-clock" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M8 4.6V8.2L10.4 9.6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function stockUiKey(projectId) {
  return "sinapse-stock-ui-v1:" + projectId;
}

function readStockUi(projectId) {
  try {
    var raw = JSON.parse(localStorage.getItem(stockUiKey(projectId)) || "null");
    if (!raw || typeof raw !== "object") return { hidden: false, tab: "stock" };
    var tab = raw.tab === "vendas" || raw.tab === "invest" || raw.tab === "stock" ? raw.tab : "stock";
    return { hidden: !!raw.hidden, tab: tab };
  } catch (e) {
    return { hidden: false, tab: "stock" };
  }
}

function writeStockUi(projectId, patch) {
  var next = Object.assign({}, readStockUi(projectId), patch);
  try { localStorage.setItem(stockUiKey(projectId), JSON.stringify({ hidden: !!next.hidden, tab: next.tab || "stock" })); } catch (e) {}
}

function fmtShort(n) {
  return (Math.round((Number(n) || 0) * 100) / 100).toLocaleString("pt-PT", { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + "€";
}

function fmtDay(iso) {
  if (!iso) return "";
  var p = String(iso).split("-");
  if (p.length !== 3) return iso;
  return p[2] + "/" + p[1];
}

function ChartFrame(props) {
  var labels = props.labels || [];
  var values = props.values || [];
  var color = props.color || MC;
  var kind = props.kind || "line";
  var w = 640, h = 168, padL = 36, padR = 10, padT = 12, padB = 28;
  var innerW = w - padL - padR, innerH = h - padT - padB;
  var max = Math.max.apply(null, values.concat([0]));
  var min = Math.min.apply(null, values.concat([0]));
  if (max === min) max = min + 1;
  function xAt(i) {
    if (labels.length <= 1) return padL + innerW / 2;
    return padL + (i / (labels.length - 1)) * innerW;
  }
  function yAt(v) {
    return padT + (1 - ((v - min) / (max - min))) * innerH;
  }
  var points = values.map(function(v, i) { return xAt(i) + "," + yAt(v); }).join(" ");
  var area = values.length
    ? (padL + "," + yAt(0) + " " + points + " " + (labels.length <= 1 ? padL + innerW / 2 : padL + innerW) + "," + yAt(0))
    : "";
  var barW = labels.length ? Math.min(28, innerW / labels.length * 0.45) : 16;
  var showEvery = labels.length > 8 ? 2 : 1;

  return (
    <svg viewBox={"0 0 " + w + " " + h} role="img" aria-label={props.title}>
      <line x1={padL} y1={padT + innerH} x2={padL + innerW} y2={padT + innerH} stroke="rgba(255,255,255,0.1)" />
      {kind === "line" && values.length > 0 && (
        <g>
          <polygon points={area} fill={color} opacity="0.18" />
          <polyline points={points} fill="none" stroke={color} strokeWidth="2.4" />
        </g>
      )}
      {kind === "bar" && values.map(function(v, i) {
        var y = yAt(Math.max(v, 0));
        var bh = Math.abs(yAt(0) - yAt(v));
        return <rect key={i} x={xAt(i) - barW / 2} y={v >= 0 ? y : yAt(0)} width={barW} height={Math.max(bh, 1)} fill={color} opacity="0.75" rx="3" />;
      })}
      {labels.map(function(label, i) {
        if (i % showEvery !== 0 && i !== labels.length - 1) return null;
        return (
          <text key={label + i} x={xAt(i)} y={h - 8} fill="#6E6E76" fontSize="8" textAnchor="middle" fontFamily="Manrope,monospace">
            {String(label).replace("Sem ", "")}
          </text>
        );
      })}
    </svg>
  );
}

export function ProjectStock(props) {
  var projectId = props.projectId;
  var dataS = useState(null);
  var data = dataS[0], setData = dataS[1];
  var dataRef = useRef(null);
  var msgS = useState(null);
  var msg = msgS[0], setMsg = msgS[1];
  var nomeS = useState("");
  var nome = nomeS[0], setNome = nomeS[1];
  var compraS = useState("");
  var compra = compraS[0], setCompra = compraS[1];
  var sheetS = useState(null);
  var sheet = sheetS[0], setSheet = sheetS[1];
  var vendaS = useState("");
  var venda = vendaS[0], setVenda = vendaS[1];
  var extraS = useState("0");
  var extra = extraS[0], setExtra = extraS[1];
  var editNomeS = useState("");
  var editNome = editNomeS[0], setEditNome = editNomeS[1];
  var editCompraS = useState("");
  var editCompra = editCompraS[0], setEditCompra = editCompraS[1];
  var editExtraS = useState("");
  var editExtra = editExtraS[0], setEditExtra = editExtraS[1];
  var metaValS = useState("");
  var metaVal = metaValS[0], setMetaVal = metaValS[1];
  var fileRef = useRef(null);
  var showMoreS = useState(false);
  var showMore = showMoreS[0], setShowMore = showMoreS[1];
  var ui0 = readStockUi(projectId);
  var tabS = useState(ui0.hidden && ui0.tab === "invest" ? "stock" : ui0.tab);
  var tab = tabS[0], setTab = tabS[1];
  var hiddenS = useState(ui0.hidden);
  var hidden = hiddenS[0], setHidden = hiddenS[1];
  var aChegarS = useState(true);
  var aChegar = aChegarS[0], setAChegar = aChegarS[1];
  var invTitleS = useState("");
  var invTitle = invTitleS[0], setInvTitle = invTitleS[1];
  var invAmountS = useState("");
  var invAmount = invAmountS[0], setInvAmount = invAmountS[1];
  var ctxS = useState(null);
  var ctx = ctxS[0], setCtx = ctxS[1];
  var expectS = useState({});
  var expectMap = expectS[0], setExpectMap = expectS[1];
  var sheetRef = useRef(null);
  sheetRef.current = sheet;

  function applyData(d) {
    dataRef.current = d;
    setData(d);
    if (d && d.meta_lucro) setMetaVal(String(d.meta_lucro));
  }

  useEffect(function() {
    var ui = readStockUi(projectId);
    setHidden(ui.hidden);
    setTab(ui.hidden && ui.tab === "invest" ? "stock" : ui.tab);
    projectModuleStore.loadStock(projectId).then(applyData);
    return onSync(function(detail) {
      if (!detail || !detail.forceLocal) return;
      if (detail.table && detail.table !== "project_stock" && detail.table !== "*") return;
      projectModuleStore.loadStock(projectId).then(applyData);
    });
  }, [projectId]);

  function selectTab(id) {
    setTab(id);
    writeStockUi(projectId, { tab: id });
  }

  function toggleHidden() {
    var next = !hidden;
    var nextTab = tab;
    if (next && tab === "invest") nextTab = "stock";
    setHidden(next);
    setTab(nextTab);
    writeStockUi(projectId, { hidden: next, tab: nextTab });
  }

  useCloudSync({
    tables: ["project_stock"],
    intervalMs: 2500,
    shouldSkip: function() { return isCloudPullPaused("project_stock") || !!sheetRef.current; },
    onPull: function() {
      if (isCloudPullPaused("project_stock") || sheetRef.current) return Promise.resolve();
      return projectModuleStore.loadStock(projectId).then(applyData);
    },
  });

  function persist(next) {
    var payload = Object.assign({}, next, { seeded: true, updated: Date.now() });
    pauseCloudPull(8000, "project_stock");
    applyData(payload);
    return projectModuleStore.saveStock(projectId, payload).then(function(saved) {
      if (saved) applyData(saved);
      return saved;
    });
  }

  function flash(text, kind) {
    setMsg({ text: text, kind: kind || "ok" });
  }

  function addCompra() {
    var src = dataRef.current || data;
    var val = parseMoney(compra);
    if (!src || !Array.isArray(src.items) || !nome.trim() || isNaN(val) || val < 0) {
      flash("Preço de compra inválido.", "err");
      return;
    }
    var next = Object.assign({}, src, { items: src.items.slice(), next_id: src.next_id, deleted_ids: (src.deleted_ids || []).slice() });
    var id = next.next_id;
    next.next_id = id + 1;
    next.items.push({
      id: id, nome: nome.trim(), compra: val, venda: 0, custo_adicional: 0,
      status: "Disponível", data_venda: null, data_compra: todayKey(), chegou: false, chegou_em: 0, suspenso: false, suspenso_em: 0, limite: false, limite_em: 0,
    });
    persist(next);
    setNome(""); setCompra("");
    flash(nome.trim() + " adicionado.");
  }

  function openSell(item) {
    setSheet({ type: "sell", id: item.id });
    setVenda("");
    setExtra(item.custo_adicional ? String(item.custo_adicional) : "0");
    setMsg(null);
  }

  function openEdit(item) {
    setSheet({ type: "edit", id: item.id });
    setEditNome(item.nome);
    setEditCompra(String(item.compra));
    setEditExtra(String(item.custo_adicional || 0));
    setVenda(item.venda ? String(item.venda) : "");
    setAChegar(!item.chegou);
    setMsg(null);
  }

  function toggleSuspenso(item) {
    var src = dataRef.current || data;
    var on = !item.suspenso;
    persist(Object.assign({}, src, {
      items: src.items.map(function(i) {
        if (i.id !== item.id) return i;
        return Object.assign({}, i, { suspenso: on, suspenso_em: Date.now() });
      }),
    }));
    setCtx(null);
  }

  function toggleLimite(item) {
    var src = dataRef.current || data;
    var on = !item.limite;
    persist(Object.assign({}, src, {
      items: src.items.map(function(i) {
        if (i.id !== item.id) return i;
        return Object.assign({}, i, { limite: on, limite_em: Date.now() });
      }),
    }));
    setCtx(null);
  }

  function markArrived(item) {
    var src = dataRef.current || data;
    persist(Object.assign({}, src, {
      items: src.items.map(function(i) {
        if (i.id !== item.id) return i;
        return Object.assign({}, i, { chegou: true, chegou_em: Date.now() });
      }),
    }));
  }

  function confirmSell() {
    var idVal = sheet && sheet.id;
    var vendaVal = parseMoney(venda);
    var extraVal = extra ? parseMoney(extra) : 0;
    if (isNaN(vendaVal) || vendaVal <= 0 || isNaN(extraVal)) { flash("Valores inválidos.", "err"); return; }
    var src = dataRef.current || data;
    persist(Object.assign({}, src, {
      items: src.items.map(function(i) {
        if (i.id !== idVal) return i;
        return Object.assign({}, i, {
          venda: vendaVal,
          custo_adicional: extraVal,
          status: "Vendido",
          data_venda: todayKey(),
        });
      }),
    }));
    setSheet(null);
    flash("Venda registada.");
  }

  function confirmEdit() {
    var idVal = sheet && sheet.id;
    var c = parseMoney(editCompra);
    var x = parseMoney(editExtra);
    if (!editNome.trim() || isNaN(c) || isNaN(x)) { flash("Valores inválidos.", "err"); return; }
    var vendaVal = venda.trim() === "" ? null : parseMoney(venda);
    if (vendaVal != null && isNaN(vendaVal)) { flash("Venda inválida.", "err"); return; }
    var src = dataRef.current || data;
    persist(Object.assign({}, src, {
      items: src.items.map(function(i) {
        if (i.id !== idVal) return i;
        var sold = vendaVal != null && vendaVal > 0;
        var chegou = !aChegar;
        return Object.assign({}, i, {
          nome: editNome.trim(),
          compra: c,
          custo_adicional: x,
          venda: sold ? vendaVal : 0,
          status: sold ? "Vendido" : "Disponível",
          data_venda: sold ? (i.data_venda || todayKey()) : null,
          chegou: chegou,
          chegou_em: chegou === !!i.chegou ? (i.chegou_em || 0) : Date.now(),
        });
      }),
    }));
    setSheet(null);
    flash("Artigo atualizado.");
  }

  function addApontamento() {
    var val = parseMoney(invAmount);
    if (!invTitle.trim() || isNaN(val)) {
      flash("Indica a descrição e o valor.", "err");
      return;
    }
    var src = dataRef.current || data;
    var row = {
      id: apontamentoId(),
      titulo: invTitle.trim(),
      valor: val,
      dia: todayKey(),
      created: nowMs(),
    };
    persist(Object.assign({}, src, { apontamentos: [row].concat(src.apontamentos || []) }));
    setInvTitle("");
    setInvAmount("");
    flash("Apontamento guardado.");
  }

  function removeApontamento(id) {
    if (!window.confirm("Apagar este apontamento?")) return;
    var src = dataRef.current || data;
    persist(Object.assign({}, src, {
      apontamentos: (src.apontamentos || []).filter(function(a) { return a.id !== id; }),
    }));
  }

  function removeItem(item) {
    if (!window.confirm("Remover " + item.nome + "?")) return;
    var src = dataRef.current || data;
    persist(Object.assign({}, src, {
      items: src.items.filter(function(i) { return i.id !== item.id; }),
      deleted_ids: (src.deleted_ids || []).concat([item.id]),
    }));
    flash("Removido.");
  }

  function definirMeta() {
    var val = parseMoney(metaVal);
    if (isNaN(val) || val <= 0) { flash("Meta inválida.", "err"); return; }
    persist(Object.assign({}, dataRef.current || data, { meta_lucro: val, meta_ativa: true, meta_data_inicio: todayKey() }));
    setSheet(null);
    flash("Meta ativada.");
  }

  function retirarMeta() {
    persist(Object.assign({}, dataRef.current || data, { meta_ativa: false }));
    flash("Meta retirada.");
  }

  function importJsonFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function() {
      var imported = projectModuleStore.importStockPayload(String(reader.result || ""));
      if (!imported || !imported.items.length) {
        flash("JSON inválido.", "err");
        return;
      }
      persist(Object.assign({}, imported, { seeded: true, meta_ativa: imported.meta_lucro > 0 }));
      flash(imported.items.length + " artigos importados.");
    };
    reader.readAsText(file, "utf-8");
  }

  function xmlEsc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function moneyPt(v) {
    if (v == null || v === "") return "";
    var n = Number(v);
    if (isNaN(n)) return "";
    return String(Math.round(n * 100) / 100).replace(".", ",");
  }

  function itemCells(item, withProfit) {
    var lucro = withProfit ? projectModuleStore.stockItemProfit(item) : "";
    return [
      item.id,
      item.nome,
      item.status,
      moneyPt(item.compra),
      item.venda ? moneyPt(item.venda) : "",
      moneyPt(item.custo_adicional || 0),
      withProfit ? moneyPt(lucro) : "",
      item.data_compra || "",
      item.data_venda || "",
      item.chegou ? "Sim" : "Não",
      item.suspenso ? "Sim" : "Não",
      item.limite ? "Sim" : "Não",
    ];
  }

  function htmlTable(title, headers, rows) {
    var head = headers.map(function(h) { return "<th>" + xmlEsc(h) + "</th>"; }).join("");
    var body = rows.map(function(r) {
      return "<tr>" + r.map(function(c) { return "<td>" + xmlEsc(c) + "</td>"; }).join("") + "</tr>";
    }).join("");
    return "<h2>" + xmlEsc(title) + "</h2><table border=\"1\" cellspacing=\"0\" cellpadding=\"4\"><thead><tr>" + head + "</tr></thead><tbody>" + body + "</tbody></table>";
  }

  function exportExcel() {
    var src = dataRef.current || data;
    if (!src || !src.items || !src.items.length) { flash("Ainda sem dados para exportar.", "err"); return; }
    var statsNow = projectModuleStore.stockStats(src);
    var weeklyNow = projectModuleStore.stockWeeklySeries(src);
    var stockItems = src.items.filter(function(i) { return i.status === "Disponível"; });
    var soldItems = src.items.filter(function(i) { return i.status === "Vendido"; });
    var header = ["ID", "Nome", "Estado", "Compra", "Venda", "Custos extra", "Lucro", "Data compra", "Data venda", "Chegou", "Suspenso", "Limite"];

    var html = [
      "<html xmlns:o=\"urn:schemas-microsoft-com:office:office\" xmlns:x=\"urn:schemas-microsoft-com:office:excel\">",
      "<head><meta charset=\"UTF-8\"><title>Loja backup</title></head><body>",
      htmlTable("Stock (" + stockItems.length + ")", header, stockItems.map(function(item) { return itemCells(item, false); })),
      htmlTable("Vendidos (" + soldItems.length + ")", header, soldItems.map(function(item) { return itemCells(item, true); })),
      htmlTable("Tudo (" + src.items.length + ")", header, src.items.map(function(item) { return itemCells(item, item.status === "Vendido"); })),
      htmlTable("Resumo", ["Campo", "Valor"], [
        ["Peças registadas", statsNow.items],
        ["Em stock", statsNow.disponiveis],
        ["Vendidas", statsNow.vendidos],
        ["Lucro líquido", moneyPt(statsNow.lucroTotal)],
        ["Faturação", moneyPt(statsNow.totalFaturado)],
        ["Capital em stock", moneyPt(statsNow.capitalAtivo)],
        ["Custos extra", moneyPt(statsNow.extrasTotais)],
        ["Média por peça", moneyPt(statsNow.mediaLucro)],
        ["Margem %", moneyPt(statsNow.margemMedia)],
        ["Meta ativa", statsNow.metaAtiva ? "Sim" : "Não"],
        ["Meta", moneyPt(statsNow.meta || 0)],
        ["Progresso %", moneyPt(statsNow.percentagem)],
        ["Desde", statsNow.inicio || ""],
        ["Exportado em", todayKey()],
      ]),
      htmlTable("Semanas", ["Semana", "Lucro", "Compras"], weeklyNow.labels.map(function(label, i) {
        return [label, moneyPt(weeklyNow.lucros[i] || 0), weeklyNow.compras[i] || 0];
      })),
      "</body></html>",
    ].join("");

    var blob = new Blob(["\uFEFF" + html], { type: "application/vnd.ms-excel;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "loja-backup-" + todayKey() + ".xls";
    document.body.appendChild(a);
    a.click();
    setTimeout(function() {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 800);
    flash(src.items.length + " artigos exportados para Excel.");
  }

  var stats = useMemo(function() { return data ? projectModuleStore.stockStats(data) : null; }, [data]);
  var week = useMemo(function() { return data ? projectModuleStore.stockThisWeek(data) : null; }, [data]);
  var weekly = useMemo(function() { return data ? projectModuleStore.stockWeeklySeries(data) : { labels: ["Semana Atual"], lucros: [0], compras: [0] }; }, [data]);
  var disponiveis = useMemo(function() {
    if (!data) return [];
    return projectModuleStore.sortStockByPurchaseDate(data.items.filter(function(i) { return i.status === "Disponível"; }));
  }, [data]);
  var emStock = useMemo(function() {
    return disponiveis.filter(function(i) { return !i.suspenso; });
  }, [disponiveis]);
  var retornoEsperado = null;
  var retornoTotal = 0;
  var retornoAny = false;
  emStock.forEach(function(item) {
    var line = projectModuleStore.stockExpectedProfit(item);
    if (line == null) return;
    retornoAny = true;
    retornoTotal += line;
  });
  if (retornoAny) retornoEsperado = retornoTotal;
  var ctxItem = ctx && data ? data.items.find(function(i) { return i.id === ctx.id; }) : null;
  var vendidos = useMemo(function() {
    if (!data) return [];
    return projectModuleStore.sortStockBySaleDate(data.items.filter(function(i) { return i.status === "Vendido"; }));
  }, [data]);
  var sheetItem = sheet && data ? data.items.find(function(i) { return i.id === sheet.id; }) : null;
  var apontamentos = (data && data.apontamentos) || [];
  var apontado = apontamentos.reduce(function(sum, row) { return sum + (Number(row.valor) || 0); }, 0);

  if (!data || !stats) {
    return (
      <ModuleShell mc={MC} icon="◎" title="Loja" subtitle="A carregar…">
        <style>{STOCK_CSS}</style>
      </ModuleShell>
    );
  }

  var draftRetorno = null;
  if (sheet && sheet.type === "expect") {
    var draftTotal = 0;
    var draftAny = false;
    emStock.forEach(function(item) {
      var raw = expectMap[item.id];
      if (raw == null || String(raw).trim() === "") return;
      var val = parseMoney(raw);
      if (isNaN(val) || val <= 0) return;
      var line = projectModuleStore.stockExpectedProfit(item, val);
      if (line == null) return;
      draftAny = true;
      draftTotal += line;
    });
    if (draftAny) draftRetorno = draftTotal;
  }

  function openExpect() {
    var map = {};
    emStock.forEach(function(item) {
      map[item.id] = item.venda_esperada > 0 ? String(item.venda_esperada) : "";
    });
    setExpectMap(map);
    setSheet({ type: "expect" });
    setMsg(null);
  }

  function setExpect(id, value) {
    setExpectMap(function(prev) {
      var next = Object.assign({}, prev);
      next[id] = value;
      return next;
    });
  }

  function confirmExpect() {
    var src = dataRef.current || data;
    if (!src) return;
    var invalid = false;
    var nextItems = src.items.map(function(i) {
      if (!Object.prototype.hasOwnProperty.call(expectMap, i.id) && !Object.prototype.hasOwnProperty.call(expectMap, String(i.id))) return i;
      var raw = expectMap[i.id];
      if (raw == null) raw = expectMap[String(i.id)];
      if (String(raw == null ? "" : raw).trim() === "") return Object.assign({}, i, { venda_esperada: null });
      var val = parseMoney(raw);
      if (isNaN(val) || val <= 0) { invalid = true; return i; }
      return Object.assign({}, i, { venda_esperada: val });
    });
    if (invalid) { flash("Expectativa inválida.", "err"); return; }
    persist(Object.assign({}, src, { items: nextItems }));
    setSheet(null);
    flash("Expectativa guardada.");
  }

  return (
    <ModuleShell mc={MC} icon="◎" title="Loja" subtitle={hidden ? ("Oculto · " + disponiveis.length + " compras · " + vendidos.length + " vendas") : (stats.disponiveis + " em stock · " + stats.vendidos + " vendidas")}
      action={(
        <div className="ps-actions">
          <button type="button" className={"pm-btn ps-hide" + (hidden ? " on" : "")} onClick={toggleHidden}
            title={hidden ? "Mostrar lucro, gráficos e meta" : "Esconder resultados e mostrar só o que compraste e vendeste"}
            aria-pressed={hidden}
            style={{ background: hidden ? "#2A2A30" : "#1A1A1D", border: hidden ? "1px solid rgba(255,255,255,.45)" : "1px solid rgba(255,255,255,0.14)", color: "#EDEDEF" }}>
            {hidden ? "Oculto" : "Ocultar"}
          </button>
          {hidden ? null : <PrimaryBtn onClick={function() { setSheet({ type: "meta" }); setMsg(null); }}>+ Meta</PrimaryBtn>}
          <button type="button" className="ps-ghost" onClick={exportExcel}>Excel</button>
        </div>
      )}>
      <style>{STOCK_CSS}</style>

      <div className="ps-top">
        <div className="ps-add">
          <div>
            <label className="pm-label">Artigo</label>
            <input id="ps-nome" className="pm-input" value={nome} onChange={function(e) { setNome(e.target.value); }} placeholder="Nome"
              onKeyDown={function(e) { if (e.key === "Enter") addCompra(); }} />
          </div>
          <div>
            <label className="pm-label">Compra</label>
            <input className="pm-input" value={compra} onChange={function(e) { setCompra(e.target.value); }} inputMode="decimal" placeholder="0€"
              style={{ fontFamily: "'Manrope',sans-serif" }} />
          </div>
          <PrimaryBtn onClick={addCompra}>Guardar</PrimaryBtn>
        </div>
      </div>

      {msg && <p className={msg.kind === "err" ? "ps-err" : "ps-ok"}>{msg.text}</p>}

      {!hidden && week ? (
        <div className="ps-week">
          <h3 className="ps-week-h">Esta semana<span>{fmtDay(week.start)} – {fmtDay(week.end)}</span></h3>
          <div className="ps-stats">
            <div className="ps-stat">
              <p>Lucro</p>
              <b style={{ color: week.lucro >= 0 ? "#8FB39B" : "#C08C8C" }}>{fmtShort(week.lucro)}</b>
            </div>
            <div className="ps-stat">
              <p>Vendas</p>
              <b>{fmtShort(week.vendas)}</b>
              <span className="ps-stat-sub">{week.nVendas} {week.nVendas === 1 ? "venda" : "vendas"}</span>
            </div>
            <div className="ps-stat">
              <p>Compras</p>
              <b>{fmtShort(week.compras)}</b>
              <span className="ps-stat-sub">{week.nCompras} {week.nCompras === 1 ? "artigo" : "artigos"}</span>
            </div>
          </div>
        </div>
      ) : null}

      {hidden ? null : (
        <>
      <h3 className="ps-week-h">Total</h3>
      <div className="ps-stats">
        <div className="ps-stat"><p>Lucro</p><b style={{ color: stats.lucroTotal >= 0 ? "#8FB39B" : "#C08C8C" }}>{fmtShort(stats.lucroTotal)}</b></div>
        <div className="ps-stat"><p>Faturação</p><b>{fmtShort(stats.totalFaturado)}</b></div>
        <div className="ps-stat">
          <p>Em stock</p>
          <b style={{ color: "#C4A57C" }}>{fmtShort(stats.capitalAtivo)}</b>
          {retornoEsperado != null ? (
            <span className="ps-stat-sub" style={{ color: retornoEsperado >= 0 ? "#8FB39B" : "#C08C8C" }}>
              {(retornoEsperado >= 0 ? "+" : "") + fmtShort(retornoEsperado)}
            </span>
          ) : null}
          <button type="button" className="ps-expect" onClick={openExpect}>Expectativa</button>
        </div>
        <div className="ps-stat">
          <p>Margem</p>
          <b>{stats.margemMedia.toFixed(0)}%</b>
          <span className="ps-stat-sub">média {fmtShort(stats.mediaLucro)}</span>
        </div>
      </div>
        </>
      )}

      {!hidden && stats.metaAtiva ? (
        <div className="ps-meta">
          <div className="ps-meta-row">
            <div>
              <p className="pm-label" style={{ marginBottom: 4 }}>Meta de lucro</p>
              <p style={{ margin: 0, fontFamily: "'Manrope',sans-serif", fontSize: 16, fontWeight: 600 }}>
                {fmtShort(stats.lucroTotal)} <span style={{ color: "#6E6E76", fontSize: 12 }}>/ {fmtShort(stats.meta)}</span>
              </p>
              <p style={{ margin: "5px 0 0", fontSize: 11, color: "#A0A0A8", fontFamily: "'Manrope',sans-serif" }}>
                {stats.percentagem.toFixed(0)}% · {stats.dias} dias
              </p>
            </div>
            <button type="button" className="ps-ghost" onClick={retirarMeta}>Retirar</button>
          </div>
          <div className="ps-meta-bar"><div className="ps-meta-fill" style={{ width: stats.percentagem + "%" }} /></div>
        </div>
      ) : null}

      {hidden ? null : (
      <div className="ps-charts">
        <div className="ps-chart">
          <h3>Lucro / semana</h3>
          <ChartFrame title="Lucro semanal" kind="line" color="#8FA8C4" labels={weekly.labels} values={weekly.lucros} />
        </div>
        <div className="ps-chart">
          <h3>Compras / semana</h3>
          <ChartFrame title="Compras semanais" kind="bar" color="#8FB39B" labels={weekly.labels} values={weekly.compras} />
        </div>
      </div>
      )}

      <div className="ps-tabs">
        <div className="pm-seg">
          <button type="button" className={tab === "stock" ? "on" : ""} onClick={function() { selectTab("stock"); }}
            style={tab === "stock" ? { background: "#E6E6E9" } : null}>{hidden ? "Compras" : "Stock"} · {hidden ? disponiveis.length : emStock.length}</button>
          <button type="button" className={tab === "vendas" ? "on" : ""} onClick={function() { selectTab("vendas"); }}
            style={tab === "vendas" ? { background: "#E6E6E9" } : null}>Vendidos · {vendidos.length}</button>
          {hidden ? null : (
          <button type="button" className={tab === "invest" ? "on" : ""} onClick={function() { selectTab("invest"); }}
            style={tab === "invest" ? { background: "#E6E6E9" } : null}>Investimentos · {apontamentos.length}</button>
          )}
        </div>
      </div>

      {tab === "stock" && (
        disponiveis.length === 0 ? (
          <p className="ps-empty">Nada em stock. Adiciona uma compra acima.</p>
        ) : (
          <div className="ps-list marks">
            {disponiveis.map(function(item) {
              return (
                <div key={item.id} className="ps-line">
                {item.limite ? <ClockMark /> : null}
                <article className="ps-card" onContextMenu={function(e) {
                  e.preventDefault();
                  var x = Math.max(8, Math.min(e.clientX, window.innerWidth - 210));
                  var y = Math.max(8, Math.min(e.clientY, window.innerHeight - 108));
                  setCtx({ id: item.id, x: x, y: y });
                }}>
                  <div>
                    <h4 className={item.suspenso ? "suspenso" : ""}>{item.nome}</h4>
                    <p className="meta">#{item.id} · compra {fmtShort(item.compra)}{item.custo_adicional ? " · extra " + fmtShort(item.custo_adicional) : ""} · {fmtDay(item.data_compra)}{item.suspenso ? " · suspenso" : ""}</p>
                  </div>
                  <div className="ps-acts">
                    <button type="button" className="ps-link sell" onClick={function() { openSell(item); }}>Vender</button>
                    {!item.chegou ? (
                      <button type="button" className="ps-link arrive" onClick={function() { markArrived(item); }}>a chegar...</button>
                    ) : null}
                    <button type="button" className="ps-link" onClick={function() { openEdit(item); }}>Editar</button>
                    <button type="button" className="ps-link del" onClick={function() { removeItem(item); }}>Remover</button>
                  </div>
                </article>
                </div>
              );
            })}
          </div>
        )
      )}

      {tab === "invest" && (
        <div>
          <p className="ps-hint">Aponta o que investiste neste projeto. Estes valores ficam só aqui e não entram no lucro, na faturação, na margem nem na meta.</p>
          <div className="ps-add" style={{ marginBottom: 12 }}>
            <div>
              <label className="pm-label">Descrição</label>
              <input className="pm-input" value={invTitle} onChange={function(e) { setInvTitle(e.target.value); }} placeholder="Envios, anúncios, stock inicial..."
                onKeyDown={function(e) { if (e.key === "Enter") addApontamento(); }} />
            </div>
            <div>
              <label className="pm-label">Valor</label>
              <input className="pm-input" value={invAmount} onChange={function(e) { setInvAmount(e.target.value); }} inputMode="decimal" placeholder="0€"
                style={{ fontFamily: "'Manrope',sans-serif" }} onKeyDown={function(e) { if (e.key === "Enter") addApontamento(); }} />
            </div>
            <PrimaryBtn onClick={addApontamento}>Apontar</PrimaryBtn>
          </div>
          {apontamentos.length === 0 ? (
            <p className="ps-empty">Ainda sem investimentos apontados.</p>
          ) : (
            <div className="ps-list">
              <p className="ps-hint" style={{ marginBottom: 4 }}>Total apontado {fmtShort(apontado)}</p>
              {apontamentos.map(function(row) {
                return (
                  <article key={row.id} className="ps-card">
                    <div>
                      <h4>{row.titulo}</h4>
                      <p className="meta">{fmtDay(row.dia)} · {fmtShort(row.valor)}</p>
                    </div>
                    <div className="ps-acts">
                      <button type="button" className="ps-link del" onClick={function() { removeApontamento(row.id); }}>Remover</button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === "vendas" && (
        vendidos.length === 0 ? (
          <p className="ps-empty">Ainda sem vendas.</p>
        ) : (
          <div className="ps-list">
            {vendidos.map(function(item) {
              var lucro = projectModuleStore.stockItemProfit(item);
              return (
                <article key={item.id} className="ps-card">
                  <div>
                    <h4>{item.nome}</h4>
                    <p className="meta">
                      #{item.id} · compra {fmtShort(item.compra)} · venda {fmtShort(item.venda)}
                      {item.custo_adicional ? " · extra " + fmtShort(item.custo_adicional) : ""}
                      {hidden ? "" : " · "}
                      {hidden ? null : <span style={{ color: lucro >= 0 ? "#8FB39B" : "#C08C8C", fontWeight: 600 }}>{(lucro >= 0 ? "+" : "") + fmtShort(lucro)}</span>}
                      {item.data_venda ? " · " + fmtDay(item.data_venda) : ""}
                    </p>
                  </div>
                  <div className="ps-acts">
                    <button type="button" className="ps-link" onClick={function() { openEdit(item); }}>Editar</button>
                    <button type="button" className="ps-link del" onClick={function() { removeItem(item); }}>Remover</button>
                  </div>
                </article>
              );
            })}
          </div>
        )
      )}

      <button type="button" className="ps-more" onClick={function() { setShowMore(!showMore); }}>
        {showMore ? "Esconder extras" : "Importar JSON"}
      </button>
      {showMore && (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 10 }}>
          <input ref={fileRef} type="file" accept=".json,application/json" style={{ display: "none" }}
            onChange={function(e) { importJsonFile(e.target.files && e.target.files[0]); e.target.value = ""; }} />
          <PrimaryBtn onClick={function() { if (fileRef.current) fileRef.current.click(); }}>Importar stock_data.json</PrimaryBtn>
        </div>
      )}

      {ctx && ctxItem ? (
        <div className="ps-menu-bk" style={{ position: "fixed", inset: 0, zIndex: 89 }} onClick={function() { setCtx(null); }} onContextMenu={function(e) { e.preventDefault(); setCtx(null); }}>
          <div className="ps-menu" style={{ left: ctx.x, top: ctx.y }} onClick={function(e) { e.stopPropagation(); }}>
            <button type="button" className={ctxItem.suspenso ? "on" : ""} onClick={function() { toggleSuspenso(ctxItem); }}>
              {ctxItem.suspenso ? "Retirar suspensão" : "Pedido suspenso"}
            </button>
            <button type="button" className={ctxItem.limite ? "limit on" : ""} onClick={function() { toggleLimite(ctxItem); }}>
              {ctxItem.limite ? "Retirar limite" : "Limite atingido"}
            </button>
          </div>
        </div>
      ) : null}

      {sheet && (
        <div className="ps-sheet-bk" onClick={function(e) { if (e.target === e.currentTarget) setSheet(null); }}>
          <div className={"ps-sheet" + (sheet.type === "expect" ? " expect" : "")}>
            {sheet.type === "sell" && sheetItem && (
              <>
                <h3>Vender · {sheetItem.nome}</h3>
                <div className="row">
                  <div>
                    <label className="pm-label">Preço de venda</label>
                    <input className="pm-input" value={venda} onChange={function(e) { setVenda(e.target.value); }} inputMode="decimal" placeholder="55" autoFocus
                      style={{ fontFamily: "'Manrope',sans-serif" }} />
                  </div>
                  <div>
                    <label className="pm-label">Custos extra</label>
                    <input className="pm-input" value={extra} onChange={function(e) { setExtra(e.target.value); }} inputMode="decimal"
                      style={{ fontFamily: "'Manrope',sans-serif" }} />
                  </div>
                </div>
                <div className="acts">
                  <PrimaryBtn onClick={confirmSell}>Registar venda</PrimaryBtn>
                  <button type="button" className="ps-ghost" onClick={function() { setSheet(null); }}>Cancelar</button>
                </div>
              </>
            )}
            {sheet.type === "edit" && sheetItem && (
              <>
                <h3>Editar · #{sheetItem.id}</h3>
                <div className="row">
                  <div>
                    <label className="pm-label">Nome</label>
                    <input className="pm-input" value={editNome} onChange={function(e) { setEditNome(e.target.value); }} />
                  </div>
                  <div>
                    <label className="pm-label">Compra</label>
                    <input className="pm-input" value={editCompra} onChange={function(e) { setEditCompra(e.target.value); }} inputMode="decimal"
                      style={{ fontFamily: "'Manrope',sans-serif" }} />
                  </div>
                  <div>
                    <label className="pm-label">Custos extra</label>
                    <input className="pm-input" value={editExtra} onChange={function(e) { setEditExtra(e.target.value); }} inputMode="decimal"
                      style={{ fontFamily: "'Manrope',sans-serif" }} />
                  </div>
                  <div>
                    <label className="pm-label">Venda (vazio = em stock)</label>
                    <input className="pm-input" value={venda} onChange={function(e) { setVenda(e.target.value); }} inputMode="decimal"
                      style={{ fontFamily: "'Manrope',sans-serif" }} />
                  </div>
                  <label className="ps-check">
                    <input type="checkbox" checked={aChegar} onChange={function(e) { setAChegar(e.target.checked); }} />
                    Ainda a chegar
                  </label>
                </div>
                <div className="acts">
                  <PrimaryBtn onClick={confirmEdit}>Guardar</PrimaryBtn>
                  <button type="button" className="ps-ghost" onClick={function() { setSheet(null); }}>Cancelar</button>
                </div>
              </>
            )}
            {sheet.type === "expect" && (
              <>
                <h3>Expectativa de venda</h3>
                <p className="ps-hint">Preço a que esperas vender cada artigo em stock. O retorno é a soma do lucro esperado: venda − compra − extra.</p>
                {emStock.length === 0 ? (
                  <p className="ps-empty">Nada em stock.</p>
                ) : (
                  <div className="ps-expect-list">
                    {emStock.map(function(item) {
                      var raw = expectMap[item.id] != null ? expectMap[item.id] : "";
                      var linha = null;
                      if (String(raw).trim() !== "") {
                        var val = parseMoney(raw);
                        if (!isNaN(val) && val > 0) linha = projectModuleStore.stockExpectedProfit(item, val);
                      }
                      return (
                        <div key={item.id} className="ps-expect-row">
                          <div>
                            <h4>{item.nome}</h4>
                            <p className="meta">
                              compra {fmtShort(item.compra)}
                              {item.custo_adicional ? " · extra " + fmtShort(item.custo_adicional) : ""}
                              {linha == null ? "" : " · "}
                              {linha == null ? null : <span style={{ color: linha >= 0 ? "#8FB39B" : "#C08C8C" }}>{(linha >= 0 ? "+" : "") + fmtShort(linha)}</span>}
                            </p>
                          </div>
                          <input className="pm-input" value={raw} onChange={function(e) { setExpect(item.id, e.target.value); }} inputMode="decimal" placeholder="0€"
                            style={{ fontFamily: "'Manrope',sans-serif" }} />
                        </div>
                      );
                    })}
                  </div>
                )}
                <p className="ps-expect-sum">
                  Retorno esperado{" "}
                  <b style={{ color: draftRetorno == null ? "#6E6E76" : draftRetorno >= 0 ? "#8FB39B" : "#C08C8C" }}>
                    {draftRetorno == null ? "—" : (draftRetorno >= 0 ? "+" : "") + fmtShort(draftRetorno)}
                  </b>
                </p>
                <div className="acts">
                  <PrimaryBtn onClick={confirmExpect}>Guardar</PrimaryBtn>
                  <button type="button" className="ps-ghost" onClick={function() { setSheet(null); }}>Cancelar</button>
                </div>
              </>
            )}
            {sheet.type === "meta" && (
              <>
                <h3>{stats.metaAtiva ? "Alterar meta" : "Nova meta"}</h3>
                <div className="row">
                  <div>
                    <label className="pm-label">Objetivo de lucro €</label>
                    <input className="pm-input" value={metaVal} onChange={function(e) { setMetaVal(e.target.value); }} inputMode="decimal" placeholder="500"
                      style={{ fontFamily: "'Manrope',sans-serif" }} />
                  </div>
                </div>
                <div className="acts">
                  <PrimaryBtn onClick={definirMeta}>Ativar</PrimaryBtn>
                  <button type="button" className="ps-ghost" onClick={function() { setSheet(null); }}>Cancelar</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </ModuleShell>
  );
}
