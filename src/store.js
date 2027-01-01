import { createStore } from './lib/sync.js';
import { parseState } from './lib/schema.js';

export { emptyTournament, parseState } from './lib/schema.js';
export const store = createStore();

// Before there was a server, everything lived in the browser under this key.
const OLD_KEY = 'nsc-esports-v1';

/** Data from the browser-only version, if this browser still has any. */
export function oldSave() {
  try {
    const s = parseState(localStorage.getItem(OLD_KEY));
    return s.trophies.length || Object.values(s).some((x) => x.teams?.length) ? s : null;
  } catch {
    return null;
  }
}

/** Put the old save out of the way once imported, without deleting it. */
export function retireOldSave() {
  try {
    localStorage.setItem(`${OLD_KEY}-imported`, localStorage.getItem(OLD_KEY));
    localStorage.removeItem(OLD_KEY);
  } catch { /* storage unavailable */ }
}

export function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
