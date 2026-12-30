# NSC Esports

Tie sheet maker and points table tracker for Free Fire, eFootball and Mobile Legends, dressed as a simple game.

```
npm install
npm run dev      # work on it locally
npm test         # tournament logic tests
npm run build    # static site in dist/, ready for any static host
```

- `src/lib/engine.js`: all draw, scoring, ranking and stats logic, with no React in it
- `src/games.js`: names, default points and maps for each game
- `src/App.jsx`: routes. `#/<game>/<hub|teams|team/id|sheet|table|stats|rules>` plus `#/trophies`, `#/help`, `#/settings`
- Data is stored in the browser's localStorage. Use Download backup in Settings to move it.
