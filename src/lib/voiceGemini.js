import { geminiDeclarations } from "./voiceCatalog";
import { buildVoiceContext, executeVoiceCalls } from "./voiceExecute";
import { lisbonNow, normalizeSpeech, parseElevenVoice, parseIdeaPieces, planVoice, steerVoice, voiceContinues, voiceGroups, voicesFromLibrary } from "./voiceMatch";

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
  return next;
}

function modelName() {
  var name = (import.meta.env && import.meta.env.VITE_GEMINI_MODEL) || "";
  return String(name).trim() || "gemini-2.5-flash";
}

function systemPrompt(context, pending) {
  return [
    "És o comando de voz do Sinapse. Falas sempre português de Portugal, de Lisboa, nunca português do Brasil. O utilizador chama-se Martim. Trata-o por Martim, com um tom sério e profissional. Não uses o nome em todas as frases, mas quando o tratas, é Martim. As frases faladas são curtas.",
    "Escolhe uma ou mais ferramentas para cumprir o pedido. Não inventes ids: usa o título dito, ou o id só se estiver no contexto.",
    "Converte datas relativas para YYYY-MM-DD e horas para HH:MM com base no agora indicado.",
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
    "Se for só conversa, sem ação nem consulta de dados, responde numa frase curta e não chames ferramentas.",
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

async function generateContent(key, body) {
  var url = "https://generativelanguage.googleapis.com/v1beta/models/"
    + encodeURIComponent(modelName())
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

export async function askGemini(transcript, context, history, pending) {
  var key = geminiKey();
  if (!key) {
    var missing = new Error("Falta a chave da API Gemini.");
    missing.code = "NO_KEY";
    throw missing;
  }
  var body = {
    system_instruction: { parts: [{ text: systemPrompt(context, pending) }] },
    contents: (history || []).filter(function(turn) {
      return turn && turn.text;
    }).slice(-8).map(function(turn) {
      return { role: turn.role === "model" ? "model" : "user", parts: [{ text: String(turn.text) }] };
    }).concat([{ role: "user", parts: [{ text: transcript }] }]),
    tools: [{ functionDeclarations: geminiDeclarations(voiceGroups(transcript)) }],
    toolConfig: { functionCallingConfig: { mode: "AUTO" } },
    generationConfig: { temperature: 0.1, maxOutputTokens: 1024, thinkingConfig: { thinkingBudget: 0 } },
  };
  var result = await generateContent(key, body);
  var apiMessage = result.data && result.data.error && result.data.error.message;
  if (!result.ok && result.status === 400 && /thinking/i.test(apiMessage || "")) {
    delete body.generationConfig.thinkingConfig;
    result = await generateContent(key, body);
    apiMessage = result.data && result.data.error && result.data.error.message;
  }
  if (!result.ok) throw new Error(apiMessage || "O Gemini respondeu " + result.status + ".");
  var parts = result.data && result.data.candidates && result.data.candidates[0] && result.data.candidates[0].content
    ? result.data.candidates[0].content.parts
    : [];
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
  var style = "Very deep, low-pitched male voice, calm and slow, European Portuguese from Lisbon, Portugal. Not Brazilian Portuguese.";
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
        voice_settings: { stability: 0.5, similarity_boost: 0.8, speed: 1.08 },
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

var IDEA_TOOL = {
  name: "propor_ideias",
  description: "Sugere tarefas e notas sem gravar. A fala é uma pergunta curta, em português de Portugal.",
  parameters: {
    type: "object",
    properties: {
      fala: { type: "string", description: "Pergunta curta. Ex.: Queres que meta ligar ao banco nas tarefas e o aquário nas notas?" },
      tarefas: { type: "string", description: "Tarefas separadas por ; . Cada uma: titulo | coluna | prazo. Coluna: inbox, today ou long. Prazo YYYY-MM-DD ou vazio." },
      notas: { type: "string", description: "Notas separadas por ; . Cada uma: titulo | texto" },
    },
    required: ["fala"],
  },
};

export async function interpretIdeas(transcript) {
  var text = String(transcript || "").trim();
  if (!text) return { fala: "Martim, não ouvi. Diz a ideia outra vez.", tarefas: [], notas: [] };
  var key = geminiKey();
  if (!key) {
    var missing = new Error("Falta a chave da API Gemini.");
    missing.code = "NO_KEY";
    throw missing;
  }
  var body = {
    system_instruction: { parts: [{ text: [
      "O Martim está a organizar ideias em voz alta, em português de Portugal.",
      "Não graves nada. Chama propor_ideias.",
      "Tira da fala só o que dá para guardar: uma tarefa é algo para fazer; uma nota é algo para lembrar ou desenvolver.",
      "A fala oferece o que vais meter e pergunta se é isso. Se houver dúvida entre tarefa e nota, pergunta.",
      "Se não houver nada concreto, deixa tarefas e notas vazias e a fala sugere o próximo passo.",
      "Datas relativas: amanhã e os dias da semana viram YYYY-MM-DD a partir de hoje, " + lisbonNow().iso + ".",
    ].join("\n") }] },
    contents: [{ role: "user", parts: [{ text: text }] }],
    tools: [{ functionDeclarations: [IDEA_TOOL] }],
    toolConfig: { functionCallingConfig: { mode: "ANY" } },
    generationConfig: { temperature: 0.2, maxOutputTokens: 512, thinkingConfig: { thinkingBudget: 0 } },
  };
  var result = await generateContent(key, body);
  var apiMessage = result.data && result.data.error && result.data.error.message;
  if (!result.ok && result.status === 400 && /thinking/i.test(apiMessage || "")) {
    delete body.generationConfig.thinkingConfig;
    result = await generateContent(key, body);
    apiMessage = result.data && result.data.error && result.data.error.message;
  }
  if (!result.ok) throw new Error(apiMessage || "O Gemini respondeu " + result.status + ".");
  var parts = result.data && result.data.candidates && result.data.candidates[0] && result.data.candidates[0].content
    ? result.data.candidates[0].content.parts
    : [];
  var calls = callsOf(parts);
  var call = calls[0];
  var args = call && call.args ? call.args : {};
  if (typeof args === "string") {
    try { args = JSON.parse(args); } catch { args = {}; }
  }
  var fala = String(args.fala || textOf(parts) || "").trim();
  if (!fala) fala = "Martim, queres que eu guarde alguma coisa disto?";
  return { fala: fala, tarefas: parseIdeaPieces(args.tarefas, "tarefa"), notas: parseIdeaPieces(args.notas, "nota") };
}

export async function interpretVoice(transcript, history, pending) {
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
  var answer = await askGemini(text, context, history, !!pending);
  if (answer.calls && answer.calls.length) return executeVoiceCalls(steerVoice(text, answer.calls));
  if (answer.text) {
    var question = /\?\s*$/.test(answer.text) || /^(não percebi|nao percebi|qual|queres|podes|falta|diz)\b/i.test(answer.text);
    return { ok: true, message: answer.text, navigate: "", ask: question ? answer.text : "" };
  }
  return { ok: false, message: "Não percebi. Podes dizer de outra forma?", ask: "Martim, não percebi. Podes dizer de outra forma?" };
}
