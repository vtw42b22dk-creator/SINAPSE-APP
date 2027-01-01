/** Micro-interações partilhadas — feedback táctil, inputs, botões de linha, gestos. */
export var MICRO_CSS = [
  "@keyframes uiPop{0%{transform:scale(.88);opacity:.6}55%{transform:scale(1.08)}100%{transform:scale(1);opacity:1}}",
  "@keyframes uiSlideUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}",
  "@keyframes uiSlideLeft{from{opacity:0;transform:translateX(20px)}to{opacity:1;transform:none}}",
  "@keyframes uiSlideRight{from{opacity:0;transform:translateX(-20px)}to{opacity:1;transform:none}}",
  "@keyframes uiPulse{0%,100%{opacity:1}50%{opacity:.45}}",
  "@keyframes uiFlash{0%{opacity:0}15%{opacity:1}100%{opacity:0}}",
  ".ui-tap{transition:transform var(--dur-fast) var(--ease),opacity var(--dur-fast) var(--ease),color var(--dur) var(--ease),border-color var(--dur) var(--ease),background var(--dur) var(--ease)}",
  ".ui-tap:active:not(:disabled){transform:scale(.97)}",
  ".ui-line-btn{padding:8px 14px;cursor:pointer;min-height:38px}",
  ".ui-in{width:100%;box-sizing:border-box}",
  ".ui-pop.is-on{animation:uiPop .32s var(--ease)}",
  ".ui-fade-in{animation:uiSlideUp var(--dur-slow) var(--ease) both}",
  ".ui-slide-left{animation:uiSlideLeft var(--dur-slow) var(--ease) both}",
  ".ui-slide-right{animation:uiSlideRight var(--dur-slow) var(--ease) both}",
  ".ui-spot{position:relative;overflow:hidden}",
  ".ui-spot::after{content:'';position:absolute;inset:0;background:radial-gradient(240px circle at var(--mx,50%) var(--my,50%),rgba(255,255,255,.05),transparent 70%);opacity:0;transition:opacity .35s var(--ease);pointer-events:none}",
  "@media(hover:hover) and (pointer:fine){.ui-spot:hover::after{opacity:1}}",
].join("");

/** Segue o ponteiro dentro do elemento — alimenta o brilho de .ui-spot via --mx/--my. */
export function trackSpotlight(e) {
  var el = e.currentTarget;
  var r = el.getBoundingClientRect();
  el.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 100) + "%");
  el.style.setProperty("--my", ((e.clientY - r.top) / r.height * 100) + "%");
}

/** Gesto horizontal — onSwipeLeft (dedo ←), onSwipeRight (dedo →). */
export function attachSwipe(el, handlers, opts) {
  if (!el || !handlers) return function() {};
  opts = opts || {};
  var threshold = opts.threshold || 52;
  var maxVertical = opts.maxVertical || 72;
  var startX = 0;
  var startY = 0;
  var tracking = false;

  function onDown(e) {
    if (opts.filter && !opts.filter(e)) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    startX = e.clientX;
    startY = e.clientY;
    tracking = true;
  }

  function onUp(e) {
    if (!tracking) return;
    tracking = false;
    var dx = e.clientX - startX;
    var dy = e.clientY - startY;
    if (Math.abs(dx) < threshold) return;
    if (Math.abs(dy) > maxVertical && Math.abs(dy) > Math.abs(dx)) return;
    if (dx < 0 && handlers.onSwipeLeft) handlers.onSwipeLeft();
    else if (dx > 0 && handlers.onSwipeRight) handlers.onSwipeRight();
  }

  function onCancel() { tracking = false; }

  el.addEventListener("pointerdown", onDown);
  el.addEventListener("pointerup", onUp);
  el.addEventListener("pointercancel", onCancel);
  return function() {
    el.removeEventListener("pointerdown", onDown);
    el.removeEventListener("pointerup", onUp);
    el.removeEventListener("pointercancel", onCancel);
  };
}
