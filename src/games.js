export const GAMES = {
  freefire: {
    id: 'freefire',
    name: 'Free Fire',
    kind: 'lobby',
    entry: 'squad',
    entries: 'squads',
    blurb: 'Lobbies of up to 12 squads. Placement points plus kills.',
    tiebreak: 'Ties are split by Booyahs, then kills, then placement in the latest match.',
  },
  efootball: {
    id: 'efootball',
    name: 'eFootball',
    kind: 'versus',
    entry: 'player',
    entries: 'players',
    blurb: 'One against one. Win, draw or loss, then goal difference.',
    tiebreak: 'Ties are split by goal difference, then goals scored.',
    scoreFor: ['GF', 'Goals for'],
    scoreAgainst: ['GA', 'Goals against'],
    diff: ['GD', 'Goal difference'],
    points: { win: 3, draw: 1, loss: 0 },
  },
  mlbb: {
    id: 'mlbb',
    name: 'Mobile Legends',
    kind: 'versus',
    series: true,
    entry: 'team',
    entries: 'teams',
    blurb: 'Five against five. Best-of series, then game difference.',
    tiebreak: 'Ties are split by game difference, then games won.',
    scoreFor: ['GW', 'Games won'],
    scoreAgainst: ['GL', 'Games lost'],
    diff: ['GD', 'Game difference'],
    points: { win: 3, draw: 1, loss: 0 },
  },
};

export const GAME_LIST = Object.values(GAMES);
export const MAPS = ['Bermuda', 'Purgatory', 'Kalahari', 'Alpine', 'Nexterra'];
export const mapFor = (stage, match) => stage.maps?.[match] ?? MAPS[match % MAPS.length];
export const FF_PLACEMENT = [12, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0];
