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
| `scripts/` | Scripts the workflows run (guild data, item stats, patch-notes feed, news page builder). |
| `tests/` | Tests for the news formatter, the news builder and the character data. |
| `.github/workflows/` | The scheduled and push-triggered jobs. |
| `CNAME`, `robots.txt`, `sitemap.xml`, `google*.html` | Domain, crawler and search-console files. They must stay in the root. |
| `hotfixes.html`, `raid-roster.html` | Small redirect pages for old links. Keep them so old bookmarks still work. |

## Running the checks

```
node worker/test.mjs
node tests/test-news-format.mjs
node tests/test-build-news.mjs
node tests/test-character-data.mjs
```
