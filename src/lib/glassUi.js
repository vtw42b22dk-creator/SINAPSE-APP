/** Cartões e controlos segmentados partilhados pelas páginas (.glass*, .seg, .glow-btn). */
import { alpha } from "./theme";

export var GLASS_CSS = [
  "@keyframes glassIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}",
  ".glass,.glass-flat,.glass-capsule,.glass-soft{position:relative;background:var(--card);border:1px solid var(--line);border-radius:var(--radius-lg);overflow:hidden}",
  ".glass-flat,.glass-soft{background:var(--inset);border-radius:var(--radius-md)}",
  ".seg{position:relative;display:inline-flex;gap:0;padding:3px;border-radius:var(--radius-sm);background:var(--inset);border:1px solid var(--line)}",
  ".seg-thumb{position:absolute;top:3px;bottom:3px;left:3px;border-radius:8px;background:var(--raise);transition:transform var(--dur) var(--ease);z-index:0;pointer-events:none}",
  ".seg button{position:relative;z-index:1;border:none;background:transparent;cursor:pointer;white-space:nowrap}",
  ".glow-btn{position:relative;cursor:pointer}",
  ".glow-btn:disabled{opacity:.4;cursor:not-allowed}",
  ".glass-in{animation:glassIn var(--dur-slow) var(--ease) both}",
].join("");

/** drop-shadow tonalizado por hex+alpha. */
export function glowFilter(hex, blur, a) {
  return "drop-shadow(0 0 " + (blur == null ? 22 : blur) + "px " + alpha(hex, a == null ? 0.45 : a) + ")";
}

/** Estilo do "thumb" deslizante de um controlo segmentado com N itens de largura igual. */
export function segThumbStyle(index, count) {
  return {
    width: "calc((100% - 6px)/" + count + ")",
    transform: "translateX(calc(" + index + " * 100%))",
  };
}
