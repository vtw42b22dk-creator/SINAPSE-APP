import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, Navigate } from "react-router-dom";
import * as synapseStore from "../lib/synapseStore";
import * as projectModuleStore from "../lib/projectModuleStore";
import Synapse from "./Synapse";
import { ProjectInvestments, ProjectNotes, ProjectAnalytics, ProjectInventory } from "../components/ProjectModules";
import { ProjectStock } from "../components/ProjectStock";

import { moduleColor, tint } from "../lib/theme";
import { PageLoader } from "../components/PageLoader";
import { LeftIcon, ModuleIcon } from "../components/icons";
import { InlineName } from "../components/InlineName";
import { useCloudSync } from "../lib/useCloudSync";
import { pauseCloudPull, isCloudPullPaused } from "../lib/cloudSyncGuard";
import { onSync } from "../lib/syncEvents";
import { useProjectNav } from "../components/AppShell";

var ACCENT = moduleColor("projects");

var PW_CSS = [
  ".pw{display:flex;flex-direction:column;color:var(--text);overflow:hidden}",
  ".pw-head{position:relative;z-index:60;flex-shrink:0;display:flex;align-items:center;gap:14px;padding:22px 32px 16px}",
  ".pw-t{min-width:0;flex:1}",
  ".pw-t h1{font-size:24px;font-weight:400;letter-spacing:-.02em;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".pw-t p{margin-top:1px;max-width:80ch;font-size:13.5px;line-height:1.4;color:var(--faint);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".pw-t .is-editing{white-space:normal;overflow:visible}",
  "#root .pw-hbtn{width:38px;height:38px;padding:0;flex-shrink:0}",
  ".pw-main-in{flex:1;min-width:0;min-height:0;overflow:hidden;position:relative}",
  "@media(max-width:1199px){.pw-head{padding:calc(env(safe-area-inset-top) + 18px) 22px 12px}#root .pw-hbtn{width:42px;height:42px}}",
  "@media(max-width:719px){.pw-head{padding:calc(env(safe-area-inset-top) + 14px) 14px 10px;gap:12px}.pw-t h1{font-size:21px}}",
].join("");

var LAST_MODULE_KEY = "sinapse-project-module-v1";

function readLastModules() {
  try { return JSON.parse(localStorage.getItem(LAST_MODULE_KEY) || "{}"); } catch (e) { return {}; }
}

function lastModuleFor(projectId) {
  var map = readLastModules();
  return map[projectId] || "";
}

function rememberModule(projectId, moduleId) {
  if (!projectId || !moduleId) return;
  var map = readLastModules();
  if (map[projectId] === moduleId) return;
  map[projectId] = moduleId;
  try { localStorage.setItem(LAST_MODULE_KEY, JSON.stringify(map)); } catch (e) {}
}

function firstActiveModule(modules) {
  var order = ["documents", "investments", "notes", "analytics", "inventory", "stock"];
  for (var i = 0; i < order.length; i++) {
    if (modules[order[i]]) return order[i];
  }
  return "documents";
}

function preferredModule(project) {
  var mods = (project && project.modules) || synapseStore.DEFAULT_MODULES;
  var last = lastModuleFor(project && project.id);
  if (last && mods[last]) return last;
  return firstActiveModule(mods);
}

export default function ProjectWorkspace() {
  var navigate = useNavigate();
  var params = useParams();
  var projectId = params.projectId;
  var moduleId = params.moduleId;
  var projectsS = useState([]);
  var projects = projectsS[0], setProjects = projectsS[1];
  var loadedS = useState(false);
  var loaded = loadedS[0], setLoaded = loadedS[1];
  var addOpenS = useState(false);
  var addOpen = addOpenS[0], setAddOpen = addOpenS[1];

  useEffect(function() {
    synapseStore.loadProjects().then(function(list) {
      setProjects(list);
      setLoaded(true);
    });
  }, []);

  useEffect(function() {
    if (!projectId) return;
    projectModuleStore.pullProjectModules(projectId);
  }, [projectId]);

  useCloudSync({
    tables: ["synapse_projects", "project_investments", "project_notes", "project_kpis", "project_inventory", "project_stock"],
    intervalMs: 2500,
    shouldSkip: function() {
      return !loaded || isCloudPullPaused("synapse_projects") || isCloudPullPaused("project_stock");
    },
    onPull: function() {
      return Promise.all([
        synapseStore.loadProjects().then(setProjects),
        projectId ? projectModuleStore.pullProjectModules(projectId) : Promise.resolve(),
      ]);
    },
  });

  useEffect(function() {
    if (!loaded) return;
    return onSync(function() {
      synapseStore.loadProjects().then(setProjects);
      if (projectId) projectModuleStore.pullProjectModules(projectId);
    });
  }, [loaded, projectId]);

  var project = useMemo(function() {
    return projects.find(function(p) { return p.id === projectId; }) || null;
  }, [projects, projectId]);

  var activeModules = useMemo(function() {
    if (!project) return [];
    return synapseStore.MODULE_META.filter(function(m) { return project.modules && project.modules[m.id]; });
  }, [project]);

  var inactiveModules = useMemo(function() {
    if (!project) return [];
    return synapseStore.MODULE_META.filter(function(m) { return !(project.modules && project.modules[m.id]); });
  }, [project]);

  var resolvedModule = moduleId;
  if (project && (!moduleId || !project.modules || !project.modules[moduleId])) {
    resolvedModule = preferredModule(project);
  }

  useEffect(function() {
    if (!project || !moduleId) return;
    if (!project.modules || !project.modules[moduleId]) return;
    rememberModule(project.id, moduleId);
  }, [project, moduleId]);

  function goModule(id) {
    navigate("/projects/" + projectId + "/" + id);
  }

  function disableModule(e, id) {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    if (!project || !project.modules || !project.modules[id]) return;
    var enabled = Object.keys(project.modules).filter(function(k) { return project.modules[k]; });
    if (enabled.length <= 1) return;
    var meta = synapseStore.MODULE_META.find(function(m) { return m.id === id; });
    var label = meta ? meta.label : "este módulo";
    if (!window.confirm("Remover " + label + " do menu? Os dados ficam guardados e podes voltar a adicionar.")) return;
    var nextMods = Object.assign({}, project.modules);
    nextMods[id] = false;
    var nextProjects = projects.map(function(p) {
      return p.id === project.id ? Object.assign({}, p, { modules: nextMods, updated: Date.now() }) : p;
    });
    setProjects(nextProjects);
    pauseCloudPull(6000, "synapse_projects");
    synapseStore.saveProjects(nextProjects);
    if (moduleId === id) {
      navigate("/projects/" + projectId + "/" + firstActiveModule(nextMods));
    }
  }

  function enableModule(id) {
    if (!project || !id || (project.modules && project.modules[id])) return;
    var nextMods = Object.assign({}, project.modules);
    nextMods[id] = true;
    var nextProjects = projects.map(function(p) {
      return p.id === project.id ? Object.assign({}, p, { modules: nextMods, updated: Date.now() }) : p;
    });
    setProjects(nextProjects);
    setAddOpen(false);
    pauseCloudPull(6000, "synapse_projects");
    synapseStore.saveProjects(nextProjects);
    navigate("/projects/" + projectId + "/" + id);
  }

  function toggleAdd() {
    setAddOpen(function(open) { return !open; });
  }

  useProjectNav(project ? {
    projectId: project.id,
    name: project.name,
    color: tint(project.color || ACCENT),
    moduleId: moduleId,
    addOpen: addOpen,
    modules: activeModules.map(function(m) {
      return { id: m.id, label: m.label, icon: <ModuleIcon id={m.id} size={16} /> };
    }),
    extras: inactiveModules.map(function(m) {
      return { id: m.id, label: m.label, icon: <ModuleIcon id={m.id} size={16} /> };
    }),
    goModule: goModule,
    enableModule: enableModule,
    disableModule: disableModule,
    toggleAdd: toggleAdd,
  } : null);

  if (!loaded) {
    return (
      <div className="pl-screen">
        <PageLoader accent={ACCENT} label="Projeto" />
      </div>
    );
  }

  if (!project) {
    return <Navigate to="/projects" replace />;
  }

  if (!moduleId || resolvedModule !== moduleId) {
    return <Navigate to={"/projects/" + projectId + "/" + (resolvedModule || firstActiveModule(project.modules))} replace />;
  }

  function renameProject(name) {
    var nextName = (name || "").trim();
    if (!nextName || nextName === project.name) return;
    var nextProjects = projects.map(function(p) {
      return p.id === project.id ? Object.assign({}, p, { name: nextName, updated: Date.now() }) : p;
    });
    setProjects(nextProjects);
    pauseCloudPull(6000, "synapse_projects");
    synapseStore.saveProjects(nextProjects);
  }

  function renameDescription(description) {
    var nextProjects = projects.map(function(p) {
      return p.id === project.id ? Object.assign({}, p, { description: description || "", updated: Date.now() }) : p;
    });
    setProjects(nextProjects);
    pauseCloudPull(6000, "synapse_projects");
    synapseStore.saveProjects(nextProjects);
  }

  function renderModule() {
    if (moduleId === "documents") {
      return <Synapse projectId={projectId} embedded />;
    }
    if (moduleId === "investments") return <ProjectInvestments projectId={projectId} />;
    if (moduleId === "notes") return <ProjectNotes projectId={projectId} />;
    if (moduleId === "analytics") return <ProjectAnalytics projectId={projectId} />;
    if (moduleId === "inventory") return <ProjectInventory projectId={projectId} />;
    if (moduleId === "stock") return <ProjectStock projectId={projectId} />;
    return null;
  }

  return (
    <div className="pw">
      <style>{PW_CSS}</style>
      <header className="pw-head">
        <button type="button" className="pw-hbtn" onClick={function() { navigate("/projects"); }} title="Projetos" aria-label="Voltar aos projetos"><LeftIcon size={18} /></button>
        <div className="pw-t">
          <InlineName tag="h1" value={project.name} onSave={renameProject} />
          <InlineName
            tag="p"
            multiline
            allowEmpty
            placeholder="Adicionar descrição"
            title="Duplo clique para editar a descrição"
            value={project.description || ""}
            onSave={renameDescription}
          />
        </div>
      </header>
      <main className="pw-main-in">{renderModule()}</main>
    </div>
  );
}
