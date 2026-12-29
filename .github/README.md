# Dirty Socks guild website

Source for **www.dirtysocks.net**, the guild site for *Dirty Socks* (Horde, WoW Forever). GitHub Pages serves this repo's `main` branch straight from the root folder.

## Where things live

| Folder / file | What it is |
|---|---|
| `*.html` (root) | The pages. They stay in the root so the clean URLs work (`/roster`, `/bis`, ...). `404.html` doubles as the template for the built news pages. |
| `css/` | Shared styles (`news.css`, `christmas.css`, `blue-notes.css` for the class colours). Most page styles are inline in each page. |
| `js/` | Shared scripts: `blue-notes.js` (the Blizzard patch-note cards, class colours and filter), `nav.js` (menu and login), `auth-config.js`, `tooltips.js`, `faction.js`, `raids.js` (the raid list and when raids open), the news scripts and `christmas.js`. |
| `data/` | Hand-edited and bot-updated site data: `bis.json`, `dungeon-loot.json`, `item-ids.json`, `item-stats.json`, `raid-roster.json`, `accounts.json`. |
| `guild-data.json`, `characters/` | Written hourly by the *Update guild data* workflow. The Worker reads `guild-data.json` from the site root, so these two stay in the root. |
| `news/` | Static news pages, rebuilt nightly by `scripts/build-news.mjs` (don't edit by hand). |
| `images/` | Pictures used by the pages. |
| `worker/` | The Cloudflare Worker (Battle.net login, sign-ups, news, BiS ticks). See `worker/README.md`. |
| `scripts/` | Scripts the workflows run (guild data, item stats, raid loot, patch-notes feed, news page builder) and `wowhead-bis.mjs`, the Best in Slot refresher (see below). |
| `tests/` | Tests for the news formatter, the news builder, the character data, the raid loot refresher and the BiS refresher. |
| `.github/workflows/` | The scheduled and push-triggered jobs. |
| `CNAME`, `robots.txt`, `sitemap.xml`, `google*.html` | Domain, crawler and search-console files. They must stay in the root. |
| `hotfixes.html`, `recruitment.html` | Small redirect pages for old links. Keep them so old bookmarks still work. |

## What runs by itself

| Job | When | What it does |
|---|---|---|
| **Update guild data** (`update-guild-data.yml`) | Every hour at :30, started by the Worker, plus GitHub's own hourly schedule as a backup | Reads the guild from Blizzard and writes `guild-data.json` and `characters/`. Also reads the guild's Warcraft Logs reports (`scripts/raid-kills.mjs`) and writes each raid boss's first kill to `js/raid-kills.js`, which ticks bosses off on the home page and Hall of Fame. |
| **Update raid loot** (`update-raid-loot.yml`) | 05:30 and 17:30 UTC, started by the Worker, plus GitHub's own schedule as a backup | `scripts/raid-loot.mjs` reads wowtbc.gg's raid loot tables and adds new items and Wowhead ids to `data/dungeon-loot.json`. It never removes items, and drops an id if Wowhead's name for it differs. |
| **Update item stats** | Daily 09:17 | Refreshes `data/item-stats.json`. |
| **Build news pages** | Nightly | Rebuilds `news/`. |
| **Deploy login worker** | On every push to `worker/**` | Runs `node worker/test.mjs`, then uploads the Worker and its secrets to Cloudflare. |
| Discord patch-notes feed | Worker cron every 15 minutes | Posts new Blizzard hotfix notes to Discord. Status at `/api/patch-feed`. |

GitHub's own schedules are unreliable (it skips runs, sometimes for hours), which is why the Worker starts the two data jobs itself. To run any job by hand: repo **Actions** tab, pick the workflow, **Run workflow**.

Status of the Worker's triggers: `https://dirty-socks-login.andrew15butt.workers.dev/api/guild-trigger` shows `lastRun` (guild data) and `raidLoot` (raid loot) with the time and HTTP status of the last start. `204` is fine. It never shows the token.

## Secrets (repo Settings, Secrets and variables, Actions)

`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `BLIZZARD_CLIENT_ID`, `BLIZZARD_CLIENT_SECRET`, `SESSION_SECRET`, `DISCORD_WEBHOOK_URL`, `DISCORD_NEWS_WEBHOOK_URL`, `DISCORD_PATCH_WEBHOOK_URL`, `WEB_ADMIN_SUBS`, `GH_DISPATCH_TOKEN`, `WCL_CLIENT_ID`, `WCL_CLIENT_SECRET` (a Warcraft Logs API client for raid kills; not needed by the Worker). The Deploy login worker job copies them to Cloudflare, so after changing one, run that workflow (Actions tab) or push any change under `worker/`.

`GH_DISPATCH_TOKEN` is a fine-grained GitHub token (this repo only, Actions: read and write) that lets the Worker start the jobs above. It was created in December 2026 and **expires after at most a year**. When it does, `/api/guild-trigger` shows `401` under `lastRun`, and the jobs fall back to GitHub's unreliable schedule. To renew: GitHub, Settings, Developer settings, Fine-grained tokens, regenerate it, replace the secret, and run Deploy login worker.

## Hand edits

- **Tick a raid boss as killed:** kills come from Warcraft Logs by themselves once a raid is logged. For a kill that wasn't logged, `js/raids.js` has `DS_RAIDS.byHand`, for example `"Chillhowl": Date.parse("2026-12-12T12:00:00-05:00")`. The home page then shows "Cleared <date>" and the Hall of Fame lists the earliest one as the first kill. Remove an entry once Blizzard's data catches up if you want it to come from there.
- **Raid roster pins:** `data/raid-roster.json`.
- **Dungeon and raid loot:** `data/dungeon-loot.json`. The refresher only adds, so hand-added items stay.
- **BiS lists:** `data/bis.json` (normally written by the refresh below).

## Without Claude

Everything above keeps running with no Claude involved. Only the weekly BiS refresh uses a Claude scheduled task (Wednesdays about 2:23 PM Eastern, on the officer's PC). If it stops, the site just keeps the last BiS lists. To refresh by hand, do the steps under "How a refresh works" below in a Chrome tab on wowhead.com (import `https://www.dirtysocks.net/scripts/wowhead-bis.mjs`, call `startRefresh`, then `download`), then in a checkout run `node scripts/wowhead-bis.mjs apply <patch.json>`, the tests, commit and push. That needs Node and git on your own computer.

## When something fails

1. Actions tab: open the red run and read the failing step.
2. A Deploy login worker failure is usually a failing test or a bad secret; the log says which.
3. Update guild data failing with 401/403 from Blizzard means the Blizzard client id or secret is wrong or was reset.
4. Update raid loot failing at wowtbc.gg means that site is down or changed its layout; the old data stays.
5. The site itself is only static files, so a failed job never takes it down.

## Running the checks

```
node worker/test.mjs
node tests/test-news-format.mjs
node tests/test-build-news.mjs
node tests/test-character-data.mjs
node tests/test-wowhead-bis.mjs
node tests/test-blue-posts.mjs
node tests/test-raid-loot.mjs
node scripts/raid-loot.mjs --check   # compare data/dungeon-loot.json with wowtbc.gg (changes nothing)
node scripts/wowhead-bis.mjs check     # is data/bis.json still well-formed?
```

## Best in Slot refresh (`data/bis.json`)

All 28 specs on `/bis` come from Wowhead's *WoW: Forever* BiS guides (`wowhead.com/forever/guide/classes/<class>/<spec>/bis-gear`; Feral uses `bis-gear-dps` and `bis-gear-tank`). `scripts/wowhead-bis.mjs` reads a guide, maps its per-slot tables (BiS, Great, Good, Option rows) onto the slots the page already has, and writes the same JSON shape the page expects, with exact item ids so the tooltips link to Wowhead.

**It can't run on GitHub.** Wowhead refuses requests from GitHub's servers (HTTP 403), so no workflow can fetch the guides. They have to be read from a real browser on an ordinary connection, so a weekly scheduled task on the officer's PC does it (the PC has to be on with the Claude desktop app open; if it was off, the task simply runs the next time it can).

How a refresh works:

1. In a browser tab on wowhead.com, load `https://www.dirtysocks.net/scripts/wowhead-bis.mjs` (it is a plain ES module that works in a browser as well as in Node) and the live `data/bis.json`.
2. `startRefresh(bis)` fetches each guide and compares it with the page. `summarize()` lists what changed; `download()` saves them as `dirty-socks-bis-patch-<date>-<time>.json` in Downloads (use real Chrome; the in-app browser drops downloads).
3. If nothing changed, stop. Otherwise, in a checkout of this repo: `node scripts/wowhead-bis.mjs apply <patch.json>`. It validates the result (`check`), writes `data/bis.json`, stamps today's date, and adds the week's real changes (new BiS items, enchants, alternatives added or removed, new sources; reworded-only specs are skipped) to `data/bis-changes.json`, which `/bis-updates` shows color coded. Run the tests, then commit and push.

Things to know:

- A spec is only changed if the guide's layout is recognised (head, chest, legs and feet tables present) and at least 80% of the page's slots were read. Otherwise it is skipped and the old list stays.
- Each enchant keeps the Wowhead link the guide uses for it (`enchantRef`, e.g. `spell=20014` or `item=11649`), so `/bis` and `/bis-updates` can show Wowhead's tooltip on hover. It is kept per slot, not looked up by name, because one name can mean several items (Lesser Arcanum of Voracity has a version for each stat).
- A slot Wowhead has no section for (Protection Paladin *Shield*, Marksmanship Hunter *Off Hand*) keeps its old entry.
- An item that is already on the page keeps its existing "where" wording; only new items get a freshly written source. A source Wowhead leaves empty reads "Source not listed on Wowhead".
- Ticks on the page are saved per login and keyed by slot plus item name, so when an item changes its tick quietly drops off instead of sitting on the wrong item.
- `node scripts/wowhead-bis.mjs check` is the quick sanity check for the data file (it also catches stray brackets in item names, which would break the alternatives list).

## Patch Notes (Blizzard's hotfix posts)

`/patch-notes` shows Blizzard's own WoW: Forever hotfix notes, read from the forum's "blue tracker" (`us.forums.blizzard.com/en/wow/groups/blizzard-tracker/posts.json`), category **WoW Forever Bug Report (352)**.

- Browsers aren't allowed to read that forum's JSON directly (no CORS), so the Cloudflare Worker does it: `GET /api/blue-posts` (the category-352 posts, kept 15 minutes at Cloudflare) and `GET /api/blue-post/<id>` (one post's full text; only posts that are in that list can be asked for). The worker says who it is in its User-Agent and passes on Blizzard's HTTP status if it is refused.
- Everything pulled is kept in the Worker's own storage (the same Durable Object as the sign-ups): `blue:<id>` per hotfix / patch-notes / known-issues post, `body:<id>` for its full text (re-fetched at most hourly in case Blizzard edits it). The newest posts' texts are saved on each visit, a few at a time, so they are kept before anyone opens them. If Blizzard's forum is down or refuses, the saved posts are served and marked `stale` (the page says so); a post Blizzard later removes stays on our page.
- The tracker list has no post text, so the page loads the newest five posts' text straight away and the rest when opened.
- `scripts/blue-posts.mjs` turns posts into entries: keeps hotfix / patch-notes / known-issues topics, takes the day from the bold date line each post opens with (the topic is renamed daily, so its title is no guide), counts changes per section, and cleans the HTML (`safeHtml`: formatting tags only, no attributes, https links only). `markClasses` tags each class's block so `css/blue-notes.css` can colour it; the class buttons filter the notes.
- If nothing has ever been saved and Blizzard's forum can't be reached, the page says the notes couldn't be loaded and links to the forum.

## Beta redesign (`beta/`)

`https://www.dirtysocks.net/beta/` is a preview of the redesign. It reads the same live data as the real site (`guild-data.json`, `characters/`, `data/`, `js/raids.js` and the login service's public lists). Its sign-up and officer pages are a demo and save nothing. Portraits in `beta/img/` are a snapshot from December 24, 2026. It is hidden from search engines (`noindex`). Deleting the folder removes the beta and affects nothing else.

## Officer desk and winter theme

- `officers.html` + `js/officers.js` is the officer desk at `/officers`: approve or decline sign-ups, place players, add or remove guild members. It uses the same login and `/api/signup` calls as the sign-up page, and the Worker checks officer access (`OFFICER_SUBS`) on every call. It is the first live page in the `/beta/` design.
- The Winter Veil theme (`css/christmas.css`, `js/christmas.js`) is switched off in `js/nav.js`: set `ON=true` there to bring it back for Dec 21 to Jan 3. `?xmas=1` on any page still previews it.
