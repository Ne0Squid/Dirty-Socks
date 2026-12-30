// Run: node tests/test-raid-kills.mjs   (checks scripts/raid-kills.mjs turns Warcraft Logs reports into the site's boss kills)
import vm from "node:vm";
import { loadRaids, bossIndex, matchBoss, firstKills, renderJs, fetchReports } from "../scripts/raid-kills.mjs";
let pass = 0, fail = 0;
const ok = (c, name, extra = "") => { c ? pass++ : fail++; console.log(`${c ? "  ok  " : " FAIL "} ${name}${c ? "" : "  " + extra}`); };

const raids = loadRaids();
const idx = bossIndex(raids);
ok(idx.length >= 20 && idx.some((b) => b.name === "Chillhowl" && b.raid === "The Barrow Deeps"), "reads the boss list from js/raids.js");
ok(matchBoss(idx, "Deepscar Matriarch")?.name === "Chillhowl", "the wiki name maps to the name the site shows");
ok(matchBoss(idx, "Bandalar, Summit Guardian")?.name === "Bandalar", "a title after a comma still matches");
ok(matchBoss(idx, "Del'lynar Songwood")?.name === "Del’lynar Songwood", "straight and curly apostrophes match");
ok(matchBoss(idx, "Ravus")?.name === "Ravus and Darlissa", "another name for the same encounter matches");
ok(matchBoss(idx, "Onyxia")?.name === "Onyxia", "Onyxia matches");
ok(matchBoss(idx, "Mystery Boss") === null && matchBoss(idx, "Bandit") === null, "unknown or short names do not match by accident");

const open = raids.open.getTime(), day = 86400000;
const reports = [
  { code: "AAA", startTime: open + 3 * day, fights: [{ name: "Deepscar Matriarch", kill: true, startTime: 600000 }, { name: "Khalith the Dreadspinner", kill: false, startTime: 900000 }, { name: "Mystery Boss", kill: true, startTime: 1 }] },
  { code: "BBB", startTime: open + 2 * day, fights: [{ name: "Chillhowl", kill: true, startTime: 1000 }, { name: "Bandalar, Summit Guardian", kill: true, startTime: 2000 }] },
  { code: "OLD", startTime: open - 30 * day, fights: [{ name: "Onyxia", kill: true, startTime: 0 }] },
];
const { kills, unknown } = firstKills(idx, reports, open - day);
ok(kills.Chillhowl?.at === open + 2 * day + 1000 && kills.Chillhowl.report === "BBB", "keeps the earliest kill, with fight time added to the report start", JSON.stringify(kills.Chillhowl));
ok(!kills["Khalith the Dreadspinner"], "wipes are not kills");
ok(kills.Bandalar?.raid === "Hyjal Summit", "records which raid the boss is in");
ok(!kills.Onyxia, "kills from before the raids opened are ignored");
ok(unknown.length === 1 && unknown[0] === "Mystery Boss", "kills we cannot place are listed so they can be added to the boss list");

// the generated file merges into DS_RAIDS.byHand, replacing a hand-ticked date
const box = { window: { DS_RAIDS: { byHand: { Chillhowl: 5, "Elder Tangleclaw": 7 } } } };
vm.runInNewContext(renderJs(kills, "test"), box);
ok(box.window.DS_RAIDS.byHand.Chillhowl === kills.Chillhowl.at, "a logged kill replaces the hand-ticked date");
ok(box.window.DS_RAIDS.byHand["Elder Tangleclaw"] === 7, "hand-ticked bosses with no log stay");
ok(box.window.DS_RAID_KILLS.Bandalar === kills.Bandalar.at, "kills are also exposed as DS_RAID_KILLS");
const empty = { window: {} }; vm.runInNewContext(renderJs({}, "test"), empty);
ok(empty.window.DS_RAID_KILLS && Object.keys(empty.window.DS_RAID_KILLS).length === 0, "an empty file loads without errors");

// fetching: finds the guild from the seed report, pages through its reports, adds extra reports
const calls = [];
const fakeFetch = async (url, init) => {
  const { query, variables } = JSON.parse(init.body); calls.push({ url, variables });
  const res = (data) => ({ ok: true, status: 200, text: async () => JSON.stringify({ data }) });
  if (query.includes("guild {")) return res({ reportData: { report: { guild: { id: 42, name: "Dirty Socks", server: { name: "Somewhere", region: { slug: "us" } } } } } });
  if (query.includes("reports(")) return variables.p === 1 ? res({ reportData: { reports: { has_more_pages: true, data: [reports[0]] } } }) : res({ reportData: { reports: { has_more_pages: false, data: [reports[1]] } } });
  if (query.includes("report(code")) return res({ reportData: { report: { code: variables.c, startTime: open, fights: [] } } });
};
const got = await fetchReports({ host: "https://forever.warcraftlogs.com", token: "t" }, { seedReport: "SEED", extraReports: ["XTRA", "AAA"], since: open }, fakeFetch);
ok(got.guildId === 42 && got.guild === "Dirty Socks (Somewhere, US)", "finds the guild from one report", got.guild);
ok(got.reports.map((r) => r.code).join() === "AAA,BBB,XTRA", "pages through the guild's reports and adds extra ones once", got.reports.map((r) => r.code).join());
ok(calls.every((c) => c.url === "https://forever.warcraftlogs.com/api/v2/client"), "asks the WoW Forever API");
const again = await fetchReports({ host: "h", token: "t" }, { guildId: 42, guild: "x" }, fakeFetch);
ok(again.guildId === 42 && !calls.slice(-3).some((c) => c.variables.c === "SEED"), "a known guild id skips the lookup");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
