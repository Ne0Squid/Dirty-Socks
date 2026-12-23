// Reads the guild's Warcraft Logs reports (WoW: Forever) and writes the first kill of every raid boss to js/raid-kills.js,
// which the home page (Raid Progression) and the Hall of Fame (Raid Firsts) load after js/raids.js.
// Blizzard sends no kill statistics for the new raids, so this replaces ticking bosses by hand.
//
// Needs the GitHub secrets WCL_CLIENT_ID and WCL_CLIENT_SECRET (a Warcraft Logs API client). Without them it does nothing.
// Run: node scripts/raid-kills.mjs           (fetch and write)
//      node scripts/raid-kills.mjs --dry     (fetch and print, write nothing)
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = new URL("..", import.meta.url);
const HOSTS = ["https://forever.warcraftlogs.com", "https://www.warcraftlogs.com"];
const CONFIG = "data/raid-kills.json";

export const dkey = (s) => String(s || "").toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();

// The raid list from js/raids.js (a browser file), read without a browser.
export function loadRaids(src = readFileSync(new URL("js/raids.js", ROOT), "utf8")) {
  const box = { window: {} };
  vm.runInNewContext(src, box);
  return box.window.DS_RAIDS;
}

// Every boss as [our name, ...other names], so a logged fight name can be matched to the name the site shows.
export function bossIndex(raids) {
  const out = [];
  for (const r of raids.raids) for (const b of r.bosses) { const names = Array.isArray(b) ? b : [b]; out.push({ raid: r.name, name: names[0], keys: names.map(dkey) }); }
  return out;
}

// "Bandalar, Summit Guardian" -> Bandalar; "Deepscar Matriarch" -> Chillhowl. Exact match first, then the part before a comma, then a prefix.
export function matchBoss(index, fightName) {
  const k = dkey(fightName), head = dkey(String(fightName).split(",")[0]);
  return index.find((b) => b.keys.includes(k)) || index.find((b) => b.keys.includes(head))
    || index.find((b) => b.keys.some((w) => w.length >= 5 && (k.startsWith(w + " ") || w.startsWith(k + " ")))) || null;
}

// reports: [{code, startTime, fights:[{name, kill, startTime}]}] -> {boss: {at, report}} (the earliest kill of each boss), plus names we could not place.
export function firstKills(index, reports, since = 0) {
  const kills = {}, unknown = new Set();
  for (const r of reports) for (const f of r.fights || []) {
    if (!f.kill) continue;
    const at = r.startTime + (f.startTime || 0);
    if (at < since) continue;
    const b = matchBoss(index, f.name);
    if (!b) { unknown.add(f.name); continue; }
    if (!kills[b.name] || at < kills[b.name].at) kills[b.name] = { at, report: r.code, raid: b.raid };
  }
  return { kills, unknown: [...unknown].sort() };
}

export function renderJs(kills, generated = new Date().toISOString()) {
  const lines = Object.entries(kills).sort((a, b) => a[1].at - b[1].at)
    .map(([n, k]) => `  ${JSON.stringify(n)}: ${k.at}, // ${new Date(k.at).toISOString().slice(0, 16)}Z ${k.raid}, report ${k.report}`);
  return `// Written by scripts/raid-kills.mjs from the guild's Warcraft Logs reports. Do not edit by hand: it is rewritten every hour.
// First kill of each raid boss (ms since 1970). A logged kill replaces the date ticked by hand in js/raids.js.
// Generated ${generated}
(function () {
  var kills = {
${lines.join("\n")}
  };
  window.DS_RAID_KILLS = kills;
  if (window.DS_RAIDS) { var h = window.DS_RAIDS.byHand = window.DS_RAIDS.byHand || {}; for (var n in kills) h[n] = kills[n]; }
})();
`;
}

async function token(id, secret, f = fetch) {
  let last;
  for (const host of HOSTS) {
    const r = await f(`${host}/oauth/token`, { method: "POST", headers: { Authorization: "Basic " + Buffer.from(`${id}:${secret}`).toString("base64"), "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=client_credentials" });
    if (r.ok) { const j = await r.json(); if (j.access_token) return { host, token: j.access_token }; }
    last = `${host}: HTTP ${r.status}`;
  }
  throw new Error(`Warcraft Logs refused the API client (${last}). Check WCL_CLIENT_ID and WCL_CLIENT_SECRET.`);
}

export async function gql(auth, query, variables = {}, f = fetch) {
  const r = await f(`${auth.host}/api/v2/client`, { method: "POST", headers: { Authorization: `Bearer ${auth.token}`, "Content-Type": "application/json" }, body: JSON.stringify({ query, variables }) });
  const text = await r.text();
  let j; try { j = JSON.parse(text); } catch { throw new Error(`Warcraft Logs answered HTTP ${r.status}: ${text.slice(0, 200)}`); }
  if (j.errors?.length) throw new Error("Warcraft Logs: " + j.errors.map((e) => e.message).join("; "));
  return j.data;
}

const FIGHTS = "code startTime title zone { name } fights(killType: Kills) { name kill startTime encounterID }";

export async function fetchReports(auth, cfg, f = fetch) {
  let guildId = cfg.guildId, guild = cfg.guild;
  if (!guildId) {
    const d = await gql(auth, `query($c:String){ reportData { report(code:$c) { guild { id name server { name slug region { slug } } } } } }`, { c: cfg.seedReport }, f);
    const g = d?.reportData?.report?.guild;
    if (!g) throw new Error(`Report ${cfg.seedReport} is not attached to a guild on Warcraft Logs.`);
    guildId = g.id; guild = `${g.name} (${g.server?.name}, ${g.server?.region?.slug?.toUpperCase()})`;
  }
  const reports = [];
  for (let page = 1; page <= 10; page++) {
    const d = await gql(auth, `query($g:Int,$p:Int,$s:Float){ reportData { reports(guildID:$g, page:$p, limit:50, startTime:$s) { has_more_pages data { ${FIGHTS} } } } }`, { g: guildId, p: page, s: cfg.since }, f);
    const rs = d?.reportData?.reports;
    reports.push(...(rs?.data || []));
    if (!rs?.has_more_pages) break;
  }
  // reports someone logged without attaching them to the guild can be listed by code in the config
  for (const code of cfg.extraReports || []) if (!reports.some((r) => r.code === code)) {
    const d = await gql(auth, `query($c:String){ reportData { report(code:$c) { ${FIGHTS} } } }`, { c: code }, f);
    if (d?.reportData?.report) reports.push(d.reportData.report);
  }
  return { guildId, guild, reports };
}

async function main() {
  const dry = process.argv.includes("--dry");
  const id = process.env.WCL_CLIENT_ID, secret = process.env.WCL_CLIENT_SECRET;
  if (!id || !secret) { console.log("WCL_CLIENT_ID / WCL_CLIENT_SECRET not set: skipping Warcraft Logs."); return; }
  const cfgPath = new URL(CONFIG, ROOT);
  const cfg = JSON.parse(readFileSync(cfgPath, "utf8"));
  const raids = loadRaids();
  const since = raids.open.getTime() - 86400000; // a day of slack before the raids opened
  const auth = await token(id, secret);
  const { guildId, guild, reports } = await fetchReports(auth, { ...cfg, since }, fetch);
  const { kills, unknown } = firstKills(bossIndex(raids), reports, since);
  console.log(`${guild}: ${reports.length} report(s), ${Object.keys(kills).length} boss(es) killed.`);
  for (const [n, k] of Object.entries(kills)) console.log(`  ${n}: ${new Date(k.at).toISOString()} (${k.report})`);
  if (unknown.length) console.log("Kills not on our boss list (add them to js/raids.js if they are raid bosses):", unknown.join(", "));
  if (dry) return;
  const next = { ...cfg, guildId, guild, kills, unknown };
  if (JSON.stringify({ ...cfg, updated: 0 }) === JSON.stringify({ ...next, updated: 0 })) { console.log("No change."); return; }
  next.updated = new Date().toISOString();
  writeFileSync(cfgPath, JSON.stringify(next, null, 2) + "\n");
  writeFileSync(new URL("js/raid-kills.js", ROOT), renderJs(kills, next.updated));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e.message); process.exit(1); });
