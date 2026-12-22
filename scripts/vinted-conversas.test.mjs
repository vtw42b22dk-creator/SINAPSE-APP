import assert from "node:assert/strict";
import test from "node:test";
import {
  artigoInativo,
  contarPropostas,
  extrasDeAcao,
  filtrarConversasAtivas,
  parecePadraoBot,
  respondeuAoBot,
} from "../src/lib/vintedConversas.js";

var BOT = "Olá, vi que gostaste das sapatilhas. Se quiseres medidas ou fotos, diz.";

test("extras de mesa e modo vendedor levam os filtros", function() {
  var mesa = extrasDeAcao("mesa", { acao: "mesa" });
  assert.equal(mesa.acao, "mesa");
  assert.equal(mesa.soAtivos, true);
  assert.equal(mesa.soComResposta, true);
  assert.equal(mesa.excluirPadraoSemResposta, true);

  var envio = extrasDeAcao("modo-vendedor", { acao: "modo-vendedor", ligado: true });
  assert.equal(envio.ligado, true);
  assert.equal(envio.soSemMensagens, true);
  assert.equal(envio.verificarMensagens, true);
  assert.equal(envio.ignorarComMensagens, true);

  var outro = extrasDeAcao("dar-lida", { acao: "dar-lida" });
  assert.equal(outro.soSemMensagens, undefined);
});

test("artigo inativo cobre oculto, vendido e flags", function() {
  assert.equal(artigoInativo({ oculto: true }), true);
  assert.equal(artigoInativo({ vendido: true }), true);
  assert.equal(artigoInativo({ ativo: false }), true);
  assert.equal(artigoInativo({ estado: "vendido" }), true);
  assert.equal(artigoInativo({ cor: "oculto" }), true);
  assert.equal(artigoInativo({ titulo: "Nike 43", id: "1" }), false);
});

test("mensagem padrão do bot, mesmo truncada, não conta como resposta", function() {
  assert.equal(parecePadraoBot(BOT, BOT), true);
  assert.equal(parecePadraoBot(BOT.slice(0, 28), BOT), true);
  assert.equal(parecePadraoBot("Quanto pedes pelas sapatilhas?", BOT), false);
});

test("só entram respostas em sapatilhas ativas", function() {
  var anuncios = [
    { id: "10", titulo: "Nike Dunk 43" },
    { id: "11", titulo: "Adidas Campus", oculto: true },
    { id: "12", titulo: "New Balance 550", vendido: true },
    { id: "13", titulo: "Jordan 1", ativo: false },
  ];
  var itens = [
    { id: "a", comprador: "Ana", artigo: "Nike Dunk 43", artigoId: "10", previa: "Ainda tens o 43?" },
    { id: "b", comprador: "Bia", artigo: "Adidas Campus", artigoId: "11", previa: "Quero estas" },
    { id: "c", comprador: "Cruz", artigo: "New Balance 550", artigoId: "12", previa: "Posso ir buscar?" },
    { id: "d", comprador: "Dani", artigo: "Jordan 1", artigoId: "13", previa: "Tens caixa?" },
    { id: "e", comprador: "Eva", artigo: "Nike Dunk 43", artigoId: "10", previa: BOT },
    { id: "f", comprador: "Filipe", artigo: "Nike Dunk 43", artigoId: "10", nMensagens: 1, previa: "Olá" },
    { id: "g", comprador: "Gui", artigo: "Nike Dunk 43", artigoId: "10", oferta: 40, previa: BOT },
  ];
  var out = filtrarConversasAtivas(itens, anuncios, BOT);
  assert.deepEqual(out.map(function(c) { return c.id; }), ["a", "g"]);
  assert.equal(contarPropostas(out), 1);
});

test("sem catálogo de anúncios, ainda esconde o padrão do bot", function() {
  var itens = [
    { id: "1", previa: BOT },
    { id: "2", previa: "Sim, quero as dunk" },
  ];
  var out = filtrarConversasAtivas(itens, [], BOT);
  assert.deepEqual(out.map(function(c) { return c.id; }), ["2"]);
});

test("flag respondeu manda, soBot esconde", function() {
  assert.equal(respondeuAoBot({ respondeu: true, previa: BOT }, BOT), true);
  assert.equal(respondeuAoBot({ soBot: true, previa: "qualquer" }, BOT), false);
  assert.equal(respondeuAoBot({ nMensagens: 3, previa: "Ok, fico com elas" }, BOT), true);
  assert.equal(respondeuAoBot({ nMensagens: 2, previa: BOT }, BOT), false);
});
