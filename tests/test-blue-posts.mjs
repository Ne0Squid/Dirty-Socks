// node tests/test-blue-posts.mjs
import fs from "node:fs";
import { markClasses, classSlug, safeHtml, postsOf, plain, decode, kindOf, dayOf, outline, entryOf, buildFeed, pullLive, CATEGORY } from "../scripts/blue-posts.mjs";

let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) pass++; else { fail++; console.log("FAIL:", m, extra === undefined ? "" : "-> " + extra); } };

const sample = JSON.parse(fs.readFileSync(new URL("../data/blue-posts-sample.json", import.meta.url), "utf8"));

// reading the JSON, whatever the wrapper
ok(postsOf([{ id: 1 }]).length === 1 && postsOf({ posts: [{ id: 1 }, { id: 2 }] }).length === 2 && postsOf({ latest_posts: [{ id: 1 }] }).length === 1 && postsOf({ post_stream: { posts: [{ id: 1 }] } }).length === 1, "postsOf accepts an array, {posts}, {latest_posts} and a topic's post_stream");
ok(postsOf(null).length === 0 && postsOf("x").length === 0 && postsOf({}).length === 0, "postsOf gives [] for anything else");

// text helpers
ok(decode("Rogue&#39;s &amp; Mage&rsquo;s &#x2013; ok &bogus;") === "Rogue's & Mage’s – ok &bogus;", "decode handles named, numeric and hex entities and leaves unknown ones", decode("Rogue&#39;s &amp; Mage&rsquo;s &#x2013; ok &bogus;"));
ok(plain("<p>One <b>two</b></p><ul><li>a&nbsp;b</li><li>c<br>d</li></ul>") === "One two\na b\nc\nd", "plain makes one line per paragraph / bullet", JSON.stringify(plain("<p>One <b>two</b></p><ul><li>a&nbsp;b</li><li>c<br>d</li></ul>")));
ok(kindOf("WoW: Forever Hotfixes - November 25, 2026") === "hotfix" && kindOf("Known Issues - WoW Forever - Updated Nov. 5") === "known-issues" && kindOf("Patch Notes 1.60") === "notes" && kindOf("Stuck in Dungeon") === "other" && kindOf("WoW Forever Bug Report Forum Guidelines") === "other", "kindOf sorts topic titles");
ok(dayOf("November 9, 2026") === "2026-11-09T12:00:00+00:00" && dayOf("  December 1st, 2026 ") === "2026-12-01T12:00:00+00:00" && dayOf("Classes") === null && dayOf("November 40, 2026") === null && dayOf("Classes November 9, 2026") === null, "dayOf reads a date line and nothing else");

// the outline of a post
const html = '<p><strong>November 9, 2026</strong></p><p><strong>Classes</strong></p><ul><li><strong>Druid</strong><ul><li>Fixed one thing about a druid.</li><li><em>Developer note: why.</em></li></ul></li><li>Fixed a thing for all classes.</li></ul><h3>Dungeons</h3><ul><li>Fixed a dungeon thing.</li></ul><p><strong>Empty section</strong></p><p>Some words. </p>';
const o = outline(html);
ok(o.day === "2026-11-09T12:00:00+00:00", "the date line is read as the post's day and is not a section", o.day);
ok(o.sections.map(s => `${s.name}:${s.changes}`).join() === "Classes:2,Dungeons:1", "sections count only leaf bullets, skip developer notes and drop empty sections", JSON.stringify(o.sections));
ok(o.changes === 3 && o.bullets.length === 3 && o.bullets[0].startsWith("Fixed one thing"), "totals and highlights", JSON.stringify(o));
ok(outline("").sections.length === 0 && outline(null).day === null, "an empty post has no outline");
ok(outline("<p><strong>Classes.</strong></p><ul><li>Some long line that ends a sentence.</li></ul>").sections.length === 0, "a bold sentence ending in a full stop is not a heading");

// cleaning post HTML
ok(safeHtml('<p><strong>Hi</strong> <em>there</em></p><ul><li>a</li></ul>') === '<p><strong>Hi</strong> <em>there</em></p><ul><li>a</li></ul>', "plain formatting is kept");
ok(safeHtml('<p class="x" onclick="evil()" style="color:red">t</p>') === '<p>t</p>', "attributes are dropped");
ok(safeHtml('a<script>alert(1)</script>b<style>p{}</style>c<iframe src="https://x"></iframe>d') === 'abcd', "scripts, styles and frames are removed with their contents", safeHtml('a<script>alert(1)</script>b<style>p{}</style>c<iframe src="https://x"></iframe>d'));
ok(safeHtml('<img src=x onerror=alert(1)>x<svg onload=alert(1)><circle/></svg>y') === 'xy', "pictures and svg are removed");
ok(safeHtml('<a href="https://www.wowhead.com/item=1" onclick="x()">w</a>') === '<a href="https://www.wowhead.com/item=1" target="_blank" rel="noopener noreferrer">w</a>', "an https link keeps its address and opens safely");
ok(safeHtml('<a href="javascript:alert(1)">j</a><a href="http://x.example">h</a><a href=\'https://a"b\'>q</a>') === '<a>j</a><a>h</a><a>q</a>', "other kinds of link are made plain", safeHtml('<a href="javascript:alert(1)">j</a><a href="http://x.example">h</a><a href=\'https://a"b\'>q</a>'));
ok(!/<(?!\/?(p|b|strong|a)\b)/.test(safeHtml('1 < 2 <p>x</p> <3 <div>d</div>')) && safeHtml('1 < 2').includes("&lt;"), "a stray < is escaped");
ok(safeHtml(null) === "", "nothing in, nothing out");

// before the full text is loaded: the excerpt gives the day
const early = entryOf({ id: 7, topic_title: "WoW: Forever Hotfixes - November 25, 2026", topic_id: 1, topic_slug: "h", post_number: 9, created_at: "2026-11-21T00:18:00.000Z", username: "K", excerpt: "November 20, 2026 \nClasses \n\nDruid\n\nA thing\n" });
ok(early.date === "2026-11-20T12:00:00+00:00" && early.title === "Hotfix, November 20, 2026" && /posted at 00:18 UTC\.$/.test(early.summary), "the excerpt's date line gives the day before the full text loads", early.title + " | " + early.summary);

// class colouring
ok(markClasses('<ul><li><strong>Druid</strong><ul><li>x</li></ul></li><li><strong>Death Knight</strong>y</li><li><strong>Balance</strong>z</li></ul>') === '<ul><li class="cls cls-druid"><strong>Druid</strong><ul><li>x</li></ul></li><li class="cls cls-death-knight"><strong>Death Knight</strong>y</li><li><strong>Balance</strong>z</li></ul>', "class blocks are marked, spec names and others are not");
ok(classSlug("Death Knight") === "death-knight", "class slug");
const oc = outline(html + '<p><strong>Dungeons</strong></p><ul><li><strong>Druid</strong><ul><li>again</li></ul></li><li><strong>Mage</strong><ul><li>m</li></ul></li></ul>');
ok(oc.classes.join() === "Druid,Mage", "the classes with changes are listed once each", oc.classes.join());

// one entry
const posts = postsOf(sample), byId = id => posts.find(p => p.id === id);
const e = entryOf(byId(90000011));
ok(entryOf(byId(90000011)).classes.join() === "Druid,Warrior", "an entry knows its classes", entryOf(byId(90000011)).classes.join());

ok(e.id === "blue-90000011" && e.kind === "hotfix" && e.title === "Hotfix, November 30, 2026", "a hotfix entry is titled from the date line in the post, not from the (renamed) topic title", e.title);
ok(e.date === "2026-11-30T12:00:00+00:00" && e.posted === "2026-11-30T22:04:51.000Z", "date from the post, posted time kept", e.date);
ok(/posted at 22:04 UTC: 6 changes in Classes \(3\), Dungeons \(2\), Items \(1\)\./.test(e.summary), "summary lists the sections with counts", e.summary);
ok(e.link === "https://us.forums.blizzard.com/en/wow/t/sample-wow-forever-hotfixes/9000001/5", "link goes to that post in the topic", e.link);
ok(entryOf(byId(90000008)).link.endsWith("/sample-known-issues/9000002") && entryOf(byId(90000008)).title.startsWith("SAMPLE Known Issues"), "a first post links to the topic and keeps the topic title");
const noDate = entryOf({ id: 5, topic_title: "Hotfixes", topic_id: 1, topic_slug: "h", post_number: 2, created_at: "2026-12-02T01:00:00.000Z", cooked: "<p>Just words, no bullets.</p>" });
ok(noDate.date === "2026-12-02T12:00:00+00:00" && noDate.summary === "Just words, no bullets.", "without a date line the post time is used, and the summary falls back to the text", noDate.date + " | " + noDate.summary);
ok(entryOf({ id: 6, topic_title: "Hotfixes", topic_id: 1, cooked: "<p>" + "word ".repeat(100) + "</p>" }).summary.length <= 240, "long fallback summaries are cut");

// the whole feed
const f = buildFeed(sample, { now: new Date("2026-12-02T00:00:00Z") });
ok(f.total === 7 && f.inCategory === 5, "counts every post, and those in the category", `${f.total}/${f.inCategory}`);
ok(f.entries.map(x => x.id).join() === "blue-90000012,blue-90000011,blue-90000008", "keeps hotfix and known-issues posts from the category, newest first, with the duplicate removed", f.entries.map(x => x.id).join());
ok(f.skipped.some(s => /category 199/.test(s.reason)) && f.skipped.some(s => /not a hotfix/.test(s.reason) && /Guidelines/.test(s.title)) && f.skipped.some(s => /Garrote #4/.test(s.title)), "says why each other post was skipped", JSON.stringify(f.skipped));
ok(f.category.id === CATEGORY.id && f.generated === "2026-12-02T00:00:00.000Z", "feed header");
ok(buildFeed(sample, { category: null }).entries.length === 4, "category: null keeps the category-199 hotfix post too");
ok(buildFeed(sample, { kinds: ["hotfix"] }).entries.length === 2, "kinds can be narrowed to hotfixes");
ok(buildFeed([{ id: 1, category_id: "352", topic_title: "Hotfixes", cooked: "" }]).entries.length === 1, "a category id sent as text still matches");
ok(buildFeed("garbage").entries.length === 0, "garbage in, empty feed out");

// pulling pages
const urls = [], pageA = [{ id: 3, created_at: "2026-12-01T00:00:00Z" }, { id: 2, created_at: "2026-11-30T00:00:00Z" }], pageB = [{ id: 2, created_at: "2026-11-30T00:00:00Z" }, { id: 1, created_at: "2026-11-29T00:00:00Z" }];
const got = await pullLive(async u => { urls.push(u); return urls.length === 1 ? { posts: pageA } : urls.length === 2 ? pageB : []; }, { pages: 5 });
ok(got.map(x => x.id).sort().join() === "1,2,3", "pulls pages until one brings nothing new, without duplicates", got.map(x => x.id).join());
ok(urls[0].endsWith("/posts.json?category_id=352") && urls[1].includes("category_id=352") && urls[1].includes("before=2026-11-30T00%3A00%3A00Z"), "asks for the category, then for posts before the oldest one seen", urls.join(" | "));
ok(urls.length === 3, "stops when a page is empty", String(urls.length));
let n = 0; await pullLive(async () => { n++; return [{ id: n, created_at: `2026-11-${10 + n}T00:00:00Z` }]; }, { pages: 2 });
ok(n === 2, "never goes past the page limit", String(n));

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
