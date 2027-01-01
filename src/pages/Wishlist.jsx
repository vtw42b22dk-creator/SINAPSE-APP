import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as wishlistStore from "../lib/wishlistStore";
import { PageLoader } from "../components/PageLoader";
import { CheckIcon, CloseIcon, PlusIcon, TrashIcon } from "../components/icons";
import { MODULE_ENTRY_CSS } from "../lib/pageMotion";
import { pageText } from "../lib/ThemeContext";
import { useCloudSync } from "../lib/useCloudSync";
import { isCloudPullPaused } from "../lib/cloudSyncGuard";
import { onSync } from "../lib/syncEvents";
import { RECOVERY_EVENT, shouldSkipCloudSync } from "../lib/recoveryFlags";
import { parseAmount } from "../lib/quickCapture";
import { moduleColor, PALETTE, tint } from "../lib/theme";

var ACCENT = moduleColor("wishlist");
var GROUP_COLORS = PALETTE;
var PRIORITIES = [
  { id: "low", label: "Baixa", tone: "" },
  { id: "med", label: "Média", tone: " is-warn" },
  { id: "high", label: "Alta", tone: " is-neg" },
];

function euros(v) {
  return (Number(v) || 0).toLocaleString("pt-PT", { style: "currency", currency: "EUR" });
}

var WL_CSS = [
  ".wl-page{min-height:100%;color:var(--text);position:relative;overflow-x:hidden}",
  ".wl-toggle{display:flex;align-items:center;gap:10px;min-height:38px;font-size:14px;color:var(--muted);cursor:pointer;user-select:none}",
  ".wl-toggle input{width:17px;height:17px}",
  ".wl-shell{display:grid;grid-template-columns:210px minmax(0,1fr) 340px;gap:16px;align-items:start}",
  ".wl-rail{display:flex;flex-direction:column;gap:2px;padding:14px 10px}",
  ".wl-rail-lbl{margin:2px 10px 8px;font-size:13px;color:var(--muted)}",
  ".wl-grp-wrap{display:flex;align-items:center;min-width:0;border-radius:10px}",
  ".wl-grp-wrap:hover{background:var(--hover)}",
  ".wl-grp-wrap.is-on{background:var(--raise)}",
  ".wl-grp{flex:1;min-width:0;display:flex;align-items:center;gap:10px;min-height:40px;padding:0 10px;border:none;background:transparent;color:var(--muted);font-size:14.5px;text-align:left;cursor:pointer}",
  ".wl-grp.is-on{color:var(--text)}",
  ".wl-grp-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0}",
  ".wl-grp-x,.wl-del,.wl-add-grp{display:flex;align-items:center;justify-content:center;padding:0}",
  ".wl-grp-x,.wl-del{flex-shrink:0;width:32px;height:32px;border:none;border-radius:9px;background:transparent;color:var(--faint);cursor:pointer;font-size:17px;line-height:1}",
  ".wl-grp-x:hover,.wl-del:hover{color:var(--neg);background:rgba(242,119,138,.14)}",
  ".wl-new-grp{display:flex;gap:6px;margin:10px 4px 2px}",
  ".wl-in{width:100%;min-height:42px}",
  ".wl-in--area{min-height:76px;resize:vertical;line-height:1.5}",
  ".wl-add-grp{flex:0 0 42px;border:1px solid var(--line-2);border-radius:10px;background:transparent;color:var(--text);font-size:19px;line-height:1;cursor:pointer}",
  ".wl-add-grp:hover{background:var(--hover)}",
  ".wl-hero{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap;padding:20px 22px;margin-bottom:12px}",
  ".wl-hero-name{display:flex;align-items:center;gap:10px;font-size:20px;font-weight:400}",
  ".wl-hero-meta{margin-top:3px;font-size:13.5px;color:var(--faint)}",
  ".wl-hero-total{font-size:30px;font-weight:350;letter-spacing:-.025em;font-variant-numeric:tabular-nums}",
  ".wl-compose{display:grid;gap:10px;padding:20px 22px}",
  ".wl-compose h2{font-size:18px;font-weight:400}",
  ".wl-prio-row{display:flex;gap:7px;align-items:center}",
  ".wl-prio-row>span{margin-right:auto;font-size:13.5px;color:var(--muted)}",
  ".wl-prio{min-height:34px;padding:0 12px;border:1px solid var(--line-2);border-radius:999px;background:transparent;color:var(--muted);font-size:13px;cursor:pointer}",
  ".wl-prio:hover{color:var(--text)}",
  ".wl-prio.is-on{border-color:transparent;background:rgba(215,139,247,.16);color:#dea0fa}",
  "#root .wl-submit{min-height:44px}",
  ".wl-list{display:flex;flex-direction:column;gap:8px}",
  ".wl-item{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;gap:14px;align-items:flex-start;padding:16px 12px 16px 16px;animation:modIn var(--dur-slow) var(--ease) both}",
  ".wl-item.is-done{opacity:.55}",
  ".wl-check{display:flex;align-items:center;justify-content:center;width:22px;height:22px;min-height:0;margin-top:1px;border:1.5px solid rgba(255,255,255,.3);border-radius:50%;background:transparent;color:var(--on-lime);font-size:12px;cursor:pointer;padding:0;position:relative}",
  ".wl-check::after{content:'';position:absolute;inset:-10px}",
  ".wl-check:hover{border-color:var(--lime)}",
  ".wl-check.is-on{background:var(--lime);border-color:var(--lime)}",
  ".wl-title{font-size:15.5px;line-height:1.4;overflow-wrap:anywhere}",
  ".wl-item.is-done .wl-title{text-decoration:line-through}",
  ".wl-notes{margin-top:3px;font-size:13.5px;line-height:1.5;color:var(--muted);overflow-wrap:anywhere}",
  ".wl-meta{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-top:9px}",
  ".wl-price{font-size:16px;font-variant-numeric:tabular-nums;white-space:nowrap}",
  ".wl-link{color:var(--mc);font-size:13.5px;text-decoration:none}",
  ".wl-link:hover{text-decoration:underline}",
  ".wl-empty{padding:44px 20px;text-align:center;font-size:14.5px;color:var(--faint);border:1px dashed var(--line-2);border-radius:var(--radius-lg)}",
  "@media(hover:hover) and (pointer:fine){.wl-grp-x,.wl-del{opacity:0}.wl-grp-wrap:hover .wl-grp-x,.wl-item:hover .wl-del,.wl-grp-x:focus-visible,.wl-del:focus-visible{opacity:1}}",
  "@media(max-width:1399px){.wl-shell{grid-template-columns:190px minmax(0,1fr) 300px}}",
  "@media(max-width:1199px){.wl-shell{grid-template-columns:minmax(0,1fr) 320px}.wl-rail{grid-column:1/-1;flex-direction:row;align-items:center;gap:6px;padding:8px;overflow-x:auto;scrollbar-width:none}.wl-rail-lbl{display:none}.wl-grp-wrap{flex-shrink:0}.wl-new-grp{margin:0 0 0 auto;flex:0 0 220px}.wl-grp-x,.wl-del{width:42px;height:42px}}",
  "@media(max-width:899px){.wl-shell{grid-template-columns:minmax(0,1fr);gap:12px}.wl-compose{padding:16px}.wl-rail{order:-2}.wl-hero{padding:16px}.wl-prio{min-height:40px}}",
  "@media(max-width:719px){.wl-item{padding:14px 4px 14px 14px;gap:12px}}",
].join("");

export default function Wishlist() {
  var groupsS = useState([]);
  var groups = groupsS[0], setGroups = groupsS[1];
  var itemsS = useState([]);
  var items = itemsS[0], setItems = itemsS[1];
  var activeGroupS = useState(null);
  var activeGroup = activeGroupS[0], setActiveGroup = activeGroupS[1];
  var loadedS = useState(false);
  var loaded = loadedS[0], setLoaded = loadedS[1];
  var draftS = useState({ title: "", url: "", price: "", notes: "", priority: "med", group_id: "" });
  var draft = draftS[0], setDraft = draftS[1];
  var showDoneS = useState(false);
  var showDone = showDoneS[0], setShowDone = showDoneS[1];
  var newGroupS = useState("");
  var newGroupName = newGroupS[0], setNewGroupName = newGroupS[1];
  var saveTimer = useRef(null);
  var groupsRef = useRef([]);
  var itemsRef = useRef([]);
  var skipSaveRef = useRef(false);
  var lastSaveAt = useRef(0);
  var lastDeleteAt = useRef(0);

  function applyWishlistData(gs, list) {
    if (gs[0]) {
      list = list.map(function(i) {
        return i.group_id ? i : Object.assign({}, i, { group_id: gs[0].id });
      });
    }
    setGroups(gs);
    setItems(list);
    setActiveGroup(function(prev) {
      if (prev && gs.some(function(g) { return g.id === prev; })) return prev;
      return gs[0] ? gs[0].id : null;
    });
  }

  var syncFromCloud = useCallback(function() {
    if (isCloudPullPaused("wishlist_items") || isCloudPullPaused("wishlist_groups")) return Promise.resolve();
    if (Date.now() - lastDeleteAt.current < 20000) return Promise.resolve();
    if (Date.now() - lastSaveAt.current < 8000) return Promise.resolve();
    skipSaveRef.current = true;
    return Promise.all([wishlistStore.pullGroups(), wishlistStore.pullItems()]).then(function(res) {
      applyWishlistData(res[0], res[1]);
      setTimeout(function() { skipSaveRef.current = false; }, 150);
    }).catch(function() {
      skipSaveRef.current = false;
    });
  }, []);

  useCloudSync({
    tables: ["wishlist_items", "wishlist_groups"],
    intervalMs: 12000,
    shouldSkip: function() {
      if (!loaded) return true;
      if (shouldSkipCloudSync()) return true;
      if (isCloudPullPaused("wishlist_items") || isCloudPullPaused("wishlist_groups")) return true;
      if (Date.now() - lastDeleteAt.current < 20000) return true;
      if (Date.now() - lastSaveAt.current < 8000) return true;
      return false;
    },
    onPull: syncFromCloud,
    onPush: function() {
      if (isCloudPullPaused("wishlist_items") || isCloudPullPaused("wishlist_groups")) return Promise.resolve();
      skipSaveRef.current = true;
      return persist(groupsRef.current, itemsRef.current).finally(function() {
        lastSaveAt.current = Date.now();
        setTimeout(function() { skipSaveRef.current = false; }, 150);
      });
    },
  });

  useEffect(function() {
    if (!loaded) return;
    return onSync(function(detail) {
      if (!detail || !detail.forceLocal) return;
      var table = detail.table;
      if (table && table !== "*" && table !== "wishlist_items" && table !== "wishlist_groups") return;
      skipSaveRef.current = true;
      Promise.all([wishlistStore.loadGroupsLocal(), wishlistStore.loadItemsLocal()]).then(function(res) {
        applyWishlistData(res[0] || [], res[1] || []);
        setTimeout(function() { skipSaveRef.current = false; }, 300);
      });
    });
  }, [loaded]);

  function reloadLocalOnly() {
    skipSaveRef.current = true;
    return Promise.all([wishlistStore.loadGroupsLocal(), wishlistStore.loadItemsLocal()]).then(function(res) {
      applyWishlistData(res[0], res[1]);
      setLoaded(true);
      setTimeout(function() { skipSaveRef.current = false; }, 200);
    });
  }

  useEffect(function() {
    var alive = true;
    skipSaveRef.current = true;
    Promise.all([wishlistStore.loadGroupsLocal(), wishlistStore.loadItemsLocal()]).then(function(res) {
      if (!alive) return;
      applyWishlistData(res[0], res[1]);
      setLoaded(true);
      setTimeout(function() { skipSaveRef.current = false; }, 100);
      if (!shouldSkipCloudSync()) syncFromCloud();
    });
    function onRecovered() {
      if (!alive) return;
      reloadLocalOnly();
    }
    window.addEventListener(RECOVERY_EVENT, onRecovered);
    return function() {
      alive = false;
      window.removeEventListener(RECOVERY_EVENT, onRecovered);
    };
  }, []);

  async function persist(gs, list) {
    var res = await wishlistStore.persistAll(gs || groupsRef.current, list || itemsRef.current);
    if (res.ok) {
      lastSaveAt.current = Date.now();
      try { sessionStorage.removeItem("sinapse-last-cloud-error"); } catch (e) {}
    }
    return res;
  }

  useEffect(function() { groupsRef.current = groups; }, [groups]);
  useEffect(function() { itemsRef.current = items; }, [items]);

  useEffect(function() {
    if (!loaded || skipSaveRef.current) return;
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(function() {
      persist();
    }, 400);
    return function() { clearTimeout(saveTimer.current); };
  }, [items, groups, loaded]);

  useEffect(function() {
    if (!loaded) return;
    function flush() { persist(); }
    window.addEventListener("beforeunload", flush);
    document.addEventListener("visibilitychange", function() {
      if (document.visibilityState === "hidden") flush();
    });
    return function() { window.removeEventListener("beforeunload", flush); };
  }, [loaded]);

  var activeG = groups.find(function(g) { return g.id === activeGroup; }) || groups[0];
  var accent = activeG ? tint(activeG.color) : ACCENT;

  var visible = useMemo(function() {
    return items.filter(function(i) {
      if (activeG && i.group_id !== activeG.id) return false;
      return showDone ? true : !i.purchased;
    });
  }, [items, showDone, activeG]);

  var totalPending = useMemo(function() {
    return visible.filter(function(i) { return !i.purchased && i.price; }).reduce(function(s, i) { return s + Number(i.price); }, 0);
  }, [visible]);

  function addGroup() {
    if (!newGroupName.trim()) return;
    var g = wishlistStore.newGroup(newGroupName.trim());
    g.color = GROUP_COLORS[groups.length % GROUP_COLORS.length];
    g.order_index = groups.length;
    var next = groups.concat([g]);
    setGroups(next);
    setActiveGroup(g.id);
    setNewGroupName("");
    persist(next, items);
  }

  async function removeGroup(g) {
    if (!g || groups.length <= 1) return;
    if (!window.confirm("Eliminar o grupo \"" + g.name + "\"? Os itens passam para o primeiro grupo restante.")) return;
    var fallback = groups.find(function(x) { return x.id !== g.id; });
    var nextItems = items.map(function(i) {
      return i.group_id === g.id ? Object.assign({}, i, { group_id: fallback ? fallback.id : null, updated: Date.now() }) : i;
    });
    var next = groups.filter(function(x) { return x.id !== g.id; });
    clearTimeout(saveTimer.current);
    skipSaveRef.current = true;
    setItems(nextItems);
    setGroups(next);
    if (activeGroup === g.id) setActiveGroup(next[0] ? next[0].id : null);
    lastDeleteAt.current = Date.now();
    await wishlistStore.deleteGroup(g.id);
    await persist(next, nextItems);
    setTimeout(function() { skipSaveRef.current = false; }, 200);
  }

  async function addItem() {
    if (!draft.title.trim()) return;
    var g = activeG || groups[0];
    if (!g) return;
    var item = wishlistStore.newItem(draft.title.trim(), g.id);
    item.url = draft.url.trim();
    var price = parseAmount(draft.price);
    item.price = isFinite(price) && price > 0 ? price : null;
    item.notes = draft.notes.trim();
    item.priority = draft.priority;
    item.updated = Date.now();
    var nextItems = [item].concat(items);
    setItems(nextItems);
    setDraft({ title: "", url: "", price: "", notes: "", priority: "med", group_id: g.id });
    await persist(groups, nextItems);
  }

  function togglePurchased(id) {
    var next = items.map(function(i) {
      return i.id === id ? Object.assign({}, i, { purchased: !i.purchased, updated: Date.now() }) : i;
    });
    setItems(next);
    persist(groups, next);
  }

  async function removeItem(id) {
    clearTimeout(saveTimer.current);
    skipSaveRef.current = true;
    lastDeleteAt.current = Date.now();
    var next = itemsRef.current.filter(function(i) { return i.id !== id; });
    itemsRef.current = next;
    setItems(next);
    await wishlistStore.deleteItem(id);
    await persist(groupsRef.current, next);
    setTimeout(function() { skipSaveRef.current = false; }, 200);
  }

  return (
    <div className="wl-page mod-main" style={{ color: pageText(), "--gc": accent }}>
      <style>{MODULE_ENTRY_CSS + WL_CSS}</style>

      <div className="ui-page">
      <header className="ui-head">
        <h1 className="mod-h1">Wishlist</h1>
        <label className="wl-toggle ui-head-tools">
          <input type="checkbox" checked={showDone} onChange={function(e) { setShowDone(e.target.checked); }} />
          Mostrar comprados
        </label>
      </header>

      <div className="ui-page-body">
      {!loaded ? (
        <div>
          <PageLoader />
        </div>
      ) : (
        <div className="wl-shell">
          <aside className="ui-card wl-rail">
            <p className="wl-rail-lbl">Grupos</p>
            {groups.map(function(g) {
              var on = activeG && g.id === activeG.id;
              return (
                <div key={g.id} className={"wl-grp-wrap" + (on ? " is-on" : "")}>
                  <button
                    type="button"
                    className={"wl-grp" + (on ? " is-on" : "")}
                    style={{ "--gc": tint(g.color) }}
                    onClick={function() { setActiveGroup(g.id); }}>
                    <span className="wl-grp-dot" style={{ background: tint(g.color) }} />
                    {g.name}
                  </button>
                  {groups.length > 1 && (
                    <button type="button" className="wl-grp-x" onClick={function(e) { e.stopPropagation(); removeGroup(g); }} aria-label={"Eliminar grupo " + g.name}><CloseIcon size={14} /></button>
                  )}
                </div>
              );
            })}
            <div className="wl-new-grp">
              <input
                className="wl-in"
                value={newGroupName}
                onChange={function(e) { setNewGroupName(e.target.value); }}
                onKeyDown={function(e) { if (e.key === "Enter") addGroup(); }}
                placeholder="Novo grupo…"
              />
              <button type="button" className="wl-add-grp" style={{ "--gc": accent }} onClick={addGroup} aria-label="Criar grupo"><PlusIcon /></button>
            </div>
          </aside>

          <main className="wl-main">
            <section className="ui-card wl-hero">
              <div>
                <h2 className="wl-hero-name">{activeG ? <span className="wl-grp-dot" style={{ background: accent }} /> : null}{activeG ? activeG.name : "Sem grupo"}</h2>
                <p className="wl-hero-meta">{visible.length} {visible.length === 1 ? "desejo" : "desejos"}</p>
              </div>
              <p className="wl-hero-total">{euros(totalPending)}</p>
            </section>

            <div className="wl-list">
              {visible.length === 0 ? (
                <p className="wl-empty">Nada por aqui. Adiciona o primeiro desejo.</p>
              ) : visible.map(function(item, idx) {
                var pr = PRIORITIES.find(function(p) { return p.id === item.priority; }) || PRIORITIES[1];
                return (
                  <article
                    key={item.id}
                    className={"wl-item" + (item.purchased ? " is-done" : "")}
                    style={{ animationDelay: Math.min(idx * 0.03, 0.3) + "s" }}>
                    <button
                      type="button"
                      className={"wl-check" + (item.purchased ? " is-on" : "")}
                      onClick={function() { togglePurchased(item.id); }}
                      aria-label={item.purchased ? "Marcar como pendente" : "Marcar como comprado"}>
                      {item.purchased ? <CheckIcon size={13} /> : null}
                    </button>
                    <div style={{ minWidth: 0 }}>
                      <p className="wl-title">{item.title}</p>
                      {item.notes && <p className="wl-notes">{item.notes}</p>}
                      <div className="wl-meta">
                        <span className={"ui-pill" + pr.tone}>{pr.label}</span>
                        {item.url && (
                          <a className="wl-link" href={item.url} target="_blank" rel="noopener noreferrer">Abrir link</a>
                        )}
                      </div>
                    </div>
                    <span className="wl-price">{item.price != null ? euros(item.price) : ""}</span>
                    <button type="button" className="wl-del" onClick={function() { removeItem(item.id); }} aria-label={"Eliminar " + item.title}><TrashIcon /></button>
                  </article>
                );
              })}
            </div>
          </main>

          <section className="wl-compose" aria-label="Novo desejo">
            <h2>Novo desejo</h2>
            <input
              className="wl-in"
              value={draft.title}
              onChange={function(e) { setDraft(Object.assign({}, draft, { title: e.target.value })); }}
              placeholder="O que queres?"
              aria-label="O que queres"
              onKeyDown={function(e) { if (e.key === "Enter") addItem(); }}
            />
            <input
              className="wl-in"
              value={draft.price}
              onChange={function(e) { setDraft(Object.assign({}, draft, { price: e.target.value })); }}
              placeholder="Preço €"
              aria-label="Preço em euros"
              inputMode="decimal"
            />
            <input
              className="wl-in"
              value={draft.url}
              onChange={function(e) { setDraft(Object.assign({}, draft, { url: e.target.value })); }}
              placeholder="Link, se tiveres"
              aria-label="Link"
            />
            <textarea
              className="wl-in wl-in--area"
              value={draft.notes}
              onChange={function(e) { setDraft(Object.assign({}, draft, { notes: e.target.value })); }}
              placeholder="Notas"
              aria-label="Notas"
              rows={2}
            />
            <div className="wl-prio-row">
              <span>Prioridade</span>
              {PRIORITIES.map(function(p) {
                var on = draft.priority === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={"wl-prio" + (on ? " is-on" : "")}
                    aria-pressed={on}
                    onClick={function() { setDraft(Object.assign({}, draft, { priority: p.id })); }}>
                    {p.label}
                  </button>
                );
              })}
            </div>
            <button type="button" className="wl-submit" onClick={addItem}>Adicionar</button>
          </section>
        </div>
      )}
      </div>
      </div>
    </div>
  );
}
