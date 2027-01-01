/**
 * Tema único: carvão quase preto, cartões macios e dois acentos.
 * Orquídea marca onde estás; lima marca o que fazer e o dado principal.
 * Verde e rosa ficam só para positivo e negativo.
 */

export var ORCHID = "#D78BF7";
export var LIME = "#B9DC3C";

export var COLORS = {
  bg: "#111214",
  bgSoft: "#141517",
  surface: "#18191B",
  surfaceHi: "#212226",
  border: "#2A2B2F",
  borderSoft: "rgba(255,255,255,0.07)",
  borderHi: "rgba(255,255,255,0.13)",
  text: "#F3F3F5",
  muted: "#A2A2AB",
  faint: "#8A8A94",
  accent: ORCHID,
  positive: "#5FD08A",
  negative: "#F2778A",
  warning: "#F0B75E",
};

/** Cores que o utilizador escolhe (projetos, notas, eventos). São valores guardados: mostram-se com tint(). */
export var PALETTE = ["#E6E6E9", "#A0A0A8", "#7FBA96", "#C9A978", "#C89191", "#7BA3B8", "#6E6E76"];

var TINTS = {
  "#E6E6E9": "#E8E8EE", "#EDEDEF": "#E8E8EE", "#D2D2D7": "#D5D5DE", "#B9B9C0": "#BFC0CC", "#B0AFA6": "#C9C7B4",
  "#A0A0A8": "#A9ABB8", "#8A8A92": "#9294A3", "#6E6E76": "#7D7F8C",
  "#7FBA96": "#B9DC3C", "#8FB39B": "#B9DC3C", "#7E9C8A": "#8FCB5A", "#7FA8A0": "#5FCFBE",
  "#C9A978": "#F0B75E", "#C4A57C": "#F0B75E", "#A98F6D": "#DE9A45", "#C4B48A": "#EBD36A", "#D08A6A": "#FF9466",
  "#C89191": "#F2778A", "#C08C8C": "#F2778A", "#A67878": "#DB5F78",
  "#7BA3B8": "#82B4FF", "#8FA8C4": "#82B4FF", "#8FA4C4": "#82B4FF", "#7A8FA8": "#6C97E6",
  "#A78BB5": "#D78BF7", "#9C93B0": "#A99BFF",
};

/** Versão viva de uma cor guardada. Só para mostrar: nunca gravar o resultado. */
export function tint(hex) {
  return TINTS[String(hex || "").toUpperCase()] || hex;
}

/** O acento é o mesmo em toda a app. */
export var MODULE_COLORS = {
  calendar: ORCHID,
  focus: ORCHID,
  tasks: ORCHID,
  journal: ORCHID,
  projects: ORCHID,
  wishlist: ORCHID,
  finance: ORCHID,
  vinted: ORCHID,
  hub: ORCHID,
  auth: ORCHID,
};

export function moduleFromPath(path) {
  if (!path || path === "/") return "hub";
  if (path.indexOf("/calendar") === 0) return "calendar";
  if (path.indexOf("/focus") === 0) return "focus";
  if (path.indexOf("/tasks") === 0) return "tasks";
  if (path.indexOf("/journal") === 0) return "journal";
  if (path.indexOf("/projects") === 0) return "projects";
  if (path.indexOf("/wishlist") === 0) return "wishlist";
  if (path.indexOf("/finance") === 0) return "finance";
  if (path.indexOf("/vinted") === 0) return "vinted";
  if (path.indexOf("/quick") === 0) return "finance";
  return "hub";
}

export function moduleColor(id) {
  return MODULE_COLORS[id] || COLORS.accent;
}

/** Hex + alpha (0-1) em rgba, para sobreposições subtis. */
export function alpha(hex, a) {
  var h = String(hex).replace("#", "");
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  var n = parseInt(h, 16);
  return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
}
