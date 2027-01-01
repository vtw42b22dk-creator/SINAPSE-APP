import Mark from "./Mark";

var CSS = [
  "@keyframes plLeft{0%,60%,100%{transform:none}30%{transform:translateX(-3px)}}",
  "@keyframes plRight{0%,60%,100%{transform:none}30%{transform:translateX(3px)}}",
  ".pl-screen{display:flex;flex:1;align-items:center;justify-content:center;width:100%;height:100%;min-height:100%}",
  ".pl-wrap{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;width:100%;min-height:240px;padding:60px 20px;animation:appearIn .5s var(--ease) .15s both}",
  ".pl-wrap .sh-mark{overflow:visible}",
  ".pl-wrap .sh-mark path:first-child{animation:plLeft 1.5s var(--ease) infinite}",
  ".pl-wrap .sh-mark path:last-child{animation:plRight 1.5s var(--ease) infinite}",
  ".pl-wrap p{font-size:14.5px;color:var(--muted)}",
].join("");

export function PageLoader(props) {
  return (
    <div className="pl-wrap" aria-busy="true" aria-label="A carregar">
      <style>{CSS}</style>
      <Mark size={46} />
      <p>{props.label || "A carregar"}</p>
    </div>
  );
}
