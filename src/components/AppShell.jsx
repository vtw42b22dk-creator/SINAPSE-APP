/* eslint-disable react-refresh/only-export-components, no-unused-vars, no-empty */
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/AuthContext";
import { ExitIcon, HomeIcon, NAV_EVENT, navActive, SettingsIcon, visibleModules } from "../lib/navModules.jsx";
import { COMPACT_BP } from "../lib/mobileUi";
import { openSina } from "../lib/sinaEvents";
import { VINTED_SECTIONS, vintedSectionFromPath } from "../lib/vintedNav";

var ShellContext = createContext(null);

export function useShell() {
  return useContext(ShellContext);
}

function projectNavKey(nav) {
  if (!nav) return "";
  var mods = (nav.modules || []).map(function(m) { return m.id; }).join(".");
  var extra = (nav.extras || []).map(function(m) { return m.id; }).join(".");
  return [nav.projectId, nav.moduleId, nav.name, nav.addOpen ? "1" : "0", mods, extra].join("|");
}

export function useProjectNav(payload) {
  var shell = useShell();
  var setRef = useRef(shell && shell.setProjectNav);
  setRef.current = shell && shell.setProjectNav;
  useEffect(function() {
    if (setRef.current) setRef.current(payload || null);
  });
  useEffect(function() {
    return function() {
      if (setRef.current) setRef.current(null);
    };
  }, []);
}

var COLLAPSE_KEY = "sinapse-shell-collapsed-v1";

function loadCollapsed() {
  try { return localStorage.getItem(COLLAPSE_KEY) === "1"; } catch (e) { return false; }
}

export function Mark(props) {
  var size = props.size || 24;
  return (
    <svg className="sh-mark" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M11 3.1v17.8A9 9 0 0 1 11 3.1Z" fill="#F3F3F5" />
      <path d="M13 3.1a9 9 0 0 1 0 17.8V3.1Z" fill="#B9DC3C" />
    </svg>
  );
}

function PanelIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="15" rx="4" />
      <path d="M9.5 4.5v15" />
    </svg>
  );
}

function Chevron() {
  return (
    <svg className="sh-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 15l6-6 6 6" />
    </svg>
  );
}

function wheelScroll(e) {
  var el = e.currentTarget;
  if (!el || el.scrollWidth <= el.clientWidth + 2) return;
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  var dy = e.deltaY;
  if (e.deltaMode === 1) dy *= 16;
  else if (e.deltaMode === 2) dy *= el.clientWidth;
  el.scrollLeft += dy;
  e.preventDefault();
}

function bindWheel(el) {
  if (!el || el._shWheel) return;
  el._shWheel = wheelScroll;
  el.addEventListener("wheel", wheelScroll, { passive: false });
}

function unbindWheel(el) {
  if (!el || !el._shWheel) return;
  el.removeEventListener("wheel", el._shWheel);
  el._shWheel = null;
}

function DockIconLink(props) {
  var className = "sh-link" + (props.on ? " is-on" : "");
  var icon = <span className="sh-ic">{props.icon}</span>;
  if (props.to) {
    return (
      <NavLink to={props.to} end={props.end} className={className} title={props.label} aria-label={props.label} aria-current={props.on ? "page" : undefined}>{icon}</NavLink>
    );
  }
  return (
    <button type="button" className={className} title={props.label} aria-label={props.label} aria-current={props.on ? "page" : undefined} onClick={props.onClick}>{icon}</button>
  );
}

export default function AppShell(props) {
  var loc = useLocation();
  var navigate = useNavigate();
  var auth = useAuth();
  var modsS = useState(visibleModules);
  var mods = modsS[0], setMods = modsS[1];
  var vwS = useState(typeof window !== "undefined" ? window.innerWidth : 1200);
  var isMobile = vwS[0] < COMPACT_BP;
  var colS = useState(loadCollapsed);
  var collapsed = colS[0], setCollapsed = colS[1];
  var projectNavRef = useRef(null);
  var navTickS = useState(0);
  var navTick = navTickS[0], setNavTick = navTickS[1];
  var dockRef = useRef(null);
  var trackRef = useRef(null);
  var thumbRef = useRef(null);
  var thumbReady = useRef(false);

  var setProjectNav = useCallback(function(payload) {
    var nextKey = projectNavKey(payload);
    var prevKey = projectNavKey(projectNavRef.current);
    projectNavRef.current = payload || null;
    if (nextKey !== prevKey) setNavTick(function(n) { return n + 1; });
  }, []);

  useEffect(function() {
    function refresh() { setMods(visibleModules()); }
    function onResize() { vwS[1](window.innerWidth); }
    window.addEventListener(NAV_EVENT, refresh);
    window.addEventListener("resize", onResize);
    return function() {
      window.removeEventListener(NAV_EVENT, refresh);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  var bindTrack = useCallback(function(el) {
    if (trackRef.current && trackRef.current !== el) unbindWheel(trackRef.current);
    trackRef.current = el;
    bindWheel(el);
  }, []);

  useEffect(function() {
    return function() { unbindWheel(trackRef.current); };
  }, []);

  useEffect(function() {
    if (!isMobile) return;
    var track = trackRef.current;
    if (!track) return;
    var active = track.querySelector(".sh-link.is-on");
    if (!active) return;
    var left = active.offsetLeft - (track.clientWidth - active.offsetWidth) / 2;
    var max = Math.max(0, track.scrollWidth - track.clientWidth);
    if (left < 0) left = 0;
    if (left > max) left = max;
    if (Math.abs(track.scrollLeft - left) < 4) return;
    track.scrollTo({ left: left, behavior: "smooth" });
  }, [loc.pathname, loc.search, mods, navTick, isMobile]);

  useLayoutEffect(function() {
    if (!isMobile) {
      thumbReady.current = false;
      return;
    }
    var track = trackRef.current;
    var thumb = thumbRef.current;
    if (!track || !thumb) return;
    var active = track.querySelector(".sh-link.is-on");
    if (!active) {
      thumb.style.opacity = "0";
      return;
    }
    var x = active.offsetLeft;
    var y = active.offsetTop;
    var first = !thumbReady.current;
    thumb.style.width = active.offsetWidth + "px";
    thumb.style.height = active.offsetHeight + "px";
    thumb.style.opacity = "1";
    thumb.style.transform = "translate3d(" + x + "px," + y + "px,0)";
    if (first) {
      void thumb.offsetWidth;
      thumb.classList.add("is-ready");
      thumbReady.current = true;
    }
  }, [loc.pathname, loc.search, mods, navTick, isMobile]);

  useEffect(function() {
    if (!isMobile) {
      var idle = document.querySelector(".shell");
      if (idle) idle.style.removeProperty("--sh-dock");
      return;
    }
    var el = dockRef.current;
    if (!el) return;
    function apply() {
      var rect = el.getBoundingClientRect();
      var space = Math.max(72, Math.ceil(window.innerHeight - rect.top));
      var shell = el.closest(".shell");
      if (shell) shell.style.setProperty("--sh-dock", space + "px");
    }
    apply();
    var ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(apply);
    if (ro) ro.observe(el);
    window.addEventListener("resize", apply);
    return function() {
      if (ro) ro.disconnect();
      window.removeEventListener("resize", apply);
    };
  }, [loc.pathname, navTick, isMobile]);

  function toggleCollapse() {
    setCollapsed(function(v) {
      var next = !v;
      try { localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0"); } catch (e) {}
      return next;
    });
  }

  var settingsOn = loc.pathname === "/" && /view=settings/.test(loc.search || "");
  var homeOn = loc.pathname === "/" && !settingsOn;
  var mini = collapsed && !isMobile;
  var projectNav = projectNavRef.current;
  var vintedOn = loc.pathname.indexOf("/vinted") === 0;
  var vintedSec = vintedOn ? vintedSectionFromPath(loc.pathname) : "";
  var projectOn = projectNav && loc.pathname.indexOf("/projects/") === 0;

  var ctx = {
    openNav: function() {},
    closeNav: function() {},
    navOpen: false,
    isMobile: isMobile,
    setProjectNav: setProjectNav,
  };

  function renderContext() {
    if (vintedOn) {
      return (
        <div className="sh-subtrack" data-dock-scroll aria-label="Secções da Vinted" ref={bindWheel}>
          {VINTED_SECTIONS.map(function(sec) {
            var active = vintedSec === sec.id;
            return (
              <NavLink
                key={sec.id}
                to={sec.path}
                end={sec.id === "overview"}
                className={"sh-chip" + (active ? " is-on" : "")}
                title={sec.label}
                aria-current={active ? "page" : undefined}
              >
                <span className="sh-sub-ic" aria-hidden="true">{sec.icon}</span>
                <span>{sec.label}</span>
              </NavLink>
            );
          })}
        </div>
      );
    }
    if (!projectOn) return null;
    var list = projectNav.modules || [];
    return (
      <div className="sh-subtrack" data-dock-scroll aria-label="Módulos do projeto" ref={bindWheel}>
        <span className="sh-sub-name" title={projectNav.name}>{projectNav.name}</span>
        {list.map(function(m) {
          var active = projectNav.moduleId === m.id;
          return (
            <button
              key={m.id}
              type="button"
              className={"sh-chip" + (active ? " is-on" : "")}
              title={m.label}
              aria-current={active ? "page" : undefined}
              onClick={function() {
                var nav = projectNavRef.current;
                if (nav && nav.goModule) nav.goModule(m.id);
              }}
            >
              <span className="sh-sub-ic" aria-hidden="true">{m.icon || "·"}</span>
              <span>{m.label}</span>
            </button>
          );
        })}
        {(projectNav.extras || []).length > 0 ? (
          <button
            type="button"
            className={"sh-chip" + (projectNav.addOpen ? " is-on" : "")}
            title="Adicionar módulo"
            onClick={function() {
              var nav = projectNavRef.current;
              if (nav && nav.toggleAdd) nav.toggleAdd();
            }}
          >
            <span className="sh-sub-ic" aria-hidden="true">+</span>
            <span>Adicionar</span>
          </button>
        ) : null}
        {projectNav.addOpen ? (projectNav.extras || []).map(function(m) {
          return (
            <button
              key={m.id}
              type="button"
              className="sh-chip"
              title={"Adicionar " + m.label}
              onClick={function() {
                var nav = projectNavRef.current;
                if (nav && nav.enableModule) nav.enableModule(m.id);
              }}
            >
              <span className="sh-sub-ic" aria-hidden="true">{m.icon || "·"}</span>
              <span>{m.label}</span>
            </button>
          );
        }) : null}
      </div>
    );
  }

  return (
    <ShellContext.Provider value={ctx}>
      <div className={"shell" + (mini ? " is-mini" : "")}>
        <style>{SHELL_CSS}</style>
        {isMobile ? null : (
          <aside className={"sh-side" + (mini ? " is-mini" : "")} aria-label="Navegação">
            <div className="sh-top">
              {mini ? null : (
                <NavLink to="/" end className="sh-brand" title="Início">
                  <Mark />
                  <strong>Sinapse</strong>
                </NavLink>
              )}
              <button type="button" className="sh-collapse" onClick={toggleCollapse} title={mini ? "Expandir" : "Recolher"} aria-label={mini ? "Expandir a barra" : "Recolher a barra"}><PanelIcon /></button>
            </div>
            <nav className="sh-nav">
              <NavLink to="/" end className={"sh-link" + (homeOn ? " is-on" : "")} title="Início">
                <span className="sh-ic"><HomeIcon /></span>
                {mini ? null : <span className="sh-lbl">Início</span>}
              </NavLink>
              {mods.map(function(mod) {
                var on = navActive(mod.path, loc.pathname);
                var openProject = mod.id === "projects" && projectNav;
                var openVinted = mod.id === "vinted" && vintedOn;
                return (
                  <div key={mod.id} className={openProject || openVinted ? "sh-block" : undefined}>
                    <NavLink to={mod.path} className={"sh-link" + (openProject || openVinted ? " is-parent" : on ? " is-on" : "")} title={mod.name}>
                      <span className="sh-ic"><mod.Icon /></span>
                      {mini ? null : <span className="sh-lbl">{mod.name}</span>}
                      {!mini && (openProject || openVinted) ? <Chevron /> : null}
                    </NavLink>
                    {openVinted ? (
                      <div className="sh-sub">
                        {VINTED_SECTIONS.map(function(sec) {
                          var active = vintedSec === sec.id;
                          return (
                            <div key={sec.id} className={"sh-sub-row" + (active ? " is-on" : "")}>
                              <NavLink to={sec.path} end={sec.id === "overview"} className={"sh-sub-link" + (active ? " is-on" : "")} title={sec.label}>
                                <span className="sh-sub-ic" aria-hidden="true">{sec.icon}</span>
                                {mini ? null : <span className="sh-sub-lbl">{sec.label}</span>}
                              </NavLink>
                            </div>
                          );
                        })}
                      </div>
                    ) : null}
                    {openProject ? (
                      <div className="sh-sub">
                        {mini ? null : <p className="sh-sub-name" title={projectNav.name}>{projectNav.name}</p>}
                        {(projectNav.modules || []).map(function(m) {
                          var active = projectNav.moduleId === m.id;
                          return (
                            <div key={m.id} className={"sh-sub-row" + (active ? " is-on" : "")}>
                              <button type="button" className={"sh-sub-link" + (active ? " is-on" : "")} title={m.label} onClick={function() {
                                var nav = projectNavRef.current;
                                if (nav && nav.goModule) nav.goModule(m.id);
                              }}>
                                <span className="sh-sub-ic" aria-hidden="true">{m.icon || "·"}</span>
                                {mini ? null : <span className="sh-sub-lbl">{m.label}</span>}
                              </button>
                              {!mini && (projectNav.modules || []).length > 1 ? (
                                <button type="button" className="sh-sub-rm" title={"Remover " + m.label} aria-label={"Remover " + m.label} onClick={function(e) {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  var nav = projectNavRef.current;
                                  if (nav && nav.disableModule) nav.disableModule(e, m.id);
                                }}>×</button>
                              ) : null}
                            </div>
                          );
                        })}
                        {!mini && (projectNav.extras || []).length > 0 ? (
                          <div className="sh-sub-add">
                            <button type="button" className={"sh-sub-link" + (projectNav.addOpen ? " is-on" : "")} title="Adicionar módulo" onClick={function() {
                              var nav = projectNavRef.current;
                              if (nav && nav.toggleAdd) nav.toggleAdd();
                            }}>
                              <span className="sh-sub-ic" aria-hidden="true">+</span>
                              <span className="sh-sub-lbl">Adicionar</span>
                            </button>
                            {projectNav.addOpen ? (projectNav.extras || []).map(function(m) {
                              return (
                                <button key={m.id} type="button" className="sh-sub-link is-extra" title={"Adicionar " + m.label} onClick={function() {
                                  var nav = projectNavRef.current;
                                  if (nav && nav.enableModule) nav.enableModule(m.id);
                                }}>
                                  <span className="sh-sub-ic" aria-hidden="true">{m.icon || "·"}</span>
                                  <span className="sh-sub-lbl">{m.label}</span>
                                </button>
                              );
                            }) : null}
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </nav>
            <div className="sh-foot">
              <div className="sh-foot-row">
                <button type="button" className={"sh-link" + (settingsOn ? " is-on" : "")} onClick={function() { navigate({ pathname: "/", search: "?view=settings" }); }} title="Definições">
                  <span className="sh-ic"><SettingsIcon /></span>
                  {mini ? null : <span className="sh-lbl">Definições</span>}
                </button>
                <button type="button" className="sh-out" onClick={function() { auth.signOut(); }} title="Sair" aria-label="Sair"><ExitIcon /></button>
              </div>
              {mini ? null : (
                <div className="sh-sina">
                  <h2>Precisas da Sina?</h2>
                  <p>Pede por voz: marca, aponta e procura por ti.</p>
                  <button type="button" onClick={openSina}>Falar com a Sina <span aria-hidden="true">›</span></button>
                </div>
              )}
            </div>
          </aside>
        )}
        <div className="shell-stage">{props.children}</div>
        {isMobile ? (
        <nav className="sh-dock" aria-label="Navegação" ref={dockRef}>
          {renderContext()}
          <div className="sh-track" data-dock-scroll ref={bindTrack}>
            <span className="sh-thumb" aria-hidden="true" ref={thumbRef} />
            <DockIconLink to="/" end on={homeOn} label="Início" icon={<HomeIcon />} />
            {mods.map(function(mod) {
              var on = navActive(mod.path, loc.pathname);
              return (
                <DockIconLink key={mod.id} to={mod.path} on={on} label={mod.name} icon={<mod.Icon />} />
              );
            })}
            <span className="sh-sep" aria-hidden="true" />
            <DockIconLink
              on={settingsOn}
              label="Definições"
              icon={<SettingsIcon />}
              onClick={function() { navigate({ pathname: "/", search: "?view=settings" }); }}
            />
            <DockIconLink
              label="Sair"
              icon={<ExitIcon />}
              onClick={function() { auth.signOut(); }}
            />
          </div>
        </nav>
        ) : null}
      </div>
    </ShellContext.Provider>
  );
}

var SHELL_CSS = [
  ".shell{display:flex;flex-direction:row;isolation:isolate;height:100vh;height:100dvh;max-height:100dvh;width:100%;max-width:100%;background:radial-gradient(120% 70% at 78% 0%,#191a1d 0%,transparent 62%),var(--bg);color:var(--text);overflow:clip;position:relative;overscroll-behavior:none;touch-action:manipulation;box-sizing:border-box}",
  ".shell-stage{position:relative;flex:1;min-width:0;min-height:0;height:100%;max-width:100%;overflow-x:hidden;overflow-y:auto;overscroll-behavior:none;-webkit-overflow-scrolling:touch;touch-action:pan-y;isolation:isolate}",
  ".shell-stage>.ch-root,.shell-stage>.pj-page,.shell-stage>.pw,.shell-stage>.fs-root,.shell-stage>.hub-scroll,.shell-stage>.tk-page,.shell-stage>.nt-root,.shell-stage>.vin-root{height:100%!important;max-height:100%!important;min-height:0!important}",
  ".shell-stage>.wl-page{min-height:100%!important;height:auto!important}",

  ".sh-side{display:flex;flex-direction:column;width:236px;flex-shrink:0;height:100%;padding:24px 16px 20px 20px;z-index:40;overflow:hidden;box-sizing:border-box}",
  ".sh-side.is-mini{width:72px;padding:24px 12px 20px;align-items:center}",
  ".sh-top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:26px;min-height:32px}",
  ".sh-brand{display:flex;align-items:center;gap:11px;color:inherit;text-decoration:none;min-width:0;border-radius:8px}",
  ".sh-brand strong{font-size:20px;font-weight:450;letter-spacing:-.01em}",
  ".sh-mark{flex-shrink:0}",
  ".sh-collapse{display:flex;align-items:center;justify-content:center;width:32px;height:32px;border:none;border-radius:8px;background:transparent;color:var(--faint);cursor:pointer}",
  ".sh-collapse:hover{color:var(--text);background:var(--hover)}",
  ".sh-nav{display:flex;flex-direction:column;gap:2px;flex:1;min-height:0;overflow-y:auto;margin:0 -16px 0 -20px;padding:0 16px 12px 20px;scrollbar-width:none}",
  ".sh-nav::-webkit-scrollbar{display:none}",
  ".sh-side.is-mini .sh-nav{align-items:center;margin:0 -12px;padding:0 12px;gap:4px}",
  ".sh-block{display:flex;flex-direction:column;min-width:0}",
  ".sh-side .sh-link{display:flex;align-items:center;gap:11px;width:100%;min-height:38px;padding:0 10px;border:none;background:transparent;color:var(--muted);text-decoration:none;cursor:pointer;font-size:14.5px;font-weight:400;text-align:left;border-radius:var(--radius-sm);position:relative}",
  ".sh-side .sh-link:hover{color:var(--text);background:var(--hover)}",
  ".sh-side .sh-link.is-on{color:var(--text)}",
  ".sh-side .sh-link.is-on .sh-ic{color:var(--mc)}",
  ".sh-side .sh-link.is-on::before,.sh-sub-row.is-on::after{content:'';position:absolute;left:-20px;top:50%;width:4px;height:18px;margin-top:-9px;border-radius:0 4px 4px 0;background:var(--mc);box-shadow:0 0 14px rgba(215,139,247,.55)}",
  ".sh-side .sh-link.is-parent{color:var(--text)}",
  ".sh-chev{margin-left:auto;color:var(--faint);flex-shrink:0}",
  ".sh-side .sh-ic{display:flex;width:18px;height:18px;flex-shrink:0;align-items:center;justify-content:center;color:var(--faint);transition:color var(--dur) var(--ease)}",
  ".sh-side .sh-link:hover .sh-ic{color:var(--text)}",
  ".sh-side .sh-lbl{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".sh-side.is-mini .sh-link{width:42px;height:42px;padding:0;justify-content:center;gap:0}",
  ".sh-side.is-mini .sh-link.is-on{background:rgba(215,139,247,.12)}",
  ".sh-side.is-mini .sh-link.is-on::before{left:-15px}",

  ".sh-sub{display:flex;flex-direction:column;margin:2px 0 8px;padding-left:18px}",
  ".sh-side .sh-sub-name{margin:4px 0 4px 21px;font-size:12.5px;color:var(--faint);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".sh-sub-row,.sh-sub-add{position:relative;display:flex;align-items:center;min-width:0;padding-left:18px}",
  ".sh-sub-row::before,.sh-sub-add::before{content:'';position:absolute;left:0;top:-18px;width:12px;height:37px;border:solid var(--line-2);border-width:0 0 1px 1px;border-bottom-left-radius:9px;pointer-events:none}",
  ".sh-sub-row.is-on::before{border-color:var(--mc);z-index:1}",
  ".sh-sub-row.is-on::after{left:-38px}",
  ".sh-sub-link{display:flex;align-items:center;gap:9px;flex:1;min-width:0;min-height:36px;padding:0 10px;border:none;background:transparent;color:var(--muted);cursor:pointer;font-size:14px;text-align:left;border-radius:8px;text-decoration:none}",
  ".sh-sub-link:hover{color:var(--text);background:var(--hover)}",
  ".sh-sub-link.is-on{color:var(--text)}",
  ".sh-side:not(.is-mini) .sh-sub-ic{display:none}",
  ".sh-sub-lbl{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".sh-side .sh-sub-rm{position:absolute;right:4px;width:26px;height:26px;border:none;border-radius:8px;background:var(--raise);color:var(--muted);cursor:pointer;font-size:15px;line-height:1;padding:0;opacity:0}",
  ".sh-sub-row:hover .sh-sub-rm,.sh-side .sh-sub-rm:focus-visible{opacity:1}",
  ".sh-side .sh-sub-rm:hover{background:rgba(242,119,138,.2);color:var(--neg)}",
  ".sh-sub-add{flex-direction:column;align-items:stretch}",
  ".sh-sub-add .sh-sub-link{flex:0 0 36px;color:var(--faint)}",
  ".sh-sub-add .sh-sub-link.is-on{color:var(--mc)}",
  ".sh-side.is-mini .sh-sub{margin:4px 0;padding:0;align-items:center;gap:2px}",
  ".sh-side.is-mini .sh-sub-row{padding:0}",
  ".sh-side.is-mini .sh-sub-row::before,.sh-side.is-mini .sh-sub-row::after{display:none}",
  ".sh-side.is-mini .sh-sub-link{width:38px;min-height:38px;padding:0;flex:none;justify-content:center;font-size:14px}",
  ".sh-side.is-mini .sh-sub-link.is-on{background:rgba(215,139,247,.12);color:var(--mc)}",

  ".sh-foot{padding-top:8px}",
  ".sh-foot-row{display:flex;align-items:center;gap:4px}",
  ".sh-side.is-mini .sh-foot-row{flex-direction:column}",
  ".sh-out{display:flex;align-items:center;justify-content:center;flex:0 0 38px;width:38px;height:38px;border:none;border-radius:var(--radius-sm);background:transparent;color:var(--faint);cursor:pointer}",
  ".sh-out:hover{color:var(--neg);background:var(--hover)}",
  ".sh-sina{margin-top:16px;padding:22px 8px 4px;border-top:1px solid var(--line-2);text-align:center}",
  ".sh-sina h2{font-size:17px;font-weight:450}",
  ".sh-sina p{margin:8px auto 14px;max-width:180px;font-size:12.5px;line-height:1.45;color:var(--faint)}",
  ".sh-sina button{display:inline-flex;align-items:center;gap:8px;min-height:36px;padding:0 15px;border:1px solid var(--line-2);border-radius:999px;background:linear-gradient(180deg,#2a2b2f,#1e1f22);color:var(--text);font-size:13px;cursor:pointer}",
  ".sh-sina button:hover{border-color:rgba(215,139,247,.5)}",
  "@media(max-height:760px){.sh-sina{padding-top:14px}.sh-sina p{display:none}.sh-sina h2{margin-bottom:10px;font-size:15px}}",

  "@media(max-width:1199px){",
  ".shell{--sh-dock:96px;flex-direction:column}",
  ".shell-stage{z-index:1;flex:1 1 auto;min-height:0;height:auto}",
  ".sh-dock{position:relative;z-index:30;flex:0 0 auto;align-self:stretch;min-width:0;display:flex;flex-direction:column;justify-content:center;box-sizing:border-box;margin:8px 12px max(12px,env(safe-area-inset-bottom));padding:5px;border-radius:20px;background:var(--pop);border:1px solid var(--line-2);overflow:hidden}",
  ".sh-dock>*{position:relative;min-width:0}",
  ".sh-track,.sh-subtrack{display:flex;flex-wrap:nowrap;align-items:center;min-width:0;width:100%;max-width:100%;overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;touch-action:pan-x;scrollbar-width:none}",
  ".sh-track::-webkit-scrollbar,.sh-subtrack::-webkit-scrollbar{display:none;height:0}",
  ".sh-track{position:relative;gap:2px}",
  ".sh-subtrack{gap:2px;padding:1px 2px 6px}",
  ".sh-thumb{position:absolute;left:0;top:0;width:52px;height:46px;border-radius:15px;pointer-events:none;z-index:0;opacity:0;background:rgba(215,139,247,.15);transform:translate3d(0,0,0)}",
  ".sh-thumb.is-ready{transition:transform 420ms var(--ease)}",
  ".sh-dock .sh-link{appearance:none;display:flex;align-items:center;justify-content:center;flex:1 0 52px;height:46px;min-height:46px;margin:0;padding:0;border:none;background:transparent;color:var(--faint);text-decoration:none;cursor:pointer;border-radius:15px;position:relative;z-index:1}",
  ".sh-dock .sh-link.is-on{color:var(--mc)}",
  ".sh-dock .sh-ic{display:flex;width:22px;height:22px;align-items:center;justify-content:center}",
  ".sh-dock .sh-ic svg{width:21px;height:21px}",
  ".sh-sep{flex:0 0 1px;width:1px;height:20px;align-self:center;margin:0 6px;background:var(--line-2)}",
  ".sh-dock .sh-chip{appearance:none;display:inline-flex;align-items:center;gap:6px;flex:0 0 auto;height:36px;margin:0;padding:0 12px;border:none;background:transparent;color:var(--muted);cursor:pointer;font-size:13px;text-decoration:none;white-space:nowrap;border-radius:12px}",
  ".sh-dock .sh-chip.is-on{color:var(--text);background:var(--raise)}",
  ".sh-dock .sh-sub-ic{display:none}",
  ".sh-dock .sh-sub-name{flex:0 1 auto;max-width:96px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12.5px;color:var(--faint);padding:0 6px 0 10px}",
  ".ch-fab,.tk-fab{bottom:calc(var(--sh-dock,112px) + 12px)!important}",
  ".fs-immersive-bar{bottom:var(--sh-dock,112px)!important}",
  ".shell .ps-sheet-bk,.shell .ch-sheet-bg,.shell .tk-sheet-bg,.shell .fs-modal-bg,.shell .pj-mbk,.shell .pw-bk{z-index:120!important;box-sizing:border-box;padding-bottom:calc(var(--sh-dock,96px) + 10px)!important}",
  ".ch-head,.tk-head,.pj-top,.pw-head,.wl-head,.nt-head,.gn-header,.vin-inner{padding-top:calc(env(safe-area-inset-top) + 20px)!important}",
  ".shell .pw-side{bottom:var(--sh-dock,96px)!important}",
  "}",
  "@media(min-width:720px) and (max-width:1199px){.sh-dock{align-self:center;width:min(640px,calc(100% - 32px));margin:10px 16px max(14px,env(safe-area-inset-bottom))}}",
].join("");
