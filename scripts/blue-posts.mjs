// Reads Blizzard's "blue tracker" (every post by Blizzard staff on the WoW forums) and turns the WoW: Forever hotfix / patch-notes posts
// into patch-note entries for the site. Runs in Node and in a browser (ES module, no dependencies).
//
// The feed is a standard Discourse "group posts" list: https://us.forums.blizzard.com/en/wow/groups/blizzard-tracker/posts.json
// Every post carries category_id, topic_title, topic_id, topic_slug, post_number, username, created_at and `cooked` (the post as HTML).
// WoW: Forever hotfixes are posted in the "WoW Forever Bug Report" category (id 352, inside "WoW: Forever", id 346). One long topic is kept for
// the hotfixes and renamed each day, with every day's notes added as a new post that starts with a bold date line ("November 9, 2026").

export const FEED_URL = "https://us.forums.blizzard.com/en/wow/groups/blizzard-tracker/posts.json";
export const FORUM = "https://us.forums.blizzard.com/en/wow";
export const CATEGORY = { id: 352, name: "WoW Forever Bug Report", parent: 346 };
export const KINDS = ["hotfix", "notes", "known-issues"];            // the post kinds that count as patch notes; everything else is skipped

export const CLASSES = ["Death Knight", "Druid", "Hunter", "Mage", "Paladin", "Priest", "Rogue", "Shaman", "Warlock", "Warrior"];
export const classSlug = (n) => String(n).toLowerCase().replace(/\s+/g, "-");
const CLASS_SET = new Set(CLASSES);

const MONTHS = "January|February|March|April|May|June|July|August|September|October|November|December";
const DATE_LINE = new RegExp(`^\\s*(${MONTHS})\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\s*$`, "i");
const MONTH_NO = Object.fromEntries(MONTHS.split("|").map((m, i) => [m.toLowerCase(), i + 1]));
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“" };

// ---------- reading the feed ----------

// The list of posts, whichever way the JSON wraps it (a bare array, {posts:[...]}, {latest_posts:[...]}, or a topic's post_stream).
export function postsOf(json) {
  if (Array.isArray(json)) return json;
  if (!json || typeof json !== "object") return [];
  for (const k of ["posts", "latest_posts", "user_actions"]) if (Array.isArray(json[k])) return json[k];
  if (json.post_stream && Array.isArray(json.post_stream.posts)) return json.post_stream.posts;
  return [];
}

// Fetches up to `pages` pages of the tracker (each page is the 50 newest posts before the oldest one seen so far).
// `get(url)` returns parsed JSON; in a browser that is fetch(url).then(r => r.json()).
// The category is asked for in the URL (Discourse supports category_id on group posts) and checked again in buildFeed, so a server that ignores it is fine.
export async function pullLive(get, { pages = 3, category = CATEGORY.id, url = FEED_URL } = {}) {
  const all = new Map(); let before = null;
  for (let p = 0; p < pages; p++) {
    const q = new URLSearchParams(); if (category) q.set("category_id", category); if (before) q.set("before", before);
    const page = postsOf(await get(url + (String(q) ? "?" + q : "")));
    let fresh = 0; for (const x of page) if (x && x.id != null && !all.has(x.id)) { all.set(x.id, x); fresh++; }
    if (!fresh) break;
    before = page.map(x => x.created_at).filter(Boolean).sort()[0];
    if (!before) break;
  }
  return [...all.values()];
}

// ---------- reading one post ----------

export function decode(s) {
  return String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === "#") { const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : +e.slice(1); try { return String.fromCodePoint(n); } catch (_) { return m; } }
    return ENT[e.toLowerCase()] ?? m;
  });
}

// Post HTML -> plain text, one line per paragraph / bullet.
export function plain(html) {
  return decode(String(html || "")
    .replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|li|h[1-6]|div|ul|ol|blockquote|tr)>/gi, "\n").replace(/<[^>]*>/g, ""))
    .split("\n").map(l => l.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
}

// Blizzard's post HTML, cleaned for showing on our page: only plain formatting tags survive, every attribute is dropped (a link keeps an https address),
// and scripts, pictures, frames and anything else are removed. The text inside stays.
const ALLOW = new Set(["p", "strong", "b", "em", "i", "ul", "ol", "li", "br", "hr", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "code", "a"]);
export function safeHtml(html) {
  return String(html || "")
    .replace(/<(script|style|iframe|object|embed|svg|math|template)\b[\s\S]*?<\/\1\s*>/gi, "").replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(\/?)([a-z][a-z0-9]*)\b([^>]*)>/gi, (m, slash, tag, attrs) => {
      tag = tag.toLowerCase(); if (!ALLOW.has(tag)) return "";
      if (slash) return `</${tag}>`;
      if (tag !== "a") return `<${tag}>`;
      const h = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs), u = h ? (h[1] ?? h[2]) : "";
      return /^https:\/\/[^\s<>`"']+$/i.test(u) ? `<a href="${u}" target="_blank" rel="noopener noreferrer">` : "<a>";
    })
    .replace(/<(?!\/?[a-z])/gi, "&lt;");
}

// Marks each class's block in cleaned post HTML so the page can colour it: <li><strong>Druid</strong>... becomes <li class="cls cls-druid"><strong>Druid</strong>...
// Run it on the output of safeHtml, never on raw post HTML.
export function markClasses(safe) {
  return String(safe || "").replace(/<li><strong>([A-Za-z ]+)<\/strong>/g, (m, n) => CLASS_SET.has(n) ? `<li class="cls cls-${classSlug(n)}"><strong>${n}</strong>` : m);
}

export function kindOf(title) {
  const t = String(title || "");
  if (/hotfix/i.test(t)) return "hotfix";
  if (/known issues/i.test(t)) return "known-issues";
  if (/patch notes|release notes|\bpatch \d|\bbuild \d/i.test(t)) return "notes";
  return "other";
}

// "November 9, 2026" -> "2026-11-09T12:00:00+00:00" (noon UTC, like the other entries); null if it isn't a date line.
export function dayOf(line) {
  const m = DATE_LINE.exec(String(line || "")); if (!m) return null;
  const d = +m[2]; if (d < 1 || d > 31) return null;
  return `${m[3]}-${String(MONTH_NO[m[1].toLowerCase()]).padStart(2, "0")}-${String(d).padStart(2, "0")}T12:00:00+00:00`;
}

// The post's structure: the date line it opens with, its bold section headings ("Classes", "Dungeons"...) with how many changes (bullets) sit under each,
// and the first few top-level bullets. Only bullets with nothing nested inside them count as changes (a "Druid" bullet holding sub-bullets doesn't).
export function outline(html) {
  html = String(html || "");
  const events = [];
  for (const m of html.matchAll(/<(h[1-6])\b[^>]*>([\s\S]*?)<\/\1>|<p[^>]*>\s*<(strong|b)>([\s\S]*?)<\/\3>\s*<\/p>/gi))
    events.push({ at: m.index, head: plain(m[2] ?? m[4]) });
  for (const m of html.matchAll(/<li\b[^>]*>/gi)) {
    const rest = html.slice(m.index + m[0].length), next = /<\/li>|<[uo]l\b|<li\b/i.exec(rest);
    if (next && next[0].toLowerCase() === "</li>") events.push({ at: m.index, bullet: plain(rest.slice(0, next.index)), dev: /^\s*<(em|i)>/i.test(rest) });
  }
  events.sort((a, b) => a.at - b.at);
  const out = { day: null, sections: [], changes: 0, bullets: [], classes: [] };
  let cur = null;
  for (const e of events) {
    if (e.head !== undefined) {
      const day = dayOf(e.head);
      if (day) { out.day = out.day || day; continue; }
      if (e.head && e.head.length <= 60 && !/[.!?]$/.test(e.head)) { cur = { name: e.head.replace(/:$/, ""), changes: 0 }; out.sections.push(cur); }
    } else if (e.bullet) {
      if (cur && !e.dev) { cur.changes++; out.changes++; }
      if (!e.dev && out.bullets.length < 3 && e.bullet.length >= 12) out.bullets.push(e.bullet.length > 140 ? e.bullet.slice(0, 137).trimEnd() + "…" : e.bullet);
    }
  }
  out.sections = out.sections.filter(s => s.changes > 0);
  out.classes = [];   // the classes that have changes in the post, as "Druid" etc. (a class is a bold name that opens a bullet)
  for (const m of html.matchAll(/<li\b[^>]*>\s*<(?:strong|b)>([^<]+)<\/(?:strong|b)>/gi)) { const n = decode(m[1]).trim(); if (CLASS_SET.has(n) && !out.classes.includes(n)) out.classes.push(n); }
  return out;
}

const fmtDay = iso => new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const hhmm = iso => new Date(iso).toISOString().slice(11, 16) + " UTC";
const LABEL = { hotfix: "hotfix", notes: "patch", "known-issues": "known-issues" };

// One post -> one entry in the shape data/patch-notes.json uses (id, title, date, link, summary, kind), plus a few extras for the test page.
export function entryOf(post) {
  const topic = post.topic_title || post.title || "", kind = kindOf(topic), o = outline(post.cooked);
  const posted = post.created_at || null, lead = dayOf(plain(post.excerpt).split("\n")[0]);   // the tracker list carries a short excerpt that starts with the date line
  const date = o.day || lead || (posted ? posted.slice(0, 10) + "T12:00:00+00:00" : null);
  let summary;
  if (o.sections.length) {
    const list = o.sections.map(s => `${s.name} (${s.changes})`).join(", ");
    summary = `Blizzard’s ${kind === "hotfix" ? "hotfix notes" : kind === "known-issues" ? "known issues list" : "notes"}${posted ? `, posted at ${hhmm(posted)}` : ""}: ${o.changes} change${o.changes === 1 ? "" : "s"} in ${list}.`;
  } else if (post.cooked) {
    const t = plain(post.cooked).replace(/\n+/g, " "); summary = t.length > 240 ? t.slice(0, 237).trimEnd() + "…" : t;
  } else {
    summary = `Blizzard’s ${kind === "hotfix" ? "hotfix notes" : kind === "known-issues" ? "known issues list" : "notes"}${posted ? `, posted at ${hhmm(posted)}` : ""}.`;
  }
  const slug = post.topic_slug || "x";
  return {
    id: "blue-" + post.id,
    title: kind === "hotfix" && date ? `Hotfix, ${fmtDay(date)}` : topic,
    date, posted, kind, summary,
    sections: o.sections, highlights: o.bullets, classes: o.classes,
    author: post.username || null,
    link: `${FORUM}/t/${slug}/${post.topic_id}${post.post_number > 1 ? "/" + post.post_number : ""}`,
  };
}

// The whole feed -> {entries, skipped, counts}. Keeps posts in the WoW Forever Bug Report category whose topic is a hotfix / patch notes / known issues post.
export function buildFeed(json, { category = CATEGORY.id, kinds = KINDS, now = new Date() } = {}) {
  const posts = postsOf(json), seen = new Set(), entries = [], skipped = [];
  let inCategory = 0;
  for (const p of posts) {
    if (!p || p.id == null || seen.has(p.id)) continue; seen.add(p.id);
    const label = (p.topic_title || p.title || "(no title)") + (p.post_number > 1 ? ` #${p.post_number}` : "");
    if (category && +p.category_id !== +category) { skipped.push({ id: p.id, title: label, reason: `category ${p.category_id}, not ${category}` }); continue; }
    inCategory++;
    const kind = kindOf(p.topic_title || p.title);
    if (!kinds.includes(kind)) { skipped.push({ id: p.id, title: label, reason: "not a hotfix / patch notes / known issues topic" }); continue; }
    entries.push(entryOf(p));
  }
  entries.sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.posted).localeCompare(String(a.posted)));
  return { generated: now.toISOString(), source: FEED_URL, category: { id: category, name: CATEGORY.name }, total: posts.length, inCategory, entries, skipped };
}
