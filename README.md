# Cortex · Persistent AI Research Assistant

Delhi Technological University · Electrical Engineering · Major Project-I · Group 37 · 29 December 2026

**Design and Development of a Hierarchical Memory Architecture for Persistent AI Research Assistants**

Cortex is an Expo client and Python memory engine. Its tested presentation mode runs on a Mac with a local API. It records explicit decisions, keeps tentative alternatives separate and explains changes with source messages. The default responses are labeled templates. Live AI is opt-in. The synthetic live API walkthrough passed on 29 December 2026.

[Mobile screenshots](docs/mobile.md) · [Three-minute walkthrough](docs/demo.md) · [Status](IMPLEMENTATION_STATUS.md) · [Engineering review](AUDIT.md) · [Results](docs/evaluation.md) · [Viva](docs/viva.md)

## macOS setup

Install Xcode with an iOS Simulator runtime, Python 3.13, Node and npm. This run used Python 3.13.18 and Node 26.10.0. Run commands from the repository root. Install once while online. If the existing .api environment is present, skip environment creation.

```sh
python3.13 -m venv .api
.api/bin/python -m pip install -r backend/requirements.lock
npm ci
npm --prefix apps/mobile ci
```

## Run on a physical iPhone

On the Mac, join the same trusted private Wi-Fi as your iPhone. Install Expo Go on your phone. From the repository root run the following single command.

```sh
npm run phone
```

Open [the pairing page](http://127.0.0.1:8091/) on the Mac. Scan the QR with the iPhone Camera, open Expo Go, grant Local Network access and enter the eight-digit code in Cortex. Leave the terminal running. No simulator is involved. Android users can scan inside Expo Go. If the Mac has multiple networks, use `CORTEX_LAN_IP=192.168.1.39 npm run phone` with the Mac's actual private IPv4 address.

Phone mode starts Expo on port 8081 and a separate local SQLite API on the Mac's private address at port 8010. Both phone commands share the local workspace database and disable hosted auth and hosted database access. The default command also disables live generation. The pairing page stays on Mac loopback. The code is valid until you stop the process. Expo development traffic and the code travel over HTTP. Use only a trusted network and non-sensitive data. If connection fails, check firewall permissions for Node and Python, disable client isolation or use a private hotspot. Stop with Ctrl+C and restart after changing networks. The iPhone must be able to reach the Mac throughout the demo.

### Optional live phone demonstration

Use the repository root `.env` only. If it does not exist, copy `.env.example` once. Set `OPENAI_API_KEY` locally. Defaults are `OPENAI_MODEL=gpt-5.4-mini` and `EMBEDDING_MODEL=text-embedding-3-small`. Keep credentials out of the mobile directory. Stop the previous phone launcher with Ctrl+C before starting another.

```sh
.api/bin/python -m backend.live_smoke
npm run phone:live
```

The first command makes a small paid check using synthetic data and temporary SQLite. It exercises five streamed answers, two structured extractions and associated embeddings on the expected path. Read the answers before presenting. The second starts phone mode. Pair again, then choose Home → Settings → Enable live AI. Eligible messages, recent discussion and memory context go to OpenAI. Use synthetic data only. Health reports configuration. Verify the model label on an actual answer. Explicit commands keep their offline template label. A structured proposal uses a template receipt.

Switch back with Chat → … → Use offline templates or restart with `npm run phone`. See the [two-minute script](docs/demo.md#two-minute-live-demonstration).

## Optional simulator and browser workflow

Start the backend in one terminal. SQLite initializes automatically at data/workspace.sqlite. No credentials or schema commands are needed locally.

```sh
.api/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Open [API health](http://127.0.0.1:8000/v1/health) and [interactive API documentation](http://127.0.0.1:8000/docs). In a second terminal run the mobile client.

```sh
cd apps/mobile
npx expo start --localhost --ios
```

After Expo Go is installed, use `npx expo start --localhost --offline --ios` without internet. Keep Metro and Python running. The simulator shares the Mac's loopback address. For a physical phone outside the trusted LAN, use an authenticated API over HTTPS. An Android emulator defaults to 10.0.2.2 and has not been runtime tested.

For a browser rehearsal of the same Expo interface, run the following from the root and visit [the local preview](http://127.0.0.1:8090). Reopen the root URL if a deep-link refresh returns 404.

```sh
(cd apps/mobile && npx expo export --platform web)
.api/bin/python -m http.server 8090 --bind 127.0.0.1 --directory apps/mobile/dist
```

## Optional integrations

Copy .env.example to .env at the root only if configuring overrides. The local database is unencrypted. Stop the server before backing up its file. Keep private research out of rehearsal data.

- Live chat requires OPENAI_API_KEY, OPENAI_MODEL with Responses and structured output support, and EMBEDDING_MODEL. Restart the backend and opt in under Home → Settings. Eligible project data is sent to the provider. Charges may apply. No credentials are bundled.
- For a **fresh** Supabase development database, apply supabase/migrations/001_projects.sql then 002_vectors.sql in its SQL editor. Use a connection authorized to set the authenticated role. Set DATABASE_URL with TLS, SUPABASE_URL and SUPABASE_ANON_KEY together. Supply the API hostname in CORTEX_HOSTS. Use HTTPS and configure EXPO_PUBLIC_API_URL in apps/mobile/.env.local with the /v1 suffix. Settings accepts an existing Supabase user access token. Refresh it manually. Never put database or model credentials in mobile configuration. Hosted operation remains unverified.
- Local and hosted data are separate. Do not point migrations at an existing database without reviewing names and backups.

## Checks

```sh
.api/bin/python -m pytest -q backend
.api/bin/ruff check backend evaluation
.api/bin/python -m evaluation.run
node supabase/check.mjs
.api/bin/python -m backend.check_postgres
(cd apps/mobile && npm run typecheck && npm run lint && npx expo-doctor && npx expo export --platform all)
node mobile-demo.cjs
npm test
npm run test:e2e
```

The PostgreSQL check requires initdb and pg_ctl on PATH. It creates a temporary cluster with no TCP listener. The vector test runs in PGlite. The benchmark downloads the public cl100k_base vocabulary once. Browser tests need Google Chrome and free ports 8011 and 8090. Stop the static preview before running them. The last two commands cover the [earlier web prototype](docs/legacy-readme.md), which uses a separate database and a simpler engine.

## Repository

- apps/mobile contains Expo Router screens, API client, client state and theme.
- backend contains [FastAPI](docs/api.md), [memory algorithms](docs/memory-engine.md), model adapter, persistence and tests.
- supabase holds migrations and the vector test.
- evaluation holds synthetic data, the runner and measured outputs.
- docs covers the [architecture](docs/architecture.md), [literature](docs/research.md), demonstration and limitations.
- Root server.py, app.js, index.html and style.css preserve the earlier browser prototype separately.
