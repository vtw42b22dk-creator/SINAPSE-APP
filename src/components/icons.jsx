/** Ícones de traço usados nos botões das páginas; herdam a cor do texto. */
function Stroke(props) {
  var s = props.size || 16;
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={props.w || 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, display: "block" }}>
      <path d={props.d} />
    </svg>
  );
}

export function CheckIcon(p) { return <Stroke size={p.size} w={2.6} d="M5 12.5l4.5 4.5L19 7.5" />; }
export function CloseIcon(p) { return <Stroke size={p.size} d="M6 6l12 12M18 6L6 18" />; }
export function PlusIcon(p) { return <Stroke size={p.size} d="M12 5v14M5 12h14" />; }
export function MinusIcon(p) { return <Stroke size={p.size} d="M5 12h14" />; }
export function PencilIcon(p) { return <Stroke size={p.size} d="M4 20l1-4.2L16.6 4.2a1.7 1.7 0 0 1 2.4 0l.8.8a1.7 1.7 0 0 1 0 2.4L8.2 19 4 20zM14.5 6.5l3 3" />; }
export function TrashIcon(p) { return <Stroke size={p.size} d="M4.5 7h15M9.5 7V4.8c0-.4.4-.8.8-.8h3.4c.4 0 .8.4.8.8V7M6.5 7l.8 12c0 .6.5 1 1 1h7.4c.5 0 1-.4 1-1l.8-12M10.3 11v5M13.7 11v5" />; }
export function LeftIcon(p) { return <Stroke size={p.size} d="M14.5 6l-6 6 6 6" />; }
export function RightIcon(p) { return <Stroke size={p.size} d="M9.5 6l6 6-6 6" />; }
export function ArrowIcon(p) { return <Stroke size={p.size} d="M7 17L17 7M9 7h8v8" />; }
export function SearchIcon(p) { return <Stroke size={p.size} d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" />; }
export function ClockIcon(p) { return <Stroke size={p.size} d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5V12l3 2" />; }
export function SunIcon(p) { return <Stroke size={p.size} d="M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />; }
export function InboxIcon(p) { return <Stroke size={p.size} d="M4 13l2.6-7.2c.2-.5.6-.8 1.1-.8h8.6c.5 0 .9.3 1.1.8L20 13v5c0 .6-.4 1-1 1H5c-.6 0-1-.4-1-1v-5zM4 13h4.5c.3 1.7 1.7 3 3.5 3s3.2-1.3 3.5-3H20" />; }
export function FolderIcon(p) { return <Stroke size={p.size} d="M3.5 7.500c0-.8.7-1.5 1.5-1.500h4.200l2 2.200H19c.8 0 1.5.7 1.5 1.500V17c0 .8-.7 1.5-1.5 1.500H5c-.8 0-1.5-.7-1.5-1.500V7.500z" />; }
export function PinIcon(p) { return <Stroke size={p.size} d="M9 4h6l-.8 5.5 3.3 3.500h-11l3.3-3.500L9 4zM12 13v7" />; }
export function GridIcon(p) { return <Stroke size={p.size} d="M4.5 4.500h6v6h-6zM13.5 4.500h6v6h-6zM4.5 13.500h6v6h-6zM13.5 13.500h6v6h-6z" />; }
export function ListIcon(p) { return <Stroke size={p.size} d="M4.5 6.500h15M4.5 12h15M4.5 17.500h15" />; }
export function MenuIcon(p) { return <Stroke size={p.size} d="M4 7h16M4 12h16M4 17h10" />; }
export function CopyIcon(p) { return <Stroke size={p.size} d="M9 9h10v10H9zM15 9V5H5v10h4" />; }
export function MoreIcon(p) { return <Stroke size={p.size} w={3} d="M6 12h.01M12 12h.01M18 12h.01" />; }
export function PlayIcon(p) { return <Stroke size={p.size} d="M8 5.500l10.5 6.500L8 18.500z" />; }
export function PauseIcon(p) { return <Stroke size={p.size} w={2.6} d="M8.5 6v12M15.5 6v12" />; }
export function StarIcon(p) { return <Stroke size={p.size} d="M12 4l2.5 5.1 5.5.8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.5-.8L12 4z" />; }
export function ExpandIcon(p) { return <Stroke size={p.size} d="M14 5h5v5M10 19H5v-5M19 5l-6 6M5 19l6-6" />; }
export function ResetIcon(p) { return <Stroke size={p.size} d="M4.5 12a7.5 7.5 0 1 0 2.4-5.500M4.5 4.500v4h4" />; }
export function TagIcon(p) { return <Stroke size={p.size} d="M4 11.5V5c0-.6.4-1 1-1h6.500l8.1 8.100c.5.5.5 1.3 0 1.800l-5.7 5.700c-.5.5-1.3.5-1.8 0L4 11.500zM8.3 8.300h.01" />; }
export function ChipIcon(p) { return <Stroke size={p.size} d="M7 7h10v10H7zM10 3.500V7M14 3.500V7M10 17v3.500M14 17v3.500M3.5 10H7M3.5 14H7M17 10h3.500M17 14h3.5" />; }
export function CodeIcon(p) { return <Stroke size={p.size} d="M8.5 7.500L4 12l4.5 4.500M15.5 7.500L20 12l-4.5 4.500M13.5 5.500l-3 13" />; }
export function UploadIcon(p) { return <Stroke size={p.size} d="M12 15.500V5M7.5 9L12 4.5 16.5 9M5 19.500h14" />; }
export function EyeIcon(p) { return <Stroke size={p.size} d="M2.8 12S6 5.5 12 5.5 21.2 12 21.2 12 18 18.5 12 18.5 2.8 12 2.8 12zM12 14.700a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.400z" />; }
export function LinkIcon(p) { return <Stroke size={p.size} d="M10 14a3.8 3.8 0 0 0 5.400 0l3-3a3.800 3.800 0 0 0-5.400-5.400l-1 1M14 10a3.800 3.800 0 0 0-5.400 0l-3 3A3.800 3.800 0 0 0 11 18.400l1-1" />; }
export function FileIcon(p) { return <Stroke size={p.size} d="M7 4h6.500L18 8.500V19c0 .6-.4 1-1 1H7c-.6 0-1-.4-1-1V5c0-.6.400-1 1-1zM13.500 4v4.500H18" />; }
export function CursorIcon(p) { return <Stroke size={p.size} d="M5.500 4.500l13 6.200-5.600 1.900-2.300 5.900-5.100-14z" />; }
export function JoinIcon(p) { return <Stroke size={p.size} d="M7 4.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM17 14.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM8.800 8.800l6.400 6.400" />; }
export function BranchIcon(p) { return <Stroke size={p.size} d="M6.500 4v9.500c0 1.700 1.300 3 3 3H15M17.500 14a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z" />; }
export function PaletteIcon(p) { return <Stroke size={p.size} d="M12 4a8 8 0 1 0 0 16c1.300 0 1.900-.9 1.700-1.900-.3-1.500.5-2.600 2-2.600H17a3 3 0 0 0 3-3C20 7.600 16.400 4 12 4zM8.500 12h.01M10.500 8.300h.01M14.800 8.500h.01" />; }
export function FitIcon(p) { return <Stroke size={p.size} d="M4.500 9V5.500c0-.6.4-1 1-1H9M15 4.500h3.500c.6 0 1 .4 1 1V9M19.500 15v3.500c0 .6-.4 1-1 1H15M9 19.500H5.500c-.6 0-1-.4-1-1V15" />; }
export function HelpIcon(p) { return <Stroke size={p.size} d="M9.200 9a2.900 2.900 0 0 1 5.700.7c0 2-2.900 2.300-2.900 4.300M12 17.500h.01" />; }
export function UpIcon(p) { return <Stroke size={p.size} d="M12 19V6M6.500 11.500L12 6l5.500 5.500" />; }
export function DownIcon(p) { return <Stroke size={p.size} d="M12 5v13M6.500 12.500L12 18l5.500-5.500" />; }

/** Ícones dos módulos de um projeto, por id. */
var MODULE_ICONS = {
  "vt-overview": "M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z",
  "vt-mensagens": "M4 5h16v11H10l-4 4v-4H4zM8 9h8M8 12.5h5",
  "vt-venda": "M4 4h8l8 8-8 8-8-8zM8 8h.01",
  "vt-analise": "M5 20v-7M12 20V5M19 20v-10",
  "vt-compra": "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4.5 4.5M11 8v6M8 11h6",
  documents: "M12 9.500a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM5.5 19.500a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.400zM18.5 19.500a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.400zM10.7 9.200l-4 6M13.3 9.200l4 6",
  investments: "M4 17l5.5-5.5 3.5 3.500L20 8M15 8h5v5",
  notes: "M6 4h12v16H6zM9.5 8.500h5M9.5 12h5M9.5 15.500h3",
  analytics: "M5 20v-7M10 20V5M15 20v-10M20 20v-4",
  inventory: "M4 8l8-4 8 4v8l-8 4-8-4V8zM4 8l8 4 8-4M12 12v8",
  stock: "M5.5 8.500h13l1 11h-15l1-11zM9 8.500V7a3 3 0 0 1 6 0v1.5",
};

export function ModuleIcon(props) {
  return <Stroke size={props.size} d={MODULE_ICONS[props.id] || MODULE_ICONS.notes} />;
}

/** Ícones dos projetos de foco. A chave é o símbolo que já está guardado em cada projeto. */
var FOCUS_ICONS = {
  "◈": "M12 6.500C10 5 7.500 4.700 5 5.600v12.800c2.500-.9 5-.6 7 .9 2-1.500 4.500-1.800 7-.9V5.600c-2.500-.9-5-.6-7 .9zM12 6.500v12.800",
  "◷": "M12 4.200a7.800 7.800 0 1 0 0 15.600 7.800 7.800 0 0 0 0-15.600zM12 8v4.300l2.800 1.700",
  "✦": "M12 4l1.900 6.100L20 12l-6.100 1.900L12 20l-1.900-6.100L4 12l6.100-1.900L12 4z",
  "◇": "M9.500 4h5M10.500 4v5.500l-4.700 8.100A1.600 1.600 0 0 0 7.200 20h9.600a1.600 1.600 0 0 0 1.400-2.400l-4.700-8.100V4M8 15h8",
  "⌘": "M8.500 7.500L4 12l4.500 4.500M15.500 7.500L20 12l-4.500 4.500M13.500 5.500l-3 13",
  "€": "M17 7.200a6.500 6.500 0 1 0 0 9.600M4.500 10.500h8M4.500 13.500h7",
  "▦": "M5 5h5.500v5.500H5zM13.500 5H19v5.500h-5.500zM5 13.500h5.500V19H5zM13.500 13.500H19V19h-5.500z",
  "◉": "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 12h.01",
  "✎": "M4 20l1-4.200L16.600 4.200a1.700 1.700 0 0 1 2.400 0l.8.8a1.700 1.700 0 0 1 0 2.400L8.200 19 4 20z",
  "◆": "M7 4.500h10V20l-5-4-5 4V4.500z",
};

export function FocusGlyph(props) {
  return <Stroke size={props.size} d={FOCUS_ICONS[props.glyph] || FOCUS_ICONS["◈"]} />;
}
