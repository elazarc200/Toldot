// Builds dorot/site/data.js from dorot/data/sages.txt
// Usage: node dorot/build.mjs
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = ["sages.txt", "sages-poster.txt", "rulers.txt"]
  .map((f) => readFileSync(join(here, "data", f), "utf8"))
  .join("\n"); // each file has its own [people] and [links] sections

const GENS = [
  ["KG", 0, "early", "שיירי כנסת הגדולה", "כ־300 לפנה״ס", "סוף ימי אנשי כנסת הגדולה"],
  ["AN", 1, "early", "אנטיגנוס ותלמידיו", "המאה ה־3 לפנה״ס", "בין שמעון הצדיק לזוגות"],
  ["Z1", 2, "zugot", "הזוג הראשון", "כ־170–140 לפנה״ס", "ימי הגזירות של אנטיוכוס"],
  ["Z2", 3, "zugot", "הזוג השני", "כ־140–100 לפנה״ס", "ימי מלכי בית חשמונאי"],
  ["Z3", 4, "zugot", "הזוג השלישי", "כ־100–60 לפנה״ס", "ימי ינאי ושלומציון"],
  ["Z4", 5, "zugot", "הזוג הרביעי", "כ־60–30 לפנה״ס", "כיבוש רומא"],
  ["Z5", 6, "zugot", "הזוג החמישי: הלל ושמאי", "כ־30 לפנה״ס עד 10 לספירה", "ימי הורדוס"],
  ["T1", 7, "tannaim", "תנאים, דור ראשון", "כ־10–80", "סוף ימי הבית השני והחורבן"],
  ["T2", 8, "tannaim", "תנאים, דור שני", "כ־80–110", "דור יבנה"],
  ["T3", 9, "tannaim", "תנאים, דור שלישי", "כ־110–135", "עד מרד בר כוכבא"],
  ["T4", 10, "tannaim", "תנאים, דור רביעי", "כ־135–170", "דור אושא"],
  ["T5", 11, "tannaim", "תנאים, דור חמישי", "כ־170–200", "רבי וחתימת המשנה"],
  ["T6", 12, "tannaim", "דור המעבר", "כ־200–220", "תנאים־אמוראים"],
  ["A1", 13, "ey", "אמוראי ארץ ישראל, דור ראשון", "כ־220–250", ""],
  ["A2", 14, "ey", "אמוראי ארץ ישראל, דור שני", "כ־250–290", ""],
  ["A3", 15, "ey", "אמוראי ארץ ישראל, דור שלישי", "כ־290–320", ""],
  ["A4", 16, "ey", "אמוראי ארץ ישראל, דור רביעי", "כ־320–350", ""],
  ["A5", 17, "ey", "אמוראי ארץ ישראל, דור חמישי", "כ־350–400", "חתימת התלמוד הירושלמי"],
  ["A6", 18, "ey", "סוף הנשיאות בארץ ישראל", "כ־385–425", ""],
  ["B1", 13, "bavel", "אמוראי בבל, דור ראשון", "כ־220–250", "רב ושמואל"],
  ["B2", 14, "bavel", "אמוראי בבל, דור שני", "כ־250–290", ""],
  ["B3", 15, "bavel", "אמוראי בבל, דור שלישי", "כ־290–320", ""],
  ["B4", 16, "bavel", "אמוראי בבל, דור רביעי", "כ־320–350", "אביי ורבא"],
  ["B5", 17, "bavel", "אמוראי בבל, דור חמישי", "כ־350–375", ""],
  ["B6", 18, "bavel", "אמוראי בבל, דור שישי", "כ־375–425", "רב אשי"],
  ["B7", 19, "bavel", "אמוראי בבל, דור שביעי", "כ־425–460", ""],
  ["B8", 20, "bavel", "אמוראי בבל, דור שמיני", "כ־460–500", "סוף הוראה"],
];

const ROWS = [
  [0, "שמעון הצדיק", "כ־300 לפנה״ס"],
  [1, "אנטיגנוס", "המאה ה־3 לפנה״ס"],
  [2, "זוג א׳", "כ־170–140 לפנה״ס"],
  [3, "זוג ב׳", "כ־140–100 לפנה״ס"],
  [4, "זוג ג׳", "כ־100–60 לפנה״ס"],
  [5, "זוג ד׳", "כ־60–30 לפנה״ס"],
  [6, "הלל ושמאי", "30 לפנה״ס עד 10"],
  [7, "תנאים א׳", "10–80"],
  [8, "תנאים ב׳", "80–110"],
  [9, "תנאים ג׳", "110–135"],
  [10, "תנאים ד׳", "135–170"],
  [11, "תנאים ה׳", "170–200"],
  [12, "דור המעבר", "200–220"],
  [13, "אמוראים א׳", "220–250"],
  [14, "אמוראים ב׳", "250–290"],
  [15, "אמוראים ג׳", "290–320"],
  [16, "אמוראים ד׳", "320–350"],
  [17, "אמוראים ה׳", "350–375"],
  [18, "אמוראים ו׳", "375–425"],
  [19, "אמוראים ז׳", "425–460"],
  [20, "אמוראים ח׳", "460–500"],
];

const PERIODS = [
  ["early", "כנסת הגדולה", "שמעון הצדיק ואנטיגנוס"],
  ["zugot", "הזוגות", "חמשת הזוגות, עד הלל ושמאי"],
  ["tannaim", "התנאים", "מחורבן הבית ועד חתימת המשנה"],
  ["ey", "אמוראי ארץ ישראל", "חכמי התלמוד הירושלמי"],
  ["bavel", "אמוראי בבל", "חכמי התלמוד הבבלי"],
];

// columns of the chart, right to left (the page is right-to-left)
const LANES = [
  ["malchut", "כהונה ומלכות", "EY"],
  ["nasi", "נשיאים", "EY"],
  ["tib", "טבריה", "EY"],
  ["ey", "חכמי ארץ ישראל", "EY"],
  ["sura", "סורא, מתא מחסיא ונרש", "BV"],
  ["pumb", "נהרדעא, פומבדיתא ומחוזא", "BV"],
  ["bavel", "שאר בבל", "BV"],
  ["rg", "ראשי הגולה", "BV"],
  ["west", "שליטי המערב", "EY"],
  ["east", "שליטי המזרח", "BV"],
];

const LINK_TYPES = {
  T: "teacher",
  P: "parent",
  H: "inlaw",
  W: "spouse",
  K: "kin",
  C: "peer",
  S: "succession",
};

// keep number ranges ("220–250") in reading order inside right-to-left text
const bidi = (t) => t.replace(/(\d+)\s*[–-]\s*(\d+)/g, "\u2066$1–$2\u2069");

const genById = Object.fromEntries(GENS.map((g) => [g[0], g]));
const people = [];
const links = [];
const errors = [];
let section = "";

for (const [i, raw] of src.split("\n").entries()) {
  const line = raw.trim();
  if (!line || line.startsWith("#")) continue;
  if (line.startsWith("[")) {
    section = line;
    continue;
  }
  if (section === "[people]") {
    const f = line.split("|").map((s) => s.trim());
    if (f.length < 8) {
      errors.push(`line ${i + 1}: expected 9 fields, got ${f.length}`);
      continue;
    }
    const [id, name, gen, reg, role, place, years, note, aliases = "", laneField = ""] = f;
    const g = genById[gen];
    if (!g) errors.push(`line ${i + 1}: unknown generation ${gen}`);
    const region = reg || (gen.startsWith("B") ? "BV" : "EY");
    const lane =
      laneField ||
      (/נשיא/.test(role) && !/נשיא המרד/.test(role) ? "nasi" : /ריש גלותא/.test(role) ? "rg" : region === "BV" ? "bavel" : "ey");
    if (!LANES.some((l) => l[0] === lane)) errors.push(`line ${i + 1}: unknown lane ${lane}`);
    // kings, high priests and exilarchs who are not sages mark the period; they are not part of the sages' tree
    const SAGE_EXILARCHS = new Set(["mar_ukva", "yalta", "rabba_avuha", "mar_zutra", "huna_natan"]);
    const foreign = lane === "west" || lane === "east";
    const ctx = lane === "malchut" || foreign || (lane === "rg" && !SAGE_EXILARCHS.has(id));
    people.push({
      id,
      name,
      gen,
      region,
      role,
      place,
      lane,
      ctx,
      ...(foreign ? { foreign: lane } : {}),
      years: bidi(years),
      note: bidi(note),
      aliases: aliases ? aliases.split(",").map((s) => s.trim()).filter(Boolean) : [],
    });
  } else if (section === "[links]") {
    let body = line;
    let label = "";
    const colon = body.indexOf(" : ");
    if (colon > -1) {
      label = body.slice(colon + 3).trim();
      body = body.slice(0, colon);
    }
    const kind = body[0];
    const type = LINK_TYPES[kind];
    if (!type) {
      errors.push(`line ${i + 1}: unknown link kind ${kind}`);
      continue;
    }
    const rest = body.slice(1).trim();
    const sep = kind === "W" ? "=" : kind === "C" ? "~" : ">";
    const parts = rest.split(sep).map((s) => s.trim().split(/\s+/).filter(Boolean));
    const push = (a, b) => {
      const ua = a.endsWith("?") || b.endsWith("?");
      links.push({ type, from: a.replace(/\?$/, ""), to: b.replace(/\?$/, ""), label, uncertain: ua });
    };
    if (kind === "S") {
      for (let k = 0; k + 1 < parts.length; k++) push(parts[k][0], parts[k + 1][0]);
    } else {
      if (parts.length !== 2) {
        errors.push(`line ${i + 1}: malformed link`);
        continue;
      }
      for (const a of parts[0]) for (const b of parts[1]) push(a, b);
    }
  }
}

const ids = new Set();
for (const p of people) {
  if (ids.has(p.id)) errors.push(`duplicate id ${p.id}`);
  ids.add(p.id);
}
const seen = new Set();
const deduped = [];
for (const l of links) {
  for (const end of [l.from, l.to]) if (!ids.has(end)) errors.push(`unknown id in link: ${end}`);
  const key = `${l.type}|${l.from}|${l.to}`;
  if (seen.has(key)) continue;
  seen.add(key);
  deduped.push(l);
}

const stories = readStories();
const bios = readBios();
// era-stories.txt: "## row | title", paragraphs, "### section" headings, "> " bridge to the next chapter
const eraStories = new Map();
{
  let cur = null;
  for (const raw of readFileSync(join(here, "data", "era-stories.txt"), "utf8").split("\n")) {
    const l = raw.trim();
    if (!l || l.startsWith("# ")) continue;
    if (l.startsWith("## ")) {
      const [row, title] = l.slice(3).split("|").map((x) => x.trim());
      cur = { title: bidi(title), parts: [] };
      eraStories.set(+row, cur);
    } else if (!cur) continue;
    else if (l.startsWith("### ")) cur.parts.push({ h: bidi(l.slice(4)) });
    else if (l.startsWith("> ")) cur.parts.push({ next: bidi(l.slice(2)) });
    else cur.parts.push({ p: bidi(l) });
  }
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

const linked = new Set(deduped.flatMap((l) => [l.from, l.to]));
const isolated = people.filter((p) => !linked.has(p.id)).map((p) => p.name);

// Stories: data/stories.txt holds the simple retellings, data/sources.json (from tools/sources.py) the originals.
function readStories() {
  const sources = JSON.parse(readFileSync(join(here, "data", "sources.json"), "utf8"));
  const ids = new Set(people.map((p) => p.id));
  const out = {};
  let cur = null, pid = null;
  for (const raw of readFileSync(join(here, "data", "stories.txt"), "utf8").split("\n")) {
    const line = raw.trimEnd();
    if (line.startsWith("#!")) continue;
    if (line.startsWith("## ")) {
      pid = line.slice(3).trim();
      if (!ids.has(pid)) errors.push(`stories: unknown person ${pid}`);
      cur = null;
    } else if (line.startsWith("### ")) {
      const title = line.slice(4).trim();
      cur = { title, text: [], src: sources[`${pid}::${title}`] || [] };
      if (!cur.src.length) errors.push(`stories: no source found for ${pid}::${title} (run tools/sources.py)`);
      (out[pid] ||= []).push(cur);
    } else if (line.startsWith("מקור:")) {
      // the kind of the first source: Bavli, Yerushalmi, Midrash or Zohar
      const kind = { Bavli: "בבלי", Yerushalmi: "ירושלמי", Midrash: "מדרש", Zohar: "זוהר" }[line.slice(5).trim().split(" ")[0]];
      if (cur && kind && !cur.kind) cur.kind = kind;
    } else if (cur && line.startsWith("רקע:")) {
      (cur.intro ||= []).push(line.slice(4).trim());
    } else if (cur && line.startsWith("ראה עוד:")) {
      const [he, ref] = line.slice(8).split("|").map((x) => x.trim());
      (cur.see ||= []).push({ he, url: "https://www.sefaria.org.il/" + ref });
    } else if (cur && line.startsWith("מפרשים:")) {
      cur.by = line.slice(8).trim();
    } else if (cur && line.startsWith("מסר:")) {
      cur.lesson = line.slice(4).trim();
    } else if (cur && line.trim()) {
      cur.text.push(line.trim());
    }
  }
  // a story's picture, once generated: site/img/stories/<person>-<n>.{webp,jpg,png} (n from 1)
  for (const [pid, list] of Object.entries(out))
    list.forEach((st, i) => {
      for (const ext of ["webp", "jpg", "png"]) {
        const rel = `img/stories/${pid}-${i + 1}.${ext}`;
        if (existsSync(join(here, "site", rel))) { st.img = rel; break; }
      }
    });
  return out;
}

// Sayings: data/quotes.txt ("## id", "> quote", "הקשר: …", "מקור: …", "= explanation").
// After "### נאמר עליו" under a person, the quotes are said about that person: "אומר: id or name".
// Sources come from data/quote-sources.json.
const said = {};
function readQuotes() {
  const path = join(here, "data", "quotes.txt");
  if (!existsSync(path)) return {};
  const qsrc = existsSync(join(here, "data", "quote-sources.json")) ? JSON.parse(readFileSync(join(here, "data", "quote-sources.json"), "utf8")) : {};
  const ids = new Set(people.map((p) => p.id));
  const out = {};
  let pid = null, cur = null, about = false;
  for (const raw of readFileSync(path, "utf8").split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#!")) continue;
    if (line.startsWith("## ")) { pid = line.slice(3).trim(); about = false; if (!ids.has(pid)) errors.push(`quotes: unknown person ${pid}`); cur = null; }
    else if (line.startsWith("### ")) { about = line.slice(4).trim().startsWith("נאמר"); cur = null; }
    else if (line.startsWith("> ")) {
      const text = line.slice(2).trim();
      const key = `${pid}::${about ? "said::" : ""}${text.replace(/\s*\{\{.*?\}\}/g, "").slice(0, 40)}`;
      cur = { text, src: qsrc[key] || [] };
      if (!cur.src.length) errors.push(`quotes: no source for ${key} (run tools/sources.py)`);
      ((about ? said : out)[pid] ||= []).push(cur);
    } else if (line.startsWith("= ") && cur) cur.note = line.slice(2).trim();
    else if (line.startsWith("רקע:") && cur) cur.pre = line.slice(4).trim();
    else if (line.startsWith("הקשר:") && cur) cur.ctx = line.slice(5).trim();
    else if (line.startsWith("אומר:") && cur) {
      const by = line.slice(5).trim();
      if (ids.has(by)) cur.byId = by; else cur.by = by;
    }
  }
  for (const [k, list] of Object.entries(said)) for (const q of list) if (!q.by && !q.byId) errors.push(`quotes: said about ${k} without אומר: ${q.text.slice(0, 30)}`);
  return out;
}
const quotes = readQuotes();

// Life stories for the full page: data/bios.txt, "## id" then paragraphs split by blank lines.
function readBios() {
  const ids = new Set(people.map((p) => p.id));
  const out = {};
  let pid = null;
  for (const block of readFileSync(join(here, "data", "bios.txt"), "utf8").split(/\n\s*\n/)) {
    for (const raw of block.split("\n")) {
      const line = raw.trim();
      if (!line || line.startsWith("#!")) continue;
      if (line.startsWith("## ")) {
        pid = line.slice(3).trim();
        if (!ids.has(pid)) errors.push(`bios: unknown person ${pid}`);
        out[pid] = [];
      } else if (pid) {
        const arr = out[pid];
        if (arr.length && !block.trimStart().startsWith(line) ) arr[arr.length - 1] += " " + line;
        else arr.push(line);
      }
    }
  }
  for (const k in out) out[k] = out[k].map(bidi);
  return out;
}

// Places for the map, and the cities each sage lived in.
const PLACES = readFileSync(join(here, "data", "places.txt"), "utf8")
  .split("\n")
  .filter((l) => l.trim() && !l.startsWith("#"))
  .map((l) => {
    const [name, lat, lon, region, note] = l.split("|");
    return { name, lat: +lat, lon: +lon, region, ...(note ? { note } : {}) };
  });
const placeNames = new Set(PLACES.map((p) => p.name));
const extraPlace = new Map(
  readFileSync(join(here, "data", "place-assign.txt"), "utf8")
    .split("\n")
    .filter((l) => l.trim() && !l.startsWith("#"))
    .map((l) => l.split("|").map((s) => s.trim())),
);
for (const p of people) {
  const raw = (p.place || "").trim() || extraPlace.get(p.id) || "";
  p.cities = raw
    .split(",")
    .map((s) => s.replace(/\(.*?\)/g, "").trim())
    .filter((s) => placeNames.has(s));
  if (!p.place && extraPlace.has(p.id)) p.place = extraPlace.get(p.id);
  if (raw && !p.cities.length && !["דרום הארץ", "בבל", "מצרים"].includes(raw)) errors.push(`place without coordinates: ${p.id} ${raw}`);
}
// journeys outside a sage's home, each with its source: data/visit-sources.json (written by tools/sources.py)
const VISITS = existsSync(join(here, "data", "visit-sources.json")) ? JSON.parse(readFileSync(join(here, "data", "visit-sources.json"), "utf8")) : [];
{
  const ids = new Set(people.map((p) => p.id)), names = new Set(PLACES.map((p) => p.name));
  for (const v of VISITS) {
    if (!ids.has(v.pid)) errors.push(`visits: unknown person ${v.pid}`);
    if (!names.has(v.place)) errors.push(`visits: place without coordinates ${v.place}`);
  }
}
// the nasi or the great sages of each generation, shown beside the royal tree
const LEADERS = readFileSync(join(here, "data", "leaders.txt"), "utf8")
  .split("\n")
  .filter((l) => l.trim() && !l.startsWith("#"))
  .map((l) => {
    const [row, list] = l.split("|");
    const ids2 = list.trim().split(/\s+/);
    for (const id of ids2) if (!people.some((p) => p.id === id)) errors.push(`leaders: unknown person ${id}`);
    return { row: +row, ids: ids2 };
  });
// the powers on the big map: an article, the rulers of each, and a timeline with sources (data/power-sources.json)
const POWERS = {};
{
  const psrc = existsSync(join(here, "data", "power-sources.json")) ? JSON.parse(readFileSync(join(here, "data", "power-sources.json"), "utf8")) : {};
  let cur = null;
  for (const raw of readFileSync(join(here, "data", "powers.txt"), "utf8").split("\n")) {
    const l = raw.trimEnd();
    if (l.startsWith("#!")) continue;
    if (l.startsWith("## ")) { cur = POWERS[l.slice(3).trim()] = { name: "", years: "", rulers: [], paras: [], events: [] }; continue; }
    if (!cur || !l.trim()) continue;
    if (l.startsWith("שם:")) cur.name = l.slice(3).trim();
    else if (l.startsWith("שנים:")) cur.years = bidi(l.slice(5).trim());
    else if (l.startsWith("שליטים:")) cur.rulers = l.slice(7).trim().split(/\s+/).filter(Boolean);
    else if (l.startsWith("מקור:")) continue;
    else if (l.startsWith("- ")) {
      const [y, ...t] = l.slice(2).split("|");
      const key = Object.keys(POWERS).find((k) => POWERS[k] === cur) + "::" + cur.events.length;
      cur.events.push({ y: bidi(y.trim()), t: bidi(t.join("|").trim()), src: (psrc[key] || []).map(({ he, cat, url }) => ({ he, cat, url })) });
    } else cur.paras.push(bidi(l.trim()));
  }
  for (const [k, pw] of Object.entries(POWERS)) {
    if (!pw.name || !pw.paras.length) errors.push(`powers: ${k} without a name or text`);
    for (const id of pw.rulers) if (!people.some((p) => p.id === id)) errors.push(`powers: unknown ruler ${id} in ${k}`);
  }
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

const data = {
  leaders: LEADERS,
  powers: POWERS,
  places: PLACES,
  gens: GENS.map(([id, row, period, label, years, note]) => ({ id, row, period, label, years: bidi(years), note })),
  rows: ROWS.map(([row, label, years]) => ({ row, label, years: bidi(years) })),
  lanes: LANES.map(([id, label, region]) => ({ id, label, region })),
  periods: PERIODS.map(([id, label, note]) => ({ id, label, note })),
  eras: readFileSync(join(here, "data", "eras.txt"), "utf8")
    .split("\n")
    .filter((l) => l.trim() && !l.startsWith("#"))
    .map((l) => {
      const [row, leaders, rulers, events] = l.split("|");
      return { row: +row, leaders, rulers: bidi(rulers), events: events.split(";").map((e) => bidi(e.trim())), chapter: eraStories.get(+row) || null };
    }),
  stories,
  quotes,
  said,
  visits: VISITS,
  bios,
  people,
  links: deduped.map(({ uncertain, label, ...l }) => ({ ...l, ...(label ? { label } : {}), ...(uncertain ? { uncertain: true } : {}) })),
};

writeFileSync(
  join(here, "site", "data.js"),
  "// Generated by dorot/build.mjs from dorot/data/sages.txt. Do not edit by hand.\nwindow.DOROT = " +
    JSON.stringify(data) +
    ";\n",
);
console.log(`people: ${people.length}, links: ${deduped.length}`);
if (isolated.length) console.log(`not linked (${isolated.length}): ${isolated.join(", ")}`);
