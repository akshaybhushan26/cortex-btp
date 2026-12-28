# Cortex · BTP demonstration

Cortex records explicit research decisions and retrieves their current value or revision history across conversations. This is a single-user offline web app. It starts empty and requires only Python 3.10+ with SQLite. Tested with Python 3.15 on macOS and desktop Chrome.

## Run locally

From this directory run `python3 server.py` and open [Cortex](http://127.0.0.1:8765/). Keep the terminal open. Stop with Ctrl+C. Restarting loads the newest project and its newest chat. To use an isolated rehearsal file, run `python3 server.py --db data/rehearsal.sqlite --port 8766` and open port 8766.

Data lives in `data/cortex.sqlite` by default. Stop the server before copying the database for backup. Keep the database private. Use one browser tab and reload after changing data elsewhere.

## 29 December rehearsal

These are illustrative inputs. Use your own findings for any empirical claims.

1. **Create project** → Research trial. **Record decision** with topic **Method**, choice **BM25**, reason **Needs no training**.
2. **New conversation** → **Revise** on the Method card. Enter **Hybrid** and **We need both exact terms and synonyms**. Confirm the current card changed and History contains both entries.
3. **New conversation** → ask **Which method are we using now?** Expect Hybrid and its reason. Follow the source link to the revision. The original session remains in the sidebar.
4. **New conversation** → ask **Why did we stop using BM25?** Expect the BM25 → Hybrid transition, reason for change and original rationale.
5. **New conversation** → record an unrelated Venue choice. Ask **Which dataset?** Expect no match. Repeat the current question and ask **History of Method?** Verify Venue does not enter either answer.

On narrow screens scroll below the composer for decision cards. Use Record and Revise for writes. The question box only retrieves. For overlapping topics use **Current choice for [topic]?** or **History of [topic]?**. Archive excludes an entire decision chain from new recall. It retains all stored history and cannot be undone through this UI.

## Verification

- `python3 -m unittest -v` runs the memory, SQLite and HTTP tests.
- With Node 20+, npm and Google Chrome installed, run `npm ci` then `npm run test:e2e`. The browser test launches its own server with a temporary database and restarts it during recall. It leaves presentation data alone.

See [implementation status and audit](legacy-audit.md) for coverage, assumptions and research limitations.
