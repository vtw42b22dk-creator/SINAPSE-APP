import { useEffect, useMemo, useRef, useState } from "react";
import * as projectModuleStore from "../lib/projectModuleStore";
import { ModuleShell, PrimaryBtn, Stat } from "./ProjectModules";
import Segmented from "./Segmented";
import { CloseIcon, EyeIcon, MoreIcon, PencilIcon, TrashIcon, UploadIcon } from "./icons";
import { useCloudSync } from "../lib/useCloudSync";
import { pauseCloudPull, isCloudPullPaused } from "../lib/cloudSyncGuard";
import { onSync } from "../lib/syncEvents";

var STOCK_CSS = [
  ".ps-actions{display:flex;gap:8px;flex-wrap:wrap}",
  "#root .ps-hide.on{border-color:transparent;background:rgba(215,139,247,.16);color:#dea0fa}",
  ".ps-msg{margin-bottom:14px;padding:11px 14px;border-radius:12px;background:rgba(60,190,100,.12);color:var(--pos);font-size:14px}",
  ".ps-msg.is-bad{background:rgba(240,80,110,.12);color:var(--neg)}",
  ".pm-stat .ps-expect{margin-top:9px;min-height:30px;padding:0 11px;border:1px solid var(--line-2);border-radius:999px;background:transparent;color:var(--muted);font-size:13px;cursor:pointer}",
  ".pm-stat .ps-expect:hover{color:var(--text);border-color:rgba(255,255,255,.24)}",
  ".ps-main{display:flex;flex-direction:column;gap:16px;min-width:0}",
  ".ps-charts{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px}",
  ".ps-chart svg{display:block;width:100%;height:auto;margin-top:12px;overflow:visible}",
  ".ps-chart text{fill:var(--faint);font-size:12.5px;font-family:var(--font)}",
  ".ps-tabs{display:flex;margin-bottom:12px}",
  ".ps-hint{margin-bottom:14px;font-size:14px;line-height:1.5;color:var(--muted)}",
  ".ps-row{display:flex;align-items:center;gap:12px;min-height:60px;padding:8px 0;border-top:1px solid var(--line)}",
  ".ps-row>div:first-child{flex:1;min-width:0}",
  ".ps-row h4{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:15px;font-weight:400;line-height:1.3;overflow-wrap:anywhere}",
  ".ps-row .meta{margin-top:2px;font-size:13px;color:var(--faint);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}",
  ".ps-acts{display:flex;align-items:center;gap:2px;flex-shrink:0}",
  ".ps-acts .ui-line-btn,.ps-acts .ps-sell{min-height:34px;margin-right:6px;padding:0 13px}",
  ".ps-acts .ps-sell{border:none;border-radius:9px;background:rgba(185,220,60,.15);color:#c9e85a;font-size:13.5px;cursor:pointer}",
  ".ps-acts .ps-sell:hover{background:rgba(185,220,60,.26)}",
  ".ps-meta-v{margin-top:8px;font-size:26px;font-weight:350;letter-spacing:-.025em}",
  ".ps-meta-v small{font-size:15px;color:var(--faint);letter-spacing:0}",
  ".ps-meta-bar{height:7px;margin:14px 0 10px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden}",
  ".ps-meta-bar i{display:block;height:100%;border-radius:99px;background:var(--lime)}",
  ".ps-meta-ft{display:flex;align-items:center;justify-content:space-between;font-size:13.5px;color:var(--faint)}",
  ".ps-plain{min-height:32px;padding:0;border:none;background:none;color:var(--muted);font-size:13.5px;cursor:pointer}",
  ".ps-plain:hover{color:var(--text)}",
  ".ps-menu{position:fixed;z-index:121;min-width:200px;padding:6px;border:1px solid var(--line-2);border-radius:14px;background:var(--pop);box-shadow:var(--shadow-pop)}",
  ".ps-menu button{display:block;width:100%;min-height:40px;padding:0 12px;border:none;border-radius:9px;background:transparent;color:var(--text);font-size:14px;text-align:left;cursor:pointer}",
  ".ps-menu button:hover{background:var(--hover)}",
  ".ps-check{display:flex;align-items:center;gap:10px;min-height:44px;margin-top:10px;font-size:14px;cursor:pointer}",
  ".ps-check input{width:17px;height:17px}",
  ".ps-expect-row{display:grid;grid-template-columns:minmax(0,1fr) 100px;gap:12px;align-items:center;padding:10px 0;border-top:1px solid var(--line)}",
  ".ps-expect-row h4{font-size:14.5px;font-weight:400}",
  ".ps-expect-row .meta{font-size:13px;color:var(--faint)}",
  ".ps-expect-sum{margin-right:auto;align-self:center;font-size:13.5px;color:var(--muted)}",
  ".ps-expect-sum b{display:block;font-size:17px;font-weight:450}",
  "@media(max-width:1199px){.ps-acts .ui-x{width:42px;height:42px}.ps-acts .ui-line-btn,.ps-acts .ps-sell{min-height:42px}.ps-main{order:0}}",
  "@media(max-width:719px){.ps-charts{grid-template-columns:minmax(0,1fr);gap:12px}.ps-row{flex-wrap:wrap}.ps-row>div:first-child{flex:1 1 100%}.ps-acts{width:100%}.ps-acts .ui-x:first-of-type{margin-left:auto}.ps-tabs .ui-seg{width:100%}.ps-tabs .ui-seg button{flex:1;padding:0 6px}}",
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
  var kind = props.kind || "line";
  var w = 440, h = 150, padL = 62, padR = 14, padT = 10, padB = 28;
  var innerW = w - padL - padR, innerH = h - padT - padB;
  var max = Math.max.apply(null, values.concat([0]));
  var min = Math.min.apply(null, values.concat([0]));
  if (max === min) max = min + 1;
  function xAt(i) {
    if (labels.length <= 1) return padL + innerW / 2;
    return padL + 12 + (i / (labels.length - 1)) * (innerW - 24);
  }
  function yAt(v) {
    return padT + (1 - ((v - min) / (max - min))) * innerH;
  }
  var points = values.map(function(v, i) { return xAt(i) + "," + yAt(v); }).join(" ");
  var area = values.length
    ? (xAt(0) + "," + yAt(min) + " " + points + " " + xAt(labels.length - 1) + "," + yAt(min))
    : "";
  var barW = labels.length ? Math.min(16, innerW / labels.length * 0.45) : 16;
  var showEvery = Math.ceil(labels.length / 6);

  var line = values.map(function(v, i) { return (i ? "L" : "M") + xAt(i) + " " + yAt(v); }).join(" ");
  var last = values.length - 1;

  return (
    <svg viewBox={"0 0 " + w + " " + h} role="img" aria-label={props.title + ": " + labels.map(function(l, i) { return l + " " + fmtShort(values[i]); }).join(", ")}>
      <defs>
        <linearGradient id="ps-orchid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D78BF7" stopOpacity=".32" /><stop offset="1" stopColor="#D78BF7" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[max, (max + min) / 2, min].map(function(v) {
        return (
          <g key={v}>
            <line x1={padL} y1={yAt(v)} x2={w - padR} y2={yAt(v)} stroke="rgba(255,255,255,.12)" strokeDasharray="2 6" />
            <text x={0} y={yAt(v) + 4}>{Math.round(v)}€</text>
          </g>
        );
      })}
      {kind === "line" && values.length > 0 && (
        <g>
          <polygon points={area} fill="url(#ps-orchid)" />
          <path d={line} fill="none" stroke="#D78BF7" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={xAt(last)} cy={yAt(values[last])} r="5" fill="#D78BF7" stroke="#1b1c1f" strokeWidth="3" />
        </g>
      )}
      {kind === "bar" && values.map(function(v, i) {
        var bh = Math.max(Math.abs(yAt(0) - yAt(v)), v ? 6 : 3);
        return <rect key={i} x={xAt(i) - barW / 2} y={yAt(0) - bh} width={barW} height={bh} fill={v ? "#B9DC3C" : "rgba(255,255,255,.14)"} rx={Math.min(barW / 2, bh / 2)} />;
      })}
      {labels.map(function(label, i) {
        if (i % showEvery !== 0) return null;
        return <text key={label + i} x={xAt(i)} y={h - 4} textAnchor="middle">{String(label).replace(/\/\d+$/, "")}</text>;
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
      <ModuleShell id="stock" title="Loja" subtitle="A carregar…" />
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

  function openMenu(item, x, y) {
    setCtx({ id: item.id, x: Math.max(8, Math.min(x, window.innerWidth - 210)), y: Math.max(8, Math.min(y, window.innerHeight - 108)) });
  }

  function field(label, value, set, focus) {
    return (
      <label>
        <span className="ui-lbl">{label}</span>
        <input className="pm-input" value={value} onChange={function(e) { set(e.target.value); }} inputMode="decimal" placeholder="0€" autoFocus={!!focus} />
      </label>
    );
  }

  function renderSheet(title, action, confirm, body, extra) {
    return (
      <div className="ui-sheet-bg" onClick={function(e) { if (e.target === e.currentTarget) setSheet(null); }}>
        <div className="ui-sheet" role="dialog" aria-modal="true" aria-label={title}>
          <div className="ui-sheet-hd">
            <h2>{title}</h2>
            <button type="button" className="ui-x" aria-label="Fechar" onClick={function() { setSheet(null); }}><CloseIcon size={18} /></button>
          </div>
          <div className="ui-sheet-body">
            {msg ? <p className={"ps-msg" + (msg.kind === "err" ? " is-bad" : "")} role="status">{msg.text}</p> : null}
            {body}
          </div>
          <div className="ui-sheet-foot">
            {extra || null}
            <button type="button" className="pm-btn" onClick={function() { setSheet(null); }}>Cancelar</button>
            <PrimaryBtn onClick={confirm}>{action}</PrimaryBtn>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ModuleShell id="stock" title="Loja" subtitle={hidden ? (disponiveis.length + " compras, " + vendidos.length + " vendas") : (stats.disponiveis + " em stock, " + stats.vendidos + " vendidas")}
      action={(
        <div className="ps-actions">
          <button type="button" className={"pm-btn ps-hide" + (hidden ? " on" : "")} onClick={toggleHidden}
            title={hidden ? "Mostrar lucro, gráficos e meta" : "Esconder resultados e mostrar só o que compraste e vendeste"}
            aria-pressed={hidden}><EyeIcon />{hidden ? "Mostrar valores" : "Esconder valores"}</button>
          <button type="button" className="pm-btn" onClick={function() { if (fileRef.current) fileRef.current.click(); }}><UploadIcon />Importar</button>
          <button type="button" className="pm-btn" onClick={exportExcel}>Exportar Excel</button>
          <input ref={fileRef} type="file" accept=".json,application/json" aria-label="Importar stock_data.json" style={{ display: "none" }}
            onChange={function(e) { importJsonFile(e.target.files && e.target.files[0]); e.target.value = ""; }} />
        </div>
      )}>
      <style>{STOCK_CSS}</style>

      {msg && !sheet && <p className={"ps-msg" + (msg.kind === "err" ? " is-bad" : "")} role="status">{msg.text}</p>}

      {hidden ? null : (
        <div className="pm-stats">
          <Stat label="Lucro" value={fmtShort(stats.lucroTotal)} tone={stats.lucroTotal >= 0 ? "pos" : "neg"} sub={week ? (week.lucro >= 0 ? "+" : "") + fmtShort(week.lucro) + " esta semana" : null} />
          <Stat label="Faturação" value={fmtShort(stats.totalFaturado)} sub={week ? fmtShort(week.vendas) + " em " + week.nVendas + (week.nVendas === 1 ? " venda" : " vendas") + " esta semana" : null} />
          <Stat label="Em stock" value={fmtShort(stats.capitalAtivo)} sub={week ? fmtShort(week.compras) + " em " + week.nCompras + (week.nCompras === 1 ? " compra" : " compras") + " esta semana" : null}>
            <button type="button" className="ps-expect" onClick={openExpect}>
              {retornoEsperado != null ? "Retorno esperado " + (retornoEsperado >= 0 ? "+" : "") + fmtShort(retornoEsperado) : "Definir expectativa"}
            </button>
          </Stat>
          <Stat label="Margem" value={stats.margemMedia.toFixed(0) + "%"} sub={"Média de " + fmtShort(stats.mediaLucro) + " por venda"} />
        </div>
      )}

      {hidden ? null : (
        <div className="ps-charts">
          <section className="pm-card ps-chart">
            <h3>Lucro por semana</h3>
            <ChartFrame title="Lucro por semana" kind="line" labels={weekly.labels} values={weekly.lucros} />
          </section>
          <section className="pm-card ps-chart">
            <h3>Compras por semana</h3>
            <ChartFrame title="Compras por semana" kind="bar" labels={weekly.labels} values={weekly.compras} />
          </section>
        </div>
      )}

      <div className="pm-duo">
        <div className="ps-main">
          <section className="pm-card">
            <div className="ps-tabs">
              <Segmented label="Lista" value={tab} onChange={selectTab} options={[
                { id: "stock", label: (hidden ? "Compras " : "Stock ") + (hidden ? disponiveis.length : emStock.length) },
                { id: "vendas", label: "Vendidos " + vendidos.length },
              ].concat(hidden ? [] : [{ id: "invest", label: "Investido " + apontamentos.length }])} />
            </div>

            {tab === "stock" && (disponiveis.length === 0 ? (
              <p className="pm-none">Nada em stock. Regista a primeira compra.</p>
            ) : disponiveis.map(function(item) {
              return (
                <article key={item.id} className="ps-row" onContextMenu={function(e) { e.preventDefault(); openMenu(item, e.clientX, e.clientY); }}>
                  <div>
                    <h4>
                      {item.nome}
                      {item.suspenso ? <span className="ui-pill is-neg">Suspenso</span> : null}
                      {item.limite ? <span className="ui-pill is-warn">Limite atingido</span> : null}
                    </h4>
                    <p className="meta">{fmtShort(item.compra)}{item.custo_adicional ? " + " + fmtShort(item.custo_adicional) + " extra" : ""}, {fmtDay(item.data_compra)}, nº {item.id}</p>
                  </div>
                  <div className="ps-acts">
                    {!item.chegou ? <button type="button" className="ui-line-btn" title="Marcar que já chegou" onClick={function() { markArrived(item); }}>Já chegou</button> : null}
                    <button type="button" className="ps-sell" onClick={function() { openSell(item); }}>Vender</button>
                    <button type="button" className="ui-x" aria-label={"Editar " + item.nome} title="Editar" onClick={function() { openEdit(item); }}><PencilIcon /></button>
                    <button type="button" className="ui-x" aria-label={"Mais opções de " + item.nome} title="Mais opções" onClick={function(e) { var r = e.currentTarget.getBoundingClientRect(); openMenu(item, r.right - 200, r.bottom + 6); }}><MoreIcon /></button>
                    <button type="button" className="ui-x is-del" aria-label={"Remover " + item.nome} title="Remover" onClick={function() { removeItem(item); }}><TrashIcon /></button>
                  </div>
                </article>
              );
            }))}

            {tab === "invest" && (
              <div>
                <p className="ps-hint">O que investiste neste projeto{apontamentos.length ? ", " + fmtShort(apontado) + " no total" : ""}. Estes valores ficam só aqui: não contam para o lucro, a margem nem a meta.</p>
                {apontamentos.length === 0 ? (
                  <p className="pm-none">Ainda sem investimentos apontados.</p>
                ) : apontamentos.map(function(row) {
                  return (
                    <article key={row.id} className="ps-row">
                      <div>
                        <h4>{row.titulo}</h4>
                        <p className="meta">{fmtDay(row.dia)}</p>
                      </div>
                      <span className="pm-num">{fmtShort(row.valor)}</span>
                      <div className="ps-acts">
                        <button type="button" className="ui-x is-del" aria-label={"Remover " + row.titulo} onClick={function() { removeApontamento(row.id); }}><TrashIcon /></button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {tab === "vendas" && (vendidos.length === 0 ? (
              <p className="pm-none">Ainda sem vendas.</p>
            ) : vendidos.map(function(item) {
              var lucro = projectModuleStore.stockItemProfit(item);
              return (
                <article key={item.id} className="ps-row">
                  <div>
                    <h4>{item.nome}</h4>
                    <p className="meta">
                      {fmtShort(item.compra)}{item.custo_adicional ? " + " + fmtShort(item.custo_adicional) + " extra" : ""}, vendido por {fmtShort(item.venda)}{item.data_venda ? ", " + fmtDay(item.data_venda) : ""}, nº {item.id}
                    </p>
                  </div>
                  {hidden ? null : <span className={"ui-pill " + (lucro >= 0 ? "is-pos" : "is-neg")}>{(lucro >= 0 ? "+" : "") + fmtShort(lucro)}</span>}
                  <div className="ps-acts">
                    <button type="button" className="ui-x" aria-label={"Editar " + item.nome} title="Editar" onClick={function() { openEdit(item); }}><PencilIcon /></button>
                    <button type="button" className="ui-x is-del" aria-label={"Remover " + item.nome} title="Remover" onClick={function() { removeItem(item); }}><TrashIcon /></button>
                  </div>
                </article>
              );
            }))}
          </section>
        </div>

        <aside className="pm-side">
          {tab === "invest" ? (
            <section className="pm-card">
              <h3>Apontar investimento</h3>
              <div className="pm-fields">
                <input className="pm-input" value={invTitle} onChange={function(e) { setInvTitle(e.target.value); }} placeholder="Envios, anúncios, stock inicial" aria-label="Descrição"
                  onKeyDown={function(e) { if (e.key === "Enter") addApontamento(); }} />
                <input className="pm-input" value={invAmount} onChange={function(e) { setInvAmount(e.target.value); }} inputMode="decimal" placeholder="Valor €" aria-label="Valor em euros"
                  onKeyDown={function(e) { if (e.key === "Enter") addApontamento(); }} />
                <PrimaryBtn onClick={addApontamento}>Apontar</PrimaryBtn>
              </div>
            </section>
          ) : (
            <section className="pm-card">
              <h3>Nova compra</h3>
              <div className="pm-fields">
                <input id="ps-nome" className="pm-input" value={nome} onChange={function(e) { setNome(e.target.value); }} placeholder="Artigo" aria-label="Artigo"
                  onKeyDown={function(e) { if (e.key === "Enter") addCompra(); }} />
                <input className="pm-input" value={compra} onChange={function(e) { setCompra(e.target.value); }} inputMode="decimal" placeholder="Preço de compra €" aria-label="Preço de compra"
                  onKeyDown={function(e) { if (e.key === "Enter") addCompra(); }} />
                <PrimaryBtn onClick={addCompra}>Guardar compra</PrimaryBtn>
              </div>
            </section>
          )}

          {hidden ? null : (
            <section className="pm-card">
              <h3>Meta de lucro</h3>
              {stats.metaAtiva ? (
                <>
                  <p className="ps-meta-v">{fmtShort(stats.lucroTotal)} <small>de {fmtShort(stats.meta)}</small></p>
                  <div className="ps-meta-bar"><i style={{ width: stats.percentagem + "%" }} /></div>
                  <div className="ps-meta-ft">
                    <span>{stats.percentagem.toFixed(0)}% em {stats.dias} {stats.dias === 1 ? "dia" : "dias"}</span>
                    <span style={{ display: "flex", gap: 14 }}>
                      <button type="button" className="ps-plain" onClick={function() { setSheet({ type: "meta" }); setMsg(null); }}>Alterar</button>
                      <button type="button" className="ps-plain" onClick={retirarMeta}>Retirar</button>
                    </span>
                  </div>
                </>
              ) : (
                <div className="pm-fields">
                  <button type="button" className="pm-btn" onClick={function() { setSheet({ type: "meta" }); setMsg(null); }}>Definir meta</button>
                </div>
              )}
            </section>
          )}
        </aside>
      </div>

      {ctx && ctxItem ? (
        <div style={{ position: "fixed", inset: 0, zIndex: 120 }} onClick={function() { setCtx(null); }} onContextMenu={function(e) { e.preventDefault(); setCtx(null); }}>
          <div className="ps-menu" role="menu" style={{ left: ctx.x, top: ctx.y }} onClick={function(e) { e.stopPropagation(); }}>
            <button type="button" role="menuitem" onClick={function() { toggleSuspenso(ctxItem); }}>
              {ctxItem.suspenso ? "Retirar suspensão" : "Pedido suspenso"}
            </button>
            <button type="button" role="menuitem" onClick={function() { toggleLimite(ctxItem); }}>
              {ctxItem.limite ? "Retirar limite" : "Limite atingido"}
            </button>
          </div>
        </div>
      ) : null}

      {sheet && sheet.type === "sell" && sheetItem && renderSheet("Vender " + sheetItem.nome, "Registar venda", confirmSell, (
        <>
          {field("Preço de venda", venda, setVenda, true)}
          {field("Custos extra", extra, setExtra)}
        </>
      ))}
      {sheet && sheet.type === "edit" && sheetItem && renderSheet("Editar artigo", "Guardar", confirmEdit, (
        <>
          <label><span className="ui-lbl">Nome</span><input className="pm-input" value={editNome} onChange={function(e) { setEditNome(e.target.value); }} /></label>
          {field("Preço de compra", editCompra, setEditCompra)}
          {field("Custos extra", editExtra, setEditExtra)}
          {field("Preço de venda, vazio se ainda está em stock", venda, setVenda)}
          <label className="ps-check">
            <input type="checkbox" checked={aChegar} onChange={function(e) { setAChegar(e.target.checked); }} />
            Ainda a chegar
          </label>
        </>
      ))}
      {sheet && sheet.type === "meta" && renderSheet(stats.metaAtiva ? "Alterar meta" : "Nova meta", "Ativar", definirMeta, field("Lucro que queres atingir, em euros", metaVal, setMetaVal, true))}
      {sheet && sheet.type === "expect" && renderSheet("Expectativa de venda", "Guardar", confirmExpect, (
        <>
          <p className="ps-hint">Por quanto esperas vender cada artigo. O retorno é a venda menos a compra e os extras.</p>
          {emStock.length === 0 ? <p className="pm-none">Nada em stock.</p> : emStock.map(function(item) {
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
                    {fmtShort(item.compra)}{item.custo_adicional ? " + " + fmtShort(item.custo_adicional) + " extra" : ""}
                    {linha == null ? null : <span style={{ marginLeft: 8, color: linha >= 0 ? "var(--pos)" : "var(--neg)" }}>{(linha >= 0 ? "+" : "") + fmtShort(linha)}</span>}
                  </p>
                </div>
                <input className="pm-input" value={raw} aria-label={"Venda esperada de " + item.nome} onChange={function(e) { setExpect(item.id, e.target.value); }} inputMode="decimal" placeholder="0€" />
              </div>
            );
          })}
        </>
      ), draftRetorno == null ? null : (
        <p className="ps-expect-sum">Retorno esperado <b style={{ color: draftRetorno >= 0 ? "var(--pos)" : "var(--neg)" }}>{(draftRetorno >= 0 ? "+" : "") + fmtShort(draftRetorno)}</b></p>
      ))}
    </ModuleShell>
  );
}
