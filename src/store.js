import { GAME_LIST } from './games.js';

const KEY = 'nsc-esports-v1';

export const emptyTournament = () => ({ nextId: 1, teams: [], stages: [] });

const emptyState = () => ({ ...Object.fromEntries(GAME_LIST.map((g) => [g.id, emptyTournament()])), trophies: [] });

const isTrophy = (x) => x && GAME_LIST.some((g) => g.id === x.game) && typeof x.first === 'string' && typeof x.date === 'string';

function isTournament(t) {
  return t && Number.isInteger(t.nextId) && Array.isArray(t.teams) && Array.isArray(t.stages)
    && t.teams.every((x) => typeof x?.id === 'string' && typeof x?.name === 'string')
    && t.stages.every((s) => s && typeof s.results === 'object' && s.results
      && (s.kind === 'knockout' ? Array.isArray(s.slots) : ['league', 'lobby'].includes(s.kind) && Array.isArray(s.groups)));
}

/** Parse saved or imported JSON. Throws if it is not NSC Esports data. */
export function parseState(text) {
  const data = JSON.parse(text);
  if (!data || !GAME_LIST.every((g) => isTournament(data[g.id]))) throw new Error('Not an NSC Esports backup');
  return {
    ...Object.fromEntries(GAME_LIST.map((g) => [g.id, data[g.id]])),
    // Saves made before the trophy room existed have no trophies.
    trophies: Array.isArray(data.trophies) ? data.trophies.filter(isTrophy) : [],
  };
}

export function loadState() {
  try {
    const text = localStorage.getItem(KEY);
    return text ? parseState(text) : emptyState();
  } catch {
    // Keep the unreadable copy so that starting fresh never destroys it.
    try { localStorage.setItem(`${KEY}-unreadable`, localStorage.getItem(KEY)); } catch { /* storage unavailable */ }
    return emptyState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
