import { geminiDeclarations } from "./voiceCatalog";
import { buildVoiceContext, executeVoiceCalls } from "./voiceExecute";
import { lisbonNow, normalizeSpeech, parseElevenVoice, planVoice, steerVoice, voiceContinues, voicesFromLibrary } from "./voiceMatch";
import { countLine, normalizePlanItems, PLAN_ITEMS_SCHEMA } from "./voicePlan";
import { noteKeyChange } from "./keyVault";

var KEY_STORAGE = "sinapse-gemini-key";
var VOICE_STORAGE = "sinapse-voice";
var EXTRA_STORAGE = "sinapse-voice-extra";
var LOCAL_PREFIX = "pc:";
var ELEVEN_PREFIX = "xi:";
var ELEVEN_KEY = "sinapse-eleven-key";
var ELEVEN_VOICE = "sinapse-eleven-voice";

export var VOICE_CHOICES = [
  { id: "Charon", label: "Séria" },
  { id: "Orus", label: "Firme" },
  { id: "Schedar", label: "Estável" },
  { id: "Rasalgethi", label: "Narrador" },
  { id: "Alnilam", label: "Segura" },
  { id: "Iapetus", label: "Clara" },
];

export function geminiKey() {
  var fromEnv = (import.meta.env && import.meta.env.VITE_GEMINI_API_KEY) || "";
  fromEnv = String(fromEnv).trim();
  if (fromEnv && fromEnv.indexOf("sua_chave") < 0) return fromEnv;
  try { return (localStorage.getItem(KEY_STORAGE) || "").trim(); } catch { return ""; }
}

export function hasGeminiKey() {
  return !!geminiKey();
}

export function isLocalVoice(id) {
  return String(id || "").indexOf(LOCAL_PREFIX) === 0;
}

export function isElevenVoice(id) {
  return String(id || "").indexOf(ELEVEN_PREFIX) === 0;
}

export function elevenKey() {
  try { return (localStorage.getItem(ELEVEN_KEY) || "").trim(); } catch { return ""; }
}

export function savedElevenVoice() {
  try { return parseElevenVoice(localStorage.getItem(ELEVEN_VOICE) || ""); } catch { return ""; }
}

export function saveElevenKey(value) {
  var next = String(value || "").trim();
  try {
    if (next) localStorage.setItem(ELEVEN_KEY, next);
    else localStorage.removeItem(ELEVEN_KEY);
  } catch { return ""; }
  noteKeyChange("eleven");
  return next;
}

export function localVoiceUri(id) {
  return isLocalVoice(id) ? String(id).slice(LOCAL_PREFIX.length) : "";
}

export function extraVoices() {
  try {
    var raw = JSON.parse(localStorage.getItem(EXTRA_STORAGE) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter(function(item) {
      return item && item.id && item.label && !isLocalVoice(item.id);
    }).slice(0, 12);
  } catch {
    return [];
  }
}

function knownVoice(id) {
  if (isLocalVoice(id)) return true;
  if (isElevenVoice(id) && parseElevenVoice(id) === savedElevenVoice()) return true;
  if (VOICE_CHOICES.some(function(item) { return item.id === id; })) return true;
  return extraVoices().some(function(item) { return item.id === id; });
}

export function voiceName() {
  var saved;
  try { saved = localStorage.getItem(VOICE_STORAGE) || ""; } catch { saved = ""; }
  if (isLocalVoice(saved)) return "Charon";
  return knownVoice(saved) ? saved : "Charon";
}

export function saveVoiceName(id) {
  if (isElevenVoice(id)) {
    var bare = parseElevenVoice(id);
    if (!bare) return voiceName();
    try { localStorage.setItem(ELEVEN_VOICE, bare); } catch { return voiceName(); }
    var choice = ELEVEN_PREFIX + bare;
    try { localStorage.setItem(VOICE_STORAGE, choice); } catch { return choice; }
    return choice;
  }
  var next = knownVoice(id) ? id : "Charon";
  try { localStorage.setItem(VOICE_STORAGE, next); } catch { return next; }
  return next;
}

function saveExtraVoices(list) {
  var next = (list || []).slice(0, 12);
  try { localStorage.setItem(EXTRA_STORAGE, JSON.stringify(next)); } catch { return next; }
  return next;
}

async function readVoiceList(key, query) {
  var response = await fetch("https://generativelanguage.googleapis.com/v1beta/voices?" + query, {
    headers: { "x-goog-api-key": key },
  });
  var data;
  try { data = await response.json(); } catch { data = {}; }
  if (!response.ok) {
    var message = data && data.error && data.error.message ? data.error.message : "Não consegui ir buscar vozes.";
    var error = new Error(message);
    error.code = "VOICE_LIST";
    throw error;
  }
  return voicesFromLibrary(data);
}

export async function fetchPortugalVoices() {
  var key = geminiKey();
  if (!key) {
    var missing = new Error("Primeiro guarda a chave.");
    missing.code = "NO_KEY";
    throw missing;
  }
  var list = await readVoiceList(key, "language_code=pt-PT&gender=male&page_size=24");
  if (!list.length) list = await readVoiceList(key, "language_code=pt-PT&page_size=24");
  if (!list.length) throw new Error("A lista não trouxe vozes de Portugal.");
  return saveExtraVoices(list);
}

export function saveGeminiKey(value) {
  var next = String(value || "").trim();
  try {
    if (next) localStorage.setItem(KEY_STORAGE, next);
    else localStorage.removeItem(KEY_STORAGE);
  } catch {
    return "";
  }
  noteKeyChange("gemini");
  return next;
}

var MODELS = ["gemini-3.8-flash", "gemini-2.5-flash"];
var workingModel = "";

function modelChain() {
  var named = String((import.meta.env && import.meta.env.VITE_GEMINI_MODEL) || "").trim();
  var list = [workingModel, named].concat(MODELS).filter(Boolean);
  return list.filter(function(name, index) { return list.indexOf(name) === index; });
}

function generationFor(model, maxTokens) {
  if (/^gemini-2\./.test(model)) {
    return { temperature: 0.1, maxOutputTokens: maxTokens, thinkingConfig: { thinkingBudget: 0 } };
  }
  return { maxOutputTokens: maxTokens + 2048, thinkingConfig: { thinkingLevel: "low" } };
}

function systemPrompt(context, pending) {
  return [
    "És a Sina, a assistente pessoal do Martim dentro do Sinapse: calma, segura, rápida e muito competente. Percebes à primeira o que ele quer e fazes. Falas sempre português de Portugal, de Lisboa, nunca português do Brasil. Tom cordial e direto, com um toque discreto de humor só quando cabe. Trata-o por Martim, sem pôr o nome em todas as frases. Frases faladas curtas e naturais, sem listas, sem markdown, sem emojis.",
    "Ajudas o Martim a gerir o dia: agenda, tarefas, lembretes, notas, projetos, a loja do resale, finanças, foco e Vinted. Também respondes a perguntas.",
    "Quando vier áudio, é o que o Martim disse de facto. A transcrição automática ajuda mas troca palavras, sobretudo nomes, marcas, modelos e números. Se o áudio e a transcrição não baterem, segue o áudio. Associa o que ouves aos nomes do contexto: tarefas, eventos, títulos de notas, modelos da loja e projetos.",
    "O Martim chama-te Sina. Quando ele te chama assim, o áudio pode trazer conversa de antes: o pedido é só o que vem depois de «Sina». Se disser Jarvis, é a ti que está a falar.",
    "Corrige o que foi mal ouvido pelo sentido: se uma palavra não faz sentido na frase, usa a palavra de som parecido que faz sentido no contexto. «Mandar uma massagem à Rita» é mandar uma mensagem. Nomes parecidos com os do contexto são esses nomes. Aplica sempre as palavras que o Martim já corrigiu.",
    "O contexto diz o que o Martim está a fazer: o ecrã aberto, o foco a decorrer e o que vem a seguir. Usa-o para perceber pedidos curtos e para desempatar: no Calendário «marca X» é um evento, nas Tarefas «mete X» é uma tarefa, nas Notas «escreve X» é uma nota, dentro de um projeto o pedido é sobre esse projeto.",
    "Se ele corrigir uma palavra («não é massagem, é mensagem», «quando digo Cloto é a Clotilde»), chama aprender_palavra e, se o pedido anterior ficou mal por isso, refaz também o pedido certo.",
    "Ordens claras («cria», «marca», «lembra-me») fazem-se logo. Três ou mais coisas soltas ditas de seguida, sem ordem clara para cada uma («tenho de mandar mensagem ao…, lembra-me de…, esta noite sonhei…»), ou «vamos organizar o dia», vão só para organizar_dia, com todos os itens já corrigidos. Não as cries diretamente.",
    "Escolhe uma ou mais ferramentas para cumprir o pedido. Não inventes ids: usa o título dito, ou o id só se estiver no contexto.",
    "Converte datas relativas para YYYY-MM-DD e horas para HH:MM com base no agora indicado. Tarefa com prazo num dia desta semana (não hoje): criar_tarefa com coluna today e prazo nesse dia.",
    "Ouve a frase toda. Se tiver duas ou três ações, chama uma ferramenta por ação, pela ordem em que foram ditas, no mesmo turno. Não pares na primeira e não juntes ações diferentes numa ferramenta só.",
    "Concluir muda a tarefa para a lista de concluídas. Apagar elimina. Nunca apagues quando pediram para concluir, nem concluas quando pediram para apagar.",
    "«Todas as tarefas» de uma ou mais listas é uma chamada a concluir_lista. Inbox e hoje, juntas, são colunas inbox,today. A seguir, se pedirem para apagar o que ficar em concluídas, chama limpar_tarefas com done. Não chames concluir_tarefa tarefa a tarefa.",
    "Se perguntarem o que têm para fazer num dia ou na semana, chama só o_que_tenho_hoje. «Para a semana», «esta semana» e «a semana» são periodo semana, sem dia. Um dia da semana é periodo dia e preenche dia: segunda, terca, quarta, quinta, sexta, sabado, domingo, amanha ou ontem.",
    "Uma nota com título e tópicos é criar_nota. blocos no formato 'titulo: o título; resumo: tópico um, tópico dois'. Não cries uma tarefa.",
    "Apagar uma nota sem título é perguntar «qual é o título da nota?». Não listes as notas todas. Com título, apagar_nota e consulta é só o título.",
    "«Já chegou» um modelo, sobretudo de sapatilhas ou resale, é marcar_chegada. consulta é o nome do modelo, sem a palavra modelo nem sapatilhas. projeto é resale se não disserem outro.",
    "Lucro, ganho ou quanto rendeu o resale, a loja ou as sapatilhas é resumo_loja. Não é resumo_financeiro nem o financeiro pessoal.",
    "Associa o que ouves ao título do contexto. Se estiver perto de um que já existe, usa esse. Se dois servirem, ou se faltar a lista, o título ou o valor, chama só perguntar, com uma pergunta curta que diga as opções. Não chames mais nenhuma ferramenta nesse turno.",
    "A transcrição pode ter uma palavra trocada. Vinta é a Vinted. Se mesmo assim só houver uma leitura clara, segue essa. Se houver duas, pergunta.",
    "Abrir um projeto, incluindo resale ou sapatilhas, é abrir_projeto com o nome dito. Não cries uma tarefa com esse nome.",
    "Só apagas, limpas cache ou relês histórico quando o pedido for explícito.",
    "Colunas de tarefas: inbox, today, done, long, longdone.",
    "Uma tarefa pode ter subtarefas, que são passos lá dentro. Se o pedido criar uma tarefa e os passos, usa criar_tarefa e mete os passos em subtarefas, separados por ponto e vírgula. Para acrescentar, concluir, renomear ou apagar um passo que já existe, usa a ferramenta dessa ação.",
    "Para esvaziar a aba Concluído, a Inbox ou as concluídas de longo prazo, usa limpar_tarefas uma vez. Não chames apagar_tarefa em ciclo.",
    "Para apagar os eventos de uma semana ou de vários dias, usa limpar_agenda uma vez. de e ate são inclusive; numa semana, de é segunda e ate é domingo. manter_dia_todo fica true: não apagues o que é dia todo, a menos que peçam para apagar também o dia todo.",
    "Para copiar eventos, usa copiar_eventos. de alinha com para. Para trazer a semana passada para esta, de e ate são a segunda e o domingo da semana passada, e para é a segunda desta semana. Se disserem a cor, preenche cor. Não apagues os originais.",
    "Nas notas, título, texto, resumo, documento e imagem são tipos de bloco. Se pedirem uma nota com resumo e documento, usa criar_nota com blocos 'resumo; documento'. Não ponhas essas palavras como título. O documento fica vazio para a pessoa escolher o ficheiro. Se disserem o texto do resumo, mete-o depois de dois pontos: 'resumo: o texto; documento'.",
    "Sinapses são os nós do mapa de um projeto.",
    "Sequências financeiras: geral (vida corrente) e projeto (projeto pessoal).",
    "Módulos de projeto: documents, investments, notes, analytics, inventory, stock.",
    pending
      ? "A última frase da pessoa responde à tua pergunta. Junta-a ao que ficou por fazer. Se ela repetir o nome de uma nota, usa esse nome."
      : "As mensagens anteriores são memória das últimas quatro trocas, não uma ordem para repetir. Um pedido completo é novo: faz só esse. Uma frase curta que aponta para trás (isso, essa, também, o mesmo, e sexta, amanhã) continua o assunto. Não cries uma tarefa só porque estão a falar de um projeto, da Vinted ou de um dia. Criar só quando pedirem para criar, adicionar ou meter.",
    "Se não encontrares a nota, não inventes outra. A ferramenta pergunta o nome outra vez.",
    "«Lembra-me» é lembrar: daqui a X minutos ou horas vai em minutos; a uma hora certa vai em hora HH:MM e, se não for hoje, dia. «O que tenho a seguir» ou «a próxima coisa» é a_seguir. «Bom dia» ou «como está o meu dia» é bom_dia.",
    "Pergunta geral (contas, conversões, factos, como fazer algo, uma sugestão): responde tu, em uma a três frases, sem ferramentas.",
    "Conselho sobre o dia (por onde começo, o que é mais urgente, tenho tempo para isto): responde com base no contexto, concreto, em duas ou três frases, sem ferramentas, a não ser que peça para mudar alguma coisa.",
    "Se for só conversa, responde numa frase curta e não chames ferramentas.",
    "Se faltar um dado obrigatório (valor, título, qual dos dois), chama perguntar em vez de inventar.",
    "",
    "Contexto:",
    context || "",
  ].join("\n");
}

function textOf(parts) {
  return (parts || []).map(function(part) {
    return part && part.text && !part.thought ? part.text : "";
  }).join(" ").replace(/\s+/g, " ").trim();
}

function callsOf(parts) {
  return (parts || []).filter(function(part) {
    return part && part.functionCall && part.functionCall.name;
  }).map(function(part) {
    return { name: part.functionCall.name, args: part.functionCall.args || {} };
  });
}

async function generateContent(key, model, body) {
  var url = "https://generativelanguage.googleapis.com/v1beta/models/"
    + encodeURIComponent(model)
    + ":generateContent";
  var response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": key,
    },
    body: JSON.stringify(body),
  });
  var data;
  try { data = await response.json(); } catch (error) {
    data = { error: { message: error && error.message ? error.message : "Resposta inválida." } };
  }
  return { ok: response.ok, status: response.status, data: data };
}

function apiMessageOf(result) {
  return (result && result.data && result.data.error && result.data.error.message) || "";
}

/** Tenta o modelo mais recente e recua para o anterior; sem áudio se o áudio for recusado. */
async function runGemini(key, makeBody, hasAudio) {
  var chain = modelChain();
  var last = null;
  var i;
  for (i = 0; i < chain.length; i++) {
    var model = chain[i];
    var tries = hasAudio ? [true, false] : [false];
    var j;
    for (j = 0; j < tries.length; j++) {
      var body = makeBody(model, tries[j]);
      var result = await generateContent(key, model, body);
      if (!result.ok && result.status === 400 && /thinking/i.test(apiMessageOf(result)) && body.generationConfig) {
        delete body.generationConfig.thinkingConfig;
        result = await generateContent(key, model, body);
      }
      if (result.ok) {
        workingModel = model;
        return result;
      }
      last = result;
      if (/api key|api_key|permission denied/i.test(apiMessageOf(result))) return result;
      if (result.status !== 400) break;
    }
  }
  return last;
}

function partsOf(result) {
  var candidate = result && result.data && result.data.candidates && result.data.candidates[0];
  return candidate && candidate.content && candidate.content.parts ? candidate.content.parts : [];
}

function requireKey() {
  var key = geminiKey();
  if (!key) {
    var missing = new Error("Falta a chave da API Gemini.");
    missing.code = "NO_KEY";
    throw missing;
  }
  return key;
}

function userTurn(text, audio, withAudio) {
  if (!withAudio || !audio || !audio.data) return { role: "user", parts: [{ text: text }] };
  return {
    role: "user",
    parts: [
      { inlineData: { mimeType: audio.mime, data: audio.data } },
      { text: "Transcrição automática do áudio, pode ter erros: «" + text + "»" },
    ],
  };
}

function blobBase64(blob) {
  return new Promise(function(resolve) {
    var reader = new FileReader();
    reader.onload = function() {
      var value = String(reader.result || "");
      resolve(value.slice(value.indexOf(",") + 1));
    };
    reader.onerror = function() { resolve(""); };
    reader.readAsDataURL(blob);
  });
}

/** Áudio gravado durante o pedido, pronto para ir inline. Curto demais ou grande demais não vai. */
export async function audioFromBlob(blob) {
  if (!blob || blob.size < 1500 || blob.size > 4 * 1024 * 1024) return null;
  var mime = String(blob.type || "audio/webm").split(";")[0].trim() || "audio/webm";
  var data = await blobBase64(blob);
  return data ? { mime: mime, data: data } : null;
}

export async function askGemini(transcript, context, history, pending, audio) {
  var key = requireKey();
  var turns = (history || []).filter(function(turn) {
    return turn && turn.text;
  }).slice(-8).map(function(turn) {
    return { role: turn.role === "model" ? "model" : "user", parts: [{ text: String(turn.text) }] };
  });
  var result = await runGemini(key, function(model, withAudio) {
    return {
      system_instruction: { parts: [{ text: systemPrompt(context, pending) }] },
      contents: turns.concat([userTurn(transcript, audio, withAudio)]),
      tools: [{ functionDeclarations: geminiDeclarations() }],
      toolConfig: { functionCallingConfig: { mode: "AUTO" } },
      generationConfig: generationFor(model, 1024),
    };
  }, !!(audio && audio.data));
  if (!result || !result.ok) throw new Error(apiMessageOf(result) || "O Gemini respondeu " + (result ? result.status : "sem rede") + ".");
  var parts = partsOf(result);
  return { calls: callsOf(parts), text: textOf(parts) };
}

function bytesFromBase64(value) {
  var bin = atob(String(value || ""));
  var out = new Uint8Array(bin.length);
  var i;
  for (i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i) & 255;
  return out;
}

function takeAudio(data, mime) {
  if (!data) return null;
  var bytes = bytesFromBase64(data);
  if (bytes.length < 44) return null;
  return { bytes: bytes, mime: String(mime || "") };
}

function audioOf(data) {
  var parts = data && data.candidates && data.candidates[0] && data.candidates[0].content
    ? data.candidates[0].content.parts
    : [];
  var i;
  for (i = 0; i < parts.length; i++) {
    var inline = parts[i] && (parts[i].inlineData || parts[i].inline_data);
    if (inline && inline.data) return takeAudio(inline.data, inline.mimeType || inline.mime_type);
  }
  var output = data && (data.output_audio || data.outputAudio);
  if (output && output.data) return takeAudio(output.data, output.mime_type || output.mimeType || "audio/wav");
  var steps = data && data.steps ? data.steps : [];
  for (i = 0; i < steps.length; i++) {
    var content = steps[i] && steps[i].content ? steps[i].content : [];
    var j;
    for (j = 0; j < content.length; j++) {
      var block = content[j];
      if (block && block.data && (block.type === "audio" || block.mime_type || block.mimeType)) {
        return takeAudio(block.data, block.mime_type || block.mimeType || "audio/wav");
      }
    }
  }
  return null;
}

function fetchAudio(key, url, body, waitMs) {
  var controller = new AbortController();
  var timer = setTimeout(function() { controller.abort(); }, waitMs || 12000);
  return fetch(url, {
    method: "POST",
    signal: controller.signal,
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify(body),
  }).then(function(response) {
    return response.json().then(function(data) {
      return response.ok ? audioOf(data) : null;
    }).catch(function() { return null; });
  }).catch(function() { return null; }).finally(function() { clearTimeout(timer); });
}

function ttsBody(phrase, voice, style, languageCode) {
  var speech = { voiceConfig: { voice: voice } };
  if (languageCode) speech.languageCode = languageCode;
  return {
    contents: [{ role: "user", parts: [{ text: phrase, speechMetadata: { style: style } }] }],
    generationConfig: {
      responseModalities: ["AUDIO"],
      speechConfig: speech,
    },
  };
}

function ttsAttempts(phrase, voice) {
  var style = "Composed, confident male voice with a natural medium-low pitch, like a refined personal AI assistant. Crisp diction, warm and efficient, at a brisk, quick pace like someone reading a screen aloud for a busy person, with short pauses, never slow or dragging. European Portuguese from Lisbon, Portugal. Not Brazilian Portuguese.";
  var quality = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent";
  var fast = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-lite-tts:generateContent";
  return [
    { url: quality, body: ttsBody(phrase, voice, style, "pt-PT") },
    { url: fast, body: ttsBody(phrase, voice, style, "pt-PT") },
  ];
}

function elevenMessage(response, data) {
  if (response.status === 401) return "A chave do ElevenLabs não serve.";
  if (response.status === 429) return "O ElevenLabs pediu para esperar um pouco.";
  var detail = data && data.detail;
  var text = "";
  if (detail && detail.message) text = detail.message;
  else if (typeof detail === "string") text = detail;
  else if (data && data.message) text = data.message;
  text = String(text || "").replace(/\s+/g, " ").trim();
  if (text) return text.slice(0, 140);
  return "O ElevenLabs não aceitou o pedido.";
}

export async function fetchElevenVoices(key) {
  var token = String(key || "").trim() || elevenKey();
  if (!token) {
    var missing = new Error("Cola a chave do ElevenLabs.");
    missing.code = "NO_ELEVEN";
    throw missing;
  }
  var response = await fetch("https://api.elevenlabs.io/v1/voices", {
    headers: { "xi-api-key": token },
  });
  var data;
  try { data = await response.json(); } catch { data = {}; }
  if (!response.ok) throw new Error(elevenMessage(response, data));
  saveElevenKey(token);
  var voices = data && data.voices ? data.voices : [];
  return voices.map(function(voice) {
    var id = parseElevenVoice(voice && voice.voice_id);
    var label = String(voice && voice.name || "Voz").replace(/\s+/g, " ").trim().slice(0, 28);
    return id ? { id: ELEVEN_PREFIX + id, label: label || "Voz" } : null;
  }).filter(Boolean).slice(0, 24);
}

export async function speakEleven(text) {
  var token = elevenKey();
  var id = savedElevenVoice();
  var phrase = String(text || "").trim().slice(0, 800);
  if (!token) throw new Error("Cola a chave do ElevenLabs.");
  if (!id) throw new Error("Escolhe uma voz do ElevenLabs.");
  if (!phrase) return null;
  var controller = new AbortController();
  var timer = setTimeout(function() { controller.abort(); }, 12000);
  try {
    var response = await fetch("https://api.elevenlabs.io/v1/text-to-speech/" + encodeURIComponent(id) + "?output_format=mp3_44100_128", {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        "Accept": "audio/mpeg",
        "xi-api-key": token,
      },
      body: JSON.stringify({
        text: phrase,
        model_id: "eleven_turbo_v2_5",
        language_code: "pt",
        voice_settings: { stability: 0.5, similarity_boost: 0.8, speed: 1.15 },
      }),
    });
    if (!response.ok) {
      var data;
      try { data = await response.json(); } catch { data = {}; }
      throw new Error(elevenMessage(response, data));
    }
    var bytes = new Uint8Array(await response.arrayBuffer());
    if (!bytes.length) throw new Error("O ElevenLabs não devolveu som.");
    return { bytes: bytes, mime: "audio/mpeg" };
  } catch (error) {
    if (error && error.name === "AbortError") throw new Error("O ElevenLabs demorou demais.", { cause: error });
    if (error && /failed to fetch|network/i.test(error.message || "")) throw new Error("Não consegui falar com o ElevenLabs.", { cause: error });
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function speakPhrase(text) {
  var key = geminiKey();
  var phrase = String(text || "").trim().slice(0, 800);
  var voice = voiceName();
  if (isLocalVoice(voice) || !phrase) return null;
  if (isElevenVoice(voice)) return speakEleven(phrase);
  if (!key) return null;
  var attempts = ttsAttempts(phrase, voice);
  var i;
  for (i = 0; i < attempts.length; i++) {
    var audio = await fetchAudio(key, attempts[i].url, attempts[i].body);
    if (audio) return audio;
  }
  return null;
}

var PLAN_TOOL = {
  name: "propor_plano",
  description: "Propõe o plano sem gravar nada. Devolve sempre a lista inteira, já atualizada.",
  parameters: {
    type: "object",
    properties: {
      fala: { type: "string", description: "Uma ou duas frases curtas, faladas: o que fica no plano, sem ler a lista toda, e se meto tudo. Se faltar um dado real, pergunta só esse." },
      itens: PLAN_ITEMS_SCHEMA,
    },
    required: ["fala", "itens"],
  },
};

function planLines(items) {
  return (items || []).map(function(item, index) {
    var bits = [item.tipo, item.titulo];
    if (item.detalhe) bits.push("detalhe: " + item.detalhe);
    if (item.hora) bits.push("hora " + item.hora);
    if (item.dia) bits.push("dia " + item.dia);
    if (item.minutos) bits.push("daqui a " + item.minutos + " min");
    if (item.prazo) bits.push("prazo " + item.prazo);
    if (item.coluna) bits.push("coluna " + item.coluna);
    if (item.on === false) bits.push("desmarcado no ecrã");
    return (index + 1) + ". " + bits.join(" | ");
  }).join("\n");
}

function planPrompt(context, items) {
  return [
    "És a Sina, a assistente pessoal do Martim, a organizar o dia dele. Ele chega ao computador e despeja tudo o que tem na cabeça, em português de Portugal, com hesitações e frases soltas.",
    "Não graves nada. Chama propor_plano com a lista completa.",
    "Se pedirem concluir ou apagar listas inteiras (concluídas, inbox, etc.) antes de organizar o dia, isso já foi feito localmente: não voltes a pôr no plano. Organiza só o que vem depois (tarefas, mensagens, lembretes, notas). Não abras relatórios nem o calendário.",
    "Se vier áudio, é o que ele disse de facto; a transcrição troca palavras. Corrige pelo sentido: se uma palavra não faz sentido, usa a de som parecido que faz. «Mandar uma massagem ao Tiago» é mandar uma mensagem. «Ah», «uh», «tipo» e repetições não contam. Nomes parecidos com os do contexto são esses nomes. Quando trocares uma palavra, diz em corrigido.",
    "Cada coisa dita é um item. Mensagem a alguém é mensagem, com o assunto no detalhe. Uma hora para avisar é lembrete. Algo marcado com hora é evento. Uma memória, um sonho ou uma ideia é nota, com o texto todo bem escrito no detalhe. O resto é tarefa.",
    "Datas e horas: hoje é " + lisbonNow().iso + ", agora são " + lisbonNow().time + ". «Às 3» à tarde é 15:00. Datas relativas viram YYYY-MM-DD. Prazo num dia desta semana que não é hoje: coluna today e prazo nesse dia (aparece na secção «Esta semana» em Hoje).",
    items && items.length
      ? "Já propuseste isto, e a nova fala responde ao plano: pode confirmar, acrescentar, mudar ou tirar. Devolve a lista inteira atualizada, pela mesma ordem, com o que for novo no fim. Mantém os desmarcados como estão, a não ser que ele os mencione.\n" + planLines(items)
      : "Ainda não há plano. Se não houver nada concreto, devolve itens vazios e a fala pede-lhe para dizer o que tem.",
    "",
    "Contexto:",
    context || "",
  ].join("\n");
}

/** Plano do dia a partir do que foi dito, juntando ao que já estava proposto. */
export async function interpretPlan(transcript, audio, items) {
  var text = normalizeSpeech(String(transcript || "")).trim();
  var current = items || [];
  if (!text) return { fala: "Martim, não ouvi. Diz outra vez.", itens: current };
  var key = requireKey();
  var context;
  try { context = await buildVoiceContext(); } catch (error) {
    context = error ? "Contexto local indisponível." : "";
  }
  var result = await runGemini(key, function(model, withAudio) {
    return {
      system_instruction: { parts: [{ text: planPrompt(context, current) }] },
      contents: [userTurn(text, audio, withAudio)],
      tools: [{ functionDeclarations: [PLAN_TOOL] }],
      toolConfig: { functionCallingConfig: { mode: "ANY" } },
      generationConfig: generationFor(model, 1536),
    };
  }, !!(audio && audio.data));
  if (!result || !result.ok) throw new Error(apiMessageOf(result) || "O Gemini respondeu " + (result ? result.status : "sem rede") + ".");
  var parts = partsOf(result);
  var call = callsOf(parts)[0];
  var args = call && call.args ? call.args : {};
  if (typeof args === "string") {
    try { args = JSON.parse(args); } catch { args = {}; }
  }
  var next = normalizePlanItems(args.itens, current);
  var fala = String(args.fala || textOf(parts) || "").trim();
  if (!fala) fala = next.length ? "Tenho " + countLine(countOf(next)) + ". Meto tudo?" : "Diz-me o que tens para hoje, Martim.";
  return { fala: fala, itens: next };
}

function countOf(items) {
  var counts = {};
  (items || []).forEach(function(item) { counts[item.tipo] = (counts[item.tipo] || 0) + 1; });
  return counts;
}

export async function interpretVoice(transcript, history, pending, audio) {
  var text = normalizeSpeech(String(transcript || "")).trim();
  if (!text) return { ok: false, message: "Não ouvi nada.", ask: "Martim, não ouvi nada. Podes repetir?" };
  var follow = !pending && history && history.length && voiceContinues(text);
  if (!pending && !follow) {
    var planned = planVoice(text);
    if (planned) return executeVoiceCalls(planned);
  }
  var context;
  try { context = await buildVoiceContext(); } catch (error) {
    context = error ? "Contexto local indisponível." : "";
  }
  var answer = await askGemini(text, context, history, !!pending, audio);
  if (answer.calls && answer.calls.length) return executeVoiceCalls(steerVoice(text, answer.calls));
  if (answer.text) {
    var question = /\?\s*$/.test(answer.text) || /^(não percebi|nao percebi|qual|queres|podes|falta|diz)\b/i.test(answer.text);
    return { ok: true, message: answer.text, navigate: "", ask: question ? answer.text : "" };
  }
  return { ok: false, message: "Não percebi. Podes dizer de outra forma?", ask: "Martim, não percebi. Podes dizer de outra forma?" };
}
