import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Segmented from "../components/Segmented";
import { CheckIcon, CopyIcon } from "../components/icons";
import { MODULE_ENTRY_CSS } from "../lib/pageMotion";
import { FINANCE_SEQUENCES } from "../lib/financeSequences";
import {
  applyQuickCapture,
  canAutoSave,
  parseAmount,
  parseQuickSearch,
  quickBaseUrl,
} from "../lib/quickCapture";

var CSS = [
  ".qa-page{height:100%;min-height:0;overflow-y:auto;color:var(--text)}",
  ".qa-two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:start;max-width:1120px}",
  ".qa-card{min-width:0;padding:22px;border:1px solid var(--line);border-radius:var(--radius-lg);background:var(--card)}",
  ".qa-card h2{font-size:18px;font-weight:400;line-height:1.3}",
  ".qa-val{display:flex;align-items:baseline;gap:10px;margin:26px 0 12px;padding-bottom:12px;border-bottom:1px solid var(--line-2)}",
  ".qa-val:focus-within{border-bottom-color:var(--mc)}",
  ".qa-val input{flex:1;min-width:0;padding:0;border:none;background:none;color:var(--text);font-family:var(--font);font-weight:300;letter-spacing:-.04em;outline:none}",
  "#root .qa-val input{font-size:54px!important;line-height:1.15}",
  ".qa-val span{font-size:30px;font-weight:300;color:var(--faint)}",
  ".qa-in{width:100%;min-height:46px}",
  ".qa-go{width:100%;min-height:50px;margin-top:22px;font-size:16px!important}",
  ".qa-err{margin-top:12px;font-size:14.5px;color:var(--neg)}",
  ".qa-ok{display:flex;flex-direction:column;align-items:flex-start;gap:6px}",
  ".qa-ok i{display:flex;align-items:center;justify-content:center;width:54px;height:54px;margin-bottom:12px;border-radius:50%;background:var(--lime);color:var(--on-lime)}",
  ".qa-ok strong{font-size:38px;font-weight:300;letter-spacing:-.035em;line-height:1.15}",
  ".qa-ok p{font-size:15.5px;line-height:1.5;color:var(--muted)}",
  ".qa-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:20px}",
  ".qa-ol{margin:14px 0 0;padding:0;list-style:none;counter-reset:qa}",
  ".qa-ol li{counter-increment:qa;display:flex;gap:13px;padding:11px 0;border-top:1px solid var(--line);font-size:15px;line-height:1.5;color:var(--muted)}",
  ".qa-ol li:first-child{border-top:none}",
  ".qa-ol li::before{content:counter(qa);flex-shrink:0;width:24px;height:24px;border-radius:50%;background:rgba(255,255,255,.08);color:var(--text);font-size:13px;line-height:24px;text-align:center}",
  ".qa-ol b{font-weight:450;color:var(--text)}",
  ".qa-url{margin-top:12px;padding:14px 16px;border:1px solid var(--line);border-radius:var(--radius-md);background:var(--inset);font-size:14px;line-height:1.6;word-break:break-all;color:var(--muted)}",
  ".qa-url b{font-weight:450;color:var(--mc)}",
  ".qa-note{margin-top:14px;font-size:14px;line-height:1.55;color:var(--faint)}",
  ".qa-note code{font-family:inherit;color:var(--muted)}",
  "@media(max-width:1199px){.qa-two{grid-template-columns:minmax(0,1fr)}}",
  "@media(max-width:719px){.qa-two{gap:12px}.qa-card{padding:18px}.qa-card .ui-seg{width:100%}.qa-card .ui-seg button{flex:1}}",
].join("");

function eur(n) {
  if (!isFinite(n)) return "";
  return n.toLocaleString("pt-PT", { style: "currency", currency: "EUR" });
}

function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
  return Promise.reject();
}

export default function QuickAdd() {
  var loc = useLocation();
  var navigate = useNavigate();
  var parsed = useMemo(function() { return parseQuickSearch(loc.search); }, [loc.search]);
  var kindS = useState(parsed.kind || "expense");
  var kind = kindS[0], setKind = kindS[1];
  var seqS = useState(parsed.sequence || FINANCE_SEQUENCES[0].id);
  var seq = seqS[0], setSeq = seqS[1];
  var titleS = useState(parsed.title || "");
  var title = titleS[0], setTitle = titleS[1];
  var amountS = useState(isFinite(parsed.amount) ? String(parsed.amount) : "");
  var amount = amountS[0], setAmount = amountS[1];
  var statusS = useState(canAutoSave(parsed) ? "saving" : "idle");
  var status = statusS[0], setStatus = statusS[1];
  var resultS = useState(null);
  var result = resultS[0], setResult = resultS[1];
  var copiedS = useState(false);
  var copied = copiedS[0], setCopied = copiedS[1];

  useEffect(function() {
    if (!canAutoSave(parsed)) return;
    var cancelled = false;
    setStatus("saving");
    applyQuickCapture(parsed).then(function(res) {
      if (cancelled) return;
      setResult(res);
      setStatus(res.ok ? "ok" : "err");
    }).catch(function() {
      if (cancelled) return;
      setResult({ ok: false, error: "Não foi possível guardar." });
      setStatus("err");
    });
    return function() { cancelled = true; };
  }, [loc.search]);

  function saveNow(next) {
    setStatus("saving");
    applyQuickCapture(next).then(function(res) {
      setResult(res);
      setStatus(res.ok ? "ok" : "err");
      if (res.ok) {
        setTitle("");
        setAmount("");
      }
    }).catch(function() {
      setResult({ ok: false, error: "Não foi possível guardar." });
      setStatus("err");
    });
  }

  function submitAmount() {
    var val = parseAmount(amount);
    if (!title.trim()) { setResult({ ok: false, error: "Escreve o título." }); setStatus("err"); return; }
    if (!isFinite(val) || val < 0) { setResult({ ok: false, error: "Indica o valor." }); setStatus("err"); return; }
    saveNow({ kind: kind, sequence: seq, title: title.trim(), amount: val, day: parsed.day, notes: parsed.notes, category: parsed.category });
  }

  function addAnother() {
    setStatus("idle");
    setResult(null);
    setTitle("");
    setAmount("");
  }

  function copyTemplate() {
    copyText(quickBaseUrl() + "?kind=KIND&seq=SEQ&title=TITLE&amount=AMOUNT").then(function() {
      setCopied(true);
      setTimeout(function() { setCopied(false); }, 1800);
    }).catch(function() {});
  }

  return (
    <div className="qa-page" data-scrollable>
      <style>{MODULE_ENTRY_CSS + CSS}</style>
      <div className="ui-page">
        <header className="ui-head"><h1 className="mod-h1">Captura rápida</h1></header>
        <main className="ui-page-body">
          <div className="qa-two">
            {status === "ok" && result ? (
              <section className="qa-card qa-ok" role="status">
                <i><CheckIcon size={24} /></i>
                {isFinite(result.amount) ? <strong>{eur(result.amount)}</strong> : null}
                <p>{result.title}</p>
                <p>{result.duplicate ? "Já estava guardado em " : "Guardado em "}{[result.label, result.sequenceLabel].filter(Boolean).join(", ")}</p>
                <div className="qa-row">
                  <button type="button" className="is-primary" onClick={addAnother}>Juntar outro</button>
                  <button type="button" className="ui-line-btn" onClick={function() { navigate("/finance"); }}>Ver no Financeiro</button>
                </div>
              </section>
            ) : (
              <form className="qa-card" onSubmit={function(e) { e.preventDefault(); submitAmount(); }}>
                <Segmented label="Tipo" value={kind} onChange={setKind} options={[{ id: "expense", label: "Gasto" }, { id: "income", label: "Recurso" }]} />
                <label className="qa-val">
                  <input value={amount} onChange={function(e) { setAmount(e.target.value); }} placeholder="0,00" aria-label="Valor em euros" inputMode="decimal" autoFocus />
                  <span aria-hidden="true">€</span>
                </label>
                <label><span className="ui-lbl">{kind === "income" ? "De onde veio" : "Em quê"}</span>
                  <input className="ui-in qa-in" value={title} onChange={function(e) { setTitle(e.target.value); }} placeholder={kind === "income" ? "Venda na Vinted" : "Almoço"} /></label>
                <p className="ui-lbl">Onde entra</p>
                <div className="ui-chips">
                  {FINANCE_SEQUENCES.map(function(s) {
                    return <button key={s.id} type="button" className={"ui-chip" + (seq === s.id ? " is-on" : "")} aria-pressed={seq === s.id} title={s.hint} onClick={function() { setSeq(s.id); }}>{s.name}</button>;
                  })}
                </div>
                {status === "err" && result && result.error ? <p className="qa-err" role="alert">{result.error}</p> : null}
                <button type="submit" className="is-primary qa-go" disabled={status === "saving"}>{status === "saving" ? "A guardar" : "Guardar"}</button>
              </form>
            )}

            <section className="qa-card">
              <h2>Atalho no iPhone</h2>
              <ol className="qa-ol">
                <li><span>Abre a app <b>Atalhos</b> e carrega em <b>+</b>.</span></li>
                <li><span>Junta <b>Escolher do menu</b> com Recurso e Gasto.</span></li>
                <li><span>Dentro de cada um, outro menu com Projeto pessoal e Geral.</span></li>
                <li><span>Junta <b>Pedir entrada</b> de texto para o título e outra de número para o valor.</span></li>
                <li><span>Acaba com <b>URL</b> e <b>Abrir URLs</b>, usando o endereço em baixo.</span></li>
              </ol>
              <p className="qa-url">{quickBaseUrl()}?kind=<b>KIND</b>&seq=<b>SEQ</b>&title=<b>TITLE</b>&amount=<b>AMOUNT</b></p>
              <p className="qa-note">Troca as palavras a cor pelas variáveis do atalho. KIND é <code>income</code> para recurso ou <code>expense</code> para gasto. SEQ é <code>projeto</code> ou <code>geral</code>. Precisas de ter a sessão iniciada no iPhone.</p>
              <div className="qa-row">
                <button type="button" className="ui-line-btn" onClick={copyTemplate}>{copied ? <CheckIcon size={15} /> : <CopyIcon size={16} />}{copied ? "Copiado" : "Copiar endereço"}</button>
              </div>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
