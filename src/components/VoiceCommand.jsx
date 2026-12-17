import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { toolsByGroup } from "../lib/voiceCatalog";
import { feedVoiceCode } from "../lib/voiceCode";
import { audioFromBlob, elevenKey, extraVoices, fetchElevenVoices, fetchPortugalVoices, hasGeminiKey, interpretIdeas, interpretVoice, isElevenVoice, isLocalVoice, localVoiceUri, savedElevenVoice, saveGeminiKey, saveVoiceName, speakPhrase, VOICE_CHOICES, voiceName } from "../lib/voiceGemini";
import { ideasAnswer, normalizeSpeech, pushVoiceMemory, voiceIdeasAsked, voiceKeepAsked, voiceStopAsked, voiceUndoAsked } from "../lib/voiceMatch";
import { commitIdeas, loadFlatEvents } from "../lib/voiceExecute";
import { alertLine, alertsOn, eventAlerts, loadAlerted, markAlerted, reminderLine, takeDueReminders } from "../lib/voiceDay";
import { captureVoiceState, rememberVoiceUndo, undoLastVoice } from "../lib/voiceUndo";

var BRIDGE = "http://127.0.0.1:47321/voz?take=1";
var SPEED = 1.1;

/** No telemóvel o reconhecimento de voz e a gravação disputam o microfone. */
function canCapture() {
  if (typeof navigator === "undefined" || typeof MediaRecorder === "undefined") return false;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false;
  return !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");
}

function captureMime() {
  var options = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
  var i;
  for (i = 0; i < options.length; i++) {
    try { if (MediaRecorder.isTypeSupported(options[i])) return options[i]; } catch { /* sem suporte */ }
  }
  return "";
}

var CSS = [
  ".vx-anchor{position:fixed;z-index:80;left:50%;bottom:28px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:10px;width:min(440px,calc(100vw - 28px));pointer-events:none}",
  ".vx-anchor>*{pointer-events:auto}",
  "@media(max-width:719px){.vx-anchor{bottom:calc(108px + env(safe-area-inset-bottom))}}",
  ".vx-toasts{position:fixed;z-index:81;top:18px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;gap:8px;width:min(460px,calc(100vw - 28px))}",
  ".vx-toast{margin:0;padding:12px 14px;border-radius:18px;background:linear-gradient(168deg,rgba(255,255,255,.16),rgba(8,8,14,.55));border:1px solid rgba(255,255,255,.16);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 16px 40px rgba(0,0,0,.35);backdrop-filter:blur(24px) saturate(1.6);-webkit-backdrop-filter:blur(24px) saturate(1.6);color:#F4F2EF;font-family:'Manrope',sans-serif;font-size:13.5px;line-height:1.45}",
  ".vx-toast.is-bad{border-color:rgba(200,145,145,.55)}",
  ".vx-ideas{width:100%;padding:14px 16px;border-radius:22px;background:linear-gradient(168deg,rgba(255,255,255,.16),rgba(8,8,14,.62));border:1px solid rgba(255,255,255,.16);box-shadow:0 16px 40px rgba(0,0,0,.35);backdrop-filter:blur(24px) saturate(1.6);-webkit-backdrop-filter:blur(24px) saturate(1.6);color:#F4F2EF;font-family:'Manrope',sans-serif}",
  ".vx-ideas p{margin:0 0 8px;font-size:13.5px;line-height:1.45}",
  ".vx-ideas-k{font-size:10px;letter-spacing:1.6px;text-transform:uppercase;color:#A89F92}",
  ".vx-idea{color:#EDE8DF}",
  ".vx-ideas-hint{color:#A89F92;font-size:12px}",
  ".vx-pill{display:flex;align-items:center;gap:10px;width:100%;min-height:52px;padding:8px 8px 8px 14px;border-radius:999px;background:linear-gradient(168deg,rgba(255,255,255,.18),rgba(8,8,14,.62));border:1px solid rgba(255,255,255,.18);box-shadow:inset 0 1px 0 rgba(255,255,255,.45),0 18px 50px rgba(0,0,0,.38);backdrop-filter:blur(28px) saturate(1.7);-webkit-backdrop-filter:blur(28px) saturate(1.7);color:#F4F2EF}",
  ".vx-pill.is-on,.vx-pill.is-talk{border-color:rgba(127,186,150,.7)}",
  ".vx-pill.is-talk{border-radius:22px}",
  ".vx-pill.is-talk .vx-live{white-space:normal}",
  ".vx-dot{width:8px;height:8px;border-radius:50%;background:#7FBA96;box-shadow:0 0 0 0 rgba(127,186,150,.7);flex:0 0 auto}",
  ".vx-pill.is-on .vx-dot{animation:vxPulse 1.4s ease-out infinite}",
  "@keyframes vxPulse{70%{box-shadow:0 0 0 8px rgba(127,186,150,0)}100%{box-shadow:0 0 0 0 rgba(127,186,150,0)}}",
  ".vx-live{flex:1;min-width:0;font-family:'Manrope',sans-serif;font-size:13.5px;line-height:1.35;color:#F4F2EF;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
  ".vx-live.is-dim{color:rgba(244,242,239,.55)}",
  ".vx-btn{appearance:none;border:none;background:rgba(255,255,255,.08);color:#F4F2EF;width:36px;height:36px;border-radius:50%;cursor:pointer;font-family:'Manrope',sans-serif;font-size:13px;flex:0 0 auto}",
  ".vx-btn:hover{background:rgba(255,255,255,.16)}",
  ".vx-mic{width:40px;height:40px;border-radius:50%;border:none;cursor:pointer;background:#F4F2EF;color:#121216;font-size:16px;flex:0 0 auto}",
  ".vx-pill.is-on .vx-mic{background:#7FBA96}",
  ".vx-sheet{width:100%;max-height:min(62vh,520px);overflow:auto;padding:16px 16px 8px;border-radius:22px;background:linear-gradient(168deg,rgba(255,255,255,.14),rgba(8,8,14,.72));border:1px solid rgba(255,255,255,.14);box-shadow:0 18px 50px rgba(0,0,0,.4);backdrop-filter:blur(28px);color:#F4F2EF;font-family:'Manrope',sans-serif}",
  ".vx-sheet h2{margin:0 0 6px;font-family:'Syne',sans-serif;font-size:18px;font-weight:650}",
  ".vx-sheet p{margin:0 0 12px;color:rgba(244,242,239,.72);font-size:12.5px;line-height:1.45}",
  ".vx-sheet a{color:#F4F2EF}",
  ".vx-group{margin:0 0 12px}",
  ".vx-group h3{margin:0 0 6px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:rgba(244,242,239,.45)}",
  ".vx-ex{margin:0 0 4px;font-size:13px;line-height:1.4}",
  ".vx-key{display:flex;gap:8px;width:100%;padding:10px;border-radius:18px;background:rgba(8,8,14,.72);border:1px solid rgba(255,255,255,.14)}",
  ".vx-key input{flex:1;min-width:0;border:none;background:transparent;color:#F4F2EF;font-family:'Manrope',sans-serif;font-size:13px;outline:none}",
  ".vx-key button{border:none;background:#F4F2EF;color:#121216;border-radius:999px;padding:8px 12px;cursor:pointer;font-family:'Manrope',sans-serif;font-size:12px}",
  ".vx-voices{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}",
  ".vx-voices button{border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:#F4F2EF;border-radius:999px;padding:7px 11px;cursor:pointer;font-family:'Manrope',sans-serif;font-size:12.5px}",
  ".vx-voices button.is-on{background:#F4F2EF;color:#121216;border-color:#F4F2EF}",
  ".vx-cap{margin:8px 0 6px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:rgba(244,242,239,.45)}",
  ".vx-fetch{border:1px solid rgba(255,255,255,.16);background:transparent;color:#F4F2EF;border-radius:999px;padding:7px 12px;cursor:pointer;font-family:'Manrope',sans-serif;font-size:12.5px;margin:0 0 12px}",
  ".vx-eleven{display:flex;flex-direction:column;gap:8px;margin:0 0 12px}",
].join("");

function Speech() {
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export default function VoiceCommand() {
  var navigate = useNavigate();
  var phaseS = useState("idle");
  var phase = phaseS[0], setPhase = phaseS[1];
  var textS = useState("");
  var text = textS[0], setText = textS[1];
  var toastsS = useState([]);
  var toasts = toastsS[0], setToasts = toastsS[1];
  var helpS = useState(false);
  var help = helpS[0], setHelp = helpS[1];
  var keyS = useState(false);
  var askKey = keyS[0], setAskKey = keyS[1];
  var draftKeyS = useState("");
  var draftKey = draftKeyS[0], setDraftKey = draftKeyS[1];
  var voiceS = useState(voiceName);
  var pickedVoice = voiceS[0], setPickedVoice = voiceS[1];
  var extraS = useState(extraVoices);
  var extra = extraS[0], setExtra = extraS[1];
  var bringingS = useState(false);
  var bringing = bringingS[0], setBringing = bringingS[1];
  var elevenDraftS = useState("");
  var elevenDraft = elevenDraftS[0], setElevenDraft = elevenDraftS[1];
  var elevenBusyS = useState(false);
  var elevenBusy = elevenBusyS[0], setElevenBusy = elevenBusyS[1];
  var elevenS = useState(function() {
    var id = savedElevenVoice();
    return id ? [{ id: "xi:" + id, label: "ElevenLabs" }] : [];
  });
  var elevenVoices = elevenS[0], setElevenVoices = elevenS[1];
  var recRef = useRef(null);
  var finalRef = useRef("");
  var liveRef = useRef("");
  var stopRef = useRef(function() {});
  var toastId = useRef(1);
  var phaseRef = useRef("idle");
  var startRef = useRef(function() {});
  var startReplyRef = useRef(function() {});
  var toggleRef = useRef(function() {});
  var codeRef = useRef({ buf: "", last: 0 });
  var retriesRef = useRef(0);
  var dialogueRef = useRef([]);
  var memoryRef = useRef([]);
  var talkGen = useRef(0);
  var replyModeRef = useRef(false);
  var stayRef = useRef(false);
  var stayS = useState(false);
  var stayOn = stayS[0], setStayOn = stayS[1];
  var ideasRef = useRef({ on: false, tarefas: [], notas: [] });
  var ideasS = useState(false);
  var ideasOn = ideasS[0], setIdeasOn = ideasS[1];
  var ideaTextS = useState("");
  var ideaText = ideaTextS[0], setIdeaText = ideaTextS[1];
  var ideaTasksS = useState([]);
  var ideaTasks = ideaTasksS[0], setIdeaTasks = ideaTasksS[1];
  var ideaNotesS = useState([]);
  var ideaNotes = ideaNotesS[0], setIdeaNotes = ideaNotesS[1];
  var silenceRef = useRef(0);
  var audioCtxRef = useRef(null);
  var sourceRef = useRef(null);
  var elementRef = useRef(null);
  var captureRef = useRef(null);
  var tickRef = useRef(function() {});
  var eventsRef = useRef({ at: 0, list: [] });
  phaseRef.current = phase;

  function ensureAudio() {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
    if (audioCtxRef.current.state === "suspended") audioCtxRef.current.resume();
    return audioCtxRef.current;
  }

  function stopAudio() {
    var source = sourceRef.current;
    sourceRef.current = null;
    if (source) {
      source.onended = null;
      try { source.stop(); } catch { /* já parado */ }
    }
    var element = elementRef.current;
    elementRef.current = null;
    if (element) {
      element.onended = null;
      element.onerror = null;
      try { element.pause(); } catch { /* já parado */ }
      try { if (element.src) URL.revokeObjectURL(element.src); } catch { /* já libertado */ }
    }
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch { /* sem voz */ }
  }

  function stopSpeaking() {
    talkGen.current += 1;
    replyModeRef.current = false;
    clearTimeout(silenceRef.current);
    stopAudio();
  }

  function pcmToWav(pcm, rate) {
    var buffer = new ArrayBuffer(44 + pcm.length);
    var view = new DataView(buffer);
    function writeStr(offset, str) {
      var n;
      for (n = 0; n < str.length; n++) view.setUint8(offset + n, str.charCodeAt(n));
    }
    writeStr(0, "RIFF");
    view.setUint32(4, 36 + pcm.length, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, rate, true);
    view.setUint32(28, rate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, "data");
    view.setUint32(40, pcm.length, true);
    new Uint8Array(buffer).set(pcm, 44);
    return new Uint8Array(buffer);
  }

  /** Toca mais depressa sem mudar o tom da voz. */
  function playElement(payload, type, gen) {
    if (typeof Audio === "undefined" || typeof URL === "undefined" || !URL.createObjectURL) {
      return Promise.reject(new Error("sem leitor"));
    }
    var url = URL.createObjectURL(new Blob([payload], { type: type }));
    var element = new Audio();
    element.preservesPitch = true;
    element.mozPreservesPitch = true;
    element.webkitPreservesPitch = true;
    element.defaultPlaybackRate = SPEED;
    element.playbackRate = SPEED;
    element.src = url;
    elementRef.current = element;
    return new Promise(function(resolve, reject) {
      var started = false;
      function release() {
        URL.revokeObjectURL(url);
        if (elementRef.current === element) elementRef.current = null;
      }
      element.onended = function() { release(); resolve(); };
      element.onerror = function() {
        release();
        if (started) resolve();
        else reject(new Error("leitor falhou"));
      };
      if (talkGen.current !== gen) {
        release();
        resolve();
        return;
      }
      var playing;
      try { playing = element.play(); } catch (error) {
        release();
        reject(error);
        return;
      }
      if (playing && playing.then) {
        playing.then(function() {
          started = true;
          element.playbackRate = SPEED;
        }).catch(function(error) {
          release();
          reject(error);
        });
      } else {
        started = true;
      }
    });
  }

  function playAudio(audio, gen) {
    if (!audio || !audio.bytes) return Promise.reject(new Error("sem áudio"));
    var bytes = audio.bytes;
    var mime = String(audio.mime || "").toLowerCase();
    var isWav = mime.indexOf("wav") >= 0 || (bytes[0] === 82 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 70);
    var isMp3 = mime.indexOf("mpeg") >= 0 || mime.indexOf("mp3") >= 0 || (bytes[0] === 73 && bytes[1] === 68 && bytes[2] === 51);
    var payload = isWav || isMp3 ? bytes : pcmToWav(bytes, 24000);
    return playElement(payload, isMp3 ? "audio/mpeg" : "audio/wav", gen).catch(function() {
      if (talkGen.current !== gen) return;
      return playBuffer(payload, gen);
    });
  }

  function playBuffer(payload, gen) {
    var ctx = ensureAudio();
    if (!ctx) return Promise.reject(new Error("sem áudio"));
    var copy = payload.buffer.slice(payload.byteOffset, payload.byteOffset + payload.byteLength);
    var ready = ctx.state === "suspended" ? ctx.resume() : Promise.resolve();
    return ready.then(function() {
      return ctx.decodeAudioData(copy);
    }).then(function(buffer) {
      if (talkGen.current !== gen) return;
      var source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = 1;
      source.connect(ctx.destination);
      sourceRef.current = source;
      return new Promise(function(resolve) {
        source.onended = function() { resolve(); };
        try { source.start(0); } catch { resolve(); }
      });
    });
  }

  function fallbackVoice(phrase, done, voiceUri) {
    var synth = window.speechSynthesis;
    if (!synth || !window.SpeechSynthesisUtterance) {
      done();
      return;
    }
    try { synth.cancel(); } catch { /* já parado */ }
    var utter = new SpeechSynthesisUtterance(phrase);
    utter.lang = "pt-PT";
    utter.rate = 1.12;
    utter.pitch = 0.96;
    var voices = [];
    try { voices = synth.getVoices() || []; } catch { /* sem vozes */ }
    var chosen;
    if (voiceUri) {
      chosen = voices.find(function(voice) { return voice.voiceURI === voiceUri || voice.name === voiceUri; }) || null;
      if (!chosen) {
        pushToast("Essa voz já não está neste computador.", true);
        done();
        return;
      }
    } else {
      var portugal = voices.filter(function(voice) { return /^pt-PT/i.test(voice.lang || ""); });
      var male = portugal.filter(function(voice) { return /daniel|male|homem|hugo/i.test(voice.name || ""); });
      chosen = male[0] || portugal[0] || null;
    }
    if (chosen) {
      utter.voice = chosen;
      utter.lang = chosen.lang || "pt-PT";
    }
    utter.onend = done;
    utter.onerror = done;
    try { synth.speak(utter); } catch { done(); }
  }

  function hear(phrase, gen, after) {
    function done() { if (after) after(); }
    if (isLocalVoice(voiceName())) {
      fallbackVoice(phrase, done, localVoiceUri(voiceName()));
      return;
    }
    speakPhrase(phrase).then(function(audio) {
      if (talkGen.current !== gen) return;
      if (!audio) {
        pushToast(isElevenVoice(voiceName()) ? "A voz do ElevenLabs não respondeu." : "A voz não respondeu. Tenta outra vez.", true);
        done();
        return;
      }
      playAudio(audio, gen).then(done).catch(function() {
        if (talkGen.current !== gen) return;
        pushToast("Não consegui tocar a voz.", true);
        done();
      });
    }).catch(function(error) {
      if (talkGen.current !== gen) return;
      pushToast(error && error.message ? error.message : "A voz falhou.", true);
      done();
    });
  }

  function say(phrase, after) {
    var line = String(phrase || "").trim();
    if (!line) {
      if (after) after();
      return;
    }
    if (line.length > 800) line = line.slice(0, 796).trim() + ".";
    var gen = talkGen.current + 1;
    talkGen.current = gen;
    stopAudio();
    hear(line, gen, after);
  }

  function followStay() {
    if (stayRef.current) startReplyRef.current();
  }

  function setStay(on) {
    stayRef.current = !!on;
    setStayOn(!!on);
  }

  function clearIdeas() {
    ideasRef.current = { on: false, tarefas: [], notas: [] };
    setIdeasOn(false);
    setIdeaText("");
    setIdeaTasks([]);
    setIdeaNotes([]);
  }

  function showIdeas(proposal) {
    var tarefas = proposal && proposal.tarefas ? proposal.tarefas : [];
    var notas = proposal && proposal.notas ? proposal.notas : [];
    ideasRef.current.tarefas = tarefas;
    ideasRef.current.notas = notas;
    setIdeaTasks(tarefas);
    setIdeaNotes(notas);
    setIdeaText(proposal && proposal.fala ? proposal.fala : "");
  }

  function handleIdeas(said, heard) {
    var pending = (ideasRef.current.tarefas || []).length + (ideasRef.current.notas || []).length;
    var answer = pending ? ideasAnswer(said) : "";
    if (answer === "nao") {
      showIdeas(null);
      speakThenListen("Não mexo nisso. Diz outra ideia.");
      return;
    }
    if (answer) {
      var proposal = { tarefas: ideasRef.current.tarefas.slice(), notas: ideasRef.current.notas.slice() };
      phaseRef.current = "think";
      setPhase("think");
      captureVoiceState().then(function(before) {
        commitIdeas(proposal, answer).then(function(result) {
          captureVoiceState().then(function(after) {
            rememberVoiceUndo(before, after);
            showIdeas(null);
            var line = result && result.message ? result.message : "Não consegui guardar.";
            if (result && result.ok) line += " Mais alguma ideia?";
            speakThenListen(line);
          }).catch(function() { speakThenListen("Não consegui guardar. Diz outra vez."); });
        }).catch(function() { speakThenListen("Não consegui guardar. Diz outra vez."); });
      }).catch(function() { speakThenListen("Não consegui guardar. Diz outra vez."); });
      return;
    }
    if (!hasGeminiKey()) {
      setAskKey(true);
      return;
    }
    phaseRef.current = "think";
    setPhase("think");
    setText(said);
    Promise.resolve(heard).then(function(audio) {
      return interpretIdeas(said, audio);
    }).then(function(next) {
      showIdeas(next);
      speakThenListen(next.fala);
    }).catch(function(error) {
      phaseRef.current = "idle";
      setPhase("idle");
      if (error && error.code === "NO_KEY") {
        setAskKey(true);
        return;
      }
      speakThenListen("Não consegui organizar isso. Diz de outra forma.");
    });
  }

  function speakThenListen(phrase) {
    var gen = talkGen.current + 1;
    talkGen.current = gen;
    replyModeRef.current = false;
    clearTimeout(silenceRef.current);
    cleanupRec();
    stopAudio();
    phaseRef.current = "talk";
    setPhase("talk");
    setText(phrase);
    function after() {
      if (talkGen.current !== gen || phaseRef.current !== "talk") return;
      startReplyRef.current();
    }
    hear(phrase, gen, after);
  }

  function remember(user, reply) {
    memoryRef.current = pushVoiceMemory(memoryRef.current, user, reply);
  }

  function applyVoice(said, result) {
    var askText = result && result.ask ? String(result.ask).trim() : "";
    if (askText) {
      var asked = dialogueRef.current.filter(function(turn) { return turn.role === "model"; }).length;
      if (asked >= 3) {
        dialogueRef.current = [];
        phaseRef.current = "idle";
        setPhase("idle");
        setText("");
        pushToast("Não consegui perceber. Diz numa frase mais curta.", true);
        followStay();
        return;
      }
      dialogueRef.current = dialogueRef.current.concat([
        { role: "user", text: said },
        { role: "model", text: askText },
      ]).slice(-8);
      pushToast(askText, false);
      remember(said, askText);
      speakThenListen(askText);
      return;
    }
    dialogueRef.current = [];
    var line = result && result.message ? result.message : "Feito.";
    var speech = result && result.speech ? result.speech : line;
    remember(said, speech);
    phaseRef.current = "idle";
    setPhase("idle");
    setText("");
    pushToast(line, !(result && result.ok));
    if (result && result.navigate) navigate(result.navigate);
    if (result && result.ok) say(speech, followStay);
    else followStay();
  }

  function pushToast(message, bad) {
    var id = toastId.current++;
    setToasts(function(list) {
      return [{ id: id, message: message, bad: !!bad }].concat(list).slice(0, 3);
    });
    setTimeout(function() {
      setToasts(function(list) { return list.filter(function(item) { return item.id !== id; }); });
    }, 5600);
  }

  function cleanupRec() {
    var rec = recRef.current;
    recRef.current = null;
    if (!rec) return;
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
    try { rec.abort(); } catch { try { rec.stop(); } catch { /* já fechado */ } }
  }

  /** Grava o pedido em paralelo, para o Gemini ouvir o que foi dito e não só a transcrição. */
  function startCapture() {
    dropCapture();
    if (!canCapture() || !hasGeminiKey()) return;
    var token = { chunks: [], rec: null, stream: null, mime: "" };
    captureRef.current = token;
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function(stream) {
      if (captureRef.current !== token) {
        stream.getTracks().forEach(function(track) { track.stop(); });
        return;
      }
      var mime = captureMime();
      var rec;
      try {
        rec = mime ? new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 32000 }) : new MediaRecorder(stream);
      } catch {
        stream.getTracks().forEach(function(track) { track.stop(); });
        if (captureRef.current === token) captureRef.current = null;
        return;
      }
      token.stream = stream;
      token.rec = rec;
      token.mime = rec.mimeType || mime || "audio/webm";
      rec.ondataavailable = function(event) {
        if (event.data && event.data.size) token.chunks.push(event.data);
      };
      try { rec.start(250); } catch {
        stream.getTracks().forEach(function(track) { track.stop(); });
        if (captureRef.current === token) captureRef.current = null;
      }
    }).catch(function() {
      if (captureRef.current === token) captureRef.current = null;
    });
  }

  function closeCapture(token, keep) {
    return new Promise(function(resolve) {
      var settled = false;
      function settle() {
        if (settled) return;
        settled = true;
        if (token.stream) token.stream.getTracks().forEach(function(track) { track.stop(); });
        resolve(keep && token.chunks.length ? new Blob(token.chunks, { type: token.mime || "audio/webm" }) : null);
      }
      var rec = token.rec;
      if (!rec || rec.state === "inactive") {
        settle();
        return;
      }
      var timer = setTimeout(settle, 900);
      rec.onstop = function() {
        clearTimeout(timer);
        settle();
      };
      try { rec.stop(); } catch {
        clearTimeout(timer);
        settle();
      }
    });
  }

  function takeCapture() {
    var token = captureRef.current;
    captureRef.current = null;
    if (!token) return Promise.resolve(null);
    return closeCapture(token, true).then(audioFromBlob).catch(function() { return null; });
  }

  function dropCapture() {
    var token = captureRef.current;
    captureRef.current = null;
    if (token) closeCapture(token, false);
  }

  function finish(send) {
    if (phaseRef.current === "idle" && !recRef.current) return;
    replyModeRef.current = false;
    clearTimeout(silenceRef.current);
    phaseRef.current = "idle";
    retriesRef.current = 0;
    cleanupRec();
    var said = normalizeSpeech((finalRef.current || liveRef.current || "").trim()).trim();
    finalRef.current = "";
    liveRef.current = "";
    setText("");
    setPhase("idle");
    if (!send || !said) dropCapture();
    if (!send) return;
    if (!said) {
      pushToast("Não ouvi nada.", true);
      followStay();
      return;
    }
    var heard = takeCapture();
    if (voiceStopAsked(said)) {
      setStay(false);
      clearIdeas();
      say("Paro por aqui.");
      return;
    }
    if (voiceIdeasAsked(said)) {
      ideasRef.current = { on: true, tarefas: [], notas: [] };
      setIdeasOn(true);
      showIdeas(null);
      ideasRef.current.on = true;
      dialogueRef.current = [];
      speakThenListen("Estou a ouvir, Martim. Diz as ideias como te vierem.");
      return;
    }
    if (ideasRef.current.on) {
      handleIdeas(said, heard);
      return;
    }
    if (voiceKeepAsked(said)) {
      setStay(true);
      dialogueRef.current = [];
      speakThenListen("Estou aqui, Martim. Diz o próximo pedido.");
      return;
    }
    if (voiceUndoAsked(said)) {
      undoLastVoice().then(function(undone) {
        pushToast(undone.message, !undone.ok);
        say(undone.ok ? "Voltei atrás, Martim." : undone.message, followStay);
      }).catch(function() {
        pushToast("Não consegui voltar atrás.", true);
        followStay();
      });
      return;
    }
    if (!hasGeminiKey()) {
      setText(said);
      setAskKey(true);
      setPhase("idle");
      return;
    }
    phaseRef.current = "think";
    setPhase("think");
    setText(said);
    Promise.all([captureVoiceState(), heard]).then(function(ready) {
      var before = ready[0];
      var pendingQuestion = dialogueRef.current.length > 0;
      var history = pendingQuestion ? dialogueRef.current.slice() : memoryRef.current.slice();
      interpretVoice(said, history, pendingQuestion, ready[1]).then(function(result) {
        captureVoiceState().then(function(after) {
          rememberVoiceUndo(before, after);
          applyVoice(said, result);
        }).catch(function() { applyVoice(said, result); });
      }).catch(function(error) {
        phaseRef.current = "idle";
        setPhase("idle");
        if (error && error.code === "NO_KEY") {
          setAskKey(true);
          followStay();
          return;
        }
        setText("");
        pushToast(error && error.message ? error.message : "O pedido falhou.", true);
        followStay();
      });
    }).catch(function() {
      phaseRef.current = "idle";
      setPhase("idle");
      pushToast("O pedido falhou.", true);
      followStay();
    });
  }

  stopRef.current = finish;

  function armReplySilence() {
    clearTimeout(silenceRef.current);
    if (!replyModeRef.current) return;
    var heard = (liveRef.current || finalRef.current || "").trim();
    if (!heard) return;
    silenceRef.current = setTimeout(function() {
      if (!replyModeRef.current || phaseRef.current !== "listen") return;
      if (!(liveRef.current || finalRef.current || "").trim()) return;
      stopRef.current(true);
    }, 3000);
  }

  function openMic(reply) {
    var Ctor = Speech();
    if (!Ctor) return false;
    var rec = new Ctor();
    rec.lang = "pt-PT";
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = function(event) {
      var finalText = finalRef.current;
      var interim = "";
      var i;
      for (i = event.resultIndex; i < event.results.length; i++) {
        var chunk = event.results[i][0].transcript || "";
        if (event.results[i].isFinal) finalText += chunk;
        else interim += chunk;
      }
      finalRef.current = finalText;
      liveRef.current = (finalText + interim).trim();
      setText(liveRef.current);
      if (reply) armReplySilence();
    };
    rec.onerror = function(event) {
      var code = event && event.error;
      if (code === "aborted" || code === "no-speech") return;
      if (code === "not-allowed") pushToast("O browser bloqueou o microfone.", true);
      else if (code === "network") pushToast("Sem ligação para o reconhecimento de voz.", true);
      else pushToast("O microfone falhou.", true);
      stopRef.current(false);
    };
    rec.onend = function() {
      if (recRef.current !== rec) return;
      if (phaseRef.current !== "listen") return;
      var heard = (liveRef.current || finalRef.current || "").trim();
      if (heard.length >= (finalRef.current || "").trim().length) finalRef.current = heard;
      if (replyModeRef.current) {
        setTimeout(function() {
          if (phaseRef.current === "listen" && replyModeRef.current) openMic(true);
        }, 200);
        return;
      }
      setTimeout(function retry() {
        if (phaseRef.current !== "listen" || replyModeRef.current) return;
        if (openMic(false)) {
          retriesRef.current = 0;
          return;
        }
        retriesRef.current += 1;
        if (retriesRef.current > 8) {
          pushToast("O microfone parou.", true);
          stopRef.current(!!(finalRef.current || liveRef.current).trim());
          return;
        }
        setTimeout(retry, 400);
      }, 250);
    };
    recRef.current = rec;
    try {
      rec.start();
      return true;
    } catch {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      if (recRef.current === rec) recRef.current = null;
      return false;
    }
  }

  function start() {
    if (phaseRef.current === "listen" || phaseRef.current === "think") return;
    if (!Speech()) {
      pushToast("Este browser não tem reconhecimento de voz. Usa o Chrome.", true);
      return;
    }
    stopSpeaking();
    ensureAudio();
    replyModeRef.current = false;
    clearTimeout(silenceRef.current);
    cleanupRec();
    finalRef.current = "";
    liveRef.current = "";
    retriesRef.current = 0;
    setText("");
    setHelp(false);
    phaseRef.current = "listen";
    setPhase("listen");
    if (!openMic(false)) {
      phaseRef.current = "idle";
      setPhase("idle");
      pushToast("Não consegui ligar o microfone.", true);
      return;
    }
    startCapture();
  }

  function startReply() {
    if (!Speech()) {
      pushToast("Este browser não tem reconhecimento de voz. Usa o Chrome.", true);
      phaseRef.current = "idle";
      setPhase("idle");
      return;
    }
    ensureAudio();
    replyModeRef.current = true;
    clearTimeout(silenceRef.current);
    cleanupRec();
    finalRef.current = "";
    liveRef.current = "";
    retriesRef.current = 0;
    phaseRef.current = "listen";
    setPhase("listen");
    setText("");
    if (!openMic(true)) {
      replyModeRef.current = false;
      phaseRef.current = "idle";
      setPhase("idle");
      pushToast("Não consegui ligar o microfone.", true);
      return;
    }
    startCapture();
  }

  function toggle() {
    if (phaseRef.current === "think") return;
    ensureAudio();
    if (phaseRef.current === "talk") {
      stopSpeaking();
      if (dialogueRef.current.length) startReply();
      else start();
      return;
    }
    if (phaseRef.current === "listen") stopRef.current(true);
    else start();
  }

  startRef.current = start;
  startReplyRef.current = startReply;
  toggleRef.current = toggle;

  useEffect(function() {
    function onKeyDown(event) {
      if (event.key === "Escape" && (phaseRef.current === "listen" || phaseRef.current === "talk")) {
        event.preventDefault();
        event.stopPropagation();
        stopSpeaking();
        dialogueRef.current = [];
        setStay(false);
        clearIdeas();
        stopRef.current(false);
        return;
      }
      var target = event.target;
      if (target && target.closest && target.closest(".vx-key")) return;
      var next = feedVoiceCode(codeRef.current, event, Date.now());
      codeRef.current = { buf: next.buf, last: next.last };
      if (!next.consumed) return;
      event.preventDefault();
      event.stopPropagation();
      if (next.matched) {
        ensureAudio();
        toggleRef.current();
      }
    }
    window.addEventListener("keydown", onKeyDown, true);
    return function() {
      window.removeEventListener("keydown", onKeyDown, true);
      stopSpeaking();
      cleanupRec();
      dropCapture();
    };
  }, []);

  function speaking() {
    return !!(sourceRef.current || elementRef.current);
  }

  function dayEvents() {
    var cached = eventsRef.current;
    if (Date.now() - cached.at < 120000) return Promise.resolve(cached.list);
    return loadFlatEvents().then(function(list) {
      eventsRef.current = { at: Date.now(), list: list || [] };
      return eventsRef.current.list;
    });
  }

  /** Lembretes e avisos da agenda, só quando não está a ouvir, a pensar nem a falar. */
  function tick() {
    if (phaseRef.current !== "idle" || speaking()) return;
    var nowMs = Date.now();
    var due = takeDueReminders(nowMs);
    if (due.length) {
      var line = reminderLine(due, nowMs);
      pushToast(line, false);
      say(line);
      return;
    }
    if (!alertsOn()) return;
    dayEvents().then(function(list) {
      if (phaseRef.current !== "idle" || speaking()) return;
      var now = Date.now();
      var alerts = eventAlerts(list, now, loadAlerted());
      if (!alerts.length) return;
      markAlerted(alerts, now);
      var heads = alertLine(alerts);
      pushToast(heads, false);
      say(heads);
    }).catch(function() {});
  }

  tickRef.current = tick;

  useEffect(function() {
    var first = setTimeout(function() { tickRef.current(); }, 4000);
    var timer = setInterval(function() { tickRef.current(); }, 15000);
    function onCalendar() { eventsRef.current = { at: 0, list: [] }; }
    window.addEventListener("focus", onCalendar);
    return function() {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener("focus", onCalendar);
    };
  }, []);

  useEffect(function() {
    function takeLaunch() {
      var params;
      try { params = new URLSearchParams(window.location.search); } catch { return; }
      if (params.get("voz") !== "1") return;
      params.delete("voz");
      var search = params.toString();
      var next = window.location.pathname + (search ? "?" + search : "") + window.location.hash;
      window.history.replaceState(null, "", next);
      startRef.current();
    }
    function pollBridge() {
      if (document.visibilityState !== "visible") return;
      fetch(BRIDGE, { cache: "no-store", mode: "cors" }).then(function(response) {
        if (!response.ok) return null;
        return response.json();
      }).then(function(data) {
        if (!data || data.go !== "toggle") return;
        toggleRef.current();
      }).catch(function() {});
    }
    takeLaunch();
    window.addEventListener("focus", pollBridge);
    document.addEventListener("visibilitychange", pollBridge);
    var timer = setInterval(pollBridge, 1000);
    return function() {
      window.removeEventListener("focus", pollBridge);
      document.removeEventListener("visibilitychange", pollBridge);
      clearInterval(timer);
    };
  }, []);

  function onMic() {
    toggle();
  }

  function saveKey(event) {
    event.preventDefault();
    var saved = saveGeminiKey(draftKey);
    if (!saved) return;
    setAskKey(false);
    setDraftKey("");
    var pending = text.trim();
    if (!pending) {
      pushToast("Chave guardada neste browser.", false);
      return;
    }
    phaseRef.current = "think";
    setPhase("think");
    var pendingQuestion = dialogueRef.current.length > 0;
    var history = pendingQuestion ? dialogueRef.current.slice() : memoryRef.current.slice();
    interpretVoice(normalizeSpeech(pending), history, pendingQuestion).then(function(result) {
      applyVoice(pending, result);
    }).catch(function(error) {
      phaseRef.current = "idle";
      setPhase("idle");
      pushToast(error && error.message ? error.message : "O pedido falhou.", true);
    });
  }

  var groups = toolsByGroup();
  var hint = phase === "think"
    ? "A interpretar…"
    : phase === "talk"
      ? (text || "A perguntar…")
      : phase === "listen"
        ? (text || (ideasOn ? "A ouvir ideias…" : stayOn ? "A ouvir… diz o próximo" : replyModeRef.current ? "A ouvir… envio quando parares" : "A ouvir… podes pensar"))
        : "0sina";

  return createPortal(
    <div>
      <style>{CSS}</style>
      <div className="vx-toasts" aria-live="polite">
        {toasts.map(function(item) {
          return <p key={item.id} className={"vx-toast" + (item.bad ? " is-bad" : "")} role="status">{item.message}</p>;
        })}
      </div>
      <div className="vx-anchor">
        {ideasOn ? (
          <div className="vx-ideas">
            <p className="vx-ideas-k">Ideias</p>
            <p>{ideaText || "Diz o que te vai na cabeça."}</p>
            {ideaTasks.map(function(item, index) {
              return <p key={"t" + index} className="vx-idea">Tarefa · {item.titulo}</p>;
            })}
            {ideaNotes.map(function(item, index) {
              return <p key={"n" + index} className="vx-idea">Nota · {item.titulo}</p>;
            })}
            {(ideaTasks.length || ideaNotes.length) ? <p className="vx-ideas-hint">Diz sim, nas tarefas, nas notas, ou não.</p> : null}
          </div>
        ) : null}
        {help ? (
          <div className="vx-sheet" role="dialog" aria-label="Comandos de voz">
            <h2>Comandos de voz</h2>
            <p>Escreve 0sina para ligar o microfone, em maiúsculas ou minúsculas. Podes parar a meio para pensar: ele continua à escuta. Escreve 0sina outra vez para enviar. Escape cancela. Podes pedir duas ou três coisas na mesma frase. Se houver dúvida, ela pergunta antes de fazer. Pergunta o que tens hoje, numa sexta, ou esta semana: abre-se o relatório e ela explica-o. Lembra-se das últimas falas, e um pedido novo não repete o anterior. Diz «quero organizar ideias» para falares à vontade: ela sugere tarefas e notas, e só grava quando disseres que sim. «Continua a falar comigo» deixa-o à escuta sem clicar. «Pára» acaba. «Volta atrás» anula o último pedido. «Bom dia» diz-te a hora, o que vem a seguir e as tarefas de hoje. «O que tenho a seguir» diz o próximo evento. «Lembra-me daqui a 20 minutos de…» ou «lembra-me às 18h de…» avisa-te em voz alta, com o site aberto. Dez minutos antes de cada evento também avisa; «desliga os avisos» cala isso. Também responde a perguntas e dá conselhos sobre o dia. No computador, ela ouve a gravação do que disseste e não só a transcrição. A voz Séria é de Portugal e é gratuita. Enquanto fala, o microfone está fechado.</p>
            <div className="vx-voices" role="group" aria-label="Voz da IA">
              {VOICE_CHOICES.concat(elevenVoices).concat(extra).map(function(choice) {
                return (
                  <button
                    key={choice.id}
                    type="button"
                    className={pickedVoice === choice.id ? "is-on" : ""}
                    onClick={function() {
                      ensureAudio();
                      var next = saveVoiceName(choice.id);
                      setPickedVoice(next);
                      if (!isLocalVoice(next) && !isElevenVoice(next) && !hasGeminiKey()) {
                        setAskKey(true);
                        pushToast("Primeiro guarda a chave, para eu poder falar.", true);
                        return;
                      }
                      if (isElevenVoice(next) && !elevenKey()) {
                        pushToast("Cola a chave do ElevenLabs.", true);
                        return;
                      }
                      say("Olá, Martim. Esta é a voz " + choice.label.toLowerCase() + ".");
                    }}
                  >{choice.label}</button>
                );
              })}
            </div>
            <form
              className="vx-eleven"
              onSubmit={function(event) {
                event.preventDefault();
                if (elevenBusy) return;
                var typed = elevenDraft.trim();
                if (!typed && !elevenKey()) {
                  pushToast("Cola a chave do ElevenLabs.", true);
                  return;
                }
                setElevenBusy(true);
                fetchElevenVoices(typed || elevenKey()).then(function(list) {
                  setElevenDraft("");
                  setElevenVoices(list);
                  setElevenBusy(false);
                  if (!list.length) {
                    pushToast("Essa conta não tem vozes.", true);
                    return;
                  }
                  pushToast("Escolhe a voz do ElevenLabs.", false);
                }).catch(function(error) {
                  setElevenBusy(false);
                  pushToast(error && error.message ? error.message : "Não consegui ver as vozes.", true);
                });
              }}
            >
              <p className="vx-cap">ElevenLabs</p>
              <div className="vx-key">
                <input
                  type="password"
                  autoComplete="off"
                  placeholder={elevenKey() ? "Chave já guardada" : "Chave do ElevenLabs"}
                  value={elevenDraft}
                  onChange={function(event) { setElevenDraft(event.target.value); }}
                  aria-label="Chave do ElevenLabs"
                />
                <button type="submit">{elevenBusy ? "…" : "Ver vozes"}</button>
              </div>
            </form>
            <p className="vx-cap">Séria fala português de Portugal, sem instalar nada</p>
            <button
              type="button"
              className="vx-fetch"
              disabled={bringing}
              onClick={function() {
                if (bringing) return;
                if (!hasGeminiKey()) {
                  setAskKey(true);
                  pushToast("Primeiro guarda a chave.", true);
                  return;
                }
                setBringing(true);
                fetchPortugalVoices().then(function(list) {
                  setExtra(list);
                  setBringing(false);
                  pushToast("Trouxe " + list.length + " vozes de Portugal. Carrega numa para ouvir.", false);
                }).catch(function(error) {
                  setBringing(false);
                  if (error && error.code === "NO_KEY") {
                    setAskKey(true);
                    return;
                  }
                  pushToast(error && error.message ? error.message : "Não consegui ir buscar vozes.", true);
                });
              }}
            >{bringing ? "A procurar…" : "Ir buscar vozes de Portugal"}</button>
            <p>No Windows, fora do site, <a href="SinapseVoz.bat" download>descarrega o SinapseVoz</a> e abre-o uma vez. Se o Chrome avisar, confirma. A partir daí o 0sina funciona em qualquer programa.</p>
            <p>São {groups.reduce(function(n, group) { return n + group.items.length; }, 0)} comandos.</p>
            {groups.map(function(group) {
              return (
                <div key={group.name} className="vx-group">
                  <h3>{group.name}</h3>
                  {group.items.map(function(item) {
                    return <p key={item.name} className="vx-ex">«{item.example}»</p>;
                  })}
                </div>
              );
            })}
          </div>
        ) : null}
        {askKey ? (
          <form className="vx-key" onSubmit={saveKey}>
            <input
              type="password"
              autoComplete="off"
              placeholder="Chave da API Gemini"
              value={draftKey}
              onChange={function(event) { setDraftKey(event.target.value); }}
              aria-label="Chave da API Gemini"
            />
            <button type="submit">Guardar</button>
          </form>
        ) : null}
        <div className={"vx-pill" + (phase === "listen" ? " is-on" : "") + (phase === "talk" ? " is-talk" : "")}>
          <span className="vx-dot" aria-hidden="true" />
          <span className={"vx-live" + (text || phase === "listen" ? "" : " is-dim")} aria-live="polite">{hint}</span>
          <button type="button" className="vx-btn" aria-label="Lista de comandos" onClick={function() { setHelp(function(open) { return !open; }); }}>?</button>
          <button type="button" className="vx-mic" aria-label={phase === "listen" ? "Parar e enviar" : "Falar"} onClick={onMic}>●</button>
        </div>
      </div>
    </div>,
    document.body
  );
}
