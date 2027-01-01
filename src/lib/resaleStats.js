import { stockExpectedProfit, stockItemProfit, stockItemPurchaseDay, stockItemSaleDay, stockStats, sortStockBySaleDate } from "./projectModuleStore.js";

/** Números da loja de sapatilhas para o Início. Dias em "aaaa-mm-dd". */

function shift(day, n) {
  var p = day.split("-").map(Number);
  var d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
  return d.toISOString().slice(0, 10);
}

function daysBetween(from, to) {
  return Math.max(0, Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86400000));
}

function summary(items) {
  var out = { lucro: 0, faturado: 0, vendas: items.length };
  items.forEach(function(i) { out.lucro += stockItemProfit(i); out.faturado += Number(i.venda) || 0; });
  out.margem = out.faturado > 0 ? out.lucro / out.faturado * 100 : null;
  return out;
}

export function resaleOverview(data, today) {
  var items = (data && data.items) || [];
  var sold = items.filter(function(i) { return i.status === "Vendido"; });
  var open = items.filter(function(i) { return i.status !== "Vendido" && !i.suspenso; });
  function soldBetween(from, to) {
    return sold.filter(function(i) { var d = stockItemSaleDay(i); return d >= from && d <= to; });
  }
  var total = stockStats(data);
  var daily = { lucro: {}, vendas: {} };
  var wait = 0, waited = 0;
  sold.forEach(function(i) {
    var day = stockItemSaleDay(i), bought = stockItemPurchaseDay(i);
    daily.lucro[day] = (daily.lucro[day] || 0) + stockItemProfit(i);
    daily.vendas[day] = (daily.vendas[day] || 0) + 1;
    if (bought && day) { wait += daysBetween(bought, day); waited += 1; }
  });
  var expected = 0, priced = 0;
  open.forEach(function(i) {
    var gain = stockExpectedProfit(i);
    if (gain != null) { expected += gain; priced += 1; }
  });
  return {
    now: summary(soldBetween(shift(today, -29), today)),
    before: summary(soldBetween(shift(today, -59), shift(today, -30))),
    daily: daily,
    lucro: total.lucroTotal,
    vendidos: total.vendidos,
    media: total.vendidos ? total.mediaLucro : null,
    meta: total.metaAtiva ? total.meta : 0,
    capital: total.capitalAtivo,
    emStock: open.length,
    aCaminho: open.filter(function(i) { return !i.chegou; }).length,
    esperado: priced ? expected : null,
    diasAteVender: waited ? Math.round(wait / waited) : null,
    parados: open.map(function(i) {
      var bought = stockItemPurchaseDay(i);
      return { id: i.id, nome: i.nome, compra: Number(i.compra) || 0, ganho: stockExpectedProfit(i), chegou: i.chegou === true, dias: bought ? daysBetween(bought, today) : 0 };
    }).sort(function(a, b) { return b.dias - a.dias || a.id - b.id; }),
    vendas: sortStockBySaleDate(sold).map(function(i) {
      return { id: i.id, nome: i.nome, venda: Number(i.venda) || 0, lucro: stockItemProfit(i), dia: stockItemSaleDay(i) };
    }),
  };
}
