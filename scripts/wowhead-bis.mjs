// Keeps data/bis.json in step with Wowhead's WoW: Forever "Best in Slot" guides.
//
// Wowhead blocks GitHub's servers, so this can't run as a normal scheduled GitHub Action. Instead the browser on an
// officer's own computer fetches the guides (see .github/README.md, "BiS refresh"), runs this file's refresh() inside
// the Wowhead tab, and hands the changed specs to `node scripts/wowhead-bis.mjs apply <patch.json>`.
//
// The page layout (which slots each spec shows) stays as it is in data/bis.json; Wowhead only fills in what goes in each slot.
//
//   node scripts/wowhead-bis.mjs apply patch.json   merge a refresh() patch into data/bis.json and log what changed in data/bis-changes.json
//   node scripts/wowhead-bis.mjs check              sanity-check data/bis.json

// Each spec's Wowhead guide, as the path after /forever/guide/classes/ (Feral and Guardian Druid are the odd ones out).
export const GUIDES = {
  "resto-druid": "druid/restoration/bis-gear", "balance-druid": "druid/balance/bis-gear",
  "feral-cat-druid": "druid/feral/bis-gear-dps", "feral-tank-druid": "druid/feral/bis-gear-tank",
  "prot-warrior": "warrior/protection/bis-gear", "fury-warrior": "warrior/fury/bis-gear", "arms-warrior": "warrior/arms/bis-gear",
  "prot-paladin": "paladin/protection/bis-gear", "holy-paladin": "paladin/holy/bis-gear", "ret-paladin": "paladin/retribution/bis-gear",
  "holy-priest": "priest/holy/bis-gear", "disc-priest": "priest/discipline/bis-gear", "shadow-priest": "priest/shadow/bis-gear",
  "resto-shaman": "shaman/restoration/bis-gear", "enh-shaman": "shaman/enhancement/bis-gear", "ele-shaman": "shaman/elemental/bis-gear",
  "fire-mage": "mage/fire/bis-gear", "arcane-mage": "mage/arcane/bis-gear", "frost-mage": "mage/frost/bis-gear",
  "destro-warlock": "warlock/destruction/bis-gear", "affliction-warlock": "warlock/affliction/bis-gear", "demo-warlock": "warlock/demonology/bis-gear",
  "mm-hunter": "hunter/marksmanship/bis-gear", "bm-hunter": "hunter/beast-mastery/bis-gear", "survival-hunter": "hunter/survival/bis-gear",
  "combat-rogue": "rogue/combat/bis-gear", "assassination-rogue": "rogue/assassination/bis-gear", "subtlety-rogue": "rogue/subtlety/bis-gear",
};

// Which Wowhead section ("Head", "Rings", "1H Weapons"...) fills each slot on our page.
const SECTIONS = {
  "Head": ["Head"], "Neck": ["Neck"], "Shoulders": ["Shoulders"], "Back": ["Back"], "Chest": ["Chest"], "Wrist": ["Wrists", "Wrist"],
  "Hands": ["Hands"], "Waist": ["Waist"], "Legs": ["Legs"], "Feet": ["Feet"],
  "Ring 1": ["Rings", "Ring"], "Ring 2": ["Rings", "Ring"], "Trinket 1": ["Trinkets", "Trinket"], "Trinket 2": ["Trinkets", "Trinket"],
  "Main Hand": ["1H Weapons", "Weapons", "1H Slow Weapons", "1H Dagger Weapons"], "Off Hand": ["Offhands", "Shield"],
  "Two-Hand": ["2H Weapons", "Weapons"], "Staff": ["2H Weapons", "Weapons"], "Shield": ["Shield"],
  "Ranged": ["Ranged", "Ranged Weapon", "Idols"], "Wand": ["Wands", "Wand", "Idols"], "Idol": ["Idols"], "Libram": ["Libram", "Librams", "Idols"], "Totem": ["Relics", "Idols", "Totems"],
};
const PAIRED = new Set(["Ring 1", "Ring 2", "Trinket 1", "Trinket 2"]);
const ENCHANT_SLOT = { "Wrists": "Wrist", "Gloves": "Hands", "Boots": "Feet", "Cloak": "Back", "Weapon": "Main Hand", "Ring": "Ring 1" };
const TYPE = { npc: 1, object: 2, item: 3, quest: 5, spell: 6, zone: 7, faction: 8, skill: 15, currency: 17 };
const TOKEN = "npc|item|quest|spell|zone|faction|skill|object|currency";
const norm = s => String(s).toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9']+/g, " ").trim();
const squash = s => s.replace(/\s+/g, " ").replace(/\s+([,;.])/g, "$1").trim();

// ---------- reading a Wowhead guide page ----------

function endOfString(t, q) { for (let e = q + 1; e < t.length; e++) { if (t[e] === "\\") e++; else if (t[e] === '"') return e; } return -1; }

// The page holds the guide as one big markup string, and the names of everything it mentions in WH.Gatherer.addData() blocks.
export function extractGuide(html) {
  const out = { md: null, names: {}, updated: null, title: null };
  const k = html.indexOf("[h3 toc=");
  if (k >= 0) {
    let i = k; while (i > 0 && !(html[i] === '"' && html[i - 1] !== "\\")) i--;
    const e = endOfString(html, i);
    if (e > 0) { try { out.md = JSON.parse(html.slice(i, e + 1)).replace(/\r\n?/g, "\n"); } catch (_) {} }
  }
  const re = /WH\.Gatherer\.addData\(\s*(\d+)\s*,\s*\d+\s*,\s*/g; let m;
  while ((m = re.exec(html))) {
    const type = +m[1]; let j = re.lastIndex; if (html[j] !== "{") continue;
    let depth = 0, inStr = false, e = j;
    for (; e < html.length; e++) {
      const c = html[e];
      if (inStr) { if (c === "\\") e++; else if (c === '"') inStr = false; }
      else if (c === '"') inStr = true; else if (c === "{") depth++; else if (c === "}" && !--depth) break;
    }
    try { const o = JSON.parse(html.slice(j, e + 1)), dst = out.names[type] || (out.names[type] = {}); for (const [id, v] of Object.entries(o)) if (v && v.name_enus) dst[id] = v.name_enus; } catch (_) {}
  }
  const u = html.match(/Updated:[\s\S]{0,400}?(\d{4})\/(\d{2})\/(\d{2})/); if (u) out.updated = `${u[1]}-${u[2]}-${u[3]}`;
  const t = html.match(/<title>([^<]*)<\/title>/i); if (t) out.title = t[1].trim();
  return out;
}

// ---------- turning Wowhead markup into plain text ----------

const nameOf = (N, type, id) => (N[TYPE[type]] || {})[id];
const gold = c => { c = +c; const g = Math.floor(c / 10000), s = Math.floor(c % 10000 / 100), x = c % 100; return [g && g + "g", s && s + "s", x && x + "c"].filter(Boolean).join(" ") || "free"; };

function text(s, N) {
  s = s.replace(/\r/g, "")
    .replace(new RegExp(`(^|[^\\[\\w])(${TOKEN})=(\\d+)\\]`, "g"), "$1[$2=$3]")                 // a typo seen on Wowhead: "npc=9816]" with no opening bracket
    .replace(/\[span[^\]]*\][\s\S]*?\[\/span\]/g, " ").replace(/\[icon[^\]]*\]\s*(\[\/icon\])?/g, " ").replace(/\[symbol=[^\]]*\]/g, " ")
    .replace(/\s*\(\[zone=(\d+)\]\)/g, ", [zone=$1]").replace(/\s*\(\[zone=(\d+)\]([^)\]]*)\)/g, ", [zone=$1]$2")    // "Boss ([zone]) -> Boss, Zone"
    .replace(/\[money currency=(\d+),(\d+)\]/g, (_, id, n) => `${n} ${nameOf(N, "currency", id) || "tokens"}`)
    .replace(/\[money=(\d+)\]/g, (_, c) => gold(c))
    .replace(new RegExp(`\\[(${TOKEN})=(\\d+)[^\\]]*\\]`, "g"), (_, t, id) => nameOf(N, t, id) || `${t} ${id}`)
    .replace(/\[\/?[a-z0-9-]+[^\]]*\]/gi, "").replace(/\n+/g, "; ");
  return squash(s.replace(/\(\s*;/g, "(").replace(/;\s*\)/g, ")").replace(/;\s*\(/g, " (")).replace(/^[;,\s]+|[;,\s]+$/g, "");
}

// Where an item comes from, in the short style the page uses ("Ramstein the Gorger, Stratholme"; "Leatherworking (crafted)").
export function describeSource(cell, N) {
  const craft = cell.match(/\[spell=\d+\]\s*\(\[skill=(\d+)\]\)/) || cell.match(/^\s*\[skill=(\d+)\]\s*$/);   // "Recipe (Profession): reagents..."
  if (craft) return `${nameOf(N, "skill", craft[1]) || "Profession"} (crafted)`;
  if (/^\s*\[spell=\d+\]\s*$/.test(cell)) return "Crafted";
  return text(cell, N);
}

// ---------- reading the per-slot tables ----------

const cells = row => [...row.matchAll(/\[td[^\]]*\]([\s\S]*?)\[\/td\]/g)].map(m => m[1].trim());
export function parseSections(md) {
  const out = [];
  for (const part of md.split(/(?=\[h3[ \]])/)) {
    const h = part.match(/^\[h3[^\]]*?toc="([^"]*)"/); if (!h) continue;
    const rows = [];
    for (const r of part.matchAll(/\[tr[^\]]*\]([\s\S]*?)\[\/tr\]/g)) {
      const c = cells(r[1]); if (c.length < 3) continue;
      const rank = c[0].replace(/\[\/?b\]/g, "").trim(); if (!rank || /^rank$/i.test(rank)) continue;
      if (!/\[item=\d+\]/.test(c[1])) continue;
      rows.push({ rank, item: c[1], source: c[2] });
    }
    out.push({ title: h[1], rows });
  }
  return out;
}

// "Slot | Enchant | Source" tables (the first one is the best-in-slot set).
export function parseEnchants(md, N) {
  const out = {};
  const t = md.match(/\[tr[^\]]*\]\s*\[td[^\]]*\]\s*Slot\s*\[\/td\]\s*\[td[^\]]*\]\s*Enchant[^\[]*\[\/td\][\s\S]*?\[\/table\]/);
  if (!t) return out;
  for (const r of t[0].matchAll(/\[tr[^\]]*\]([\s\S]*?)\[\/tr\]/g)) {
    const c = cells(r[1]); if (c.length < 2 || /^slot$/i.test(c[0])) continue;
    const slot = ENCHANT_SLOT[c[0]] || c[0], name = text(c[1], N); if (name) out[slot] = name;
  }
  return out;
}

// The same table's Wowhead links ("spell=20014", "item=11649"), so the page can show Wowhead's tooltip for each enchant.
// Kept per slot rather than per name: "Lesser Arcanum of Voracity" is a different item for each stat.
export function parseEnchantRefs(md) {
  const out = {};
  const t = md.match(/\[tr[^\]]*\]\s*\[td[^\]]*\]\s*Slot\s*\[\/td\]\s*\[td[^\]]*\]\s*Enchant[^\[]*\[\/td\][\s\S]*?\[\/table\]/);
  if (!t) return out;
  for (const r of t[0].matchAll(/\[tr[^\]]*\]([\s\S]*?)\[\/tr\]/g)) {
    const c = cells(r[1]); if (c.length < 2 || /^slot$/i.test(c[0])) continue;
    const m = c[1].match(/\[(spell|item)=(\d+)/); if (m) out[ENCHANT_SLOT[c[0]] || c[0]] = `${m[1]}=${m[2]}`;
  }
  return out;
}

function pickItem(cell, N) {
  const m = cell.match(/^\s*\[item=(\d+)\]\s*$/);
  if (m) return { id: +m[1], name: nameOf(N, "item", m[1]) || null };
  const first = cell.match(/\[item=(\d+)\]/);
  // Several items in one cell ("A / B", "A (with B)"): the page wants plain "A / B" or "A + B", with no brackets inside a name.
  const sep = cell.replace(/(\[item=\d+\])(?:\s|\[br\])*(?:or|\/)?(?:\s|\[br\])*(?=(?:\[img[^\]]*\]|\s|\[br\])*\[item=)/gi, "$1 / ");   // items run together, or split by [br], "or", "/" or a faction icon: all become "A / B"
  const name = text(sep.replace(/\s*\n+\s*/g, " / "), N).replace(/\s*\(with ([^)]*)\)/gi, " + $1").replace(/[()]/g, "").replace(/\s+/g, " ").trim();
  return { id: null, name: name || null, firstId: first ? +first[1] : null };
}

// ---------- building one spec ----------

// old: the spec as it is in data/bis.json today (it decides which slots appear). guide: extractGuide() output.
export function buildSpec(old, guide) {
  if (!guide.md) return { skip: "no guide text found on the page" };
  const N = guide.names, secs = parseSections(guide.md), byTitle = new Map();
  secs.forEach(s => { const k = norm(s.title); if (s.rows.length && !byTitle.has(k)) byTitle.set(k, s); });
  if (!["head", "chest", "legs", "feet"].every(k => byTitle.has(k))) return { skip: "layout not recognised (no per-slot tables)" };
  // Keep the page's own wording for an item that is already on it; only write a new "where" for new items.
  const known = new Map();
  for (const it of old.items) { known.set(norm(it.item), it.where); for (const a of it.alts) { const m = a.match(/^(.*?) \((.*)\)$/); if (m) known.set(norm(m[1]), m[2]); } }
  const where = (name, cell) => { const w = known.has(norm(name)) ? known.get(norm(name)) : describeSource(cell, N); return !w || /^[-–—.]+$/.test(w) || norm(w) === norm(name) ? "" : w; };   // an empty source cell on Wowhead gives ""
  const enchants = parseEnchants(guide.md, N), enchantRefs = parseEnchantRefs(guide.md);
  const items = [], kept = [], changes = [];
  const paired = {};   // "Rings" -> rows already handed out
  for (const o of old.items) {
    const sec = (SECTIONS[o.slot] || []).map(t => byTitle.get(norm(t))).find(Boolean);
    if (!sec) { items.push(o); kept.push(o.slot); continue; }
    const idx = PAIRED.has(o.slot) && /2$/.test(o.slot) ? 1 : 0, rows = sec.rows;
    const top = rows[idx]; if (!top) { items.push(o); kept.push(o.slot); continue; }
    const p = pickItem(top.item, N); if (!p.name) { items.push(o); kept.push(o.slot); continue; }
    const used = PAIRED.has(o.slot) ? 2 : 1;
    const alts = [], altIds = {}, seen = new Set(rows.slice(0, used).map(r => norm(pickItem(r.item, N).name || "")));
    for (const r of rows.slice(used)) {
      const a = pickItem(r.item, N); if (!a.name || seen.has(norm(a.name))) continue;
      seen.add(norm(a.name)); const w = where(a.name, r.source).replace(/[()]/g, "");
      const text = w ? `${a.name} (${w})` : a.name; alts.push(text);
      if (a.id) altIds[text] = a.id;   // the exact item, for names every class shares ("Royal Seal of Eldre'Thalas")
      if (alts.length === 3) break;
    }
    const n = { slot: o.slot, item: p.name };
    if (p.id) n.id = p.id;
    n.where = where(p.name, top.source) || "Source not listed on Wowhead";
    n.enchant = enchants[o.slot] !== undefined ? enchants[o.slot] : o.enchant;
    const ref = enchants[o.slot] !== undefined ? enchantRefs[o.slot] : o.enchantRef;
    if (n.enchant && ref) n.enchantRef = ref;
    n.alts = alts;
    if (Object.keys(altIds).length) n.altIds = altIds;
    items.push(n);
    if (norm(o.item) !== norm(p.name)) changes.push(`${o.slot}: ${o.item} -> ${p.name}`);
  }
  const done = old.items.length - kept.length;
  if (done < Math.ceil(old.items.length * 0.8)) return { skip: `only ${done} of ${old.items.length} slots could be read (${kept.join(", ")} missing)` };
  const spec = { ...old, items };
  if (Object.keys(enchants).length >= 5) spec.enchants = true;
  spec.source = `Wowhead WoW: Forever ${old.label} ${old.cls} BiS guide${guide.updated ? ` (updated ${guide.updated.replace(/-/g, "/")})` : ""}`;
  const same = JSON.stringify({ ...spec, source: 0 }) === JSON.stringify({ ...old, source: 0 });
  return { spec, changes, kept, changed: !same };
}

// Run inside a wowhead.com tab. fetchText(url) -> page HTML. current: the live data/bis.json. Returns only what changed.
export async function refresh(fetchText, current, opts = {}) {
  const res = { changed: [], unchanged: [], skipped: [] };
  for (const old of current.specs) {
    if (opts.only && !opts.only.includes(old.id)) continue;
    const path = GUIDES[old.id];
    if (!path) { res.skipped.push({ id: old.id, reason: "no Wowhead guide mapped" }); continue; }
    let html; try { html = await fetchText(`/forever/guide/classes/${path}`); } catch (e) { res.skipped.push({ id: old.id, reason: "download failed: " + e.message }); continue; }
    const r = buildSpec(old, extractGuide(html));
    if (r.skip) res.skipped.push({ id: old.id, reason: r.skip });
    else if (r.changed) res.changed.push({ id: old.id, changes: r.changes, kept: r.kept, spec: r.spec });
    else res.unchanged.push(old.id);
    if (opts.pause) await new Promise(r => setTimeout(r, opts.pause));
  }
  return res;
}

// ---------- helpers for running refresh() from a browser tab ----------

// Starts a refresh in the background (browser tools give up after about 45 seconds, and 28 guides take about a minute)
// and returns a job to poll: job.state is "running", "done" or "failed"; job.result is refresh()'s answer once done.
export function startRefresh(current, opts = {}) {
  const job = { state: "running", done: 0, total: current.specs.length, result: null, error: null };
  const get = u => fetch(u, { credentials: "include" }).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); });
  (async () => {
    const acc = { changed: [], unchanged: [], skipped: [] };
    for (const s of current.specs) {
      const r = await refresh(get, current, { only: [s.id] });
      for (const k of Object.keys(acc)) acc[k].push(...r[k]);
      job.done++; await new Promise(r => setTimeout(r, opts.pause === undefined ? 250 : opts.pause));
    }
    job.result = acc; job.state = "done";
  })().catch(e => { job.error = String(e); job.state = "failed"; });
  return job;
}

// A short plain-text account of a refresh() result, for commit messages and reports.
export function summarize(res) {
  const lines = [`${res.changed.length} spec(s) changed, ${res.unchanged.length} unchanged, ${res.skipped.length} skipped.`];
  for (const c of res.changed) lines.push(`${c.id}: ${c.changes.length ? c.changes.join("; ") : "wording only (no BiS item changed)"}${c.kept.length ? ` [kept as before: ${c.kept.join(", ")}]` : ""}`);
  for (const k of res.skipped) lines.push(`SKIPPED ${k.id}: ${k.reason}`);
  return lines.join("\n");
}

// Saves refresh()'s answer as dirty-socks-bis-patch-<date>-<time>.json in the browser's Downloads folder (works in Chrome; the in-app browser ignores downloads)
// and returns {name, size}. The time stamp keeps the name unique, so the caller can pick up exactly that one file.
export function download(res) {
  const d = new Date(), p = n => String(n).padStart(2, "0");
  const name = `dirty-socks-bis-patch-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.json`;
  const blob = new Blob([JSON.stringify({ generated: d.toISOString(), ...res })], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); return { name, size: blob.size };
}

// ---------- merging into data/bis.json, and checking it ----------

export function applyPatch(bis, patch, today) {
  const byId = new Map(patch.map(s => [s.id, s]));
  bis.specs = bis.specs.map(s => byId.get(s.id) || s);
  bis.updated = today;
  return bis;
}

// What changed in one spec, slot by slot, for the /bis-updates page. kinds: "bis" (a different BiS item), "alt-add", "alt-remove",
// "enchant" and "where" (same BiS item, new place to get it). Only the item name counts for alternatives, not the wording of where it drops.
const altKey = a => norm(String(a).split(/ \/ | \(/)[0]);
export function diffSpec(old, next) {
  const out = [], was = new Map(old.items.map(i => [i.slot, i]));
  for (const n of next.items) {
    const o = was.get(n.slot); if (!o) continue;
    if (norm(o.item) !== norm(n.item)) out.push({ slot: n.slot, kind: "bis", from: o.item, fromId: o.id, to: n.item, toId: n.id });
    else if ((o.where || "") !== (n.where || "")) out.push({ slot: n.slot, kind: "where", item: n.item, id: n.id, from: o.where || "", to: n.where || "" });
    if ((o.enchant || null) !== (n.enchant || null)) out.push({ slot: n.slot, kind: "enchant", from: o.enchant || null, ...(o.enchant && o.enchantRef ? { fromRef: o.enchantRef } : {}), to: n.enchant || null, ...(n.enchant && n.enchantRef ? { toRef: n.enchantRef } : {}) });
    const before = new Set(o.alts.map(altKey)), after = new Set(n.alts.map(altKey));
    for (const a of n.alts) if (!before.has(altKey(a))) out.push({ slot: n.slot, kind: "alt-add", to: a });
    for (const a of o.alts) if (!after.has(altKey(a))) out.push({ slot: n.slot, kind: "alt-remove", from: a });
  }
  return out;
}

// Adds this week's real changes to the log behind /bis-updates (data/bis-changes.json: newest first, one entry per date; running it
// again on the same date replaces that day's entry). Specs whose only change is wording are left out.
export function logChanges(oldBis, newSpecs, log, today) {
  const specs = [];
  for (const n of newSpecs) {
    const o = oldBis.specs.find(s => s.id === n.id); if (!o) continue;
    const changes = diffSpec(o, n);
    if (changes.length) specs.push({ id: n.id, label: n.label, cls: n.cls, changes });
  }
  const weeks = (log && log.weeks || []).filter(w => w.date !== today);
  if (specs.length) weeks.unshift({ date: today, specs });
  weeks.sort((a, b) => b.date.localeCompare(a.date));
  return { weeks };
}

export function check(bis) {
  const bad = [];
  for (const s of bis.specs) {
    const slots = new Set();
    for (const it of s.items) {
      if (slots.has(it.slot)) bad.push(`${s.id}: ${it.slot} appears twice`); slots.add(it.slot);
      if (!it.item || /^(item|npc|quest|spell) \d+$/.test(it.item)) bad.push(`${s.id}/${it.slot}: unresolved item name "${it.item}"`);
      if ([it.item, it.where, it.enchant, ...(it.alts || [])].some(x => typeof x === "string" && /[\[\]]/.test(x))) bad.push(`${s.id}/${it.slot}: leftover markup`);
      if (it.enchantRef !== undefined && (!it.enchant || !/^(spell|item)=\d+$/.test(it.enchantRef))) bad.push(`${s.id}/${it.slot}: bad enchant link "${it.enchantRef}"`);
      if (!Array.isArray(it.alts)) bad.push(`${s.id}/${it.slot}: alts is not a list`);
      for (const a of it.alts || []) if (/ \(.*\(/.test(a)) bad.push(`${s.id}/${it.slot}: nested brackets in "${a}"`);
    }
    if (s.items.length < 14) bad.push(`${s.id}: only ${s.items.length} slots`);
  }
  return bad;
}

// ---------- command line ----------

const isCli = typeof process !== "undefined" && process.argv && process.argv[1] && import.meta.url === (await import("node:url")).pathToFileURL(process.argv[1]).href;
if (isCli) {
  const { readFileSync, writeFileSync, existsSync } = await import("node:fs");
  const [cmd, file] = process.argv.slice(2), path = "data/bis.json";
  const bis = JSON.parse(readFileSync(path, "utf8"));
  if (cmd === "apply") {
    const patch = JSON.parse(readFileSync(file, "utf8")), specs = Array.isArray(patch) ? patch : patch.changed.map(c => c.spec);
    const today = new Date().toISOString().slice(0, 10), before = structuredClone(bis);
    const out = applyPatch(bis, specs, today);
    const bad = check(out); if (bad.length) { console.error("Not saved. Problems:\n" + bad.join("\n")); process.exit(1); }
    writeFileSync(path, JSON.stringify(out, null, 1));   // same layout as the file already has: one-space indent, no final newline
    const logPath = "data/bis-changes.json", log = existsSync(logPath) ? JSON.parse(readFileSync(logPath, "utf8")) : { weeks: [] };
    writeFileSync(logPath, JSON.stringify(logChanges(before, specs, log, today), null, 1));   // the list behind /bis-updates
     console.log(`Updated ${specs.length} spec(s) in ${path}.`);
  } else if (cmd === "check") {
    const bad = check(bis); console.log(bad.length ? bad.join("\n") : "data/bis.json looks fine."); process.exit(bad.length ? 1 : 0);
  } else console.log("Usage: node scripts/wowhead-bis.mjs apply <patch.json> | check");
}
