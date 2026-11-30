// Local demo database. Replaces the MySQL database of the original backend.
// State lives in localStorage so edits survive a reload; "Reset demo" restores the seed.
import seed from "@/data/demo-seed.json";

// Bump the version when demo-seed.json changes shape, so old browser copies are replaced.
const STORAGE_KEY = "ai-document-reading-demo-v3";
export const DEMO_CHANGED_EVENT = "demo-data-changed";

let memoryState = null; // fallback when localStorage is unavailable (private mode, blocked storage)

const clone = (value) => JSON.parse(JSON.stringify(value));

function freshState() {
  const { _readme, ...data } = clone(seed);
  return data;
}

export function loadState() {
  if (typeof window === "undefined") return freshState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // fall through to memory / seed
  }
  if (!memoryState) memoryState = freshState();
  return memoryState;
}

export function saveState(state) {
  memoryState = state;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // storage blocked: keep the in-memory copy for this page view
  }
  window.dispatchEvent(new Event(DEMO_CHANGED_EVENT));
}

/** Read-modify-write helper. `fn` mutates the state draft and may return a value. */
export function updateState(fn) {
  const state = loadState();
  const result = fn(state);
  saveState(state);
  return result;
}

export function resetDemo() {
  memoryState = null;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  window.dispatchEvent(new Event(DEMO_CHANGED_EVENT));
}

export function newId(prefix = "demo") {
  const rand =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export function nowIso() {
  return new Date().toISOString().slice(0, 19) + "Z";
}

/**
 * The Flask backend sent datetimes in UTC, and the pages format them with
 * toISOString(). Store every date as UTC ("...T00:00:00Z") so a visitor's
 * timezone can't shift a date by one day.
 */
export function toUtc(value) {
  if (typeof value !== "string") return value;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return `${value}T00:00:00Z`;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(value)) return `${value}Z`;
  return value;
}
