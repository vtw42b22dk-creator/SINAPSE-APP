export var MESA_FILTRO = {
  soAtivos: true,
  excluirOcultos: true,
  excluirVendidos: true,
  excluirInativos: true,
  soComResposta: true,
  excluirPadraoSemResposta: true,
};

export var ENVIO_SO_VAZIAS = {
  soSemMensagens: true,
  verificarMensagens: true,
  ignorarComMensagens: true,
};

export function extrasDeAcao(acao, extra) {
  extra = Object.assign({}, extra || {});
  if (acao === "mesa") return Object.assign({}, MESA_FILTRO, extra);
  if (acao === "modo-vendedor" || acao === "auto-envio") return Object.assign({}, ENVIO_SO_VAZIAS, extra);
  return extra;
}

export function filtrarConversasAtivas(itens, anuncios, textoBot) {
  var lista = Array.isArray(itens) ? itens : [];
  var catalogo = Array.isArray(anuncios) ? anuncios : [];
  var ativos = catalogo.filter(function(a) { return !artigoInativo(a); });
  var temCatalogo = catalogo.length > 0;
  var bot = textoBot || "";

  return lista.filter(function(c) {
    if (!c) return false;
    if (!artigoDaConversaAtivo(c, ativos, temCatalogo)) return false;
    return respondeuAoBot(c, bot);
  });
}

export function contarPropostas(itens) {
  return (itens || []).filter(function(c) {
    return c && c.oferta != null && c.oferta !== "";
  }).length;
}

function norm(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function idsDe(obj) {
  if (!obj) return [];
  return [obj.id, obj.artigoId, obj.itemId, obj.item_id, obj.catalogId]
    .map(function(x) { return x == null || x === "" ? "" : String(x); })
    .filter(Boolean);
}

function idFromUrl(url) {
  var m = String(url || "").match(/\/items\/(\d+)/);
  return m ? m[1] : "";
}

export function artigoInativo(a) {
  if (!a) return true;
  if (a.oculto || a.hidden || a.vendido || a.sold || a.inativo || a.inactive || a.closed) return true;
  if (a.ativo === false || a.active === false || a.publicado === false) return true;
  var st = norm(a.status || a.estado || a.state || "");
  if (/^(ocult|hidden|sold|vendid|inativ|inactive|closed|reserv)/.test(st)) return true;
  if (norm(a.cor) === "oculto") return true;
  return false;
}

function artigoDaConversaAtivo(c, ativos, temCatalogo) {
  if (!temCatalogo) return true;
  var ids = idsDe(c);
  var urlId = idFromUrl(c.url) || idFromUrl(c.itemUrl) || idFromUrl(c.artigoUrl);
  if (urlId) ids.push(urlId);
  var nome = norm(c.artigo || c.titulo || c.item || "");
  if (!ids.length && !nome) return true;

  return ativos.some(function(a) {
    var aIds = idsDe(a);
    if (ids.some(function(id) { return aIds.indexOf(id) >= 0; })) return true;
    var t = norm(a.titulo || a.title || a.nome || "");
    if (nome && t && (nome === t || (nome.length >= 8 && (t.indexOf(nome) >= 0 || nome.indexOf(t) >= 0)))) return true;
    return false;
  });
}

export function parecePadraoBot(previa, textoBot) {
  var p = norm(previa);
  var b = norm(textoBot);
  if (!p || !b) return false;
  if (p === b) return true;
  if (b.indexOf(p) === 0 && p.length >= 24) return true;
  if (p.indexOf(b) === 0 && b.length >= 24) return true;
  var head = b.slice(0, 40);
  return head.length >= 24 && p.indexOf(head) === 0;
}

export function respondeuAoBot(c, textoBot) {
  if (!c) return false;
  if (c.respondeu === true || c.reply === true || c.comResposta === true || c.resposta === true) return true;
  if (c.respondeu === false || c.soBot === true || c.botSemResposta === true) return false;
  if (c.oferta != null && c.oferta !== "") return true;

  var n = Number(c.nMensagens != null ? c.nMensagens : (c.mensagens != null ? c.mensagens : c.msgs));
  var previa = c.previa || c.texto || "";
  var padrao = parecePadraoBot(previa, textoBot);

  if (Number.isFinite(n)) {
    if (n <= 1) return false;
    if (padrao) return false;
    return true;
  }

  var ultima = norm(c.ultimaDe || c.de || c.lastFrom || "");
  if (ultima === "comprador" || ultima === "buyer" || ultima === "eles" || ultima === "other") return true;
  if (padrao) return false;
  if (!norm(textoBot)) return Boolean(String(previa).trim());
  return Boolean(String(previa).trim());
}
