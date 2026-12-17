/** Faixas de dia todo na semana: dias seguidos do mesmo bloco ficam numa barra. */

var DAY_MIN = 1440;
export var MAX_SPAN_MIN = 30 * DAY_MIN;

function pad(n) {
  return n < 10 ? "0" + n : "" + n;
}

function clockMin(time) {
  var parts = String(time || "").split(":");
  return (+parts[0] || 0) * 60 + (+parts[1] || 0);
}

function clockOf(minutes) {
  var m = ((Math.round(minutes) % DAY_MIN) + DAY_MIN) % DAY_MIN;
  return pad(Math.floor(m / 60)) + ":" + pad(m % 60);
}

function lengthOf(ev) {
  return Math.max(15, Number(ev && ev.duration) || 60);
}

export function shiftDayKey(key, days) {
  var parts = String(key || "").split("-");
  var dt = new Date(Date.UTC(+parts[0], +parts[1] - 1, +parts[2] + (days || 0)));
  return dt.getUTCFullYear() + "-" + pad(dt.getUTCMonth() + 1) + "-" + pad(dt.getUTCDate());
}

export function dayGap(fromKey, toKey) {
  var a = String(fromKey || "").split("-");
  var b = String(toKey || "").split("-");
  var start = Date.UTC(+a[0], +a[1] - 1, +a[2]);
  var end = Date.UTC(+b[0], +b[1] - 1, +b[2]);
  if (!isFinite(start) || !isFinite(end)) return 0;
  return Math.round((end - start) / 86400000);
}

/** Minutos do início ao fim. Um fim antes do início no mesmo dia quer dizer o dia seguinte. */
export function spanMinutes(startDay, startTime, endDay, endTime) {
  var gap = Math.max(0, dayGap(startDay, endDay || startDay));
  var diff = gap * DAY_MIN + clockMin(endTime) - clockMin(startTime);
  if (diff <= 0) diff += DAY_MIN;
  return Math.min(MAX_SPAN_MIN, diff);
}

/** Dia e hora a que o evento acaba; acabar à meia-noite conta como fim do próprio dia. */
export function eventEnd(dayKey, time, duration) {
  var total = clockMin(time) + Math.max(0, Number(duration) || 0);
  var days = Math.max(0, Math.ceil(total / DAY_MIN) - 1);
  return { day: shiftDayKey(dayKey, days), time: clockOf(total), days: days };
}

export function crossesMidnight(ev) {
  return !!ev && !ev.allDay && !ev.openEnd && !!ev.time && clockMin(ev.time) + lengthOf(ev) > DAY_MIN;
}

/**
 * Junta a cada dia os pedaços dos eventos que vêm da noite anterior.
 * Os pedaços levam carry.from e carry.ev para abrir e editar o evento original.
 */
export function carryOver(eventsByDay) {
  var source = eventsByDay || {};
  var out = {};
  Object.keys(source).forEach(function(day) { out[day] = (source[day] || []).slice(); });
  Object.keys(source).forEach(function(day) {
    (source[day] || []).forEach(function(ev) {
      if (!crossesMidnight(ev)) return;
      var left = clockMin(ev.time) + lengthOf(ev) - DAY_MIN;
      var step = 1;
      while (left > 0 && step <= 31) {
        var key = shiftDayKey(day, step);
        var piece = Object.assign({}, ev, {
          time: "00:00",
          duration: Math.min(left, DAY_MIN),
          openEnd: false,
          carry: { from: day, ev: ev, until: left < DAY_MIN ? clockOf(left) : "" },
        });
        out[key] = (out[key] || []).concat([piece]);
        left -= DAY_MIN;
        step += 1;
      }
    });
  });
  return out;
}

function groupKey(ev) {
  var stamp = ev && ev.updated ? String(ev.updated) : (ev && ev.id ? String(ev.id) : "");
  return [
    (ev && ev.title ? String(ev.title) : "").trim(),
    (ev && ev.color) || "",
    (ev && ev.notes ? String(ev.notes) : "").trim(),
    stamp,
  ].join("\u0001");
}

/**
 * weekDays: chaves YYYY-MM-DD de segunda a domingo.
 * eventsByDay: { [dayKey]: events[] }.
 * Dias consecutivos com o mesmo título, cor, notas e instante de criação
 * (cópias feitas de uma vez no formulário) fundem-se. Dias intercalados ficam à parte.
 */
export function layoutAllDaySpans(weekDays, eventsByDay) {
  var days = weekDays || [];
  var groups = {};
  days.forEach(function(day, index) {
    var list = ((eventsByDay || {})[day] || []).filter(function(ev) { return ev && ev.allDay; });
    list.forEach(function(ev) {
      var key = groupKey(ev);
      if (!groups[key]) groups[key] = [];
      groups[key].push({ ev: ev, index: index, day: day });
    });
  });

  var placed = [];
  Object.keys(groups).forEach(function(key) {
    var items = groups[key].slice().sort(function(a, b) {
      if (a.index !== b.index) return a.index - b.index;
      return String(a.ev.id || "").localeCompare(String(b.ev.id || ""));
    });
    var run = [];
    function flush() {
      if (!run.length) return;
      placed.push({
        id: key + ":" + run[0].index + ":" + (run[0].ev.id || ""),
        start: run[0].index,
        end: run[run.length - 1].index,
        dayKey: run[0].day,
        ev: run[0].ev,
        ids: run.map(function(item) { return item.ev.id; }),
      });
      run = [];
    }
    items.forEach(function(item) {
      if (!run.length) {
        run = [item];
        return;
      }
      var prev = run[run.length - 1];
      if (item.index === prev.index + 1) run.push(item);
      else {
        flush();
        run = [item];
      }
    });
    flush();
  });

  placed.sort(function(a, b) {
    if (a.start !== b.start) return a.start - b.start;
    return (b.end - b.start) - (a.end - a.start);
  });

  var laneEnd = [];
  placed.forEach(function(span) {
    var lane = 0;
    while (laneEnd[lane] != null && laneEnd[lane] >= span.start) lane += 1;
    laneEnd[lane] = span.end;
    span.lane = lane;
  });

  return { spans: placed, lanes: Math.max(1, laneEnd.length) };
}
