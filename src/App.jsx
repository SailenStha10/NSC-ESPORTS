import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { GAMES, GAME_LIST } from './games.js';
import { emptyTournament, store } from './store.js';
import mark from './assets/mark.webp';
import { ask, DialogHost } from './components/Dialog.jsx';
import { Icon } from './components/Art.jsx';
import Home from './components/Home.jsx';
import Hub from './components/Hub.jsx';
import Teams from './components/Teams.jsx';
import Profile from './components/Profile.jsx';
import Sheet from './components/Sheet.jsx';
import Tables from './components/Tables.jsx';
import Stats from './components/Stats.jsx';
import Rules from './components/Rules.jsx';
import Login from './components/Login.jsx';
import { Help, Settings, Trophies } from './components/Extras.jsx';

const readHash = () => window.location.hash.replace(/^#\/?/, '').split('/');

const PAGES = { hub: Hub, teams: Teams, team: Profile, sheet: Sheet, table: Tables, stats: Stats, rules: Rules };
const EXTRAS = { trophies: Trophies, help: Help, settings: Settings };
const EXTRA_LINKS = [['trophies', 'trophy', 'Trophy room'], ['help', 'help', 'How it works'], ['settings', 'settings', 'Settings']];

const STATUS = { saving: 'Saving', saved: 'Live', offline: 'Offline', 'signed-out': 'Not saved' };

/** Keep the store in step with the server for as long as the page is open. */
function useServer() {
  useEffect(() => {
    store.boot();
    const events = new EventSource('/api/events');
    events.onmessage = (e) => store.notice(JSON.parse(e.data));
    // Covers anything missed while the connection or the phone was asleep.
    events.onopen = () => store.pull();
    const wake = () => { if (!document.hidden) store.pull(); };
    const poll = setInterval(wake, 20000);
    const leave = (e) => { if (store.pending()) e.preventDefault(); };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    window.addEventListener('beforeunload', leave);
    return () => {
      events.close();
      clearInterval(poll);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
      window.removeEventListener('beforeunload', leave);
    };
  }, []);
  return useSyncExternalStore(store.subscribe, store.get);
}

export default function App() {
  const { ready, data: state, user, status, message, unsent } = useServer();
  const [[first, tabRaw, arg], setRoute] = useState(readHash);
  // Printing shows every group and section, not only the one on screen.
  const [printing, setPrinting] = useState(false);
  const canEdit = !!user;

  useEffect(() => {
    const onHash = () => { setRoute(readHash()); window.scrollTo(0, 0); };
    const before = () => flushSync(() => setPrinting(true));
    const after = () => setPrinting(false);
    window.addEventListener('hashchange', onHash);
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, []);

  useEffect(() => {
    if (!unsent) return;
    ask({
      title: 'Send unsaved changes?',
      body: 'This device has changes from last time that never reached the server. Sending them replaces what the server has for the games you edited.',
      actions: [['discard', 'Discard them', ''], ['send', 'Send them']],
    }).then((v) => v && store.resolveUnsent(v === 'send'));
  }, [unsent]);

  const game = Object.hasOwn(GAMES, first) ? GAMES[first] : null;
  const tab = Object.hasOwn(PAGES, tabRaw ?? '') ? tabRaw : 'hub';
  const update = useCallback((fn) => store.set((s) => {
    const next = fn(s[first]);
    return next === s[first] ? s : { ...s, [first]: next };
  }), [first]);
  // Undefined means the standard rules.
  const setRules = useCallback((fn) => store.set((s) => {
    const { [first]: now, ...others } = s.rules ?? {};
    const next = fn(now);
    if (next === now) return s;
    return { ...s, rules: next ? { ...others, [first]: next } : others };
  }), [first]);
  const finish = (result, keep) => {
    const trophy = { ...result, game: first, date: new Date().toISOString() };
    store.set((s) => (s.trophies.some((x) => x.date === trophy.date) ? s : {
      ...s,
      trophies: [...s.trophies, trophy],
      [first]: keep ? { ...s[first], stages: [] } : emptyTournament(),
    }));
    window.location.hash = '#/trophies';
  };

  const Extra = Object.hasOwn(EXTRAS, first) ? EXTRAS[first] : null;
  const login = first === 'login' || status === 'private';
  useEffect(() => {
    const name = login ? 'Sign in' : game?.name ?? EXTRA_LINKS.find(([id]) => id === first)?.[2];
    document.title = name ? `${name} | NSC Esports` : 'NSC Esports';
  }, [game, first, login]);

  const t = game && state[first];
  const Page = PAGES[tab];
  const at = tab === 'team' ? 'teams' : tab;
  const menu = game && [
    ['hub', 'Overview'], ['teams', game.entries[0].toUpperCase() + game.entries.slice(1)],
    ['sheet', game.kind === 'lobby' ? 'Matches' : 'Tie sheet'], ['table', 'Table'], ['stats', 'Leaders'], ['rules', 'Rules'],
  ];

  let body;
  if (login) body = <Login from={first === 'login' ? '#/' : window.location.hash} isPrivate={status === 'private'} />;
  else if (!ready) {
    body = (
      <main className="wrap waiting" role="status">
        <img src={mark} width="98" height="92" alt="" />
        <p>{status === 'offline' ? 'Cannot reach the server. Trying again…' : 'Loading the tournament…'}</p>
        {status === 'offline' && <button className="btn" onClick={() => store.boot()}>Try now</button>}
      </main>
    );
  } else if (game) {
    body = (
      <div className={`game ${game.id}`} key={game.id}>
        <nav className="dock" aria-label={`${game.name} menu`}>
          {menu.map(([id, label]) => <a key={id} href={`#/${game.id}/${id}`} aria-current={id === at ? 'page' : undefined}><Icon name={id} /><span>{label}</span></a>)}
        </nav>
        <main key={tab} className="page">
          <Page game={game} t={t} update={update} finish={finish} printing={printing} arg={arg} canEdit={canEdit} rules={state.rules?.[first]} setRules={setRules} />
        </main>
      </div>
    );
  } else if (Extra) body = <Extra state={state} setState={store.set} user={user} />;
  else body = <Home state={state} canEdit={canEdit} />;

  return (
    <>
      <header className="topbar">
        <a className="brand" href="#/"><img src={mark} width="39" height="37" alt="" /><span>NSC Esports</span></a>
        {game && !login && (
          <nav className="switch" aria-label="Games">
            {GAME_LIST.map((g) => (
              // Switching games stays on the same kind of page.
              <a key={g.id} className={g.id} href={`#/${g.id}/${at}`} aria-current={g.id === first ? 'true' : undefined}>{g.name}</a>
            ))}
          </nav>
        )}
        <nav className="extras" aria-label="Main">
          {STATUS[status] && <span className={`live ${status}`} role="status">{STATUS[status]}</span>}
          {EXTRA_LINKS.map(([id, icon, label]) => <a key={id} href={`#/${id}`} aria-label={label} title={label} aria-current={id === first ? 'page' : undefined}><Icon name={icon} /></a>)}
          {!user && !login && <a className="signin" href="#/login" aria-label="Organiser sign in" title="Organiser sign in"><Icon name="user" /></a>}
        </nav>
      </header>
      {ready && status === 'offline' && (
        <p className="alert" role="alert">{store.pending() ? 'No connection. Your changes are kept on this device and will be sent when it returns.' : 'No connection. You are seeing the last scores received.'}</p>
      )}
      {status === 'signed-out' && !login && <p className="alert" role="alert">Your session has ended, so the latest changes are not saved yet. <a href="#/login">Sign in to save them</a></p>}
      {message && <p className="alert" role="alert">{message} <button className="link" onClick={store.dismiss}>Dismiss</button></p>}
      {body}
      <DialogHost />
    </>
  );
}
