import assert from "node:assert/strict";
import test from "node:test";
import { bestMatch, fuzzyNameMatch, ideasAnswer, normalizeSpeech, normTime, planVoice, pushVoiceMemory, steerVoice, voiceContinues, voiceIdeasAsked, voiceKeepAsked, wakeSplit } from "../src/lib/voiceMatch.js";

test("concluir a inbox e o hoje e depois apagar o concluído são duas ações", function() {
  assert.deepEqual(
    planVoice("concluir todas as tarefas que eu tenho em inbox e hoje, e depois apagar tudo o que ficará em concluir"),
    [
      { name: "concluir_lista", args: { colunas: "inbox,today" } },
      { name: "limpar_tarefas", args: { coluna: "done" } },
    ]
  );
});

test("concluir uma lista inteira não pede tarefa a tarefa", function() {
  assert.deepEqual(planVoice("conclui todas as tarefas de hoje"), [
    { name: "concluir_lista", args: { colunas: "today" } },
  ]);
  assert.equal(planVoice("conclui a tarefa comprar leite"), null);
  assert.equal(planVoice("cria uma tarefa leite e um evento amanhã"), null);
});

test("apagar a lista concluída não conclui nada", function() {
  assert.deepEqual(planVoice("apaga todas as concluídas"), [
    { name: "limpar_tarefas", args: { coluna: "done" } },
  ]);
  assert.equal(planVoice("apaga a tarefa teste"), null);
  assert.deepEqual(planVoice("conclui todas as da inbox e apaga as concluídas"), [
    { name: "concluir_lista", args: { colunas: "inbox" } },
    { name: "limpar_tarefas", args: { coluna: "done" } },
  ]);
});

test("duas tarefas parecidas perguntam em vez de escolher", function() {
  var list = [{ title: "relatório semanal" }, { title: "relatório mensal" }];
  var match = bestMatch(list, "a tarefa do relatório", function(item) { return item.title; });
  assert.equal(match.ambiguous, true);
  var exact = bestMatch(
    [{ title: "comprar leite" }, { title: "comprar pão" }],
    "comprar leite",
    function(item) { return item.title; }
  );
  assert.equal(exact.ambiguous, false);
  assert.equal(exact.item.title, "comprar leite");
});

test("o que tenho para fazer abre o relatório do período certo", function() {
  assert.deepEqual(planVoice("o que é que eu tenho que fazer esta semana?"), [
    { name: "o_que_tenho_hoje", args: { periodo: "semana" } },
  ]);
  assert.deepEqual(planVoice("o que tenho na sexta"), [
    { name: "o_que_tenho_hoje", args: { periodo: "dia", dia: "sexta" } },
  ]);
  assert.deepEqual(planVoice("relatório de amanhã"), [
    { name: "o_que_tenho_hoje", args: { periodo: "dia", dia: "amanha" } },
  ]);
  assert.equal(planVoice("o que tenho na wishlist"), null);
  assert.deepEqual(planVoice("o que é que eu tenho que fazer para a semana"), [
    { name: "o_que_tenho_hoje", args: { periodo: "semana" } },
  ]);
  assert.deepEqual(planVoice("para a semana"), [
    { name: "o_que_tenho_hoje", args: { periodo: "semana" } },
  ]);
  assert.equal(voiceContinues("e para a semana"), false);
  assert.equal(voiceContinues("e sexta"), true);
});

test("uma nota com título e tópicos, e apagar sem listar tudo", function() {
  assert.deepEqual(planVoice("cria uma nota onde o título é Treino e quero meter tópico aquecimento, tópico corrida"), [
    { name: "criar_nota", args: { blocos: "titulo: Treino; resumo: aquecimento, corrida" } },
  ]);
  assert.deepEqual(planVoice("apaga a nota"), [
    { name: "perguntar", args: { pergunta: "Martim, qual é o título da nota?" } },
  ]);
  assert.deepEqual(planVoice("apaga a nota do treino"), [
    { name: "apagar_nota", args: { consulta: "treino" } },
  ]);
  assert.deepEqual(planVoice("o título é Treino e quero meter topic aquecimento, topic corrida"), [
    { name: "criar_nota", args: { blocos: "titulo: Treino; resumo: aquecimento, corrida" } },
  ]);
});

test("chegada de um modelo e lucro do resale não vão para o financeiro", function() {
  assert.deepEqual(planVoice("mete que já chegou o air jordan 4 modelo de sapatilhas"), [
    { name: "marcar_chegada", args: { projeto: "resale", consulta: "air jordan 4" } },
  ]);
  assert.deepEqual(planVoice("quanto lucro fez o resale"), [
    { name: "resumo_loja", args: { projeto: "resale" } },
  ]);
  var found = fuzzyNameMatch(
    [{ nome: "Nike Dunk Low Panda" }, { nome: "Adidas Samba" }],
    "dunk lou panda",
    function(item) { return item.nome; }
  );
  assert.equal(found.ambiguous, false);
  assert.equal(found.item.nome, "Nike Dunk Low Panda");
  assert.deepEqual(planVoice("o air jordan 4 já chegou"), [
    { name: "marcar_chegada", args: { projeto: "resale", consulta: "air jordan 4" } },
  ]);
  assert.equal(planVoice("já chegou alguma encomenda"), null);
});

test("um pedido de ação não é apanhado pelo relatório", function() {
  assert.equal(planVoice("conclui a tarefa do relatório de hoje"), null);
  assert.equal(planVoice("cria uma tarefa para fazer o relatório de sexta"), null);
  assert.equal(planVoice("mete na agenda o que tenho de fazer amanhã às 10h"), null);
  assert.deepEqual(planVoice("abre o relatório"), [
    { name: "o_que_tenho_hoje", args: { periodo: "hoje" } },
  ]);
});

test("o dia a dia responde logo, sem esperar pelo Gemini", function() {
  assert.deepEqual(planVoice("bom dia"), [{ name: "bom_dia", args: {} }]);
  assert.deepEqual(planVoice("Boa noite, Jarvis"), [{ name: "bom_dia", args: {} }]);
  assert.deepEqual(planVoice("como está o meu dia"), [{ name: "bom_dia", args: {} }]);
  assert.deepEqual(planVoice("que horas são?"), [{ name: "horas", args: {} }]);
  assert.deepEqual(planVoice("que dia é hoje"), [{ name: "horas", args: { data: true } }]);
  assert.deepEqual(planVoice("o que é que eu tenho a seguir"), [{ name: "a_seguir", args: {} }]);
  assert.deepEqual(planVoice("qual é a próxima reunião"), [{ name: "a_seguir", args: {} }]);
  assert.deepEqual(planVoice("desliga os avisos"), [{ name: "avisos_agenda", args: { ligado: false } }]);
  assert.deepEqual(planVoice("que lembretes tenho"), [{ name: "listar_lembretes", args: {} }]);
});

test("lembra-me daqui a pouco marca um lembrete com os minutos certos", function() {
  assert.deepEqual(planVoice("lembra-me daqui a 20 minutos de tirar a roupa da máquina"), [
    { name: "lembrar", args: { texto: "tirar a roupa da máquina", minutos: 20 } },
  ]);
  assert.deepEqual(planVoice("lembra-me de ligar à mãe daqui a meia hora"), [
    { name: "lembrar", args: { texto: "ligar à mãe", minutos: 30 } },
  ]);
  assert.deepEqual(planVoice("lembra-me daqui a uma hora e meia de ir buscar o carro"), [
    { name: "lembrar", args: { texto: "ir buscar o carro", minutos: 90 } },
  ]);
  assert.deepEqual(planVoice("lembra-me daqui a 10 minutos"), [
    { name: "perguntar", args: { pergunta: "Martim, lembro-te de quê?" } },
  ]);
  assert.equal(planVoice("lembra-me às 18h de ligar ao banco"), null);
  assert.equal(normTime("18h"), "18:00");
  assert.equal(normTime("18h30"), "18:30");
});

test("«Jarvis» separa-se do pedido e conversa sobre o Jarvis não acorda", function() {
  assert.deepEqual(wakeSplit("Jarvis, que horas são?"), { before: "", request: "que horas são?" });
  assert.deepEqual(wakeSplit("ok Járvis abre o calendário"), { before: "ok", request: "abre o calendário" });
  assert.deepEqual(wakeSplit("jarbas"), { before: "", request: "" });
  assert.deepEqual(wakeSplit("olá Jarvis"), { before: "ola", request: "" });
  assert.deepEqual(wakeSplit("Bom dia Jarvis"), { before: "bom dia", request: "Bom dia" });
  assert.equal(wakeSplit("eu vi o filme do Jarvis ontem"), null);
  assert.equal(wakeSplit("já vês que horas são"), null);
  assert.equal(wakeSplit("o jarvisinho"), null);
  assert.equal(voiceKeepAsked("fica à escuta"), true);
  assert.equal(voiceKeepAsked("fica à escuta do Jarvis"), false);
});

test("a velocidade da voz e a escuta de «Jarvis» mudam-se a falar", function() {
  assert.deepEqual(planVoice("fala mais depressa"), [{ name: "velocidade_voz", args: { mudanca: "mais" } }]);
  assert.deepEqual(planVoice("podes falar um bocado mais rápido"), [{ name: "velocidade_voz", args: { mudanca: "mais" } }]);
  assert.deepEqual(planVoice("mais devagar"), [{ name: "velocidade_voz", args: { mudanca: "menos" } }]);
  assert.deepEqual(planVoice("baixa a velocidade da voz"), [{ name: "velocidade_voz", args: { mudanca: "menos" } }]);
  assert.deepEqual(planVoice("volta à velocidade normal"), [{ name: "velocidade_voz", args: { mudanca: "normal" } }]);
  assert.deepEqual(planVoice("desliga o Jarvis"), [{ name: "ouvir_jarvis", args: { ligado: false } }]);
  assert.deepEqual(planVoice("para de ouvir o jarvis"), [{ name: "ouvir_jarvis", args: { ligado: false } }]);
  assert.deepEqual(planVoice("liga o Jarvis"), [{ name: "ouvir_jarvis", args: { ligado: true } }]);
  assert.deepEqual(planVoice("desliga os avisos"), [{ name: "avisos_agenda", args: { ligado: false } }]);
  ["cria uma tarefa para correr mais rápido", "tenho de ser rápido amanhã", "fala-me rapidamente do dia"].forEach(function(said) {
    var names = (planVoice(said) || []).map(function(call) { return call.name; });
    assert.equal(names.indexOf("velocidade_voz"), -1, said);
  });
});

test("a correção da semana não troca a escolha do Gemini por um atalho", function() {
  var calls = [{ name: "o_que_tenho_hoje", args: { periodo: "dia", dia: "hoje" } }];
  assert.deepEqual(steerVoice("e esta semana o que tenho", calls), [
    { name: "o_que_tenho_hoje", args: { periodo: "semana" } },
  ]);
  var answer = [{ name: "apagar_nota", args: { consulta: "treino" } }];
  assert.deepEqual(steerVoice("a do treino", answer), answer);
});

test("vinta é a Vinted e o projeto de sapatilhas abre pelo nome", function() {
  assert.equal(normalizeSpeech("abre a vinta"), "abre a Vinted");
  assert.deepEqual(planVoice("abre a vinta"), [
    { name: "ir_para", args: { destino: "vinted" } },
  ]);
  assert.deepEqual(planVoice("abre o projeto resale de sapatilhas"), [
    { name: "abrir_projeto", args: { projeto: "resale de sapatilhas" } },
  ]);
  var found = bestMatch(
    [{ name: "Resale de Sapatilhas" }, { name: "Aquário" }],
    "resale de sapatilhas",
    function(item) { return item.name; }
  );
  assert.equal(found.ambiguous, false);
  assert.equal(found.item.name, "Resale de Sapatilhas");
});

test("a memória fica nas últimas quatro trocas", function() {
  var memory = [];
  var i;
  for (i = 0; i < 6; i++) memory = pushVoiceMemory(memory, "pedido " + i, "feito " + i);
  assert.equal(memory.length, 8);
  assert.equal(memory[0].text, "pedido 2");
  assert.equal(memory[7].text, "feito 5");
});

test("organizar ideias pede confirmação antes de gravar", function() {
  assert.equal(voiceIdeasAsked("quero organizar as ideias"), true);
  assert.equal(ideasAnswer("sim"), "ambos");
  assert.equal(ideasAnswer("não"), "nao");
  assert.equal(ideasAnswer("nas tarefas"), "tarefas");
  assert.equal(ideasAnswer("põe isto nas notas"), "notas");
  assert.equal(ideasAnswer("amanhã tenho de ligar ao banco"), "");
});
