/** Símbolo da Sinapse: duas metades, uma branca e uma laranja. */
export default function Mark(props) {
  var size = props.size || 24;
  return (
    <svg className="sh-mark" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M11 3.1v17.8A9 9 0 0 1 11 3.1Z" fill="#F3F3F5" />
      <path d="M13 3.1a9 9 0 0 1 0 17.8V3.1Z" fill="#ff8c00" />
    </svg>
  );
}
