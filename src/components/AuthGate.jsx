import { useEffect, useState } from "react";
import { emailLembrado, lembrarEmail, useAuth } from "../lib/AuthContext";
import Mark from "./Mark";
import { EyeIcon } from "./icons";
import { PageLoader } from "./PageLoader";
import { SESSION_END_EVENT, sessionEnd, sessionEndText } from "../lib/sessionWatch";

export default function AuthGate(props) {
  var auth = useAuth();
  var eS = useState(emailLembrado);
  var email = eS[0], setEmail = eS[1];
  var pS = useState("");
  var password = pS[0], setPassword = pS[1];
  var mS = useState("login");
  var mode = mS[0], setMode = mS[1];
  var errS = useState("");
  var error = errS[0], setError = errS[1];
  var busyS = useState(false);
  var busy = busyS[0], setBusy = busyS[1];
  var esperaS = useState(lerEspera);
  var esperaAte = esperaS[0], setEsperaAte = esperaS[1];
  var agoraS = useState(Date.now());
  var agora = agoraS[0], setAgora = agoraS[1];
  var falta = Math.max(0, Math.ceil((esperaAte - agora) / 1000));
  var verS = useState(false);
  var ver = verS[0], setVer = verS[1];
  var vistoS = useState(0);
  var setVisto = vistoS[1];
  var fim = sessionEnd();
  var porque = sessionEndText(fim);

  useEffect(function() {
    function mudou() { setVisto(function(n) { return n + 1; }); }
    window.addEventListener(SESSION_END_EVENT, mudou);
    return function() { window.removeEventListener(SESSION_END_EVENT, mudou); };
  }, [setVisto]);

  useEffect(function() {
    if (esperaAte <= Date.now()) return;
    var id = setInterval(function() { setAgora(Date.now()); }, 1000);
    return function() { clearInterval(id); };
  }, [esperaAte, setAgora]);

  if (auth && auth.loading) {
    return (
      <div className="pl-screen" style={{ minHeight: "100dvh" }}>
        <PageLoader label="Sinapse" />
      </div>
    );
  }

  if (auth && auth.user) return props.children;

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (lerEspera() > Date.now()) {
        setEsperaAte(lerEspera());
        setError("O servidor ainda não deixa entrar. Espera o tempo que está no botão.");
        setBusy(false);
        return;
      }
      var res = mode === "login" ? await auth.signIn(email, password) : await auth.signUp(email, password);
      if (res.error) {
        var seg = segundosDeEspera(res.error.message);
        if (seg) {
          var ate = Date.now() + seg * 1000;
          try { localStorage.setItem(ESPERA_KEY, String(ate)); } catch (e) {}
          setEsperaAte(ate);
        }
        setError(erroLogin(res.error.message, seg));
      }
      else if (mode === "signup" && !(res.data && res.data.session)) {
        lembrarEmail(email);
        setMode("login");
        setError("Conta criada. Abre o email de confirmação (vê também o spam) e depois entra aqui com a mesma password.");
      } else {
        lembrarEmail(email);
      }
    } catch (ex) {
      setError(ex.message || "Não foi possível autenticar.");
    }
    setBusy(false);
  }

  var ok = error && error.indexOf("Conta criada") >= 0;

  return (
    <div className="ag-wrap">
      <style>{AUTH_CSS}</style>
      <main className="ag-main">
        <p className="ag-brand"><Mark size={28} />Sinapse</p>
        <form className="ag-form" onSubmit={submit}>
          <h1>{mode === "login" ? saudacao() : "Criar conta"}</h1>
          <p className="ag-lead">{mode === "login" ? "Entra para continuares onde ficaste." : "Os teus dados ficam iguais em todos os aparelhos."}</p>
          {porque ? <p className="ag-msg is-warn"><b>Saíste da conta {quando(fim.at)}.</b> {porque}</p> : null}
          <label><span className="ui-lbl">Email</span>
            <input className="ui-in ag-in" value={email} onChange={function(e) { setEmail(e.target.value); }} type="email" required autoComplete="email" autoFocus={!email} /></label>
          <label><span className="ui-lbl">Password</span>
            <span className="ag-pass">
              <input className="ui-in ag-in" value={password} onChange={function(e) { setPassword(e.target.value); }} type={ver ? "text" : "password"} required minLength={6} autoFocus={Boolean(email)} autoComplete={mode === "login" ? "current-password" : "new-password"} />
              <button type="button" className={"ui-x" + (ver ? " is-on" : "")} aria-pressed={ver} aria-label="Mostrar password" title="Mostrar password" onClick={function() { setVer(!ver); }}><EyeIcon size={18} /></button>
            </span></label>
          {error ? <p className={"ag-msg " + (ok ? "is-pos" : "is-neg")} role="alert">{error}</p> : null}
          <button disabled={busy || falta > 0} type="submit" className="is-primary ag-go">
            {falta > 0 ? "Tenta em " + formatarEspera(falta) : busy ? "A entrar" : mode === "login" ? "Entrar" : "Criar conta"}
          </button>
          <button type="button" className="ag-switch" onClick={function() { setMode(mode === "login" ? "signup" : "login"); setError(""); }}>
            {mode === "login" ? "Ainda não tens conta? Cria uma" : "Já tens conta? Entra"}
          </button>
          {!auth.configured && <p className="ag-msg is-warn">Falta configurar o Supabase no ficheiro .env.</p>}
        </form>
      </main>
      <Painel />
    </div>
  );
}

function saudacao() {
  var h = new Date().getHours();
  if (h >= 5 && h < 12) return "Bom dia";
  return h >= 12 && h < 20 ? "Boa tarde" : "Boa noite";
}

var BARRAS = [34, 52, 41, 68, 47, 84, 58, 73, 45, 62, 38, 55];

/** Relógio, semana e barras: o ar da app antes de entrar. */
function Painel() {
  var nowS = useState(function() { return new Date(); });
  var now = nowS[0], setNow = nowS[1];
  useEffect(function() {
    var id = setInterval(function() { setNow(new Date()); }, 10000);
    return function() { clearInterval(id); };
  }, [setNow]);
  var segunda = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7);
  return (
    <aside className="ag-aside" aria-hidden="true">
      <div>
        <p className="ag-clock">{now.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" })}</p>
        <p className="ag-date">{now.toLocaleDateString("pt-PT", { weekday: "long", day: "numeric", month: "long" })}</p>
      </div>
      <div className="ag-bars">{BARRAS.map(function(h, i) { return <i key={i} className={i === 5 ? "is-on" : ""} style={{ height: h + "%", animationDelay: i * 45 + "ms" }} />; })}</div>
      <div className="ag-week">
        {["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].map(function(d, i) {
          var dia = new Date(segunda.getFullYear(), segunda.getMonth(), segunda.getDate() + i);
          return <p key={d} className={dia.getDate() === now.getDate() ? "is-on" : ""}>{d}<b>{dia.getDate()}</b></p>;
        })}
      </div>
    </aside>
  );
}

var ESPERA_KEY = "sinapse-login-espera";

function quando(at) {
  var d = new Date(at);
  var hora = d.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });
  var hoje = new Date().toDateString() === d.toDateString();
  return hoje ? "hoje às " + hora : "a " + d.toLocaleDateString("pt-PT", { day: "numeric", month: "short" }) + " às " + hora;
}

function lerEspera() {
  try { return Number(localStorage.getItem(ESPERA_KEY) || 0); } catch (e) { return 0; }
}

function segundosDeEspera(msg) {
  var texto = String(msg || "");
  var encontrado = texto.match(/(\d+)\s*second/i);
  if (encontrado) return Math.max(60, Number(encontrado[1]));
  if (/rate limit|too many requests|over_request/i.test(texto)) return 300;
  return 0;
}

function formatarEspera(seg) {
  var m = Math.floor(seg / 60);
  var s = seg % 60;
  if (m <= 0) return s + " s";
  return m + ":" + (s < 10 ? "0" : "") + s;
}

function erroLogin(msg, seg) {
  var texto = String(msg || "");
  if (/invalid login credentials/i.test(texto)) return "Email ou password errados.";
  if (/email not confirmed/i.test(texto)) return "A conta existe, mas o email ainda não foi confirmado. Abre o link que o Supabase enviou e entra outra vez.";
  if (/user already registered/i.test(texto)) return "Esta conta já existe. Entra com o email e a password.";
  if (seg) return "O servidor bloqueou entradas novas durante " + formatarEspera(seg) + ". Não carregues outra vez antes disso. No Chrome, recarrega a extensão 2.25.5 para ela deixar de pedir login sozinha.";
  return texto;
}

var AUTH_CSS = [
  ".ag-wrap{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);min-height:100dvh;color:var(--text);font-family:var(--font)}",
  ".ag-main{display:flex;flex-direction:column;padding:34px 40px 40px}",
  ".ag-brand{display:flex;align-items:center;gap:11px;font-size:20px}",
  ".ag-form{width:min(380px,100%);margin:auto;padding:32px 0;animation:appearUp var(--dur-slow) var(--ease) both}",
  ".ag-form h1{font-size:clamp(36px,3.4vw,46px);font-weight:350;letter-spacing:-.035em;line-height:1.1}",
  ".ag-lead{margin:10px 0 30px;font-size:16px;line-height:1.5;color:var(--muted)}",
  ".ag-in{width:100%}",
  "#root .ag-in{min-height:50px;font-size:16px}",
  ".ag-pass{position:relative;display:block}",
  ".ag-pass .ag-in{padding-right:54px}",
  ".ag-pass .ui-x{position:absolute;top:7px;right:7px}",
  ".ag-pass .ui-x.is-on{color:#dea0fa}",
  ".ag-msg{margin-top:16px;padding:12px 15px;border-radius:var(--radius-md);background:rgba(255,255,255,.06);font-size:14.5px;line-height:1.5;color:var(--muted)}",
  ".ag-msg b{font-weight:450;color:var(--text)}",
  ".ag-msg.is-warn{background:rgba(240,183,94,.11);color:#e6c48f}",
  ".ag-msg.is-neg{background:rgba(242,119,138,.12);color:#f5a0ae}",
  ".ag-msg.is-pos{background:rgba(95,208,138,.12);color:#8fdcae}",
  ".ag-lead+.ag-msg{margin:-10px 0 20px}",
  "#root .ag-go{width:100%;min-height:52px;margin-top:26px;font-size:16.5px}",
  ".ag-switch{display:block;width:100%;min-height:44px;margin-top:10px;border:none;background:none;color:var(--muted);font-size:15px;cursor:pointer}",
  ".ag-switch:hover{color:var(--text)}",
  ".ag-aside{display:flex;flex-direction:column;justify-content:space-between;gap:32px;margin:16px 16px 16px 0;padding:44px;border:1px solid var(--line);border-radius:32px;background:radial-gradient(90% 70% at 78% 100%,rgba(215,139,247,.17),transparent 70%),var(--card);overflow:hidden}",
  ".ag-clock{font-size:clamp(84px,10.5vw,158px);font-weight:250;letter-spacing:-.06em;line-height:.95;font-variant-numeric:tabular-nums}",
  ".ag-date{margin-top:14px;font-size:20px;font-weight:350;color:var(--muted)}",
  ".ag-bars{display:flex;flex:1;align-items:flex-end;justify-content:space-between;max-height:300px;min-height:120px}",
  ".ag-bars i{width:16px;border-radius:99px;background:linear-gradient(180deg,#a568c0 0%,rgba(120,72,142,.75) 45%,rgba(90,56,106,.12) 100%);transform-origin:bottom;animation:agBar .7s var(--ease) both}",
  ".ag-bars i.is-on{width:26px;background:linear-gradient(180deg,#eebcff 0%,#d78bf7 32%,#9c5bb9 78%,#c982e8 100%)}",
  "@keyframes agBar{from{transform:scaleY(.1);opacity:0}}",
  ".ag-week{display:grid;grid-template-columns:repeat(7,1fr);gap:8px}",
  ".ag-week p{display:flex;flex-direction:column;align-items:center;gap:5px;padding:12px 0;border-radius:16px;font-size:13.5px;color:var(--muted)}",
  ".ag-week b{font-size:19px;font-weight:400;color:var(--text)}",
  ".ag-week .is-on{background:var(--lime);color:var(--on-lime)}",
  ".ag-week .is-on b{color:inherit}",
  "@media(max-width:1023px){.ag-wrap{grid-template-columns:minmax(0,1fr)}.ag-aside{display:none}}",
  "@media(max-width:719px){.ag-main{padding:max(24px,env(safe-area-inset-top)) 22px 28px}.ag-form{padding:24px 0}}",
].join("");
