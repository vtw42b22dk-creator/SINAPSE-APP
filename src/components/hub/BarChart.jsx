import { useState } from "react";
import { CHART_CSS } from "./chartCss";

/** Topo do eixo que se divide bem em quatro. */
function niceMax(value) {
  if (value <= 0) return 4;
  var base = Math.pow(10, Math.floor(Math.log10(value)));
  var steps = [1, 1.2, 1.6, 2, 2.4, 3.2, 4, 6, 8, 10];
  for (var i = 0; i < steps.length; i++) if (steps[i] * base >= value) return steps[i] * base;
  return 10 * base;
}

/** Barras em cápsula. Um valor negativo sobe na mesma, em vermelho. items = [{ key, label, full, value }], format(value) no balão, axis(value) no eixo, unit = quanto vale 1 no eixo. */
export default function BarChart(props) {
  var items = props.items;
  var hoverS = useState(null);
  var hover = hoverS[0], setHover = hoverS[1];
  var peak = 0;
  items.forEach(function(it, i) { if (it.value > items[peak].value) peak = i; });
  var active = hover != null && hover < items.length ? hover : peak;
  var unit = props.unit || 1;
  var max = niceMax(Math.max.apply(null, items.map(function(it) { return Math.abs(it.value); })) / unit) * unit;
  var ticks = [1, 0.75, 0.5, 0.25, 0];
  var current = items[active];
  var left = (active + 0.5) / items.length * 100;
  var height = Math.abs(current.value) / max * 100;
  var flip = left > 62;

  return (
    <div className={"hb-chart" + (items.length > 16 ? " is-dense" : "")}>
      <style>{CHART_CSS}</style>
      <div className="hb-axis" aria-hidden="true">
        {ticks.map(function(t) { return <span key={t} style={{ bottom: t * 100 + "%" }}>{props.axis(max * t)}</span>; })}
      </div>
      <div className="hb-plot" onMouseLeave={function() { setHover(null); }}>
        {ticks.map(function(t) { return <i key={t} className="hb-line" style={{ bottom: t * 100 + "%" }} />; })}
        <div className="hb-bars">
          {items.map(function(it, i) {
            return (
              <button
                key={it.key}
                type="button"
                className={"hb-col" + (i === active ? " is-on" : "") + (it.value < 0 ? " is-loss" : it.value ? "" : " is-zero")}
                aria-label={it.full + ": " + props.format(it.value)}
                onMouseEnter={function() { setHover(i); }}
                onFocus={function() { setHover(i); }}
                onClick={function() { setHover(i); }}
              >
                <span className="hb-bar" style={{ height: it.value ? Math.max(3, Math.abs(it.value) / max * 100) + "%" : undefined, animationDelay: Math.min(i * 25, 300) + "ms" }} />
                <span className="hb-x">{it.label}</span>
              </button>
            );
          })}
        </div>
        <div className={"hb-tip" + (flip ? " is-flip" : "") + (current.value < 0 ? " is-loss" : "")} style={{ left: left + "%", bottom: Math.max(22, height * 0.55) + "%" }}>
          <b>{props.format(current.value)}</b>
          <span>{current.full}</span>
        </div>
      </div>
    </div>
  );
}
