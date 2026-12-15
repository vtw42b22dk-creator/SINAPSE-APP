import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { toolsByGroup } from "../lib/voiceCatalog";
import { feedVoiceCode } from "../lib/voiceCode";
import { hasGeminiKey, interpretVoice, saveGeminiKey, saveVoiceName, speakPhrase, VOICE_CHOICES, voiceName } from "../lib/voiceGemini";

var BRIDGE = "http://127.0.0.1:47321/voz?take=1";

var CSS = [
  ".vx-anchor{position:fixed;z-index:80;left:50%;bottom:28px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:10px;width:min(440px,calc(100vw - 28px));pointer-events:none}",
  ".vx-anchor>*{pointer-events:auto}",
  "@media(max-width:719px){.vx-anchor{bottom:calc(108px + env(safe-area-inset-bottom))}}",
  ".vx-toasts{position:fixed;z-index:81;top:18px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;gap:8px;width:min(460px,calc(100vw - 28px))}",
  ".vx-toast{margin:0;padding:12px 14px;border-radius:18px;background:linear-gradient(168deg,rgba(255,255,255,.16),rgba(8,8,14,.55));border:1px solid rgba(255,255,255,.16);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 16px 40px rgba(0,0,0,.35);backdrop-filter:blur(24px) saturate(1.6);-webkit-backdrop-filter:blur(24px) saturate(1.6);color:#F4F2EF;font-family:'Manrope',sans-serif;font-size:13.5px;line-height:1.45}",
  ".vx-toast.is-bad{border-color:rgba(200,145,145,.55)}",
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
  var talkGen = useRef(0);
  var replyModeRef = useRef(false);
  var silenceRef = useRef(0);
  var audioCtxRef = useRef(null);
  var sourceRef = useRef(null);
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

  function playAudio(audio, gen) {
    var ctx = ensureAudio();
    if (!ctx || !audio || !audio.bytes) return Promise.reject(new Error("sem áudio"));
    var bytes = audio.bytes;
    var mime = String(audio.mime || "").toLowerCase();
    var wav = mime.indexOf("wav") >= 0 || (bytes[0] === 82 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 70)
      ? bytes
      : pcmToWav(bytes, 24000);
    var copy = wav.buffer.slice(wav.byteOffset, wav.byteOffset + wav.byteLength);
    var ready = ctx.state === "suspended" ? ctx.resume() : Promise.resolve();
    return ready.then(function() {
      return ctx.decodeAudioData(copy);
    }).then(function(buffer) {
      if (talkGen.current !== gen) return;
      var source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = 1.18;
      source.connect(ctx.destination);
      sourceRef.current = source;
      return new Promise(function(resolve) {
        source.onended = function() { resolve(); };
        try { source.start(0); } catch { resolve(); }
      });
    });
  }

  function fallbackVoice(phrase, done) {
    var synth = window.speechSynthesis;
    if (!synth || !window.SpeechSynthesisUtterance) {
      done();
      return;
    }
    try { synth.cancel(); } catch { /* já parado */ }
    var utter = new SpeechSynthesisUtterance(phrase);
    utter.lang = "pt-PT";
    utter.rate = 1.12;
    var voices = [];
    try { voices = synth.getVoices() || []; } catch { /* sem vozes */ }
    var portugal = voices.filter(function(voice) { return /^pt-PT/i.test(voice.lang || ""); });
    var male = portugal.filter(function(voice) { return /daniel|male|homem|hugo/i.test(voice.name || ""); });
    if (male[0]) utter.voice = male[0];
    else if (portugal[0]) utter.voice = portugal[0];
    utter.pitch = 0.96;
    utter.onend = done;
    utter.onerror = done;
    try { synth.speak(utter); } catch { done(); }
  }

  function say(phrase) {
    var line = String(phrase || "").trim();
    if (!line) return;
    if (line.length > 180) line = line.slice(0, 176).trim() + ".";
    var gen = talkGen.current + 1;
    talkGen.current = gen;
    stopAudio();
    speakPhrase(line).then(function(audio) {
      if (talkGen.current !== gen) return;
      if (!audio) {
        fallbackVoice(line, function() {});
        return;
      }
      playAudio(audio, gen).catch(function() {
        if (talkGen.current === gen) fallbackVoice(line, function() {});
      });
    }).catch(function() {
      if (talkGen.current === gen) fallbackVoice(line, function() {});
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
    speakPhrase(phrase).then(function(audio) {
      if (talkGen.current !== gen || phaseRef.current !== "talk") return;
      if (!audio) {
        fallbackVoice(phrase, after);
        return;
      }
      playAudio(audio, gen).then(after).catch(function() { fallbackVoice(phrase, after); });
    }).catch(function() {
      if (talkGen.current !== gen || phaseRef.current !== "talk") return;
      fallbackVoice(phrase, after);
    });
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
        return;
      }
      dialogueRef.current = dialogueRef.current.concat([
        { role: "user", text: said },
        { role: "model", text: askText },
      ]).slice(-8);
      pushToast(askText, false);
      speakThenListen(askText);
      return;
    }
    dialogueRef.current = [];
    phaseRef.current = "idle";
    setPhase("idle");
    setText("");
    var line = result && result.message ? result.message : "Feito.";
    pushToast(line, !(result && result.ok));
    if (result && result.navigate) navigate(result.navigate);
    if (result && result.ok) say(line);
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

  function finish(send) {
    if (phaseRef.current === "idle" && !recRef.current) return;
    replyModeRef.current = false;
    clearTimeout(silenceRef.current);
    phaseRef.current = "idle";
    retriesRef.current = 0;
    cleanupRec();
    var said = (finalRef.current || liveRef.current || "").trim();
    finalRef.current = "";
    liveRef.current = "";
    setText("");
    setPhase("idle");
    if (!send) return;
    if (!said) {
      pushToast("Não ouvi nada.", true);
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
    interpretVoice(said, dialogueRef.current.slice()).then(function(result) {
      applyVoice(said, result);
    }).catch(function(error) {
      phaseRef.current = "idle";
      setPhase("idle");
      if (error && error.code === "NO_KEY") {
        setAskKey(true);
        return;
      }
      setText("");
      pushToast(error && error.message ? error.message : "O pedido falhou.", true);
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
    }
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
    }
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
    var synth = window.speechSynthesis;
    function warmVoices() { try { synth.getVoices(); } catch { /* sem vozes ainda */ } }
    if (synth) {
      warmVoices();
      synth.addEventListener("voiceschanged", warmVoices);
    }
    return function() {
      window.removeEventListener("keydown", onKeyDown, true);
      if (synth) synth.removeEventListener("voiceschanged", warmVoices);
      stopSpeaking();
      cleanupRec();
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
    interpretVoice(pending, dialogueRef.current.slice()).then(function(result) {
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
        ? (text || (replyModeRef.current ? "A ouvir… envio quando parares" : "A ouvir… podes pensar"))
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
        {help ? (
          <div className="vx-sheet" role="dialog" aria-label="Comandos de voz">
            <h2>Comandos de voz</h2>
            <p>Escreve 0sina para ligar o microfone, em maiúsculas ou minúsculas. Podes parar a meio para pensar: ele continua à escuta. Escreve 0sina outra vez para enviar. Escape cancela. A voz escolhe-se aqui: carrega numa e ouve. Fica guardada neste browser. Se o pedido não estiver claro, ela pergunta em voz alta. Enquanto fala, o microfone está fechado. Na resposta podes fazer pausas: a frase só segue quando paras de falar por uns instantes.</p>
            <div className="vx-voices" role="group" aria-label="Voz da IA">
              {VOICE_CHOICES.map(function(choice) {
                return (
                  <button
                    key={choice.id}
                    type="button"
                    className={pickedVoice === choice.id ? "is-on" : ""}
                    onClick={function() {
                      ensureAudio();
                      var next = saveVoiceName(choice.id);
                      setPickedVoice(next);
                      if (!hasGeminiKey()) {
                        setAskKey(true);
                        pushToast("Primeiro guarda a chave, para eu poder falar.", true);
                        return;
                      }
                      say("Olá, Martim. Esta é a voz " + choice.label.toLowerCase() + ".");
                    }}
                  >{choice.label}</button>
                );
              })}
            </div>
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
