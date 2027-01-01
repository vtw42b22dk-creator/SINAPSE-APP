import { Component } from "react";
import Mark from "./Mark";

var CSS = [
  ".eb{display:flex;align-items:center;justify-content:center;min-height:100dvh;padding:24px;background:var(--bg);color:var(--text);font-family:var(--font)}",
  ".eb-card{width:min(460px,100%);padding:32px;border:1px solid var(--line);border-radius:var(--radius-xl);background:var(--card)}",
  ".eb h1{margin:22px 0 8px;font-size:28px;font-weight:400;letter-spacing:-.022em;line-height:1.2}",
  ".eb p{font-size:15.5px;line-height:1.55;color:var(--muted)}",
  ".eb pre{margin:18px 0 0;padding:14px 16px;border-radius:var(--radius-md);background:var(--inset);font-family:ui-monospace,Menlo,monospace;font-size:13px;line-height:1.5;color:var(--muted);white-space:pre-wrap;overflow-wrap:anywhere;max-height:180px;overflow:auto}",
  ".eb-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:22px}",
].join("");

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error: error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="eb" role="alert">
        <style>{CSS}</style>
        <div className="eb-card">
          <Mark size={40} />
          <h1>Algo correu mal</h1>
          <p>O que já tinhas guardado continua guardado. Recarrega a página para voltar.</p>
          <pre>{String(this.state.error.message || this.state.error)}</pre>
          <div className="eb-row">
            <button type="button" className="is-primary" onClick={function() { window.location.reload(); }}>Recarregar</button>
            <button type="button" className="ui-line-btn" onClick={function() { window.location.hash = "#/"; window.location.reload(); }}>Ir para o início</button>
          </div>
        </div>
      </div>
    );
  }
}
