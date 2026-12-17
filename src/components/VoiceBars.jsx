import { useEffect, useRef } from "react";

var BARS = 36;
var STEP_MS = 55;

/** Ondas de voz clássicas: cada barra é um instante, a mais recente à direita. `meter.current()` dá 0 a 1. */
export default function VoiceBars(props) {
  var canvasRef = useRef(null);
  var meter = props.meter;

  useEffect(function() {
    var canvas = canvasRef.current;
    if (!canvas || !canvas.getContext) return undefined;
    var ctx = canvas.getContext("2d");
    if (!ctx) return undefined;
    var history = [];
    var i;
    for (i = 0; i < BARS; i++) history.push(0);
    var shown = 0;
    var last = 0;
    var raf = 0;
    var width = 0;
    var height = 0;

    function fit() {
      var ratio = window.devicePixelRatio || 1;
      var w = canvas.clientWidth || 200;
      var h = canvas.clientHeight || 28;
      if (w === width && h === height) return;
      width = w;
      height = h;
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }

    function draw() {
      fit();
      ctx.clearRect(0, 0, width, height);
      var slot = width / BARS;
      var bar = Math.max(2, slot * 0.5);
      var mid = height / 2;
      for (i = 0; i < BARS; i++) {
        var value = history[i];
        var h = Math.max(3, value * (height - 2));
        var x = i * slot + (slot - bar) / 2;
        ctx.globalAlpha = 0.35 + 0.65 * (i / (BARS - 1));
        ctx.fillStyle = "#7FBA96";
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, mid - h / 2, bar, h, bar / 2);
        else ctx.rect(x, mid - h / 2, bar, h);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function frame(t) {
      raf = requestAnimationFrame(frame);
      var read = meter && meter.current;
      var target;
      try { target = read ? Number(read()) || 0 : 0; } catch { target = 0; }
      target = Math.max(0, Math.min(1, target));
      shown += (target - shown) * (target > shown ? 0.6 : 0.2);
      if (t - last < STEP_MS) return;
      last = t;
      history.push(shown);
      history.shift();
      draw();
    }

    draw();
    raf = requestAnimationFrame(frame);
    return function() { cancelAnimationFrame(raf); };
  }, [meter]);

  return <canvas ref={canvasRef} className="vx-wave" aria-hidden="true" />;
}
