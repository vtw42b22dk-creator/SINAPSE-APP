import { useEffect, useState } from "react";

/** Telemóvel em retrato — densidade extra (alvos 44px, tipo grande). */
export var PHONE_BP = 720;

/**
 * Telemóvel, iPad e janela a meio monitor.
 * A barra lateral de 228px só cabe com folga a partir daqui.
 */
export var COMPACT_BP = 1100;

export var COMPACT_MQ = "(max-width:1099px)";
export var PHONE_MQ = "(max-width:719px)";

/** Breakpoint partilhado — telemóvel vs desktop. */
export var MOBILE_BP = COMPACT_BP;

/** Tipografia, inputs e overflow em ecrãs estreitos (todos os módulos). */
export var MOBILE_GLOBAL_CSS = [
  "@media(max-width:1099px){",
  "html{-webkit-text-size-adjust:100%}",
  "body{padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)}",
  "img,video,canvas,svg{max-width:100%;height:auto}",
  ".mod-main header h1,.mod-h1{font-size:1.2rem!important;letter-spacing:.6px!important}",
  ".mod-main input,.mod-main select,.mod-main textarea{font-size:1rem!important;min-height:44px}",
  ".mod-main button:not(.mod-icon-btn):not(.tk-check):not(.tk-notes-tog){font-size:0.92rem!important;min-height:42px}",
  ".mod-main .tk-check,.mod-main .tk-sub>button,.mod-main .tk-act>button,.mod-main .tk-notes-tog{min-height:0!important;font-size:inherit!important}",
  ".mod-lbl{font-size:0.78rem!important;letter-spacing:.5px!important}",
  ".mod-stat{font-size:0.88rem!important}",
  "[data-scrollable]{-webkit-overflow-scrolling:touch}",
  "input,select,textarea{font-size:16px!important}",
  ".mod-glow{pointer-events:none!important}",
  ".pj-page,.pw{isolation:isolate}",
  ".pj-top,.pj-scroll,.pw-head,.pw-main{pointer-events:auto}",
  ".pw-side--closed{pointer-events:none!important}",
  ".shell-stage>*,.mod-main,.ch-root,.tk-page,.nt-root,.vin-root,.wl-page,.fs-root,.pj-page,.pw,.hub-scroll{min-width:0;max-width:100%}",
  "}",
  "@media(pointer:coarse){",
  "button,a,[role='button']{touch-action:manipulation}",
  ".tk-check,.tk-sub>button{min-width:22px;min-height:22px}",
  "}",
].join("");

/** Devolve tamanho desktop ou compacto consoante o viewport. */
export function fs(isMobile, desktop, mobile) {
  return isMobile ? mobile : desktop;
}

export function isCompactWidth(width) {
  var w = width;
  if (w == null) w = typeof window !== "undefined" ? window.innerWidth : 1200;
  return w < COMPACT_BP;
}

/** Largura da janela, actualizada no resize. */
export function useViewportWidth() {
  var s = useState(typeof window !== "undefined" ? window.innerWidth : 1200);
  useEffect(function() {
    function onResize() { s[1](window.innerWidth); }
    window.addEventListener("resize", onResize);
    return function() { window.removeEventListener("resize", onResize); };
  }, []);
  return s[0];
}

/** Telemóvel, iPad ou janela a meio monitor — layout compacto. */
export function useCompact() {
  return useViewportWidth() < COMPACT_BP;
}

/** iPad / telemóvel / qualquer ecrã com toque (mesmo com trackpad ligado). */
export function hasTouchPrimary() {
  try {
    if (typeof navigator !== "undefined" && navigator.maxTouchPoints > 0) return true;
    if (typeof window !== "undefined" && window.matchMedia && window.matchMedia("(pointer: coarse)").matches) return true;
  } catch {
    return false;
  }
  return false;
}
