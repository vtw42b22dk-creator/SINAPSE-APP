/** Guarda porque é que a sessão acabou, para o ecrã de entrada o poder explicar. */
var END_KEY = "sinapse-auth-end";
var WEEK = 7 * 24 * 3600 * 1000;

export var SESSION_END_EVENT = "sinapse-auth-end";

function note(entry) {
  try { localStorage.setItem(END_KEY, JSON.stringify(Object.assign({ at: Date.now() }, entry))); } catch { /* sem espaço */ }
  try { window.dispatchEvent(new Event(SESSION_END_EVENT)); } catch { /* sem janela */ }
}

export function noteManualSignOut() {
  note({ code: "manual" });
}

export function clearSessionEnd() {
  try { localStorage.removeItem(END_KEY); } catch { /* nada */ }
}

export function sessionEnd() {
  try {
    var entry = JSON.parse(localStorage.getItem(END_KEY) || "null");
    if (!entry || !entry.at || Date.now() - entry.at > WEEK) return null;
    return entry;
  } catch {
    return null;
  }
}

export function sessionEndText(entry) {
  if (!entry) return "";
  var code = String(entry.code || "") + " " + String(entry.message || "");
  if (entry.code === "manual") return "";
  if (/already.?used/i.test(code)) {
    return "A sessão foi renovada noutro sítio com o mesmo token e o Supabase fechou-a por segurança. O bot do Vinted no Chrome recebe esta sessão; se ele a renovar sozinho, isto repete-se.";
  }
  if (/not.?found|session_not_found|refresh_token_not_found|revoked/i.test(code)) {
    return "A sessão foi terminada noutro sítio, por exemplo no «Sair» do Vinted Hub, que fecha a conta em todos os aparelhos.";
  }
  return "O Supabase recusou renovar a sessão" + (entry.message ? ": " + entry.message : ".");
}

function isRefresh(url) {
  return url.indexOf("/auth/v1/token") >= 0 && url.indexOf("refresh_token") >= 0;
}

export function watchedFetch(input, init) {
  var url = typeof input === "string" ? input : input && input.url ? String(input.url) : String(input || "");
  return fetch(input, init).then(function(res) {
    if (!res.ok && res.status >= 400 && res.status < 500 && isRefresh(url)) {
      res.clone().json().then(function(body) {
        note({ code: body && (body.error_code || body.code || body.error) || "", message: body && (body.msg || body.message || body.error_description) || "", status: res.status });
      }).catch(function() {
        note({ code: "", message: "", status: res.status });
      });
    }
    return res;
  });
}
