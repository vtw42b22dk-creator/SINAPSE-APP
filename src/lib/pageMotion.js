/** Animação de entrada alinhada em todos os módulos. */
export var MODULE_ENTRY_CSS =
  "@keyframes modIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}" +
  ".mod-main{animation:modIn var(--dur-slow) var(--ease) both}";

export var DOC_RECENT_CSS =
  "@keyframes docRecentPulse{0%{background:rgba(240,183,94,0.14)}100%{background:transparent}}" +
  ".doc-recent-row{animation:docRecentPulse 1.2s ease}";
