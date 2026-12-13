#!/usr/bin/env node
// Run: node scripts/raid-loot.mjs [--check]
// Reads wowtbc.gg's WoW Forever raid loot tables (the page-data JSON behind each loot page) and merges them into data/dungeon-loot.json:
//   - adds the Wowhead item id to every raid item (so the Dungeon Loot page links it and shows the Wowhead tooltip)
//   - fills in a missing item type (Cloth/Leather/Mail/Plate, weapon kind) and adds items wowtbc lists that the page does not have yet
//   - never removes an item, and never touches the dungeons
// Every id is then checked against Wowhead's Forever tooltip service (nether.wowhead.com): if Wowhead names the id as a different
// item, the id is dropped (the page falls back to plain text rather than linking the wrong item). Network errors never drop an id.
// --check only reports what would change (exit code 1 if anything would).
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const RAIDS = [
  { name: "The Barrow Deeps", slug: "barrow-deeps", trash: "The Barrow Deeps" },
  { name: "Hyjal Summit", slug: "hyjal-summit" },
  { name: "Onyxia's Lair", slug: "onyxia-s-lair" },
];
const BOSS_ALIAS = { "deepscar matriarch": "chillhowl" }; // the wiki calls the first Barrow boss the Deepscar Matriarch; the game and wowtbc call it Chillhowl
const norm = s => String(s || "").replace(/[’‘]/g, "'").toLowerCase().trim();
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
const TOKEN_SLOT = [[/helm/i, "Head"], [/pauldrons/i, "Shoulder"], [/chestguard/i, "Chest"], [/boots/i, "Feet"], [/gauntlets|gloves/i, "Hands"], [/leggings|legguards/i, "Legs"], [/bracers/i, "Wrist"], [/belt|girdle/i, "Waist"]];

// One wowtbc item -> the shape the Dungeon Loot page uses.
export function toItem(g) {
  let slot = cap(g.slot), kind = g.type ? cap(g.type) : null;
  if (g.slot === "token") { slot = (TOKEN_SLOT.find(([r]) => r.test(g.name)) || [0, "Not yet discovered"])[1]; kind = "Tier token"; }
  if (g.slot === "thrown") kind = null;
  return { item: g.name, slot, kind, chance: null, id: g.id };
}

// raid: one wowtbc page's pageContext. Returns { bossName: [gear...] } (the unnamed "Trash" group included).
export function bossLoot(pc) {
  const gear = new Map(pc.gearData.map(g => [g.id, g]));
  const out = {};
  for (const L of pc.loot) for (const b of L.bosses) out[b.name] = b.items.map(i => gear.get(i)).filter(Boolean);
  return out;
}

// Merge one raid's wowtbc loot into our data (mutates). Returns a list of change descriptions.
export function mergeRaid(entry, trashList, loot) {
  const log = [];
  const merge = (items, theirs, where) => {
    const byName = new Map(items.map(i => [norm(i.item), i]));
    for (const g of theirs) {
      const w = toItem(g), mine = byName.get(norm(g.name));
      if (!mine) { items.push(w); log.push(`add ${g.name} to ${where}`); continue; }
      if (mine.id !== w.id) { mine.id = w.id; log.push(`id ${g.name} = ${w.id}`); }
      if (!mine.kind && w.kind && mine.slot !== "Thrown") { mine.kind = w.kind; log.push(`type ${g.name} = ${w.kind}`); }
    }
  };
  const used = new Set();
  for (const b of entry.bosses) {
    const key = Object.keys(loot).find(k => norm(k) === (BOSS_ALIAS[norm(b.name)] || norm(b.name)));
    if (!key) { log.push(`no wowtbc boss for ${b.name}`); continue; }
    used.add(key); merge(b.items, loot[key], b.name);
  }
  if (loot.Trash && trashList) { used.add("Trash"); merge(trashList, loot.Trash, "trash"); }
  for (const k of Object.keys(loot)) if (!used.has(k) && loot[k].length) log.push(`wowtbc boss ${k} has no match here`);
  return log;
}

// Wowhead's own name for an item id: a string, null if Wowhead says there is no such item, undefined if it could not be asked.
export async function wowheadName(id, get = fetch) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await get(`https://nether.wowhead.com/forever/tooltip/item/${id}`);
      if (r.status === 404) return null;
      if (r.ok) { const j = await r.json(); if (j && typeof j.name === "string") return j.name; if (j && j.error) return null; }
    } catch (e) { /* try again */ }
    await new Promise(r => setTimeout(r, 400 * (attempt + 1)));
  }
  return undefined;
}

// Check every id in `lists` (arrays of items) against Wowhead; drops ids Wowhead names differently. Returns descriptions.
export async function verifyIds(lists, name = wowheadName, parallel = 8) {
  const items = lists.flat().filter(i => i.id), log = [];
  let next = 0, unknown = 0;
  await Promise.all(Array.from({ length: Math.min(parallel, items.length) }, async () => {
    while (next < items.length) {
      const it = items[next++], got = await name(it.id);
      if (got === undefined) unknown++;
      else if (got === null || norm(got) !== norm(it.item)) { log.push(`Wowhead says id ${it.id} is ${got === null ? "unknown" : `"${got}"`}, not ${it.item}: id removed`); delete it.id; }
    }
  }));
  if (unknown) log.push(`could not ask Wowhead about ${unknown} item(s) this time`);
  return log;
}

async function pageData(slug) {
  const r = await fetch(`https://wowtbc.gg/page-data/warcraftforever/loot-tables/raids/${slug}/page-data.json`);
  if (!r.ok) throw new Error(`${slug}: HTTP ${r.status}`);
  return (await r.json()).result.pageContext;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = new URL("../data/dungeon-loot.json", import.meta.url), data = JSON.parse(readFileSync(file, "utf8"));
  const all = [];
  for (const R of RAIDS) {
    const entry = data.dungeons.find(d => d.name === R.name);
    if (!entry) { console.log(`${R.name}: not on the page`); continue; }
    const log = mergeRaid(entry, R.trash && (data.trash[R.trash] ||= []), bossLoot(await pageData(R.slug)));
    console.log(`${R.name}: ${log.length ? log.join("; ") : "up to date"}`); all.push(...log);
  }
  const raids = data.dungeons.filter(d => RAIDS.some(R => R.name === d.name));
  const bad = await verifyIds([...raids.flatMap(d => d.bosses.map(b => b.items)), ...RAIDS.filter(R => R.trash).map(R => data.trash[R.trash] || [])]);
  console.log(`Wowhead check: ${bad.length ? bad.join("; ") : "every id matches"}`);
  all.push(...bad.filter(l => l.includes("removed")));
  if (all.length && !process.argv.includes("--check")) { data.updated = new Date().toISOString().slice(0, 10); writeFileSync(file, JSON.stringify(data, null, 1) + "\n"); console.log(`wrote ${all.length} change(s)`); }
  process.exit(process.argv.includes("--check") && all.length ? 1 : 0);
}
