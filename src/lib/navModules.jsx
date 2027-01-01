/* eslint-disable no-unused-vars, no-empty */
import { MODULE_COLORS } from "./theme";
import { patchPrefs } from "./prefsStore";

export var ORDER_KEY = "sinapse-hub-order-v1";
export var HIDDEN_KEY = "sinapse-hub-hidden-v1";
export var NAV_EVENT = "sinapse-nav-change";

function Glyph(props) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{props.children}</svg>;
}

export function CalendarIcon() {
  return <Glyph><path fillRule="evenodd" d="M8 2.5a1 1 0 0 1 1 1V5h6V3.5a1 1 0 1 1 2 0V5h.5A3.5 3.5 0 0 1 21 8.5v9a3.5 3.5 0 0 1-3.5 3.5h-11A3.5 3.5 0 0 1 3 17.5v-9A3.5 3.5 0 0 1 6.5 5H7V3.5a1 1 0 0 1 1-1ZM5.5 10.5v7a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-7h-13Z" /></Glyph>;
}
export function TasksIcon() {
  return <Glyph><path fillRule="evenodd" d="M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Zm9.7 6.7a1 1 0 0 0-1.4-1.4L10.8 12.8 8.9 10.9a1 1 0 1 0-1.4 1.4l2.6 2.6a1 1 0 0 0 1.4 0l5.2-5.2Z" /></Glyph>;
}
export function WishlistIcon() {
  return <Glyph><path d="M12 2.8c.4 0 .8.2 1 .6l2.4 4.9 5.4.8c.9.1 1.3 1.2.6 1.9l-3.9 3.8.9 5.4c.2.9-.8 1.6-1.6 1.2L12 18.9l-4.8 2.5c-.8.4-1.8-.3-1.6-1.2l.9-5.4L2.6 11c-.7-.7-.3-1.8.6-1.9l5.4-.8L11 3.4c.2-.4.6-.6 1-.6Z" /></Glyph>;
}
export function FinanceIcon() {
  return <Glyph><path fillRule="evenodd" d="M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Zm1 8a1 1 0 0 0-1 1v4a1 1 0 1 0 2 0v-4a1 1 0 0 0-1-1Zm4-4a1 1 0 0 0-1 1v8a1 1 0 1 0 2 0V8a1 1 0 0 0-1-1Zm4 6a1 1 0 0 0-1 1v2a1 1 0 1 0 2 0v-2a1 1 0 0 0-1-1Z" /></Glyph>;
}
export function VintedIcon() {
  return <Glyph><path fillRule="evenodd" d="M12.6 3H18a3 3 0 0 1 3 3v5.4a3 3 0 0 1-.9 2.1l-6.6 6.6a3 3 0 0 1-4.2 0l-5.4-5.4a3 3 0 0 1 0-4.2l6.6-6.6A3 3 0 0 1 12.6 3ZM16.5 9a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" /></Glyph>;
}
export function JournalIcon() {
  return <Glyph><path fillRule="evenodd" d="M7 2.5h10A3 3 0 0 1 20 5.5v13a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-13a3 3 0 0 1 3-3ZM8.5 7a1 1 0 0 0 0 2h7a1 1 0 1 0 0-2h-7Zm0 4a1 1 0 1 0 0 2h7a1 1 0 1 0 0-2h-7Zm0 4a1 1 0 1 0 0 2h4a1 1 0 1 0 0-2h-4Z" /></Glyph>;
}
export function FocusIcon() {
  return <Glyph><path fillRule="evenodd" d="M9.5 1.8h5a1 1 0 1 1 0 2H13v1.1a8.5 8.5 0 1 1-2 0V3.8H9.5a1 1 0 0 1 0-2ZM13 9.5a1 1 0 1 0-2 0v4a1 1 0 0 0 .3.7l2 2a1 1 0 0 0 1.4-1.4L13 13.1V9.5Z" /></Glyph>;
}
export function ProjectsIcon() {
  return <Glyph><path d="M5.5 3h4A1.5 1.5 0 0 1 11 4.5v5A1.5 1.5 0 0 1 9.5 11h-4A2.5 2.5 0 0 1 3 8.5v-3A2.5 2.5 0 0 1 5.5 3Zm9 0h4A2.5 2.5 0 0 1 21 5.5v3a2.5 2.5 0 0 1-2.5 2.5h-4A1.5 1.5 0 0 1 13 9.5v-5A1.5 1.5 0 0 1 14.5 3Zm-9 10h4a1.5 1.5 0 0 1 1.5 1.5v5A1.5 1.5 0 0 1 9.5 21h-4A2.5 2.5 0 0 1 3 18.5v-3A2.5 2.5 0 0 1 5.5 13Zm9 0h4a2.5 2.5 0 0 1 2.5 2.5v3a2.5 2.5 0 0 1-2.5 2.5h-4a1.5 1.5 0 0 1-1.5-1.5v-5a1.5 1.5 0 0 1 1.5-1.5Z" /></Glyph>;
}
export function HomeIcon() {
  return <Glyph><path fillRule="evenodd" d="M10.2 3.1a3 3 0 0 1 3.6 0l6 4.5A3 3 0 0 1 21 10v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-8a3 3 0 0 1 1.2-2.4l6-4.5ZM9 15a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2H9Z" /></Glyph>;
}
export function SettingsIcon() {
  return <Glyph><path fillRule="evenodd" d="M10.3 2.5h3.4l.6 2.5c.5.2 1 .5 1.5.8l2.4-.7 1.7 3-1.8 1.7a7 7 0 0 1 0 1.8l1.8 1.7-1.7 3-2.4-.7c-.5.3-1 .6-1.5.8l-.6 2.5h-3.4l-.6-2.5c-.5-.2-1-.5-1.5-.8l-2.4.7-1.7-3 1.8-1.7a7 7 0 0 1 0-1.8L4.1 8.1l1.7-3 2.4.7c.5-.3 1-.6 1.5-.8l.6-2.5ZM12 13.8a3.1 3.1 0 1 0 0-6.2 3.1 3.1 0 0 0 0 6.2Z" transform="translate(0 1.3)" /></Glyph>;
}
export function ExitIcon() {
  return <Glyph><path fillRule="evenodd" d="M6.5 3H12a1 1 0 1 1 0 2H6.5A1.5 1.5 0 0 0 5 6.5v11A1.5 1.5 0 0 0 6.5 19H12a1 1 0 1 1 0 2H6.5A3.5 3.5 0 0 1 3 17.5v-11A3.5 3.5 0 0 1 6.5 3Zm9.3 4.8a1 1 0 0 1 1.4 0l3.5 3.5a1 1 0 0 1 0 1.4l-3.5 3.5a1 1 0 0 1-1.4-1.4l1.8-1.8H10a1 1 0 1 1 0-2h7.6l-1.8-1.8a1 1 0 0 1 0-1.4Z" /></Glyph>;
}

export var MODULES = [
  { id: "calendar", name: "Calendário", desc: "Visualiza e organiza o teu tempo", Icon: CalendarIcon, path: "/calendar", color: MODULE_COLORS.calendar },
  { id: "focus", name: "Estúdio de Foco", desc: "Sessões de estudo, ideias e métricas diárias", Icon: FocusIcon, path: "/focus", color: MODULE_COLORS.focus },
  { id: "tasks", name: "Tarefas", desc: "Captura, prioriza, conquista", Icon: TasksIcon, path: "/tasks", color: MODULE_COLORS.tasks },
  { id: "journal", name: "Notas", desc: "Escreve, organiza e volta a encontrar", Icon: JournalIcon, path: "/journal", color: MODULE_COLORS.journal },
  { id: "projects", name: "Projetos", desc: "Workspaces modulares com finanças, notas e sinapses", Icon: ProjectsIcon, path: "/projects", color: MODULE_COLORS.projects },
  { id: "wishlist", name: "Wishlist", desc: "Lista o que queres comprar ou fazer", Icon: WishlistIcon, path: "/wishlist", color: MODULE_COLORS.wishlist },
  { id: "finance", name: "Financeiro", desc: "Saldo vivo, sequências e relatório do mês", Icon: FinanceIcon, path: "/finance", color: MODULE_COLORS.finance },
  { id: "vinted", name: "Vinted", desc: "A Central, no mesmo sítio: semana, anúncios, vendas e mensagens", Icon: VintedIcon, path: "/vinted", color: MODULE_COLORS.vinted },
];

function emitNav() {
  try { window.dispatchEvent(new Event(NAV_EVENT)); } catch (e) {}
}

export function loadHubOrder() {
  try {
    var raw = JSON.parse(localStorage.getItem(ORDER_KEY) || "[]");
    if (!Array.isArray(raw) || !raw.length) return MODULES.slice();
    var map = {};
    MODULES.forEach(function(m) { map[m.id] = m; });
    var out = [];
    raw.forEach(function(id) {
      if (map[id]) { out.push(map[id]); delete map[id]; }
    });
    MODULES.forEach(function(m) { if (map[m.id]) out.push(m); });
    return out;
  } catch (e) {
    return MODULES.slice();
  }
}

export function saveHubOrder(list) {
  var ids = list.map(function(m) { return m.id; });
  try {
    localStorage.setItem(ORDER_KEY, JSON.stringify(ids));
  } catch (e) {}
  emitNav();
  patchPrefs({ hubOrder: ids, hubHidden: loadHidden() });
}

export function loadHidden() {
  try {
    var raw = JSON.parse(localStorage.getItem(HIDDEN_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    var known = {};
    MODULES.forEach(function(m) { known[m.id] = true; });
    return raw.filter(function(id) { return known[id]; });
  } catch (e) {
    return [];
  }
}

export function saveHidden(ids) {
  try { localStorage.setItem(HIDDEN_KEY, JSON.stringify(ids)); } catch (e) {}
  emitNav();
  patchPrefs({
    hubHidden: ids,
    hubOrder: loadHubOrder().map(function(m) { return m.id; }),
  });
}

export function visibleModules() {
  var hidden = loadHidden();
  var set = {};
  hidden.forEach(function(id) { set[id] = true; });
  return loadHubOrder().filter(function(m) { return !set[m.id]; });
}

export function navActive(path, pathname) {
  if (path === "/") return pathname === "/";
  if (path === "/projects") {
    return pathname.indexOf("/projects") === 0 || pathname.indexOf("/synapse") === 0;
  }
  if (path === "/vinted") return pathname.indexOf("/vinted") === 0;
  return pathname === path || pathname.indexOf(path + "/") === 0;
}
