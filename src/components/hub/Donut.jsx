import { useState } from "react";
import { CHART_CSS } from "./chartCss";

var FILLS = ["#FF8C00", "#FFC27A", "#B05A1C", "#8A8A94", "#4A4C55"];
var SIZE = 260, MID = SIZE / 2, INNER = 24;

function polar(r, a) {
  return [MID + r * Math.sin(a), MID - r * Math.cos(a)];
}

function arc(r, from, to) {
  if (to - from > Math.PI * 1.9999) to = from + Math.PI * 1.9999;
  var big = to - from > Math.PI ? 1 : 0;
  var a = polar(r, from), b = polar(r, to), c = polar(INNER, to), d = polar(INNER, from);
  return "M" + a + "A" + r + " " + r + " 0 " + big + " 1 " + b + "L" + c + "A" + INNER + " " + INNER + " 0 " + big + " 0 " + d + "Z";
}

/** Fatias com raio proporcional ao peso. items = [{ name, total }] já ordenados. */
export default function Donut(props) {
  var activeS = useState(null);
  var active = activeS[0], setActive = activeS[1];
  var items = props.items.slice(0, 4);
  var rest = props.items.slice(4).reduce(function(s, i) { return s + i.total; }, 0);
  if (rest > 0) items.push({ name: "Restantes", total: rest });
  var total = items.reduce(function(s, i) { return s + i.total; }, 0) || 1;
  var top = items.length ? items[0].total : 1;
  var slices = items.map(function(it, i) {
    var share = it.total / total;
    var before = items.slice(0, i).reduce(function(s, x) { return s + x.total; }, 0) / total;
    var from = before * Math.PI * 2;
    var to = (before + share) * Math.PI * 2;
    var r = 62 + 46 * Math.sqrt(it.total / top);
    var mid = (from + to) / 2;
    var at = polar(Math.min(r, 92) * 0.92, mid);
    return { name: it.name, total: it.total, share: share, from: from, to: to, r: r, x: at[0], y: at[1], fill: FILLS[i] };
  });

  return (
    <div className="hb-donut">
      <style>{CHART_CSS}</style>
      <div className="hb-donut-pic">
        <svg viewBox={"0 0 " + SIZE + " " + SIZE} role="img" aria-label={slices.map(function(s) { return s.name + " " + Math.round(s.share * 100) + "%"; }).join(", ")}>
          <circle cx={MID} cy={MID} r="118" fill="none" stroke="rgba(255,255,255,.1)" strokeDasharray="1.5 7" strokeLinecap="round" />
          <circle cx={MID} cy={MID} r="88" fill="rgba(255,255,255,.03)" />
          {slices.map(function(s, i) {
            return <path key={s.name} d={arc(s.r, s.from, s.to)} fill={s.fill} stroke="#1a1b1e" strokeWidth="2.5" strokeLinejoin="round"
              opacity={active == null || active === i ? 1 : 0.35} onMouseEnter={function() { setActive(i); }} onMouseLeave={function() { setActive(null); }} />;
          })}
        </svg>
        {slices.slice(0, 3).map(function(s) {
          return (
            <div key={s.name} className="hb-tag" style={{ left: s.x / SIZE * 100 + "%", top: s.y / SIZE * 100 + "%" }}>
              <b>{Math.round(s.share * 100)}%</b>
              <span>{s.name}</span>
            </div>
          );
        })}
      </div>
      <ul className="hb-legend">
        {slices.map(function(s, i) {
          return (
            <li key={s.name} onMouseEnter={function() { setActive(i); }} onMouseLeave={function() { setActive(null); }}>
              <i style={{ background: s.fill }} /><span>{s.name}</span><b>{props.format(s.total)}</b>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
