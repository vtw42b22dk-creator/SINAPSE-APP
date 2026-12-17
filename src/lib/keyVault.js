/**
 * Chaves de API guardadas na conta, cifradas com uma chave tirada da palavra-passe.
 * A base de dados só vê texto cifrado; a chave de cifra fica neste aparelho
 * e volta a ser calculada sempre que o Martim entra com a palavra-passe.
 */
import { supabase } from "./supabase";

var TABLE = "user_prefs";
var ROW_ID = "vault";
var CIPHER_KEY = "sinapse-vault-key";
var STAMPS_KEY = "sinapse-vault-stamps";
var ROUNDS = 210000;

export var VAULT_KEYS = {
  gemini: "sinapse-gemini-key",
  eleven: "sinapse-eleven-key",
  github: "sinapse-github-token",
};

function read(key) {
  try { return localStorage.getItem(key) || ""; } catch { return ""; }
}

function write(key, value) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch { /* sem espaço */ }
}

function stamps() {
  try { return JSON.parse(read(STAMPS_KEY) || "{}") || {}; } catch { return {}; }
}

function toB64(bytes) {
  var text = "";
  var view = new Uint8Array(bytes);
  var i;
  for (i = 0; i < view.length; i++) text += String.fromCharCode(view[i]);
  return btoa(text);
}

function fromB64(value) {
  var text = atob(String(value || ""));
  var out = new Uint8Array(text.length);
  var i;
  for (i = 0; i < text.length; i++) out[i] = text.charCodeAt(i);
  return out;
}

function subtle() {
  return typeof crypto !== "undefined" && crypto.subtle ? crypto.subtle : null;
}

async function deriveRaw(password, salt) {
  var api = subtle();
  var base = await api.importKey("raw", new TextEncoder().encode(String(password)), "PBKDF2", false, ["deriveBits"]);
  return api.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt, iterations: ROUNDS }, base, 256);
}

async function aesKey(raw) {
  return subtle().importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

async function seal(raw, salt, bag) {
  var iv = crypto.getRandomValues(new Uint8Array(12));
  var data = await subtle().encrypt({ name: "AES-GCM", iv: iv }, await aesKey(raw), new TextEncoder().encode(JSON.stringify(bag)));
  return { v: 1, salt: toB64(salt), iv: toB64(iv), data: toB64(data), at: Date.now() };
}

async function open(raw, payload) {
  var plain = await subtle().decrypt({ name: "AES-GCM", iv: fromB64(payload.iv) }, await aesKey(raw), fromB64(payload.data));
  var bag = JSON.parse(new TextDecoder().decode(plain));
  return bag && typeof bag === "object" ? bag : {};
}

/** O que está neste aparelho, com a hora a que cada chave mudou. */
export function localBag() {
  var marks = stamps();
  var bag = {};
  Object.keys(VAULT_KEYS).forEach(function(name) {
    var value = read(VAULT_KEYS[name]);
    if (value || marks[name]) bag[name] = { value: value, at: marks[name] || 0 };
  });
  return bag;
}

/** Por chave ganha a mudança mais recente; apagar também conta como mudança. */
export function mergeBags(a, b) {
  var out = {};
  Object.keys(VAULT_KEYS).forEach(function(name) {
    var x = a && a[name];
    var y = b && b[name];
    if (!x && !y) return;
    if (!x) out[name] = y;
    else if (!y) out[name] = x;
    else if ((y.at || 0) > (x.at || 0)) out[name] = y;
    else if ((x.at || 0) > (y.at || 0)) out[name] = x;
    else out[name] = x.value ? x : y;
  });
  return out;
}

function applyBag(bag) {
  var marks = stamps();
  var changed = false;
  Object.keys(VAULT_KEYS).forEach(function(name) {
    var entry = bag[name];
    if (!entry) return;
    if (read(VAULT_KEYS[name]) !== (entry.value || "")) {
      write(VAULT_KEYS[name], entry.value || "");
      changed = true;
    }
    marks[name] = entry.at || 0;
  });
  write(STAMPS_KEY, JSON.stringify(marks));
  if (changed) {
    try { window.dispatchEvent(new Event("sinapse-keys")); } catch { /* sem janela */ }
  }
  return changed;
}

function sameBag(a, b) {
  return JSON.stringify(mergeBags(a, {})) === JSON.stringify(mergeBags(b, {}));
}

async function currentUser() {
  if (!supabase) return null;
  try {
    var res = await supabase.auth.getSession();
    return res && res.data && res.data.session ? res.data.session.user : null;
  } catch {
    return null;
  }
}

async function fetchRow() {
  var user = await currentUser();
  if (!user) return null;
  var res = await supabase.from(TABLE).select("*").eq("user_id", user.id).eq("id", ROW_ID).maybeSingle();
  if (res.error) throw res.error;
  return res.data || null;
}

async function pushPayload(payload) {
  var user = await currentUser();
  if (!user) return false;
  var res = await supabase.from(TABLE).upsert({ id: ROW_ID, user_id: user.id, payload: payload, updated_at: new Date().toISOString() }, { onConflict: "id" });
  if (res.error) throw res.error;
  return true;
}

function payloadOf(row) {
  var payload = row && row.payload;
  if (typeof payload === "string") {
    try { payload = JSON.parse(payload); } catch { payload = null; }
  }
  return payload && payload.data && payload.iv && payload.salt ? payload : null;
}

export function isVaultRow(row) {
  return !!row && row.id === ROW_ID;
}

/** Marca a mudança de uma chave e envia o cofre, se este aparelho já o souber abrir. */
export function noteKeyChange(name) {
  if (!VAULT_KEYS[name]) return;
  var marks = stamps();
  marks[name] = Date.now();
  write(STAMPS_KEY, JSON.stringify(marks));
  saveVault().catch(function() {});
}

export async function saveVault() {
  var raw = read(CIPHER_KEY);
  if (!raw || !subtle()) return false;
  var row = await fetchRow();
  var payload = payloadOf(row);
  var key = fromB64(raw);
  var bag = localBag();
  if (payload) {
    try {
      bag = mergeBags(bag, await open(key, payload));
    } catch {
      return false;
    }
  }
  applyBag(bag);
  var salt = payload ? fromB64(payload.salt) : null;
  if (!salt) return false;
  return pushPayload(await seal(key, salt, bag));
}

/** Ao entrar com a palavra-passe: abre o cofre da conta, junta com este aparelho e volta a guardar. */
export async function unlockVault(password) {
  if (!password || !subtle() || !supabase) return { ok: false };
  var row = await fetchRow();
  var payload = payloadOf(row);
  var salt = payload ? fromB64(payload.salt) : crypto.getRandomValues(new Uint8Array(16));
  var raw = await deriveRaw(password, salt);
  var remote = {};
  var fresh = !payload;
  if (payload) {
    try {
      remote = await open(raw, payload);
    } catch {
      salt = crypto.getRandomValues(new Uint8Array(16));
      raw = await deriveRaw(password, salt);
      fresh = true;
    }
  }
  write(CIPHER_KEY, toB64(raw));
  var bag = mergeBags(localBag(), remote);
  var restored = applyBag(bag);
  if (fresh || !sameBag(bag, remote)) await pushPayload(await seal(raw, salt, bag));
  return { ok: true, restored: restored, keys: Object.keys(bag).filter(function(name) { return bag[name].value; }) };
}

/** Chamado na sincronização normal, com a linha que já veio da nuvem. */
export async function applyVaultRow(row) {
  var raw = read(CIPHER_KEY);
  var payload = payloadOf(row);
  if (!raw || !payload || !subtle()) return false;
  var remote;
  try {
    remote = await open(fromB64(raw), payload);
  } catch {
    return false;
  }
  var local = localBag();
  var bag = mergeBags(local, remote);
  var changed = applyBag(bag);
  if (!sameBag(bag, remote)) await pushPayload(await seal(fromB64(raw), fromB64(payload.salt), bag));
  return changed;
}

export function vaultReady() {
  return !!read(CIPHER_KEY);
}
