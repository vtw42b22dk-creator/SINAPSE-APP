import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import * as synapseStore from "../lib/synapseStore";
import * as projectModuleStore from "../lib/projectModuleStore";
import * as tasksStore from "../lib/tasksStore";
import { MODULE_ENTRY_CSS } from "../lib/pageMotion";
import { PageLoader } from "../components/PageLoader";
import { ChipIcon, CloseIcon, CodeIcon, FolderIcon, GridIcon, ListIcon, ModuleIcon, PinIcon, PlusIcon, TagIcon, TrashIcon } from "../components/icons";
import { InlineName } from "../components/InlineName";
import { moduleColor, PALETTE, tint } from "../lib/theme";
import { useCloudSync } from "../lib/useCloudSync";
import { isCloudPullPaused, pauseCloudPull } from "../lib/cloudSyncGuard";
import { onSync } from "../lib/syncEvents";
import { patchPrefs } from "../lib/prefsStore";

var ACCENT = moduleColor("projects");

var PIN_KEY = "sinapse-pinned-projects-v1";
var VIEW_KEY = "sinapse-projects-view-v1";

var PRESETS = [
  { id: "full", label: "Completo", mods: { documents: true, investments: true, notes: true, analytics: true, inventory: true, stock: true } },
  { id: "stock", label: "Loja", mods: { documents: false, investments: false, notes: false, analytics: false, inventory: false, stock: true } },
  { id: "fin", label: "Financeiro", mods: { documents: true, investments: true, notes: false, analytics: true, inventory: true, stock: false } },
  { id: "simple", label: "Sem finanças", mods: { documents: true, investments: false, notes: true, analytics: false, inventory: false, stock: false } },
];

function loadPins() {
  try { return JSON.parse(localStorage.getItem(PIN_KEY) || "[]"); } catch (e) { return []; }
}
function savePins(arr) {
  try { localStorage.setItem(PIN_KEY, JSON.stringify(arr)); } catch (e) {}
  patchPrefs({ projectPins: arr });
}

var PROJ_CSS = [
  ".pj-page{min-height:100%;color:var(--text)}",
  ".pj-viewtog{display:inline-flex;padding:3px;border:1px solid var(--line-2);border-radius:var(--radius-sm);background:var(--inset)}",
  ".pj-viewtog button{display:flex;align-items:center;justify-content:center;width:34px;height:30px;padding:0;border:none;border-radius:7px;background:transparent;color:var(--faint);cursor:pointer}",
  ".pj-viewtog button:hover{color:var(--text)}",
  ".pj-viewtog button.on{background:var(--raise);color:var(--text)}",
  ".pj-top-actions{display:flex;align-items:center;gap:8px}",
  ".pj-sum{margin-bottom:18px;font-size:14px;color:var(--muted)}",
  ".pj-sum b{color:var(--text);font-weight:450}",
  ".pj-sech{margin:0 0 12px;font-size:18px;font-weight:400}",
  ".pj-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px}",
  ".pj-list{display:flex;flex-direction:column;gap:9px}",
  ".pj-grid+.pj-sech,.pj-list+.pj-sech{margin-top:28px}",
  ".pj-card{position:relative;display:flex;flex-direction:column;min-height:214px;padding:18px;cursor:pointer}",
  ".pj-card-ic{display:flex;align-items:center;justify-content:center;width:42px;height:42px;flex-shrink:0;border-radius:12px;background:color-mix(in srgb,var(--pc) 16%,transparent);color:var(--pc)}",
  ".pj-card-top{display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:14px}",
  ".pj-card-name{font-size:18px;font-weight:450;line-height:1.3;cursor:text;overflow-wrap:anywhere}",
  ".pj-card-desc{margin-top:4px;font-size:14px;line-height:1.5;color:var(--muted);display:-webkit-box;-webkit-line-clamp:2;line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
  ".pj-card-desc.is-editing{display:block;-webkit-line-clamp:unset;line-clamp:unset;overflow:visible}",
  ".pj-mods{display:flex;gap:9px;color:var(--faint)}",
  ".pj-card-foot{display:flex;align-items:center;gap:10px;margin-top:auto;padding-top:18px}",
  ".pj-card-foot .pj-mods{margin-left:auto}",
  ".pj-prog{display:flex;align-items:center;gap:10px;font-size:13px;color:var(--muted);white-space:nowrap}",
  ".pj-prog>i{display:block;width:64px;height:5px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden}",
  ".pj-prog>i>i{display:block;height:100%;border-radius:99px;background:var(--lime)}",
  ".pj-act{display:flex;margin:-5px -6px 0 0}",
  ".pj-act .ui-x{width:32px;height:32px}",
  ".pj-act .is-pinned{color:var(--mc)}",
  ".pj-act .is-pinned svg{fill:currentColor}",
  "@media(hover:hover) and (pointer:fine){.pj-act .ui-x:not(.is-pinned){opacity:0}.pj-card:hover .ui-x,.pj-rowcard:hover .ui-x,.pj-act .ui-x:focus-visible{opacity:1}}",
  ".pj-rowcard{display:flex;align-items:center;gap:14px;padding:12px 14px;cursor:pointer}",
  ".pj-rowcard .pj-row-t{min-width:0;flex:1}",
  ".pj-rowcard .pj-card-name{font-size:16px}",
  ".pj-rowcard .pj-card-desc{margin-top:0;-webkit-line-clamp:1;line-clamp:1}",
  ".pj-rowcard .pj-act{margin:0}",
  ".pj-addcard{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;min-height:214px;cursor:pointer;font-size:14.5px}",
  ".pj-addcard:hover{border-color:rgba(255,255,255,.24)!important;color:var(--text)!important}",
  ".pj-empty{display:flex;flex-direction:column;align-items:center;padding:56px 24px;text-align:center}",
  ".pj-empty h2{font-size:20px;font-weight:400;color:var(--text)}",
  ".pj-empty p{margin:6px 0 18px;font-size:14.5px}",
  ".pj-hint{margin-top:9px;font-size:13.5px;line-height:1.5;color:var(--faint)}",
  ".pj-pal{display:flex;gap:10px;flex-wrap:wrap}",
  ".pj-pal button{width:30px;height:30px;min-height:0;padding:0;border:none;border-radius:50%;background:var(--c);cursor:pointer}",
  ".pj-pal button.on{box-shadow:0 0 0 3px var(--pop),0 0 0 5px var(--c)}",
  ".pj-mods-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}",
  ".pj-mods-grid button{display:flex;align-items:center;gap:10px;min-height:44px;padding:0 12px;border:1px solid var(--line-2);border-radius:12px;background:transparent;color:var(--muted);font-size:14px;text-align:left;cursor:pointer}",
  ".pj-mods-grid button:hover{color:var(--text)}",
  ".pj-mods-grid button.on{border-color:transparent;background:rgba(215,139,247,.16);color:#dea0fa}",
  "@media(max-width:1199px){.pj-top-actions{margin-left:auto!important}.pj-search{order:5!important;flex:1 1 100%!important}.pj-act .ui-x{width:42px;height:42px}.pj-act{margin:-8px -10px 0 0}.pj-pal button{width:36px;height:36px}}",
  "@media(max-width:719px){.pj-grid{grid-template-columns:1fr;gap:12px}.pj-card,.pj-addcard{min-height:0}.pj-addcard{padding:26px}.pj-rowcard .pj-mods,.pj-rowcard .pj-prog{display:none}}",
].join("");

function ProjectsIcon() {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
      <rect x="8" y="10" width="14" height="12" rx="3" stroke="currentColor" strokeWidth="2"/>
      <rect x="26" y="10" width="14" height="12" rx="3" stroke="currentColor" strokeWidth="2"/>
      <rect x="8" y="26" width="14" height="12" rx="3" stroke="currentColor" strokeWidth="2"/>
      <rect x="26" y="26" width="14" height="12" rx="3" stroke="currentColor" strokeWidth="2"/>
    </svg>
  );
}

export { ProjectsIcon };

function projectTypeMeta(p) {
  var t = ((p.name || "") + " " + (p.description || "")).toLowerCase();
  var color = tint(p.color || ACCENT);
  if (/hardware|chip|pcb|arduino|component|invent/i.test(t)) return { Icon: ChipIcon, tag: "Hardware", color: color };
  if (/resale|sneaker|sapatilha|venda|flip|streetwear|stock/i.test(t)) return { Icon: TagIcon, tag: "Revenda", color: color };
  if (/software|app|web|code|dev|saas/i.test(t)) return { Icon: CodeIcon, tag: "Software", color: color };
  return { Icon: FolderIcon, tag: "Projeto", color: color };
}

function stopCardOpen(e) {
  if (!e) return;
  e.stopPropagation();
  if (e.nativeEvent && e.nativeEvent.stopImmediatePropagation) {
    e.nativeEvent.stopImmediatePropagation();
  }
}

function RoiPill(props) {
  var roi = props.roi;
  return <span className={"ui-pill " + (roi >= 0 ? "is-pos" : "is-neg")}>ROI {(roi >= 0 ? "+" : "") + roi.toFixed(0) + "%"}</span>;
}

function Progress(props) {
  var st = props.stats || {};
  if (!st.total) return <span className="pj-prog">Sem tarefas</span>;
  var pct = Math.round(((st.total - st.pending) / st.total) * 100);
  return (
    <span className="pj-prog" title={pct + "% concluído"}>
      <i aria-hidden="true"><i style={{ width: pct + "%" }} /></i>
      {st.pending ? st.pending + " por fazer" : "Tudo feito"}
    </span>
  );
}

function CardActions(props) {
  return (
    <div className="pj-act" onClick={stopCardOpen} onPointerDown={stopCardOpen} onMouseDown={stopCardOpen}>
      <button type="button" className={"ui-x" + (props.pinned ? " is-pinned" : "")} title={props.pinned ? "Desafixar" : "Fixar"} aria-label={(props.pinned ? "Desafixar " : "Fixar ") + props.project.name} aria-pressed={props.pinned} onClick={props.onPin} onPointerDown={stopCardOpen} onMouseDown={stopCardOpen}><PinIcon /></button>
      <button type="button" className="ui-x is-del" title="Apagar" aria-label={"Apagar " + props.project.name} onClick={props.onDelete} onPointerDown={stopCardOpen} onMouseDown={stopCardOpen}><TrashIcon /></button>
    </div>
  );
}

function Mods(props) {
  return (
    <span className="pj-mods">
      {props.list.map(function(m) { return <span key={m.id} title={m.label}><ModuleIcon id={m.id} size={17} /></span>; })}
    </span>
  );
}

function CardText(props) {
  return (
    <>
      <InlineName tag="h2" className="pj-card-name" value={props.project.name} onSave={props.onRename} onSingleClick={props.onOpen} />
      <InlineName
        tag="p"
        className="pj-card-desc"
        multiline
        allowEmpty
        placeholder="Adicionar descrição"
        title="Duplo clique para editar a descrição"
        value={props.project.description || ""}
        onSave={props.onRenameDesc}
        onSingleClick={props.onOpen}
      />
    </>
  );
}

function ProjectCard(props) {
  var meta = props.meta, st = props.stats || {};
  return (
    <article className="pj-card" style={{ "--pc": meta.color }} onClick={props.onOpen}>
      <div className="pj-card-top">
        <div className="pj-card-ic" title={meta.tag}><meta.Icon size={21} /></div>
        <CardActions {...props} />
      </div>
      <CardText {...props} />
      <div className="pj-card-foot">
        <Progress stats={st} />
        {st.hasInvestments && <RoiPill roi={st.roi} />}
        <Mods list={props.activeMods} />
      </div>
    </article>
  );
}

function ProjectRow(props) {
  var meta = props.meta, st = props.stats || {};
  return (
    <article className="pj-rowcard" style={{ "--pc": meta.color }} onClick={props.onOpen}>
      <div className="pj-card-ic" title={meta.tag}><meta.Icon size={21} /></div>
      <div className="pj-row-t"><CardText {...props} /></div>
      <Mods list={props.activeMods} />
      <Progress stats={st} />
      {st.hasInvestments && <RoiPill roi={st.roi} />}
      <CardActions {...props} />
    </article>
  );
}

export default function Projects() {
  var navigate = useNavigate();
  var projectsS = useState([]);
  var projects = projectsS[0], setProjects = projectsS[1];
  var loadedS = useState(false);
  var loaded = loadedS[0], setLoaded = loadedS[1];
  var modalOpenS = useState(false);
  var modalOpen = modalOpenS[0], setModalOpen = modalOpenS[1];
  var nameS = useState("");
  var name = nameS[0], setName = nameS[1];
  var descS = useState("");
  var description = descS[0], setDescription = descS[1];
  var colorS = useState(PALETTE[0]);
  var color = colorS[0], setColor = colorS[1];
  var modulesS = useState(Object.assign({}, synapseStore.DEFAULT_MODULES));
  var modules = modulesS[0], setModules = modulesS[1];
  var statsS = useState({});
  var stats = statsS[0], setStats = statsS[1];
  var queryS = useState("");
  var query = queryS[0], setQuery = queryS[1];
  var viewS = useState(function() { try { return localStorage.getItem(VIEW_KEY) || "grid"; } catch (e) { return "grid"; } });
  var view = viewS[0], setView = viewS[1];
  var pinsS = useState(loadPins);
  var pins = pinsS[0], setPins = pinsS[1];
  var presetS = useState("full");
  var preset = presetS[0], setPreset = presetS[1];

  useEffect(function() {
    function onPrefs() { setPins(loadPins()); }
    window.addEventListener("sinapse-prefs", onPrefs);
    return function() {
      window.removeEventListener("sinapse-prefs", onPrefs);
    };
  }, []);

  useEffect(function() {
    synapseStore.loadProjects().then(function(list) {
      setProjects(list || []);
      setLoaded(true);
    });
  }, []);

  useCloudSync({
    tables: ["synapse_projects"],
    intervalMs: 2500,
    shouldSkip: function() { return !loaded || isCloudPullPaused("synapse_projects"); },
    onPull: function() {
      return synapseStore.loadProjects().then(function(list) {
        if (list && list.length) setProjects(list);
      });
    },
  });

  useEffect(function() {
    if (!loaded) return;
    return onSync(function(detail) {
      var table = detail && detail.table;
      if (table && table !== "*" && table !== "synapse_projects") return;
      synapseStore.loadProjects().then(function(list) {
        if (list && list.length) setProjects(list);
      });
    });
  }, [loaded]);

  useEffect(function() {
    if (!projects.length) return;
    Promise.all([
      tasksStore.loadTasks(),
      Promise.all(projects.map(function(p) {
        return projectModuleStore.loadInvestments(p.id).then(function(rows) {
          return { id: p.id, totals: projectModuleStore.investmentTotals(rows) };
        });
      })),
    ]).then(function(results) {
      var tasks = results[0], invRows = results[1], next = {};
      projects.forEach(function(p) {
        var inv = invRows.find(function(d) { return d.id === p.id; });
        var projTasks = tasks.filter(function(t) {
          return t.synapse_project_id === p.id && !tasksStore.isLongTerm(t);
        });
        var pending = projTasks.filter(function(t) { return t.column !== "done"; }).length;
        next[p.id] = {
          roi: inv ? inv.totals.roi : 0,
          net: inv ? inv.totals.net : 0,
          hasInvestments: inv ? inv.totals.injected > 0 || inv.totals.returned > 0 : false,
          pending: pending,
          total: projTasks.length,
        };
      });
      setStats(next);
    });
  }, [projects]);

  function setViewPersist(v) { setView(v); try { localStorage.setItem(VIEW_KEY, v); } catch (e) {} }

  function applyPreset(pr) {
    setPreset(pr.id);
    setModules(Object.assign({}, synapseStore.DEFAULT_MODULES, pr.mods));
  }

  function modulesForPreset(id) {
    var pr = PRESETS.find(function(p) { return p.id === id; }) || PRESETS[0];
    return Object.assign({}, synapseStore.DEFAULT_MODULES, pr.mods);
  }

  function togglePin(e, id) {
    e.stopPropagation();
    setPins(function(prev) {
      var next = prev.indexOf(id) >= 0 ? prev.filter(function(x) { return x !== id; }) : prev.concat([id]);
      savePins(next);
      return next;
    });
  }

  var filtered = useMemo(function() {
    var q = query.trim().toLowerCase();
    var list = projects.filter(function(p) {
      if (!q) return true;
      var meta = projectTypeMeta(p);
      var text = ((p.name || "") + " " + (p.description || "") + " " + meta.tag).toLowerCase();
      return text.indexOf(q) >= 0;
    });
    return list.slice().sort(function(a, b) {
      var pa = pins.indexOf(a.id) >= 0, pb = pins.indexOf(b.id) >= 0;
      if (pa !== pb) return pa ? -1 : 1;
      return (b.created || 0) - (a.created || 0) || (a.name || "").localeCompare(b.name || "");
    });
  }, [projects, query, pins]);

  var overview = useMemo(function() {
    var pending = 0, total = 0, withRoi = 0;
    filtered.forEach(function(p) {
      var st = stats[p.id];
      if (!st) return;
      pending += st.pending || 0;
      total += st.total || 0;
      if (st.hasInvestments) withRoi += 1;
    });
    return { pending: pending, total: total, withRoi: withRoi };
  }, [filtered, stats]);

  function toggleModule(id) {
    setPreset("custom");
    setModules(function(prev) {
      var next = Object.assign({}, prev);
      next[id] = !next[id];
      if (!Object.keys(next).some(function(k) { return next[k]; })) next.documents = true;
      return next;
    });
  }

  function openModal() {
    setColor(PALETTE[projects.length % PALETTE.length]);
    setPreset("full");
    setModules(modulesForPreset("full"));
    setModalOpen(true);
  }

  function createProject() {
    if (!name.trim()) return;
    var p = synapseStore.newProject(name.trim(), { description: description.trim(), modules: modules, color: color });
    var next = projects.concat([p]);
    setProjects(next);
    synapseStore.saveProjects(next);
    setName(""); setDescription(""); setColor(PALETTE[0]);
    setModules(Object.assign({}, synapseStore.DEFAULT_MODULES));
    setModalOpen(false);
    navigate("/projects/" + p.id);
  }

  function removeProject(e, p) {
    stopCardOpen(e);
    if (!window.confirm("Apagar o projeto \"" + p.name + "\"?")) return;
    var next = projects.filter(function(x) { return x.id !== p.id; });
    setProjects(next);
    pauseCloudPull(8000, "synapse_projects");
    synapseStore.deleteProject(p.id, projects).then(function(saved) {
      setProjects(saved);
    });
  }

  function openProject(p) { navigate("/projects/" + p.id); }

  function renameProject(id, name) {
    var nextName = (name || "").trim();
    if (!nextName) return;
    var next = projects.map(function(p) {
      return p.id === id ? Object.assign({}, p, { name: nextName, updated: Date.now() }) : p;
    });
    setProjects(next);
    pauseCloudPull(6000, "synapse_projects");
    synapseStore.saveProjects(next);
  }

  function renameDescription(id, description) {
    var next = projects.map(function(p) {
      return p.id === id ? Object.assign({}, p, { description: description || "", updated: Date.now() }) : p;
    });
    setProjects(next);
    pauseCloudPull(6000, "synapse_projects");
    synapseStore.saveProjects(next);
  }

  if (!loaded) {
    return (
      <div className="pl-screen">
        <PageLoader accent={ACCENT} label="Projetos" />
      </div>
    );
  }

  var pinnedItems = filtered.filter(function(p) { return pins.indexOf(p.id) >= 0; });
  var otherItems = filtered.filter(function(p) { return pins.indexOf(p.id) < 0; });
  var isSparse = filtered.length > 0 && filtered.length <= 4 && !query;
  var showSplitSections = pinnedItems.length > 0 && !query && filtered.length > 4;

  function renderAddCard() {
    if (!isSparse || view === "list") return null;
    return (
      <button type="button" key="add-card" className="pj-addcard" onClick={openModal}>
        <PlusIcon size={22} />
        <span>Novo projeto</span>
      </button>
    );
  }

  function renderItem(p) {
    var meta = projectTypeMeta(p);
    var activeMods = synapseStore.MODULE_META.filter(function(m) { return p.modules && p.modules[m.id]; });
    var pinned = pins.indexOf(p.id) >= 0;
    var common = {
      key: p.id, project: p, meta: meta, stats: stats[p.id], activeMods: activeMods, pinned: pinned,
      onOpen: function() { openProject(p); },
      onRename: function(name) { renameProject(p.id, name); },
      onRenameDesc: function(description) { renameDescription(p.id, description); },
      onDelete: function(e) { removeProject(e, p); },
      onPin: function(e) { togglePin(e, p.id); },
    };
    return view === "list" ? <ProjectRow {...common} /> : <ProjectCard {...common} />;
  }

  return (
    <div className="pj-page mod-main">
      <style>{MODULE_ENTRY_CSS + PROJ_CSS}</style>
      <div className="ui-page">
        <header className="ui-head">
          <h1 className="mod-h1">Projetos</h1>
          <div className="pj-search">
            <input type="search" value={query} onChange={function(e) { setQuery(e.target.value); }} placeholder="Procurar" aria-label="Procurar projetos" />
          </div>
          <div className="pj-top-actions">
            <div className="pj-viewtog" role="group" aria-label="Vista">
              <button type="button" className={view === "grid" ? "on" : ""} aria-pressed={view === "grid"} onClick={function() { setViewPersist("grid"); }} title="Grelha" aria-label="Grelha"><GridIcon /></button>
              <button type="button" className={view === "list" ? "on" : ""} aria-pressed={view === "list"} onClick={function() { setViewPersist("list"); }} title="Lista" aria-label="Lista"><ListIcon /></button>
            </div>
            <button type="button" className="pj-new" onClick={openModal}><PlusIcon />Novo projeto</button>
          </div>
        </header>

        <div className="ui-page-body">
          {filtered.length > 0 ? (
            <p className="pj-sum"><b>{filtered.length}</b> {filtered.length === 1 ? "projeto" : "projetos"}, <b>{overview.pending}</b> {overview.pending === 1 ? "tarefa" : "tarefas"} por fazer</p>
          ) : null}

          {filtered.length === 0 ? (
            <div className="pj-empty">
              <h2>{query ? "Nenhum projeto encontrado" : "Ainda sem projetos"}</h2>
              <p>{query ? "Experimenta outra palavra." : "Cada projeto junta notas, contas, metas e stock num só sítio."}</p>
              {query ? null : <button type="button" className="pj-new" onClick={openModal}>Criar projeto</button>}
            </div>
          ) : showSplitSections ? (
            <>
              <h2 className="pj-sech">Fixados</h2>
              <div className={view === "list" ? "pj-list" : "pj-grid"} data-stagger>{pinnedItems.map(renderItem)}</div>
              <h2 className="pj-sech">Todos</h2>
              <div className={view === "list" ? "pj-list" : "pj-grid"} data-stagger>{otherItems.map(renderItem)}</div>
            </>
          ) : (
            <div className={view === "list" ? "pj-list" : "pj-grid"} data-stagger>
              {filtered.map(renderItem)}
              {renderAddCard()}
            </div>
          )}
        </div>
      </div>

      {modalOpen && (
        <div className="ui-sheet-bg" onClick={function(e) { if (e.target === e.currentTarget) setModalOpen(false); }}>
          <div className="ui-sheet" role="dialog" aria-modal="true" aria-label="Novo projeto">
            <div className="ui-sheet-hd">
              <h2>Novo projeto</h2>
              <button type="button" className="ui-x" aria-label="Fechar" onClick={function() { setModalOpen(false); }}><CloseIcon size={18} /></button>
            </div>
            <div className="ui-sheet-body">
              <input className="tk-in ui-in" value={name} onChange={function(e) { setName(e.target.value); }} placeholder="Nome do projeto" aria-label="Nome do projeto"
                onKeyDown={function(e) { if (e.key === "Enter") createProject(); }} autoFocus />
              <textarea className="tk-in ui-in" style={{ marginTop: 8, resize: "vertical" }} value={description} onChange={function(e) { setDescription(e.target.value); }} placeholder="Descrição" aria-label="Descrição" rows={2} />
              <p className="ui-lbl">Tipo</p>
              <div className="ui-chips">
                {PRESETS.map(function(pr) {
                  return <button type="button" key={pr.id} className={"ui-chip" + (preset === pr.id ? " is-on" : "")} aria-pressed={preset === pr.id} onClick={function() { applyPreset(pr); }}>{pr.label}</button>;
                })}
              </div>
              {preset === "stock" ? (
                <p className="pj-hint">Loja completa: stock, vendas, custos extra, meta de lucro e gráficos por semana.</p>
              ) : null}
              <p className="ui-lbl">Cor</p>
              <div className="pj-pal">
                {PALETTE.map(function(c, idx) {
                  return <button type="button" key={c} className={color === c ? "on" : ""} style={{ "--c": tint(c) }} aria-label={"Cor " + (idx + 1)} aria-pressed={color === c} onClick={function() { setColor(c); }} />;
                })}
              </div>
              <p className="ui-lbl">O que vai ter</p>
              <div className="pj-mods-grid">
                {synapseStore.MODULE_META.map(function(m) {
                  return <button type="button" key={m.id} className={modules[m.id] ? "on" : ""} aria-pressed={!!modules[m.id]} onClick={function() { toggleModule(m.id); }} title={m.desc}><ModuleIcon id={m.id} size={18} />{m.label}</button>;
                })}
              </div>
            </div>
            <div className="ui-sheet-foot">
              <button type="button" className="pj-ghost" onClick={function() { setModalOpen(false); }}>Cancelar</button>
              <button type="button" className="pj-new" onClick={createProject}>Criar e abrir</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
