import { useNavigate } from "react-router-dom";
import { LeftIcon } from "./icons";

export function HubBack(props) {
  var navigate = useNavigate();
  if (!props.onClick) return null;
  return (
    <button
      type="button"
      className="hub-back"
      onClick={function() { if (props.onClick) props.onClick(); else navigate("/"); }}
      aria-label={props.label || "Voltar"}
    >
      <LeftIcon size={15} />
      {props.label || "Voltar"}
    </button>
  );
}
