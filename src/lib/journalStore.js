import {
  deleteRemoteIds,
  getUser,
  readLocal,
  replaceRows,
  fetchRemoteState,
  selectRowsMerged,
  uid,
  writeLocal,
  scopedKey,
} from "./cloudStore";
import { safePullMerge } from "./syncEngine";
import { hydrateJournalBlocks, stripAttachmentRef } from "./attachmentsStore";
import { isCloudPullPaused } from "./cloudSyncGuard";
import { supabase } from "./supabase";

var SPACES = "journal-spaces-v1";
var BLOCKS = "journal-blocks-v1";
var NOTE_LAYOUT_KEY = "journal-note-layout-v1";
var NOTE_LAYOUT_TABLE = "journal_note_layout";
var LAYOUT_ROW_ID = "layout";
var LEGACY_NOTE_BLOCKS_KEY = "sinapse-journal-note-blocks-v1";

var LAYOUT_SCHEMA = 2;

function timeOf(row) {
  if (!row) return 0;
  var fromAt = 0;
  if (row.updated_at) {
    var parsed = new Date(row.updated_at).getTime();
    if (isFinite(parsed) && parsed > 0) fromAt = parsed;
  }
  var fromUp = Number(row.updated);
  if (!isFinite(fromUp) || fromUp < 0) fromUp = 0;
  return Math.max(fromAt, fromUp);
}

function emptyNoteLayout() {
  return { blocks: [], assign: {}, collapsed: {}, hidden: {}, updated: 0, schema: 0 };
}

function copyHidden(src) {
  var hidden = src && src.hidden;
  if (!hidden || typeof hidden !== "object" || Array.isArray(hidden)) return {};
  var out = {};
  Object.keys(hidden).forEach(function(key) {
    if (key && hidden[key]) out[key] = 1;
  });
  return out;
}

function layoutPayload(row) {
  if (!row) return {};
  var payload = row.payload != null ? row.payload : row.data;
  if (typeof payload === "string") {
    try { payload = JSON.parse(payload); } catch (e) { payload = null; }
  }
  if (payload && typeof payload === "object" && (Array.isArray(payload.blocks) || payload.assign || payload.collapsed)) {
    return payload;
  }
  if (Array.isArray(row.blocks) || row.assign || row.collapsed || row.hidden) {
    return {
      blocks: row.blocks,
      assign: row.assign,
      collapsed: row.collapsed,
      hidden: row.hidden,
      schema: row.schema,
      updated: row.updated,
    };
  }
  return payload && typeof payload === "object" ? payload : {};
}

function normalizeNoteLayoutRow(row) {
  if (!row) return Object.assign({ id: LAYOUT_ROW_ID, updated: 0 }, emptyNoteLayout());
  var p = layoutPayload(row);
  var updated = timeOf(row) || timeOf(p) || 0;
  return {
    id: row.id || LAYOUT_ROW_ID,
    blocks: Array.isArray(p.blocks) ? p.blocks : [],
    assign: p.assign && typeof p.assign === "object" ? p.assign : {},
    collapsed: p.collapsed && typeof p.collapsed === "object" ? p.collapsed : {},
    hidden: copyHidden(p),
    updated: updated || 0,
    schema: p.schema || row.schema || 0,
  };
}

function noteLayoutToDb(layout) {
  var l = layout || emptyNoteLayout();
  return {
    id: LAYOUT_ROW_ID,
    payload: {
      blocks: l.blocks || [],
      assign: l.assign || {},
      collapsed: l.collapsed || {},
      hidden: copyHidden(l),
      schema: l.schema || LAYOUT_SCHEMA,
      updated: l.updated || Date.now(),
    },
    updated: l.updated || Date.now(),
  };
}

function layoutScore(layout) {
  if (!layout) return 0;
  var n = (layout.blocks || []).length;
  var assign = layout.assign || {};
  n += Object.keys(assign).length;
  return n;
}

function cloneLayout(layout) {
  var l = layout || emptyNoteLayout();
  return {
    id: LAYOUT_ROW_ID,
    blocks: (l.blocks || []).slice(),
    assign: Object.assign({}, l.assign || {}),
    collapsed: Object.assign({}, l.collapsed || {}),
    hidden: copyHidden(l),
    updated: l.updated || 0,
    schema: l.schema || 0,
  };
}

function stampLayoutSchema(layout, migrated) {
  var out = cloneLayout(layout);
  out.schema = LAYOUT_SCHEMA;
  if (migrated) {
    out._migrated = true;
    out.updated = Date.now();
  }
  return out;
}

/**
 * Layout é um documento único. União de `assign` fazia notas voltarem
 * para canais já removidos. Agora: last-write-wins. Na 1.ª migração
 * (schema < 2) escolhe-se a cópia mais organizada (mais canais/notas).
 */
export function mergeLayouts(a, b) {
  var left = a || emptyNoteLayout();
  var right = b || emptyNoteLayout();
  var sa = layoutScore(left);
  var sb = layoutScore(right);
  if (sa === 0 && sb === 0) {
    return stampLayoutSchema(((left.updated || 0) >= (right.updated || 0)) ? left : right, false);
  }
  if (sa === 0) {
    if ((left.schema || 0) >= LAYOUT_SCHEMA && (left.updated || 0) > (right.updated || 0)) return cloneLayout(left);
    return stampLayoutSchema(right, (right.schema || 0) < LAYOUT_SCHEMA);
  }
  if (sb === 0) {
    if ((right.schema || 0) >= LAYOUT_SCHEMA && (right.updated || 0) > (left.updated || 0)) return cloneLayout(right);
    return stampLayoutSchema(left, (left.schema || 0) < LAYOUT_SCHEMA);
  }

  var lv = left.schema || 0;
  var rv = right.schema || 0;
  if (lv < LAYOUT_SCHEMA && rv < LAYOUT_SCHEMA) {
    var picked = sa > sb ? left : (sb > sa ? right : ((left.updated || 0) >= (right.updated || 0) ? left : right));
    return stampLayoutSchema(picked, true);
  }
  if (lv >= LAYOUT_SCHEMA && rv < LAYOUT_SCHEMA) {
    if ((right.updated || 0) > (left.updated || 0)) return cloneLayout(right);
    return cloneLayout(left);
  }
  if (rv >= LAYOUT_SCHEMA && lv < LAYOUT_SCHEMA) {
    if ((left.updated || 0) > (right.updated || 0)) return cloneLayout(left);
    return cloneLayout(right);
  }
  // A cópia mais recente ganha, mesmo com menos categorias.
  // A regra anterior (a mais "completa" em 2 min) voltava a pôr a nota na categoria antiga.
  if ((left.updated || 0) !== (right.updated || 0)) {
    return cloneLayout((left.updated || 0) > (right.updated || 0) ? left : right);
  }
  return cloneLayout(sa >= sb ? left : right);
}

async function migrateLegacyNoteLayout() {
  try {
    var sk = await scopedKey(NOTE_LAYOUT_KEY);
    if (localStorage.getItem(sk)) return;
    var raw = localStorage.getItem(LEGACY_NOTE_BLOCKS_KEY);
    if (!raw) return;
    var v = JSON.parse(raw);
    var row = noteLayoutToDb(Object.assign(emptyNoteLayout(), v || {}, { updated: Date.now() }));
    await writeLocal(NOTE_LAYOUT_KEY, [row]);
  } catch (e) {}
}

var LAYOUT_BLOCK_ID = "journal-layout-block";
var LAYOUT_BLOCK_TYPE = "__layout__";
var CATS_SPACE_ID = "__journal_cats__";

function isCatsSpace(s) {
  return !!(s && s.id === CATS_SPACE_ID);
}

function stripCatsSpaces(list) {
  return (list || []).filter(function(s) { return !isCatsSpace(s); });
}

function layoutFromSpace(s) {
  if (!s) return null;
  try {
    var p = typeof s.title === "string" ? JSON.parse(s.title) : s.title;
    if (!p || typeof p !== "object") return null;
    return normalizeNoteLayoutRow({
      id: LAYOUT_ROW_ID,
      payload: p,
      updated: s.updated || (s.updated_at ? new Date(s.updated_at).getTime() : 0),
    });
  } catch (e) {
    return null;
  }
}

function spaceFromLayout(layout) {
  // Aceita o documento {blocks, assign} ou a linha {payload, updated}.
  // Passar a linha crua gravava categorias vazias com o carimbo novo.
  var l = normalizeNoteLayoutRow(layout || emptyNoteLayout());
  return {
    id: CATS_SPACE_ID,
    title: JSON.stringify({
      blocks: l.blocks || [],
      assign: l.assign || {},
      collapsed: l.collapsed || {},
      hidden: copyHidden(l),
      schema: l.schema || LAYOUT_SCHEMA,
      updated: l.updated || Date.now(),
    }),
    color: "#000000",
    updated: l.updated || Date.now(),
  };
}

function extractLayoutFromSpaces(list) {
  var found = (list || []).find(isCatsSpace);
  return found ? layoutFromSpace(found) : null;
}

function isLayoutBlock(b) {
  return !!(b && (b.id === LAYOUT_BLOCK_ID || b.type === LAYOUT_BLOCK_TYPE));
}

function layoutFromBlock(b) {
  if (!b) return null;
  try {
    var p = b.content;
    if (typeof p === "string") p = JSON.parse(p);
    if (!p || typeof p !== "object") return null;
    return normalizeNoteLayoutRow({
      id: LAYOUT_ROW_ID,
      payload: p,
      updated: b.updated || (b.updated_at ? new Date(b.updated_at).getTime() : 0),
    });
  } catch (e) {
    return null;
  }
}

function layoutToBlock(layout) {
  var l = normalizeNoteLayoutRow(layout || emptyNoteLayout());
  return {
    id: LAYOUT_BLOCK_ID,
    space_id: LAYOUT_BLOCK_ID,
    type: LAYOUT_BLOCK_TYPE,
    content: JSON.stringify({
      blocks: l.blocks || [],
      assign: l.assign || {},
      collapsed: l.collapsed || {},
      hidden: copyHidden(l),
      schema: l.schema || LAYOUT_SCHEMA,
      updated: l.updated || Date.now(),
    }),
    meta: {},
    order_index: 0,
    updated: l.updated || Date.now(),
  };
}

function stripLayoutBlocks(list) {
  return (list || []).filter(function(b) { return !isLayoutBlock(b); });
}

function extractLayoutFromBlocks(list) {
  var found = (list || []).find(isLayoutBlock);
  return found ? layoutFromBlock(found) : null;
}

function normalizeSpace(s) {
  return {
    id: s.id,
    title: s.title || "Tema",
    color: s.color || "#E6E6E9",
    updated: timeOf(s),
  };
}

function normalizeBlock(b) {
  return {
    id: b.id,
    space_id: b.space_id,
    type: b.type || "text",
    content: b.content || "",
    meta: b.meta && typeof b.meta === "object" ? b.meta : {},
    order_index: b.order_index || 0,
    updated: timeOf(b),
  };
}

function textLen(html) {
  if (!html) return 0;
  return String(html).replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim().length;
}

function pickRicherBlock(a, b) {
  var ta = timeOf(a);
  var tb = timeOf(b);
  if (ta !== tb) return ta > tb ? a : b;
  var la = textLen(a.content);
  var lb = textLen(b.content);
  if (la === 0 && lb > 0) return b;
  if (lb === 0 && la > 0) return a;
  return la >= lb ? a : b;
}

/** Junta blocos preferindo texto mais completo (evita apagar conteúdo). */
export function mergeBlocksByContent(local, remote) {
  var map = {};
  (remote || []).forEach(function(r) {
    var n = normalizeBlock(r);
    if (n.id) map[n.id] = n;
  });
  (local || []).forEach(function(l) {
    var nl = normalizeBlock(l);
    if (!nl.id) return;
    var r = map[nl.id];
    map[nl.id] = r ? pickRicherBlock(nl, r) : nl;
  });
  return Object.values(map);
}

/** Pull: junta com remoto; eliminações remotas não voltam a ser enviadas. */
export function mergeBlocksForPull(local, remote, editingBlock, deletedIds, ctx) {
  ctx = ctx || {};
  var loc = local || [];
  var rem = remote || [];
  var deleted = {};
  (deletedIds || []).forEach(function(id) { if (id) deleted[id] = true; });
  var seen = {};
  (ctx.seenIds || []).forEach(function(id) { if (id) seen[id] = true; });
  var hadSeen = (ctx.seenIds || []).length > 0;
  var dropped = Array.isArray(ctx.droppedIds) ? ctx.droppedIds : [];
  ctx.droppedIds = dropped;
  var now = ctx.now || Date.now();

  if (ctx.authoritative === false) {
    return loc.map(function(l) { return normalizeBlock(l); });
  }

  rem = rem.filter(function(r) {
    var n = normalizeBlock(r);
    return n.id && !deleted[n.id];
  });

  function drop(id) {
    if (id) dropped.push(id);
  }

  function keepUnseen(nl) {
    if (!nl.id || deleted[nl.id]) return false;
    if (seen[nl.id]) return false;
    if (hadSeen) return true;
    var age = now - (nl.updated || 0);
    return age >= 0 && age <= 30 * 60 * 1000;
  }

  if (!rem.length) {
    if (hadSeen) {
      return loc.map(function(l) { return normalizeBlock(l); }).filter(function(n) {
        if (!n.id || deleted[n.id] || seen[n.id]) {
          if (n.id) drop(n.id);
          return false;
        }
        return true;
      });
    }
    if (!loc.length) return [];
    return loc.map(function(l) { return normalizeBlock(l); }).filter(function(n) {
      return n.id && !deleted[n.id];
    });
  }

  var map = {};
  rem.forEach(function(r) {
    var n = normalizeBlock(r);
    if (n.id) map[n.id] = n;
  });
  loc.forEach(function(l) {
    var nl = normalizeBlock(l);
    if (!nl.id) return;
    if (deleted[nl.id]) {
      drop(nl.id);
      return;
    }
    var r = map[nl.id];
    if (r) map[nl.id] = pickRicherBlock(nl, r);
    else if (keepUnseen(nl)) map[nl.id] = nl;
    else drop(nl.id);
  });
  return Object.values(map);
}

function blocksToUi(merged) {
  return hydrateJournalBlocks(
    merged.map(function(b) {
      return {
        id: b.id,
        space_id: b.space_id,
        type: b.type,
        content: b.content,
        meta: b.meta,
        order_index: b.order_index,
        updated: b.updated || 0,
      };
    })
  );
}

function overlayEditingBlock(merged, editingBlock) {
  if (!editingBlock || !editingBlock.id) return merged;
  var map = {};
  merged.forEach(function(b) {
    map[b.id] = b;
  });
  var nc = normalizeBlock(editingBlock);
  var prev = map[editingBlock.id];
  map[editingBlock.id] = prev ? pickRicherBlock(nc, prev) : nc;
  return Object.values(map);
}

function sanitizeBlockForSave(b) {
  var meta = Object.assign({}, b.meta || {});
  if (meta.attachment) meta.attachment = stripAttachmentRef(meta.attachment);
  var content = b.content || "";
  if (content.length > 200000 && meta.attachment && meta.attachment.url) content = meta.attachment.url;
  try {
    JSON.stringify(meta);
  } catch (e) {
    meta = {};
  }
  return {
    id: b.id,
    space_id: b.space_id,
    type: b.type || "text",
    content: content,
    meta: meta,
    order_index: b.order_index || 0,
    updated: timeOf(b) || Date.now(),
  };
}

var rememberedLayout = null;
var rememberedBlocks = null;
var blocksSaveRev = 0;
var spacesSaveRev = 0;
var layoutSaveRev = 0;
var layoutPushedUpdated = 0;
var writeTail = Promise.resolve();
var keyCache = {};
var LAST_USER_STORAGE = "sinapse-last-user-id-v1";

function enqueueWrite(task) {
  var run = writeTail.then(task, task);
  writeTail = run.then(function() { return null; }, function() { return null; });
  return run;
}

function cachedScopedKey(base) {
  if (keyCache[base]) return keyCache[base];
  var uid = "local";
  try { uid = localStorage.getItem(LAST_USER_STORAGE) || "local"; } catch (e) {}
  return base + ":" + uid;
}

async function rememberScopedKey(base) {
  try { keyCache[base] = await scopedKey(base); } catch (e) { keyCache[base] = cachedScopedKey(base); }
  return keyCache[base];
}

function writeSnapshotSync(base, value) {
  var key = keyCache[base];
  if (!key) return;
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
}

function rememberLayout(layout) {
  if (!layout) return rememberedLayout;
  var next = stripLayoutFlags(layout);
  next.schema = next.schema || LAYOUT_SCHEMA;
  if (!rememberedLayout || (next.updated || 0) >= (rememberedLayout.updated || 0)) {
    rememberedLayout = cloneLayout(next);
  }
  return rememberedLayout;
}

function freshestLayout(layout) {
  rememberLayout(layout);
  return cloneLayout(rememberedLayout || layout || emptyNoteLayout());
}

function stampSpaceRow(s) {
  var updated = Number(s && s.updated);
  if (!isFinite(updated) || updated < 1) updated = 1;
  return { id: s.id, title: (s && s.title) || "Tema", color: (s && s.color) || "#E6E6E9", updated: updated };
}

function blocksWithLayout(contentRows, layout) {
  var rows = stripLayoutBlocks(contentRows || []).map(sanitizeBlockForSave);
  var keep = layout && layoutScore(layout) > 0 ? layout : null;
  if (!keep && rememberedLayout && layoutScore(rememberedLayout) > 0) keep = rememberedLayout;
  if (keep && layoutScore(keep) > 0) rows.push(sanitizeBlockForSave(layoutToBlock(keep)));
  return rows;
}

/** A lista da nuvem manda nos ids. Texto local mais recente fica. Notas criadas agora não desaparecem. */
function overlayHeldBlocks(authoritative, held) {
  var map = {};
  (authoritative || []).forEach(function(b) {
    var n = normalizeBlock(b);
    if (!n.id || isLayoutBlock(n)) return;
    map[n.id] = n;
  });
  (held || []).forEach(function(b) {
    var n = normalizeBlock(b);
    if (!n.id || isLayoutBlock(n)) return;
    var cur = map[n.id];
    if (!cur) {
      if (Date.now() - (n.updated || 0) < 90 * 1000) map[n.id] = n;
      return;
    }
    if ((n.updated || 0) > (cur.updated || 0)) map[n.id] = n;
  });
  return Object.values(map);
}

export function holdBlocks(blocks) {
  rememberedBlocks = stripLayoutBlocks(blocks || []).map(sanitizeBlockForSave);
  return rememberedBlocks;
}

export function holdLayout(layout) {
  if (!layout) return rememberedLayout;
  var next = stripLayoutFlags(layout);
  next.schema = next.schema || LAYOUT_SCHEMA;
  return rememberLayout(next);
}

export async function loadSpacesLocal() {
  await rememberScopedKey(SPACES);
  var local = await readLocal(SPACES, []);
  if (!stripCatsSpaces(local).length) {
    var blocks = await readLocal(BLOCKS, []);
    var seen = {};
    (blocks || []).forEach(function(b) {
      if (b && b.space_id && !isLayoutBlock(b) && b.space_id !== CATS_SPACE_ID) seen[b.space_id] = true;
    });
    var recovered = Object.keys(seen).map(function(id) {
      return { id: id, title: "Recuperado", color: "#E6E6E9", updated: Date.now() };
    });
    if (recovered.length) {
      local = local.concat(recovered);
      await writeLocal(SPACES, local);
    }
  }
  return stripCatsSpaces(local);
}

export async function loadBlocksLocal() {
  await rememberScopedKey(BLOCKS);
  var local = await readLocal(BLOCKS, []);
  var content = stripLayoutBlocks(local);
  if (rememberedBlocks) content = overlayHeldBlocks(content, rememberedBlocks);
  rememberedBlocks = content.map(sanitizeBlockForSave);
  var embedded = extractLayoutFromBlocks(local);
  if (embedded) rememberLayout(embedded);
  return blocksToUi(rememberedBlocks);
}

export async function pullSpaces() {
  try {
    var merged = await safePullMerge(SPACES, "journal_spaces", normalizeSpace);
    return stripCatsSpaces(merged || []);
  } catch (e) {
    return loadSpacesLocal();
  }
}

export async function pullBlocks(editingBlock) {
  try {
    var merged = await safePullMerge(BLOCKS, "journal_blocks", normalizeBlock, function(local, remote, deletedIds, ctx) {
      return overlayEditingBlock(mergeBlocksForPull(local, remote, editingBlock, deletedIds, ctx), editingBlock);
    });
    return enqueueWrite(async function() {
      var combined = rememberedBlocks
        ? overlayHeldBlocks(stripLayoutBlocks(merged), rememberedBlocks)
        : stripLayoutBlocks(merged);
      if (editingBlock && editingBlock.id) combined = overlayEditingBlock(combined, editingBlock);
      var disk = await readLocal(BLOCKS, []);
      var layout = freshestLayout(extractLayoutFromBlocks(disk));
      var rows = blocksWithLayout(combined, layout);
      rememberedBlocks = stripLayoutBlocks(rows).map(sanitizeBlockForSave);
      if (rows.length) await writeLocal(BLOCKS, rows);
      return blocksToUi(rememberedBlocks);
    });
  } catch (e) {
    return loadBlocksLocal();
  }
}

export async function loadSpaces() {
  var rows = await selectRowsMerged("journal_spaces", SPACES, [], normalizeSpace);
  rows = stripCatsSpaces(rows);
  if (!rows.length) return [{ id: uid("js"), title: "Livre", color: "#E6E6E9" }];
  return rows;
}

export function saveSpaces(spaces, layout) {
  var rev = ++spacesSaveRev;
  rememberLayout(layout);
  var rows = stripCatsSpaces(spaces || []).map(stampSpaceRow);
  var keep = freshestLayout(layout);
  if (keep && layoutScore(keep) > 0) rows.push(spaceFromLayout(keep));
  writeSnapshotSync(SPACES, rows);
  return enqueueWrite(async function() {
    if (rev !== spacesSaveRev) return { ok: true, cloud: true, skippedStale: true };
    await rememberScopedKey(SPACES);
    var latest = stripCatsSpaces(spaces || []).map(stampSpaceRow);
    try {
      var spaceState = await fetchRemoteState("journal_spaces", normalizeSpace);
      if (rev !== spacesSaveRev) return { ok: true, cloud: true, skippedStale: true };
      if (spaceState.authoritative) {
        var remoteSpaces = {};
        (spaceState.rows || []).forEach(function(r) {
          var n = normalizeSpace(r);
          if (n.id && n.id !== CATS_SPACE_ID) remoteSpaces[n.id] = n;
        });
        latest = latest.map(function(s) {
          var remote = remoteSpaces[s.id];
          if (!remote) return s;
          return (s.updated || 0) >= (remote.updated || 0) ? s : remote;
        });
      }
    } catch (e) {}
    var layoutKeep = freshestLayout(layout);
    if (layoutKeep && layoutScore(layoutKeep) > 0) latest.push(spaceFromLayout(layoutKeep));
    else {
      var existing = extractLayoutFromSpaces(await readLocal(SPACES, []));
      if (existing && layoutScore(existing) > 0) latest.push(spaceFromLayout(existing));
    }
    writeSnapshotSync(SPACES, latest);
    return replaceRows("journal_spaces", SPACES, latest, { pruneOrphans: false });
  });
}

export async function loadBlocks() {
  return loadBlocksLocal();
}

export function saveBlocks(blocks, layout) {
  var rev = ++blocksSaveRev;
  rememberedBlocks = stripLayoutBlocks(blocks || []).map(sanitizeBlockForSave);
  rememberLayout(layout);
  var rows = blocksWithLayout(rememberedBlocks, freshestLayout(layout));
  if (rows.length) writeSnapshotSync(BLOCKS, rows);
  return enqueueWrite(async function() {
    if (rev !== blocksSaveRev) return { ok: true, cloud: true, skippedStale: true };
    await rememberScopedKey(BLOCKS);
    try {
      var blockState = await fetchRemoteState("journal_blocks", normalizeBlock);
      if (rev !== blocksSaveRev) return { ok: true, cloud: true, skippedStale: true };
      if (blockState.authoritative && rememberedBlocks) {
        var remoteBlocks = {};
        (blockState.rows || []).forEach(function(r) {
          var n = normalizeBlock(r);
          if (n.id && !isLayoutBlock(n)) remoteBlocks[n.id] = n;
        });
        rememberedBlocks = rememberedBlocks.map(function(b) {
          var remote = remoteBlocks[b.id];
          return remote ? pickRicherBlock(b, remote) : b;
        });
      }
    } catch (e) {}
    var latest = rememberedBlocks || [];
    var keep = freshestLayout(layout);
    if (!keep || layoutScore(keep) === 0) {
      var existing = extractLayoutFromBlocks(await readLocal(BLOCKS, []));
      if (existing && layoutScore(existing) > 0) keep = existing;
    }
    var out = blocksWithLayout(latest, keep);
    if (!out.length) return { ok: true, cloud: true, rows: [], skippedEmpty: true };
    writeSnapshotSync(BLOCKS, out);
    return replaceRows("journal_blocks", BLOCKS, out, { pruneOrphans: false });
  });
}

export async function saveAll(spaces, blocks, layout) {
  var s = await saveSpaces(spaces || [], layout);
  var b = await saveBlocks(blocks || [], layout);
  var l = layout ? await saveNoteLayout(layout) : { ok: true };
  return { ok: s.ok && b.ok && l.ok, error: s.error || b.error || l.error, spaces: s, blocks: b, layout: l };
}

export async function loadNoteLayoutLocal() {
  await rememberScopedKey(NOTE_LAYOUT_KEY);
  await migrateLegacyNoteLayout();
  var rows = await readLocal(NOTE_LAYOUT_KEY, []);
  var row = rows.find(function(r) { return r && r.id === LAYOUT_ROW_ID; });
  var normalized = row
    ? normalizeNoteLayoutRow(row)
    : Object.assign({ id: LAYOUT_ROW_ID, updated: 0 }, emptyNoteLayout());
  rememberLayout(normalized);
  return freshestLayout(normalized);
}

function layoutBodyEqual(a, b) {
  return JSON.stringify({
    blocks: (a && a.blocks) || [],
    assign: (a && a.assign) || {},
    collapsed: (a && a.collapsed) || {},
    hidden: copyHidden(a),
  }) === JSON.stringify({
    blocks: (b && b.blocks) || [],
    assign: (b && b.assign) || {},
    collapsed: (b && b.collapsed) || {},
    hidden: copyHidden(b),
  });
}

function stripLayoutFlags(layout) {
  var out = cloneLayout(layout);
  delete out._migrated;
  delete out._dirty;
  return out;
}

export async function pullNoteLayout() {
  try {
    if (isCloudPullPaused("journal_note_layout")) {
      return freshestLayout(await loadNoteLayoutLocal());
    }
    var local = await loadNoteLayoutLocal();
    var remote = emptyNoteLayout();
    try {
      var merged = await safePullMerge(NOTE_LAYOUT_KEY, NOTE_LAYOUT_TABLE, normalizeNoteLayoutRow);
      var tableRow = (merged || []).find(function(r) { return r && r.id === LAYOUT_ROW_ID; });
      if (tableRow) remote = normalizeNoteLayoutRow(tableRow);
    } catch (e) {}

    var fromBlocks = extractLayoutFromBlocks(await readLocal(BLOCKS, []));
    var fromSpaces = extractLayoutFromSpaces(await readLocal(SPACES, []));
    return enqueueWrite(async function() {
      var disk = await loadNoteLayoutLocal();
      var picked = mergeLayouts(disk, local);
      picked = mergeLayouts(picked, remote);
      picked = mergeLayouts(picked, fromBlocks || emptyNoteLayout());
      picked = mergeLayouts(picked, fromSpaces || emptyNoteLayout());
      if (rememberedLayout) picked = mergeLayouts(picked, rememberedLayout);
      if (layoutScore(picked) > 0 && layoutScore(remote) === 0 && (picked.schema || 0) < LAYOUT_SCHEMA) {
        picked = stampLayoutSchema(picked, true);
      }
      var row = noteLayoutToDb(stripLayoutFlags(picked));
      await writeLocal(NOTE_LAYOUT_KEY, [row]);
      rememberLayout(picked);
      writeSnapshotSync(NOTE_LAYOUT_KEY, [row]);
      return freshestLayout(picked);
    });
  } catch (e) {
    return loadNoteLayoutLocal();
  }
}

export function saveNoteLayout(layout) {
  var incoming = stripLayoutFlags(layout || emptyNoteLayout());
  incoming.schema = LAYOUT_SCHEMA;
  if (!incoming.updated) incoming.updated = Date.now();
  rememberLayout(incoming);
  var rev = ++layoutSaveRev;
  var rowNow = noteLayoutToDb(freshestLayout(incoming));
  writeSnapshotSync(NOTE_LAYOUT_KEY, [rowNow]);
  return enqueueWrite(function() {
    return persistLayoutNow(rev, incoming);
  });
}

async function persistLayoutNow(rev, incoming) {
  if (rev !== layoutSaveRev) return { ok: true, cloud: true, skippedStale: true };
  await rememberScopedKey(NOTE_LAYOUT_KEY);
  var current = freshestLayout(incoming);
  current.schema = LAYOUT_SCHEMA;
  try {
    var layoutState = await fetchRemoteState(NOTE_LAYOUT_TABLE, normalizeNoteLayoutRow);
    if (rev !== layoutSaveRev) return { ok: true, cloud: true, skippedStale: true };
    if (layoutState.authoritative) {
      var remoteRow = (layoutState.rows || []).find(function(r) { return r && r.id === LAYOUT_ROW_ID; });
      if (remoteRow) current = freshestLayout(mergeLayouts(current, normalizeNoteLayoutRow(remoteRow)));
    }
  } catch (e) {}
  current.schema = current.schema || LAYOUT_SCHEMA;
  var row = noteLayoutToDb(current);
  var storedRows = await readLocal(NOTE_LAYOUT_KEY, []);
  var stored = (storedRows || []).find(function(r) { return r && r.id === LAYOUT_ROW_ID; });
  var prev = stored ? normalizeNoteLayoutRow(stored) : emptyNoteLayout();
  var same = layoutBodyEqual(prev, current) && (prev.schema || 0) >= LAYOUT_SCHEMA;
  if (!same) await writeLocal(NOTE_LAYOUT_KEY, [row]);
  if (same && layoutPushedUpdated === (current.updated || 0)) {
    return { ok: true, cloud: true, skipped: true };
  }
  var spaceRes = { ok: true };
  try {
    var spaces = stripCatsSpaces(await readLocal(SPACES, []));
    spaces.push(spaceFromLayout(current));
    await writeLocal(SPACES, spaces);
    writeSnapshotSync(SPACES, spaces);
    var user = await getUser();
    if (supabase && user) {
      var spacePayload = Object.assign({}, spaceFromLayout(current), {
        user_id: user.id,
        updated_at: new Date(row.updated || Date.now()).toISOString(),
      });
      delete spacePayload.updated;
      var spaceUp = await supabase.from("journal_spaces").upsert(spacePayload, { onConflict: "id" });
      if (spaceUp.error) throw spaceUp.error;
    } else {
      spaceRes = await replaceRows("journal_spaces", SPACES, spaces, { pruneOrphans: false });
    }
  } catch (e) {
    spaceRes = { ok: false, error: e && e.message ? e.message : String(e) };
  }
  try {
    var content = rememberedBlocks
      ? rememberedBlocks.map(sanitizeBlockForSave)
      : stripLayoutBlocks(await readLocal(BLOCKS, []));
    var layoutBlock = sanitizeBlockForSave(layoutToBlock(current));
    var blockRows = content.concat([layoutBlock]);
    if (blockRows.length) {
      await writeLocal(BLOCKS, blockRows);
      writeSnapshotSync(BLOCKS, blockRows);
    }
    var blockUser = await getUser();
    if (supabase && blockUser) {
      var payload = Object.assign({}, layoutBlock, {
        user_id: blockUser.id,
        updated_at: new Date(layoutBlock.updated || Date.now()).toISOString(),
      });
      delete payload.updated;
      delete payload.created;
      await supabase.from("journal_blocks").upsert(payload, { onConflict: "id" });
    }
  } catch (e) {}
  var tableRes = await replaceRows(NOTE_LAYOUT_TABLE, NOTE_LAYOUT_KEY, [row], { pruneOrphans: false });
  function missingTable(msg) {
    return /schema cache|could not find the table|does not exist|PGRST205|PGRST204/i.test(String(msg || ""));
  }
  var tableErr = tableRes && tableRes.error;
  var spaceErr = spaceRes && spaceRes.error;
  if (missingTable(tableErr)) {
    tableErr = "";
    try { sessionStorage.removeItem("sinapse-last-cloud-error"); } catch (e) {}
  }
  if (missingTable(spaceErr)) spaceErr = "";
  var err = tableErr || spaceErr || "";
  if (!err) {
    layoutPushedUpdated = current.updated || 0;
    pauseCloudPull(6000, "journal_note_layout");
  }
  return {
    ok: !err,
    error: err,
    cloud: !!(tableRes && tableRes.ok) || !!(spaceRes && spaceRes.ok),
    emergency: !missingTable(tableRes && tableRes.error) && ((tableRes && tableRes.emergency) || (spaceRes && spaceRes.emergency)),
  };
}

/**
 * Pull da nuvem + push do que só existe neste dispositivo.
 * Garante telemóvel ↔ computador alinhados.
 */
export async function syncJournal(editingBlock) {
  var spaces = await pullSpaces();
  var blocks = await pullBlocks(editingBlock);
  var layout = await pullNoteLayout();
  if (isCloudPullPaused("journal_note_layout") || isCloudPullPaused("journal_spaces") || isCloudPullPaused("journal_blocks")) {
    return { spaces: spaces, blocks: blocks, layout: layout };
  }
  await saveSpaces(spaces, layout);
  await saveBlocks(blocks, layout);
  if (layout) await saveNoteLayout(layout);
  return { spaces: spaces, blocks: blocks, layout: layout };
}

/** Apaga tema e blocos na nuvem (para sincronizar eliminações). */
export async function deleteSpaceAndBlocks(spaceId, blockIds) {
  if (blockIds && blockIds.length) await deleteRemoteIds("journal_blocks", blockIds, BLOCKS);
  if (spaceId) await deleteRemoteIds("journal_spaces", [spaceId], SPACES);
}

export async function deleteRemoteBlock(blockId) {
  if (blockId) await deleteRemoteIds("journal_blocks", [blockId], BLOCKS);
}

export function newBlock(spaceId, type) {
  return {
    id: uid("jb"),
    space_id: spaceId,
    type: type || "text",
    content: "",
    meta: {},
    order_index: Math.floor(Date.now() / 1000),
    updated: Date.now(),
  };
}

export async function appendBlock(spaceId, type, content, meta) {
  var blocks = await loadBlocks();
  var block = Object.assign(newBlock(spaceId, type), {
    content: content || "",
    meta: meta || {},
  });
  await saveBlocks(blocks.concat([block]));
  return block;
}
