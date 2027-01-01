/** Preferências da Loja neste aparelho: valores escondidos e separador aberto. */

function key(projectId) {
  return "sinapse-stock-ui-v1:" + projectId;
}

export function readStockUi(projectId) {
  try {
    var raw = JSON.parse(localStorage.getItem(key(projectId)) || "null");
    if (!raw || typeof raw !== "object") return { hidden: false, tab: "stock" };
    var tab = raw.tab === "vendas" || raw.tab === "invest" || raw.tab === "stock" ? raw.tab : "stock";
    return { hidden: !!raw.hidden, tab: tab };
  } catch {
    return { hidden: false, tab: "stock" };
  }
}

export function writeStockUi(projectId, patch) {
  var next = Object.assign({}, readStockUi(projectId), patch);
  try { localStorage.setItem(key(projectId), JSON.stringify({ hidden: !!next.hidden, tab: next.tab || "stock" })); } catch { /* sem espaço: a preferência não fica guardada */ }
}
