// Run: node tests/test-wowhead-bis.mjs   (checks scripts/wowhead-bis.mjs reads Wowhead BiS guides and builds the lists correctly)
import { summarize, extractGuide, describeSource, parseSections, parseEnchants, parseEnchantRefs, buildSpec, refresh, applyPatch, check, diffSpec, logChanges, GUIDES } from "../scripts/wowhead-bis.mjs";
let pass = 0, fail = 0;
const ok = (c, name, extra = "") => { c ? pass++ : fail++; console.log(`${c ? "  ok  " : " FAIL "} ${name}${c ? "" : "  " + extra}`); };

// A tiny stand-in for a Wowhead guide page: the guide is one JSON string of markup, names come from WH.Gatherer.addData() blocks.
const row = (rank, item, src) => `[tr][td]${rank}[/td][td]${item}[/td][td]${src}[/td][/tr]`;
const table = rows => `[center][table class=grid width=70%]\n[tr]\n[td background=c11 width=10%][b]Rank[/b][/td]\n[td background=c11][b]Item[/b][/td]\n[td background=c11][b]Source[/b][/td]\n[/tr]\n${rows.join("\n")}\n[/table][/center]`;
const sec = (title, rows) => `[h3 toc="${title}"]Best in Slot ${title}[/h3]\n\nSome advice.\n\n[pad]\n${table(rows)}\n\n`;
const md = [
  "[center][wrapper]intro[/wrapper][/center]\n",
  sec("Head", [row("BiS", "[item=1]", "[npc=10] ([zone=20])"), row("Great", "[item=2]", "[spell=900] ([skill=165]): [item=7] x20, [item=8] x4"), row("Good", "[item=3]", "[quest=30] ([zone=21])"), row("Option", "[item=4]", "Drop"), row("Option", "[item=5]", "[npc=11]"), row("Option", "[item=6]", "[npc=11]")]),
  sec("Neck", [row("BiS", "[item=11]", "npc=10] ([zone=20])")]),   // the missing "[" is a real typo on Wowhead
  sec("Chest", [row("BiS", "[item=12]", "[item=13]\nVendor: [money=250000]")]),
  sec("Legs", [row("BiS", "[item=14]", "[npc=12] ([zone=20])\nBlack Market"), row("BiS", "[item=15]", "[faction=40]: Requires Exalted, [money=526315]")]),
  sec("Feet", [row("BiS", "[item=16]", "[npc=10] ([zone=20]): [money currency=50,75]")]),
  sec("Rings", [row("BiS", "[item=21]", "[npc=10]"), row("BiS", "[item=22]", "[npc=11]"), row("Great", "[item=23]", "[quest=30]"), row("Good", "[item=21]", "[npc=10]")]),
  sec("Waist", [row("BiS", "[item=41]", "-"), row("Great", "[item=42]", "[item=42]")]),
  sec("Wands", [row("BiS", "[item=31]\n[item=32]", "[npc=10]")]),
  "[h3 toc=\"Enchants\"]Enchants[/h3]\n[table class=grid]\n[tr=header background=c11][td]Slot[/td][td]Enchant[/td][td]Source[/td][/tr]\n[tr][td]Head[/td][td][item=60][/td][td][quest=30][/td][/tr]\n[tr][td]Wrists[/td][td][spell=61][/td][td][spell=61] ([skill=333])[/td][/tr]\n[/table]\n",
].join("\n");
const names = { 1: { 10: "Ramstein the Gorger", 11: "Shade of Hakkar", 12: "Baron Rivendare" }, 3: { 41: "Belt A", 42: "Belt B", 1: "Living Crown", 2: "Hide of the Wild", 3: "Bad Hat", 4: "Old Hat", 5: "Fine Hat", 6: "Extra Hat", 11: "Necklace A", 12: "Chest A", 13: "Token of Chest", 14: "Skirt A", 15: "Skirt B", 16: "Boots A", 21: "Ring A", 22: "Ring B", 23: "Ring C", 31: "Wand A", 32: "Wand B", 60: "Lesser Arcanum", 7: "Mithril Bar", 8: "Thorium Bar" }, 5: { 30: "Deadliest Catch" }, 6: { 61: "Enchant Bracer - Spellpower", 900: "Pattern" }, 7: { 20: "Stratholme", 21: "Azshara" }, 8: { 40: "Stormpike Guard" }, 15: { 165: "Leatherworking", 333: "Enchanting" }, 17: { 50: "Tarnished Undermine Real" } };
const gatherer = Object.entries(names).map(([t, o]) => `WH.Gatherer.addData(${t}, 16, ${JSON.stringify(Object.fromEntries(Object.entries(o).map(([id, n]) => [id, { name_enus: n, model: 5 }])))});`).join("\n");
const html = `<html><head><title>Fake Guide - Wowhead</title></head><body><span class="guide-content-byline-changed">Updated: <span class="date-tip" title="1 hr ago">\n 2026/11/30 </span></span>\n<script>\n${gatherer}\nWH.markup.printHtml(${JSON.stringify(md.replace(/\n/g, "\r\n"))}, "guide-body", {});</script></body></html>`;

const g = extractGuide(html);
ok(g.md && g.md.includes('[h3 toc="Head"]') && !g.md.includes("\r"), "finds the guide text inside the page and tidies line endings");
ok(g.names[1][10] === "Ramstein the Gorger" && g.names[17][50] === "Tarnished Undermine Real", "reads the names of items, NPCs, zones and currencies from the page");
ok(g.updated === "2026-11-30" && g.title === "Fake Guide - Wowhead", "reads the guide's updated date and title", JSON.stringify([g.updated, g.title]));
ok(extractGuide("<html>nothing here</html>").md === null, "a page with no guide gives no text");

const N = g.names;
ok(describeSource("[npc=10] ([zone=20])", N) === "Ramstein the Gorger, Stratholme", "boss sources read 'Boss, Zone'", describeSource("[npc=10] ([zone=20])", N));
ok(describeSource("[spell=900] ([skill=165]): [item=7] x20, [item=8] x4", N) === "Leatherworking (crafted)", "crafted items say the profession and drop the materials list", describeSource("[spell=900] ([skill=165]): [item=7] x20", N));
ok(describeSource("[item=13]\nVendor: [money=250000]", N) === "Token of Chest; Vendor: 25g", "vendor prices are written in gold", describeSource("[item=13]\nVendor: [money=250000]", N));
ok(describeSource("[faction=40]: Requires Exalted, [money=526315]", N) === "Stormpike Guard: Requires Exalted, 52g 63s 15c", "reputation sources keep the standing and cost", describeSource("[faction=40]: Requires Exalted, [money=526315]", N));
ok(describeSource("[npc=10] ([zone=20]): [money currency=50,75]", N) === "Ramstein the Gorger, Stratholme: 75 Tarnished Undermine Real", "currency prices name the currency", describeSource("[npc=10] ([zone=20]): [money currency=50,75]", N));
ok(describeSource("npc=10] ([zone=20])", N) === "Ramstein the Gorger, Stratholme", "a missing opening bracket on Wowhead still reads", describeSource("npc=10] ([zone=20])", N));
ok(describeSource("[spell=900]", N) === "Crafted" && describeSource("Drop", N) === "Drop", "plain words and a lone recipe are handled");

const secs = parseSections(g.md);
ok(secs.map(s => s.title).join() === "Head,Neck,Chest,Legs,Feet,Rings,Waist,Wands,Enchants", "finds every per-slot section", secs.map(s => s.title).join());
ok(secs[0].rows.length === 6 && secs[0].rows[0].rank === "BiS", "reads each ranked row and skips the header row");
ok(parseEnchants(g.md, N).Head === "Lesser Arcanum" && parseEnchants(g.md, N).Wrist === "Enchant Bracer - Spellpower", "reads the enchant table, calling 'Wrists' by our slot name", JSON.stringify(parseEnchants(g.md, N)));

const slot = (s, item, extra = {}) => ({ slot: s, item, where: "old " + s, enchant: null, alts: [], ...extra });
const old = {
  id: "t-spec", label: "Test", cls: "Mage", role: "DPS", specs: ["Test"], source: "ConquestCapped", enchants: false,
  items: [slot("Head", "Old Hat", { where: "Old Hat's own wording" }), slot("Neck", "Necklace A"), slot("Chest", "Chest X"), slot("Waist", "Belt Z"), slot("Legs", "Skirt A"), slot("Feet", "Boots A"), slot("Ring 1", "Ring A"), slot("Ring 2", "Ring B"), slot("Wand", "Wand Z"), slot("Shield", "Kept Shield")],
};
const r = buildSpec(old, g);
const by = s => r.spec.items.find(i => i.slot === s);
ok(!r.skip && r.spec.items.map(i => i.slot).join() === old.items.map(i => i.slot).join(), "keeps the page's own slots, in order", r.skip);
ok(by("Head").item === "Living Crown" && by("Head").id === 1, "BiS item and its id come from the guide");
ok(by("Head").where === "Ramstein the Gorger, Stratholme", "a new item gets a freshly written 'where'");
ok(by("Head").alts[0] === "Hide of the Wild (Leatherworking crafted)" && by("Head").alts[1] === "Bad Hat (Deadliest Catch, Azshara)", "the next best items become alternatives, in order", by("Head").alts.join("|"));
ok(by("Head").alts.length === 3 && by("Head").alts.every(a => !/\(.*\(/.test(a)), "at most three alternatives, with no brackets inside brackets", by("Head").alts.join("|"));
ok(by("Head").alts.some(a => a.startsWith("Old Hat (Old Hat's own wording)")), "an item already on the page keeps its existing wording", by("Head").alts.join("|"));
ok(by("Neck").item === "Necklace A", "an unchanged item stays");
ok(by("Neck").where === "old Neck", "...and keeps its wording", by("Neck").where);
ok(by("Legs").item === "Skirt A" && by("Legs").alts[0].startsWith("Skirt B ("), "a second BiS row becomes the first alternative", JSON.stringify(by("Legs")));
ok(by("Ring 1").item === "Ring A" && by("Ring 2").item === "Ring B" && by("Ring 1").alts[0].startsWith("Ring C") && by("Ring 1").alts.length === 1 && by("Ring 2").alts[0] === by("Ring 1").alts[0], "rings take the top two picks and share the rest, without repeating a pick", JSON.stringify([by("Ring 1"), by("Ring 2")]));
ok(by("Wand").item === "Wand A / Wand B" && !by("Wand").id, "two items in one row read 'A / B'", by("Wand").item);
for (const cell of ["[item=31][item=32]", "[item=31]or[item=32]", "[item=31] or [item=32]", "[item=31]/[item=32]", "[img src=a.png border=0] [item=31]\n[img src=b.png border=0] [item=32]", "[img src=a.png] [item=31] / [img src=b.png] [item=32]", "[img src=a.png] [item=31] or [img src=b.png] [item=32]", "[item=31][br]or[br][item=32]", "[item=31][br][item=32]", "[item=31][br]/[br][item=32]"]) {
  const x = buildSpec(old, { ...g, md: g.md.replace("[item=31]\n[item=32]", cell) });
  const w = x.spec && x.spec.items.find(i => i.slot === "Wand");
  ok(w && w.item === "Wand A / Wand B", `a cell written ${cell} reads 'Wand A / Wand B'`, w && w.item);
}
ok(by("Waist").where === "Source not listed on Wowhead" && by("Waist").alts.join() === "Belt B", "an empty or pointless source cell says so instead of repeating '-' or the item's own name", JSON.stringify(by("Waist")));
ok(by("Shield").item === "Kept Shield" && r.kept.join() === "Shield", "a slot the guide has no section for keeps its old row and is reported");
ok(by("Head").enchant === "Lesser Arcanum" && by("Neck").enchant === null && r.spec.enchants === false, "enchants fill in where the guide has them (the list only shows the column once it has five)");
ok(r.changes.includes("Head: Old Hat -> Living Crown") && r.changes.includes("Wand: Wand Z -> Wand A / Wand B") && !r.changes.some(c => c.startsWith("Neck")), "reports exactly what changed", r.changes.join(" ; "));
ok(/^Wowhead WoW: Forever Test Mage BiS guide \(updated 2026\/11\/30\)$/.test(r.spec.source), "the list says where it came from and how fresh it is", r.spec.source);
ok(old.items[0].item === "Old Hat" && old.source === "ConquestCapped", "the existing list is never modified in place");

const again = buildSpec(r.spec, g);
ok(again.changed === false && again.changes.length === 0, "reading the same guide twice changes nothing");
ok(buildSpec(old, extractGuide("<html></html>")).skip && buildSpec(old, extractGuide(html.replace(/\[h3 toc=\\"Legs\\"\]/, '[h3 toc=\\"Other\\"]'))).skip, "a guide with a different layout is skipped, not guessed at");
const few = { ...old, items: [...old.items, ...["A", "B", "C", "D", "E", "F", "G"].map(x => slot("Extra" + x, "x"))] };
ok(/only \d+ of 17 slots/.test(buildSpec(few, g).skip || ""), "a guide that covers too few of the page's slots is skipped", buildSpec(few, g).skip);

const res = await refresh(async u => { if (u.includes("bad")) throw new Error("boom"); return html; }, { specs: [{ ...old, id: "resto-druid" }, { ...old, id: "fury-warrior" }, { ...old, id: "nope" }] }, { only: ["resto-druid", "fury-warrior", "nope"] });
ok(res.changed.length === 2 && res.skipped.length === 1 && res.skipped[0].id === "nope", "refresh sorts specs into changed / skipped", JSON.stringify(res.skipped));
ok(Object.keys(GUIDES).length === 28 && GUIDES["feral-cat-druid"].endsWith("bis-gear-dps") && GUIDES["feral-tank-druid"].endsWith("bis-gear-tank"), "all 28 specs have a guide, with Feral's two odd URLs");

const sum = summarize({ changed: [{ id: "a-b", changes: ["Head: X -> Y"], kept: ["Shield"] }, { id: "c-d", changes: [], kept: [] }], unchanged: ["e"], skipped: [{ id: "f", reason: "layout not recognised" }] });
ok(/2 spec\(s\) changed, 1 unchanged, 1 skipped/.test(sum) && sum.includes("a-b: Head: X -> Y [kept as before: Shield]") && sum.includes("c-d: wording only") && sum.includes("SKIPPED f: layout not recognised"), "the summary lists changes, kept rows and skipped specs", sum);

const bis = { updated: "2026-01-01", specs: [old, { ...old, id: "other" }] };
const patched = applyPatch(structuredClone(bis), [r.spec], "2026-12-02");
ok(patched.updated === "2026-12-02" && patched.specs[0].items[0].item === "Living Crown" && patched.specs[1].source === "ConquestCapped", "applying a patch swaps only that spec and stamps the date");
ok(check({ specs: [{ id: "x", items: [{ slot: "Head", item: "A [item=1]", where: "", enchant: null, alts: [] }] }] }).some(p => /leftover markup/.test(p)), "the check catches leftover Wowhead markup");
ok(check({ specs: [{ id: "x", items: [{ slot: "Head", item: "item 123", where: "", enchant: null, alts: [] }] }] }).some(p => /unresolved/.test(p)), "the check catches a name that never resolved");
ok(check({ specs: [{ id: "x", items: [{ slot: "Head", item: "A", where: "", enchant: null, alts: ["B (c (d))"] }] }] }).some(p => /nested/.test(p)), "the check catches brackets inside brackets");

const A = { id: "x", label: "L", cls: "C", items: [{ slot: "Head", item: "Old Hat", id: 1, where: "Boss", enchant: "E1", alts: ["Cap (Boss A)", "Hood (Boss B)"] }, { slot: "Back", item: "Cloak", id: 2, where: "Boss", enchant: null, alts: [] }] };
const B = { ...A, items: [{ slot: "Head", item: "New Hat", id: 3, where: "Boss", enchant: "E2", alts: ["Cap (Boss A, renamed source)", "Crown (Boss C)"] }, { slot: "Back", item: "Cloak", id: 2, where: "Vendor", enchant: null, alts: [] }] };
const dk = diffSpec(A, B).map(c => c.slot + ":" + c.kind).sort().join(",");
ok(dk === "Back:where,Head:alt-add,Head:alt-remove,Head:bis,Head:enchant", "diffSpec finds swapped items, enchants, added and removed alternatives, new sources (and ignores reworded alt sources)", dk);
ok(diffSpec(A, A).length === 0 && diffSpec(A, { ...A, source: "new" }).length === 0, "diffSpec sees nothing in an unchanged spec");
const L1 = logChanges({ specs: [A] }, [B], { weeks: [{ date: "2026-11-25", specs: [] }] }, "2026-12-02");
const L2 = logChanges({ specs: [A] }, [B], L1, "2026-12-02");
ok(L1.weeks.length === 2 && L1.weeks[0].date === "2026-12-02" && L2.weeks.length === 2, "logChanges puts the newest week first and replaces a repeat run on the same date");
ok(logChanges({ specs: [A] }, [{ ...A, source: "x" }], { weeks: [] }, "2026-12-09").weeks.length === 0, "a wording-only refresh adds nothing to the log");

// Enchant links, for Wowhead's tooltips on the enchant column and on /bis-updates.
ok(JSON.stringify(parseEnchantRefs(g.md)) === '{"Head":"item=60","Wrist":"spell=61"}', "reads each enchant's Wowhead link, by our slot name", JSON.stringify(parseEnchantRefs(g.md)));
ok(by("Head").enchantRef === "item=60" && by("Neck").enchantRef === undefined, "the enchant's link comes with it, and a slot with no enchant gets none", JSON.stringify([by("Head"), by("Neck")]));
const keptRef = buildSpec({ ...old, items: old.items.map(i => i.slot === "Shield" ? { ...i, enchant: "Shield Spike", enchantRef: "spell=7" } : i) }, g).spec.items.find(i => i.slot === "Shield");
ok(keptRef.enchantRef === "spell=7", "a slot the guide doesn't cover keeps its enchant link", JSON.stringify(keptRef));
const ed = diffSpec({ ...A, items: [{ ...A.items[0], enchantRef: "spell=1" }, A.items[1]] }, { ...B, items: [{ ...B.items[0], enchantRef: "item=2" }, B.items[1]] }).find(c => c.kind === "enchant");
ok(ed.fromRef === "spell=1" && ed.toRef === "item=2", "the change log keeps both enchant links", JSON.stringify(ed));
ok(check({ specs: [{ id: "x", items: [{ slot: "Head", item: "A", where: "", enchant: "E", enchantRef: "spell=abc", alts: [] }] }] }).some(p => /enchant link/.test(p)), "the check catches a broken enchant link");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
