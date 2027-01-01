// Keeps the page and the server in step.
// Every edit is a function of the whole state. Edits apply on screen at once and wait in a queue
// until the server has them. If someone else saved first, the queue is replayed on top of their version.
import { SECTIONS, emptyState } from './schema.js';

const UNSENT = 'nsc-esports-unsent';

export function createStore({ request = (...a) => fetch(...a), storage = globalThis.localStorage, wait = 300, retry = 3000 } = {}) {
  let server = null; // { versions, data } as last confirmed by the server
  let queue = [];
  let sending = false;
  let timer = null;
  let sendTimer = null;
  let stash = null;
  let snap = { ready: false, data: emptyState(), user: null, status: 'loading', message: '', unsent: false };
  const listeners = new Set();
  const emit = (patch) => { snap = { ...snap, ...patch }; listeners.forEach((l) => l()); };
  const replay = () => queue.reduce((s, fn) => fn(s), server.data);

  const keep = () => {
    // A copy of unsent work, so a closed tab or flat battery does not lose scores.
    try {
      if (queue.length) storage.setItem(UNSENT, JSON.stringify({ versions: server.versions, data: snap.data }));
      else if (!snap.unsent) storage.removeItem(UNSENT);
    } catch { /* storage unavailable */ }
  };

  const api = async (method, path, body) => {
    const res = await request(`/api${path}`, {
      method, credentials: 'same-origin', signal: AbortSignal.timeout(20000),
      ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
    const json = await res.json().catch(() => null);
    // A proxy or host error page is not an answer from our server.
    if (!json) throw new Error('No answer from the server');
    return { status: res.status, json };
  };

  const accept = (next) => {
    server = next;
    emit({ ready: true, data: replay() });
  };

  const later = (ms) => { clearTimeout(sendTimer); sendTimer = setTimeout(send, ms); };

  async function send() {
    if (sending || !queue.length || !server) return;
    const count = queue.length;
    const data = snap.data;
    const changed = SECTIONS.filter((k) => data[k] !== server.data[k]);
    if (!changed.length) { queue = []; emit({ status: 'saved' }); keep(); return; }
    sending = true;
    emit({ status: 'saving' });
    try {
      const { status, json } = await api('PUT', '/state', { changes: Object.fromEntries(changed.map((k) => [k, { base: server.versions[k], data: data[k] }])) });
      if (status === 200) {
        server = { versions: { ...server.versions, ...json.versions }, data: { ...server.data, ...Object.fromEntries(changed.map((k) => [k, data[k]])) } };
        queue.splice(0, count);
        emit({ status: queue.length ? 'saving' : 'saved', message: '' });
        if (queue.length) later(0);
      } else if (status === 409) {
        accept(json);
        later(Math.random() * 200);
      } else if (status === 401) {
        emit({ user: null, status: 'signed-out' });
      } else if (status >= 500 || status === 429) {
        throw new Error(json.error);
      } else {
        queue = [];
        emit({ data: server.data, status: 'saved', message: json.error ?? 'That change could not be saved.' });
      }
    } catch {
      emit({ status: 'offline' });
      later(retry);
    } finally {
      sending = false;
      keep();
    }
  }

  async function pull() {
    if (sending) return;
    try {
      const { status, json } = await api('GET', '/state');
      if (status === 401) return emit({ ready: false, status: 'private' });
      if (status !== 200) throw new Error(json.error);
      if (sending) return;
      // An answer that left the server before our own last save is out of date.
      if (server && SECTIONS.some((k) => json.versions[k] < server.versions[k])) return;
      const same = server && SECTIONS.every((k) => json.versions[k] === server.versions[k]);
      if (!same) accept(json);
      if (queue.length) { if (snap.user) later(0); } else if (snap.status !== 'saved') emit({ status: 'saved' });
    } catch {
      emit({ status: 'offline' });
    }
  }

  const store = {
    subscribe: (l) => { listeners.add(l); return () => listeners.delete(l); },
    get: () => snap,
    set(fn) {
      if (!server || !snap.user) return;
      const data = fn(snap.data);
      if (data === snap.data) return;
      queue.push(fn);
      emit({ data, status: snap.status === 'offline' ? 'offline' : 'saving', message: '' });
      keep();
      later(wait);
    },
    pending: () => queue.length > 0,
    dismiss: () => emit({ message: '' }),
    pull,
    /** Another device saved something: fetch it, unless it was our own change. */
    notice(versions) {
      if (server && Object.entries(versions).every(([k, v]) => server.versions[k] >= v)) return;
      clearTimeout(timer);
      // Spread out, so that a hall full of phones does not ask in the same instant.
      timer = setTimeout(pull, sending ? 800 : Math.random() * 400);
    },
    async boot() {
      try {
        const { json } = await api('GET', '/auth/me');
        emit({ user: json.user });
      } catch { /* pull reports it */ }
      await pull();
      store.findUnsent();
    },
    findUnsent() {
      if (!snap.user || !server || queue.length) return;
      try {
        stash = JSON.parse(storage.getItem(UNSENT));
        if (stash && SECTIONS.every((k) => stash.data?.[k])) emit({ unsent: true });
      } catch { /* nothing usable */ }
    },
    resolveUnsent(use) {
      const mine = stash;
      stash = null;
      emit({ unsent: false });
      if (use) store.set((s) => ({ ...s, ...Object.fromEntries(SECTIONS.filter((k) => JSON.stringify(mine.data[k]) !== JSON.stringify(s[k])).map((k) => [k, mine.data[k]])) }));
      keep();
    },
    async login(username, password) {
      let out;
      try { out = await api('POST', '/auth/login', { username, password }); } catch { return 'Could not reach the server. Check your connection and try again.'; }
      if (out.status !== 200) return out.json.error;
      emit({ user: out.json.user });
      await pull();
      if (queue.length) later(0); else store.findUnsent();
      return null;
    },
    async logout() {
      try { await api('POST', '/auth/logout', {}); } catch { return 'Could not reach the server, so you are still signed in.'; }
      emit({ user: null });
      await pull();
      return null;
    },
    async changePassword(current, next) {
      try {
        const { status, json } = await api('POST', '/auth/password', { current, next });
        return status === 200 ? null : json.error;
      } catch { return 'Could not reach the server. Nothing was changed.'; }
    },
  };
  return store;
}
