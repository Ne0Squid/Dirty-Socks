// One-off diagnostic: what does Blizzard send for raid kills of the new raids? Prints statistic category names, any statistic that mentions a Barrow Deeps
// or Hyjal Summit boss (wherever it sits), and whether the raid-encounter endpoints answer. Run by .github/workflows/diag-raid-kills.yml (manual).
const { BLIZZARD_CLIENT_ID: id, BLIZZARD_CLIENT_SECRET: secret } = process.env;
const API = "https://us.api.blizzard.com", NS = "profile-forever-us";
const tok = (await (await fetch("https://oauth.battle.net/token", { method: "POST", headers: { Authorization: "Basic " + Buffer.from(`${id}:${secret}`).toString("base64"), "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=client_credentials" })).json()).access_token;
const get = async (p, ns = NS) => { const r = await fetch(`${API}${p}${p.includes("?") ? "&" : "?"}locale=en_US`, { headers: { Authorization: `Bearer ${tok}`, "Battlenet-Namespace": ns } }); return { status: r.status, body: r.ok ? await r.json() : null }; };
const BOSS = /barrow|hyjal|chillhowl|deepscar|khalith|amethrax|tangleclaw|sorrow|bandalar|ancient of decay|gharalis|kathris|wild king|nythus|minderel|stillwind|gloomlurker|sylvestris|time-lost|anara|council of thorns|darkhallow|darlissa|songwood/i;
const slugs = ["squid-zero", "plucky-recks", "annie-turvy", "scott-frost", "needmore-beers"];
for (const s of slugs) {
  const st = await get(`/profile/wow/character/${s}/achievements/statistics`);
  console.log(`== ${s}: statistics -> ${st.status}`);
  if (!st.body) continue;
  const cats = [], hits = [];
  const walk = (c, path) => {
    const p = [...path, c.name]; cats.push(p.join(" > ") + ` (${(c.statistics || []).length})`);
    for (const x of c.statistics || []) if (BOSS.test(x.name || "")) hits.push(`${p.join(" > ")} :: ${x.name} = ${x.quantity}`);
    for (const sub of c.sub_categories || []) walk(sub, p);
  };
  for (const c of st.body.categories || []) walk(c, []);
  console.log(`categories (${cats.length}):`, cats.filter((c) => /raid|dungeon|hyjal|barrow|instance/i.test(c) || cats.length < 40).join(" | ").slice(0, 1800));
  console.log("boss statistics:", hits.length ? hits.join(" | ") : "none");
  if (s !== slugs[0]) continue;
  for (const ep of ["encounters", "encounters/raids", "encounters/dungeons", "achievements"]) {
    const r = await get(`/profile/wow/character/${s}/${ep}`);
    console.log(`endpoint ${ep} -> ${r.status}`, r.body ? JSON.stringify(r.body).slice(0, 700) : "");
  }
}
