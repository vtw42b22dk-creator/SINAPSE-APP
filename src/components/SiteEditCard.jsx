import { useEffect, useState } from "react";
import {
  bare, cancelSite, closeSiteCard, confirmSite, drive, onSiteJob, saveGithubToken, setSitePedido, siteJob,
  SITE_SECRET_URL, SITE_TOKEN_URL,
} from "../lib/siteEdit";

var CSS = [
  ".se-card{width:100%;box-sizing:border-box;padding:16px;border-radius:20px;background:var(--pop);border:1px solid var(--line-2);box-shadow:var(--shadow-pop);color:var(--text);font-family:var(--font);font-size:13.5px;line-height:1.5}",
  ".se-top{display:flex;align-items:center;gap:8px;margin:0 0 8px}",
  ".se-k{font-size:12px;color:var(--muted)}",
  ".se-dot{width:8px;height:8px;border-radius:50%;background:var(--mc);flex-shrink:0}",
  ".se-dot.is-busy{animation:sePulse 1.3s ease-in-out infinite}",
  ".se-dot.is-bad{background:var(--neg)}",
  "@keyframes sePulse{0%,100%{opacity:.35}50%{opacity:1}}",
  ".se-t{margin:0 0 8px;font-size:16px;color:var(--text)}",
  ".se-time{margin-left:6px;font-size:13px;color:var(--muted);font-variant-numeric:tabular-nums}",
  ".se-p{margin:0 0 10px;color:var(--muted)}",
  ".se-p a,.se-note a{color:var(--mc)}",
  ".se-area{width:100%;box-sizing:border-box;min-height:64px;resize:vertical;padding:9px 10px;border-radius:12px;border:1px solid var(--line-2);background:var(--inset);color:var(--text);font:inherit;outline:none;margin:0 0 10px}",
  ".se-in{width:100%;box-sizing:border-box;padding:9px 10px;border-radius:12px;border:1px solid var(--line-2);background:var(--inset);color:var(--text);font:inherit;outline:none}",
  ".se-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}",
  ".se-btn{border:none;border-radius:10px;min-height:38px;padding:0 14px;cursor:pointer;font-size:13.5px;background:var(--lime);color:var(--on-lime)}",
  ".se-btn.is-soft{background:rgba(255,255,255,.07);color:var(--text)}",
  ".se-btn.is-go{background:var(--lime);color:var(--on-lime)}",
  ".se-btn:disabled{opacity:.5;cursor:default}",
  ".se-link{color:var(--mc);font-size:12.5px;text-decoration:none;margin-left:auto}",
  ".se-files{list-style:none;margin:0 0 10px;padding:0;display:flex;flex-direction:column;gap:4px}",
  ".se-file{display:flex;gap:8px;font-family:ui-monospace,Menlo,monospace;font-size:12.5px;color:rgba(255,255,255,.78)}",
  ".se-file b{font-weight:400;color:var(--pos)}",
  ".se-file i{font-style:normal;color:var(--neg)}",
  ".se-diff{margin:0 0 10px;padding:10px;border-radius:12px;background:var(--inset);font-family:ui-monospace,Menlo,monospace;font-size:12px;line-height:1.5;white-space:pre-wrap;word-break:break-word;max-height:260px;overflow:auto}",
  ".se-diff .is-add{color:var(--pos)}",
  ".se-diff .is-del{color:var(--neg)}",
  ".se-diff .is-at{color:rgba(255,255,255,.4)}",
  ".se-bar{height:3px;border-radius:3px;background:rgba(255,255,255,.08);overflow:hidden;margin:0 0 10px}",
  ".se-bar span{display:block;height:100%;width:35%;background:var(--mc);border-radius:3px;animation:seSlide 1.6s ease-in-out infinite}",
  "@keyframes seSlide{0%{transform:translateX(-100%)}100%{transform:translateX(300%)}}",
  ".se-note{margin:8px 0 0;font-size:12.5px;color:var(--muted)}",
].join("\n");

function clock(ms) {
  var total = Math.max(0, Math.floor(ms / 1000));
  var min = Math.floor(total / 60);
  var sec = total % 60;
  return min + ":" + (sec < 10 ? "0" : "") + sec;
}

function DiffView(props) {
  var lines = String(props.patch || "").split("\n");
  return (
    <pre className="se-diff">
      {lines.map(function(line, index) {
        var kind = line.charAt(0) === "+" ? "is-add" : line.charAt(0) === "-" ? "is-del" : line.indexOf("@@") === 0 ? "is-at" : "";
        return <span key={index} className={kind}>{line + "\n"}</span>;
      })}
    </pre>
  );
}

/** Cartão das alterações ao site: cada passo que muda alguma coisa espera por um «sim» do Martim. */
export default function SiteEditCard(props) {
  var jobS = useState(siteJob);
  var job = jobS[0], setJob = jobS[1];
  var nowS = useState(function() { return Date.now(); });
  var now = nowS[0], setNow = nowS[1];
  var tokenS = useState("");
  var token = tokenS[0], setToken = tokenS[1];
  var diffS = useState(false);
  var showDiff = diffS[0], setShowDiff = diffS[1];
  var workS = useState(false);
  var working = workS[0], setWorking = workS[1];
  var onLine = props.onLine;

  useEffect(function() {
    drive();
    return onSiteJob(function(next) {
      setJob(next);
      if (!next || next.stage !== "rever") setShowDiff(false);
    });
  }, [setJob, setShowDiff]);

  var busy = !!job && (job.stage === "a-preparar" || job.stage === "a-publicar");
  useEffect(function() {
    if (!busy) return undefined;
    var timer = setInterval(function() { setNow(Date.now()); }, 1000);
    return function() { clearInterval(timer); };
  }, [busy, setNow]);

  if (!job) return null;

  function act(step) {
    if (working) return;
    setWorking(true);
    Promise.resolve(step()).then(function(line) {
      setWorking(false);
      if (line && onLine) onLine(line, false);
    }).catch(function(error) {
      setWorking(false);
      if (onLine) onLine(error && error.message ? error.message : "Não consegui.", true);
    });
  }

  function saveToken(event) {
    event.preventDefault();
    var saved = saveGithubToken(token);
    if (!saved) {
      if (onLine) onLine("Essa chave não parece do GitHub. Começa por github_pat_.", true);
      return;
    }
    setToken("");
    if (onLine) onLine("Chave do GitHub guardada na tua conta, cifrada.", false);
  }

  var undo = job.kind === "undo";
  var body = null;
  if (job.stage === "chave") {
    body = (
      <>
        <p className="se-t">Preciso de uma chave do GitHub</p>
        <p className="se-p">
          Para a Sina mexer no site, <a href={SITE_TOKEN_URL} target="_blank" rel="noreferrer">cria uma chave</a> «fine-grained»:
          só o repositório SINAPSE-APP, com <b>Actions</b> e <b>Contents</b> em leitura e escrita. Fica guardada na tua conta, cifrada.
        </p>
        <form className="se-row" onSubmit={saveToken}>
          <input className="se-in" type="password" autoComplete="off" placeholder="github_pat_…" value={token}
            onChange={function(event) { setToken(event.target.value); }} aria-label="Chave do GitHub" style={{ flex: 1, minWidth: 0 }} />
          <button className="se-btn" type="submit">Guardar</button>
        </form>
        <p className="se-note">
          Só uma vez: no GitHub, <a href={SITE_SECRET_URL} target="_blank" rel="noreferrer">junta o segredo GEMINI_API_KEY</a> com a tua chave do Gemini, para a IA trabalhar lá.
        </p>
        <div className="se-row" style={{ marginTop: 10 }}>
          <button className="se-btn is-soft" type="button" onClick={function() { act(cancelSite); }}>Cancelar</button>
        </div>
      </>
    );
  } else if (job.stage === "confirmar") {
    body = (
      <>
        <p className="se-t">{undo ? "Desfazer no site?" : "Alterar o site?"}</p>
        {undo ? (
          <p className="se-p">{bare(job.pedido)}.</p>
        ) : (
          <textarea className="se-area" value={job.pedido} aria-label="O que mudar no site"
            onChange={function(event) { setSitePedido(event.target.value); }} />
        )}
        <div className="se-row">
          <button className="se-btn is-go" type="button" disabled={working} onClick={function() { act(confirmSite); }}>Sim, prepara</button>
          <button className="se-btn is-soft" type="button" onClick={function() { act(cancelSite); }}>Não</button>
        </div>
        <p className="se-note">Nada muda no site agora. Primeiro preparo e testo à parte; depois mostro-te o que mudou e só publico se disseres que sim.</p>
      </>
    );
  } else if (job.stage === "a-preparar") {
    body = (
      <>
        <p className="se-t">{undo ? "A preparar para desfazer" : "A preparar a alteração"} <span className="se-time">{clock(now - (job.started || job.at))}</span></p>
        <div className="se-bar"><span /></div>
        <p className="se-p">«{bare(job.pedido)}». O GitHub está a escrever o código, a fazer o build e a testar. Costuma levar 2 a 5 minutos. Podes continuar a usar o site.</p>
        <div className="se-row">
          <button className="se-btn is-soft" type="button" onClick={function() { act(cancelSite); }}>Parar</button>
          {job.runUrl ? <a className="se-link" href={job.runUrl} target="_blank" rel="noreferrer">Ver no GitHub</a> : null}
        </div>
      </>
    );
  } else if (job.stage === "rever") {
    body = (
      <>
        <p className="se-t">Pronto e testado. Publico?</p>
        <p className="se-p">{job.summary}</p>
        <ul className="se-files">
          {(job.files || []).map(function(file) {
            return <li key={file.name} className="se-file"><span>{file.name}</span><b>+{file.add}</b><i>−{file.del}</i></li>;
          })}
        </ul>
        {showDiff ? (job.files || []).map(function(file) { return <DiffView key={file.name} patch={file.patch} />; }) : null}
        <div className="se-row">
          <button className="se-btn is-go" type="button" disabled={working} onClick={function() { act(confirmSite); }}>Sim, publica</button>
          <button className="se-btn is-soft" type="button" onClick={function() { act(cancelSite); }}>Descartar</button>
          <button className="se-btn is-soft" type="button" onClick={function() { setShowDiff(!showDiff); }}>{showDiff ? "Esconder o código" : "Ver o código"}</button>
        </div>
      </>
    );
  } else if (job.stage === "a-publicar") {
    body = (
      <>
        <p className="se-t">A publicar <span className="se-time">{clock(now - (job.publishing || job.at))}</span></p>
        <div className="se-bar"><span /></div>
        <p className="se-p">{job.summary} O GitHub Pages está a atualizar o site.</p>
      </>
    );
  } else if (job.stage === "publicado") {
    body = (
      <>
        <p className="se-t">Já está no ar</p>
        <p className="se-p">{job.summary} Recarrega para veres.</p>
        <div className="se-row">
          <button className="se-btn is-go" type="button" onClick={function() { window.location.reload(); }}>Recarregar</button>
          <button className="se-btn is-soft" type="button" onClick={closeSiteCard}>Fechar</button>
        </div>
      </>
    );
  } else if (job.stage === "falhou") {
    body = (
      <>
        <p className="se-t">Não consegui</p>
        <p className="se-p">{job.error}</p>
        <div className="se-row">
          <button className="se-btn" type="button" disabled={working} onClick={function() { act(confirmSite); }}>Tentar outra vez</button>
          <button className="se-btn is-soft" type="button" onClick={function() { act(cancelSite); }}>Fechar</button>
          {job.runUrl ? <a className="se-link" href={job.runUrl} target="_blank" rel="noreferrer">Ver no GitHub</a> : null}
        </div>
      </>
    );
  }

  var dot = "se-dot" + (busy ? " is-busy" : "") + (job.stage === "falhou" ? " is-bad" : "");
  return (
    <section className="se-card" aria-live="polite" data-stage={job.stage}>
      <style>{CSS}</style>
      <div className="se-top">
        <span className={dot} aria-hidden="true" />
        <span className="se-k">Alterar o site</span>
      </div>
      {body}
    </section>
  );
}
