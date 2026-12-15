var EVENT = "sinapse-sync";

export function emitSync(table, extra) {
  if (typeof window === "undefined" || !window.dispatchEvent) return;
  var detail = { table: table || "*", at: Date.now() };
  if (extra && typeof extra === "object") {
    Object.keys(extra).forEach(function(key) { detail[key] = extra[key]; });
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: detail }));
}

export function onSync(fn) {
  function handler(e) { fn(e && e.detail ? e.detail : { table: "*" }); }
  window.addEventListener(EVENT, handler);
  return function() { window.removeEventListener(EVENT, handler); };
}
