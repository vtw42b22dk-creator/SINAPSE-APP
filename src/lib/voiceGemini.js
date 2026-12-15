import { geminiDeclarations } from "./voiceCatalog";
import { buildVoiceContext, executeVoiceCalls } from "./voiceExecute";

var KEY_STORAGE = "sinapse-gemini-key";

export function geminiKey() {
  var fromEnv = (import.meta.env && import.meta.env.VITE_GEMINI_API_KEY) || "";
  fromEnv = String(fromEnv).trim();
  if (fromEnv && fromEnv.indexOf("sua_chave") < 0) return fromEnv;
  try { return (localStorage.getItem(KEY_STORAGE) || "").trim(); } catch { return ""; }
}

export function hasGeminiKey() {
  return !!geminiKey();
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

function systemPrompt(context) {
  return [
    "És o comando de voz do Sinapse, em português de Portugal.",
    "Escolhe uma ou mais ferramentas para cumprir o pedido. Não inventes ids: usa o título dito, ou o id só se estiver no contexto.",
    "Converte datas relativas para YYYY-MM-DD e horas para HH:MM com base no agora indicado.",
    "Se o pedido tiver várias ações, chama várias ferramentas, por ordem.",
    "Só apagas, limpas cache ou relês histórico quando o pedido for explícito.",
    "Colunas de tarefas: inbox, today, done, long, longdone.",
    "Uma tarefa pode ter subtarefas, que são passos lá dentro. Se o pedido criar uma tarefa e os passos, usa criar_tarefa e mete os passos em subtarefas, separados por ponto e vírgula. Para acrescentar, concluir, renomear ou apagar um passo que já existe, usa a ferramenta dessa ação.",
    "Para esvaziar a aba Concluído, a Inbox ou as concluídas de longo prazo, usa limpar_tarefas uma vez. Não chames apagar_tarefa em ciclo.",
    "Notas: texto, titulo ou resumo. Sinapses são os nós do mapa de um projeto.",
    "Sequências financeiras: geral (vida corrente) e projeto (projeto pessoal).",
    "Módulos de projeto: documents, investments, notes, analytics, inventory, stock.",
    "Se for só conversa, sem ação nem consulta de dados, responde numa frase curta e não chames ferramentas.",
    "Se faltar um dado obrigatório (valor, título), pede-o numa frase curta em vez de inventar.",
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

export async function askGemini(transcript, context) {
  var key = geminiKey();
  if (!key) {
    var missing = new Error("Falta a chave da API Gemini.");
    missing.code = "NO_KEY";
    throw missing;
  }
  var url = "https://generativelanguage.googleapis.com/v1beta/models/"
    + encodeURIComponent(modelName())
    + ":generateContent";
  var response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": key,
    },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt(context) }] },
      contents: [{ role: "user", parts: [{ text: transcript }] }],
      tools: [{ functionDeclarations: geminiDeclarations() }],
      toolConfig: { functionCallingConfig: { mode: "AUTO" } },
      generationConfig: { temperature: 0.2, maxOutputTokens: 2048 },
    }),
  });
  var data;
  try { data = await response.json(); } catch (error) {
    data = { error: { message: error && error.message ? error.message : "Resposta inválida." } };
  }
  if (!response.ok) {
    var apiMessage = data && data.error && data.error.message;
    throw new Error(apiMessage || "O Gemini respondeu " + response.status + ".");
  }
  var parts = data && data.candidates && data.candidates[0] && data.candidates[0].content
    ? data.candidates[0].content.parts
    : [];
  return { calls: callsOf(parts), text: textOf(parts) };
}

export async function interpretVoice(transcript) {
  var text = String(transcript || "").trim();
  if (!text) return { ok: false, message: "Não ouvi nada." };
  var context;
  try { context = await buildVoiceContext(); } catch (error) {
    context = error ? "Contexto local indisponível." : "";
  }
  var answer = await askGemini(text, context);
  if (answer.calls && answer.calls.length) return executeVoiceCalls(answer.calls);
  if (answer.text) return { ok: true, message: answer.text, navigate: "" };
  return { ok: false, message: "Não percebi. Tenta dizer de outra forma." };
}
