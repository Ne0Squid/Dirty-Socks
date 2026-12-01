// Shows Blizzard's WoW: Forever hotfix posts as patch-note cards: full text on demand, class colours and a class filter.
// Used by patch-notes.html and patch-notes-blue-test.html. The posts come from the guild's server (worker/, /api/blue-posts and /api/blue-post/<id>).
import { entryOf, safeHtml, markClasses, classSlug, FORUM } from "../scripts/blue-posts.mjs";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtDay = (d) => new Date(d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const fmtTime = (d) => new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" });
const KINDS = { hotfix: "Hotfix", "known-issues": "Known issues", notes: "Patch notes", other: "Update" };
export const FILTER_CLASSES = ["Druid", "Hunter", "Mage", "Paladin", "Priest", "Rogue", "Shaman", "Warlock", "Warrior"];
const pidOf = (e) => String(e.id).replace(/^blue-/, "");

// list: the element the cards go in. filterBar: where the class buttons go (optional). moreBtn: the "Show older entries" button (optional).
// api: the guild server's address. page: how many cards show before "older". autoLoad: how many of the newest load their full text straight away.
export function createView({ list, filterBar, moreBtn, api = "", page = 10, autoLoad = 5 }) {
  let entries = [], posts = new Map(), cur = new Map(), shown = page, filter = null, run = 0;
  const art = (pid) => list.querySelector(`article[data-pid="${pid}"]`);

  function card(e) {
    const kind = KINDS[e.kind] ? e.kind : "other", pid = pidOf(e), link = String(e.link || "").startsWith(FORUM + "/") ? e.link : FORUM + "/";
    return `<article class="card" data-pid="${esc(pid)}"><div class="pn-top"><span class="pn-badge pn-${kind}">${KINDS[kind]}</span><span class="pn-by">${e.author ? "posted by " + esc(e.author) + (e.posted ? ", " + esc(fmtTime(e.posted)) : "") : ""}</span><span class="pn-date" data-f="d">${e.date ? fmtDay(e.date) : ""}</span></div>`
      + `<h3 class="pn-title" data-f="t">${esc(e.title)}</h3><div class="cchips" data-f="c"></div><p class="pn-sum" data-f="s">${esc(e.summary)}</p>`
      + `<details class="pn-full" data-pid="${esc(pid)}"><summary>Read the full notes</summary><div class="pn-body" data-f="b"><p class="muted">Loading…</p></div></details>`
      + `<p style="margin:10px 0 0"><a href="${esc(link)}" target="_blank" rel="noopener">Open Blizzard&rsquo;s post on the forum &rarr;</a></p></article>`;
  }

  // The tracker list has no post text, so each post's full text is fetched when it is needed (or already there, when the posts came from a saved file).
  async function loadFull(pid) {
    const post = posts.get(Number(pid)), a = art(pid); if (!post || !a || post._done) return;
    if (post._busy) return post._busy;
    const f = (k) => a.querySelector(`[data-f="${k}"]`);
    return (post._busy = (async () => {
      try {
        if (!post.cooked) {
          const r = await fetch(api + "/api/blue-post/" + encodeURIComponent(pid)), j = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(j.error || "HTTP " + r.status);
          post.cooked = String(j.cooked || "");
        }
        const e = entryOf(post); cur.set(pid, e); post._done = true;
        f("t").textContent = e.title; if (e.date) f("d").textContent = fmtDay(e.date); f("s").textContent = e.summary;
        f("c").innerHTML = e.classes.map((n) => `<span class="cchip cls-${classSlug(n)}">${esc(n)}</span>`).join("");
        f("b").innerHTML = markClasses(safeHtml(post.cooked)) || '<p class="muted">Blizzard’s post has no text.</p>';
        a.querySelectorAll("li.cls").forEach((li) => { if (filter && li.classList.contains("cls-" + filter)) li.classList.add("sel"); });
      } catch (err) { f("b").innerHTML = '<p class="err">Couldn’t load the full text: ' + esc((err && err.message) || err) + "</p>"; }
      post._busy = null;
    })());
  }

  function refresh() {
    list.querySelectorAll("li.cls").forEach((li) => li.classList.toggle("sel", !!filter && li.classList.contains("cls-" + filter)));
    let n = 0;
    entries.forEach((e, i) => {
      const pid = pidOf(e), a = art(pid); if (!a) return;
      const hit = filter ? (cur.get(pid) || e).classes.includes(FILTER_CLASSES.find((c) => c.toLowerCase() === filter)) : i < shown;
      a.hidden = !hit; if (hit) n++;
    });
    if (filter) { list.dataset.filter = filter; } else delete list.dataset.filter;
    const none = list.querySelector(".none");
    if (none) none.hidden = !(filter && n === 0);
    if (moreBtn) moreBtn.hidden = !!filter || shown >= entries.length;
  }

  async function setFilter(slug) {
    filter = slug || null;
    if (filterBar) filterBar.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.cls || null) === filter)));
    refresh();
    if (!filter) return;
    const mine = ++run;
    const st = list.querySelector(".none"); if (st) st.textContent = "Loading the notes to find that class…";
    await Promise.all(entries.map((e) => loadFull(pidOf(e))));
    if (mine !== run) return;
    run = 0;
    if (st) st.textContent = "No hotfix notes mention " + FILTER_CLASSES.find((c) => c.toLowerCase() === filter) + ".";
    refresh();
    list.querySelectorAll("article:not([hidden]) details.pn-full").forEach((d) => (d.open = true));   // matching notes open, so the class's changes are in view
  }

  function drawFilter() {
    if (!filterBar) return;
    filterBar.innerHTML = '<span class="lbl">Filter by class:</span><button type="button" class="cchip all" data-cls="" aria-pressed="true">All</button>'
      + FILTER_CLASSES.map((n) => `<button type="button" class="cchip cls-${classSlug(n)}" data-cls="${classSlug(n)}" aria-pressed="false">${n}</button>`).join("");
    filterBar.hidden = false;
    filterBar.onclick = (ev) => { const b = ev.target.closest("button"); if (b) setFilter(b.dataset.cls || null); };
  }

  list.addEventListener("toggle", (ev) => { const d = ev.target; if (d.open && d.dataset && d.dataset.pid) loadFull(d.dataset.pid); }, true);
  if (moreBtn) moreBtn.addEventListener("click", () => { shown += page; refresh(); });

  return {
    // entries: from buildFeed(); rawPosts: the posts the feed was built from (so full text can be matched to each card).
    show(feedEntries, rawPosts) {
      entries = feedEntries; shown = page; filter = null; run = 0; cur = new Map();
      posts = new Map((rawPosts || []).map((p) => [Number(p.id), { ...p }]));
      list.innerHTML = entries.map(card).join("") + '<div class="card none" hidden></div>';
      delete list.dataset.filter;
      drawFilter();
      entries.slice(0, autoLoad).forEach((e) => loadFull(pidOf(e)));   // the newest few load now: their dates, summaries and class chips come from the full text
      const first = list.querySelector("details.pn-full"); if (first) first.open = true;
      refresh();
    },
    setFilter, loadFull,
  };
}
