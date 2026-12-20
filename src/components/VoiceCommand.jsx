import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { toolsByGroup } from "../lib/voiceCatalog";
import { feedVoiceCode, typingInField } from "../lib/voiceCode";
import { audioFromBlob, elevenKey, extraVoices, fetchElevenVoices, fetchPortugalVoices, hasGeminiKey, interpretPlan, interpretVoice, isElevenVoice, isLocalVoice, localVoiceUri, savedElevenVoice, saveGeminiKey, saveVoiceName, speakPhrase, VOICE_CHOICES, voiceName } from "../lib/voiceGemini";
import { lisbonNow, normalizeSpeech, organizeSetupCalls, planWordFix, pushVoiceMemory, splitSpeech, voiceKeepAsked, voiceOrganizeDump, voicePlanAsked, voiceStopAsked, voiceUndoAsked, wakeSplit, wordFixes } from "../lib/voiceMatch";
import { commitPlan, executeVoiceCalls, forgetLearnedWord, learnLearnedWord, loadFlatEvents } from "../lib/voiceExecute";
import { countLine, PLAN_LABEL, planAnswer, planMeta } from "../lib/voicePlan";
import { alertLine, alertsOn, eventAlerts, loadAlerted, markAlerted, reminderLine, takeDueReminders } from "../lib/voiceDay";
import { loadWords, saveVoiceSpeed, setWakeOn, SPEED_MAX, SPEED_MIN, SPEED_STEP, speedLabel, voiceSpeed, wakeOn, wakeSupported } from "../lib/voicePrefs";
import { captureVoiceState, rememberVoiceUndo, undoLastVoice } from "../lib/voiceUndo";
import { vaultReady } from "../lib/keyVault";
import { askSiteChange, askSiteUndo, cancelSite, confirmSite, githubToken, onSiteJob, siteJob } from "../lib/siteEdit";
import { siteAnswer } from "../lib/siteChanges";
import SiteEditCard from "./SiteEditCard";
import VoiceBars from "./VoiceBars";

var BRIDGE = "http://127.0.0.1:47321/voz?take=1";
var ROLL_MS = 30000;
var WAKE_WAIT_MS = 8000;
var WAKE_PRE_MS = 3000;
var WAKE_RING_MAX = 16;
var PLAN_OFF = { on: false, items: [], fala: "", busy: false };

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
  "@media(max-width:1099px){.vx-anchor{bottom:calc(108px + env(safe-area-inset-bottom))}}",
  ".vx-toasts{position:fixed;z-index:81;top:18px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;gap:8px;width:min(460px,calc(100vw - 28px))}",
  ".vx-toast{margin:0;padding:12px 14px;border-radius:18px;background:linear-gradient(168deg,rgba(255,255,255,.16),rgba(8,8,14,.55));border:1px solid rgba(255,255,255,.16);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 16px 40px rgba(0,0,0,.35);backdrop-filter:blur(24px) saturate(1.6);-webkit-backdrop-filter:blur(24px) saturate(1.6);color:#F4F2EF;font-family:'Manrope',sans-serif;font-size:13.5px;line-height:1.45}",
  ".vx-toast.is-bad{border-color:rgba(200,145,145,.55)}",
  ".vx-plan{width:100%;max-height:min(58vh,480px);overflow:auto;padding:14px 14px 12px;border-radius:22px;background:linear-gradient(168deg,rgba(255,255,255,.16),rgba(8,8,14,.7));border:1px solid rgba(255,255,255,.16);box-shadow:0 16px 40px rgba(0,0,0,.35);backdrop-filter:blur(24px) saturate(1.6);-webkit-backdrop-filter:blur(24px) saturate(1.6);color:#F4F2EF;font-family:'Manrope',sans-serif}",
  ".vx-plan-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:0 2px 6px}",
  ".vx-plan-k{margin:0;font-size:10px;letter-spacing:1.6px;text-transform:uppercase;color:#A89F92}",
  ".vx-plan-n{font-size:11px;color:#A89F92;font-variant-numeric:tabular-nums}",
  ".vx-plan-say{margin:0 2px 10px;font-size:13.5px;line-height:1.45;color:#EDE8DF}",
  ".vx-plan-list{list-style:none;margin:0 0 10px;padding:0;display:flex;flex-direction:column;gap:6px}",
  ".vx-plan-item{display:flex;align-items:flex-start;gap:10px;padding:9px 10px;border-radius:16px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);cursor:pointer;transition:opacity .15s,background .15s}",
  ".vx-plan-item:hover{background:rgba(255,255,255,.09)}",
  ".vx-plan-item.is-off{opacity:.42}",
  ".vx-plan-item.is-off .vx-plan-t{text-decoration:line-through}",
  ".vx-plan-box{width:18px;height:18px;margin-top:1px;border-radius:6px;border:1.5px solid rgba(244,242,239,.45);flex:0 0 auto;display:flex;align-items:center;justify-content:center;font-size:11px;color:#121216}",
  ".vx-plan-item.is-on .vx-plan-box{background:#7FBA96;border-color:#7FBA96}",
  ".vx-plan-body{flex:1;min-width:0}",
  ".vx-plan-top{display:flex;align-items:center;gap:7px;flex-wrap:wrap}",
  ".vx-plan-num{font-size:11px;color:#A89F92;font-variant-numeric:tabular-nums}",
  ".vx-chip{font-size:10px;letter-spacing:.06em;text-transform:uppercase;padding:2px 7px;border-radius:999px;background:rgba(255,255,255,.1);color:#EDE8DF}",
  ".vx-chip.k-tarefa{background:rgba(123,163,184,.28)}",
  ".vx-chip.k-mensagem{background:rgba(127,186,150,.3)}",
  ".vx-chip.k-lembrete{background:rgba(214,178,110,.3)}",
  ".vx-chip.k-evento{background:rgba(176,140,200,.3)}",
  ".vx-chip.k-nota{background:rgba(200,150,140,.3)}",
  ".vx-plan-t{font-size:13.5px;line-height:1.35;color:#F4F2EF}",
  ".vx-plan-meta{display:block;margin-top:3px;font-size:11.5px;color:#A89F92;line-height:1.35}",
  ".vx-plan-fix{display:block;margin-top:3px;font-size:11px;color:#7FBA96}",
  ".vx-plan-empty{margin:0 2px 10px;font-size:12.5px;color:#A89F92}",
  ".vx-plan-acts{display:flex;gap:8px;align-items:center}",
  ".vx-plan-go{flex:1;border:none;border-radius:999px;padding:10px 14px;background:#7FBA96;color:#121216;font-family:'Manrope',sans-serif;font-size:13px;font-weight:600;cursor:pointer}",
  ".vx-plan-go:disabled{opacity:.45;cursor:default}",
  ".vx-plan-no{border:1px solid rgba(255,255,255,.16);border-radius:999px;padding:10px 14px;background:transparent;color:#F4F2EF;font-family:'Manrope',sans-serif;font-size:13px;cursor:pointer}",
  ".vx-plan-hint{margin:8px 2px 0;font-size:11.5px;color:#A89F92;line-height:1.4}",
  ".vx-wave{flex:1;min-width:0;height:28px;display:block}",
  ".vx-words{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}",
  ".vx-word{display:inline-flex;align-items:center;gap:6px;padding:5px 6px 5px 10px;border-radius:999px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);font-size:12.5px}",
  ".vx-word button{appearance:none;border:none;background:rgba(255,255,255,.1);color:#F4F2EF;width:20px;height:20px;border-radius:50%;cursor:pointer;font-size:12px;line-height:20px;padding:0}",
  ".vx-word button:hover{background:rgba(200,145,145,.45)}",
  ".vx-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}",
  ".vx-pill{display:flex;align-items:center;gap:10px;width:100%;min-height:52px;padding:8px 8px 8px 14px;border-radius:999px;background:linear-gradient(168deg,rgba(255,255,255,.18),rgba(8,8,14,.62));border:1px solid rgba(255,255,255,.18);box-shadow:inset 0 1px 0 rgba(255,255,255,.45),0 18px 50px rgba(0,0,0,.38);backdrop-filter:blur(28px) saturate(1.7);-webkit-backdrop-filter:blur(28px) saturate(1.7);color:#F4F2EF}",
  ".vx-pill.is-on,.vx-pill.is-talk{border-color:rgba(127,186,150,.7)}",
  ".vx-pill.is-talk{border-radius:22px}",
  ".vx-pill.is-talk .vx-live{white-space:normal}",
  ".vx-dot{width:8px;height:8px;border-radius:50%;background:#7FBA96;box-shadow:0 0 0 0 rgba(127,186,150,.7);flex:0 0 auto}",
  ".vx-pill.is-on .vx-dot{animation:vxPulse 1.4s ease-out infinite}",
  "@keyframes vxPulse{70%{box-shadow:0 0 0 8px rgba(127,186,150,0)}100%{box-shadow:0 0 0 0 rgba(127,186,150,0)}}",
  ".vx-pill.is-wake .vx-dot{animation:vxBreath 2.6s ease-in-out infinite}",
  "@keyframes vxBreath{50%{opacity:.3}}",
  ".vx-live{flex:1;min-width:0;font-family:'Manrope',sans-serif;font-size:13.5px;line-height:1.35;color:#F4F2EF;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
  ".vx-live.is-dim{color:rgba(244,242,239,.55)}",
  ".vx-btn{appearance:none;border:none;background:rgba(255,255,255,.08);color:#F4F2EF;width:36px;height:36px;border-radius:50%;cursor:pointer;font-family:'Manrope',sans-serif;font-size:13px;flex:0 0 auto}",
  ".vx-btn:hover{background:rgba(255,255,255,.16)}",
  ".vx-mic{width:40px;height:40px;border-radius:50%;border:none;cursor:pointer;background:#F4F2EF;color:#121216;font-size:16px;flex:0 0 auto}",
  ".vx-idle-mic{width:44px;height:44px;border-radius:50%;border:1px solid rgba(255,255,255,.22);cursor:pointer;background:linear-gradient(168deg,rgba(255,255,255,.2),rgba(8,8,14,.7));color:#F4F2EF;font-size:15px;box-shadow:inset 0 1px 0 rgba(255,255,255,.4),0 12px 28px rgba(0,0,0,.38);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);opacity:.82}",
  ".vx-idle-mic:hover{opacity:1}",
  ".vx-pill.is-on .vx-mic{background:#7FBA96}",
  ".vx-sheet{width:100%;max-height:min(62vh,520px);overflow:auto;padding:16px 16px 8px;border-radius:22px;background:linear-gradient(168deg,rgba(255,255,255,.14),rgba(8,8,14,.72));border:1px solid rgba(255,255,255,.14);box-shadow:0 18px 50px rgba(0,0,0,.4);backdrop-filter:blur(28px);color:#F4F2EF;font-family:'Manrope',sans-serif}",
  ".vx-sheet h2{margin:0 0 6px;font-family:'Syne',sans-serif;font-size:18px;font-weight:650}",
  ".vx-sheet p{margin:0 0 12px;color:rgba(244,242,239,.72);font-size:12.5px;line-height:1.45}",
  ".vx-sheet a{color:#F4F2EF}",
  ".vx-group{margin:0 0 12px}",
  ".vx-group h3{margin:0 0 6px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:rgba(244,242,239,.45)}",
  ".vx-ex{margin:0 0 4px;font-size:13px;line-height:1.4}",
  ".vx-key{display:flex;gap:8px;width:100%;padding:10px;border-radius:18px;background:rgba(8,8,14,.72);border:1px solid rgba(255,255,255,.14)}",
  ".vx-heard{display:flex;align-items:center;gap:8px;width:100%;box-sizing:border-box;padding:8px 8px 8px 14px;border-radius:18px;background:rgba(8,8,14,.72);border:1px solid rgba(255,255,255,.14);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);color:#F4F2EF;font-family:'Manrope',sans-serif;font-size:12.5px}",
  ".vx-heard-k{flex-shrink:0;font-size:10px;letter-spacing:1.6px;text-transform:uppercase;color:rgba(255,255,255,.45)}",
  ".vx-heard-t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:rgba(255,255,255,.82)}",
  ".vx-heard-go{flex-shrink:0;border:none;background:rgba(127,186,150,.22);color:#CFE8D8;border-radius:999px;padding:6px 11px;cursor:pointer;font-family:inherit;font-size:12px}",
  ".vx-heard-go:hover{background:rgba(127,186,150,.36)}",
  ".vx-heard-x{flex-shrink:0;border:none;background:transparent;color:rgba(255,255,255,.5);width:24px;height:24px;border-radius:50%;cursor:pointer;font-size:15px;line-height:24px;padding:0}",
  ".vx-fix{flex-direction:column;align-items:stretch;box-sizing:border-box}",
  ".vx-fix-k{margin:0 2px;font-size:11.5px;color:rgba(255,255,255,.55);font-family:'Manrope',sans-serif}",
  ".vx-fix input{padding:9px 10px;border-radius:12px;background:rgba(255,255,255,.08)}",
  ".vx-fix-acts{display:flex;flex-wrap:wrap;gap:6px}",
  ".vx-key button.vx-fix-soft{background:rgba(255,255,255,.1);color:#F4F2EF}",
  ".vx-addword{align-items:center;box-sizing:border-box;margin:0 0 12px}",
  ".vx-addword input{padding:6px 8px;border-radius:10px;background:rgba(255,255,255,.07)}",
  ".vx-addword span{color:rgba(255,255,255,.4);font-size:12px}",
  ".vx-siteask{box-sizing:border-box;margin:0 0 6px}",
  ".vx-siteask input{padding:6px 8px;border-radius:10px;background:rgba(255,255,255,.07)}",
  ".vx-site-note{font-size:12px;color:rgba(255,255,255,.55)}",
  ".vx-linkbtn{border:none;background:none;padding:0;color:#CFE8D8;font:inherit;text-decoration:underline;cursor:pointer}",
  ".vx-key input{flex:1;min-width:0;border:none;background:transparent;color:#F4F2EF;font-family:'Manrope',sans-serif;font-size:13px;outline:none}",
  ".vx-key button{border:none;background:#F4F2EF;color:#121216;border-radius:999px;padding:8px 12px;cursor:pointer;font-family:'Manrope',sans-serif;font-size:12px}",
  ".vx-voices{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}",
  ".vx-voices button{border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:#F4F2EF;border-radius:999px;padding:7px 11px;cursor:pointer;font-family:'Manrope',sans-serif;font-size:12.5px}",
  ".vx-voices button.is-on{background:#F4F2EF;color:#121216;border-color:#F4F2EF}",
  ".vx-cap{margin:8px 0 6px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:rgba(244,242,239,.45)}",
  ".vx-fetch{border:1px solid rgba(255,255,255,.16);background:transparent;color:#F4F2EF;border-radius:999px;padding:7px 12px;cursor:pointer;font-family:'Manrope',sans-serif;font-size:12.5px;margin:0 0 12px}",
  ".vx-eleven{display:flex;flex-direction:column;gap:8px;margin:0 0 12px}",
  ".vx-set{display:flex;align-items:center;gap:12px;margin:0 0 12px}",
  ".vx-set .vx-cap{margin:0;flex:0 0 auto}",
  ".vx-range{flex:1;min-width:0;accent-color:#7FBA96;cursor:pointer}",
  ".vx-val{flex:0 0 auto;min-width:44px;text-align:right;font-size:12.5px;font-variant-numeric:tabular-nums}",
  ".vx-switch{margin-left:auto;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:#F4F2EF;border-radius:999px;padding:7px 12px;cursor:pointer;font-family:'Manrope',sans-serif;font-size:12.5px}",
  ".vx-switch.is-on{background:#7FBA96;border-color:#7FBA96;color:#121216}",
  ".vx-switch:disabled{cursor:default;opacity:.6}",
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
  var planRef = useRef(PLAN_OFF);
  var planS = useState(PLAN_OFF);
  var plan = planS[0], setPlan = planS[1];
  var meterRef = useRef({ analyser: null, source: null, data: null, bumpAt: 0, bump: 0 });
  var levelRef = useRef(function() { return 0; });
  var learnedS = useState(loadWords);
  var learned = learnedS[0], setLearned = learnedS[1];
  var heardS = useState(null);
  var heardBar = heardS[0], setHeardBar = heardS[1];
  var fixS = useState(null);
  var fix = fixS[0], setFix = fixS[1];
  var heardTimer = useRef(0);
  var fixOpenRef = useRef(false);
  fixOpenRef.current = fix != null;
  var wordS = useState({ ouvido: "", certo: "" });
  var wordDraft = wordS[0], setWordDraft = wordS[1];
  var siteDraftS = useState("");
  var siteDraft = siteDraftS[0], setSiteDraft = siteDraftS[1];
  var siteLineRef = useRef(null);
  var silenceRef = useRef(0);
  var audioCtxRef = useRef(null);
  var sourceRef = useRef(null);
  var elementRef = useRef(null);
  var captureRef = useRef(null);
  var tickRef = useRef(function() {});
  var eventsRef = useRef({ at: 0, list: [] });
  var talkingRef = useRef(0);
  var speedS = useState(voiceSpeed);
  var speed = speedS[0], setSpeed = speedS[1];
  var sampleRef = useRef(0);
  var wakeS = useState(wakeOn);
  var wake = wakeS[0], setWake = wakeS[1];
  var wakeRef = useRef(null);
  var wakeCapRef = useRef(null);
  var wakeMetaRef = useRef({ fails: 0, retryAt: 0, blocked: false, warned: false });
  var syncWakeRef = useRef(function() {});
  var quickRef = useRef(false);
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
    talkingRef.current = 0;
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
    var rate = voiceSpeed();
    var element = new Audio();
    element.preservesPitch = true;
    element.mozPreservesPitch = true;
    element.webkitPreservesPitch = true;
    element.defaultPlaybackRate = rate;
    element.playbackRate = rate;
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
          element.playbackRate = rate;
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
    utter.rate = voiceSpeed();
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
    function done() {
      if (talkingRef.current === gen) talkingRef.current = 0;
      if (after) after();
    }
    talkingRef.current = gen;
    stopWake();
    if (isLocalVoice(voiceName())) {
      fallbackVoice(phrase, done, localVoiceUri(voiceName()));
      return;
    }
    var parts = splitSpeech(phrase);
    var jobs = parts.map(function(part) {
      return speakPhrase(part).catch(function(error) { return { error: error }; });
    });

    function next(index) {
      if (talkGen.current !== gen) return;
      if (index >= jobs.length) {
        done();
        return;
      }
      jobs[index].then(function(audio) {
        if (talkGen.current !== gen) return;
        if (!audio || audio.error) {
          if (index > 0) {
            rescue(index);
            return;
          }
          var error = audio && audio.error;
          pushToast(error && error.message ? error.message : isElevenVoice(voiceName()) ? "A voz do ElevenLabs não respondeu." : "A voz não respondeu. Tenta outra vez.", true);
          done();
          return;
        }
        playAudio(audio, gen).then(function() { next(index + 1); }).catch(function() {
          if (talkGen.current !== gen) return;
          pushToast("Não consegui tocar a voz.", true);
          done();
        });
      });
    }

    function rescue(index) {
      speakPhrase(parts[index]).catch(function() { return null; }).then(function(audio) {
        if (talkGen.current !== gen) return;
        if (audio && audio.bytes) {
          playAudio(audio, gen).then(function() { next(index + 1); }).catch(function() { next(index + 1); });
          return;
        }
        fallbackVoice(parts[index], function() { next(index + 1); });
      });
    }

    next(0);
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

  function showPlan(next) {
    planRef.current = next;
    setPlan(next);
  }

  function clearPlan() {
    showPlan(PLAN_OFF);
  }

  function openPlan(items, fala) {
    showPlan({ on: true, items: items || [], fala: fala || "", busy: false });
  }

  function planCounts(items) {
    var counts = {};
    (items || []).forEach(function(item) {
      if (item.on !== false) counts[item.tipo] = (counts[item.tipo] || 0) + 1;
    });
    return counts;
  }

  function togglePlanItem(key) {
    var current = planRef.current;
    if (!current.on || current.busy) return;
    showPlan(Object.assign({}, current, {
      items: current.items.map(function(item) {
        return item.key === key ? Object.assign({}, item, { on: item.on === false }) : item;
      }),
    }));
  }

  function planFailed(line) {
    var current = planRef.current;
    if (current.on) showPlan(Object.assign({}, current, { busy: false }));
    speakThenListen(line);
  }

  /** Grava o que está marcado no menu, de uma vez, e fica pronto a anular com «volta atrás». */
  function commitPlanNow() {
    var current = planRef.current;
    if (!current.on || current.busy) return;
    var picked = current.items.filter(function(item) { return item.on !== false; });
    if (!picked.length) {
      speakThenListen(current.items.length ? "Não tens nada marcado. Diz o que meto, ou «cancela»." : "Ainda não tenho nada. Diz o que tens para hoje.");
      return;
    }
    stopSpeaking();
    cleanupRec();
    dropCapture();
    showPlan(Object.assign({}, current, { busy: true }));
    phaseRef.current = "think";
    setPhase("think");
    setText("");
    captureVoiceState().then(function(before) {
      return commitPlan(picked).then(function(result) {
        return captureVoiceState().then(function(after) {
          rememberVoiceUndo(before, after);
          return result;
        }).catch(function() { return result; });
      });
    }).then(function(result) {
      clearPlan();
      dialogueRef.current = [];
      phaseRef.current = "idle";
      setPhase("idle");
      var line = result && result.message ? result.message : "Feito.";
      pushToast(line, !(result && result.ok));
      remember("organizar o dia", line);
      say(result && result.ok ? line + " Se algo ficou mal, diz «volta atrás»." : line, followStay);
    }).catch(function() {
      phaseRef.current = "idle";
      setPhase("idle");
      planFailed("Não consegui criar. Tenta outra vez, ou diz «cancela».");
    });
  }

  function beginOrganize(said, heard) {
    var setup = organizeSetupCalls(said);
    function open() {
      openPlan([], "");
      dialogueRef.current = [];
      handlePlan(said, heard);
    }
    if (!setup.length) {
      open();
      return;
    }
    phaseRef.current = "think";
    setPhase("think");
    setText(said);
    captureVoiceState().then(function(before) {
      return executeVoiceCalls(setup).then(function(result) {
        return captureVoiceState().then(function(after) {
          rememberVoiceUndo(before, after);
          return result;
        }).catch(function() { return result; });
      });
    }).then(function(result) {
      if (result && result.message) pushToast(result.message, !result.ok);
      open();
    }).catch(function() {
      pushToast("Não consegui fazer o que pediste antes de organizar.", true);
      open();
    });
  }

  function handlePlan(said, heard) {
    var current = planRef.current.items || [];
    var answer = planAnswer(said, current.length);
    if (answer && answer.action === "nao") {
      clearPlan();
      say("Está bem, não crio nada.", followStay);
      return;
    }
    if (answer && answer.action === "sim") {
      commitPlanNow();
      return;
    }
    if (answer && answer.action === "only") {
      var kept = current.map(function(item) { return Object.assign({}, item, { on: answer.kinds.indexOf(item.tipo) >= 0 }); });
      if (!kept.some(function(item) { return item.on; })) {
        speakThenListen("Não há nada desse tipo no plano. Diz outra vez.");
        return;
      }
      showPlan(Object.assign({}, planRef.current, { items: kept }));
      commitPlanNow();
      return;
    }
    if (answer && answer.action === "drop") {
      var rest = current.filter(function(item, index) { return index !== answer.index; });
      var left = countLine(planCounts(rest));
      var fala = left ? "Tirei. Ficam " + left + ". Meto?" : "Tirei. Não sobra nada: diz mais coisas, ou «cancela».";
      showPlan(Object.assign({}, planRef.current, { items: rest, fala: fala }));
      speakThenListen(fala);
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
      return interpretPlan(said, audio, current);
    }).then(function(next) {
      if (!planRef.current.on) {
        phaseRef.current = "idle";
        setPhase("idle");
        return;
      }
      openPlan(next.itens, next.fala);
      speakThenListen(next.fala);
    }).catch(function(error) {
      phaseRef.current = "idle";
      setPhase("idle");
      if (error && error.code === "NO_KEY") {
        setAskKey(true);
        return;
      }
      speakThenListen("Não consegui organizar isso. Diz outra vez.");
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
    if (result && result.plan) {
      dialogueRef.current = [];
      openPlan(result.plan.itens, result.plan.fala);
      remember(said, result.plan.fala);
      speakThenListen(result.plan.fala);
      return;
    }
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

  /** Mostra o que foi ouvido, para o Martim poder corrigir uma palavra e a Sina a guardar. */
  function showHeard(said, result, undoable) {
    clearTimeout(heardTimer.current);
    if (!said || planWordFix(said) || (result && (result.plan || result.ask))) {
      setHeardBar(null);
      return;
    }
    setHeardBar({ said: said, undoable: !!undoable, ok: !!(result && result.ok) });
    heardTimer.current = setTimeout(function() {
      if (!fixOpenRef.current) setHeardBar(null);
    }, 25000);
  }

  function closeHeard() {
    clearTimeout(heardTimer.current);
    setFix(null);
    setHeardBar(null);
  }

  function learnPairs(pairs) {
    var saved = pairs.map(function(pair) { return learnLearnedWord(pair.ouvido, pair.certo); }).filter(Boolean);
    setLearned(loadWords());
    return saved;
  }

  function saveFix(redo) {
    var item = heardBar;
    var fixed = String(fix || "").replace(/\s+/g, " ").trim();
    if (!item || !fixed) return;
    var saved = learnPairs(wordFixes(item.said, fixed));
    closeHeard();
    var line = saved.length
      ? "Fica guardado: " + saved.map(function(entry) { return "«" + entry.ouvido + "» → «" + entry.certo + "»"; }).join(", ") + "."
      : "Não vi nenhuma palavra trocada.";
    if (!redo) {
      pushToast(line, !saved.length);
      return;
    }
    pushToast(line + " Vou refazer o pedido.", false);
    stopSpeaking();
    var undo = item.undoable && item.ok ? undoLastVoice().catch(function() { return null; }) : Promise.resolve(null);
    undo.then(function() { runRequest(normalizeSpeech(fixed), Promise.resolve(null)); });
  }

  /** «sim» ou «não» enquanto o cartão do site espera confirmação. */
  function answerSite(said) {
    var pending = siteJob();
    if (!pending || (pending.stage !== "confirmar" && pending.stage !== "rever")) return false;
    var answer = siteAnswer(said);
    if (!answer) return false;
    dialogueRef.current = [];
    var step = answer === "yes" ? confirmSite : cancelSite;
    step().then(function(line) {
      var text = line || (answer === "yes" ? "Feito." : "Está bem.");
      pushToast(text, false);
      say(text, followStay);
    }).catch(function(error) {
      pushToast(error && error.message ? error.message : "Não consegui.", true);
      followStay();
    });
    return true;
  }

  siteLineRef.current = function(next, line) {
    if (!line) return;
    var bad = !!next && next.stage === "falhou";
    pushToast(line, bad);
    if (phaseRef.current !== "idle") return;
    if (next && next.stage === "rever") speakThenListen(line);
    else say(line);
  };

  function siteCardLine(line, bad) {
    pushToast(line, bad);
    if (!bad) say(line);
  }

  function askSite(event) {
    event.preventDefault();
    var result = askSiteChange(siteDraft);
    pushToast(result.message, !result.ok);
    if (result.ok) {
      setSiteDraft("");
      setHelp(false);
    }
  }

  function undoSite() {
    askSiteUndo().then(function(result) {
      pushToast(result.message, !result.ok);
      if (result.ok) setHelp(false);
    }).catch(function(error) {
      pushToast(error && error.message ? error.message : "Não consegui ver o histórico do site.", true);
    });
  }

  function addWord(event) {
    event.preventDefault();
    var saved = learnPairs([{ ouvido: wordDraft.ouvido, certo: wordDraft.certo }]);
    if (!saved.length) {
      pushToast("Escreve o que ele ouve e o que querias dizer.", true);
      return;
    }
    setWordDraft({ ouvido: "", certo: "" });
    pushToast("Fica guardado: «" + saved[0].ouvido + "» → «" + saved[0].certo + "».", false);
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

  function openStream() {
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  }

  function stopStream(stream) {
    if (stream) stream.getTracks().forEach(function(track) { track.stop(); });
  }

  /** O token não fica dono do stream: quem o abriu decide quando o fecha. */
  function recorderOn(stream, opts) {
    var wakeRing = opts && opts.wakeRing;
    var mime = captureMime();
    var rec;
    try {
      rec = mime ? new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 32000 }) : new MediaRecorder(stream);
    } catch {
      return null;
    }
    var token = { chunks: [], preChunks: null, rec: rec, stream: null, mime: rec.mimeType || mime || "audio/webm", at: Date.now() };
    rec.ondataavailable = function(event) {
      if (!event.data || !event.data.size) return;
      token.chunks.push(event.data);
      if (wakeRing) while (token.chunks.length > WAKE_RING_MAX) token.chunks.shift();
    };
    try { rec.start(250); } catch { return null; }
    return token;
  }

  /** Grava o pedido em paralelo, para o Gemini ouvir o que foi dito e não só a transcrição. */
  function startCapture() {
    dropCapture();
    if (!canCapture() || !hasGeminiKey()) return;
    var slot = { chunks: [], rec: null, stream: null, mime: "" };
    captureRef.current = slot;
    openStream().then(function(stream) {
      if (captureRef.current !== slot) {
        stopStream(stream);
        return;
      }
      var token = recorderOn(stream);
      if (!token) {
        stopStream(stream);
        captureRef.current = null;
        return;
      }
      token.stream = stream;
      captureRef.current = token;
      meterAttach(stream);
    }).catch(function() {
      if (captureRef.current === slot) captureRef.current = null;
    });
  }

  function closeCapture(token, keep) {
    return new Promise(function(resolve) {
      var settled = false;
      function settle() {
        if (settled) return;
        settled = true;
        if (token.stream) token.stream.getTracks().forEach(function(track) { track.stop(); });
        var blobs = token.preChunks ? token.preChunks.concat(token.chunks) : token.chunks;
        resolve(keep && blobs.length ? new Blob(blobs, { type: token.mime || "audio/webm" }) : null);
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
    meterDetach();
    var token = captureRef.current;
    captureRef.current = null;
    if (!token) return Promise.resolve(null);
    return closeCapture(token, true).then(audioFromBlob).catch(function() { return null; });
  }

  function dropCapture() {
    meterDetach();
    var token = captureRef.current;
    captureRef.current = null;
    if (token) closeCapture(token, false);
  }

  function meterDetach() {
    var meter = meterRef.current;
    if (meter.source) {
      try { meter.source.disconnect(); } catch { /* já desligado */ }
    }
    meter.source = null;
    meter.analyser = null;
    meter.data = null;
  }

  /** Lê o nível do microfone para as ondas, sem o mandar para o altifalante. */
  function meterAttach(stream) {
    meterDetach();
    var ctx = ensureAudio();
    if (!ctx || !stream || !ctx.createMediaStreamSource) return;
    try {
      var source = ctx.createMediaStreamSource(stream);
      var analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.5;
      source.connect(analyser);
      var meter = meterRef.current;
      meter.source = source;
      meter.analyser = analyser;
      meter.data = new Uint8Array(analyser.fftSize);
    } catch {
      meterDetach();
    }
  }

  /** No telemóvel não há gravação paralela: cada palavra reconhecida dá um impulso às ondas. */
  function meterBump() {
    var meter = meterRef.current;
    meter.bumpAt = Date.now();
    meter.bump = 0.45 + Math.random() * 0.4;
  }

  function meterLevel() {
    var meter = meterRef.current;
    var level = 0;
    if (meter.analyser && meter.data) {
      meter.analyser.getByteTimeDomainData(meter.data);
      var sum = 0;
      var i;
      for (i = 0; i < meter.data.length; i++) {
        var v = (meter.data[i] - 128) / 128;
        sum += v * v;
      }
      level = Math.min(1, Math.sqrt(sum / meter.data.length) * 5);
    }
    var nowMs = Date.now();
    var since = nowMs - meter.bumpAt;
    var bump = since < 900 ? meter.bump * Math.exp(-since / 260) * (0.75 + Math.random() * 0.5) : 0;
    var rest = 0.06 + 0.03 * Math.sin(nowMs / 240);
    return Math.max(level, bump, rest);
  }

  levelRef.current = meterLevel;

  function finish(send) {
    if (phaseRef.current === "idle" && !recRef.current) return;
    replyModeRef.current = false;
    quickRef.current = false;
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
      clearPlan();
      say("Paro por aqui.");
      return;
    }
    if (answerSite(said)) return;
    if (planRef.current.on) {
      handlePlan(said, heard);
      return;
    }
    if (voicePlanAsked(said)) {
      openPlan([], "");
      dialogueRef.current = [];
      speakThenListen("Vamos a isso, Martim. Diz tudo o que tens, como te vier: mensagens, lembretes, ideias. Eu junto e organizo.");
      return;
    }
    if (voiceOrganizeDump(said)) {
      if (!hasGeminiKey()) {
        setText(said);
        setAskKey(true);
        setPhase("idle");
        return;
      }
      beginOrganize(said, heard);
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
    runRequest(said, heard);
  }

  function runRequest(said, heard) {
    phaseRef.current = "think";
    setPhase("think");
    setText(said);
    setFix(null);
    Promise.all([captureVoiceState(), heard]).then(function(ready) {
      var before = ready[0];
      var pendingQuestion = dialogueRef.current.length > 0;
      var history = pendingQuestion ? dialogueRef.current.slice() : memoryRef.current.slice();
      interpretVoice(said, history, pendingQuestion, ready[1]).then(function(result) {
        captureVoiceState().then(function(after) {
          var undoable = rememberVoiceUndo(before, after);
          showHeard(said, result, undoable);
          applyVoice(said, result);
        }).catch(function() {
          showHeard(said, result, false);
          applyVoice(said, result);
        });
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

  /** Depois de «Sina», envia mais cedo quando o Chrome já fechou a frase. */
  function armReplySilence() {
    if (!replyModeRef.current) return;
    var heard = (liveRef.current || finalRef.current || "").trim();
    if (!heard) return;
    clearTimeout(silenceRef.current);
    var settled = heard === (finalRef.current || "").trim();
    var wait = quickRef.current ? (settled ? 1800 : 2600) : planRef.current.on ? (settled ? 3600 : 4500) : 3000;
    silenceRef.current = setTimeout(function() {
      if (!replyModeRef.current || phaseRef.current !== "listen") return;
      if (!(liveRef.current || finalRef.current || "").trim()) return;
      stopRef.current(true);
    }, wait);
  }

  function micFailed(event) {
    var code = event && event.error;
    if (code === "aborted" || code === "no-speech") return;
    if (code === "not-allowed") pushToast("O browser bloqueou o microfone.", true);
    else if (code === "network") pushToast("Sem ligação para o reconhecimento de voz.", true);
    else pushToast("O microfone falhou.", true);
    stopRef.current(false);
  }

  function micEnded(rec) {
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
  }

  function chime() {
    var ctx = audioCtxRef.current;
    if (!ctx || ctx.state !== "running") return;
    var t = ctx.currentTime;
    [987.8, 1318.5].forEach(function(freq, index) {
      var at = t + index * 0.09;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.06, at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.18);
    });
  }

  function closeRoll(box) {
    if (!box) return;
    box.dead = true;
    if (box.token) closeCapture(box.token, false);
    stopStream(box.stream);
  }

  /** À espera de «Sina», grava em blocos de 30 s para o pedido chegar ao Gemini com o áudio. */
  function rollWakeCapture() {
    if (!canCapture() || !hasGeminiKey()) return;
    var box = wakeCapRef.current;
    if (box && (box.pending || box.failed)) return;
    if (box && box.token && Date.now() - box.token.at < ROLL_MS) return;
    if (box && box.stream) {
      var old = box.token;
      box.token = recorderOn(box.stream, { wakeRing: true });
      if (old) closeCapture(old, false);
      return;
    }
    var fresh = { pending: true, stream: null, token: null };
    wakeCapRef.current = fresh;
    openStream().then(function(stream) {
      if (wakeCapRef.current !== fresh || fresh.dead) {
        stopStream(stream);
        return;
      }
      fresh.pending = false;
      fresh.stream = stream;
      fresh.token = recorderOn(stream, { wakeRing: true });
    }).catch(function() {
      fresh.pending = false;
      fresh.failed = true;
    });
  }

  function stopWake() {
    var session = wakeRef.current;
    wakeRef.current = null;
    if (session) {
      var rec = session.rec;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try { rec.abort(); } catch { try { rec.stop(); } catch { /* já fechado */ } }
    }
    var box = wakeCapRef.current;
    wakeCapRef.current = null;
    closeRoll(box);
  }

  /** O pedido é o que vem depois de «Sina», contado a partir da frase em que foi dito. */
  function wakeHeard(session, results) {
    if (recRef.current !== session.rec || phaseRef.current !== "listen") return;
    var finals = [];
    var all = [];
    var i, k;
    for (i = session.from; i < results.length; i++) {
      var res = results[i];
      var piece = (res[0] && res[0].transcript) || "";
      if (i === session.from && session.woke) {
        var hit = null;
        for (k = 0; !hit && k < res.length; k++) hit = wakeSplit(res[k].transcript);
        if (hit) piece = hit.request;
      }
      piece = piece.trim();
      if (!piece) continue;
      all.push(piece);
      if (res.isFinal) finals.push(piece);
    }
    finalRef.current = finals.join(" ");
    liveRef.current = all.join(" ");
    setText(liveRef.current);
    if (all.length) meterBump();
    armReplySilence();
  }

  /** Passa a escuta de «Sina» a microfone do pedido, sem a fechar, para não perder palavras. */
  function claimWake(session, from, reply, woke) {
    var rec = session.rec;
    wakeRef.current = null;
    session.from = from;
    session.woke = woke;
    recRef.current = rec;
    rec.onerror = micFailed;
    rec.onend = function() { micEnded(rec); };
    var box = wakeCapRef.current;
    wakeCapRef.current = null;
    var usable = woke && box && box.token && box.stream;
    if (usable) {
      var pre = box.token.chunks.slice();
      dropCapture();
      var token = recorderOn(box.stream);
      if (token) {
        token.preChunks = pre;
        token.stream = box.stream;
        captureRef.current = token;
        meterAttach(box.stream);
      } else {
        closeRoll(box);
        usable = false;
      }
    } else {
      closeRoll(box);
    }
    return usable;
  }

  function speechPrelude(results, from) {
    if (!results || from <= 0) return "";
    var parts = [];
    var start = Math.max(0, from - 4);
    var j;
    for (j = start; j < from; j++) {
      if (!results[j] || !results[j].isFinal) continue;
      var line = (results[j][0] && results[j][0].transcript) || "";
      line = line.trim();
      if (line) parts.push(line);
    }
    return normalizeSpeech(parts.join(" ")).trim();
  }

  function wakeUp(session, from, request, results) {
    var prelude = speechPrelude(results, from);
    var seed = (prelude && request ? prelude + " " + request : prelude || request || "").trim();
    var usable = claimWake(session, from, true, true);
    if (!usable && !seed) startCapture();
    ensureAudio();
    replyModeRef.current = true;
    quickRef.current = true;
    finalRef.current = seed;
    liveRef.current = seed;
    retriesRef.current = 0;
    clearTimeout(silenceRef.current);
    setHelp(false);
    phaseRef.current = "listen";
    setPhase("listen");
    setText(seed);
    chime();
    silenceRef.current = setTimeout(function() {
      if (phaseRef.current !== "listen" || !quickRef.current) return;
      if ((liveRef.current || finalRef.current || "").trim()) return;
      stopRef.current(false);
    }, WAKE_WAIT_MS);
  }

  function openWake() {
    var Ctor = Speech();
    if (!Ctor) return;
    var meta = wakeMetaRef.current;
    var rec;
    try { rec = new Ctor(); } catch { return; }
    rec.lang = "pt-PT";
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 3;
    var session = { rec: rec, from: -1, count: 0, woke: false, at: Date.now() };
    rec.onresult = function(event) {
      session.count = event.results.length;
      if (session.from < 0) {
        var i, k, hit = null;
        for (i = event.resultIndex; !hit && i < event.results.length; i++) {
          for (k = 0; !hit && k < event.results[i].length; k++) hit = wakeSplit(event.results[i][k].transcript);
        }
        if (!hit || wakeRef.current !== session) return;
        wakeUp(session, i - 1, hit.request, event.results);
      }
      wakeHeard(session, event.results);
    };
    rec.onerror = function(event) {
      var code = event && event.error;
      if (code !== "not-allowed" && code !== "service-not-allowed" && code !== "audio-capture") return;
      meta.blocked = true;
      if (meta.warned) return;
      meta.warned = true;
      pushToast(code === "audio-capture" ? "Não encontrei microfone para ouvir «Sina»." : "O browser não deixou ouvir «Sina». Carrega no site e autoriza o microfone.", true);
    };
    rec.onend = function() {
      if (wakeRef.current !== session) return;
      wakeRef.current = null;
      meta.fails = Date.now() - session.at < 3000 ? meta.fails + 1 : 0;
      meta.retryAt = Date.now() + (meta.fails ? Math.min(30000, 500 * Math.pow(2, meta.fails)) : 250);
    };
    wakeRef.current = session;
    try { rec.start(); } catch {
      wakeRef.current = null;
      meta.fails += 1;
      meta.retryAt = Date.now() + Math.min(30000, 500 * Math.pow(2, meta.fails));
    }
  }

  /** Só escuta «Sina» com o site à vista, parado, e sem estar a falar, para não se ouvir a si próprio. */
  function syncWake(closing) {
    var on = wakeOn();
    if (!closing) {
      setWake(on);
      setSpeed(voiceSpeed());
    }
    var ready = !closing && on && wakeSupported() && !wakeMetaRef.current.blocked && phaseRef.current === "idle" &&
      !recRef.current && !speaking() && document.visibilityState === "visible";
    if (!ready) {
      if (wakeRef.current || wakeCapRef.current) stopWake();
      return;
    }
    if (!wakeRef.current && Date.now() >= wakeMetaRef.current.retryAt) openWake();
    if (wakeRef.current) rollWakeCapture();
  }

  syncWakeRef.current = syncWake;

  /** O 0sina ou o botão aproveitam a escuta que já está aberta. */
  function takeWake(reply) {
    var session = wakeRef.current;
    if (!session) return false;
    claimWake(session, session.count, reply, false);
    return true;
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
      meterBump();
      if (reply) armReplySilence();
    };
    rec.onerror = micFailed;
    rec.onend = function() { micEnded(rec); };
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
    quickRef.current = false;
    clearTimeout(silenceRef.current);
    cleanupRec();
    finalRef.current = "";
    liveRef.current = "";
    retriesRef.current = 0;
    setText("");
    setHelp(false);
    phaseRef.current = "listen";
    setPhase("listen");
    if (!takeWake(false) && !openMic(false)) {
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
    quickRef.current = false;
    clearTimeout(silenceRef.current);
    cleanupRec();
    finalRef.current = "";
    liveRef.current = "";
    retriesRef.current = 0;
    phaseRef.current = "listen";
    setPhase("listen");
    setText("");
    if (!takeWake(true) && !openMic(true)) {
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
      var planOpen = planRef.current.on && !planRef.current.busy;
      if (event.key === "Escape" && (phaseRef.current === "listen" || phaseRef.current === "talk" || planOpen)) {
        event.preventDefault();
        event.stopPropagation();
        stopSpeaking();
        dialogueRef.current = [];
        setStay(false);
        clearPlan();
        stopRef.current(false);
        return;
      }
      if (typingInField(event)) {
        codeRef.current = { buf: "", last: 0 };
        return;
      }
      var next = feedVoiceCode(codeRef.current, event, Date.now());
      codeRef.current = { buf: next.buf, last: next.last };
      if (!next.matched) return;
      event.preventDefault();
      event.stopPropagation();
      ensureAudio();
      toggleRef.current();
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
    return !!(talkingRef.current || sourceRef.current || elementRef.current);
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
    var key = "sinapse_voice_build";
    var seen;
    try { seen = localStorage.getItem(key) || ""; } catch { return; }
    if (seen === "sina") return;
    try { localStorage.setItem(key, "sina"); } catch { return; }
    var id = toastId.current++;
    setToasts(function(list) {
      return [{ id: id, message: "Já está atualizado. Passo a chamar-me Sina. Diz «Sina» e o pedido.", bad: false }].concat(list).slice(0, 3);
    });
    setTimeout(function() {
      setToasts(function(list) { return list.filter(function(item) { return item.id !== id; }); });
    }, 12000);
  }, [setToasts]);

  useEffect(function() {
    return onSiteJob(function(next, line) {
      if (siteLineRef.current) siteLineRef.current(next, line);
    });
  }, []);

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
    function sync() { syncWakeRef.current(); }
    function unblock() {
      var meta = wakeMetaRef.current;
      if (!meta.blocked) return;
      meta.blocked = false;
      meta.retryAt = 0;
    }
    var timer = setInterval(sync, 700);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pointerdown", unblock, true);
    window.addEventListener("keydown", unblock, true);
    return function() {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pointerdown", unblock, true);
      window.removeEventListener("keydown", unblock, true);
      syncWakeRef.current(true);
    };
  }, []);

  useEffect(function() {
    function refresh() { setLearned(loadWords()); }
    window.addEventListener("sinapse-prefs", refresh);
    return function() { window.removeEventListener("sinapse-prefs", refresh); };
  },[setLearned]);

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
      pushToast(vaultReady() ? "Chave guardada na tua conta, cifrada. Nos outros aparelhos já não a pedes." : "Chave guardada neste browser. Sai e volta a entrar uma vez para ela ficar na tua conta.", false);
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

  function changeSpeed(event) {
    var next = saveVoiceSpeed(event.target.value);
    setSpeed(next);
    clearTimeout(sampleRef.current);
    sampleRef.current = setTimeout(function() {
      var picked = voiceName();
      var ready = isLocalVoice(picked) || (isElevenVoice(picked) ? !!elevenKey() : hasGeminiKey());
      if (ready && phaseRef.current === "idle") say("Falo a esta velocidade, Martim.");
    }, 650);
  }

  function toggleWake() {
    var next = !wake;
    setWakeOn(next);
    setWake(next);
    wakeMetaRef.current = { fails: 0, retryAt: 0, blocked: false, warned: false };
    ensureAudio();
    pushToast(next ? "Diz «Sina» e o pedido. Só ouço com o site aberto." : "Deixei de ouvir «Sina».", false);
    syncWakeRef.current();
  }

  var canWake = wakeSupported();
  var waking = wake && canWake && phase === "idle";
  var groups = toolsByGroup();
  var voiceLive = phase !== "idle" || plan.on || help || askKey || heardBar != null;
  var hint = phase === "think"
    ? "A interpretar…"
    : phase === "talk"
      ? (text || "A perguntar…")
      : phase === "listen"
        ? (plan.on ? "A ouvir o plano" : stayOn ? "A ouvir o próximo pedido" : "A ouvir")
        : waking ? "A ouvir «Sina»" : "Sina";
  var planToday = lisbonNow().iso;
  var planPicked = plan.items.filter(function(item) { return item.on !== false; }).length;

  return createPortal(
    <div>
      <style>{CSS}</style>
      <div className="vx-toasts" aria-live="polite">
        {toasts.map(function(item) {
          return <p key={item.id} className={"vx-toast" + (item.bad ? " is-bad" : "")} role="status">{item.message}</p>;
        })}
      </div>
      <div className="vx-anchor">
        {plan.on ? (
          <div className="vx-plan" role="region" aria-label="Organizar o dia">
            <div className="vx-plan-head">
              <p className="vx-plan-k">Organizar o dia</p>
              {plan.items.length ? <span className="vx-plan-n">{planPicked} de {plan.items.length}</span> : null}
            </div>
            <p className="vx-plan-say">{plan.fala || "Diz tudo o que tens: mensagens, lembretes, coisas a fazer, uma ideia da noite. Eu junto e corrijo."}</p>
            {plan.items.length ? (
              <ul className="vx-plan-list">
                {plan.items.map(function(item, index) {
                  var on = item.on !== false;
                  return (
                    <li
                      key={item.key}
                      className={"vx-plan-item" + (on ? " is-on" : " is-off")}
                      role="checkbox"
                      aria-checked={on}
                      tabIndex={0}
                      onClick={function() { togglePlanItem(item.key); }}
                      onKeyDown={function(event) {
                        if (event.key !== " " && event.key !== "Enter") return;
                        event.preventDefault();
                        togglePlanItem(item.key);
                      }}
                    >
                      <span className="vx-plan-box" aria-hidden="true">{on ? "✓" : ""}</span>
                      <span className="vx-plan-body">
                        <span className="vx-plan-top">
                          <span className="vx-plan-num">{index + 1}</span>
                          <span className={"vx-chip k-" + item.tipo}>{PLAN_LABEL[item.tipo]}</span>
                          <span className="vx-plan-t">{item.titulo}</span>
                        </span>
                        <span className="vx-plan-meta">{planMeta(item, planToday)}{item.detalhe ? " · " + item.detalhe : ""}</span>
                        {item.corrigido ? <span className="vx-plan-fix">Corrigi: {item.corrigido}</span> : null}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="vx-plan-empty">Ainda nada. Vai falando, que eu vou juntando aqui.</p>}
            <div className="vx-plan-acts">
              <button type="button" className="vx-plan-go" disabled={!planPicked || plan.busy} onClick={commitPlanNow}>
                {plan.busy ? "A criar…" : !plan.items.length ? "Criar" : !planPicked ? "Nada marcado" : "Criar " + (planPicked === 1 ? "1 coisa" : planPicked + " coisas")}
              </button>
              <button type="button" className="vx-plan-no" disabled={plan.busy} onClick={function() {
                stopSpeaking();
                cleanupRec();
                dropCapture();
                phaseRef.current = "idle";
                setPhase("idle");
                setText("");
                clearPlan();
              }}>Cancelar</button>
            </div>
            <p className="vx-plan-hint">Diz «sim» para criar tudo, «só as tarefas», «tira a segunda», ou acrescenta e corrige à vontade. Carrega numa linha para a desmarcar.</p>
          </div>
        ) : null}
        {help ? (
          <div className="vx-sheet" role="dialog" aria-label="Comandos de voz">
            <h2>Comandos de voz</h2>
            <div className="vx-set">
              <span className="vx-cap">Velocidade</span>
              <input
                className="vx-range"
                type="range"
                min={SPEED_MIN}
                max={SPEED_MAX}
                step={SPEED_STEP}
                value={speed}
                onChange={changeSpeed}
                aria-label="Velocidade da voz"
              />
              <span className="vx-val">{speedLabel(speed)}</span>
            </div>
            <div className="vx-set">
              <span className="vx-cap">Ligar ao dizer «Sina»</span>
              <button
                type="button"
                className={"vx-switch" + (wake && canWake ? " is-on" : "")}
                aria-pressed={wake && canWake}
                disabled={!canWake}
                onClick={toggleWake}
              >{canWake ? (wake ? "Ligado" : "Desligado") : "Só no computador, com o Chrome"}</button>
            </div>
            <p>Com «Sina» ligado, diz «Sina» e o pedido, por exemplo «Sina, o que tenho a seguir?», sem escrever nada. Envia quando paras de falar. O microfone guarda uns segundos antes de ouvires «Sina», para não perder o início se já estiveres a falar. Só ouve no computador, com o site aberto e à vista. Enquanto está ligado, o Chrome mostra o microfone ativo e o que ouve passa pelo reconhecimento de voz do Google. «Desliga a Sina» desliga. Se ainda disseres Jarvis, também ouço. «Fala mais depressa», «mais devagar» ou «velocidade normal» mudam a velocidade.</p>
            <p>Para organizar o dia, diz «Sina, vamos organizar o dia» e despeja tudo como te vier: mensagens a mandar, lembretes, coisas a fazer, um sonho ou uma ideia da noite. Ela junta tudo, corrige o que ouviu mal e mostra um menu: diz «sim» para criar, «só as tarefas», «tira a segunda», ou acrescenta e corrige à vontade. Carrega numa linha para a desmarcar. Se disseres várias coisas soltas de seguida, ela abre o menu sozinha. «Volta atrás» desfaz tudo o que o menu criou.</p>
            <p>Ele sabe em que ecrã estás, se tens um foco a decorrer e o que vem a seguir, e usa isso para perceber melhor. Se ouvir mal uma palavra, diz «não é massagem, é mensagem», «quando digo Cloto quero dizer Clotilde» ou «corrige vinta para Vinted» e ele aprende: daí em diante troca sempre, no computador e no telemóvel, porque fica guardado na tua conta. Depois de cada pedido aparece por cima o que ele ouviu: «Corrigir» deixa-te emendar o texto, guarda as palavras trocadas e refaz o pedido. Também podes juntar palavras aqui em baixo.</p>
            {learned.length ? (
              <>
                <p className="vx-cap">Palavras aprendidas</p>
                <div className="vx-words" data-words>
                  {learned.map(function(item) {
                    return (
                      <span key={item.ouvido} className="vx-word">
                        {item.ouvido} → {item.certo}
                        <button type="button" aria-label={"Esquecer " + item.ouvido} onClick={function() {
                          forgetLearnedWord(item.ouvido);
                          setLearned(loadWords());
                        }}>×</button>
                      </span>
                    );
                  })}
                </div>
              </>
            ) : null}
            <form className="vx-key vx-addword" onSubmit={addWord}>
              <input value={wordDraft.ouvido} placeholder="Ele ouve…" aria-label="Palavra que ele ouve mal"
                onChange={function(event) { setWordDraft({ ouvido: event.target.value, certo: wordDraft.certo }); }} />
              <span aria-hidden="true">→</span>
              <input value={wordDraft.certo} placeholder="Querias dizer…" aria-label="Palavra certa"
                onChange={function(event) { setWordDraft({ ouvido: wordDraft.ouvido, certo: event.target.value }); }} />
              <button type="submit">Guardar</button>
            </form>
            <p className="vx-cap">Alterar o site</p>
            <form className="vx-key vx-siteask" onSubmit={askSite}>
              <input value={siteDraft} placeholder="Ex.: põe o título do calendário maior" aria-label="O que mudar no site"
                onChange={function(event) { setSiteDraft(event.target.value); }} />
              <button type="submit">Pedir</button>
            </form>
            <p className="vx-site-note">
              Também por voz: «Sina, muda o site…». Pergunto antes de preparar e outra vez antes de publicar. Chave do GitHub: {githubToken() ? "guardada" : "em falta (peço-ta quando for preciso)"}.{" "}
              <button type="button" className="vx-linkbtn" onClick={undoSite}>Desfazer a última alteração do site</button>
            </p>
            <p>Escreve 0sina para ligar o microfone, em maiúsculas ou minúsculas. Podes parar a meio para pensar: ele continua à escuta. Escreve 0sina outra vez para enviar. Escape cancela. Podes pedir duas ou três coisas na mesma frase. Se houver dúvida, ela pergunta antes de fazer. Pergunta o que tens hoje, numa sexta, ou esta semana: abre-se o relatório e ela explica-o. Lembra-se das últimas falas, e um pedido novo não repete o anterior. «Continua a falar comigo» deixa-o à escuta sem clicar. «Pára» acaba. «Volta atrás» anula o último pedido. «Bom dia» diz-te a hora, o que vem a seguir e as tarefas de hoje. «O que tenho a seguir» diz o próximo evento. «Lembra-me daqui a 20 minutos de…» ou «lembra-me às 18h de…» avisa-te em voz alta, com o site aberto. Dez minutos antes de cada evento também avisa; «desliga os avisos» cala isso. Também responde a perguntas e dá conselhos sobre o dia. No computador, ela ouve a gravação do que disseste e não só a transcrição. A voz Séria é de Portugal e é gratuita. Enquanto fala, o microfone está fechado.</p>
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
        <SiteEditCard onLine={siteCardLine} />
        {heardBar && fix == null && phase !== "listen" ? (
          <div className="vx-heard" role="status">
            <span className="vx-heard-k">Ouvi</span>
            <span className="vx-heard-t">«{heardBar.said}»</span>
            <button type="button" className="vx-heard-go" onClick={function() { setFix(heardBar.said); }}>Corrigir</button>
            <button type="button" className="vx-heard-x" aria-label="Fechar" onClick={closeHeard}>×</button>
          </div>
        ) : null}
        {heardBar && fix != null ? (
          <form className="vx-key vx-fix" onSubmit={function(event) { event.preventDefault(); saveFix(true); }}>
            <p className="vx-fix-k">Escreve o que disseste de facto. As palavras trocadas ficam guardadas.</p>
            <input
              value={fix}
              autoFocus
              onChange={function(event) { setFix(event.target.value); }}
              onKeyDown={function(event) { if (event.key === "Escape") { event.stopPropagation(); closeHeard(); } }}
              aria-label="O que disseste"
            />
            <div className="vx-fix-acts">
              <button type="submit">{heardBar.undoable && heardBar.ok ? "Guardar e refazer" : "Guardar e pedir outra vez"}</button>
              <button type="button" className="vx-fix-soft" onClick={function() { saveFix(false); }}>Só guardar</button>
              <button type="button" className="vx-fix-soft" onClick={closeHeard}>Cancelar</button>
            </div>
          </form>
        ) : null}
        {voiceLive ? (
          <div className={"vx-pill" + (phase === "listen" ? " is-on" : "") + (phase === "talk" ? " is-talk" : "") + (waking ? " is-wake" : "")}>
            <span className="vx-dot" aria-hidden="true" />
            {phase === "listen" ? (
              <>
                <VoiceBars meter={levelRef} />
                <span className="vx-sr" aria-live="polite">{hint}</span>
              </>
            ) : (
              <span className={"vx-live" + (phase === "talk" || phase === "think" ? "" : " is-dim")} aria-live="polite">{hint}</span>
            )}
            <button type="button" className="vx-btn" aria-label="Lista de comandos" onClick={function() { setLearned(loadWords()); setHelp(function(open) { return !open; }); }}>?</button>
            <button type="button" className="vx-mic" aria-label={phase === "listen" ? "Parar e enviar" : "Falar"} onClick={onMic}>●</button>
          </div>
        ) : (wake && canWake) ? null : (
          <button type="button" className="vx-idle-mic" aria-label="Falar com a Sina" onClick={onMic}>●</button>
        )}
      </div>
    </div>,
    document.body
  );
}
