import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { toolsByGroup } from "../lib/voiceCatalog";
import { hasGeminiKey, interpretVoice, saveGeminiKey } from "../lib/voiceGemini";

var CSS = [
  ".vx-anchor{position:fixed;z-index:80;left:50%;bottom:28px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:10px;width:min(440px,calc(100vw - 28px));pointer-events:none}",
  ".vx-anchor>*{pointer-events:auto}",
  "@media(max-width:719px){.vx-anchor{bottom:calc(108px + env(safe-area-inset-bottom))}}",
  ".vx-toasts{position:fixed;z-index:81;top:18px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;gap:8px;width:min(460px,calc(100vw - 28px))}",
  ".vx-toast{margin:0;padding:12px 14px;border-radius:18px;background:linear-gradient(168deg,rgba(255,255,255,.16),rgba(8,8,14,.55));border:1px solid rgba(255,255,255,.16);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 16px 40px rgba(0,0,0,.35);backdrop-filter:blur(24px) saturate(1.6);-webkit-backdrop-filter:blur(24px) saturate(1.6);color:#F4F2EF;font-family:'Manrope',sans-serif;font-size:13.5px;line-height:1.45}",
  ".vx-toast.is-bad{border-color:rgba(200,145,145,.55)}",
  ".vx-pill{display:flex;align-items:center;gap:10px;width:100%;min-height:52px;padding:8px 8px 8px 14px;border-radius:999px;background:linear-gradient(168deg,rgba(255,255,255,.18),rgba(8,8,14,.62));border:1px solid rgba(255,255,255,.18);box-shadow:inset 0 1px 0 rgba(255,255,255,.45),0 18px 50px rgba(0,0,0,.38);backdrop-filter:blur(28px) saturate(1.7);-webkit-backdrop-filter:blur(28px) saturate(1.7);color:#F4F2EF}",
  ".vx-pill.is-on{border-color:rgba(127,186,150,.7)}",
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
  ".vx-sheet p{margin:0 0 12px;color:rgba(244,242,239,.62);font-size:12.5px;line-height:1.45}",
  ".vx-group{margin:0 0 12px}",
  ".vx-group h3{margin:0 0 6px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:rgba(244,242,239,.45)}",
  ".vx-ex{margin:0 0 4px;font-size:13px;line-height:1.4}",
  ".vx-key{display:flex;gap:8px;width:100%;padding:10px;border-radius:18px;background:rgba(8,8,14,.72);border:1px solid rgba(255,255,255,.14)}",
  ".vx-key input{flex:1;min-width:0;border:none;background:transparent;color:#F4F2EF;font-family:'Manrope',sans-serif;font-size:13px;outline:none}",
  ".vx-key button{border:none;background:#F4F2EF;color:#121216;border-radius:999px;padding:8px 12px;cursor:pointer;font-family:'Manrope',sans-serif;font-size:12px}",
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
  var recRef = useRef(null);
  var finalRef = useRef("");
  var liveRef = useRef("");
  var holdingRef = useRef(false);
  var tapRef = useRef(false);
  var stopRef = useRef(function() {});
  var silenceRef = useRef(0);
  var toastId = useRef(1);
  var phaseRef = useRef("idle");
  var startRef = useRef(function() {});
  phaseRef.current = phase;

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
    clearTimeout(silenceRef.current);
    var rec = recRef.current;
    recRef.current = null;
    if (!rec) return;
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
    try { rec.abort(); } catch { recRef.current = null; }
  }

  function finish(send) {
    if (phaseRef.current === "idle" && !recRef.current) return;
    phaseRef.current = "idle";
    cleanupRec();
    holdingRef.current = false;
    tapRef.current = false;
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
    interpretVoice(said).then(function(result) {
      phaseRef.current = "idle";
      setPhase("idle");
      setText("");
      pushToast(result && result.message ? result.message : "Feito.", !(result && result.ok));
      if (result && result.navigate) navigate(result.navigate);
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

  function armSilence() {
    if (holdingRef.current) return;
    clearTimeout(silenceRef.current);
    silenceRef.current = setTimeout(function() {
      if (holdingRef.current) return;
      if (!(finalRef.current || liveRef.current).trim()) return;
      stopRef.current(true);
    }, 1600);
  }

  function start(held) {
    if (phaseRef.current === "think") return;
    var Ctor = Speech();
    if (!Ctor) {
      pushToast("Este browser não tem reconhecimento de voz. Usa o Chrome.", true);
      return;
    }
    cleanupRec();
    finalRef.current = "";
    liveRef.current = "";
    setText("");
    setHelp(false);
    phaseRef.current = "listen";
    setPhase("listen");
    holdingRef.current = !!held;
    tapRef.current = !held;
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
      armSilence();
    };
    rec.onerror = function(event) {
      var code = event && event.error;
      if (code === "aborted" || code === "no-speech") return;
      if (code === "not-allowed") pushToast("O browser bloqueou o microfone.", true);
      else pushToast("O microfone falhou.", true);
      stopRef.current(false);
    };
    rec.onend = function() {
      if (recRef.current !== rec) return;
      if (holdingRef.current || tapRef.current) {
        try { rec.start(); } catch (error) {
          if (error) stopRef.current(!!(finalRef.current || liveRef.current).trim());
        }
      }
    };
    recRef.current = rec;
    try { rec.start(); } catch (error) {
      pushToast(error && error.name === "InvalidStateError" ? "O microfone já está ativo." : "Não consegui ligar o microfone.", true);
      setPhase("idle");
    }
  }

  startRef.current = start;

  useEffect(function() {
    function onKeyDown(event) {
      if (event.code !== "Space" || !event.altKey || event.repeat || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      event.stopPropagation();
      if (phaseRef.current === "listen") {
        if (tapRef.current) stopRef.current(true);
        return;
      }
      startRef.current(true);
    }
    function onKeyUp(event) {
      if (!holdingRef.current) return;
      if (event.code !== "Space" && event.key !== "Alt" && event.code !== "AltLeft" && event.code !== "AltRight") return;
      var said = (finalRef.current || liveRef.current || "").trim();
      holdingRef.current = false;
      if (!said) {
        tapRef.current = true;
        return;
      }
      stopRef.current(true);
    }
    function onEscape(event) {
      if (event.key !== "Escape" || phaseRef.current !== "listen") return;
      stopRef.current(false);
    }
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("keydown", onEscape);
    return function() {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("keydown", onEscape);
      cleanupRec();
    };
  }, []);

  function onMicDown() {
    if (phase === "listen") {
      stopRef.current(true);
      return;
    }
    start(false);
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
    interpretVoice(pending).then(function(result) {
      phaseRef.current = "idle";
      setPhase("idle");
      setText("");
      pushToast(result && result.message ? result.message : "Feito.", !(result && result.ok));
      if (result && result.navigate) navigate(result.navigate);
    }).catch(function(error) {
      phaseRef.current = "idle";
      setPhase("idle");
      pushToast(error && error.message ? error.message : "O pedido falhou.", true);
    });
  }

  var groups = toolsByGroup();
  var hint = phase === "think"
    ? "A interpretar…"
    : phase === "listen"
      ? (text || "A ouvir…")
      : "Alt + Espaço";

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
            <p>Carrega em Alt + Espaço, fala, e larga a tecla. Um toque curto fica à escuta até parares de falar. São {groups.reduce(function(n, group) { return n + group.items.length; }, 0)} comandos.</p>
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
        <div className={"vx-pill" + (phase === "listen" ? " is-on" : "")}>
          <span className="vx-dot" aria-hidden="true" />
          <span className={"vx-live" + (text ? "" : " is-dim")} aria-live="polite">{hint}</span>
          <button type="button" className="vx-btn" aria-label="Lista de comandos" onClick={function() { setHelp(function(open) { return !open; }); }}>?</button>
          <button type="button" className="vx-mic" aria-label={phase === "listen" ? "Parar e enviar" : "Falar"} onClick={onMicDown}>●</button>
        </div>
      </div>
    </div>,
    document.body
  );
}
