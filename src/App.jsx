import { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { GAMES, GAME_LIST } from './games.js';
import { emptyTournament, loadState, saveState } from './store.js';
import { DialogHost } from './components/Dialog.jsx';
import { Icon } from './components/Art.jsx';
import Home from './components/Home.jsx';
import Hub from './components/Hub.jsx';
import Teams from './components/Teams.jsx';
import Profile from './components/Profile.jsx';
import Sheet from './components/Sheet.jsx';
import Tables from './components/Tables.jsx';
import Stats from './components/Stats.jsx';
import Rules from './components/Rules.jsx';
import { Help, Settings, Trophies } from './components/Extras.jsx';

const readHash = () => window.location.hash.replace(/^#\/?/, '').split('/');

const PAGES = { hub: Hub, teams: Teams, team: Profile, sheet: Sheet, table: Tables, stats: Stats, rules: Rules };
const EXTRAS = { trophies: Trophies, help: Help, settings: Settings };
const EXTRA_LINKS = [['trophies', 'trophy', 'Trophy room'], ['help', 'help', 'How to play'], ['settings', 'settings', 'Settings']];

export default function App() {
  const [state, setState] = useState(loadState);
  const [saved, setSaved] = useState(true);
  const [[first, tabRaw, arg], setRoute] = useState(readHash);
  // Printing shows every group and section, not only the one on screen.
  const [printing, setPrinting] = useState(false);

  useEffect(() => { setSaved(saveState(state)); }, [state]);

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

  const game = Object.hasOwn(GAMES, first) ? GAMES[first] : null;
  const tab = Object.hasOwn(PAGES, tabRaw ?? '') ? tabRaw : 'hub';
  const update = useCallback(
    (fn) => setState((s) => ({ ...s, [first]: fn(s[first]) })),
    [first],
  );
  const finish = (result, keep) => {
    setState((s) => ({
      ...s,
      trophies: [...s.trophies, { ...result, game: first, date: new Date().toISOString() }],
      [first]: keep ? { ...s[first], stages: [] } : emptyTournament(),
    }));
    window.location.hash = '#/trophies';
  };

  const Extra = Object.hasOwn(EXTRAS, first) ? EXTRAS[first] : null;
  useEffect(() => {
    const name = game?.name ?? EXTRA_LINKS.find(([id]) => id === first)?.[2];
    document.title = name ? `${name} | NSC Esports` : 'NSC Esports';
  }, [game, first]);

  const t = game && state[first];
  const Page = PAGES[tab];
  const at = tab === 'team' ? 'teams' : tab;
  const menu = game && [
    ['hub', 'Hub'], ['teams', game.entries[0].toUpperCase() + game.entries.slice(1)],
    ['sheet', 'Tie sheet'], ['table', 'Table'], ['stats', 'Leaders'], ['rules', 'Rules'],
  ];

  return (
    <>
      <header className="topbar">
        <a className="brand" href="#/">{(game || Extra) && <Icon name="back" />}NSC Esports</a>
        {game && (
          <nav className="switch" aria-label="Games">
            {GAME_LIST.map((g) => (
              // Switching games stays on the same kind of page.
              <a key={g.id} className={g.id} href={`#/${g.id}/${at}`} aria-current={g.id === first ? 'true' : undefined}>{g.name}</a>
            ))}
          </nav>
        )}
        <nav className="extras" aria-label="Main">
          {EXTRA_LINKS.map(([id, icon, label]) => <a key={id} href={`#/${id}`} aria-label={label} title={label} aria-current={id === first ? 'page' : undefined}><Icon name={icon} /></a>)}
        </nav>
      </header>
      {!saved && (
        <p className="alert" role="alert">
          Your latest changes could not be saved in this browser. Download a backup from Settings before closing this tab.
        </p>
      )}
      {game && (
        <div className={`game ${game.id}`} key={game.id}>
          <nav className="dock" aria-label={`${game.name} menu`}>
            {menu.map(([id, label]) => <a key={id} href={`#/${game.id}/${id}`} aria-current={id === at ? 'page' : undefined}><Icon name={id} /><span>{label}</span></a>)}
          </nav>
          <main key={tab} className="page">
            <Page game={game} t={t} update={update} finish={finish} printing={printing} arg={arg} />
          </main>
        </div>
      )}
      {!game && (Extra ? <Extra state={state} setState={setState} /> : <Home state={state} />)}
      <DialogHost />
    </>
  );
}
