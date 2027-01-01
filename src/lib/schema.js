// The shape of the saved data. Used by the browser for backups and by the server for every write.
import { GAMES, GAME_LIST } from '../games.js';

export const SECTIONS = [...GAME_LIST.map((g) => g.id), 'trophies', 'rules'];
export const MAX_NAME = 80;
export const MAX_STAGE_NAME = 60;
export const MAX_MAP = 40;
export const MAX_MATCHES = 50;
export const MAX_RULE = 500;
export const MAX_RULE_LINES = 100;
export const MAX_RULE_SECTIONS = 30;

export const emptyTournament = () => ({ nextId: 1, teams: [], stages: [] });
export const emptyState = () => ({ ...Object.fromEntries(GAME_LIST.map((g) => [g.id, emptyTournament()])), trophies: [], rules: {} });

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const isCount = (x, max = 100000) => Number.isInteger(x) && x >= 0 && x <= max;
const isText = (x, max) => typeof x === 'string' && x.length > 0 && x.length <= max;
const onlyKeys = (x, keys) => isObject(x) && Object.keys(x).every((k) => keys.includes(k));
const PAIR_KEY = /^[01]\|t\d{1,9}\|t\d{1,9}$/;
const RESULT_KEY = /^(third|\d{1,6}-\d{1,6}|[01]\|t\d{1,9}\|t\d{1,9})$/;

function isResult(r, kind, ids) {
  if (!isObject(r)) return false;
  if (kind === 'lobby') {
    return Object.entries(r).every(([id, e]) => ids.has(id) && onlyKeys(e, ['place', 'kills'])
      && (e.place == null || e.place === 'dnp' || (isCount(e.place, 1000) && e.place > 0))
      && (e.kills == null || isCount(e.kills, 999)));
  }
  return onlyKeys(r, ['s', 'pen']) && isObject(r.s)
    && Object.entries(r.s).every(([id, n]) => ids.has(id) && (n == null || isCount(n, 999)))
    && (r.pen == null || ids.has(r.pen));
}

/** Matches moved by hand to another round, or with the sides swapped. */
const isMoves = (x) => isObject(x) && Object.entries(x).every(([k, m]) => (
  PAIR_KEY.test(k) && onlyKeys(m, ['round', 'home']) && isCount(m.round) && k.split('|').slice(1).includes(m.home)));

function isStage(s, game, ids) {
  if (!isObject(s) || !isText(s.name, MAX_STAGE_NAME) || !isObject(s.results)) return false;
  if (!(game.kind === 'lobby' ? ['lobby'] : ['league', 'knockout']).includes(s.kind)) return false;
  if (s.id != null && !isText(s.id, 40)) return false;
  if (!Object.entries(s.results).every(([k, r]) => RESULT_KEY.test(k) && isResult(r, s.kind, ids))) return false;

  const common = ['id', 'kind', 'name', 'results'];
  if (s.kind === 'knockout') {
    const n = Array.isArray(s.slots) ? s.slots.length : 0;
    const filled = n ? s.slots.filter((x) => x != null) : [];
    return onlyKeys(s, [...common, 'slots', 'third', 'bestOf', 'finalBestOf'])
      && n >= 2 && n <= 65536 && Number.isInteger(Math.log2(n))
      && filled.every((x) => ids.has(x)) && new Set(filled).size === filled.length
      && typeof s.third === 'boolean' && isCount(s.bestOf, 99) && isCount(s.finalBestOf, 99);
  }
  if (!Array.isArray(s.groups) || !s.groups.length || !s.groups.every((g) => Array.isArray(g) && g.length)) return false;
  const drawn = s.groups.flat();
  if (!drawn.every((x) => ids.has(x)) || new Set(drawn).size !== drawn.length) return false;
  if (!isCount(s.size) || !isCount(s.qualify)) return false;
  if (s.kind === 'lobby') {
    return onlyKeys(s, [...common, 'groups', 'size', 'matches', 'maps', 'qualify', 'placement', 'killPoints'])
      && (s.maps === undefined || (Array.isArray(s.maps) && s.maps.length === s.matches && s.maps.every((x) => isText(x, MAX_MAP))))
      && isCount(s.matches, MAX_MATCHES) && s.matches > 0 && isCount(s.killPoints)
      && Array.isArray(s.placement) && s.placement.length <= 200 && s.placement.every((x) => isCount(x));
  }
  return onlyKeys(s, [...common, 'final', 'groups', 'size', 'legs', 'qualify', 'bestOf', 'points', 'moves'])
    && (s.moves === undefined || isMoves(s.moves))
    && typeof s.final === 'boolean' && [1, 2].includes(s.legs) && isCount(s.bestOf, 99)
    && onlyKeys(s.points, ['win', 'draw', 'loss']) && ['win', 'draw', 'loss'].every((k) => isCount(s.points[k]));
}

function isTournament(t, game) {
  if (!onlyKeys(t, ['nextId', 'teams', 'stages'])) return false;
  if (!Number.isSafeInteger(t.nextId) || t.nextId < 1) return false;
  if (!Array.isArray(t.teams) || t.teams.length > 50000 || !Array.isArray(t.stages) || t.stages.length > 50) return false;
  const ids = new Set();
  for (const x of t.teams) {
    if (!onlyKeys(x, ['id', 'name']) || !/^t\d{1,9}$/.test(x.id) || ids.has(x.id) || !isText(x.name, 200)) return false;
    // A new entry must never be given an id that is already in use.
    if (Number(x.id.slice(1)) >= t.nextId) return false;
    ids.add(x.id);
  }
  return t.stages.every((s) => isStage(s, game, ids));
}

const isTrophy = (x) => onlyKeys(x, ['first', 'second', 'third', 'entries', 'game', 'date'])
  && Object.hasOwn(GAMES, x.game) && isText(x.first, 200)
  && [x.second, x.third].every((n) => n == null || isText(n, 200))
  && (x.entries == null || isCount(x.entries)) && isText(x.date, 40) && !Number.isNaN(Date.parse(x.date));

/** Rules the organiser wrote, per game. A game that is missing uses the standard rules. */
const isRules = (x) => onlyKeys(x, Object.keys(GAMES)) && Object.values(x).every((sections) => (
  Array.isArray(sections) && sections.length > 0 && sections.length <= MAX_RULE_SECTIONS && sections.every((s) => (
    onlyKeys(s, ['title', 'lines']) && isText(s.title, 80)
    && Array.isArray(s.lines) && s.lines.length <= MAX_RULE_LINES && s.lines.every((l) => isText(l, MAX_RULE))))));

/** True when `data` is safe to store as the given section. */
export function isSection(name, data) {
  if (name === 'trophies') return Array.isArray(data) && data.length <= 1000 && data.every(isTrophy);
  if (name === 'rules') return isRules(data);
  return Object.hasOwn(GAMES, name) && isTournament(data, GAMES[name]);
}

/** Parse a backup or an old browser save. Throws if it is not NSC Esports data. */
export function parseState(text) {
  const data = JSON.parse(text);
  const state = { ...emptyState(), ...Object.fromEntries(SECTIONS.map((k) => [k, data?.[k]])) };
  // Saves made before the trophy room existed have no trophies.
  state.trophies = Array.isArray(data?.trophies) ? data.trophies.filter(isTrophy) : [];
  state.rules = data?.rules ?? {};
  if (!SECTIONS.every((k) => isSection(k, state[k]))) throw new Error('Not an NSC Esports backup');
  return state;
}
