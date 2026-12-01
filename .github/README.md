# Dirty Socks guild website

Source for **www.dirtysocks.net**, the guild site for *Dirty Socks* (Horde, WoW Forever). GitHub Pages serves this repo's `main` branch straight from the root folder.

## Where things live

| Folder / file | What it is |
|---|---|
| `*.html` (root) | The pages. They stay in the root so the clean URLs work (`/roster`, `/bis`, ...). `404.html` doubles as the template for the built news pages. |
| `css/` | Shared styles (`news.css`, `christmas.css`). Most page styles are inline in each page. |
| `js/` | Shared scripts: `nav.js` (menu and login), `auth-config.js`, `tooltips.js`, `faction.js`, `raids.js` (the raid list and when raids open), the news scripts and `christmas.js`. |
| `data/` | Hand-edited and bot-updated site data: `bis.json`, `dungeon-loot.json`, `item-ids.json`, `item-stats.json`, `patch-notes.json`, `raid-roster.json`, `accounts.json`. |
| `guild-data.json`, `characters/` | Written hourly by the *Update guild data* workflow. The Worker reads `guild-data.json` from the site root, so these two stay in the root. |
| `news/` | Static news pages, rebuilt nightly by `scripts/build-news.mjs` (don't edit by hand). |
| `images/` | Pictures used by the pages. |
| `worker/` | The Cloudflare Worker (Battle.net login, sign-ups, news, BiS ticks). See `worker/README.md`. |
| `scripts/` | Scripts the workflows run (guild data, item stats, patch-notes feed, news page builder) and `wowhead-bis.mjs`, the Pre-Raid BiS refresher (see below). |
| `tests/` | Tests for the news formatter, the news builder, the character data and the BiS refresher. |
| `.github/workflows/` | The scheduled and push-triggered jobs. |
| `CNAME`, `robots.txt`, `sitemap.xml`, `google*.html` | Domain, crawler and search-console files. They must stay in the root. |
| `hotfixes.html`, `raid-roster.html` | Small redirect pages for old links. Keep them so old bookmarks still work. |

## Running the checks

```
node worker/test.mjs
node tests/test-news-format.mjs
node tests/test-build-news.mjs
node tests/test-character-data.mjs
node tests/test-wowhead-bis.mjs
node scripts/wowhead-bis.mjs check     # is data/bis.json still well-formed?
```

## Pre-Raid BiS refresh (`data/bis.json`)

All 28 specs on `/bis` come from Wowhead's *WoW: Forever* BiS guides (`wowhead.com/forever/guide/classes/<class>/<spec>/bis-gear`; Feral uses `bis-gear-dps` and `bis-gear-tank`). `scripts/wowhead-bis.mjs` reads a guide, maps its per-slot tables (BiS, Great, Good, Option rows) onto the slots the page already has, and writes the same JSON shape the page expects, with exact item ids so the tooltips link to Wowhead.

**It can't run on GitHub.** Wowhead refuses requests from GitHub's servers (HTTP 403), so no workflow can fetch the guides. They have to be read from a real browser on an ordinary connection, so a weekly scheduled task on the officer's PC does it (the PC has to be on with the Claude desktop app open; if it was off, the task simply runs the next time it can).

How a refresh works:

1. In a browser tab on wowhead.com, load `https://www.dirtysocks.net/scripts/wowhead-bis.mjs` (it is a plain ES module that works in a browser as well as in Node) and the live `data/bis.json`.
2. `startRefresh(bis)` fetches each guide and compares it with the page. `summarize()` lists what changed; `download()` saves them as `dirty-socks-bis-patch-<date>-<time>.json` in Downloads (use real Chrome; the in-app browser drops downloads).
3. If nothing changed, stop. Otherwise, in a checkout of this repo: `node scripts/wowhead-bis.mjs apply <patch.json>`. It validates the result (`check`), writes `data/bis.json` and stamps today's date. Run the tests, then commit and push.

Things to know:

- A spec is only changed if the guide's layout is recognised (head, chest, legs and feet tables present) and at least 80% of the page's slots were read. Otherwise it is skipped and the old list stays.
- A slot Wowhead has no section for (Protection Paladin *Shield*, Marksmanship Hunter *Off Hand*) keeps its old entry.
- An item that is already on the page keeps its existing "where" wording; only new items get a freshly written source. A source Wowhead leaves empty reads "Source not listed on Wowhead".
- Ticks on the page are saved per login and keyed by slot plus item name, so when an item changes its tick quietly drops off instead of sitting on the wrong item.
- `node scripts/wowhead-bis.mjs check` is the quick sanity check for the data file (it also catches stray brackets in item names, which would break the alternatives list).
