# 🧩 Carcassonne Lab

Carcassonne Lab is a board workspace for building positions, reviewing saved games move by move, and exploring scores and tournament replays.

## 📸 Screenshots

**Game replay**

![Demo Cup game replay showing the board, players, move controls, and score graph](docs/screenshots/replay.webp)

**Appearance settings**

![Appearance settings showing the available tile art, meeple styles, and board backgrounds](docs/screenshots/appearance.webp)

## 🚀 Run locally

Install Node.js 24, then run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open [the local app](http://localhost:5173). The development command creates a local SQLite demo catalog and starts the frontend and API. Open **Events → Demo Cup → 2025 → Final** to try a full-game replay.

## 🔗 Share and read game URLs

The [game URL format](docs/game-url-format.md) explains how Lab encodes tile stacks, moves, and replay positions. It includes worked examples and test vectors for compatible readers and writers.

## 📦 Build and serve

From a fresh checkout, use Node.js 24 and run these commands from the repository root.

```sh
npm ci
npm run db:demo
npm run build
SERVE_FRONTEND=true npm run start:prod
```

The compiled app is available at [port 3001](http://localhost:3001). Run `npm test` for the workspace tests.

## 🗂️ Use your own catalog

The backend reads the SQLite file specified by `CATALOG_DB_PATH`. The default is the generated `backend/data/demo.sqlite`. Relative database paths resolve from the repository root. To initialize a new catalog or update its schema, set `CATALOG_DB_PATH` and run `npm run db:refresh-tournament-cache`.

The frontend embeds a tournament navigation index for offline browsing. Builds use synthetic navigation by default. If you want the published site to show a different catalog, explicitly set `TOURNAMENT_NAVIGATION_DB_PATH` to a database containing the navigation you intend to share when you build. The generated navigation is available to anyone who can load the frontend. When deploying the frontend and API separately, set `VITE_API_BASE_URL` to your API's base URL, including `/api`, and configure `CORS_ALLOWED_ORIGINS` on the backend.

For a public deployment, supply a curated serving catalog. The API can return individual games by ID and suggest player names from the supplied database, so keep private records and database backups in separate storage.

## AI Assistant credits

The AI Assistant suggests moves for two-player games in your browser. Thanks to [Satou (satou-aaaaa)](https://github.com/satou-aaaaa/carcassonne-research) for publishing the models and browser integration through Carcassonne Research.

- **kuboyoo** created Sharakussonne, Sharakussonne Lite and the [ccarcassonne engine](https://github.com/kuboyoo/ccarcassonne). Lab bundles the models and engine under [GPLv3](frontend/public/ai/a71d2ab-ort1.31.1/GPL-3.0.txt).
- **Microsoft** provides [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) under the [MIT license](frontend/public/ai/a71d2ab-ort1.31.1/ORT-LICENSE.txt).

See [AI sources and notices](frontend/public/ai/SOURCES.txt) for the exact versions, engine source and build scripts.

## 📄 License

The source code is published under [GPL-3.0-only](LICENSE). See the [credits and license notices](frontend/public/licenses/THIRD_PARTY_NOTICES.txt) for bundled artwork, fonts, and interface icons.

Carcassonne Lab is an independent fan project.
