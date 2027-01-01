/** Controlo segmentado: options = [{ id, label }]. */
export default function Segmented(props) {
  return (
    <div className="ui-seg" role="group" aria-label={props.label}>
      {props.options.map(function(o) {
        var on = o.id === props.value;
        return <button key={o.id} type="button" className={on ? "is-on" : ""} aria-pressed={on} onClick={function() { props.onChange(o.id); }}>{o.label}</button>;
      })}
    </div>
  );
}
