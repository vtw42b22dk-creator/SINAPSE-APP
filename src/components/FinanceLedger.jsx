import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { bySequence, sequenceId } from "../lib/financeSequences";
import { isCloudPullPaused } from "../lib/cloudSyncGuard";
import { PencilIcon, TrashIcon } from "./icons";
import { onSync } from "../lib/syncEvents";
import { parseAmount } from "../lib/quickCapture";

var SAVE_DEBOUNCE_MS = 1800;

var FL_CSS = [
  ".fl{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:16px;align-items:start}",
  ".fl-main,.fl-side{display:flex;flex-direction:column;gap:16px;min-width:0}",
  ".fl-card{padding:20px 22px}",
  ".fl-card h2{font-size:18px;font-weight:400}",
  ".fl-hd{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}",
  ".fl-num{font-variant-numeric:tabular-nums;white-space:nowrap}",
  ".fl-warn{margin-bottom:16px;padding:11px 14px;border-radius:12px;background:rgba(240,183,94,.1);color:var(--warn);font-size:13.5px}",
  ".fl-form{display:grid;gap:10px}",
  ".fl-in{width:100%;min-height:42px;color-scheme:dark}",
  ".fl-pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}",
  ".fl-hint{margin-top:4px;font-size:13px;color:var(--muted)}",
  ".fl-picks{display:flex;flex-wrap:wrap;gap:7px}",
  ".fl-pick{min-height:34px;padding:0 13px;border:1px solid var(--line-2);border-radius:999px;background:transparent;color:var(--muted);font-size:13px;cursor:pointer}",
  ".fl-pick:hover:not(:disabled){color:var(--text);border-color:rgba(255,255,255,.22)}",
  ".fl-pick.is-on{border-color:transparent;background:rgba(215,139,247,.16);color:#dea0fa}",
  ".fl-btn{flex-shrink:0}",
  "#root .fl-btn.is-primary{min-height:44px;margin-top:4px}",
  ".fl-total{font-size:30px;font-weight:350;letter-spacing:-.025em}",
  ".fl-cat{padding:10px 0;border-top:1px solid var(--line);font-size:14px}",
  ".fl-cat>div{display:flex;justify-content:space-between;gap:12px}",
  ".fl-cat>div span:first-child{color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
  ".fl-cat>i{display:block;height:4px;margin-top:8px;border-radius:99px;background:rgba(255,255,255,.07);overflow:hidden}",
  ".fl-cat>i>i{display:block;height:100%;border-radius:99px;background:var(--mc)}",
  ".fl-line{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:46px;border-top:1px solid var(--line);font-size:14px}",
  ".fl-icon{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border:none;border-radius:9px;background:transparent;color:var(--faint);cursor:pointer;font-size:16px;line-height:1}",
  ".fl-icon:hover{background:var(--hover);color:var(--text)}",
  ".fl-icon.is-del:hover{background:rgba(242,119,138,.14);color:var(--neg)}",
  ".fl-row{display:grid;grid-template-columns:96px minmax(0,1fr) auto 110px 34px;align-items:center;gap:14px;min-height:50px;border-top:1px solid var(--line);font-size:14px}",
  ".fl-row>time{color:var(--muted);font-variant-numeric:tabular-nums}",
  ".fl-row>p{overflow-wrap:anywhere}",
  ".fl-row>.fl-num{text-align:right}",
  ".fl-empty{padding:36px 0;text-align:center;font-size:14px;color:var(--faint)}",
  "@media(hover:hover) and (pointer:fine){.fl-row .fl-icon{opacity:0}.fl-row:hover .fl-icon,.fl-row .fl-icon:focus-visible{opacity:1}}",
  "@media(max-width:1199px){.fl{grid-template-columns:1fr}.fl-side{order:-1}.fl-icon{width:42px;height:42px;font-size:19px}.fl-pick{min-height:40px}.fl-btn{min-height:44px}}",
  "@media(max-width:719px){.fl-card{padding:16px}.fl-row{grid-template-columns:minmax(0,1fr) auto 42px;gap:2px 10px;padding:10px 0}.fl-row>p{grid-column:1;grid-row:1}.fl-row>time{grid-column:1;grid-row:2;font-size:13px}.fl-row>.ui-pill{grid-column:2;grid-row:2;justify-self:end;height:21px}.fl-row>.fl-num{grid-column:2;grid-row:1}.fl-row>.fl-icon{grid-column:3;grid-row:1/3}}",
].join("");

function todayForStore(store) {
  return store && store.todayKey ? store.todayKey() : "";
}

export default function FinanceLedger(props) {
  var store = props.store;
  var label = props.label || "Registo";
  var kind = props.kind === "income" ? "income" : "expense";
  var sequence = sequenceId(props.sequence);
  var categoriesS = useState([]);
  var categories = categoriesS[0], setCategories = categoriesS[1];
  var rowsS = useState([]);
  var rows = rowsS[0], setRows = rowsS[1];
  var hydratedS = useState(false);
  var isHydrated = hydratedS[0], setIsHydrated = hydratedS[1];
  var sessionWarnS = useState("");
  var sessionWarn = sessionWarnS[0], setSessionWarn = sessionWarnS[1];
  var isHydratedRef = useRef(false);
  var onDataChange = props.onDataChange || function() {};
  var draftS = useState({ title: "", amount: "", categories: [], day: todayForStore(store), notes: "" });
  var draft = draftS[0], setDraft = draftS[1];
  var manageCatS = useState(false);
  var manageCat = manageCatS[0], setManageCat = manageCatS[1];
  var catDraftS = useState({ id: null, name: "" });
  var catDraft = catDraftS[0], setCatDraft = catDraftS[1];
  var moreS = useState(false);
  var showMore = moreS[0], setShowMore = moreS[1];
  var saveCatTimer = useRef(null);
  var saveRowsTimer = useRef(null);
  var skipSaveRef = useRef(false);
  var lastSaveAt = useRef(0);
  var lastDeleteAt = useRef(0);
  var categoriesRef = useRef([]);
  var rowsRef = useRef([]);
  var pullCategories = store.pullCategories || store.loadCategories;
  var pullRows = store.pullRows || store.loadRows;

  function applyDraftCategories(cats) {
    var first = cats && cats[0];
    if (first) {
      setDraft(function(d) {
        return Object.assign({}, d, { categories: d.categories.length ? d.categories : [first.name] });
      });
    }
  }

  var syncFromCloud = useCallback(function() {
    var tables = store.cloudTables || [];
    for (var i = 0; i < tables.length; i++) {
      if (isCloudPullPaused(tables[i])) return Promise.resolve();
    }
    if (Date.now() - lastDeleteAt.current < 20000) return Promise.resolve();
    if (Date.now() - lastSaveAt.current < 8000) return Promise.resolve();
    return Promise.all([pullCategories(), pullRows()]).then(function(res) {
      if (skipSaveRef.current) return;
      skipSaveRef.current = true;
      setCategories(res[0]);
      setRows(res[1]);
      setTimeout(function() { skipSaveRef.current = false; }, 150);
      onDataChange();
    }).catch(function() {});
  }, [store]);

  function pushToCloud() {
    var tables = store.cloudTables || [];
    for (var i = 0; i < tables.length; i++) {
      if (isCloudPullPaused(tables[i])) return Promise.resolve();
    }
    skipSaveRef.current = true;
    return Promise.all([
      saveCatsNow(categoriesRef.current),
      saveRowsNow(rowsRef.current),
    ]).finally(function() {
      lastSaveAt.current = Date.now();
      setTimeout(function() { skipSaveRef.current = false; }, 150);
    });
  }

  function finishHydration(res) {
    if (res) {
      setCategories(res[0]);
      setRows(res[1]);
      applyDraftCategories(res[0]);
    }
    isHydratedRef.current = true;
    setIsHydrated(true);
    setTimeout(function() { skipSaveRef.current = false; }, 200);
    onDataChange();
  }

  useEffect(function() {
    var alive = true;
    skipSaveRef.current = true;
    isHydratedRef.current = false;
    setIsHydrated(false);
    Promise.all([store.loadCategories(), store.loadRows()])
      .then(function(res) {
        if (!alive) return;
        setCategories(res[0]);
        setRows(res[1]);
        applyDraftCategories(res[0]);
        return Promise.all([pullCategories(), pullRows()]);
      })
      .then(function(sync) {
        if (!alive) return;
        finishHydration(sync);
      })
      .catch(function() {
        if (!alive) return;
        finishHydration(null);
      });
    return function() { alive = false; };
  }, [store, pullCategories, pullRows]);

  useEffect(function() {
    if (!isHydrated) return;
    return onSync(function(detail) {
      if (!detail || !detail.forceLocal) return;
      var table = detail.table;
      var tables = store.cloudTables || [];
      if (table && table !== "*" && tables.indexOf(table) < 0) return;
      skipSaveRef.current = true;
      clearTimeout(saveRowsTimer.current);
      clearTimeout(saveCatTimer.current);
      Promise.all([store.loadCategories(), store.loadRows()]).then(function(res) {
        var cats = res[0] || [];
        var nextRows = res[1] || [];
        categoriesRef.current = cats;
        rowsRef.current = nextRows;
        setCategories(cats);
        setRows(nextRows);
        setTimeout(function() { skipSaveRef.current = false; }, 300);
        onDataChange();
      });
    });
  }, [isHydrated, store, onDataChange]);

  useEffect(function() {
    if (!isHydrated) return;
    function onVis() {
      if (!isHydratedRef.current) return;
      if (document.visibilityState === "hidden") pushToCloud();
      else if (Date.now() - lastDeleteAt.current >= 20000 && Date.now() - lastSaveAt.current >= 8000) syncFromCloud();
    }
    document.addEventListener("visibilitychange", onVis);
    return function() { document.removeEventListener("visibilitychange", onVis); };
  }, [isHydrated, syncFromCloud]);

  useEffect(function() { categoriesRef.current = categories; }, [categories]);
  useEffect(function() { rowsRef.current = rows; }, [rows]);

  useEffect(function() {
    setDraft(function(d) { return Object.assign({}, d, { day: d.day || todayForStore(store) }); });
  }, [store]);

  function reportSave(res) {
    if (!res) return;
    if (res.emergency) {
      setSessionWarn("Sessão expirada — dados guardados neste dispositivo. Inicia sessão no Hub.");
      return;
    }
    if (res.ok && res.cloud) {
      lastSaveAt.current = Date.now();
      setSessionWarn("");
    } else if (res.error) {
      setSessionWarn("Nuvem: " + res.error);
    }
  }

  // Gravação reativa (debounce/sync): respeita skipSaveRef.
  function persistCats(cats) {
    if (!isHydratedRef.current || skipSaveRef.current) return Promise.resolve();
    return store.saveCategories(cats || categoriesRef.current).then(reportSave);
  }
  function persistRows(rws) {
    if (!isHydratedRef.current || skipSaveRef.current) return Promise.resolve();
    return store.saveRows(rws || rowsRef.current).then(reportSave);
  }
  // Gravação explícita (adicionar/remover/sair): grava sempre.
  function saveCatsNow(cats) {
    if (!isHydratedRef.current) return Promise.resolve();
    return store.saveCategories(cats || categoriesRef.current).then(reportSave);
  }
  function saveRowsNow(rws) {
    if (!isHydratedRef.current) return Promise.resolve();
    return store.saveRows(rws || rowsRef.current).then(reportSave);
  }

  useEffect(function() {
    if (!isHydrated || skipSaveRef.current) return;
    clearTimeout(saveCatTimer.current);
    saveCatTimer.current = setTimeout(function() { persistCats(); }, SAVE_DEBOUNCE_MS);
    return function() { clearTimeout(saveCatTimer.current); };
  }, [categories, isHydrated, store]);

  useEffect(function() {
    if (!isHydrated || skipSaveRef.current) return;
    clearTimeout(saveRowsTimer.current);
    saveRowsTimer.current = setTimeout(function() { persistRows(); }, SAVE_DEBOUNCE_MS);
    return function() { clearTimeout(saveRowsTimer.current); };
  }, [rows, isHydrated, store]);

  var categoryNames = useMemo(function() {
    return categories.map(function(c) { return c.name; });
  }, [categories]);

  var visibleItems = useMemo(function() {
    return rows.filter(function(e) { return bySequence(e, sequence); });
  }, [rows, sequence]);

  var total = useMemo(function() {
    return visibleItems.reduce(function(sum, e) { return sum + (Number(e.amount) || 0); }, 0);
  }, [visibleItems]);

  var byCategory = useMemo(function() {
    var map = {};
    visibleItems.forEach(function(e) {
      (e.categories || [e.category || "Outro"]).forEach(function(c) {
        map[c] = (map[c] || 0) + Number(e.amount || 0) / (e.categories && e.categories.length > 1 ? e.categories.length : 1);
      });
    });
    return Object.keys(map).map(function(k) { return { name: k, total: map[k] }; }).sort(function(a, b) { return b.total - a.total; });
  }, [visibleItems]);

  var listedItems = showMore ? visibleItems : visibleItems.slice(0, 40);

  function toggleCategory(name) {
    setDraft(function(d) {
      var cur = d.categories || [];
      if (cur.indexOf(name) >= 0) {
        return Object.assign({}, d, { categories: cur.filter(function(c) { return c !== name; }) });
      }
      if (cur.length >= 2) return d;
      return Object.assign({}, d, { categories: cur.concat([name]) });
    });
  }

  function addRow() {
    if (!isHydrated) return;
    var amount = parseAmount(draft.amount);
    if (!draft.title.trim() || !(amount >= 0)) return;
    var cats = (draft.categories || []).slice(0, 2);
    if (!cats.length && categoryNames[0]) cats = [categoryNames[0]];
    var row = store.newRow(draft.title.trim(), amount, cats, draft.day || todayForStore(store), sequence);
    clearTimeout(saveRowsTimer.current);
    skipSaveRef.current = true;
    var next = rowsRef.current.concat([row]);
    rowsRef.current = next;
    setRows(next);
    saveRowsNow(next).finally(function() {
      setTimeout(function() { skipSaveRef.current = false; }, 80);
      onDataChange();
    });
    setDraft({ title: "", amount: "", categories: cats.slice(0, 1), day: todayForStore(store), notes: "" });
  }

  async function removeRow(id) {
    clearTimeout(saveRowsTimer.current);
    skipSaveRef.current = true;
    lastDeleteAt.current = Date.now();
    lastSaveAt.current = Date.now();
    var next = rowsRef.current.filter(function(e) { return e.id !== id; });
    rowsRef.current = next;
    setRows(next);
    if (store.deleteRow) await store.deleteRow(id);
    await saveRowsNow(next);
    setTimeout(function() { skipSaveRef.current = false; }, 200);
    onDataChange();
  }

  function saveCategory() {
    if (!isHydrated) return;
    if (!catDraft.name.trim()) return;
    skipSaveRef.current = true;
    if (catDraft.id) {
      var old = categoriesRef.current.find(function(c) { return c.id === catDraft.id; });
      var oldName = old ? old.name : "";
      var newName = catDraft.name.trim();
      var nextCats = categoriesRef.current.map(function(c) { return c.id === catDraft.id ? Object.assign({}, c, { name: newName }) : c; });
      categoriesRef.current = nextCats;
      setCategories(nextCats);
      saveCatsNow(nextCats);
      if (oldName && oldName !== newName) {
        var nextRows = rowsRef.current.map(function(e) {
          return Object.assign({}, e, {
            categories: (e.categories || []).map(function(c) { return c === oldName ? newName : c; }),
            category: e.category === oldName ? newName : e.category,
          });
        });
        rowsRef.current = nextRows;
        setRows(nextRows);
        saveRowsNow(nextRows);
      }
    } else {
      var nc = store.newCategory(catDraft.name.trim());
      nc.order_index = categoriesRef.current.length;
      var added = categoriesRef.current.concat([nc]);
      categoriesRef.current = added;
      setCategories(added);
      saveCatsNow(added);
    }
    setCatDraft({ id: null, name: "" });
    setTimeout(function() { skipSaveRef.current = false; }, 80);
  }

  async function removeCategory(cat) {
    if (!cat || categoriesRef.current.length <= 1) return;
    if (!window.confirm("Apagar a categoria \"" + cat.name + "\"?")) return;
    var fallback = categoriesRef.current.find(function(c) { return c.name === "Outro" && c.id !== cat.id; })
      || categoriesRef.current.find(function(c) { return c.id !== cat.id; });
    var fbName = fallback ? fallback.name : "Outro";
    var nextCats = categoriesRef.current.filter(function(c) { return c.id !== cat.id; });
    var nextRows = rowsRef.current.map(function(e) {
      return Object.assign({}, e, {
        categories: (e.categories || [e.category]).map(function(c) { return c === cat.name ? fbName : c; }).slice(0, 2),
        category: e.category === cat.name ? fbName : e.category,
      });
    });
    clearTimeout(saveCatTimer.current);
    clearTimeout(saveRowsTimer.current);
    skipSaveRef.current = true;
    lastDeleteAt.current = Date.now();
    categoriesRef.current = nextCats;
    rowsRef.current = nextRows;
    setCategories(nextCats);
    setRows(nextRows);
    if (catDraft.id === cat.id) setCatDraft({ id: null, name: "" });
    if (store.deleteCategory) await store.deleteCategory(cat.id);
    await Promise.all([saveCatsNow(nextCats), saveRowsNow(nextRows)]);
    setTimeout(function() { skipSaveRef.current = false; }, 120);
    onDataChange();
  }

  if (!isHydrated) return props.loader || null;

  var top = byCategory.length ? byCategory[0].total : 0;

  return (
    <div style={{ pointerEvents: isHydrated ? "auto" : "none" }}>
      <style>{FL_CSS}</style>
      {sessionWarn ? <p className="fl-warn">{sessionWarn}</p> : null}
      <div className="fl">
        <div className="fl-main">
          <section className="fl-card" aria-label="Movimentos">
            <div className="fl-hd">
              <h2>Movimentos</h2>
              <span className="ui-pill">{visibleItems.length}</span>
            </div>
            {visibleItems.length === 0 ? (
              <p className="fl-empty">Ainda nada nesta sequência.</p>
            ) : listedItems.map(function(e) {
              return (
                <article key={e.id} className="fl-row">
                  <time>{e.day.split("-").reverse().join("/")}</time>
                  <p>{e.title}</p>
                  <span className="ui-pill">{(e.categories || [e.category]).join(", ")}</span>
                  <span className="fl-num" style={{ color: amountColor(Number(e.amount), kind) }}>{money(e.amount)}</span>
                  <button type="button" className="fl-icon is-del" aria-label={"Apagar " + e.title} onClick={function() { removeRow(e.id); }}><TrashIcon /></button>
                </article>
              );
            })}
            {visibleItems.length > 40 && !showMore ? (
              <button type="button" className="fl-btn" onClick={function() { setShowMore(true); }} style={{ margin: "12px 0 4px" }}>
                Ver os {visibleItems.length} movimentos
              </button>
            ) : null}
          </section>
        </div>

        <aside className="fl-side">
          <section className="fl-card fl-form" aria-label={label}>
            <h2>{label}</h2>
            <input className="fl-in" value={draft.title} onChange={function(e) { setDraft(Object.assign({}, draft, { title: e.target.value })); }} placeholder="Descrição" aria-label="Descrição" onKeyDown={function(e) { if (e.key === "Enter") addRow(); }} />
            <div className="fl-pair">
              <input className="fl-in" value={draft.amount} onChange={function(e) { setDraft(Object.assign({}, draft, { amount: e.target.value })); }} placeholder="Valor €" aria-label="Valor em euros" inputMode="decimal" onKeyDown={function(e) { if (e.key === "Enter") addRow(); }} />
              <input className="fl-in" type="date" aria-label="Dia" value={draft.day} onChange={function(e) { setDraft(Object.assign({}, draft, { day: e.target.value })); }} />
            </div>
            <p className="fl-hint">Categorias, até duas</p>
            <div className="fl-picks">
              {categoryNames.map(function(name) {
                var on = (draft.categories || []).indexOf(name) >= 0;
                var disabled = !on && (draft.categories || []).length >= 2;
                return (
                  <button key={name} type="button" className={"fl-pick" + (on ? " is-on" : "")} aria-pressed={on} disabled={disabled} onClick={function() { toggleCategory(name); }}>{name}</button>
                );
              })}
            </div>
            <button type="button" className="fl-btn is-primary" onClick={addRow}>{label}</button>
          </section>

          <section className="fl-card" aria-label="Total por categoria">
            <div className="fl-hd">
              <div>
                <p className="fl-hint" style={{ margin: 0 }}>Total nesta sequência</p>
                <p className="fl-total fl-num">{money(total)}</p>
              </div>
              <button type="button" className="fl-btn" aria-expanded={manageCat} onClick={function() { setManageCat(!manageCat); }}>{manageCat ? "Fechar" : "Editar"}</button>
            </div>
            {manageCat ? (
              <div>
                <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                  <input className="fl-in" value={catDraft.name} onChange={function(e) { setCatDraft(Object.assign({}, catDraft, { name: e.target.value })); }} onKeyDown={function(e) { if (e.key === "Enter") saveCategory(); }} placeholder={catDraft.id ? "Novo nome" : "Nova categoria"} aria-label="Nome da categoria" />
                  <button type="button" className="fl-btn" style={{ minHeight: 42 }} onClick={saveCategory}>{catDraft.id ? "Guardar" : "Criar"}</button>
                </div>
                {categories.map(function(cat) {
                  return (
                    <div key={cat.id} className="fl-line">
                      <span>{cat.name}</span>
                      <span style={{ display: "flex", flexShrink: 0 }}>
                        <button type="button" className="fl-icon" aria-label={"Mudar o nome de " + cat.name} onClick={function() { setCatDraft({ id: cat.id, name: cat.name }); }}><PencilIcon /></button>
                        {categories.length > 1 ? (
                          <button type="button" className="fl-icon is-del" onClick={function() { removeCategory(cat); }} aria-label={"Apagar " + cat.name}><TrashIcon /></button>
                        ) : null}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : byCategory.map(function(c) {
              return (
                <div key={c.name} className="fl-cat">
                  <div><span>{c.name}</span><span className="fl-num">{money(c.total)}</span></div>
                  <i aria-hidden="true"><i style={{ width: (top ? c.total / top * 100 : 0) + "%" }} /></i>
                </div>
              );
            })}
          </section>
        </aside>
      </div>
    </div>
  );
}

function money(v) {
  return (Number(v) || 0).toLocaleString("pt-PT", { style: "currency", currency: "EUR" });
}

/** Montantes são guardados sempre positivos; o sinal vem do tipo de registo. */
function amountColor(v, kind) {
  if (!v) return "var(--text)";
  return kind === "income" ? "var(--pos)" : "var(--text)";
}
