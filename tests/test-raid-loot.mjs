// Run: node tests/test-raid-loot.mjs   (checks scripts/raid-loot.mjs merges wowtbc raid loot into the Dungeon Loot data correctly)
import { toItem, bossLoot, mergeRaid } from "../scripts/raid-loot.mjs";
let pass = 0, fail = 0;
const ok = (c, name, extra = "") => { c ? pass++ : fail++; console.log(`${c ? "  ok  " : " FAIL "} ${name}${c ? "" : "  " + extra}`); };

const gear = [
  { id: 1, name: "Winter Hide", slot: "waist", type: "leather" },
  { id: 2, name: "Wolf’s Fang", slot: "one-hand", type: "dagger" },
  { id: 3, name: "Corrupted Helm of the Warden", slot: "token", type: null },
  { id: 4, name: "Tossing Knife", slot: "thrown", type: "thrown" },
  { id: 5, name: "Brand New Boots", slot: "feet", type: "mail" },
  { id: 6, name: "Trash Ring", slot: "finger", type: null },
];
const pc = { gearData: gear, loot: [{ raid: "R", bosses: [{ name: "Chillhowl", items: [1, 2, 3, 4, 5] }, { name: "Trash", items: [6] }, { name: "Empty One", items: [] }] }] };
const loot = bossLoot(pc);
ok(loot.Chillhowl.length === 5 && loot.Trash[0].name === "Trash Ring" && loot["Empty One"].length === 0, "reads each boss's items from the page data");
ok(toItem(gear[0]).slot === "Waist" && toItem(gear[0]).kind === "Leather" && toItem(gear[0]).id === 1, "slot and type are written the way the page writes them");
ok(toItem(gear[2]).slot === "Head" && toItem(gear[2]).kind === "Tier token", "tier tokens get their slot from the name");
ok(toItem(gear[3]).slot === "Thrown" && toItem(gear[3]).kind === null, "thrown weapons have no type");

const entry = { bosses: [{ name: "Deepscar Matriarch", items: [{ item: "Winter Hide", slot: "Waist", kind: null, chance: null }, { item: "Wolf's Fang", slot: "One-hand", kind: "Dagger", chance: null }, { item: "Method Only Cloak", slot: "Back", kind: "Cloth", chance: null }] }, { name: "Empty One", items: [] }] };
const trash = [];
const log = mergeRaid(entry, trash, loot);
const items = entry.bosses[0].items;
ok(items[0].id === 1 && items[0].kind === "Leather", "adds the id and fills a missing type", JSON.stringify(items[0]));
ok(items[1].id === 2, "matches names despite curly apostrophes");
ok(items.find(i => i.item === "Method Only Cloak") && !items.find(i => i.item === "Method Only Cloak").id, "keeps items wowtbc does not list");
ok(items.some(i => i.item === "Brand New Boots" && i.id === 5 && i.kind === "Mail"), "adds items wowtbc has and we do not");
ok(trash.length === 1 && trash[0].id === 6, "raid trash is merged into the trash list");
ok(log.length > 0 && mergeRaid(entry, trash, loot).length === 0, "a second run changes nothing");
ok(entry.bosses[0].items.length === 6, "no duplicates after two runs");
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
