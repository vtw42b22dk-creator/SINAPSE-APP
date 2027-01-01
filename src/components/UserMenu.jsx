import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../lib/AuthContext";

var CSS = [
  ".um{position:relative;flex-shrink:0}",
  ".um-btn{display:flex;align-items:center;gap:10px;height:44px;padding:0 14px 0 6px;border:1px solid var(--line-2);border-radius:999px;background:var(--card);color:var(--text);font-size:14px;cursor:pointer}",
  ".um-btn:hover{border-color:rgba(255,255,255,.22)}",
  ".um-av{display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:50%;background:var(--raise);font-size:12px;color:var(--text)}",
  ".um-name{max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".um-btn svg{color:var(--faint);transition:transform var(--dur) var(--ease)}",
  ".um-btn[aria-expanded='true'] svg{transform:rotate(180deg)}",
  ".um-menu{position:absolute;right:0;top:calc(100% + 8px);z-index:60;width:230px;padding:6px;border:1px solid var(--line-2);border-radius:16px;background:var(--pop);box-shadow:var(--shadow-pop);animation:appearUp var(--dur) var(--ease) both}",
  ".um-mail{margin:0;padding:10px 12px;font-size:12.5px;color:var(--faint);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".um-item{display:block;width:100%;min-height:40px;padding:0 12px;border:none;border-radius:10px;background:transparent;color:var(--text);font-size:14px;text-align:left;cursor:pointer}",
  ".um-item:hover{background:var(--hover)}",
  ".um-item.is-out{color:var(--neg)}",
  "@media(max-width:719px){.um-btn{padding:0 6px}.um-name,.um-btn svg{display:none}}",
].join("");

export default function UserMenu() {
  var auth = useAuth();
  var navigate = useNavigate();
  var openS = useState(false);
  var open = openS[0], setOpen = openS[1];
  var ref = useRef(null);
  var email = auth.user && auth.user.email ? auth.user.email : "";
  var name = email ? email.split("@")[0] : "Martim";
  name = name.charAt(0).toUpperCase() + name.slice(1);

  useEffect(function() {
    if (!open) return undefined;
    function onDown(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }
    function onKey(e) { if (e.key === "Escape") setOpen(false); }
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return function() {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function go(to) {
    setOpen(false);
    navigate(to);
  }

  return (
    <div className="um" ref={ref}>
      <style>{CSS}</style>
      <button type="button" className="um-btn" aria-haspopup="menu" aria-expanded={open} aria-label={"Conta de " + name} onClick={function() { setOpen(!open); }}>
        <span className="um-av" aria-hidden="true">{name.slice(0, 2).toUpperCase()}</span>
        <span className="um-name">{name}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open ? (
        <div className="um-menu" role="menu">
          {email ? <p className="um-mail">{email}</p> : null}
          <button type="button" role="menuitem" className="um-item" onClick={function() { go({ pathname: "/", search: "?view=settings" }); }}>Definições</button>
          <button type="button" role="menuitem" className="um-item" onClick={function() { go("/relatorio"); }}>Relatório do dia</button>
          <button type="button" role="menuitem" className="um-item is-out" onClick={function() { auth.signOut(); }}>Sair</button>
        </div>
      ) : null}
    </div>
  );
}
