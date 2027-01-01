# NSC Esports

Live tie sheets, points tables and brackets for the New Summit College E Sports Competition: Free Fire, eFootball and Mobile Legends.

Anyone can watch. Organisers sign in to add entries, make draws and enter scores, and every open page updates by itself.

## Run it

Needs Node 22 or newer.

```
npm install
cp .env.example .env     # then fill in the MongoDB address and admin login
npm run dev              # site and API together, for working on it
```

For the event itself:

```
npm run build
npm start                # one server for both, on http://localhost:4000
```

Phones on the same Wi-Fi can open `http://<this computer's IP address>:4000`.

| Command | What it does |
|---|---|
| `npm test` | Tournament logic and sync tests |
| `npm run test:server` | API and sign-in tests, in a throwaway database on your cluster |
| `npm run reset-admin` | Sets the admin password back to the one in `.env` and signs everyone out |

`ADMIN_USERNAME` and `ADMIN_PASSWORD` only create the first account. After that, change the password in Settings.
Set `PUBLIC_VIEW=false` to require sign-in even to look. Set `TRUST_PROXY=1` behind an HTTPS host or proxy.

## How it fits together

- `server/`: Express API. `auth.js` handles sign-in and sessions, `state.js` saves and broadcasts changes, `db.js` connects to MongoDB
- `src/lib/engine.js`: draw, scoring, ranking and stats logic, with no React in it
- `src/lib/schema.js`: what valid data looks like, shared by the browser and the server
- `src/lib/sync.js`: applies edits at once, queues them for the server, and replays them if someone else saved first
- `src/event.js`: event dates, venue and contacts
- `src/assets/`: characters and logo cut from the event posters
