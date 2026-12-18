/** Organizar o dia: o Martim despeja várias coisas de uma vez e a Sina propõe antes de gravar. */

import { fold } from "./voiceMatch.js";

export var PLAN_KINDS = ["tarefa", "mensagem", "lembrete", "evento", "nota"];

export var PLAN_LABEL = { tarefa: "Tarefa", mensagem: "Mensagem", lembrete: "Lembrete", evento: "Evento", nota: "Nota" };

export var PLAN_ITEMS_SCHEMA = {
  type: "array",
  description: "Uma entrada por coisa dita, pela ordem em que foi dita. Junta repetições. Não inventes.",
  items: {
    type: "object",
    properties: {
      tipo: {
        type: "string",
        enum: PLAN_KINDS,
        description: "tarefa: algo para fazer. mensagem: mandar ou responder a alguém. lembrete: aviso a uma hora. evento: coisa marcada na agenda. nota: memória, sonho, ideia ou coisa para não esquecer.",
      },
      titulo: { type: "string", description: "Curto, bem escrito e já corrigido. Mensagem: «Mandar mensagem à Rita»." },
      detalhe: { type: "string", description: "O resto do que foi dito: o assunto da mensagem, a memória contada por inteiro, em frases limpas." },
      coluna: { type: "string", enum: ["today", "inbox", "long"], description: "Tarefas e mensagens: today se for para hoje, long se for a longo prazo, inbox se não tiver dia." },
      prazo: { type: "string", description: "YYYY-MM-DD quando a tarefa tem dia." },
      dia: { type: "string", description: "YYYY-MM-DD do lembrete ou evento. Vazio é hoje." },
      hora: { type: "string", description: "HH:MM do lembrete ou evento." },
      minutos: { type: "number", description: "Lembrete daqui a N minutos." },
      caderno: { type: "string", description: "Notas: Diário para memórias e sonhos, Ideias para ideias, ou um caderno do contexto." },
      corrigido: { type: "string", description: "Se trocaste uma palavra mal ouvida, «massagem» → «mensagem». Vazio se não." },
    },
    required: ["tipo", "titulo"],
  },
};

var keySeed = 0;

function clean(value, max) {
  return String(value == null ? "" : value).replace(/\s+/g, " ").trim().slice(0, max || 160);
}

function kindOf(value) {
  var s = fold(value);
  if (/mensag|sms|whats|responder|email|mail/.test(s)) return "mensagem";
  if (/lembr|aviso|alarme/.test(s)) return "lembrete";
  if (/evento|agenda|reuniao|marcac|consulta/.test(s)) return "evento";
  if (/nota|memoria|sonho|ideia|diario|apont/.test(s)) return "nota";
  return "tarefa";
}

function sameItem(a, b) {
  return a.tipo === b.tipo && fold(a.titulo) === fold(b.titulo);
}

/** A IA devolve sempre a lista inteira; o que já estava mantém a chave e a escolha feita no ecrã. */
export function normalizePlanItems(raw, previous) {
  var list = raw;
  if (typeof list === "string") {
    try { list = JSON.parse(list); } catch { list = []; }
  }
  if (!Array.isArray(list)) return [];
  var before = previous || [];
  return list.map(function(item) {
    if (!item || typeof item !== "object") return null;
    var titulo = clean(item.titulo, 120);
    if (!titulo) return null;
    var next = {
      tipo: PLAN_KINDS.indexOf(item.tipo) >= 0 ? item.tipo : kindOf(item.tipo),
      titulo: titulo,
      detalhe: clean(item.detalhe, 600),
      coluna: ["today", "inbox", "long"].indexOf(item.coluna) >= 0 ? item.coluna : "",
      prazo: /^\d{4}-\d{2}-\d{2}$/.test(String(item.prazo || "")) ? item.prazo : "",
      dia: clean(item.dia, 20),
      hora: clean(item.hora, 8),
      minutos: Number(item.minutos) > 0 ? Math.round(Number(item.minutos)) : 0,
      caderno: clean(item.caderno, 40),
      corrigido: clean(item.corrigido, 120),
      on: true,
    };
    var old = before.find(function(prev) { return sameItem(prev, next); });
    keySeed += 1;
    next.key = old ? old.key : "p" + keySeed;
    if (old && old.on === false) next.on = false;
    return next;
  }).filter(Boolean).slice(0, 12);
}

var ORDINALS = { primeir: 0, segund: 1, terceir: 2, quart: 3, quint: 4, sext: 5, setim: 6, oitav: 7, non: 8, decim: 9 };

function kindsIn(s) {
  var kinds = [];
  if (/\btarefas?\b/.test(s)) kinds.push("tarefa");
  if (/\bmensage(?:m|ns)\b/.test(s)) kinds.push("mensagem");
  if (/\blembretes?\b/.test(s)) kinds.push("lembrete");
  if (/\beventos?\b/.test(s)) kinds.push("evento");
  if (/\bnotas?\b|\bmemorias?\b/.test(s)) kinds.push("nota");
  return kinds;
}

/** Respostas curtas resolvidas aqui; o resto vai à IA, que devolve a lista atualizada. */
export function planAnswer(text, count) {
  var s = fold(text);
  if (!s) return null;
  if (/^(?:nao|cancela|cancelar|deixa|deixa estar|esquece|agora nao|nada|nao quero|nenhum|nenhuma)(?: obrigado| jarvis| sina)?$/.test(s)) return { action: "nao" };
  if (!count) return null;
  if (/^(?:sim|pode ser|podes|mete|mete tudo|tudo|confirma|confirmo|cria|cria tudo|grava|guarda|esta bom|esta otimo|perfeito|isso|isso mesmo|faz isso|avanca|ok|okay|boa|siga|exato|vai)(?: (?:jarvis|sina|martim|obrigado|por favor|tudo|isso))*$/.test(s)) return { action: "sim" };
  if (/^sim\b/.test(s) && s.split(" ").length <= 4) return { action: "sim" };
  var only = /^(?:(?:mete|cria|guarda|quero) )?(?:so|apenas) (.+)$/.exec(s);
  if (only) {
    var kinds = kindsIn(only[1]);
    if (kinds.length) return { action: "only", kinds: kinds };
  }
  var drop = /^(?:tira|tirar|retira|remove|apaga|sem|menos)(?: me)? (?:a |o )?(?:numero )?(primeir|segund|terceir|quart|quint|sext|setim|oitav|non|decim|ultim|\d+)[a-z]*(?: (?:tarefa|mensagem|lembrete|evento|nota|coisa|linha|opcao))?$/.exec(s);
  if (drop) {
    var word = drop[1];
    var index = word === "ultim" ? count - 1 : /^\d+$/.test(word) ? Number(word) - 1 : ORDINALS[word];
    if (index >= 0 && index < count) return { action: "drop", index: index };
  }
  return null;
}

var GENDER = { tarefa: "f", mensagem: "f", lembrete: "m", evento: "m", nota: "f" };
var NAMES = {
  tarefa: ["tarefa", "tarefas"],
  mensagem: ["mensagem por mandar", "mensagens por mandar"],
  lembrete: ["lembrete", "lembretes"],
  evento: ["evento", "eventos"],
  nota: ["nota", "notas"],
};

function numberWord(n, fem) {
  if (n === 1) return fem ? "uma" : "um";
  if (n === 2) return fem ? "duas" : "dois";
  return String(n);
}

function joinPt(parts) {
  if (parts.length <= 1) return parts.join("");
  return parts.slice(0, -1).join(", ") + " e " + parts[parts.length - 1];
}

/** «duas tarefas, um lembrete e uma nota», pela ordem dos tipos. */
export function countLine(counts) {
  return joinPt(PLAN_KINDS.filter(function(kind) { return counts && counts[kind] > 0; }).map(function(kind) {
    var n = counts[kind];
    return numberWord(n, GENDER[kind] === "f") + " " + NAMES[kind][n === 1 ? 0 : 1];
  }));
}

function shortDay(iso, todayIso) {
  if (!iso || iso === todayIso) return "";
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? m[3] + "/" + m[2] : iso;
}

var COLUMN_LABEL = { today: "Hoje", inbox: "Inbox", long: "Horizonte" };

/** Linha curta por baixo do título, no menu. */
export function planMeta(item, todayIso) {
  if (!item) return "";
  if (item.tipo === "lembrete") {
    if (item.minutos) return "Daqui a " + item.minutos + " min";
    var day = shortDay(item.dia, todayIso);
    return item.hora ? "Às " + item.hora + (day ? " · " + day : "") : "Sem hora · vai para as tarefas de hoje";
  }
  if (item.tipo === "evento") {
    var when = shortDay(item.dia, todayIso) || "Hoje";
    return when + (item.hora ? " · " + item.hora : " · dia todo");
  }
  if (item.tipo === "nota") return "Caderno " + (item.caderno || "Ideias");
  var column = COLUMN_LABEL[item.coluna || (item.tipo === "mensagem" ? "today" : "inbox")];
  var due = shortDay(item.prazo, todayIso);
  return column + (due ? " · até " + due : "");
}
