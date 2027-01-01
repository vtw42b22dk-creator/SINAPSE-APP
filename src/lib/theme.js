/**
 * Tema único: carvão quase preto, cartões macios e um só acento, o laranja do Martim Bot Pro.
 * Cheio marca o que fazer e o dado principal; em fundo suave marca onde estás.
 * Verde e rosa ficam só para positivo e negativo.
 */

var ORANGE = "#ff8c00";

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
  accent: ORANGE,
  positive: "#5FD08A",
  negative: "#F2778A",
  warning: "#f5cf4a",
};

/** Cores que o utilizador escolhe (projetos, notas, eventos). São valores guardados: mostram-se com tint(). */
export var PALETTE = ["#E6E6E9", "#A0A0A8", "#7FBA96", "#C9A978", "#C89191", "#7BA3B8", "#6E6E76"];

var TINTS = {
  "#E6E6E9": "#E8E8EE", "#EDEDEF": "#E8E8EE", "#D2D2D7": "#D5D5DE", "#B9B9C0": "#BFC0CC", "#B0AFA6": "#C9C7B4",
  "#A0A0A8": "#A9ABB8", "#8A8A92": "#9294A3", "#6E6E76": "#7D7F8C",
  "#7FBA96": "#7CCF8E", "#8FB39B": "#7CCF8E", "#7E9C8A": "#8FCB5A", "#7FA8A0": "#5FCFBE",
  "#C9A978": "#f5cf4a", "#C4A57C": "#f5cf4a", "#A98F6D": "#DE9A45", "#C4B48A": "#EBD36A", "#D08A6A": "#FF9466",
  "#C89191": "#F2778A", "#C08C8C": "#F2778A", "#A67878": "#DB5F78",
  "#7BA3B8": "#82B4FF", "#8FA8C4": "#82B4FF", "#8FA4C4": "#82B4FF", "#7A8FA8": "#6C97E6",
  "#A78BB5": "#B79CF0", "#9C93B0": "#A99BFF",
};

/** Versão viva de uma cor guardada. Só para mostrar: nunca gravar o resultado. */
export function tint(hex) {
  return TINTS[String(hex || "").toUpperCase()] || hex;
}

/** O acento é o mesmo em toda a app. */
export var MODULE_COLORS = {
  calendar: ORANGE,
  focus: ORANGE,
  tasks: ORANGE,
  journal: ORANGE,
  projects: ORANGE,
  wishlist: ORANGE,
  finance: ORANGE,
  vinted: ORANGE,
  hub: ORANGE,
  auth: ORANGE,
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
