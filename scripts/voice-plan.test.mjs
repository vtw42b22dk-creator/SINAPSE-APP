import assert from "node:assert/strict";
import test from "node:test";
import { bestMatch, fuzzyNameMatch, normalizeSpeech, normTime, organizeSetupCalls, planVoice, pushVoiceMemory, splitSpeech, steerVoice, voiceContinues, voiceKeepAsked, voiceOrganizeDump, voicePlanAsked, wakeSplit } from "../src/lib/voiceMatch.js";
import { countLine, normalizePlanItems, planAnswer, planMeta } from "../src/lib/voicePlan.js";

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
  assert.deepEqual(planVoice("Boa noite, Sina"), [{ name: "bom_dia", args: {} }]);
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

test("«Sina» separa-se do pedido e conversa que só a menciona não acorda", function() {
  assert.deepEqual(wakeSplit("Sina, que horas são?"), { before: "", request: "que horas são?" });
  assert.deepEqual(wakeSplit("Cina abre o calendário"), { before: "", request: "abre o calendário" });
  assert.deepEqual(wakeSplit("olá Sina"), { before: "ola", request: "" });
  assert.deepEqual(wakeSplit("Bom dia Sina"), { before: "bom dia", request: "Bom dia" });
  assert.equal(wakeSplit("é a minha sina"), null);
  assert.equal(wakeSplit("abre a sinapse"), null);
  assert.equal(wakeSplit("ok Sina abre o calendário"), null);
  assert.deepEqual(wakeSplit("Jarvis, que horas são?"), { before: "", request: "que horas são?" });
  assert.deepEqual(wakeSplit("ok Járvis abre o calendário"), { before: "ok", request: "abre o calendário" });
  assert.deepEqual(wakeSplit("jarbas"), { before: "", request: "" });
  assert.equal(wakeSplit("eu vi o filme do Jarvis ontem"), null);
  assert.equal(wakeSplit("já vês que horas são"), null);
  assert.equal(wakeSplit("o jarvisinho"), null);
  assert.equal(voiceKeepAsked("fica à escuta"), true);
  assert.equal(voiceKeepAsked("fica à escuta da Sina"), false);
});

test("a velocidade da voz e a escuta de «Sina» mudam-se a falar", function() {
  assert.deepEqual(planVoice("fala mais depressa"), [{ name: "velocidade_voz", args: { mudanca: "mais" } }]);
  assert.deepEqual(planVoice("podes falar um bocado mais rápido"), [{ name: "velocidade_voz", args: { mudanca: "mais" } }]);
  assert.deepEqual(planVoice("mais devagar"), [{ name: "velocidade_voz", args: { mudanca: "menos" } }]);
  assert.deepEqual(planVoice("baixa a velocidade da voz"), [{ name: "velocidade_voz", args: { mudanca: "menos" } }]);
  assert.deepEqual(planVoice("volta à velocidade normal"), [{ name: "velocidade_voz", args: { mudanca: "normal" } }]);
  assert.deepEqual(planVoice("desliga a Sina"), [{ name: "ouvir_jarvis", args: { ligado: false } }]);
  assert.deepEqual(planVoice("para de ouvir a sina"), [{ name: "ouvir_jarvis", args: { ligado: false } }]);
  assert.deepEqual(planVoice("liga a Sina"), [{ name: "ouvir_jarvis", args: { ligado: true } }]);
  assert.deepEqual(planVoice("desliga o Jarvis"), [{ name: "ouvir_jarvis", args: { ligado: false } }]);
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

test("organizar com limpar concluídas antes faz a limpeza em massa primeiro", function() {
  assert.deepEqual(
    organizeSetupCalls("quero que apagues as tarefas concluídas antes de começar a organizar o meu dia"),
    [{ name: "limpar_tarefas", args: { coluna: "done" } }],
  );
  assert.equal(voiceOrganizeDump("quero que apagues as tarefas concluídas antes de começar a organizar o meu dia"), true);
});

test("organizar entre hoje e amanhã não abre o dia de amanhã no relatório", function() {
  var dump = "Ok vou organizar aquilo que eu tenho que fazer entre hoje e amanhã então primeiro podes concluir todas as tarefas Amanhã tenho que limpar o meu aquário e comprar uma prenda";
  assert.equal(voiceOrganizeDump(dump), true);
  assert.equal(planVoice(dump), null);
  assert.equal(planVoice("aquilo que eu tenho que fazer entre hoje e amanhã"), null);
  assert.equal(planVoice("amanhã tenho que limpar o aquário"), null);
  assert.deepEqual(planVoice("o que tenho amanhã"), [{ name: "o_que_tenho_hoje", args: { periodo: "dia", dia: "amanha" } }]);
});

test("organizar o dia abre o menu só com a frase de abrir", function() {
  assert.equal(voicePlanAsked("vamos organizar o dia"), true);
  assert.equal(voicePlanAsked("organiza-me o dia"), true);
  assert.equal(voicePlanAsked("quero organizar as ideias"), true);
  assert.equal(voicePlanAsked("tenho várias coisas"), true);
  assert.equal(voicePlanAsked("cria uma tarefa para ligar ao banco"), false);
  assert.equal(voicePlanAsked("tenho de mandar mensagem ao Tiago, lembra-me às 3 de ligar à Rita e organizar o dia de amanhã com calma"), false);
});

test("as respostas curtas ao menu resolvem-se sem a IA", function() {
  assert.deepEqual(planAnswer("Sim.", 3), { action: "sim" });
  assert.deepEqual(planAnswer("mete tudo, Sina", 3), { action: "sim" });
  assert.deepEqual(planAnswer("mete tudo, Jarvis", 3), { action: "sim" });
  assert.deepEqual(planAnswer("sim, cria isso tudo", 3), { action: "sim" });
  assert.deepEqual(planAnswer("não", 3), { action: "nao" });
  assert.deepEqual(planAnswer("cancela", 0), { action: "nao" });
  assert.deepEqual(planAnswer("só as tarefas e as notas", 3), { action: "only", kinds: ["tarefa", "nota"] });
  assert.deepEqual(planAnswer("mete só as mensagens", 3), { action: "only", kinds: ["mensagem"] });
  assert.deepEqual(planAnswer("tira a segunda", 3), { action: "drop", index: 1 });
  assert.deepEqual(planAnswer("tira a última", 3), { action: "drop", index: 2 });
  assert.deepEqual(planAnswer("remove a 3", 3), { action: "drop", index: 2 });
  assert.deepEqual(planAnswer("tira a primeira tarefa", 3), { action: "drop", index: 0 });
  assert.equal(planAnswer("tira a quinta", 3), null);
  assert.equal(planAnswer("sim", 0), null);
  assert.equal(planAnswer("não, a mensagem é para a Rita e não para o Tiago", 3), null);
  assert.equal(planAnswer("e também tenho de comprar pão", 3), null);
});

test("a lista do plano é limpa e guarda o que já foi desmarcado", function() {
  var first = normalizePlanItems([
    { tipo: "mensagem", titulo: "  Mandar mensagem ao Tiago ", detalhe: "sobre as camisolas" },
    { tipo: "lembrete", titulo: "Ligar à Rita", hora: "15:00" },
    { tipo: "coisa", titulo: "" },
    { tipo: "ideia", titulo: "Sonhei com uma loja nova" },
    { tipo: "tarefa", titulo: "Pagar a renda", coluna: "today", prazo: "amanhã" },
  ]);
  assert.equal(first.length, 4);
  assert.equal(first[0].titulo, "Mandar mensagem ao Tiago");
  assert.equal(first[2].tipo, "nota");
  assert.equal(first[3].prazo, "");
  assert.equal(first[3].coluna, "today");
  first[1].on = false;
  var second = normalizePlanItems(JSON.stringify([
    { tipo: "mensagem", titulo: "Mandar mensagem ao Tiago" },
    { tipo: "lembrete", titulo: "ligar à rita", hora: "16:00" },
    { tipo: "tarefa", titulo: "Comprar pão" },
  ]), first);
  assert.equal(second[0].key, first[0].key);
  assert.equal(second[1].key, first[1].key);
  assert.equal(second[1].on, false);
  assert.equal(second[1].hora, "16:00");
  assert.notEqual(second[2].key, first[3].key);
  assert.deepEqual(normalizePlanItems("não é json"), []);
});

test("o menu resume e descreve cada coisa em português", function() {
  assert.equal(countLine({ tarefa: 2, lembrete: 1, nota: 1 }), "duas tarefas, um lembrete e uma nota");
  assert.equal(countLine({ mensagem: 1 }), "uma mensagem por mandar");
  assert.equal(countLine({ evento: 3, mensagem: 2 }), "duas mensagens por mandar e 3 eventos");
  assert.equal(countLine({}), "");
  var today = "2026-12-17";
  assert.equal(planMeta({ tipo: "lembrete", hora: "15:00", dia: "2026-12-18" }, today), "Às 15:00 · 18/12");
  assert.equal(planMeta({ tipo: "lembrete", minutos: 20 }, today), "Daqui a 20 min");
  assert.equal(planMeta({ tipo: "lembrete" }, today), "Sem hora · vai para as tarefas de hoje");
  assert.equal(planMeta({ tipo: "evento", hora: "20:00", dia: today }, today), "Hoje · 20:00");
  assert.equal(planMeta({ tipo: "evento", dia: "2026-12-19" }, today), "19/12 · dia todo");
  assert.equal(planMeta({ tipo: "nota", caderno: "Diário" }, today), "Caderno Diário");
  assert.equal(planMeta({ tipo: "mensagem" }, today), "Hoje");
  assert.equal(planMeta({ tipo: "tarefa", prazo: "2026-12-19" }, today), "Inbox · até 19/12");
});

test("a fala longa sai em duas partes: a primeira frase logo, o resto ao mesmo tempo", function() {
  assert.deepEqual(splitSpeech("Feito, Martim."), ["Feito, Martim."]);
  assert.deepEqual(splitSpeech(""), []);
  var long = "Hoje tens três coisas. A reunião com a Rita às 15:00, a entrega do relatório de Física até às 18:00 e o treino às 20:00. Amanhã de manhã não há nada marcado, por isso podes dormir mais um bocado.";
  var parts = splitSpeech(long);
  assert.equal(parts.length, 2);
  assert.equal(parts[0], "Hoje tens três coisas. A reunião com a Rita às 15:00, a entrega do relatório de Física até às 18:00 e o treino às 20:00.");
  assert.equal(parts.join(" "), long);
  var noStops = "Isto é uma frase muito comprida sem pontos finais que continua, e continua, e vai falando de várias coisas, e mais coisas ainda, e depois ainda mais um bocado para passar o limite, e só acaba aqui ao fim de tudo mesmo";
  var cut = splitSpeech(noStops);
  assert.equal(cut.length, 2);
  assert.ok(cut[0].length <= 151);
  assert.equal(cut.join(" "), noStops);
});

test("«não é massagem, é mensagem» aprende sem precisar da IA, mas «não é hoje, é amanhã» não", async function() {
  var match = await import("../src/lib/voiceMatch.js");
  assert.deepEqual(match.planWordFix("não é massagem, é mensagem"), [{ name: "aprender_palavra", args: { ouvido: "massagem", certo: "mensagem" } }]);
  assert.deepEqual(match.planWordFix("Sina, não é «Cloto», é «Clotilde»."), [{ name: "aprender_palavra", args: { ouvido: "Cloto", certo: "Clotilde" } }]);
  assert.equal(match.planWordFix("não é hoje, é amanhã"), null);
  assert.equal(match.planWordFix("não é às 15, é às 16"), null);
  assert.equal(match.planWordFix("não é o Tiago, é a Marta"), null);
  assert.deepEqual(match.planWordFix("quando digo Tiaguinho quero dizer Tiago Silva"), [{ name: "aprender_palavra", args: { ouvido: "Tiaguinho", certo: "Tiago Silva" } }]);
  assert.deepEqual(match.planWordFix("corrige vinta para Vinted"), [{ name: "aprender_palavra", args: { ouvido: "vinta", certo: "Vinted" } }]);
  assert.equal(match.planWordFix("corrige o título da tarefa para comprar pão"), null);
  assert.deepEqual(match.planWordFix("esquece a palavra massagem"), [{ name: "aprender_palavra", args: { ouvido: "massagem", esquecer: true } }]);
  assert.equal(match.planWordFix("marca dentista amanhã às 15h"), null);
  assert.deepEqual(match.planVoice("não é massagem, é mensagem"), [{ name: "aprender_palavra", args: { ouvido: "massagem", certo: "mensagem" } }]);
});

test("ao corrigir o texto ouvido, só as palavras trocadas ficam para aprender", async function() {
  var match = await import("../src/lib/voiceMatch.js");
  assert.deepEqual(match.wordFixes("manda uma massagem à Rita", "manda uma mensagem à Rita"), [{ ouvido: "massagem", certo: "mensagem" }]);
  assert.deepEqual(match.wordFixes("marca reunião com o cloto amanhã", "marca reunião com a Clotilde amanhã"), [{ ouvido: "o cloto", certo: "a Clotilde" }]);
  assert.deepEqual(match.wordFixes("vende o casaco no vinta", "vende o casaco no Vinted."), [{ ouvido: "vinta", certo: "Vinted" }]);
  assert.deepEqual(match.wordFixes("cria tarefa", "cria tarefa ligar ao banco"), []);
  assert.deepEqual(match.wordFixes("igual", "igual"), []);
});
