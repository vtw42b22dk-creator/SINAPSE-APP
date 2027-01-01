import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import * as financeStore from "../lib/financeStore";
import * as incomeStore from "../lib/incomeStore";
import FinanceLedger from "../components/FinanceLedger";
import { PageLoader } from "../components/PageLoader";
import Segmented from "../components/Segmented";
import Donut from "../components/hub/Donut";
import { MODULE_ENTRY_CSS } from "../lib/pageMotion";
import {
  financeStats,
  monthKeyFromDate,
  sequenceLabel,
  shiftMonthKey,
} from "../lib/financeSequences";
import { onSync } from "../lib/syncEvents";

var EXPENSE_ACCENT = "#F2778A";
var INCOME_ACCENT = "#5FD08A";

var FIN_CSS = [
  ".fin{min-height:100%;color:var(--text)}",
  ".fin-top{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) minmax(0,1fr);gap:16px;margin-bottom:26px}",
  ".fin-bal{padding:20px 22px}",
  ".fin-k{font-size:13.5px;color:var(--muted)}",
  ".fin-big{margin:8px 0 14px;font-size:38px;font-weight:350;line-height:1.1;letter-spacing:-.03em;white-space:nowrap}",
  ".fin-num{font-variant-numeric:tabular-nums}",
  ".fin-flow{display:flex;gap:8px;flex-wrap:wrap}",
  ".fin-seq{display:flex;flex-direction:column;padding:20px 22px;cursor:pointer}",
  ".fin-seq:hover{border-color:var(--line-2)}",
  ".fin-seq.on{border-color:rgba(215,139,247,.5);background:linear-gradient(180deg,#221d27,#19181b)}",
  ".fin-seq h3{display:flex;align-items:center;justify-content:space-between;font-size:16px;font-weight:450}",
  ".fin-seq p{margin-top:2px;font-size:13px;color:var(--faint)}",
  ".fin-seq b{margin-top:auto;padding-top:14px;font-size:24px;font-weight:400;letter-spacing:-.02em}",
  ".fin-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:16px}",
  ".fin-month{min-width:130px;text-align:center;font-size:16px}",
  ".fin-month::first-letter{text-transform:uppercase}",
  "#root .fin-step{width:38px;height:38px;padding:0;font-size:18px}",
  ".fin-trio{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:16px}",
  ".fin-trio .ui-card{padding:16px 18px}",
  ".fin-trio b{display:block;margin-top:8px;font-size:24px;font-weight:400;letter-spacing:-.02em}",
  ".fin-two{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px;align-items:start}",
  ".fin-sec{padding:20px 22px 12px}",
  ".fin-sec h2{margin-bottom:10px;font-size:18px;font-weight:400}",
  ".fin-line{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:44px;padding:6px 0;border-top:1px solid var(--line);font-size:14px}",
  ".fin-line>span:first-child{min-width:0;overflow-wrap:anywhere}",
  ".fin-line .fin-num{white-space:nowrap}",
  ".fin-line small{margin-left:8px;font-size:13px;color:var(--faint)}",
  ".fin-none{padding:14px 0;font-size:14px;color:var(--faint)}",
  ".is-pos-t{color:var(--pos)}",
  ".is-neg-t{color:var(--neg)}",
  "@media(max-width:1199px){.fin-top{grid-template-columns:1fr 1fr}.fin-bal{grid-column:1/-1}.fin-two{grid-template-columns:1fr}}",
  "@media(max-width:719px){.fin-top{gap:10px;margin-bottom:20px}.fin-bal,.fin-seq,.fin-sec{padding:16px}.fin-big{font-size:34px}.fin-seq b{font-size:19px}.fin-trio{gap:8px}.fin-trio .ui-card{padding:12px}.fin-trio b{font-size:16px}.fin-head .ui-head-tools{margin-left:0;width:100%}.fin-head .ui-seg{flex:1}.fin-head .ui-seg button,.fin-bar>.ui-seg button{flex:1}.fin-bar>.ui-seg{width:100%}}",
].join("");

function eur(v) {
  return (Number(v) || 0).toLocaleString("pt-PT", { style: "currency", currency: "EUR" });
}

var expenseAdapter = {
  loadCategories: financeStore.loadCategoriesLocal,
  saveCategories: financeStore.saveCategories,
  deleteCategory: financeStore.deleteCategory,
  loadRows: financeStore.loadExpenses,
  saveRows: financeStore.saveExpenses,
  deleteRow: financeStore.deleteExpense,
  pullCategories: financeStore.pullCategories,
  pullRows: financeStore.pullExpenses,
  newRow: financeStore.newExpense,
  newCategory: financeStore.newCategory,
  monthTotal: financeStore.monthTotal,
  todayKey: financeStore.todayKey,
  cloudTables: ["finance_categories", "expenses"],
};

var incomeAdapter = {
  loadCategories: incomeStore.loadCategoriesLocal,
  saveCategories: incomeStore.saveCategories,
  deleteCategory: incomeStore.deleteCategory,
  loadRows: incomeStore.loadIncomes,
  saveRows: incomeStore.saveIncomes,
  deleteRow: incomeStore.deleteIncome,
  pullCategories: incomeStore.pullCategories,
  pullRows: incomeStore.pullIncomes,
  newRow: incomeStore.newIncome,
  newCategory: incomeStore.newCategory,
  monthTotal: incomeStore.monthTotal,
  todayKey: financeStore.todayKey,
  cloudTables: ["income_categories", "incomes"],
};

export default function Finance() {
  var navigate = useNavigate();
  var viewS = useState("move");
  var view = viewS[0], setView = viewS[1];
  var seqS = useState("geral");
  var seq = seqS[0], setSeq = seqS[1];
  var tabS = useState("expense");
  var tab = tabS[0], setTab = tabS[1];
  var monthS = useState(monthKeyFromDate());
  var month = monthS[0], setMonth = monthS[1];
  var dataS = useState({ expenses: [], incomes: [], loading: true });
  var data = dataS[0], setData = dataS[1];
  var tickS = useState(0);
  var tick = tickS[0], setTick = tickS[1];

  var refreshData = useCallback(function() { setTick(function(t) { return t + 1; }); }, []);

  useEffect(function() {
    var alive = true;
    Promise.all([financeStore.loadExpenses(), incomeStore.loadIncomes()]).then(function(res) {
      if (!alive) return;
      setData({ expenses: res[0] || [], incomes: res[1] || [], loading: false });
    }).catch(function() {
      if (!alive) return;
      setData({ expenses: [], incomes: [], loading: false });
    });
    return function() { alive = false; };
  }, [tick]);

  /* O livro aberto só vai buscar o seu lado; sem isto o saldo ficava sem os recursos. */
  useEffect(function() {
    Promise.all([financeStore.pullExpenses(), incomeStore.pullIncomes()]).then(refreshData, refreshData);
  }, [refreshData]);

  useEffect(function() {
    function onFocus() { refreshData(); }
    window.addEventListener("focus", onFocus);
    return function() { window.removeEventListener("focus", onFocus); };
  }, [refreshData]);

  useEffect(function() {
    return onSync(function(detail) {
      if (!detail || !detail.forceLocal) return;
      var table = detail.table;
      if (table && table !== "*" && table !== "expenses" && table !== "incomes" && table !== "finance_categories" && table !== "income_categories") return;
      refreshData();
    });
  }, [refreshData]);

  var stats = useMemo(function() {
    return financeStats(data.expenses, data.incomes, month);
  }, [data, month]);

  var accent = tab === "income" ? INCOME_ACCENT : EXPENSE_ACCENT;
  var saldo = stats.saldo;

  return (
    <div className="fin">
      <style>{MODULE_ENTRY_CSS + FIN_CSS}</style>
      <div className="ui-page">
      <header className="ui-head fin-head">
        <h1 className="mod-h1">Financeiro</h1>
        <div className="ui-head-tools">
          <Segmented label="Vista" options={[{ id: "move", label: "Movimentos" }, { id: "report", label: "Relatório" }]} value={view} onChange={setView} />
          <button type="button" className="fin-btn" onClick={function() { navigate("/quick"); }}>Atalhos</button>
        </div>
      </header>

      <main className="mod-main ui-page-body">
        <div className="fin-top">
          <section className="ui-card fin-bal" aria-label="Saldo vivo">
            <p className="fin-k">Saldo vivo, desde sempre</p>
            <p className={"fin-big fin-num" + (!data.loading && saldo < 0 ? " is-neg-t" : "")}>{data.loading ? "…" : eur(saldo)}</p>
            {!data.loading ? (
              <div className="fin-flow">
                <span className="ui-pill is-pos">+{eur(stats.earned)}</span>
                <span className="ui-pill is-neg">−{eur(stats.spent)}</span>
              </div>
            ) : null}
          </section>
          {(stats.sequences || []).map(function(s) {
            var on = seq === s.id;
            return (
              <button key={s.id} type="button" aria-pressed={on} className={"ui-card fin-seq" + (on ? " on" : "")} onClick={function() { setSeq(s.id); setView("move"); }}>
                <h3>{s.name}</h3>
                <p>{s.hint}</p>
                <b className={"fin-num" + (s.net < 0 ? " is-neg-t" : "")}>{eur(s.net)}</b>
              </button>
            );
          })}
        </div>

        {view === "move" && (
          <div>
            <div className="fin-bar">
              <Segmented label="Tipo de movimento" options={[{ id: "expense", label: "Gastos" }, { id: "income", label: "Recursos" }]} value={tab} onChange={setTab} />
              <span className="fin-k">{sequenceLabel(seq)}</span>
            </div>
            <FinanceLedger
              key={tab + "-" + seq}
              store={tab === "income" ? incomeAdapter : expenseAdapter}
              kind={tab}
              sequence={seq}
              accent={accent}
              label={tab === "income" ? "Registar recurso" : "Registar gasto"}
              loader={<PageLoader accent={accent} lines={4} />}
              onDataChange={refreshData}
            />
          </div>
        )}

        {view === "report" && (
          <Report stats={stats} month={month} setMonth={setMonth} />
        )}
      </main>
      </div>
    </div>
  );
}

function Report(props) {
  var stats = props.stats;
  var month = props.month;
  var setMonth = props.setMonth;

  function lines(rows, tone) {
    return rows.map(function(c) {
      return <div key={c.name} className="fin-line"><span>{c.name}</span><span className={"fin-num " + tone}>{eur(c.total)}</span></div>;
    });
  }

  var moves = (stats.monthIncomes || []).map(function(r) { return { row: r, sign: 1 }; })
    .concat((stats.monthExpenses || []).map(function(r) { return { row: r, sign: -1 }; }));

  return (
    <div>
      <div className="fin-bar">
        <button type="button" className="fin-btn fin-step" aria-label="Mês anterior" onClick={function() { setMonth(shiftMonthKey(month, -1)); }}>‹</button>
        <p className="fin-month">{stats.monthLabel}</p>
        <button type="button" className="fin-btn fin-step" aria-label="Mês seguinte" onClick={function() { setMonth(shiftMonthKey(month, 1)); }}>›</button>
      </div>

      <div className="fin-trio">
        <div className="ui-card"><p className="fin-k">Ganhei</p><b className="fin-num is-pos-t">{eur(stats.monthEarned)}</b></div>
        <div className="ui-card"><p className="fin-k">Gastei</p><b className="fin-num is-neg-t">{eur(stats.monthSpent)}</b></div>
        <div className="ui-card"><p className="fin-k">Ficou</p><b className={"fin-num" + (stats.monthNet < 0 ? " is-neg-t" : "")}>{eur(stats.monthNet)}</b></div>
      </div>

      <div className="fin-two">
        <section className="ui-card fin-sec">
          <h2>Gastos por categoria</h2>
          {(stats.monthExpenseCats || []).length ? <Donut items={stats.monthExpenseCats} format={eur} /> : <p className="fin-none">Sem gastos neste mês.</p>}
        </section>
        <div>
          <section className="ui-card fin-sec" style={{ marginBottom: 16 }}>
            <h2>Por sequência</h2>
            {(stats.sequences || []).map(function(s) {
              return (
                <div key={s.id} className="fin-line">
                  <span>{s.name}</span>
                  <span className="fin-num"><span className="is-pos-t">+{eur(s.monthEarned)}</span>{"  "}<span className="is-neg-t">−{eur(s.monthSpent)}</span></span>
                </div>
              );
            })}
          </section>
          <section className="ui-card fin-sec">
            <h2>De onde veio</h2>
            {(stats.monthIncomeCats || []).length ? lines(stats.monthIncomeCats, "is-pos-t") : <p className="fin-none">Sem recursos neste mês.</p>}
          </section>
        </div>
      </div>

      <section className="ui-card fin-sec">
        <h2>Movimentos do mês</h2>
        {moves.length ? moves.map(function(m) {
          return (
            <div key={m.sign + m.row.id} className="fin-line">
              <span>{m.row.title}<small>{sequenceLabel(m.row.sequence)}</small></span>
              <span className={"fin-num " + (m.sign > 0 ? "is-pos-t" : "is-neg-t")}>{m.sign > 0 ? "+" : "−"}{eur(m.row.amount)}</span>
            </div>
          );
        }) : <p className="fin-none">Ainda não registaste nada neste mês.</p>}
      </section>
    </div>
  );
}
