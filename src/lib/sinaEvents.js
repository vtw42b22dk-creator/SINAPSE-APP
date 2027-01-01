var EVENT = "sinapse-sina-open";

/** Abre o painel da Sina a partir de qualquer ponto da app. */
export function openSina() {
  window.dispatchEvent(new Event(EVENT));
}

export function onSinaOpen(fn) {
  window.addEventListener(EVENT, fn);
  return function() { window.removeEventListener(EVENT, fn); };
}
