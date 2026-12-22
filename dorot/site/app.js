/* סדר הדורות: interactive generations chart. No dependencies. */
(() => {
  "use strict";

  const D = window.DOROT;
  const NS = "http://www.w3.org/2000/svg";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // ── constants ──
  const ROW_H = 160; // tall rows leave room for the links between generations
  // a generation can hold several layers in time: a father above his son, a teacher above a student of the same
  // generation, one high priest above the one who followed him. Each extra layer makes the row taller.
  const TIER_H = 62;
  let ROW_TOP = [], ROW_HT = [];
  const rowTop = (r) => ROW_TOP[r] ?? r * ROW_H;
  const rowH = (r) => ROW_HT[r] ?? ROW_H;
  const rowMid = (r) => rowTop(r) + rowH(r) / 2;
  const rowAt = (y) => {
    let r = 0;
    while (r < ROW_TOP.length - 1 && y >= ROW_TOP[r + 1]) r++;
    return r;
  };
  const LAYERED = new Set(["teacher", "parent", "succession", "inlaw", "reign"]);
  const NODE_H = 46;
  const NODE_H1 = 34;
  const GAP = 16;
  const SPLIT_ROW = 13; // from this row on, Eretz Israel and Babylonia are separate columns
  const MID_GAP = 120;

  const PERIOD_COLOR = {
    early: ["var(--early)", "var(--early-t)"],
    zugot: ["var(--zugot)", "var(--zugot-t)"],
    tannaim: ["var(--tannaim)", "var(--tannaim-t)"],
    ey: ["var(--ey)", "var(--ey-t)"],
    bavel: ["var(--bavel)", "var(--bavel-t)"],
  };

  const EDGE_TYPES = [
    { id: "teacher", label: "רב ותלמיד", on: true },
    { id: "parent", label: "אב ובן", on: true },
    { id: "inlaw", label: "חותן וחתן, בני זוג", on: true, also: ["spouse"] },
    { id: "kin", label: "קרובי משפחה", on: true },
    { id: "peer", label: "בני זוג במחלוקת, חברים", on: true },
    { id: "succession", label: "ירושה בנשיאות ובישיבה", on: false },
  ];

  // ── model ──
  // a king, priest or exilarch who was not a sage lived in the days of a generation, and was not one of its sages
  function timeLabel(label) {
    const m = label.match(/^(.+), דור (\S+)$/);
    if (m) return `בימי הדור ה${m[2]} של ${m[1].replace(/^תנאים$/, "התנאים")}`;
    return "בימי " + label.replace(/^זוג/, "הזוג");
  }
  const gens = new Map(D.gens.map((g) => [g.id, g]));
  const ALL = D.people.map((p, i) => {
    const g = gens.get(p.gen);
    return { ...p, idx: i, row: g.row, period: g.period, genLabel: p.ctx ? timeLabel(g.label) : g.label, genYears: g.years, links: [] };
  });
  const byId = new Map(ALL.map((p) => [p.id, p]));
  const ALL_LINKS = D.links.map((l, i) => ({ ...l, i, a: byId.get(l.from), b: byId.get(l.to) }));
  // the line of rulers of one empire is always shown, in its own quiet style
  for (const l of ALL_LINKS) if (l.a.foreign && l.b.foreign && l.type === "succession") l.type = "reign";
  for (const l of ALL_LINKS) {
    l.a.links.push(l);
    l.b.links.push(l);
  }
  // two trees: the sages, and (separately) kings, high priests and exilarchs, who mark the period
  const SETS = {
    main: { people: ALL.filter((p) => !p.ctx) },
    royal: { people: ALL.filter((p) => p.ctx) },
  };
  for (const k in SETS) {
    const ids = new Set(SETS[k].people.map((p) => p.id));
    SETS[k].links = ALL_LINKS.filter((l) => ids.has(l.a.id) && ids.has(l.b.id));
  }
  // in the royal tree, the sages a king or priest is linked to appear in grey, with a grey line; a click opens the sage
  {
    const ghosts = new Map();
    const ghostOf = (p) => {
      if (!ghosts.has(p.id)) ghosts.set(p.id, { ...p, ghost: true, ctx: "ghost", links: [] });
      return ghosts.get(p.id);
    };
    for (const l of ALL_LINKS) {
      if (!!l.a.ctx === !!l.b.ctx || l.a.foreign || l.b.foreign) continue;
      const a = l.a.ctx ? l.a : ghostOf(l.a), b = l.b.ctx ? l.b : ghostOf(l.b);
      const gl = { ...l, a, b, ghost: true };
      a.links.push(gl);
      b.links.push(gl);
      SETS.royal.links.push(gl);
    }
    SETS.royal.people.push(...ghosts.values());
    // the nasi and the great sages of each generation, in a column beside the royal tree
    for (const L of D.leaders || []) {
      L.ids.forEach((id, i) => {
        const p = byId.get(id);
        if (p) SETS.royal.people.push({ ...p, row: L.row, ghost: true, lead: true, leadIdx: i, ctx: "lead", links: [] });
      });
    }
  }
  let SET = "main";
  let people = SETS.main.people;
  let links = SETS.main.links;
  const FEMALE = new Set(["shlomtzion", "bruria", "yalta", "bat_chisda", "alexandra", "miriam_h", "shlomit", "rachel", "meyasha"]);
  const maxRow = Math.max(...ALL.map((p) => p.row));

  const isNasi = (p) => /נשיא/.test(p.role) && !/ראש/.test(p.role.replace("נשיא", ""));
  const isRG = (p) => /ריש גלותא/.test(p.role);
  const isHead = (p) => /ראש ישיבה/.test(p.role);
  const isCtx = (p) => /מלך|מלכה|אסכולה/.test(p.role);
  const firstPlace = (p) => (p.place || "").split(/[,(]/)[0].trim();
  const shortRole = (p) => {
    if (p.foreign) return p.role;
    if (/אסכולה/.test(p.role)) return "אסכולה";
    if (isNasi(p)) return "נשיא";
    if (/אב בית דין/.test(p.role)) return "אב בית דין";
    if (isRG(p)) return "ריש גלותא";
    if (/כהן גדול/.test(p.role)) return "כהן גדול";
    if (/מלך|מלכה/.test(p.role)) return p.role;
    if (isHead(p)) return firstPlace(p) || "ראש ישיבה";
    return firstPlace(p);
  };
  const colorOf = (p) => PERIOD_COLOR[p.period];
  const plainName = (n) => n.replace(/\s*\(.*?\)\s*/g, " ").trim();
  const norm = (s) =>
    s
      .replace(/[\u0591-\u05C7]/g, "")
      .replace(/["'״׳`()\-–־,.]/g, " ")
      .replace(/\bר\b|\bרבי\b|\bרב\b|\bרבן\b/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  // ── text measurement ──
  const ctx2d = document.createElement("canvas").getContext("2d");
  const measure = (text, weight, size) => {
    ctx2d.font = `${weight} ${size}px Heebo, system-ui, sans-serif`;
    return ctx2d.measureText(text).width;
  };

  // ── layout ──
  function layout() {
    for (const p of people) {
      p.sub = shortRole(p);
      const marks = (isNasi(p) || isHead(p) || isRG(p)) ? 16 : 0;
      p.w = Math.ceil(Math.max(measure(p.name, 600, 15) + marks, p.sub ? measure(p.sub, 400, 12) : 0) + 26);
      p.h = p.sub ? NODE_H : NODE_H1;
      p.tier = 0;
    }
    const rows = [];
    for (let r = 0; r <= maxRow; r++) rows.push(people.filter((p) => p.row === r));
    // layers: the longest chain of "earlier > later" links inside the generation
    const inRow = links.filter((l) => l.a.row === l.b.row && LAYERED.has(l.type) && !!l.a.ctx === !!l.b.ctx);
    for (let it = 0; it < 12; it++) {
      let moved = false;
      for (const l of inRow) {
        const [from, to] = l.forward === false ? [l.b, l.a] : [l.a, l.b];
        if (to.tier < from.tier + 1 && from.tier < 8) { to.tier = from.tier + 1; moved = true; }
      }
      if (!moved) break;
    }
    ROW_TOP = []; ROW_HT = [];
    let top = 0;
    for (let r = 0; r <= maxRow; r++) {
      const tiers = Math.max(0, ...rows[r].map((p) => p.tier)) + 1;
      ROW_TOP[r] = top;
      ROW_HT[r] = ROW_H + (tiers - 1) * TIER_H;
      top += ROW_HT[r];
      for (const p of rows[r]) p.y = rowMid(r) + (p.tier - (tiers - 1) / 2) * TIER_H;
    }

    const neighbours = (p, dir) => {
      const out = [];
      for (const l of p.links) {
        if (l.type === "spouse") continue;
        const o = l.a === p ? l.b : l.a;
        if (!!o.ctx !== !!p.ctx) continue;
        // a partner in the same generation (Choni and Shimon ben Shetach) pulls a node next to them
        if (l.type === "peer") {
          if (o.row === p.row && o.region === p.region) out.push([o, 1.5, true]);
          continue;
        }
        if (o.row === p.row) {
          // a link to another layer of the same generation pulls like a link to the next row
          if (o.tier !== p.tier && LAYERED.has(l.type)) out.push([o, l.type === "parent" ? 2.4 : 1.6, true]);
          continue;
        }
        if (dir < 0 && o.row > p.row) continue;
        if (dir > 0 && o.row < p.row) continue;
        // keep the long nesiim succession chain from dragging everything sideways
        const wgt = l.type === "parent" ? 2 : l.type === "succession" ? 0.6 : l.type === "kin" ? 0.5 : 1;
        out.push([o, wgt]);
      }
      return out;
    };

    const place = (row, desired) => {
      // groups: whole row, or EY (right) and Babylonia (left) after the split
      const split = row.length && row[0].row >= SPLIT_ROW;
      const halves = split
        ? [row.filter((p) => p.region !== "BV"), row.filter((p) => p.region === "BV")]
        : [row];
      // nodes collide only with nodes of the same layer
      const groups = [], side = [];
      halves.forEach((h, hi) => {
        for (const t of [...new Set(h.map((p) => p.tier))]) {
          groups.push(h.filter((p) => p.tier === t));
          side.push(hi);
        }
      });
      groups.forEach((g, k) => {
        const gi = side[k];
        g.sort((a, b) => desired.get(a) - desired.get(b) || a.idx - b.idx);
        const n = g.length;
        if (!n) return;
        const sep = (i) => g[i - 1].w / 2 + g[i].w / 2 + GAP;
        let lo = -Infinity, hi = Infinity;
        if (split && gi === 0) lo = MID_GAP / 2; // EY to the right of the divider
        if (split && gi === 1) hi = -MID_GAP / 2; // Babylonia to the left
        const d = g.map((p) => desired.get(p));
        const L = new Array(n), R = new Array(n);
        for (let i = 0; i < n; i++) {
          const min = i ? L[i - 1] + sep(i) : lo + g[0].w / 2;
          L[i] = Math.max(d[i], min);
        }
        for (let i = n - 1; i >= 0; i--) {
          const max = i < n - 1 ? R[i + 1] - sep(i + 1) : hi - g[n - 1].w / 2;
          R[i] = Math.min(d[i], max);
        }
        // the right-to-left pass can cross the lower bound; push back up
        for (let i = 0; i < n; i++) {
          const min = i ? R[i - 1] + sep(i) : lo + g[0].w / 2;
          if (R[i] < min) R[i] = min;
        }
        // and the left-to-right pass can cross the upper bound
        for (let i = n - 1; i >= 0; i--) {
          const max = i < n - 1 ? L[i + 1] - sep(i + 1) : hi - g[n - 1].w / 2;
          if (L[i] > max) L[i] = max;
        }
        for (let i = 0; i < n; i++) g[i].x = (L[i] + R[i]) / 2;
      });
    };

    // leaders and foreign rulers stand in their own columns; the rest is placed by the links
    const free = (p) => !p.lead && !p.foreign;
    const allRows = rows;
    rows.splice(0, rows.length, ...allRows.map((r) => r.filter(free)));
    const fixed = people.filter((p) => !free(p));
    // initial packing in data order
    for (const row of rows) {
      const desired = new Map();
      const split = row.length && row[0].row >= SPLIT_ROW;
      row.forEach((p, i) => desired.set(p, split ? (p.region === "BV" ? -1 - i : 1 + i) : i - row.length / 2));
      place(row, desired);
    }

    const sweep = (r, dir) => {
      const row = rows[r];
      const desired = new Map();
      for (const p of row) {
        const nb = dir === 0 ? [...neighbours(p, -1), ...neighbours(p, 1)] : neighbours(p, dir);
        if (!nb.length) {
          desired.set(p, p.x);
          continue;
        }
        let s = 0, w = 0;
        for (const [o, k, same] of nb) {
          const dist = same ? 1 : Math.abs(o.row - p.row);
          const kk = k / (dist * dist);
          s += o.x * kk;
          w += kk;
        }
        desired.set(p, s / w);
      }
      place(row, desired);
    };

    for (let it = 0; it < 8; it++) {
      for (let r = 1; r <= maxRow; r++) sweep(r, -1);
      for (let r = maxRow - 1; r >= 0; r--) sweep(r, 1);
    }
    for (let it = 0; it < 3; it++) for (let r = 0; r <= maxRow; r++) sweep(r, 0);

    let minX = Infinity, maxX = -Infinity;
    for (const p of people) {
      if (!free(p)) continue;
      minX = Math.min(minX, p.x - p.w / 2);
      maxX = Math.max(maxX, p.x + p.w / 2);
    }
    COLS = null;
    if (fixed.length) {
      COLS = { treeL: minX, treeR: maxX };
      // the leaders: to the right of the tree, side by side
      const lx = maxX + 150;
      let lr = lx;
      for (let r = 0; r <= maxRow; r++) {
        let x = lx;
        for (const p of fixed.filter((q) => q.lead && q.row === r).sort((a, b) => a.leadIdx - b.leadIdx)) {
          p.x = x + p.w / 2;
          x += p.w + GAP;
        }
        lr = Math.max(lr, x);
      }
      COLS.lead = [lx, lr];
      // the foreign rulers: West (Greeks, Rome) and East (Seleucids, Parthia, Persia), to the left of the tree
      const colW = (k) => Math.max(0, ...fixed.filter((p) => p.foreign === k).map((p) => p.w));
      const wW = colW("west"), wE = colW("east");
      const xW = minX - 170 - wW / 2, xE = xW - wW / 2 - 90 - wE / 2;
      for (const p of fixed) if (p.foreign) p.x = p.foreign === "west" ? xW : xE;
      COLS.west = [xW - wW / 2, xW + wW / 2];
      COLS.east = [xE - wE / 2, xE + wE / 2];
      minX = COLS.east[0];
      maxX = lr;
    }
    const pad = 220;
    bounds = { x: minX - pad, y: COLS ? -90 : -20, w: maxX - minX + pad * 2, h: rowTop(maxRow) + rowH(maxRow) + (COLS ? 130 : 60) };
  }

  let bounds;
  let COLS = null;

  // ── svg ──
  const svg = $("#svg");
  const vp = $("#viewport");
  const gBands = $("#bands");
  const gEdges = $("#edges");
  const gNodes = $("#nodes");
  // labels that must stay readable sit above the links and the nodes
  const gTop = document.createElementNS("http://www.w3.org/2000/svg", "g");
  gTop.id = "chart-top";
  gNodes.after(gTop);
  const el = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (parent) parent.appendChild(e);
    return e;
  };

  function draw() {
    for (const p of ALL) p.el = null;
    for (const l of ALL_LINKS) l.el = null;
    svg.classList.toggle("royal", SET === "royal");
    gBands.textContent = "";
    gEdges.textContent = "";
    gNodes.textContent = "";
    gTop.textContent = "";

    // row bands with labels on both sides
    bandEls.length = 0;
    for (const r of D.rows) {
      const y = rowTop(r.row), H = rowH(r.row);
      bandEls[r.row] = el("rect", { class: "band" + (r.row % 2 ? " alt" : ""), x: bounds.x - 4000, y, width: bounds.w + 8000, height: H }, gBands);
      // the svg is right-to-left: "start" is the right edge of the text
      for (const [side, anchor] of [[bounds.x + 16, "end"]]) {
        const t = el("text", { class: "band-label", x: side, y: y + H / 2 - 2, "text-anchor": anchor }, gBands);
        t.textContent = r.label;
        const t2 = el("text", { class: "band-years", x: side, y: y + H / 2 + 15, "text-anchor": anchor }, gBands);
        t2.textContent = r.years;
      }
      // the layers of a generation: a dashed rule between them, marked earlier above and later below
      const tiers = Math.round((H - ROW_H) / TIER_H) + 1;
      if (tiers > 1) {
        const rowPeople = people.filter((p) => p.row === r.row && !p.lead && !p.foreign);
        if (!rowPeople.length) continue;
        const x1 = Math.min(...rowPeople.map((p) => p.x - p.w / 2)) - 24, x2 = Math.max(...rowPeople.map((p) => p.x + p.w / 2)) + 24;
        for (let t = 1; t < tiers; t++) {
          const ty = rowMid(r.row) + (t - 0.5 - (tiers - 1) / 2) * TIER_H;
          el("line", { class: "tier-rule", x1, x2, y1: ty, y2: ty }, gBands);
        }
        const tl = el("text", { class: "tier-note", x: x2 + 10, y: rowMid(r.row) - ((tiers - 1) / 2) * TIER_H + 4, "text-anchor": "end" }, gBands);
        tl.textContent = "מוקדם ↑";
        const tl2 = el("text", { class: "tier-note", x: x2 + 10, y: rowMid(r.row) + ((tiers - 1) / 2) * TIER_H + 4, "text-anchor": "end" }, gBands);
        tl2.textContent = "מאוחר ↓";
      }
    }
    // the divider between Eretz Israel and Babylonia
    const yS = rowTop(SPLIT_ROW);
    const yE = rowTop(maxRow) + rowH(maxRow);
    // tint each side, so it is always clear which half is Eretz Israel and which Babylonia
    const tR = COLS ? COLS.treeR + 60 : bounds.x + bounds.w + 4000, tL = COLS ? COLS.treeL - 60 : bounds.x - 4000;
    el("rect", { class: "region-tint ey", x: 0, y: yS - 56, width: tR, height: yE - yS + 56 }, gBands);
    el("rect", { class: "region-tint bv", x: tL, y: yS - 56, width: -tL, height: yE - yS + 56 }, gBands);
    if (COLS) {
      const yTop = rowTop(0) - 52;
      const head = (x1, x2, title, sub) => {
        const g = el("g", { class: "col-head" }, gBands);
        el("line", { class: "col-rule", x1, x2, y1: yTop + 22, y2: yTop + 22 }, g);
        el("text", { class: "col-title", x: (x1 + x2) / 2, y: yTop, "text-anchor": "middle" }, g).textContent = title;
        if (sub) el("text", { class: "col-sub", x: (x1 + x2) / 2, y: yTop + 16, "text-anchor": "middle" }, g).textContent = sub;
      };
      head(COLS.lead[0], COLS.lead[1], "נשיאים וגדולי הדור", "לחיצה פותחת את דף החכם");
      head(COLS.treeL, COLS.treeR, "מלכות, כהונה וראשות הגולה", "");
      head(COLS.west[0] - 10, COLS.west[1] + 10, "שליטי המערב", "יוון, בית תלמי ורומא");
      head(COLS.east[0] - 10, COLS.east[1] + 10, "שליטי המזרח", "בית סלווקוס, פרתיה ופרס");
      for (const x of [COLS.lead[0] - 75, COLS.treeL - 85, COLS.west[0] - 45]) el("line", { class: "col-sep", x1: x, x2: x, y1: yTop - 20, y2: yE + 40 }, gBands);
    }
    el("line", { class: "divider", x1: 0, x2: 0, y1: yS - 56, y2: yE }, gBands);
    const pill = (x, anchor, text, cls, y, big) => {
      const w = measure(text, 700, big ? 20 : 13) + (big ? 32 : 20);
      const h = big ? 36 : 24;
      const g = el("g", { class: "region-pill " + cls + (big ? " big" : "") }, big ? gTop : gBands);
      el("rect", { x: anchor === "start" ? x - w : x, y: y - h / 2, width: w, height: h, rx: h / 2 }, g);
      el("text", { x: anchor === "start" ? x - w / 2 : x + w / 2, y: y + (big ? 7 : 4.5), "text-anchor": "middle" }, g).textContent = text;
    };
    pill(14, "end", "ארץ ישראל", "ey", yS - 28, true);
    pill(-14, "start", "בבל", "bv", yS - 28, true);
    for (let r = SPLIT_ROW + 1; r <= maxRow; r++) {
      pill(10, "end", "ארץ ישראל", "ey", rowTop(r) + 16, false);
      pill(-10, "start", "בבל", "bv", rowTop(r) + 16, false);
    }

    // edges
    for (const l of links) {
      const { a, b } = l;
      let d;
      if (a.row === b.row && a.tier !== b.tier) {
        const [top, bot] = a.tier < b.tier ? [a, b] : [b, a];
        const y1 = top.y + top.h / 2, y2 = bot.y - bot.h / 2;
        const my = (y2 - y1) * 0.5;
        d = `M${top.x},${y1} C${top.x},${y1 + my} ${bot.x},${y2 - my} ${bot.x},${y2}`;
      } else if (a.row === b.row) {
        const [p, q] = a.x < b.x ? [a, b] : [b, a];
        const x1 = p.x + p.w / 2 - 6, x2 = q.x - q.w / 2 + 6;
        const yb = a.y + a.h / 2;
        const adj = x2 - x1 < 40;
        if (adj) d = `M${x1 - 4},${a.y} L${x2 + 4},${b.y}`;
        else {
          const dip = Math.min(44, 16 + (x2 - x1) / 12);
          d = `M${p.x},${yb} C${p.x},${yb + dip} ${q.x},${yb + dip} ${q.x},${yb}`;
        }
      } else {
        const [top, bot] = a.row < b.row ? [a, b] : [b, a];
        const y1 = top.y + top.h / 2, y2 = bot.y - bot.h / 2;
        const my = (y2 - y1) * 0.5;
        d = `M${top.x},${y1} C${top.x},${y1 + my} ${bot.x},${y2 - my} ${bot.x},${y2}`;
      }
      const cls = `edge ${l.type}${l.uncertain ? " uncertain" : ""}${l.ghost ? " ghost" : ""}`;
      l.el = el("path", { class: cls, d }, gEdges);
    }

    // nodes
    for (const p of people) {
      const g = el("g", {
        class: `node p-${p.period}${isNasi(p) ? " nasi" : ""}${isRG(p) ? " rg" : ""}${isCtx(p) ? " ctx" : ""}${p.ghost ? " ghost" : ""}${p.lead ? " lead" : ""}${p.foreign ? " foreign " + p.foreign : ""}`,
        transform: `translate(${p.x},${p.y})`,
        tabindex: "0",
        role: "button",
        "aria-label": `${p.name}, ${p.genLabel}`,
        "data-id": p.id,
      }, gNodes);
      el("rect", { class: "box", x: -p.w / 2, y: -p.h / 2, width: p.w, height: p.h, rx: 9 }, g);
      const hasMark = isNasi(p) || isHead(p) || isRG(p);
      const nameY = p.sub ? -3 : 5;
      const tx = hasMark ? -8 : 0; // shift text left to make room for the mark on the right (RTL start)
      const name = el("text", { class: "name", x: tx, y: nameY, "text-anchor": "middle" }, g);
      name.textContent = p.name;
      if (p.sub) {
        const s = el("text", { class: "sub", x: 0, y: 14, "text-anchor": "middle" }, g);
        s.textContent = p.sub;
      }
      if (hasMark) {
        const nw = measure(p.name, 600, 15);
        const mx = tx + nw / 2 + 10;
        const my = nameY - 5;
        if (isNasi(p)) el("path", { class: "crown", d: `M${mx - 6},${my + 4} L${mx - 6},${my - 4} L${mx - 3},${my - 1} L${mx},${my - 6} L${mx + 3},${my - 1} L${mx + 6},${my - 4} L${mx + 6},${my + 4} Z` }, g);
        else if (isRG(p)) el("circle", { class: "rg-mark", cx: mx, cy: my, r: 4.2 }, g);
        else el("rect", { class: "head-mark", x: mx - 3.6, y: my - 3.6, width: 7.2, height: 7.2, transform: `rotate(45 ${mx} ${my})` }, g);
      }
      const ns = (D.stories[p.id] || []).length;
      if (ns) {
        const bx = -p.w / 2 + 3, by = -p.h / 2 + 3;
        const b = el("g", { class: "story-badge" }, g);
        el("circle", { cx: bx, cy: by, r: 8 }, b);
        el("text", { x: bx, y: by + 3.6, "text-anchor": "middle" }, b).textContent = ns;
        g.setAttribute("aria-label", `${p.name}, ${p.genLabel}, ${ns} סיפורים`);
      }
      p.el = g;
    }
  }

  const bandEls = [];

  // ── pan & zoom ──
  const view = { x: 0, y: 0, k: 1 };
  const K_MIN = 0.12, K_MAX = 2.4;
  let good = { x: 0, y: 0, k: 1 };
  const apply = () => {
    // never leave the chart in a broken state: a bad number goes back to the last good view,
    // and some of the tree always stays on the screen
    if (![view.x, view.y, view.k].every(Number.isFinite) || view.k <= 0) Object.assign(view, good);
    const r = svgSize();
    if (r.width && r.height && bounds) {
      const m = Math.min(90, r.width / 4, r.height / 4);
      const lim = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      view.x = lim(view.x, m - (bounds.x + bounds.w) * view.k, r.width - m - bounds.x * view.k);
      view.y = lim(view.y, m - (bounds.y + bounds.h) * view.k, r.height - m - bounds.y * view.k);
    }
    good = { ...view };
    vp.setAttribute("transform", `translate(${view.x},${view.y}) scale(${view.k})`);
    syncEras();
    scheduleRail();
  };
  const svgSize = () => svg.getBoundingClientRect();
  const zoomAt = (k, cx, cy) => {
    k = Math.max(K_MIN, Math.min(K_MAX, k));
    view.x = cx - ((cx - view.x) * k) / view.k;
    view.y = cy - ((cy - view.y) * k) / view.k;
    view.k = k;
    apply();
  };
  // one animation at a time. The target may be a function: it is read again on every frame,
  // so the move ends in the right place even while the sheet or the keyboard is still moving
  let anim = 0, animTarget = null, follow = null;
  const stopAnim = () => {
    cancelAnimationFrame(anim);
    anim = 0;
    animTarget = null;
  };
  const animateTo = (target, ms = 380, keep = null) => {
    stopAnim();
    stopGlide();
    follow = keep;
    const get = typeof target === "function" ? target : () => target;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      Object.assign(view, get());
      apply();
      return;
    }
    const from = { ...view };
    const t0 = performance.now();
    const step = (t) => {
      const u = Math.max(0, Math.min(1, (t - t0) / ms));
      const e = 1 - Math.pow(1 - u, 3);
      const to = (animTarget = get());
      view.x = from.x + (to.x - from.x) * e;
      view.y = from.y + (to.y - from.y) * e;
      view.k = from.k + (to.k - from.k) * e;
      apply();
      if (u < 1) anim = requestAnimationFrame(step);
      else stopAnim();
    };
    animTarget = get();
    anim = requestAnimationFrame(step);
  };
  const isPhone = () => matchMedia("(max-width: 720px)").matches;
  const panelOpen = () => !$("#panel").hidden;
  // the period column covers the right edge of the chart
  // the reading line: the current generation is the row under it (higher when the phone sheet is open)
  const readLine = () => (isPhone() && panelOpen() ? 0.22 : 0.4);
  const colW = () => (eraMode === "off" ? 0 : $("#eras-col").offsetWidth || 0);
  // the part of the chart that nothing covers: not the period column, not the card
  const freeArea = () => {
    const r = svgSize();
    let x1 = 0, x2 = r.width - colW(), y2 = r.height;
    if (panelOpen()) {
      const q = $("#panel").getBoundingClientRect();
      if (isPhone()) y2 = Math.min(y2, q.top - r.top);
      else x1 = Math.max(0, q.right - r.left); // the panel covers the left side
    }
    return { x1, x2, y1: 0, y2: Math.max(0, y2), cx: (x1 + x2) / 2, cy: Math.max(0, y2) / 2 };
  };
  const centreOn = (p, k = Math.max(view.k, isPhone() ? 0.8 : 0.95)) => {
    animateTo(() => {
      const { cx, cy } = freeArea();
      return { k, x: cx - p.x * k, y: cy - p.y * k };
    }, 380, { p, k });
  };
  // the sheet, the keyboard or the window changed size: the sage in focus stays in the free part
  const refocus = () => {
    if (!follow || anim || gest || currentView !== "chart" || !selected) return;
    const { p, k } = follow;
    const a = freeArea();
    if (a.y2 < p.h * k + 12) return; // the card covers nearly everything
    if (Math.abs(a.cx - p.x * k - view.x) + Math.abs(a.cy - p.y * k - view.y) > 2) centreOn(p, k);
  };
  // after a tap on a sage: move the chart only if the card that opened hides him
  const ensureFree = (p) => {
    const a = freeArea(), k = view.k;
    const x = p.x * k + view.x, y = p.y * k + view.y, w = (p.w / 2) * k, h = (p.h / 2) * k;
    if (x - w < a.x1 + 4 || x + w > a.x2 - 4 || y - h < a.y1 + 4 || y + h > a.y2 - 4) centreOn(p, k);
  };
  const fitAll = () => {
    const r = svgSize();
    const W = r.width - colW();
    const k = Math.max(K_MIN, Math.min(W / bounds.w, r.height / bounds.h));
    animateTo({ k, x: (W - bounds.w * k) / 2 - bounds.x * k, y: (r.height - bounds.h * k) / 2 - bounds.y * k });
  };
  const goRow = (row) => {
    const r = svgSize();
    const k = Math.max(view.k, isPhone() ? 0.6 : 0.75);
    // keep the horizontal position, unless the row's content is off screen
    const rowPeople = people.filter((p) => p.row === row);
    const minX = Math.min(...rowPeople.map((p) => p.x - p.w / 2));
    const maxX = Math.max(...rowPeople.map((p) => p.x + p.w / 2));
    let x = view.x * (k / view.k);
    const sx1 = minX * k + x, sx2 = maxX * k + x;
    if (sx2 < 40 || sx1 > r.width - 40) x = r.width / 2 - ((minX + maxX) / 2) * k;
    // put the row on the reading line (40% down), where the current row is taken from
    animateTo({ k, x, y: r.height * readLine() - rowMid(row) * k });
  };

  let moved = false;
  // momentum: a flick keeps the chart gliding, like a scrolled list
  let samples = [], glide = 0;
  const stopGlide = () => {
    cancelAnimationFrame(glide);
    glide = 0;
  };
  const startGlide = () => {
    const now = performance.now();
    const recent = samples.filter((s) => now - s.t < 100);
    if (recent.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const a = recent[0], b = recent[recent.length - 1];
    const dt = Math.max(16, b.t - a.t);
    let vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt; // px per ms
    if (Math.hypot(vx, vy) < 0.15) return;
    let last = now;
    const step = (t) => {
      const ms = Math.min(40, t - last);
      last = t;
      view.x += vx * ms;
      view.y += vy * ms;
      const decay = Math.pow(0.996, ms);
      vx *= decay;
      vy *= decay;
      apply();
      glide = Math.hypot(vx, vy) > 0.02 ? requestAnimationFrame(step) : 0;
    };
    glide = requestAnimationFrame(step);
  };
  // Gestures. On touch screens the browser's own list of touches is read on every event, so a finger that
  // was lifted without notice can never stay "stuck"; a mouse or pen uses pointer events.
  // The chart point under the fingers at the start stays under them all along, for one finger or two.
  const chartEl = $("#chart-view");
  const inZone = (t) => !!t && !!t.closest && !t.closest(".zoom, .legend, .eras-tab");
  let gest = null, pinched = false, frame = 0;
  const applySoon = () => {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; apply(); });
  };
  const measureG = (pts) => {
    const r = svgSize();
    const [a, b] = pts;
    const n = Math.min(2, pts.length);
    return {
      key: pts.slice(0, 2).map((p) => p.id).join(),
      n,
      x: (n === 2 ? (a.x + b.x) / 2 : a.x) - r.left,
      y: (n === 2 ? (a.y + b.y) / 2 : a.y) - r.top,
      d: n === 2 ? Math.max(40, Math.hypot(a.x - b.x, a.y - b.y)) : 0,
    };
  };
  const baseG = (pts) => {
    if (!pts.length) return void (gest = null);
    const m = measureG(pts);
    gest = { ...m, k: view.k, wx: (m.x - view.x) / view.k, wy: (m.y - view.y) / view.k };
    samples = [];
    if (m.n === 2) pinched = moved = true;
  };
  const startG = (pts, first) => {
    stopGlide();
    stopAnim();
    follow = null;
    if (first) moved = pinched = false;
    baseG(pts);
  };
  const moveG = (pts) => {
    if (!pts.length) return;
    const m = measureG(pts);
    if (!gest || gest.key !== m.key) return baseG(pts); // a finger was added or lifted: go on from here, no jump
    if (m.n === 1 && !moved) {
      if (Math.hypot(m.x - gest.x, m.y - gest.y) < 6) return;
      moved = true;
      hideHint();
      return baseG(pts);
    }
    if (m.n === 2) view.k = Math.max(K_MIN, Math.min(K_MAX, (gest.k * m.d) / gest.d));
    view.x = m.x - gest.wx * view.k;
    view.y = m.y - gest.wy * view.k;
    if (m.n === 1) {
      samples.push({ x: m.x, y: m.y, t: performance.now() });
      if (samples.length > 8) samples.shift();
    }
    applySoon();
  };
  const endG = (pts, flick) => {
    if (pts.length) return baseG(pts);
    const glideOn = flick && gest && gest.n === 1 && moved && !pinched;
    gest = null;
    if (glideOn) startGlide();
  };
  const touchPts = (e) => [...e.touches].filter((t) => chartEl.contains(t.target) && inZone(t.target)).map((t) => ({ id: t.identifier, x: t.clientX, y: t.clientY }));
  chartEl.addEventListener("touchstart", (e) => {
    if (!inZone(e.target)) return;
    const pts = touchPts(e);
    startG(pts, pts.length === 1);
  }, { passive: true });
  chartEl.addEventListener("touchmove", (e) => {
    if (!inZone(e.target)) return;
    if (e.cancelable) e.preventDefault();
    moveG(touchPts(e));
  }, { passive: false });
  chartEl.addEventListener("touchend", (e) => { if (inZone(e.target)) endG(touchPts(e), true); });
  chartEl.addEventListener("touchcancel", (e) => { if (inZone(e.target)) endG(touchPts(e), false); });
  let mouseId = null;
  const mousePt = (e) => [{ id: "m", x: e.clientX, y: e.clientY }];
  chartEl.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch" || e.button !== 0 || !inZone(e.target)) return;
    mouseId = e.pointerId;
    startG(mousePt(e), true);
  });
  chartEl.addEventListener("pointermove", (e) => {
    if (e.pointerId !== mouseId) return;
    if (!e.buttons) return endMouse(e); // the button was released outside the window
    moveG(mousePt(e));
    if (moved && !chartEl.hasPointerCapture(e.pointerId)) {
      chartEl.setPointerCapture(e.pointerId);
      svg.classList.add("dragging");
    }
  });
  const endMouse = (e) => {
    if (e.pointerId !== mouseId) return;
    mouseId = null;
    svg.classList.remove("dragging");
    endG([], e.type === "pointerup");
  };
  chartEl.addEventListener("pointerup", endMouse);
  chartEl.addEventListener("pointercancel", endMouse);
  // the click that ends a drag or a pinch is not a click
  chartEl.addEventListener("click", (e) => {
    if (moved && e.detail && inZone(e.target)) {
      e.stopPropagation();
      e.preventDefault();
    }
  }, true);
  // Safari's own page zoom
  for (const t of ["gesturestart", "gesturechange"]) chartEl.addEventListener(t, (e) => e.preventDefault());
  svg.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      stopGlide();
      stopAnim();
      follow = null;
      const r = svgSize();
      if (e.ctrlKey || e.metaKey) {
        zoomAt(view.k * Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top);
      } else {
        const f = e.deltaMode === 1 ? 16 : 1;
        view.x -= (e.shiftKey ? e.deltaY : e.deltaX) * f;
        if (!e.shiftKey) view.y -= e.deltaY * f;
        apply();
      }
      hideHint();
    },
    { passive: false },
  );
  const zoomTo = (k, cx, cy) => {
    const v = animTarget || view; // quick repeated presses add up
    k = Math.max(K_MIN, Math.min(K_MAX, k));
    animateTo({ k, x: cx - ((cx - v.x) * k) / v.k, y: cy - ((cy - v.y) * k) / v.k }, 200);
  };
  svg.addEventListener("dblclick", (e) => {
    if (e.target.closest(".node")) return;
    const r = svgSize();
    zoomTo(view.k * 1.6, e.clientX - r.left, e.clientY - r.top);
  });
  svg.addEventListener("click", (e) => {
    const n = e.target.closest(".node");
    if (n) select(n.dataset.id, { centre: n.classList.contains("ghost") });
    else if (selected) select(null);
  });
  svg.addEventListener("keydown", (e) => {
    const n = e.target.closest(".node");
    if (n && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      select(n.dataset.id, { centre: true });
    }
  });
  // keep keyboard focus on screen
  svg.addEventListener("focusin", (e) => {
    const n = e.target.closest(".node");
    if (!n) return;
    const p = people.find((q) => q.id === n.dataset.id) || byId.get(n.dataset.id);
    const r = svgSize();
    const sx = p.x * view.k + view.x, sy = p.y * view.k + view.y;
    if (sx < 60 || sx > r.width - 60 || sy < 60 || sy > r.height - 60) centreOn(p, view.k);
  });

  $$("[data-zoom]").forEach((b) =>
    b.addEventListener("click", () => {
      const z = b.dataset.zoom;
      if (z === "fit") return fitAll();
      const { cx, cy } = freeArea();
      zoomTo((animTarget || view).k * (z === "in" ? 1.35 : 1 / 1.35), cx, cy);
    }),
  );

  // hover preview (mouse only)
  let hoverId = null;
  gNodes.addEventListener("pointerover", (e) => {
    if (e.pointerType !== "mouse" || gest) return;
    const n = e.target.closest(".node");
    if (!n || n.dataset.id === hoverId) return;
    hoverId = n.dataset.id;
    if (!selected) highlight(people.find((q) => q.id === hoverId));
  });
  gNodes.addEventListener("pointerout", (e) => {
    if (e.pointerType !== "mouse") return;
    const n = e.target.closest(".node");
    if (!n || (e.relatedTarget && n.contains(e.relatedTarget))) return;
    hoverId = null;
    if (!selected) highlight(null);
  });

  // ── edge filters ──
  const edgeOn = new Map(EDGE_TYPES.flatMap((t) => [[t.id, t.on], ...(t.also || []).map((a) => [a, t.on])]));
  edgeOn.set("reign", true);
  function buildLegend() {
    const lp = $("#legend-periods");
    for (const pr of D.periods) {
      const [c, t] = PERIOD_COLOR[pr.id];
      const li = document.createElement("li");
      li.innerHTML = `<span class="sw" style="--c:${c};--t:${t}"></span><span></span>`;
      li.lastChild.textContent = pr.label;
      lp.appendChild(li);
    }
    const et = $("#edge-toggles");
    const sample = {
      teacher: 'stroke="#8f8676" stroke-width="1.6"',
      parent: 'stroke="#5a4532" stroke-width="3"',
      inlaw: 'stroke="#b0712f" stroke-width="2" stroke-dasharray="6 4"',
      kin: 'stroke="#5a4532" stroke-width="2" stroke-dasharray="1.5 4" stroke-linecap="round"',
      peer: 'stroke="#8f8676" stroke-width="2" stroke-dasharray="1.5 5" stroke-linecap="round"',
      succession: 'stroke="#b8891e" stroke-width="2.4" stroke-dasharray="10 5"',
    };
    for (const t of EDGE_TYPES) {
      const li = document.createElement("li");
      li.innerHTML = `<label><input type="checkbox" ${t.on ? "checked" : ""} data-edge="${t.id}"><svg viewBox="0 0 30 10" aria-hidden="true"><path d="M1 5H29" fill="none" ${sample[t.id]}/></svg><span></span></label>`;
      li.querySelector("span").textContent = t.label;
      et.appendChild(li);
    }
    et.addEventListener("change", (e) => {
      const id = e.target.dataset.edge;
      const t = EDGE_TYPES.find((x) => x.id === id);
      edgeOn.set(id, e.target.checked);
      for (const a of t.also || []) edgeOn.set(a, e.target.checked);
      applyEdgeFilter();
    });
    $("#legend").open = false;
    // all or none of the links; clear the roles
    for (const b of document.querySelectorAll(".lg-all button")) b.addEventListener("click", () => {
      const on = b.dataset.v === "1";
      if (b.dataset.all === "edge") {
        for (const c of document.querySelectorAll("#edge-toggles input")) {
          c.checked = on;
          const t = EDGE_TYPES.find((x) => x.id === c.dataset.edge);
          edgeOn.set(t.id, on);
          for (const a of t.also || []) edgeOn.set(a, on);
        }
        applyEdgeFilter();
      } else {
        for (const c of document.querySelectorAll("#role-toggles input")) c.checked = false;
        applyRoleFilter();
      }
    });
    $("#role-toggles").addEventListener("change", applyRoleFilter);
    countRoles();
  }
  // only the holders of the chosen roles stand out
  const ROLE_TEST = {
    nasi: (p) => isNasi(p),
    head: (p) => isHead(p),
    rg: (p) => isRG(p),
    abd: (p) => /אב בית דין/.test(p.role),
    ctx: (p) => isCtx(p),
  };
  function countRoles() {
    for (const c of document.querySelectorAll("#role-toggles input")) {
      const n = people.filter((p) => !p.ghost && ROLE_TEST[c.dataset.role](p)).length;
      c.closest("li").querySelector(".lg-n").textContent = n;
      c.closest("li").hidden = !n;
      if (!n) c.checked = false;
    }
  }
  function applyRoleFilter() {
    const on = [...document.querySelectorAll("#role-toggles input")].filter((c) => c.checked).map((c) => ROLE_TEST[c.dataset.role]);
    svg.classList.toggle("rolef", on.length > 0);
    for (const p of people) p.el?.classList.toggle("rmatch", on.length > 0 && !p.ghost && on.some((f) => f(p)));
    for (const l of links) l.el?.classList.toggle("rmatch", on.length > 0 && !!l.a.el?.classList.contains("rmatch") && !!l.b.el?.classList.contains("rmatch"));
  }
  function applyEdgeFilter() {
    for (const l of links) l.el.classList.toggle("off", !edgeOn.get(l.type));
  }

  // ── highlight & selection ──
  let selected = null;
  let mode = null; // null | "chain" | "down"
  function highlight(p, extra) {
    svg.classList.toggle("focus", !!p);
    $$(".hl", gNodes).forEach((n) => n.classList.remove("hl"));
    $$(".hl, .chain", gEdges).forEach((n) => n.classList.remove("hl", "chain"));
    if (!p) return;
    p.el?.classList.add("hl");
    if (extra) {
      for (const q of extra.nodes) q.el?.classList.add("hl");
      for (const l of extra.links) l.el?.classList.add("hl", ...(extra.chain ? ["chain"] : []));
      return;
    }
    for (const l of p.links) {
      if (!edgeOn.get(l.type) || !l.el) continue;
      l.el.classList.add("hl");
      l.a.el?.classList.add("hl");
      l.b.el?.classList.add("hl");
    }
  }

  // chain back to Shimon HaTzaddik: shortest path over teacher, parent and succession links
  const ROOT = "shimon_hatzadik";
  function chainUp(p) {
    const prev = new Map([[p, null]]);
    const q = [p];
    const up = (x) =>
      x.links
        .filter((l) => l.b === x && (l.type === "teacher" || l.type === "parent" || l.type === "succession"))
        // prefer certain links, then teachers, then the line of the nesiim
        .map((l) => [l, (l.uncertain ? 10 : 0) + (l.type === "teacher" ? 0 : l.type === "parent" ? 1 : 2) + (isNasi(l.a) ? -0.5 : 0)])
        .sort((m, n) => m[1] - n[1])
        .map((m) => m[0]);
    while (q.length) {
      const x = q.shift();
      if (x.id === ROOT) break;
      for (const l of up(x)) {
        if (prev.has(l.a)) continue;
        prev.set(l.a, [x, l]);
        q.push(l.a);
      }
    }
    const root = byId.get(ROOT);
    if (!prev.has(root)) return null;
    const path = [];
    let cur = root;
    while (cur) {
      const step = prev.get(cur);
      path.push({ p: cur, via: step ? step[1] : null });
      cur = step ? step[0] : null;
    }
    return path; // root → … → p
  }
  function downstream(p) {
    const seen = new Set([p]);
    const ls = [];
    const q = [p];
    while (q.length) {
      const x = q.shift();
      for (const l of x.links) {
        if (l.a !== x || !(l.type === "teacher" || l.type === "parent")) continue;
        ls.push(l);
        if (!seen.has(l.b)) {
          seen.add(l.b);
          q.push(l.b);
        }
      }
    }
    return { nodes: [...seen], links: ls };
  }

  function select(id, { centre = true, push = true } = {}) {
    const p = id ? byId.get(id) : null;
    if (selected) selected.el?.classList.remove("sel");
    $$(".card[aria-current]").forEach((c) => c.removeAttribute("aria-current"));
    selected = p;
    mode = null;
    hideHint();
    if (!p) {
      highlight(null);
      closePanel();
      if (push) history.replaceState(null, "", location.pathname + location.search);
      return;
    }
    if (!!p.ctx !== (SET === "royal")) {
      useSet(p.ctx ? "royal" : "main"); // clears the selection
      selected = p;
    }
    if (currentView === "list" && p.ctx) setView("chart");
    p.el.classList.add("sel");
    highlight(p);
    renderPanel(p);
    const card = $(`.card[data-id="${p.id}"]`);
    if (card) card.setAttribute("aria-current", "true");
    if (push) history.replaceState(null, "", "#" + p.id.replace(/_/g, "-"));
    if (currentView === "chart") requestAnimationFrame(() => {
      if (selected !== p) return;
      if (centre) centreOn(p);
      else if (!follow) ensureFree(p);
    });
  }

  // ── panel ──
  const panel = $("#panel");
  function closePanel() {
    follow = null;
    sheetFrac = 0;
    panel.hidden = true;
    panel.classList.remove("expanded");
    panel.style.height = "";
    document.body.classList.remove("panel-on");
  }
  // on phones the card is a bottom sheet: drag its top to resize it, or tap the handle
  const SNAP = [0.34, 0.55, 0.92];
  // the sheet stops under the header, so the search never covers it
  const sheetMax = () => innerHeight - $(".bar").getBoundingClientRect().bottom - 6;
  let sheetFrac = 0;
  function sheetTo(frac) {
    sheetFrac = frac;
    panel.style.height = Math.round(Math.min(frac * innerHeight, sheetMax())) + "px";
    const ex = frac > 0.7;
    panel.classList.toggle("expanded", ex);
    $("#sheet-toggle").setAttribute("aria-expanded", String(ex));
    $("#sheet-toggle").setAttribute("aria-label", ex ? "הקטנת הכרטיס" : "הגדלת הכרטיס");
  }
  // the phone's keyboard opening or closing changes the height of the page
  addEventListener("resize", () => {
    if (!isPhone()) panel.style.height = "";
    else if (sheetFrac && !panel.hidden && !sheetDrag.on) sheetTo(sheetFrac);
  });
  {
    const ro = new ResizeObserver(() => refocus());
    ro.observe(svg);
    ro.observe(panel);
  }
  $("#sheet-toggle").addEventListener("click", () => {
    if (sheetDrag.moved) return;
    sheetTo(panel.classList.contains("expanded") ? SNAP[1] : SNAP[2]);
  });
  const sheetDrag = { y: 0, h: 0, on: false, moved: false, t: 0, v: 0 };
  $(".panel-head").addEventListener("pointerdown", (e) => {
    if (!isPhone() || e.target.closest("button:not(.sheet-toggle), a")) return;
    sheetDrag.on = true;
    sheetDrag.moved = false;
    sheetDrag.y = e.clientY;
    sheetDrag.h = panel.getBoundingClientRect().height;
    sheetDrag.t = e.timeStamp;
    sheetDrag.v = 0;
    panel.classList.add("dragging");
  });
  $(".panel-head").addEventListener("pointermove", (e) => {
    if (!sheetDrag.on) return;
    const dy = e.clientY - sheetDrag.y;
    // capture only once it is a real drag, so a tap on the handle still clicks it
    if (Math.abs(dy) > 4 && !sheetDrag.moved) {
      sheetDrag.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (!sheetDrag.moved) return;
    const dt = e.timeStamp - sheetDrag.t || 1;
    sheetDrag.v = (e.clientY - (sheetDrag.lastY ?? sheetDrag.y)) / dt;
    sheetDrag.lastY = e.clientY;
    sheetDrag.t = e.timeStamp;
    panel.style.height = Math.max(80, Math.min(sheetMax(), sheetDrag.h - dy)) + "px";
  });
  const endDrag = () => {
    if (!sheetDrag.on) return;
    sheetDrag.on = false;
    sheetDrag.lastY = null;
    panel.classList.remove("dragging");
    if (!sheetDrag.moved) return;
    const frac = panel.getBoundingClientRect().height / innerHeight;
    // a quick flick goes one step in its direction
    if (frac < 0.22 || (sheetDrag.v > 1.2 && frac < SNAP[0] + 0.05)) return select(null);
    let target = SNAP.reduce((a, b) => (Math.abs(b - frac) < Math.abs(a - frac) ? b : a));
    if (sheetDrag.v < -0.8) target = SNAP.find((s) => s > frac) ?? SNAP[2];
    if (sheetDrag.v > 0.8) target = [...SNAP].reverse().find((s) => s < frac) ?? SNAP[0];
    sheetTo(target);
    setTimeout(() => (sheetDrag.moved = false), 50);
  };
  $(".panel-head").addEventListener("pointerup", endDrag);
  $(".panel-head").addEventListener("pointercancel", endDrag);
  function chip(p, note, unsure) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip" + (unsure ? " unsure" : "");
    const [c, t] = colorOf(p);
    b.style.setProperty("--c", c);
    b.style.setProperty("--t", t);
    b.dataset.go = p.id;
    b.innerHTML = `<span class="dot" style="--c:${c}"></span><span></span>`;
    b.lastChild.textContent = p.name + (unsure ? " (?)" : "");
    if (note) {
      const s = document.createElement("small");
      s.textContent = note;
      b.appendChild(s);
    }
    return b;
  }
  function relations(p) {
    const R = { teachers: [], students: [], parents: [], children: [], family: [], peers: [], before: [], after: [] };
    for (const l of p.links) {
      const fromMe = l.a === p;
      const o = fromMe ? l.b : l.a;
      const u = !!l.uncertain;
      const [lTo, lFrom] = (l.label || "").split(" / ");
      switch (l.type) {
        case "teacher": (fromMe ? R.students : R.teachers).push([o, l.label && l.label !== "קבלה" ? "" : "", u]); break;
        case "parent": (fromMe ? R.children : R.parents).push([o, "", u]); break;
        case "inlaw": R.family.push([o, fromMe ? "חתנו" : "חותנו", u]); break;
        case "spouse": R.family.push([o, FEMALE.has(o.id) ? "אשתו" : "בעלה", u]); break;
        case "kin": R.family.push([o, fromMe ? lTo || "" : lFrom || lTo || "", u]); break;
        case "peer": R.peers.push([o, l.label || "", u]); break;
        case "succession": (fromMe ? R.after : R.before).push([o, l.label || "", u]); break;
      }
    }
    for (const k in R) {
      const seen = new Map();
      for (const x of R[k]) {
        const old = seen.get(x[0].id);
        if (!old || (old[0].ghost && !x[0].ghost)) seen.set(x[0].id, x);
      }
      R[k] = [...seen.values()];
    }
    return R;
  }
  // everyone else of the same generation, those of the same land first
  function mates(p, R) {
    const known = new Set([p, ...Object.values(R).flat().map((x) => x[0])]);
    const pool = (p.ctx ? SETS.royal : SETS.main).people.filter((o) => o.row === p.row && !known.has(o) && !o.ctx);
    return pool.sort((a, b) => (a.region === p.region ? 0 : 1) - (b.region === p.region ? 0 : 1) || a.idx - b.idx);
  }
  function matesSection(p, R) {
    const list = mates(p, R);
    if (!list.length) return null;
    const s = document.createElement("section");
    s.className = "rel mates";
    const h = document.createElement("h3");
    h.textContent = `בני דורו (${list.length})`;
    const ul = document.createElement("div");
    ul.className = "chips";
    const SHOW = 12;
    list.forEach((o, i) => {
      const c = chip(o, o.region !== p.region && o.region ? (o.region === "BV" ? "בבל" : "א״י") : "", false);
      if (i >= SHOW) c.hidden = true;
      ul.appendChild(c);
    });
    s.append(h, ul);
    if (list.length > SHOW) {
      const more = document.createElement("button");
      more.type = "button";
      more.className = "linkish";
      more.textContent = `הצגת כל ${list.length} בני הדור`;
      more.addEventListener("click", () => {
        ul.querySelectorAll("[hidden]").forEach((c) => (c.hidden = false));
        more.remove();
      });
      s.appendChild(more);
    }
    return s;
  }
  // ── stories: a simple retelling, or the original text, with its source ──
  let storyMode = localStorage.getItem("dorot-story-mode") === "src" ? "src" : "easy";
  // ── stories: a gallery of cards; each card opens the story page ──
  const KIND = [["בבלי", "בבלי"], ["ירושלמי", "ירושלמי"], ["זוהר", "זוהר"]];
  function storyKind(st) {
    if (st.src[0] && st.src[0].cat) return st.src[0].cat;
    if (st.kind) return st.kind;
    const he = (st.src[0] && st.src[0].he) || "";
    for (const [k, label] of KIND) if (he.startsWith(k)) return label;
    return "מדרש";
  }
  const storyRef = (st) => (st.src[0] && st.src[0].he) || "";
  function storyCover(st, p, big = false) {
    const box = document.createElement("div");
    box.className = "sg-img" + (big ? " big" : "");
    const [c, t] = colorOf(p);
    box.style.setProperty("--c", c);
    box.style.setProperty("--t", t);
    if (st.img) {
      const im = document.createElement("img");
      im.src = st.img;
      im.alt = "";
      im.loading = "lazy";
      box.appendChild(im);
    } else {
      // until the picture exists: a quiet cover with the story's first letter
      const glyph = document.createElement("span");
      glyph.className = "sg-glyph";
      glyph.setAttribute("aria-hidden", "true");
      glyph.textContent = (st.title.replace(/[^\u05d0-\u05ea]/g, "")[0]) || "ס";
      box.appendChild(glyph);
    }
    const tag = document.createElement("span");
    tag.className = "sg-tag";
    tag.textContent = storyKind(st);
    box.appendChild(tag);
    return box;
  }
  function renderStories(p, body, page = false) {
    const list = D.stories[p.id];
    if (!list || !list.length) return;
    const s = document.createElement("section");
    s.className = "sgal" + (page ? " on-page" : "");
    const head = document.createElement("div");
    head.className = "sg-head";
    const h = document.createElement(page ? "h2" : "h3");
    h.textContent = "מדור סיפורים";
    const n = document.createElement("span");
    n.className = "sg-n";
    n.textContent = list.length === 1 ? "סיפור אחד" : `${list.length} סיפורים`;
    const nav = document.createElement("div");
    nav.className = "sg-scroll";
    const row = document.createElement("div");
    row.className = "sg-row";
    row.setAttribute("role", "list");
    for (const [dir, label, ico] of [[1, "הקודמים", "→"], [-1, "הבאים", "←"]]) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "sg-arrow";
      b.textContent = ico;
      b.setAttribute("aria-label", "לסיפורים " + label);
      // RTL: the row scrolls with negative scrollLeft, so "next" goes left
      b.addEventListener("click", () => row.scrollBy({ left: dir * row.clientWidth * 0.8, behavior: "smooth" }));
      nav.appendChild(b);
    }
    head.append(h, n, nav);
    list.forEach((st, i) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "sg-card";
      card.setAttribute("role", "listitem");
      card.setAttribute("aria-label", `${st.title}. סיפור ${i + 1} מתוך ${list.length}`);
      const cover = storyCover(st, p);
      const t = document.createElement("span");
      t.className = "sg-title";
      t.textContent = st.title;
      const r = document.createElement("span");
      r.className = "sg-ref";
      r.textContent = storyRef(st);
      card.append(cover, t, r);
      card.addEventListener("click", () => openStory(p, i, cover));
      row.appendChild(card);
    });
    s.append(head, row);
    body.appendChild(s);
  }

  // a foreign ruler: the stories, told about the sages, in which he appears
  function renderMentions(p, body, page = false) {
    if (!p.foreign) return;
    const keys = [p.name, ...(p.aliases || [])].map(snorm).filter((k) => k.length > 2);
    const words = (h) => " " + h + " ";
    const found = allStories().filter((x) => Math.abs(x.row - p.row) <= 3 && keys.some((k) => words(x.hay).includes(" " + k + " ")));
    if (!found.length) return;
    const s = document.createElement("section");
    s.className = "sgal" + (page ? " on-page" : "");
    const head = document.createElement("div");
    head.className = "sg-head";
    const h = document.createElement(page ? "h2" : "h3");
    h.textContent = "בסיפורי החכמים";
    const n = document.createElement("span");
    n.className = "sg-n";
    n.textContent = found.length === 1 ? "סיפור אחד" : `${found.length} סיפורים`;
    head.append(h, n);
    const row = document.createElement("div");
    row.className = "sg-row";
    row.setAttribute("role", "list");
    for (const x of found) row.appendChild(stvCard(x));
    s.append(head, row);
    body.appendChild(s);
  }

  // the story page: picture, title, simple language or the original, and the way to the next story
  const sv = $("#story-view");
  let svOf = null, svIdx = 0, svReturn = null, svFrom = null;
  const vt = (fn) => (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches ? document.startViewTransition(fn) : fn());
  function fillStory(p, i) {
    const list = D.stories[p.id];
    const st = list[i];
    svOf = p;
    svIdx = i;
    const [c, t] = colorOf(p);
    sv.style.setProperty("--c", c);
    sv.style.setProperty("--t", t);
    $("#sv-who").textContent = svFrom === "stories" ? "מדור הסיפורים" : p.name;
    $("#sv-count").textContent = `${i + 1} מתוך ${list.length}`;
    $("#sv-prev").disabled = i === 0;
    $("#sv-next").disabled = i === list.length - 1;
    const hero = $("#sv-hero");
    hero.textContent = "";
    hero.appendChild(storyCover(st, p, true));
    $("#sv-kicker").textContent = `מדור סיפורים · ${p.name}`;
    $("#sv-title").textContent = st.title;
    const easy = $("#sv-easy");
    easy.textContent = "";
    if (st.intro) {
      const box = hx("aside", "sv-intro");
      box.appendChild(hx("b", null, "רקע"));
      for (const line of st.intro) box.appendChild(rich(hx("p"), line));
      easy.appendChild(box);
    }
    // "== x" is a scene heading
    for (const line of st.text) {
      if (line.startsWith("== ")) { easy.appendChild(hx("h3", "sv-scene", line.slice(3))); continue; }
      easy.appendChild(rich(hx("p"), line));
    }
    if (st.lesson) {
      const les = document.createElement("p");
      les.className = "sv-lesson";
      const b = document.createElement("b");
      b.textContent = "המסר";
      les.append(b, " ");
      rich(les, st.lesson);
      easy.appendChild(les);
    }
    if (st.by) easy.appendChild(hx("p", "sv-by", "הביאור על פי: " + st.by));
    if (st.see) {
      const more = hx("p", "sv-by", "להרחבה, ראו גם: ");
      st.see.forEach((s, i) => {
        const a = hx("a", null, s.he);
        a.href = s.url;
        a.target = "_blank";
        a.rel = "noopener";
        more.append(i ? "; " : "", a);
      });
      easy.appendChild(more);
    }
    const orig = $("#sv-src");
    orig.textContent = "";
    for (const src of st.src) {
      const q = document.createElement("blockquote");
      q.textContent = src.text;
      orig.appendChild(q);
    }
    const foot = $("#sv-ref");
    foot.textContent = "";
    foot.append("מקור: ");
    st.src.forEach((src, k) => {
      if (k) foot.append(" · ");
      const a = document.createElement("a");
      a.href = src.url;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = src.he;
      a.title = "פתיחת המקור בספריא";
      foot.appendChild(a);
    });
    setStoryMode(storyMode);
    // the people of the story: each one opens in the tree
    const ppl = storyPeople(p, st);
    const pl = $("#sv-people-list");
    pl.textContent = "";
    for (const o of ppl) pl.appendChild(chip(o, o === p ? "בעל הסיפור" : o.ctx ? shortRole(o) : "", false));
    $("#sv-people").hidden = !ppl.length;
    // all the stories of this sage, the current one marked
    const more = $("#sv-more");
    more.textContent = "";
    if (list.length > 1) {
      const hd = document.createElement("h2");
      hd.id = "sv-more-h";
      hd.textContent = `כל הסיפורים על ${p.name}`;
      const n = document.createElement("span");
      n.className = "sg-n";
      n.textContent = `${list.length} סיפורים`;
      hd.appendChild(n);
      const row = document.createElement("div");
      row.className = "sv-all";
      row.setAttribute("role", "list");
      list.forEach((x, j) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "sv-pick" + (j === i ? " cur" : "");
        b.setAttribute("role", "listitem");
        if (j === i) b.setAttribute("aria-current", "true");
        const k = document.createElement("span");
        k.className = "sv-pick-k";
        k.textContent = j === i ? "הסיפור הנוכחי" : `סיפור ${j + 1}`;
        const tt = document.createElement("span");
        tt.className = "sv-pick-t";
        tt.textContent = x.title;
        b.append(storyCover(x, p), k, tt);
        if (j !== i) b.addEventListener("click", () => goStory(j));
        row.appendChild(b);
      });
      more.append(hd, row);
      requestAnimationFrame(() => {
        const cur = row.querySelector(".cur");
        if (cur) row.scrollLeft += cur.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - cur.clientWidth) / 2;
      });
    }
    $("#sv-scroll").scrollTop = 0;
    history.replaceState(null, "", `#story/${p.id.replace(/_/g, "-")}/${i + 1}`);
  }
  // who appears in a story: the names of the sages of nearby generations (and the kings and priests of the time)
  // the generations of the two lands run side by side: compare people by time, not by row
  let chronOf = null;
  const chron = (o) => {
    if (!chronOf) {
      const a1 = D.gens.find((g) => g.id === "A1").row;
      chronOf = new Map(D.gens.map((g) => {
        const m = g.id.match(/^[AB](\d)$/);
        return [g.id, m ? a1 - 1 + Number(m[1]) : g.row];
      }));
    }
    return chronOf.get(o.gen) ?? o.row;
  };
  let nameKeys = null;
  function storyPeople(p, st) {
    if (!nameKeys) {
      // words that are names but also plain words, or the name of someone else in the Bible
      const SKIP = new Set(["רבי", "רב", "רבן", "מר", "רבנו", "רבינו", "אבא", "הלל", "בני", "אחר", "לוי", "נחמני", "ישוע", "אבימי", "רבי אבא"].map((x) => snorm(x)));
      const clean = (t) => snorm(t).replace(/[^\u05d0-\u05ea ]/g, " ").replace(/\s+/g, " ").trim();
      nameKeys = [];
      for (const o of ALL) {
        const full = new Set([o.name, o.name.replace(/\s*\(.*?\)\s*/g, " "), ...(o.aliases || [])].map(clean));
        for (const k of full) if (k.length >= 3 && !SKIP.has(k)) nameKeys.push([k, o, false]);
        // a short form: "רבי יהושע" for "רבי יהושע בן חנניה", "אלכסנדר" for "אלכסנדר מוקדון"
        const w = clean(o.name.replace(/\s*\(.*?\)\s*/g, " ")).split(" ");
        if (/^(רבי|רב|רבנ|מר)$/.test(w[0]) && w.length >= 3) { const sk = w.slice(0, 2).join(" "); if (!SKIP.has(sk)) nameKeys.push([sk, o, true]); }
        if (o.foreign && w.length >= 2 && w[0].length >= 4) nameKeys.push([w[0], o, true]);
      }
      nameKeys.sort((x, y) => y[0].length - x[0].length);
    }
    const t0 = chron(p);
    const prep = (arr) => " " + snorm(arr.join(" ")).replace(/[^\u05d0-\u05ea ]/g, " ").replace(/\s+/g, " ") + " ";
    // one-word names (רבא, עולא) only in the plain retelling: in the Aramaic, "רבא" is also "great"
    let hay = prep([st.title, ...(st.text || []).map(bare), ...st.src.map((x) => x.text || "")]);
    let easy = prep([st.title, ...(st.text || []).map(bare)]);
    const tied = (o) => o.links.some((l) => found.has((l.a === o ? l.b : l.a).id));
    const found = new Map([[p.id, p]]);
    const done = new Set();
    for (const [k] of nameKeys) {
      if (done.has(k)) continue;
      done.add(k);
      // a name may stand with a prefix letter: ו, ד, ל, ש, ה, ב, מ, כ
      const re = new RegExp(" [ודלשה]?" + k + "(?= )", "g");
      const owners = nameKeys.filter((x) => x[0] === k);
      const isShort = owners.some((x) => x[2]);
      // a one-word name, or a short form, counts only in the retelling, where we know whom it means
      if (!re.test(!k.includes(" ") || isShort ? easy : hay)) continue;
      re.lastIndex = 0;
      const win = isShort ? 2 : 4;
      // nearer in time is likelier; a teacher, pupil or kin of someone in the story, likelier still
      const score = (o) => Math.abs(chron(o) - t0) - (tied(o) ? 1.5 : 0);
      const near = [...new Set(owners.map((x) => x[1]))].filter((o) => Math.abs(chron(o) - t0) <= win)
        .sort((m, n) => score(m) - score(n));
      hay = hay.replace(re, " · ");
      easy = easy.replace(re, " · ");
      if (!near.length) continue;
      if (near.includes(p)) continue;
      // two people of that name equally likely: we cannot tell which one, so neither is named
      if (near.length > 1 && score(near[0]) === score(near[1])) continue;
      found.set(near[0].id, near[0]);
    }
    return [...found.values()];
  }

  function setStoryMode(m) {
    storyMode = m;
    localStorage.setItem("dorot-story-mode", m);
    sv.classList.toggle("src", m === "src");
    for (const b of sv.querySelectorAll(".sv-seg button")) b.setAttribute("aria-pressed", String(b.dataset.mode === m));
  }
  for (const b of sv.querySelectorAll(".sv-seg button")) b.addEventListener("click", () => setStoryMode(b.dataset.mode));
  function openStory(p, i, fromCover) {
    svReturn = document.activeElement;
    if (fromCover) fromCover.style.viewTransitionName = "story-cover";
    const t = vt(() => {
      if (fromCover) fromCover.style.viewTransitionName = "";
      fillStory(p, i);
      sv.hidden = false;
      document.body.classList.add("story-on");
      const hero = $("#sv-hero .sg-img");
      if (hero) hero.style.viewTransitionName = "story-cover";
    });
    const done = () => {
      const hero = $("#sv-hero .sg-img");
      if (hero) hero.style.viewTransitionName = "";
      $("#sv-back").focus({ preventScroll: true });
    };
    if (t && t.finished) t.finished.then(done, done);
    else done();
  }
  function goStory(j) {
    const list = svOf && D.stories[svOf.id];
    if (!list || !list[j]) return;
    sv.dataset.dir = j > svIdx ? "next" : "prev";
    vt(() => fillStory(svOf, j));
  }
  function closeStory(restore = true) {
    if (sv.hidden) return;
    vt(() => {
      sv.hidden = true;
      document.body.classList.remove("story-on");
    });
    if (svFrom === "stories" && currentView === "stories") history.replaceState(null, "", "#stories");
    else if (svOf) history.replaceState(null, "", (pageOf === svOf && !page.hidden ? "#page/" : "#") + svOf.id.replace(/_/g, "-"));
    svFrom = null;
    if (restore && svReturn && svReturn.focus) svReturn.focus({ preventScroll: true });
  }
  $("#sv-back").addEventListener("click", () => closeStory());
  $("#sv-people-list").addEventListener("click", (e) => {
    const b = e.target.closest("[data-go]");
    if (!b) return;
    const o = byId.get(b.dataset.go);
    closeStory(false);
    if (!page.hidden) closePage();
    if (currentView !== "chart") setView("chart");
    select(o.id, { centre: false });
    focusSearched(o);
  });
  $("#sv-prev").addEventListener("click", () => goStory(svIdx - 1));
  $("#sv-next").addEventListener("click", () => goStory(svIdx + 1));
  sv.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault(); closeStory(); }
    else if (e.key === "ArrowLeft" && !e.target.closest("button.seg-b")) goStory(svIdx + 1);
    else if (e.key === "ArrowRight") goStory(svIdx - 1);
  });
  // swipe between stories on touch screens
  {
    let x0 = null, y0 = 0;
    // a finger on a row that scrolls sideways is scrolling it, not turning the page
    const onRow = (t) => {
      for (let n = t; n && n !== sv; n = n.parentElement)
        if (n.scrollWidth > n.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true;
      return !!(t.closest && t.closest(".sv-more"));
    };
    sv.addEventListener("touchstart", (e) => {
      if (e.touches.length > 1 || onRow(e.target)) { x0 = null; return; }
      x0 = e.touches[0].clientX;
      y0 = e.touches[0].clientY;
    }, { passive: true });
    sv.addEventListener("touchcancel", () => { x0 = null; });
    sv.addEventListener("touchend", (e) => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) goStory(svIdx + (dx > 0 ? 1 : -1));
    }, { passive: true });
  }

  // ── the full page of a sage ──
  const page = $("#sage-page");
  let pageOf = null;
  function openPage(p, push = true) {
    pageOf = p;
    const [c, tint] = colorOf(p);
    page.style.setProperty("--c", c);
    page.style.setProperty("--t", tint);
    const inner = $("#sp-inner");
    inner.textContent = "";
    const mk = (tag, cls, text) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      return e;
    };
    // hero
    const hero = mk("header", "sp-hero");
    const row = D.rows[p.row];
    hero.append(mk("p", "sp-gen", `${p.genLabel} · ${p.genYears}`));
    const h1 = mk("h1", null, p.name);
    h1.id = "sp-name";
    hero.appendChild(h1);
    if (p.aliases.length) hero.appendChild(mk("p", "sp-alias", "נקרא גם: " + p.aliases.join(", ")));
    const facts = mk("dl", "sp-facts");
    for (const [k, v] of [["שנים", p.years], ["מקום", p.place], ["ארץ", p.region === "BV" ? "בבל" : "ארץ ישראל"], ["תפקיד", p.role]]) {
      if (!v) continue;
      const d = mk("div");
      d.append(mk("dt", null, k), mk("dd", null, v));
      facts.appendChild(d);
    }
    hero.appendChild(facts);
    if (p.note) hero.appendChild(mk("p", "sp-lede", p.note));
    const acts = mk("div", "sp-actions");
    const bTree = mk("button", "btn primary", "הצגה בעץ");
    bTree.type = "button";
    bTree.addEventListener("click", () => {
      closePage();
      setView(p.ctx ? "royal" : "chart");
      select(p.id, { centre: true });
    });
    acts.appendChild(bTree);
    if (typeof openMapAt === "function" && p.place) {
      const bMap = mk("button", "btn", "במפה");
      bMap.type = "button";
      bMap.addEventListener("click", () => { closePage(); openMapAt(p); });
      acts.appendChild(bMap);
    }
    const q = encodeURIComponent(plainName(p.name));
    for (const [label, href] of [
      ["ויקיפדיה", `https://he.wikipedia.org/w/index.php?search=${q}&title=%D7%9E%D7%99%D7%95%D7%97%D7%93:%D7%97%D7%99%D7%A4%D7%95%D7%A9&go=%D7%9C%D7%A2%D7%A8%D7%9A`],
      ["חיפוש בספריא", `https://www.sefaria.org.il/search?q=${q}&tab=text`],
    ]) {
      const a = mk("a", "btn ghost-link", label);
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener";
      acts.appendChild(a);
    }
    hero.appendChild(acts);
    inner.appendChild(hero);

    const grid = mk("div", "sp-grid");
    const main = mk("div", "sp-main");
    const side = mk("aside", "sp-side");
    const bio = (D.bios || {})[p.id];
    if (bio) {
      const sb = mk("section", "sp-bio");
      sb.setAttribute("aria-labelledby", "sp-bio-h");
      const h = mk("h2", null, ["bruria", "yalta", "rachel", "bat_chisda", "choma", "shlomtzion", "alexandra"].includes(p.id) ? "סיפור חייה" : "סיפור חייו");
      h.id = "sp-bio-h";
      sb.appendChild(h);
      for (const para of bio) sb.appendChild(rich(mk("p"), para));
      main.appendChild(sb);
    }
    if ((D.stories[p.id] || []).length) renderStories(p, main, true);
    else if (!p.foreign) main.appendChild(mk("p", "sp-empty", "עדיין לא נאספו כאן סיפורים על חכם זה."));
    renderMentions(p, main, true);
    renderQuotes(p, main, true);

    // the generation and what happened in it
    const e = eraByRow.get(p.row);
    const era = mk("section", "sp-era");
    era.append(mk("h2", null, "התקופה"), mk("p", "sp-era-title", `${row.label} · ${row.years}`));
    if (e) {
      if (e.chapter) renderChapter(e.chapter, era, false);
      const dl = mk("dl", "sp-era-dl");
      for (const [k, v] of [["גדולי הדור", e.leaders], ["השלטון", e.rulers]]) {
        if (!v) continue;
        dl.append(mk("dt", null, k), mk("dd", null, v));
      }
      era.appendChild(dl);
      const ul = mk("ul");
      for (const ev of e.events) ul.appendChild(mk("li", null, ev));
      era.appendChild(ul);
    }
    const bEra = mk("button", "linkish", "כל פרטי הדור");
    bEra.type = "button";
    bEra.addEventListener("click", () => openEra(p.row));
    era.appendChild(bEra);
    side.appendChild(era);

    const R = relations(p);
    const sec = (title, arr) => {
      if (!arr.length) return;
      const s = mk("section", "rel");
      const ul = mk("div", "chips");
      arr.sort((x, y) => x[0].row - y[0].row);
      for (const [o, note, u] of arr) ul.appendChild(chip(o, note, u));
      s.append(mk("h3", null, title), ul);
      side.appendChild(s);
    };
    sec("רבותיו", R.teachers);
    sec("תלמידיו", R.students);
    sec("אביו", R.parents);
    sec("ילדיו", R.children);
    sec("משפחה", R.family);
    sec("חבריו ובני הפלוגתא שלו", R.peers);
    sec("קודמו בתפקיד", R.before);
    sec("ממשיכו בתפקיד", R.after);
    const ms = matesSection(p, R);
    if (ms) side.appendChild(ms);

    const chain = chainUp(p);
    if (chain && chain.length > 1) {
      const s = mk("section", "sp-chain");
      s.appendChild(mk("h3", null, "שרשרת הקבלה משמעון הצדיק"));
      const ol = mk("ol");
      for (const { p: x } of chain) {
        const li = mk("li");
        const b = mk("button", x === p ? "here" : "", x.name);
        b.type = "button";
        b.dataset.go = x.id;
        b.style.setProperty("--c", colorOf(x)[0]);
        li.appendChild(b);
        ol.appendChild(li);
      }
      s.appendChild(ol);
      side.appendChild(s);
    }
    grid.append(main, side);
    inner.appendChild(grid);

    // neighbours in the same generation, in the order of the tree
    const same = (p.ctx ? SETS.royal : SETS.main).people.filter((x) => x.row === p.row);
    same.sort((a, b) => (b.x ?? 0) - (a.x ?? 0));
    const i = same.indexOf(p);
    const nav = (btn, x, arrow) => {
      btn.hidden = !x;
      if (!x) return;
      btn.textContent = "";
      btn.append(arrow === "→" ? arrow + " " : "", x.name, arrow === "←" ? " " + arrow : "");
      btn.onclick = () => openPage(x);
    };
    nav($("#sp-prev"), same[i - 1], "→");
    nav($("#sp-next"), same[i + 1], "←");

    page.hidden = false;
    document.body.classList.add("page-on");
    page.scrollTop = 0;
    page.focus({ preventScroll: true });
    if (push) history.replaceState(null, "", "#page/" + p.id.replace(/_/g, "-"));
  }
  function closePage() {
    if (page.hidden) return;
    page.hidden = true;
    document.body.classList.remove("page-on");
    if (pageOf) history.replaceState(null, "", "#" + pageOf.id.replace(/_/g, "-"));
  }
  $("[data-close-page]").addEventListener("click", () => {
    const p = pageOf;
    closePage();
    if (p && selected !== p) select(p.id, { centre: true });
  });
  page.addEventListener("click", (e) => {
    const b = e.target.closest("[data-go]");
    if (b) openPage(byId.get(b.dataset.go));
  });
  page.addEventListener("keydown", (e) => {
    if (e.key === "Escape") $("[data-close-page]").click();
  });
  $("#open-page").addEventListener("click", () => selected && openPage(selected));

  function renderPanel(p) {
    const [c, t] = colorOf(p);
    panel.style.setProperty("--c", c);
    panel.style.setProperty("--t", t);
    $("#p-gen").textContent = p.genLabel;
    $("#p-name").textContent = p.name;
    $("#p-aliases").textContent = p.aliases.length ? "נקרא גם: " + p.aliases.join(", ") : "";
    const body = $("#p-body");
    body.textContent = "";

    const dl = document.createElement("dl");
    dl.className = "facts";
    const fact = (k, v) => {
      if (!v) return;
      const dt = document.createElement("dt");
      dt.textContent = k;
      const dd = document.createElement("dd");
      dd.textContent = v;
      dl.append(dt, dd);
    };
    fact("תקופה", p.genYears + (p.genYears.includes("לפנה") ? "" : " לספירה"));
    fact("שנים", p.years);
    fact("ארץ", p.region === "BV" ? "בבל" : "ארץ ישראל");
    fact("מקום", p.place);
    fact("תפקיד", p.role);
    body.appendChild(dl);

    if (p.note) {
      const n = document.createElement("p");
      n.className = "note";
      n.textContent = p.note;
      body.appendChild(n);
    }

    renderStories(p, body);
    renderMentions(p, body);
    renderQuotes(p, body);

    const R = relations(p);
    const sec = (title, arr) => {
      if (!arr.length) return;
      const s = document.createElement("section");
      s.className = "rel";
      const h = document.createElement("h3");
      h.textContent = title;
      const ul = document.createElement("div");
      ul.className = "chips";
      arr.sort((x, y) => x[0].row - y[0].row);
      for (const [o, note, u] of arr) ul.appendChild(chip(o, note, u));
      s.append(h, ul);
      body.appendChild(s);
    };
    sec("רבותיו", R.teachers);
    sec("תלמידיו", R.students);
    sec("אביו", R.parents);
    sec("ילדיו", R.children);
    sec("משפחה", R.family);
    sec("חבריו ובני הפלוגתא שלו", R.peers);
    sec("קודמו בתפקיד", R.before);
    sec("ממשיכו בתפקיד", R.after);
    const ms = matesSection(p, R);
    if (ms) body.appendChild(ms);

    // actions
    const act = document.createElement("div");
    act.className = "actions";
    const chain = chainUp(p);
    const btnChain = document.createElement("button");
    btnChain.className = "btn";
    btnChain.type = "button";
    btnChain.setAttribute("aria-pressed", "false");
    btnChain.textContent = "שרשרת הקבלה עד שמעון הצדיק";
    const down = downstream(p);
    const btnDown = document.createElement("button");
    btnDown.className = "btn";
    btnDown.type = "button";
    btnDown.setAttribute("aria-pressed", "false");
    btnDown.textContent = `כל ממשיכיו (${down.nodes.length - 1})`;
    const btnShow = document.createElement("button");
    btnShow.className = "btn";
    btnShow.type = "button";
    btnShow.textContent = "הצגה בתרשים";
    if (chain && p.id !== ROOT) act.appendChild(btnChain);
    if (down.nodes.length > 1) act.appendChild(btnDown);
    act.appendChild(btnShow);
    body.appendChild(act);

    const chainBox = document.createElement("div");
    body.appendChild(chainBox);

    const setMode = (m) => {
      mode = mode === m ? null : m;
      btnChain.setAttribute("aria-pressed", String(mode === "chain"));
      btnDown.setAttribute("aria-pressed", String(mode === "down"));
      chainBox.textContent = "";
      if (mode === "chain") {
        highlight(p, { nodes: chain.map((s) => s.p), links: chain.filter((s) => s.via).map((s) => s.via), chain: true });
        const ol = document.createElement("ol");
        ol.className = "chain";
        for (const s of chain) {
          const li = document.createElement("li");
          li.style.setProperty("--c", colorOf(s.p)[0]);
          const b = document.createElement("button");
          b.type = "button";
          b.dataset.go = s.p.id;
          b.textContent = s.p.name;
          const sm = document.createElement("small");
          sm.textContent = s.p.genLabel;
          li.append(b, sm);
          ol.appendChild(li);
        }
        const h = document.createElement("h3");
        h.className = "rel";
        h.style.cssText = "font-size:13px;color:var(--ink-3);margin:4px 0 6px";
        h.textContent = `${chain.length - 1} שלבים משמעון הצדיק עד ${p.name}`;
        chainBox.append(h, ol);
      } else if (mode === "down") {
        highlight(p, down);
      } else highlight(p);
      if (mode && currentView === "chart") {
        const ns = mode === "chain" ? chain.map((s) => s.p) : down.nodes;
        fitNodes(ns);
      }
    };
    btnChain.addEventListener("click", () => setMode("chain"));
    btnDown.addEventListener("click", () => setMode("down"));
    btnShow.addEventListener("click", () => {
      setView("chart");
      requestAnimationFrame(() => centreOn(p));
    });

    const ext = document.createElement("div");
    ext.className = "ext";
    const q = encodeURIComponent(plainName(p.name));
    ext.innerHTML = `<a target="_blank" rel="noopener" href="https://he.wikipedia.org/w/index.php?search=${q}&title=%D7%9E%D7%99%D7%95%D7%97%D7%93:%D7%97%D7%99%D7%A4%D7%95%D7%A9&go=%D7%9C%D7%A2%D7%A8%D7%9A">ויקיפדיה</a><a target="_blank" rel="noopener" href="https://www.sefaria.org.il/search?q=${q}&tab=sheet">חיפוש בספריא</a>`;
    if (!isCtx(p) || /מלך|מלכה/.test(p.role)) body.appendChild(ext);

    panel.hidden = false;
    document.body.classList.add("panel-on");
    body.scrollTop = 0;
  }
  function fitNodes(ns) {
    const r = svgSize();
    let x1 = Infinity, x2 = -Infinity, y1 = Infinity, y2 = -Infinity;
    for (const n of ns) {
      x1 = Math.min(x1, n.x - n.w / 2);
      x2 = Math.max(x2, n.x + n.w / 2);
      y1 = Math.min(y1, n.y - n.h);
      y2 = Math.max(y2, n.y + n.h);
    }
    let W = r.width, H = r.height, ox = 0;
    if (panelOpen()) {
      if (isPhone()) H = r.height - panel.getBoundingClientRect().height;
      else { W = r.width - panel.getBoundingClientRect().width; ox = r.width - W; }
    }
    const k = Math.max(K_MIN, Math.min(1.1, (W - 80) / (x2 - x1), (H - 80) / (y2 - y1)));
    animateTo({ k, x: ox + W / 2 - ((x1 + x2) / 2) * k, y: H / 2 - ((y1 + y2) / 2) * k });
  }

  panel.addEventListener("click", (e) => {
    const b = e.target.closest("[data-go]");
    if (b) {
      select(b.dataset.go, { centre: true });
      $("#p-name").focus({ preventScroll: true });
    }
  });
  $("[data-close-panel]").addEventListener("click", () => {
    const last = selected;
    select(null);
    if (last) (currentView === "chart" ? last.el : $(`.card[data-id="${last.id}"]`))?.focus({ preventScroll: true });
  });

  // ── search ──
  const qInput = $("#q");
  const qList = $("#q-results");
  const index = ALL.map((p) => ({ p, keys: [p.name, ...p.aliases].map(norm) }));
  let qSel = 0, qItems = [];
  function search(text) {
    const t = norm(text);
    if (!t) return [];
    const scored = [];
    for (const { p, keys } of index) {
      let best = -1;
      for (const k of keys) {
        if (k === t) best = Math.max(best, 100);
        else if (k.startsWith(t)) best = Math.max(best, 80);
        else if (k.split(" ").some((w) => w.startsWith(t))) best = Math.max(best, 60);
        else if (k.includes(t)) best = Math.max(best, 40);
      }
      if (best >= 0) scored.push([best - p.name.length / 100, p]);
    }
    return scored.sort((a, b) => b[0] - a[0]).slice(0, 10).map((s) => s[1]);
  }
  function renderResults() {
    qList.textContent = "";
    if (!qInput.value.trim()) {
      qList.hidden = true;
      qInput.setAttribute("aria-expanded", "false");
      return;
    }
    if (!qItems.length) {
      const li = document.createElement("li");
      li.className = "empty";
      li.textContent = "לא נמצא חכם בשם הזה בתרשים";
      qList.appendChild(li);
    }
    qItems.forEach((p, i) => {
      const li = document.createElement("li");
      li.id = "qr-" + i;
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", String(i === qSel));
      li.dataset.id = p.id;
      li.innerHTML = `<span class="dot" style="--c:${colorOf(p)[0]}"></span><span class="r-name"></span><span class="r-gen"></span>`;
      li.querySelector(".r-name").textContent = p.name;
      li.querySelector(".r-gen").textContent = p.genLabel;
      qList.appendChild(li);
    });
    qList.hidden = false;
    qInput.setAttribute("aria-expanded", "true");
    qInput.setAttribute("aria-activedescendant", qItems.length ? "qr-" + qSel : "");
  }
  const choose = (p) => {
    qInput.value = "";
    qItems = [];
    renderResults();
    qInput.blur();
    if (currentView !== "chart" && currentView !== "list") setView("chart");
    select(p.id, { centre: false });
    if (currentView === "list") $(`.card[data-id="${p.id}"]`)?.scrollIntoView({ block: "center" });
    else focusSearched(p);
  };
  // a name found by search: the sheet stays low, the tree zooms in on the sage, and his box pulses
  function focusSearched(p) {
    if (isPhone() && !panel.hidden) sheetTo(SNAP[0]);
    requestAnimationFrame(() => {
      const a = freeArea();
      centreOn(p, Math.min(isPhone() ? 1.15 : 1.25, (a.x2 - a.x1 - 24) / p.w));
      const n = p.el;
      if (!n) return;
      n.classList.remove("pulse");
      void n.getBoundingClientRect();
      n.classList.add("pulse");
      setTimeout(() => n.classList.remove("pulse"), 2400);
    });
  }
  qInput.addEventListener("input", () => {
    qItems = search(qInput.value);
    qSel = 0;
    renderResults();
  });
  qInput.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!qItems.length) return;
      qSel = (qSel + (e.key === "ArrowDown" ? 1 : -1) + qItems.length) % qItems.length;
      renderResults();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (qItems[qSel]) choose(qItems[qSel]);
    } else if (e.key === "Escape") {
      qInput.value = "";
      qItems = [];
      renderResults();
    }
  });
  // choose on the click, not on the touch: otherwise the list closes under the finger,
  // and the click lands on the generation strip beneath it and sends the tree away
  for (const t of ["pointerdown", "mousedown"]) qList.addEventListener(t, (e) => e.preventDefault()); // keep the keyboard until then
  qList.addEventListener("click", (e) => {
    const li = e.target.closest("li[data-id]");
    if (!li) return;
    choose(byId.get(li.dataset.id));
  });
  qInput.addEventListener("blur", () => setTimeout(() => {
    qList.hidden = true;
    qInput.setAttribute("aria-expanded", "false");
  }, 120));
  qInput.addEventListener("focus", () => { if (qInput.value.trim()) renderResults(); });

  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input, textarea, dialog[open]") || document.body.classList.contains("page-on")) return;
    if (e.key === "/") {
      e.preventDefault();
      qInput.focus();
    } else if (e.key === "Escape" && selected) {
      select(null);
    } else if (currentView === "chart" && !e.target.closest(".panel")) {
      const step = 80;
      const r = svgSize();
      if (e.key === "+" || e.key === "=") zoomAt(view.k * 1.25, r.width / 2, r.height / 2);
      else if (e.key === "-") zoomAt(view.k / 1.25, r.width / 2, r.height / 2);
      else if (e.key === "ArrowUp" && !e.target.closest(".node")) { view.y += step; apply(); }
      else if (e.key === "ArrowDown" && !e.target.closest(".node")) { view.y -= step; apply(); }
    }
  });

  // ── eras: leaders, rulers and events of each generation ──
  const eraByRow = new Map((D.eras || []).map((e) => [e.row, e]));
  const periodOfRow = (r) => {
    const g = D.gens.filter((x) => x.row === r);
    return g.length > 1 ? "amoraim" : g[0].period;
  };
  // the period column: sticks to the side of the chart and follows its rows
  const erasCol = $("#eras-col");
  const eraBlocks = [];
  function buildEras() {
    erasCol.textContent = "";
    for (const r of D.rows) {
      const e = eraByRow.get(r.row);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "era-b";
      const per = periodOfRow(r.row);
      b.style.setProperty("--c", per === "amoraim" ? "var(--ink-2)" : PERIOD_COLOR[per][0]);
      b.innerHTML = `<span class="eb-gen"></span><span class="eb-years"></span><span class="eb-lead"></span><span class="eb-rule"></span><span class="eb-ev"></span>`;
      b.querySelector(".eb-gen").textContent = r.label;
      b.querySelector(".eb-years").textContent = r.years;
      if (e) {
        b.querySelector(".eb-lead").textContent = e.leaders;
        b.querySelector(".eb-rule").textContent = e.rulers;
        b.querySelector(".eb-ev").textContent = e.events.join(" · ");
      }
      b.setAttribute("aria-label", `${r.label}, ${r.years}: מה קרה בדור`);
      b.addEventListener("click", () => openEra(r.row));
      erasCol.appendChild(b);
      eraBlocks[r.row] = b;
    }
  }
  // the period column: the side button opens and closes it; the zoom-group button makes it narrow or wide
  const ERA_MODES = ["full", "compact", "off"];
  const ERA_LABEL = { full: "רחבה", compact: "צרה" };
  let eraMode = ERA_MODES.includes(localStorage.getItem("dorot-eras")) ? localStorage.getItem("dorot-eras") : "full";
  let eraWidth = localStorage.getItem("dorot-eras-w") === "compact" ? "compact" : "full";
  if (eraMode !== "off") eraWidth = eraMode;
  function applyEraMode() {
    const open = eraMode !== "off";
    document.body.classList.toggle("eras-compact", eraWidth === "compact");
    document.body.classList.toggle("eras-off", !open);
    const t = $("#eras-toggle");
    t.setAttribute("aria-label", "עמודת התקופות " + ERA_LABEL[eraWidth] + ". לחצו כדי להפוך אותה ל" + (eraWidth === "full" ? "צרה" : "רחבה"));
    t.dataset.mode = open ? eraWidth : "off";
    const tab = $("#eras-tab");
    const label = open ? "סגירת סרגל התקופות" : "פתיחת סרגל התקופות";
    tab.setAttribute("aria-expanded", String(open));
    tab.setAttribute("aria-label", label);
    tab.title = label;
    $("#eras-col").inert = !open;
  }
  function setEraMode(m) {
    eraMode = m;
    if (m !== "off") {
      eraWidth = m;
      localStorage.setItem("dorot-eras-w", m);
    }
    localStorage.setItem("dorot-eras", m);
    applyEraMode();
  }
  $("#eras-tab").addEventListener("click", () => setEraMode(eraMode === "off" ? eraWidth : "off"));
  $("#eras-toggle").addEventListener("click", () => setEraMode(eraMode === "off" ? eraWidth : eraWidth === "full" ? "compact" : "full"));
  function syncEras() {
    if (!eraBlocks.length) return;
    for (let r = 0; r <= maxRow; r++) {
      const b = eraBlocks[r];
      const H = rowH(r) * view.k;
      const top = rowTop(r) * view.k + view.y;
      b.style.transform = `translateY(${top}px)`;
      b.style.height = H + "px";
      b.classList.toggle("tiny", H < 70);
      b.classList.toggle("small", H < 120);
      // zoomed far out: one line with the generation's name, sized to the row
      b.classList.toggle("micro", H < 52);
      b.classList.toggle("nano", H < 22);
    }
  }
  // the full story of a generation, with the rulers and high priests of the royal tree
  const eraDlg = $("#era-dlg");
  // a generation's chapter: sections (ארץ ישראל / בבל), paragraphs and the bridge to the next chapter
  function hx(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function renderChapter(ch, into, big = true) {
    if (ch.title) into.appendChild(hx("p", "era-ch-title", ch.title));
    for (const part of ch.parts) {
      if (part.h) into.appendChild(hx("h3", "era-sec", part.h));
      else if (part.p) into.appendChild(hx("p", "era-story", part.p));
      else if (part.next && big) into.appendChild(hx("p", "era-next", part.next));
    }
  }
  function openEra(row) {
    const r = D.rows[row];
    const e = eraByRow.get(row);
    $("#era-title").textContent = r.label;
    $("#era-years").textContent = r.years;
    $("#era-count").textContent = `פרק ${row + 1} מתוך ${maxRow + 1}`;
    for (const [sel, to] of [["#era-prev", row - 1], ["#era-next", row + 1]]) {
      const btn = $(sel);
      const t = D.rows[to];
      btn.hidden = !t;
      if (!t) continue;
      btn.dataset.row = to;
      btn.querySelector(".en-label").textContent = t.label;
      btn.querySelector(".en-years").textContent = t.years;
      btn.setAttribute("aria-label", (to < row ? "לתקופה הקודמת: " : "לתקופה הבאה: ") + t.label + ", " + t.years);
    }
    const body = $("#era-body");
    body.textContent = "";
    if (e) {
      if (e.chapter) renderChapter(e.chapter, body);
      const facts = hx("div", "era-facts");
      for (const [k, v] of [["גדולי הדור", e.leaders], ["השלטון", e.rulers]]) {
        const p = hx("p");
        p.append(hx("b", null, k + ": "), v);
        facts.appendChild(p);
      }
      const ul = hx("ul");
      for (const ev of e.events) ul.appendChild(hx("li", null, ev));
      facts.append(hx("h3", null, "אירועים מרכזיים"), ul);
      body.appendChild(facts);
    }
    if (D.rows[row + 1]) {
      const go = hx("button", "era-go", `להמשך הסיפור: ${D.rows[row + 1].label} ←`);
      go.type = "button";
      go.dataset.row = row + 1;
      body.appendChild(go);
    }
    const royals = SETS.royal.people.filter((p) => p.row === row && !p.ghost && !p.foreign);
    const foreignHere = SETS.royal.people.filter((p) => p.row === row && p.foreign);
    if (foreignHere.length) {
      const h = document.createElement("h3");
      h.textContent = "שליטים זרים בדור";
      const chips = document.createElement("div");
      chips.className = "chips";
      for (const p of foreignHere) chips.appendChild(chip(p, p.role));
      body.append(h, chips);
    }
    if (royals.length) {
      const h = document.createElement("h3");
      h.textContent = "מלכים, כהנים גדולים וראשי הגולה בדור";
      const chips = document.createElement("div");
      chips.className = "chips";
      for (const p of royals) {
        const c = chip(p, shortRole(p));
        chips.appendChild(c);
      }
      body.append(h, chips);
    }
    const go = body.querySelector(".era-go");
    if (go) body.appendChild(go);
    if (!eraDlg.open) eraDlg.showModal();
    eraDlg.querySelector("form").scrollTop = 0;
    eraRow = row;
  }
  let eraRow = 0;
  eraDlg.addEventListener("keydown", (e) => {
    // in RTL the left arrow moves forward in time
    if (e.key === "ArrowLeft" && D.rows[eraRow + 1]) { e.preventDefault(); openEra(eraRow + 1); }
    if (e.key === "ArrowRight" && eraRow > 0) { e.preventDefault(); openEra(eraRow - 1); }
  });
  eraDlg.addEventListener("click", (e) => {
    const nav = e.target.closest("[data-row]");
    if (nav) {
      e.preventDefault();
      openEra(+nav.dataset.row);
      return;
    }
    const b = e.target.closest("[data-go]");
    if (b) {
      eraDlg.close();
      select(b.dataset.go, { centre: true });
    } else if (e.target === eraDlg) eraDlg.close();
  });

  // ── rail ──
  const railItems = [];
  function buildRail() {
    const ol = $("#rail");
    let lastPeriod = null;
    const periodOfRow = (r) => {
      const g = D.gens.filter((x) => x.row === r);
      return g.length > 1 ? "amoraim" : g[0].period;
    };
    const sepLabel = { early: "כנסת הגדולה", zugot: "הזוגות", tannaim: "התנאים", amoraim: "האמוראים" };
    const sepColor = { early: "var(--early)", zugot: "var(--zugot)", tannaim: "var(--tannaim)", amoraim: "var(--ink-2)" };
    for (const r of D.rows) {
      const per = periodOfRow(r.row);
      if (per !== lastPeriod && sepLabel[per]) {
        const li = document.createElement("li");
        li.className = "sep";
        li.style.setProperty("--c", sepColor[per]);
        li.textContent = sepLabel[per];
        ol.appendChild(li);
        lastPeriod = per;
      }
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.style.setProperty("--c", per === "amoraim" ? "var(--ink-2)" : PERIOD_COLOR[per][0]);
      b.innerHTML = `<span class="r-top"><span class="r-label"></span><span class="r-years"></span></span><span class="r-lead"></span>`;
      b.querySelector(".r-label").textContent = r.label;
      b.querySelector(".r-years").textContent = r.years;
      const e = eraByRow.get(r.row);
      if (e) b.querySelector(".r-lead").textContent = e.leaders;
      b.addEventListener("click", () => {
        if (currentView === "chart") goRow(r.row);
        else if (currentView === "map") return setMapRow(r.row);
        else if (currentView === "stories") { stvRow = r.row; return drawStories(); }
        else document.getElementById("gen-" + r.row)?.scrollIntoView({ block: "start" });
        setRailCurrent(r.row);
      });
      li.appendChild(b);
      if (e) {
        // what happened in this generation: opens when it is the current one
        const d = document.createElement("div");
        d.className = "r-era";
        d.style.setProperty("--c", b.style.getPropertyValue("--c"));
        d.innerHTML = `<p class="r-rule"><b>השלטון:</b> <span></span></p><ul></ul>`;
        d.querySelector(".r-rule span").textContent = e.rulers;
        const ul = d.querySelector("ul");
        for (const ev of e.events) {
          const it = document.createElement("li");
          it.textContent = ev;
          ul.appendChild(it);
        }
        li.appendChild(d);
      }
      ol.appendChild(li);
      railItems[r.row] = b;
    }
  }
  let railRow = -1;
  function setRailCurrent(row) {
    if (row === railRow) return;
    railRow = row;
    railItems.forEach((b, i) => b.setAttribute("aria-current", String(i === row)));
    bandEls.forEach((el, i) => el.classList.toggle("current", i === row));
    eraBlocks.forEach((el, i) => el.classList.toggle("current", i === row));
    const b = railItems[row];
    if (b && !matchMedia("(max-width: 1100px)").matches) {
      const rail = b.closest(".rail");
      const li = b.parentElement;
      const top = li.offsetTop, bottom = top + li.offsetHeight;
      if (top < rail.scrollTop + 10 || bottom > rail.scrollTop + rail.clientHeight - 10) rail.scrollTo({ top: Math.max(0, top - 60) });
    }
    if (b && matchMedia("(max-width: 1100px)").matches) {
      // centre the current generation in the strip (scrollIntoView would also scroll the page)
      const rail = b.closest(".rail");
      const br = b.getBoundingClientRect(), rr = rail.getBoundingClientRect();
      rail.scrollBy({ left: br.left + br.width / 2 - (rr.left + rr.width / 2), behavior: "smooth" });
    }
  }
  let railTick = 0;
  function scheduleRail() {
    if (railTick) return;
    railTick = requestAnimationFrame(() => {
      railTick = 0;
      if (currentView !== "chart") return;
      const r = svgSize();
      // the rows on screen are marked in the rail; the one at the reading line is the current one
      const first = rowAt(-view.y / view.k), last = rowAt((r.height - view.y) / view.k);
      railItems.forEach((b, i) => b.classList.toggle("in-view", i >= first && i <= last));
      const yWorld = (r.height * readLine() - view.y) / view.k;
      setRailCurrent(Math.max(0, Math.min(maxRow, rowAt(yWorld))));
    });
  }

  // ── list view ──
  function buildList() {
    const root = $("#list-view");
    const relSummary = (p) => {
      const R = relations(p);
      const parts = [];
      const names = (arr) => arr.map((x) => x[0].name).join(", ");
      if (R.teachers.length) parts.push(["רבותיו", names(R.teachers)]);
      if (R.parents.length) parts.push(["אביו", names(R.parents)]);
      if (R.students.length) parts.push(["תלמידיו", names(R.students)]);
      return parts;
    };
    const card = (p) => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.className = "card";
      b.dataset.id = p.id;
      b.style.setProperty("--c", colorOf(p)[0]);
      const n = document.createElement("span");
      n.className = "c-name";
      n.textContent = p.name;
      const ns = (D.stories[p.id] || []).length;
      if (ns) {
        const sb = document.createElement("span");
        sb.className = "c-stories";
        sb.textContent = ns === 1 ? "סיפור" : `${ns} סיפורים`;
        n.append(" ", sb);
      }
      const nq = (D.quotes && D.quotes[p.id] || []).length;
      if (nq) {
        const qb = document.createElement("span");
        qb.className = "c-stories c-quotes";
        qb.textContent = nq === 1 ? "ציטוט" : `${nq} ציטוטים`;
        n.append(" ", qb);
      }
      b.appendChild(n);
      const meta = [p.role, p.place, p.years].filter(Boolean).join(" · ");
      if (meta) {
        const m = document.createElement("span");
        m.className = "c-meta";
        m.textContent = meta;
        b.appendChild(m);
      }
      for (const [k, v] of relSummary(p)) {
        const r = document.createElement("span");
        r.className = "c-rel";
        const bb = document.createElement("b");
        bb.textContent = k + ": ";
        r.append(bb, v);
        b.appendChild(r);
      }
      li.appendChild(b);
      return li;
    };
    for (const r of D.rows) {
      const sec = document.createElement("section");
      sec.className = "gen-sec";
      sec.id = "gen-" + r.row;
      sec.dataset.row = r.row;
      const gs = D.gens.filter((g) => g.row === r.row);
      const rowPeople = people.filter((p) => p.row === r.row).sort((a, b) => b.x - a.x);
      const h = document.createElement("div");
      h.className = "gen-h";
      h.style.setProperty("--c", gs.length > 1 ? "var(--ink-2)" : PERIOD_COLOR[gs[0].period][0]);
      const h2 = document.createElement("h2");
      h2.textContent = gs.length > 1 ? `אמוראים, דור ${r.label.split(" ")[1]}` : gs[0].label;
      const y = document.createElement("span");
      y.className = "y";
      y.textContent = gs[0].years + (gs[0].years.includes("לפנה") ? "" : " לספירה");
      h.append(h2, y);
      const noteText = gs.map((g) => g.note).filter(Boolean).join(" · ");
      if (noteText) {
        const nn = document.createElement("span");
        nn.className = "n";
        nn.textContent = noteText;
        h.appendChild(nn);
      }
      sec.appendChild(h);
      const e = eraByRow.get(r.row);
      if (e) {
        const box = document.createElement("div");
        box.className = "era-box";
        box.innerHTML = `<p class="eb-lead"><b>גדולי הדור:</b> <span></span></p><p><b>השלטון:</b> <span class="eb-rule"></span></p><ul></ul>`;
        box.querySelector(".eb-lead span").textContent = e.leaders;
        box.querySelector(".eb-rule").textContent = e.rulers;
        for (const ev of e.events) {
          const li = document.createElement("li");
          li.textContent = ev;
          box.querySelector("ul").appendChild(li);
        }
        // the full chapter about this period, in the era window
        const more = document.createElement("button");
        more.type = "button";
        more.className = "era-more";
        more.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4.5h5.2a2 2 0 0 1 2 2V16a1.6 1.6 0 0 0-1.6-1.6H4zM16 4.5h-4.8a2 2 0 0 0-2 2"/><path d="M16 4.5v9.9h-4.8"/></svg><span>על התקופה – הסבר מורחב</span>';
        more.setAttribute("aria-label", "הסבר מורחב על התקופה: " + r.label);
        more.addEventListener("click", (ev) => { ev.stopPropagation(); openEra(r.row); });
        box.appendChild(more);
        sec.appendChild(box);
      }
      const cols = document.createElement("div");
      cols.className = "gen-cols" + (r.row >= SPLIT_ROW ? " split" : "");
      const groups = r.row >= SPLIT_ROW
        ? [["ארץ ישראל", "var(--ey)", rowPeople.filter((p) => p.region !== "BV")], ["בבל", "var(--bavel)", rowPeople.filter((p) => p.region === "BV")]]
        : [[null, null, rowPeople]];
      for (const [title, c, arr] of groups) {
        const col = document.createElement("div");
        if (title) {
          const ch = document.createElement("h3");
          ch.className = "col-h";
          ch.style.setProperty("--c", c);
          ch.textContent = title;
          col.appendChild(ch);
        }
        const ul = document.createElement("ul");
        ul.className = "cards";
        if (!arr.length) {
          const li = document.createElement("li");
          li.className = "c-rel";
          li.style.color = "var(--ink-3)";
          li.textContent = "אין חכמים מרכזיים בדור זה בתרשים";
          ul.appendChild(li);
        }
        arr.forEach((p) => ul.appendChild(card(p)));
        col.appendChild(ul);
        cols.appendChild(col);
      }
      sec.appendChild(cols);
      root.appendChild(sec);
    }
    root.addEventListener("click", (e) => {
      const c = e.target.closest(".card");
      if (c) select(c.dataset.id, { centre: false });
    });
    const io = new IntersectionObserver(
      (entries) => {
        if (currentView !== "list") return;
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (vis) setRailCurrent(+vis.target.dataset.row);
      },
      { root, rootMargin: "0px 0px -70% 0px" },
    );
    $$(".gen-sec", root).forEach((s) => io.observe(s));
  }

  // ── views ──
  let currentView = "chart";
  // switch between the sages' tree and the royal tree; both share the generation rows
  function useSet(name) {
    if (SET === name) return;
    const r = svgSize();
    const midRowY = (r.height * 0.4 - view.y) / view.k;
    if (selected) {
      selected = null;
      closePanel();
    }
    SET = name;
    people = SETS[name].people;
    links = SETS[name].links;
    if (!SETS[name].bounds) {
      layout();
      SETS[name].bounds = bounds;
    } else bounds = SETS[name].bounds;
    draw();
    applyEdgeFilter();
    countRoles();
    applyRoleFilter();
    highlight(null);
    // keep the same generation in view, centre the new tree horizontally
    const k = view.k;
    const cx = bounds.x + bounds.w / 2;
    Object.assign(view, { x: (r.width - colW()) / 2 - cx * k, y: r.height * 0.4 - midRowY * k });
    apply();
    markTabs();
  }
  function markTabs() {
    const cur = currentView === "list" || currentView === "map" || currentView === "stories" ? currentView : SET === "royal" ? "royal" : "chart";
    $$("[data-view]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.view === cur)));
  }
  function setView(v) {
    if (v === "royal" || v === "chart") {
      currentView = "chart";
      useSet(v === "royal" ? "royal" : "main");
    } else currentView = v;
    markTabs();
    $("#chart-view").hidden = currentView !== "chart";
    $("#list-view").hidden = currentView !== "list";
    $("#map-view").hidden = currentView !== "map";
    $("#stories-view").hidden = currentView !== "stories";
    document.body.dataset.view = currentView;
    if (currentView === "stories") {
      buildStories();
      if (location.hash !== "#stories" && sv.hidden) history.replaceState(null, "", "#stories");
    }
    if (currentView === "map") {
      if (mapRow >= 0 || railRow < 0) drawMap();
      else setMapRow(railRow);
      if (location.hash !== "#map" && !selected) history.replaceState(null, "", "#map");
    }
    if (v === "list" && selected) $(`.card[data-id="${selected.id}"]`)?.scrollIntoView({ block: "center" });
    if (currentView === "chart") scheduleRail();
  }
  $$("[data-view]").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));
  $$("[data-view-link]").forEach((a) => a.addEventListener("click", () => setView(a.dataset.viewLink)));
  $("[role=tablist]").addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const order = ["chart", "royal", "map", "stories", "list"];
    const cur = currentView === "list" || currentView === "map" || currentView === "stories" ? currentView : SET === "royal" ? "royal" : "chart";
    const next = order[(order.indexOf(cur) + (e.key === "ArrowLeft" ? 1 : order.length - 1)) % order.length];
    setView(next);
    $(`[data-view="${next}"]`).focus();
  });


  // ── the stories section: every story and every saying; search, source filter, two orders ──
  const GEN_ROW = new Map(D.gens.map((g) => [g.id, g.row]));
  let stvRow = -1, stvRegion = "", stvBuilt = false;
  let stvMode = "stories", stvKind = "", stvSort = "gen", stvQ = "";
  // the order of the books: Mishnah, Bavli, Yerushalmi (in the order of the Shas), midrashim, Zohar
  const SHAS = ["Berakhot", "Peah", "Demai", "Kilayim", "Sheviit", "Terumot", "Maasrot", "Maaser_Sheni", "Challah", "Orlah", "Bikkurim",
    "Shabbat", "Eruvin", "Pesachim", "Shekalim", "Yoma", "Sukkah", "Beitzah", "Rosh_Hashanah", "Taanit", "Megillah", "Moed_Katan", "Chagigah",
    "Yevamot", "Ketubot", "Nedarim", "Nazir", "Sotah", "Gittin", "Kiddushin",
    "Bava_Kamma", "Bava_Metzia", "Bava_Batra", "Sanhedrin", "Makkot", "Shevuot", "Eduyot", "Avodah_Zarah", "Pirkei_Avot", "Horayot",
    "Zevachim", "Menachot", "Chullin", "Bekhorot", "Arakhin", "Temurah", "Keritot", "Meilah", "Tamid", "Middot", "Niddah"];
  const MIDR = ["Bereshit_Rabbah", "Shemot_Rabbah", "Vayikra_Rabbah", "Bamidbar_Rabbah", "Devarim_Rabbah", "Shir_HaShirim_Rabbah", "Ruth_Rabbah",
    "Eikhah_Rabbah", "Kohelet_Rabbah", "Esther_Rabbah", "Midrash_Tanchuma", "Avot_DeRabbi_Natan", "Midrash_Mishlei"];
  const CORPUS = ["משנה", "תלמוד בבלי", "תלמוד ירושלמי", "מדרשים", "זוהר"];
  const KIND_OF = (cat) => (cat === "בבלי" || cat === "ירושלמי" || cat === "משנה" || cat === "זוהר" ? cat : "מדרש");
  function srcInfo(s) {
    const path = decodeURIComponent((s.url || "").split("sefaria.org.il/")[1] || "");
    const dot = path.indexOf(".");
    const book = dot < 0 ? path : path.slice(0, dot);
    const kind = KIND_OF(s.cat);
    const corpus = ["משנה", "בבלי", "ירושלמי", "מדרש", "זוהר"].indexOf(kind);
    const key = book.replace(/^Jerusalem_Talmud_|^Mishnah_/, "");
    let bi = corpus === 3 ? MIDR.indexOf(key) : corpus === 4 ? 0 : SHAS.indexOf(key);
    if (bi < 0) bi = 98;
    // the place inside the book: daf and side, or chapter and paragraph
    let pos = 0;
    path.slice(dot + 1).split("-")[0].split(".").slice(0, 3).forEach((t, j) => {
      const m = t.match(/^(\d+)([ab])?/);
      const n = m ? +m[1] * (m[2] ? 2 : 1) + (m[2] === "b" ? 1 : 0) : 0;
      pos += n * [1e6, 1e3, 1][j];
    });
    // the book's Hebrew name: the reference without its numbers
    const raw = s.he || "";
    const he = (/[.:]$/.test(raw) ? raw.replace(/\s+[א-ת"׳״']{1,5}[.:]$/, "") : raw.replace(/(\s+[אבגדהוזחטיכלמנסעפצקרשת]{1,3},)+\s+[אבגדהוזחטיכלמנסעפצקרשת]{1,3}$/, "")).replace(/^ירושלמי\s+/, "");
    const book_he = corpus === 4 ? "זוהר" : he;
    return { corpus, bi, pos, book, book_he, kind, order: corpus * 1e11 + bi * 1e9 + pos };
  }
  // search: no niqqud, no quotation marks, final letters as plain ones
  const FIN = { "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" };
  const snorm = (t) => (t || "").replace(/[\u0591-\u05c7]/g, "").replace(/["'״׳”“]/g, "").replace(/[ךםןףץ]/g, (c) => FIN[c]).toLowerCase();
  function allStories() {
    // one card per story: a story told about several sages appears once, under all their names
    const seen = new Map();
    for (const p of ALL) {
      (D.stories[p.id] || []).forEach((st, i) => {
        const key = (st.src[0] && st.src[0].url) + "|" + st.title.replace(/["״]/g, "");
        const near = (st.src[0] && st.src[0].url) || st.title;
        const have = seen.get(key) || [...seen.values()].find((x) => x.near === near && x.row === GEN_ROW.get(p.gen));
        if (have) { if (!have.who.includes(p)) have.who.push(p); return; }
        seen.set(key, { st, i, p, who: [p], near, row: GEN_ROW.get(p.gen), region: p.region, info: srcInfo(st.src[0] || {}) });
      });
    }
    const items = [...seen.values()];
    for (const x of items) {
      x.hay = snorm([x.st.title, ...(x.st.intro || []).map(bare), ...(x.st.text || []).map(bare), ...x.st.src.map((s) => s.he + " " + (s.text || "")), ...x.who.map((q) => q.name + " " + (q.aliases || []).join(" "))].join(" "));
    }
    return items;
  }
  function allQuotes() {
    const out = [];
    for (const p of ALL) {
      (D.quotes && D.quotes[p.id] || []).forEach((q, i) => {
        out.push({ q, i, p, who: [p], row: GEN_ROW.get(p.gen), region: p.region, info: srcInfo(q.src[0] || {}),
          hay: snorm([bare(q.text), bare(q.pre || ""), bare(q.ctx || ""), bare(q.note || ""), p.name, (p.aliases || []).join(" "), q.src[0] ? q.src[0].he : ""].join(" ")) });
      });
    }
    return out;
  }
  const plural = (n, one, many) => (n === 1 ? one : `${n} ${many}`);
  function stvCard(x) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "sg-card";
    card.setAttribute("role", "listitem");
    const cover = storyCover(x.st, x.p);
    const t = document.createElement("span");
    t.className = "sg-title";
    t.textContent = x.st.title;
    const w = document.createElement("span");
    w.className = "sg-who";
    w.textContent = x.who.map((q) => q.name).join(" · ");
    const r = document.createElement("span");
    r.className = "sg-ref";
    r.textContent = storyRef(x.st);
    card.append(cover, t, w, r);
    card.setAttribute("aria-label", `${x.st.title}, ${w.textContent}`);
    card.addEventListener("click", () => { svFrom = "stories"; openStory(x.p, x.i, cover); });
    return card;
  }
  // a saying: the words, a short explanation when needed, who said it and where – the source opens Sefaria
  // A closing {{source}} stays outside the quotation marks that the open card draws around the words.
  function quoteBlock(text) {
    const b = document.createElement("blockquote");
    const m = text.match(/^(.*?)\s*\{\{((?:(?!\{\{).)*)\}\}\s*([.!?]?)$/);
    b.appendChild(rich(hx("span", "qt-words"), m ? m[1] + m[3] : text));
    if (m) b.append(" ", rich(document.createElement("span"), `{{${m[2]}}}`));
    return b;
  }

  function quoteCard(q, p, withWho) {
    const f = document.createElement("figure");
    f.className = "qt";
    const [c] = colorOf(p);
    f.style.setProperty("--c", c);
    const b = quoteBlock(q.text);
    f.appendChild(b);
    moreBox(f, q, b);
    const cap = document.createElement("figcaption");
    if (withWho) {
      const w = document.createElement("button");
      w.type = "button";
      w.className = "qt-who";
      w.textContent = p.name;
      w.addEventListener("click", () => openPage(p));
      cap.appendChild(w);
    }
    srcLinks(q, cap);
    f.appendChild(cap);
    return f;
  }
  function srcLinks(q, cap) {
    for (const s of q.src) {
      const a = document.createElement("a");
      a.className = "qt-src";
      a.href = s.url;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = s.he;
      a.setAttribute("aria-label", `המקור: ${s.he}, נפתח בספריא`);
      const tag = document.createElement("span");
      tag.className = "qt-kind";
      tag.textContent = s.cat;
      cap.append(tag, a);
    }
  }
  // the sayings of one sage: one row that opens a page of their own
  const female = (p) => ["bruria", "yalta", "rachel", "ima_shalom"].includes(p.id);
  function renderQuotes(p, body, page = false) {
    const list = (D.quotes && D.quotes[p.id]) || [];
    const about = (D.said && D.said[p.id]) || [];
    if (!list.length && !about.length) return;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "qfold qrow" + (page ? " on-page" : "");
    b.innerHTML = '<svg class="qf-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 6.5h6v6c0 3-1.6 5-4.5 5.6M13.5 6.5h6v6c0 3-1.6 5-4.5 5.6"/></svg>';
    const t = document.createElement("span");
    t.className = "qf-t";
    t.textContent = "ציטוטים";
    const n = document.createElement("span");
    n.className = "qf-n";
    n.textContent = list.length ? plural(list.length, "ציטוט אחד", "ציטוטים") : "";
    if (about.length) n.textContent += (list.length ? " · " : "") + `${about.length} ${female(p) ? "נאמרו עליה" : "נאמרו עליו"}`;
    const chev = document.createElement("span");
    chev.className = "qf-chev";
    chev.setAttribute("aria-hidden", "true");
    chev.textContent = "›";
    b.append(t, n, chev);
    b.setAttribute("aria-label", `ציטוטים של ${p.name}: ${n.textContent}. נפתח בדף נפרד`);
    b.addEventListener("click", () => openQuotes(p));
    body.appendChild(b);
  }
  // the quotes page: everything the sage said that was remembered, with what it was said about, and what others said of them
  const qv = $("#quotes-view");
  let qvOf = null, qvReturn = null;
  function saidCard(q) {
    const f = document.createElement("figure");
    f.className = "qt qt-said";
    const bq = quoteBlock(q.text);
    f.appendChild(bq);
    const who = document.createElement("p");
    who.className = "qt-by";
    const by = q.byId && byId.get(q.byId);
    if (by) {
      const w = document.createElement("button");
      w.type = "button";
      w.className = "qt-who";
      w.textContent = by.name;
      w.style.setProperty("--c", colorOf(by)[0]);
      w.addEventListener("click", () => { closeQuotes(false); openPage(by); });
      who.append("— ", w);
    } else who.textContent = "— " + q.by;
    f.appendChild(who);
    moreBox(f, q, bq);
    const cap = document.createElement("figcaption");
    srcLinks(q, cap);
    f.appendChild(cap);
    return f;
  }
  // {{…}} in a text is a short explanation, shown small and grey in brackets
  function rich(el, text) {
    String(text).split(/\{\{(.*?)\}\}/).forEach((part, i) => {
      if (!part) return;
      if (i % 2) {
        const g = document.createElement("span");
        g.className = "gloss";
        g.textContent = `(${part})`;
        el.append(g);
      } else el.append(part);
    });
    return el;
  }
  const bare = (text) => String(text).replace(/\s*\{\{.*?\}\}/g, "").replace(/^== /, "");
  function moreBox(f, q, before) {
    if (!q.pre && !q.ctx && !q.note) return;
    const parts = [];
    if (q.pre) {
      const p = rich(hx("p", "qt-pre"), q.pre);
      f.insertBefore(p, before);
      parts.push(p);
    }
    if (q.ctx) parts.push(f.appendChild(ctxLine(q.ctx, q.pre ? "ביאור" : "הקשר")));
    if (q.note) parts.push(f.appendChild(rich(hx("p", "qt-note"), q.note)));
    const b = hx("button", "qt-more");
    b.type = "button";
    const set = (open) => {
      f.classList.toggle("open", open);
      for (const p of parts) p.hidden = !open;
      b.setAttribute("aria-expanded", String(open));
      b.textContent = open ? "סגירה" : "הרחבה";
    };
    b.addEventListener("click", () => set(!f.classList.contains("open")));
    set(false);
    f.appendChild(b);
  }
  function ctxLine(text, label = "הקשר") {
    const c = document.createElement("p");
    c.className = "qt-ctx";
    const l = document.createElement("b");
    l.textContent = label;
    c.append(l, " ");
    rich(c, text);
    return c;
  }
  function openQuotes(p, push = true) {
    qvOf = p;
    if (qv.hidden) qvReturn = document.activeElement;
    const [c, tint] = colorOf(p);
    qv.style.setProperty("--c", c);
    qv.style.setProperty("--t", tint);
    $("#qv-who").textContent = p.name;
    const inner = $("#qv-inner");
    inner.textContent = "";
    const list = (D.quotes && D.quotes[p.id]) || [];
    const about = (D.said && D.said[p.id]) || [];
    const head = document.createElement("header");
    head.className = "qv-head";
    const k = document.createElement("p");
    k.className = "sv-kicker";
    k.textContent = "ציטוטים";
    const h = document.createElement("h1");
    h.className = "sv-title";
    h.id = "qv-title";
    h.textContent = p.name;
    const sub = document.createElement("p");
    sub.className = "qv-sub";
    const row = D.rows.find((r) => r.row === GEN_ROW.get(p.gen));
    sub.textContent = [row && `${row.label} · ${row.years}`].filter(Boolean).join("");
    head.append(k, h, sub);
    const jump = document.createElement("nav");
    jump.className = "qv-jump";
    jump.setAttribute("aria-label", "חלקי הדף");
    const sec = (id, title, items, card, intro) => {
      if (!items.length) return;
      const s = document.createElement("section");
      s.className = "qv-sec";
      s.id = id;
      s.setAttribute("aria-labelledby", id + "-h");
      const hh = document.createElement("h2");
      hh.id = id + "-h";
      hh.textContent = title;
      const cnt = document.createElement("span");
      cnt.className = "qf-n";
      cnt.textContent = items.length;
      hh.append(" ", cnt);
      s.appendChild(hh);
      if (intro) {
        const ip = document.createElement("p");
        ip.className = "qv-intro";
        ip.textContent = intro;
        s.appendChild(ip);
      }
      const ol = document.createElement("div");
      ol.className = "qv-list";
      for (const q of items) ol.appendChild(card(q));
      s.appendChild(ol);
      inner.appendChild(s);
      const a = document.createElement("a");
      a.href = "#";
      a.className = "qv-jl";
      a.textContent = `${title} (${items.length})`;
      a.addEventListener("click", (e) => { e.preventDefault(); s.scrollIntoView({ behavior: "smooth", block: "start" }); });
      jump.appendChild(a);
    };
    inner.appendChild(head);
    inner.appendChild(jump);
    sec("qv-own", female(p) ? "מדבריה" : "מדבריו", list, (q) => quoteCard(q, p, false));
    sec("qv-about", female(p) ? "נאמר עליה" : "נאמר עליו", about, saidCard,
      female(p) ? "מה שאמרו עליה חכמים אחרים." : "מה שאמרו עליו חכמים אחרים, בני דורו ואלה שאחריו.");
    if (jump.children.length < 2) jump.remove();
    qv.hidden = false;
    document.body.classList.add("story-on");
    $("#qv-scroll").scrollTop = 0;
    $("#qv-back").focus({ preventScroll: true });
    if (push) history.replaceState(null, "", "#quotes/" + p.id.replace(/_/g, "-"));
  }
  function closeQuotes(restore = true) {
    if (qv.hidden) return;
    qv.hidden = true;
    if (sv.hidden) document.body.classList.remove("story-on");
    if (qvOf) history.replaceState(null, "", (pageOf === qvOf && !page.hidden ? "#page/" : "#") + qvOf.id.replace(/_/g, "-"));
    if (restore && qvReturn && qvReturn.focus) qvReturn.focus({ preventScroll: true });
  }
  $("#qv-back").addEventListener("click", () => closeQuotes());
  qv.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeQuotes(); } });
  // the filter panel: every option shows how many results it would give with the other filters as they are
  const KINDS = [["", "כל המקורות"], ["משנה", "משנה"], ["בבלי", "תלמוד בבלי"], ["ירושלמי", "תלמוד ירושלמי"], ["מדרש", "מדרשים"], ["זוהר", "זוהר"]];
  const REGIONS = [["", "הכל"], ["EY", "ארץ ישראל"], ["BV", "בבל"]];
  const stvMatch = (x, words, skip) =>
    (skip === "row" || stvRow < 0 || x.row === stvRow) && (skip === "region" || !stvRegion || x.region === stvRegion) &&
    (skip === "kind" || !stvKind || x.info.kind === stvKind) && words.every((w) => x.hay.includes(w));
  function optBtn(box, label, sub, n, on, click) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "stv-opt";
    b.setAttribute("aria-pressed", String(on));
    b.disabled = !n && !on;
    const l = document.createElement("span");
    l.className = "o-l";
    l.textContent = label;
    if (sub) { const y = document.createElement("small"); y.textContent = sub; l.appendChild(y); }
    const c = document.createElement("b");
    c.className = "o-n";
    c.textContent = n;
    b.append(l, c);
    b.addEventListener("click", click);
    box.appendChild(b);
  }
  function drawFilterPanel(all, words) {
    const isQ = stvMode === "quotes";
    const count = (skip, test) => all.filter((x) => stvMatch(x, words, skip) && test(x)).length;
    const kb = $("#stv-kind"), rb = $("#stv-region"), gb = $("#stv-gens");
    kb.textContent = rb.textContent = gb.textContent = "";
    for (const [k, label] of KINDS) optBtn(kb, label, "", count("kind", (x) => !k || x.info.kind === k), stvKind === k, () => { stvKind = k; drawStories(); });
    for (const [r, label] of REGIONS) optBtn(rb, label, "", count("region", (x) => !r || x.region === r), stvRegion === r, () => { stvRegion = r; drawStories(); });
    optBtn(gb, "כל הדורות", "", count("row", () => true), stvRow < 0, () => { stvRow = -1; drawStories(); });
    for (const r of D.rows) {
      if (!all.some((x) => x.row === r.row)) continue;
      optBtn(gb, r.label, r.years, count("row", (x) => x.row === r.row), stvRow === r.row, () => { stvRow = r.row; drawStories(); });
    }
    const n = all.filter((x) => stvMatch(x, words)).length;
    $("#stv-fp-go").textContent = `הצגת ${n} ${isQ ? "ציטוטים" : "סיפורים"}`;
  }
  function openFilters(open) {
    const p = $("#stv-fpanel"), btn = $("#stv-fbtn");
    p.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    document.body.classList.toggle("fp-on", open);
    if (open) $("#stv-fp-go").focus();
    else btn.focus();
  }
  function buildStories() {
    if (!stvBuilt) {
      stvBuilt = true;
      const items = allStories(), quotes = allQuotes();
      $("#stv-n-s").textContent = items.length;
      $("#stv-n-q").textContent = quotes.length;
      const seg = (sel, attr, set) => { for (const b of $$(sel + " button")) b.addEventListener("click", () => { set(b.dataset[attr]); drawStories(); }); };
      seg("#stv-sort", "s", (v) => (stvSort = v));
      seg("#stv-mode", "m", (v) => (stvMode = v));
      let tm = 0;
      $("#stv-q").addEventListener("input", (e) => { clearTimeout(tm); tm = setTimeout(() => { stvQ = e.target.value; drawStories(); }, 140); });
      $("#stv-fbtn").addEventListener("click", () => openFilters(true));
      $("#stv-fp-go").addEventListener("click", () => openFilters(false));
      $("#stv-fp-clear").addEventListener("click", () => { stvKind = ""; stvRegion = ""; stvRow = -1; drawStories(); });
      $("#stv-fpanel").addEventListener("click", (e) => { if (e.target.id === "stv-fpanel") openFilters(false); });
      $("#stv-fpanel").addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); openFilters(false); } });
      $("#stv-active").addEventListener("click", (e) => {
        const b = e.target.closest("[data-clear]");
        if (!b) return;
        if (b.dataset.clear === "kind") stvKind = "";
        if (b.dataset.clear === "region") stvRegion = "";
        if (b.dataset.clear === "row") stvRow = -1;
        drawStories();
      });
      buildStories.items = items;
      buildStories.quotes = quotes;
    }
    drawStories();
  }
  function drawStories() {
    const isQ = stvMode === "quotes";
    const all = isQ ? buildStories.quotes : buildStories.items;
    const press = (sel, attr, v) => { for (const b of $$(sel + " button")) b.setAttribute("aria-pressed", String(b.dataset[attr] === v)); };
    press("#stv-sort", "s", stvSort);
    press("#stv-mode", "m", stvMode);
    $("#stv-title").textContent = isQ ? "ציטוטים" : "מדור סיפורים";
    const qi = $("#stv-q");
    qi.placeholder = isQ ? "חיפוש בתוך הציטוטים: שלום, תורה, הלל…" : "חיפוש בתוך הסיפורים: פרה, ירושלים…";
    qi.setAttribute("aria-label", isQ ? "חיפוש בתוך הציטוטים" : "חיפוש בתוך הסיפורים");
    const words = snorm(stvQ).split(/\s+/).filter(Boolean);
    const list = all.filter((x) => stvMatch(x, words));
    drawFilterPanel(all, words);
    // the active filters, as small removable tags; the number of results, always
    const act = $("#stv-active");
    act.textContent = "";
    const tag = (key, label) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "stv-tag";
      b.dataset.clear = key;
      b.setAttribute("aria-label", "הסרת הסינון: " + label);
      b.textContent = label + " ×";
      act.appendChild(b);
    };
    if (stvKind) tag("kind", KINDS.find((k) => k[0] === stvKind)[1]);
    if (stvRegion) tag("region", REGIONS.find((k) => k[0] === stvRegion)[1]);
    if (stvRow >= 0) tag("row", D.rows.find((r) => r.row === stvRow).label);
    const nf = act.children.length;
    act.hidden = !nf;
    $("#stv-fcount").hidden = !nf;
    $("#stv-fcount").textContent = nf;
    const what = isQ ? "ציטוטים" : "סיפורים";
    $("#stv-total").textContent = list.length === all.length ? `${all.length} ${what}` : `${list.length} ${what} מתוך ${all.length}`;
    // groups: generations, or books in the order of the Shas
    const groups = new Map();
    const sorted = stvSort === "src" ? [...list].sort((a, b) => a.info.order - b.info.order || a.row - b.row) : list;
    for (const x of sorted) {
      const k = stvSort === "src" ? x.info.corpus + "|" + x.info.book_he : x.row;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(x);
    }
    let keys = [...groups.keys()];
    if (stvSort === "gen") keys.sort((a, b) => a - b);
    const body = $("#stv-body");
    body.textContent = "";
    let lastCorpus = -1;
    for (const k of keys) {
      const g = groups.get(k);
      const sec = document.createElement("section");
      sec.className = "stv-gen";
      const h = document.createElement("h3");
      const y = document.createElement("span");
      y.className = "stv-years";
      const count = isQ ? plural(g.length, "ציטוט אחד", "ציטוטים") : plural(g.length, "סיפור אחד", "סיפורים");
      if (stvSort === "src") {
        const c = g[0].info.corpus;
        if (c !== lastCorpus) {
          lastCorpus = c;
          const ch = document.createElement("h2");
          ch.className = "stv-corpus";
          ch.textContent = CORPUS[c];
          body.appendChild(ch);
        }
        h.textContent = g[0].info.book_he;
        y.textContent = count;
      } else {
        const r = D.rows.find((r) => r.row === k);
        h.textContent = r ? r.label : "";
        y.textContent = `${r ? r.years + " · " : ""}${count}`;
      }
      h.appendChild(y);
      const grid = document.createElement("div");
      grid.className = isQ ? "qt-grid" : "stv-grid";
      grid.setAttribute("role", "list");
      for (const x of g) {
        const el = isQ ? quoteCard(x.q, x.p, true) : stvCard(x);
        if (isQ) el.setAttribute("role", "listitem");
        grid.appendChild(el);
      }
      sec.append(h, grid);
      body.appendChild(sec);
    }
    if (!list.length) {
      const e = document.createElement("p");
      e.className = "stv-empty";
      e.textContent = words.length ? `לא נמצא דבר עבור "${stvQ.trim()}" בבחירה הזאת.` : (isQ ? "אין ציטוטים בבחירה הזאת." : "אין סיפורים בבחירה הזאת.");
      body.appendChild(e);
    }
    $("#stv-sub").textContent = isQ
      ? "ציטוטי החכמים – מפרקי אבות, מן המשנה, מן התלמודים ומן המדרשים, עם ההקשר שבו נאמרו. כל ציטוט עם מקור שנפתח בספריא."
      : "סיפורים מן המשנה, התלמוד הבבלי והירושלמי, המדרשים והזוהר. לכל סיפור יש מקור ושפה פשוטה.";
  }

  // ── map: where the sages lived, generation by generation ──
  const G = window.MAPGEO;
  const PLACE = new Map((D.places || []).map((p) => [p.name, p]));
  let mapRow = -1; // -1: all generations
  let mapBuilt = false;
  let burstCity = null;
  const frames = {};
  const proj = (f, p) => [(p.lon - f.lon0) * f.kx * f.s, (f.lat1 - p.lat) * f.s];
  function sagesAt(row) {
    return SETS.main.people.filter((p) => row < 0 || p.row === row);
  }
  function cityGroups(row) {
    const m = new Map();
    for (const p of sagesAt(row)) for (const c of p.cities || []) {
      if (!m.has(c)) m.set(c, []);
      m.get(c).push(p);
    }
    for (const arr of m.values()) arr.sort((a, b) => a.row - b.row || a.idx - b.idx);
    return m;
  }
  function buildMap() {
    if (mapBuilt) return;
    mapBuilt = true;
    for (const key of ["ey", "bv"]) {
      const f = G[key];
      const fig = $("#frame-" + key);
      const s = document.createElementNS(NS, "svg");
      s.setAttribute("viewBox", `0 0 ${f.w} ${f.h}`);
      s.setAttribute("role", "group");
      s.setAttribute("aria-label", key === "ey" ? "מפת ארץ ישראל" : "מפת בבל");
      s.innerHTML = `<rect class="sea" width="${f.w}" height="${f.h}"/><path class="land" d="${f.land}"/><path class="lake" d="${f.lakes}"/><path class="river" d="${f.rivers}"/><path class="border" d="${f.borders}"/><g class="m-labels"></g><g class="m-modern"></g><g class="m-burst"></g><g class="m-cities"></g><g class="m-burst-top"></g>`;
      // a scale bar: 20 km
      const km = 20, px = (km / 111.32) * f.s;
      const sb = el("g", { class: "scale", transform: `translate(${f.w - px - 18},${f.h - 22})` }, s);
      el("path", { d: `M0,0 v6 H${px.toFixed(1)} v-6` }, sb);
      el("text", { x: px / 2, y: -5, "text-anchor": "middle" }, sb).textContent = `${km} ק״מ`;
      // landmarks that help find your way
      const marks = key === "ey"
        ? [["הים התיכון", 32.2, 34.47, "sea-name"], ["כנרת", 32.69, 35.61, "water-name"], ["ים המלח", 31.5, 35.5, "water-name"], ["ירדן", 32.25, 35.57, "water-name"]]
        : [["פרת", 32.6, 44.12, "water-name"], ["חידקל", 33.35, 44.45, "water-name"]];
      const gl = s.querySelector(".m-labels");
      for (const [name, lat, lon, cls] of marks) {
        const [x, y] = proj(f, { lat, lon });
        el("text", { class: cls, x, y, "text-anchor": "middle" }, gl).textContent = name;
      }
      for (const [name, x, y] of f.countries || []) el("text", { class: "country-name", x, y, "text-anchor": "middle" }, gl).textContent = name;
      fig.appendChild(s);
      frames[key] = { f, svg: s, modern: s.querySelector(".m-modern"), cities: s.querySelector(".m-cities"), burst: s.querySelector(".m-burst"), top: s.querySelector(".m-burst-top") };
      s.addEventListener("click", (e) => {
        const c = e.target.closest("[data-city]");
        const g = e.target.closest("[data-go]");
        if (g) {
          select(g.dataset.go, { centre: false });
          return;
        }
        if (c) toggleBurst(c.dataset.city);
        else toggleBurst(null);
      });
      s.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        const c = e.target.closest("[data-city]");
        const g = e.target.closest("[data-go]");
        if (g) select(g.dataset.go, { centre: false });
        else if (c) toggleBurst(c.dataset.city);
        else return;
        e.preventDefault();
      });
    }
    $("#map-all").addEventListener("click", () => setMapRow(mapRow < 0 ? Math.max(0, railRow) : -1));
    $("#map-prev").addEventListener("click", () => setMapRow(Math.max(0, (mapRow < 0 ? 1 : mapRow) - 1)));
    $("#map-next").addEventListener("click", () => setMapRow(Math.min(maxRow, mapRow + 1)));
    $("#map-cities").addEventListener("click", (e) => {
      const g = e.target.closest("[data-go]");
      if (g) select(g.dataset.go, { centre: false });
      const c = e.target.closest("[data-city-btn]");
      if (c) {
        toggleBurst(c.dataset.cityBtn, true);
        const reg = PLACE.get(c.dataset.cityBtn).region;
        scrollMapTo($("#frame-" + reg));
      }
    });
  }
  function drawMap() {
    buildMap();
    const groups = cityGroups(mapRow);
    const all = cityGroups(-1);
    const max = Math.max(...[...groups.values()].map((a) => a.length), 1);
    for (const key of ["ey", "bv"]) {
      const { f, cities, modern } = frames[key];
      cities.textContent = "";
      modern.textContent = "";
      const placed = [];
      // big cities first, so their labels win the free spots
      const names = [...all.keys()].filter((n) => PLACE.get(n)?.region === key);
      names.sort((a, b) => (groups.get(b)?.length || 0) - (groups.get(a)?.length || 0));
      const rOf = (name) => {
        const n = groups.get(name)?.length || 0;
        return n ? 9 + 15 * Math.sqrt(n / Math.max(max, 6)) : 4;
      };
      // every dot is an obstacle for every label
      for (const name of names) {
        const [x, y] = proj(f, PLACE.get(name));
        const r = rOf(name);
        placed.push([x - r, y - r, x + r, y + r]);
      }
      if (key === "ey") placed.push([0, 0, f.w * 0.4, 70]); // the title, over the sea
      else placed.push([f.w - 120, 0, f.w, 60]);
      for (const [name, x, y] of f.countries || []) {
        const w = measure(name, 700, 15) + 16;
        placed.push([x - w / 2, y - 16, x + w / 2, y + 6]);
      }
      // today's towns sit under the sages' cities: a town too close to one is left out
      const towns = (f.modern || []).filter(([, x, y]) => !names.some((n) => {
        const [cx, cy] = proj(f, PLACE.get(n));
        return Math.hypot(cx - x, cy - y) < rOf(n) + 6;
      }));
      for (const [, x, y] of towns) placed.push([x - 3, y - 3, x + 3, y + 3]);
      for (const name of names) {
        const pl = PLACE.get(name);
        const [x, y] = proj(f, pl);
        const n = groups.get(name)?.length || 0;
        const on = n > 0;
        const r = rOf(name);
        const g = el("g", { class: "city" + (on ? " on" : ""), transform: `translate(${x.toFixed(1)},${y.toFixed(1)})`, "data-city": name }, cities);
        if (on) {
          g.setAttribute("tabindex", "0");
          g.setAttribute("role", "button");
          g.setAttribute("aria-label", `${name}: ${n} חכמים`);
        }
        el("circle", { r: r.toFixed(1) }, g);
        if (on) el("text", { class: "count", y: 4.5, "text-anchor": "middle" }, g).textContent = n;
        // the name: to the side with room
        const tw = measure(name, 600, on ? 15 : 12) + 6;
        const th = on ? 18 : 14;
        // try right of the dot first (Hebrew reads from there), then left, above, below
        const opts = [[-r - 5, 0, "end"], [r + 5, 0, "start"], [0, -r - 8, "middle"], [0, r + 17, "middle"],
          [-r - 3, -16, "end"], [r + 3, -16, "start"], [-r - 3, 17, "end"], [r + 3, 17, "start"], [0, -r - 24, "middle"], [0, r + 33, "middle"]];
        let best = null;
        for (const o of opts) {
          // the map svg is left-to-right: "start" is the left edge of the text
          const bx = o[2] === "start" ? x + o[0] : o[2] === "end" ? x + o[0] - tw : x - tw / 2;
          const box = [bx, y + o[1] - th / 2 - 4, bx + tw, y + o[1] + th / 2 - 4];
          const free = box[0] > 2 && box[2] < f.w - 2 && box[1] > 2 && box[3] < f.h - 2 && !placed.some((b) => !(box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3]));
          if (free) { best = o; placed.push(box); break; }
        }
        if (!best) best = opts[0];
        el("text", { class: "cname", x: best[0], y: best[1] + 5, "text-anchor": best[2] }, g).textContent = name;
      }
      // the towns' names take whatever room is left
      for (const [name, x, y] of towns) {
        const g = el("g", { class: "town", transform: `translate(${x},${y})` }, modern);
        el("rect", { x: -2.5, y: -2.5, width: 5, height: 5 }, g);
        const tw = measure(name, 400, 11.5) + 4, th = 13;
        const opts = [[-6, 0, "end"], [6, 0, "start"], [0, -9, "middle"], [0, 14, "middle"]];
        for (const o of opts) {
          const bx = o[2] === "start" ? x + o[0] : o[2] === "end" ? x + o[0] - tw : x - tw / 2;
          const box = [bx, y + o[1] - th / 2 - 3, bx + tw, y + o[1] + th / 2 - 3];
          const free = box[0] > 2 && box[2] < f.w - 2 && box[1] > 2 && box[3] < f.h - 2 && !placed.some((b) => !(box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3]));
          if (free) {
            placed.push(box);
            el("text", { x: o[0], y: o[1] + 4, "text-anchor": o[2] }, g).textContent = name;
            break;
          }
        }
      }
    }
    if (burstCity && !groups.has(burstCity)) burstCity = null;
    drawBurst();
    drawCityList(groups);
    // heading
    const all2 = sagesAt(mapRow);
    const known = all2.filter((p) => p.cities && p.cities.length).length;
    if (mapRow < 0) {
      $("#map-title").textContent = "כל הדורות";
      $("#map-sub").textContent = `${known} חכמים במפה, מתוך ${all2.length}. בחרו דור כדי לראות מי חי בו ואיפה.`;
    } else {
      const r = D.rows[mapRow];
      $("#map-title").textContent = r.label;
      $("#map-sub").textContent = `${r.years} · ${known} חכמים במפה` + (all2.length > known ? `, ועוד ${all2.length - known} שמקומם לא ידוע` : "");
    }
    $("#map-all").setAttribute("aria-pressed", String(mapRow < 0));
    $("#map-all").textContent = mapRow < 0 ? "כל הדורות" : "הצגת כל הדורות";
    $("#map-prev").disabled = mapRow === 0;
    $("#map-next").disabled = mapRow === maxRow;
  }
  // the sages of a city, around it like rays of the sun
  function toggleBurst(name, force) {
    burstCity = force ? name : burstCity === name ? null : name;
    drawBurst();
    $$(".mc-city").forEach((d) => d.classList.toggle("on", d.dataset.city === burstCity));
  }
  function drawBurst() {
    for (const key of ["ey", "bv"]) {
      const { f, burst, cities, top } = frames[key];
      burst.textContent = "";
      top.textContent = "";
      $$(".city", cities).forEach((c) => c.classList.toggle("open", c.dataset.city === burstCity));
      const pl = burstCity && PLACE.get(burstCity);
      if (!pl || pl.region !== key) continue;
      const list = cityGroups(mapRow).get(burstCity) || [];
      const [cx, cy] = proj(f, pl);
      const SHOW = 16;
      const shown = list.slice(0, SHOW);
      const n = shown.length;
      const R = 74 + Math.max(0, n - 6) * 6;
      el("circle", { class: "halo", cx, cy, r: R + 18 }, burst);
      shown.forEach((p, i) => {
        const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
        const rr = n > 10 && i % 2 ? R + 30 : R;
        let x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
        const name = plainName(p.name);
        const w = measure(name, 600, 14) + 24, h = 30;
        x = Math.max(w / 2 + 4, Math.min(f.w - w / 2 - 4, x));
        y = Math.max(h / 2 + 4, Math.min(f.h - h / 2 - 4, y));
        el("line", { class: "ray", x1: cx, y1: cy, x2: x, y2: y }, burst);
        const g = el("g", { class: "ray-pill", transform: `translate(${x.toFixed(1)},${y.toFixed(1)})`, "data-go": p.id, tabindex: "0", role: "button", "aria-label": p.name }, top);
        g.style.setProperty("--c", colorOf(p)[0]);
        g.style.setProperty("--t", colorOf(p)[1]);
        el("rect", { x: -w / 2, y: -h / 2, width: w, height: h, rx: h / 2 }, g);
        el("text", { y: 4.5, "text-anchor": "middle" }, g).textContent = name;
      });
      if (list.length > SHOW) {
        const t = el("text", { class: "more", x: cx, y: cy + R + 46, "text-anchor": "middle" }, top);
        t.textContent = `ועוד ${list.length - SHOW} ברשימה למטה`;
      }
    }
  }
  function drawCityList(groups) {
    const box = $("#map-cities");
    box.textContent = "";
    for (const key of ["ey", "bv"]) {
      const names = [...groups.keys()].filter((n) => PLACE.get(n)?.region === key).sort((a, b) => groups.get(b).length - groups.get(a).length);
      if (!names.length) continue;
      const col = document.createElement("section");
      col.className = "mc-col " + key;
      const h = document.createElement("h3");
      h.textContent = key === "ey" ? "ארץ ישראל" : "בבל";
      col.appendChild(h);
      for (const name of names) {
        const d = document.createElement("div");
        d.className = "mc-city" + (name === burstCity ? " on" : "");
        d.dataset.city = name;
        const b = document.createElement("button");
        b.type = "button";
        b.className = "mc-name";
        b.dataset.cityBtn = name;
        b.innerHTML = `<span></span><b></b>`;
        b.firstChild.textContent = name;
        b.lastChild.textContent = groups.get(name).length;
        const chips = document.createElement("div");
        chips.className = "chips";
        for (const p of groups.get(name)) chips.appendChild(chip(p, mapRow < 0 ? p.genLabel.replace(/^[^,]*,\s*/, "") : ""));
        d.append(b, chips);
        col.appendChild(d);
      }
      box.appendChild(col);
    }
    const far = [...groups.keys()].filter((n) => PLACE.get(n)?.region === "far");
    if (far.length) {
      const p = document.createElement("p");
      p.className = "mc-far";
      p.textContent = "מחוץ למפה: " + far.map((n) => `${n} (${groups.get(n).map((x) => x.name).join(", ")})`).join(" · ");
      box.appendChild(p);
    }
  }
  function scrollMapTo(elm) {
    if (!elm) return;
    const box = $("#map-view");
    const d = elm.getBoundingClientRect().top - box.getBoundingClientRect().top - 12;
    if (d < 0 || d > box.clientHeight * 0.5) box.scrollBy({ top: d, behavior: "smooth" });
  }
  function setMapRow(row) {
    mapRow = row;
    if (row >= 0) setRailCurrent(row);
    else {
      railRow = -1;
      railItems.forEach((b) => b.setAttribute("aria-current", "false"));
    }
    drawMap();
  }
  function openMapAt(p) {
    setView("map");
    setMapRow(p.row);
    const c = (p.cities || [])[0];
    if (c) {
      toggleBurst(c, true);
      scrollMapTo($("#frame-" + PLACE.get(c).region));
    }
  }

  // ── misc ──
  const hint = $("#hint");
  let hintTimer = setTimeout(hideHint, 7000);
  function hideHint() {
    hint.classList.add("gone");
    clearTimeout(hintTimer);
  }
  const about = $("#about");
  $$("[data-open-about]").forEach((b) => b.addEventListener("click", () => about.showModal()));

  // ── the floating map of the whole world of the sages: pan and zoom, from Rome to Media ──
  const W = { built: false, k: 1, tx: 0, ty: 0, fit: 1, pts: [], sel: null, ret: null };
  const WF = G.all;
  function worldPlaces() {
    const home = cityGroups(-1);
    const visits = new Map();
    for (const v of D.visits || []) {
      const p = byId.get(v.pid);
      if (!p) continue;
      if (!visits.has(v.place)) visits.set(v.place, []);
      visits.get(v.place).push({ ...v, p });
    }
    const out = [];
    for (const pl of D.places || []) {
      const h = home.get(pl.name) || [], v = visits.get(pl.name) || [];
      if (!h.length && !v.length) continue;
      const [x, y] = proj(WF, pl);
      out.push({ pl, x, y, home: h, visits: v, n: h.length + new Set(v.map((a) => a.pid)).size });
    }
    return out.sort((a, b) => b.n - a.n);
  }
  function buildWorld() {
    if (W.built) return;
    W.built = true;
    const s = $("#world-svg");
    s.innerHTML = `<defs><clipPath id="w-landclip"><path d="${WF.land}"/></clipPath></defs><g id="w-geo"><rect class="sea" x="-4000" y="-4000" width="${WF.w + 8000}" height="${WF.h + 8000}"/><path class="land" d="${WF.land}"/><g id="w-emp" clip-path="url(#w-landclip)"></g><path class="lake" d="${WF.lakes}"/><path class="river" d="${WF.rivers}"/><path class="border" d="${WF.borders}"/></g><g id="w-names"></g><g id="w-pts"></g>`;
    W.pts = worldPlaces();
    W.names = [
      ["הים התיכון", 34.2, 22, "sea-name"], ["הים השחור", 42.6, 34.5, "sea-name"], ["הים האדום", 27.9, 34.6, "sea-name"], ["המפרץ הפרסי", 28.6, 49.2, "sea-name"],
      ["הים האגאי", 38.4, 25.2, "sea-name"], ["הים הכספי", 41.6, 50.9, "sea-name"], ["האוקיינוס האטלנטי", 44.2, -7.6, "sea-name"], ["הים הצפוני", 55.6, 3.2, "sea-name"],
      ["דנובה", 44.0, 25.3, "water-name"], ["הריינוס", 50.3, 7.4, "water-name"], ["נילוס", 27.8, 31.2, "water-name"], ["פרת", 35.0, 39.3, "water-name"], ["חידקל", 35.6, 43.4, "water-name"],
      ...(WF.countries || []).map(([n, x, y]) => [n, null, null, "country-name", x, y]),
    ].map(([n, lat, lon, cls, x0, y0]) => { const [x, y] = lat == null ? [x0, y0] : proj(WF, { lat, lon }); return { n, x, y, cls }; });
    const stage = $("#world-stage");
    // dragging: touch events on touch screens (the most reliable inside an app's web view), pointer events for a mouse or pen
    let moved = 0, last = null, pinch = null;
    const r0 = () => stage.getBoundingClientRect();
    const startPan = (pts) => {
      moved = 0;
      if (pts.length === 1) { last = pts[0]; pinch = null; }
      else if (pts.length >= 2) {
        const [a, b] = pts;
        pinch = { d: Math.max(40, Math.hypot(a[0] - b[0], a[1] - b[1])), k: W.k, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
        last = null;
      }
    };
    const movePan = (pts) => {
      if (pts.length === 1 && last) {
        const [x, y] = pts[0];
        W.tx += x - last[0]; W.ty += y - last[1];
        moved += Math.abs(x - last[0]) + Math.abs(y - last[1]);
        last = [x, y];
        drawWorld();
      } else if (pts.length >= 2 && pinch) {
        const [a, b] = pts, r = r0();
        const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
        W.tx += x - pinch.x; W.ty += y - pinch.y; // the map follows the two fingers as they move
        pinch.x = x; pinch.y = y;
        wZoomAt(pinch.k * Math.max(40, Math.hypot(a[0] - b[0], a[1] - b[1])) / pinch.d, x - r.left, y - r.top);
        moved = 99;
      }
    };
    const tps = (e) => [...e.touches].map((t) => [t.clientX, t.clientY]);
    const onCard = (e) => e.target.closest && e.target.closest(".world-card, .world-legend, .w-time, .wt-pill");
    stage.addEventListener("touchstart", (e) => { if (onCard(e)) return; startPan(tps(e)); }, { passive: true });
    stage.addEventListener("touchmove", (e) => { if (onCard(e)) return; e.preventDefault(); movePan(tps(e)); }, { passive: false });
    stage.addEventListener("touchend", (e) => { const p = tps(e); if (p.length) startPan(p), (moved = 99); else last = pinch = null; });
    stage.addEventListener("touchcancel", () => { last = pinch = null; });
    let mouseDown = false;
    stage.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch" || onCard(e)) return;
      mouseDown = true;
      startPan([[e.clientX, e.clientY]]);
    });
    stage.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch" || !mouseDown) return;
      movePan([[e.clientX, e.clientY]]);
      if (moved > 4 && !stage.hasPointerCapture(e.pointerId)) stage.setPointerCapture(e.pointerId);
    });
    const up = (e) => { if (e.pointerType !== "touch") mouseDown = false; };
    stage.addEventListener("pointerup", up);
    stage.addEventListener("pointercancel", up);
    stage.addEventListener("wheel", (e) => {
      e.preventDefault();
      const r = stage.getBoundingClientRect();
      wZoomAt(W.k * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022)), e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    s.addEventListener("click", (e) => {
      if (moved > 6) return;
      const g = e.target.closest("[data-place]");
      const em = !g && e.target.closest("[data-emp]");
      if (em) return showEmpire(em.dataset.emp);
      showPlace(g ? g.dataset.place : null);
    });
    s.addEventListener("keydown", (e) => {
      const g = e.target.closest("[data-place]");
      if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); showPlace(g.dataset.place, true); }
    });
    const mid = () => { const r = stage.getBoundingClientRect(); return [r.width / 2, r.height / 2]; };
    $("#w-in").addEventListener("click", () => wZoomAt(W.k * 1.6, ...mid()));
    $("#w-out").addEventListener("click", () => wZoomAt(W.k / 1.6, ...mid()));
    $("#w-fit").addEventListener("click", () => fitWorld(false));
    $("#w-close").addEventListener("click", closeWorld);
    $("#world").addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.stopPropagation(); if (W.sel || W.selEmp) showPlace(null); else closeWorld(); }
      if (e.key === "+" || e.key === "=") wZoomAt(W.k * 1.4, ...mid());
      if (e.key === "-") wZoomAt(W.k / 1.4, ...mid());
      if (EM && (e.key === "PageDown" || e.key === "PageUp") && !e.target.closest("input")) { e.preventDefault(); setRow(Math.max(0, Math.min(D.rows.length - 1, W.row + (e.key === "PageDown" ? 1 : -1)))); }
    });
    $("#world-card").addEventListener("click", (e) => {
      const g = e.target.closest("[data-go]");
      if (!g) return;
      closeWorld();
      openPage(byId.get(g.dataset.go));
    });
    new ResizeObserver(() => { if (!$("#world").hidden) fitWorld(true); }).observe(stage);
    buildEmpires();
  }
  function wZoomAt(k, cx, cy) {
    k = Math.max(W.kmin || 1, Math.min(28, k));
    const s = W.fit * W.k, s2 = W.fit * k;
    W.tx = cx - (cx - W.tx) * (s2 / s);
    W.ty = cy - (cy - W.ty) * (s2 / s);
    W.k = k;
    drawWorld();
  }
  // first view: the whole map on a wide screen; on a narrow one, the Land of Israel and its neighbours
  function fitWorld(keep) {
    const r = $("#world-stage").getBoundingClientRect();
    W.fit = Math.min(r.width / WF.w, r.height / WF.h);
    // never smaller than the window: the map always covers it, with nothing empty around
    W.kmin = Math.max(r.width / WF.w, r.height / WF.h) / W.fit;
    if (keep) { W.k = Math.max(W.k, W.kmin); return drawWorld(); }
    // the first view frames the heart of it: from Italy to Media on a wide screen, the Land of Israel
    // to Babylonia on a narrow one; the rest of the map (Europe, the far east of Persia) is a drag away
    const wide = r.width / r.height > 1.3;
    const [lo0, la0, lo1, la1] = wide ? [11, 27, 50, 44] : [33.2, 29.4, 45.6, 37.4];
    const [x0, y0] = proj(WF, { lat: la1, lon: lo0 }), [x1, y1] = proj(WF, { lat: la0, lon: lo1 });
    W.k = Math.max(W.kmin, Math.min(r.width / ((x1 - x0) * W.fit), r.height / ((y1 - y0) * W.fit)));
    const s = W.fit * W.k;
    W.tx = r.width / 2 - ((x0 + x1) / 2) * s;
    W.ty = r.height / 2 - ((y0 + y1) / 2) * s;
    drawWorld();
  }
  function drawWorld() {
    const stage = $("#world-stage").getBoundingClientRect();
    const s = W.fit * W.k;
    // the map never leaves a gap: when it is bigger than the window it covers it, when smaller it is centred
    const clampT = (t, size, view) => (size >= view ? Math.min(0, Math.max(view - size, t)) : (view - size) / 2);
    W.tx = clampT(W.tx, WF.w * s, stage.width);
    W.ty = clampT(W.ty, WF.h * s, stage.height);
    $("#w-geo").setAttribute("transform", `translate(${W.tx.toFixed(1)},${W.ty.toFixed(1)}) scale(${s.toFixed(5)})`);
    $("#w-geo").style.setProperty("--sw", (1 / s).toFixed(4));
    const X = (x) => x * s + W.tx, Y = (y) => y * s + W.ty;
    const gn = $("#w-names");
    gn.textContent = "";
    const boxes = [];
    const free = (b) => !boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
    const snap = W.emp && EM ? EM.snaps[W.snap] : null;
    if (snap) {
      for (const sh of snap.shapes) {
        const nm = empName(sh.k, snap);
        if (!nm) continue;
        // a small state (Judea) is named only when its shape is big enough on the screen, or beside it
        const px = Math.sqrt(sh.a) * WF.s * s;
        if (px < 26 && sh.k !== "judea") continue;
        const x = X(sh.at[0]), y = Y(sh.at[1]);
        const small = sh.k === "judea" && px < 70;
        const pk = powerOf(sh.k);
        const t = el("text", { ...(pk ? { "data-emp": pk } : {}), class: "emp-name" + (small ? " emp-small" : ""), x: (small ? x - 18 : x).toFixed(1), y: y.toFixed(1), "text-anchor": small ? "end" : "middle", style: `--ec:${EMC[sh.k] || EMC.other}` }, gn);
        t.textContent = nm;
        const w = nm.length * (small ? 7 : 9.5);
        boxes.push(small ? [x - 18 - w, y - 14, x - 18, y + 4] : [x - w / 2, y - 16, x + w / 2, y + 5]);
      }
      for (const lb of snap.labels) {
        el("text", { class: "emp-name emp-other", x: X(lb.at[0]).toFixed(1), y: Y(lb.at[1]).toFixed(1), "text-anchor": "middle" }, gn).textContent = lb.n;
      }
    }
    for (const nm of W.names) {
      if (nm.cls === "country-name" || W.k > 9) continue;
      el("text", { class: nm.cls, x: X(nm.x).toFixed(1), y: Y(nm.y).toFixed(1), "text-anchor": "middle" }, gn).textContent = nm.n;
    }
    const gp = $("#w-pts");
    gp.textContent = "";
    // markers first (biggest under), then labels where there is room
    const shown = [];
    for (const d of W.pts) {
      const x = X(d.x), y = Y(d.y);
      if (x < -40 || y < -40 || x > stage.width + 40 || y > stage.height + 40) continue;
      const r = Math.min(16, 4 + Math.sqrt(d.n) * 2.2) * Math.min(1.25, 0.8 + W.k * 0.05);
      const dim = snap && !d.home.some((p) => p.row === W.row) && !d.visits.some((v) => v.p.row === W.row);
      if (dim && W.sel !== d.pl.name) continue;
      const g = el("g", { class: "w-pt " + d.pl.region + (d.home.length ? "" : " visit-only") + (W.sel === d.pl.name ? " on" : "") + (dim ? " dim" : ""), "data-place": d.pl.name, tabindex: 0, role: "button",
        "aria-label": `${d.pl.name}: ${d.home.length ? d.home.length + " ישבו בה" : ""}${d.home.length && d.visits.length ? ", " : ""}${d.visits.length ? d.visits.length + " ביקורים" : ""}` }, gp);
      el("circle", { class: "w-hit", cx: x.toFixed(1), cy: y.toFixed(1), r: Math.max(r + 6, 14) }, g);
      el("circle", { class: "w-dot", cx: x.toFixed(1), cy: y.toFixed(1), r: r.toFixed(1) }, g);
      if (d.home.length && d.visits.length) el("circle", { class: "w-ring", cx: x.toFixed(1), cy: y.toFixed(1), r: (r + 3.5).toFixed(1) }, g);
      if (d.n > 1 && r >= 8) el("text", { class: "w-n", x: x.toFixed(1), y: (y + 4).toFixed(1), "text-anchor": "middle" }, g).textContent = d.n;
      boxes.push([x - r, y - r, x + r, y + r]);
      shown.push({ d, x, y, r, g });
    }
    for (const { d, x, y, r, g } of shown) {
      if (g.classList.contains("dim") && W.sel !== d.pl.name) continue;
      const w = d.pl.name.length * 7.6 + 6;
      // try the label on the left, then on the right, then above
      for (const [ax, ay, anchor] of [[x - r - 4, y + 4.5, "end"], [x + r + 4, y + 4.5, "start"], [x, y - r - 6, "middle"]]) {
        const bx = anchor === "end" ? ax - w : anchor === "start" ? ax : ax - w / 2;
        const b = [bx, ay - 13, bx + w, ay + 3];
        if (W.sel !== d.pl.name && !free(b)) continue;
        boxes.push(b);
        el("text", { class: "w-label", x: ax.toFixed(1), y: ay.toFixed(1), "text-anchor": anchor }, g).textContent = d.pl.name;
        break;
      }
    }
    // today's countries, so the reader knows where things are: last, only where nothing else is
    for (const nm of W.names) {
      if (nm.cls !== "country-name") continue;
      const x = X(nm.x), y = Y(nm.y);
      if (x < -60 || y < -20 || x > stage.width + 60 || y > stage.height + 20) continue;
      const w = nm.n.length * 8.4 + 8;
      const b = [x - w / 2, y - 12, x + w / 2, y + 4];
      if (!free(b)) continue;
      boxes.push(b);
      el("text", { class: "country-name" + (snap ? " today" : ""), x: x.toFixed(1), y: y.toFixed(1), "text-anchor": "middle" }, gn).textContent = nm.n;
    }
  }
  // ---- who ruled where, generation by generation ----
  const EM = window.EMPIRES;
  const EMC = { rome: "#c0584a", byzantium: "#4f7fc0", ptolemaic: "#d9a23a", seleucid: "#4f7fc0", parthia: "#1f9a7a", sasanian: "#8a5fb8", judea: "#e07b39", other: "#b9b2a3" };
  const EMN = { rome: "רומא", byzantium: "ביזנטיון", ptolemaic: "בית תלמי", seleucid: "בית סלווקוס", parthia: "האימפריה הפרתית", sasanian: "פרס הסאסאנית" };
  const JUDEA = { s300: "יהודה", s250: "יהודה", s160: "יהודה החשמונאית", s100: "ממלכת החשמונאים", s40: "יהודה (בחסות רומא)" };
  function empName(k, snap) {
    if (k === "judea") return JUDEA[snap.key] || "יהודה";
    return EMN[k] || "";
  }
  // the kingdoms layer starts hidden: only its button shows, and the panel opens when it is pressed
  W.emp = false;
  W.row = 0;
  W.snap = 0;
  function buildEmpires() {
    if (!EM) { $("#w-time").hidden = true; $("#wt-pill").hidden = true; return; }
    const g = $("#w-emp");
    EM.snaps.forEach((sn, i) => {
      const sg = el("g", { class: "emp-snap", "data-i": i }, g);
      // biggest first, so Judea stays on top
      for (const sh of [...sn.shapes].sort((a, b) => b.a - a.a)) {
        const pk = powerOf(sh.k);
        el("path", { class: "emp emp-" + sh.k, d: sh.d, style: `--ec:${EMC[sh.k] || EMC.other}`, ...(pk ? { "data-emp": pk } : {}) }, sg);
      }
    });
    const rg = $("#wt-range");
    rg.max = D.rows.length - 1;
    rg.addEventListener("input", () => setRow(+rg.value));
    $("#wt-prev").addEventListener("click", () => setRow(Math.max(0, W.row - 1)));
    $("#wt-next").addEventListener("click", () => setRow(Math.min(D.rows.length - 1, W.row + 1)));
    // three states: off (button only, no colours), open (panel and colours), minimised (button with the
    // generation's name, colours stay on the map)
    const setPanel = (state) => {
      W.emp = state !== "off";
      $("#world").classList.toggle("emp-off", !W.emp);
      $("#w-time").hidden = state !== "open";
      $("#wt-pill").hidden = state === "open";
      $("#wt-pill").setAttribute("aria-expanded", String(state === "open"));
      $("#wt-pill").classList.toggle("on", state === "min");
      pillText();
      drawWorld();
      if (state === "open") $("#wt-min").focus({ preventScroll: true });
      else if (document.activeElement && $("#w-time").contains(document.activeElement)) $("#wt-pill").focus({ preventScroll: true });
    };
    W.setPanel = setPanel;
    $("#wt-pill").addEventListener("click", () => setPanel("open"));
    $("#wt-min").addEventListener("click", () => setPanel("min"));
    $("#wt-off").addEventListener("click", () => setPanel("off"));
    $("#world").classList.add("emp-off");
    $("#wt-more").addEventListener("click", () => {
      const open = $("#w-time").classList.toggle("open");
      $("#wt-more").setAttribute("aria-expanded", String(open));
      $("#wt-more").textContent = open ? "הסתרה" : "מה קרה?";
    });
    // on a wide screen the text starts open; on a phone, folded
    if (matchMedia("(min-width: 721px)").matches) {
      $("#w-time").classList.add("open");
      $("#wt-more").setAttribute("aria-expanded", "true");
      $("#wt-more").textContent = "הסתרה";
    }
    setRow(W.row, true);
  }
  function pillText() {
    const on = W.emp && $("#w-time").hidden;
    $("#wt-pill-t").textContent = on ? `ממלכות · ${D.rows[W.row].label}` : "ממלכות לפי דורות";
  }
  function setRow(i, first) {
    W.row = i;
    $("#wt-range").value = i;
    const si = Math.max(0, EM.snaps.findIndex((s) => s.rows.includes(i)));
    const changed = si !== W.snap || first;
    W.snap = si;
    const sn = EM.snaps[si];
    if (changed) {
      $$("#w-emp .emp-snap").forEach((g) => g.classList.toggle("on", +g.dataset.i === si));
      $("#wt-year").textContent = sn.year;
      $("#wt-text").textContent = sn.text;
      const keys = $("#wt-keys");
      keys.textContent = "";
      const seen = new Set();
      for (const sh of [...sn.shapes].sort((a, b) => b.a - a.a)) {
        const nm = sh.k === "byzantium" ? "ביזנטיון (רומא המזרחית)" : empName(sh.k, sn) || (sh.k === "other" ? "ממלכות אחרות" : "");
        if (!nm || seen.has(nm)) continue;
        seen.add(nm);
        const pk = powerOf(sh.k);
        const sp = document.createElement(pk ? "button" : "span");
        const sw = document.createElement("i");
        sw.style.background = EMC[sh.k] || EMC.other;
        sp.append(sw, nm);
        if (pk) {
          sp.type = "button";
          sp.className = "wt-key";
          sp.dataset.emp = pk;
          sp.title = "מי היו, ציר זמן ואזכורים בתלמוד";
          sp.addEventListener("click", () => showEmpire(pk));
        }
        keys.appendChild(sp);
      }
    }
    const r = D.rows[i];
    pillText();
    $("#wt-gen").textContent = r.label;
    $("#wt-gyears").textContent = r.years;
    $("#wt-prev").disabled = i === 0;
    $("#wt-next").disabled = i === D.rows.length - 1;
    drawWorld();
  }
  // which article a shape opens (the small states have none)
  function powerOf(k) {
    return D.powers && D.powers[k] ? k : null;
  }
  function foldTime() {
    if (matchMedia("(min-width: 721px)").matches) return;
    $("#w-time").classList.remove("open");
    $("#wt-more").setAttribute("aria-expanded", "false");
    $("#wt-more").textContent = "מה קרה?";
  }
  function showEmpire(k, focus) {
    const pw = D.powers && D.powers[k];
    if (!pw) return;
    foldTime();
    W.sel = null;
    W.selEmp = k;
    drawWorld();
    $$("#w-emp .emp").forEach((p) => p.classList.toggle("sel", p.dataset.emp === k));
    const card = $("#world-card");
    card.textContent = "";
    card.className = "world-card wc-emp";
    card.style.setProperty("--ec", EMC[k] || EMC.other);
    const top = document.createElement("div");
    top.className = "wc-top";
    const hw = document.createElement("div");
    const h = document.createElement("h3");
    h.textContent = pw.name;
    const yr = document.createElement("p");
    yr.className = "wc-note";
    yr.textContent = pw.years;
    hw.append(h, yr);
    const x = document.createElement("button");
    x.type = "button";
    x.className = "wc-x";
    x.setAttribute("aria-label", "סגירת הכרטיס");
    x.textContent = "×";
    x.addEventListener("click", () => showPlace(null));
    top.append(hw, x);
    card.appendChild(top);
    for (const t of pw.paras) {
      const p = document.createElement("p");
      p.className = "wc-para";
      p.textContent = t;
      card.appendChild(p);
    }
    const rulers = pw.rulers.map((id) => byId.get(id)).filter(Boolean);
    if (rulers.length) {
      const t = document.createElement("h4");
      t.textContent = "שליטים בעץ המלכות";
      const ul = document.createElement("ul");
      for (const p of rulers) {
        const li = document.createElement("li");
        const b = document.createElement("button");
        b.type = "button";
        b.className = "wc-sage";
        b.dataset.go = p.id;
        b.style.setProperty("--c", EMC[k] || EMC.other);
        b.textContent = p.name;
        li.appendChild(b);
        ul.appendChild(li);
      }
      card.append(t, ul);
    }
    if (pw.events.length) {
      const t = document.createElement("h4");
      t.textContent = `ציר זמן ואזכורים בתלמוד (${pw.events.filter((e) => e.src.length).length} עם מקור)`;
      const ol = document.createElement("ol");
      ol.className = "wc-tl";
      for (const ev of pw.events) {
        const li = document.createElement("li");
        if (ev.src.length) li.className = "has-src";
        const y = document.createElement("b");
        y.textContent = ev.y;
        const tx = document.createElement("span");
        tx.textContent = ev.t + " ";
        for (const sr of ev.src) {
          const a = document.createElement("a");
          a.className = "qt-src";
          a.href = sr.url;
          a.target = "_blank";
          a.rel = "noopener";
          a.textContent = sr.he;
          tx.appendChild(a);
        }
        li.append(y, tx);
        ol.appendChild(li);
      }
      card.append(t, ol);
    }
    card.hidden = false;
    card.scrollTop = 0;
    if (focus !== false) x.focus({ preventScroll: true });
  }
  function showPlace(name, focus) {
    W.sel = name;
    W.selEmp = null;
    $$("#w-emp .emp.sel").forEach((p) => p.classList.toggle("sel", false));
    $("#world-card").className = "world-card";
    const card = $("#world-card");
    drawWorld();
    if (!name) { card.hidden = true; return; }
    foldTime();
    const d = W.pts.find((x) => x.pl.name === name);
    card.textContent = "";
    const top = document.createElement("div");
    top.className = "wc-top";
    const h = document.createElement("h3");
    h.textContent = name;
    const x = document.createElement("button");
    x.type = "button";
    x.className = "wc-x";
    x.setAttribute("aria-label", "סגירת הכרטיס");
    x.textContent = "×";
    x.addEventListener("click", () => showPlace(null));
    top.append(h, x);
    card.appendChild(top);
    if (d.pl.note) {
      const n = document.createElement("p");
      n.className = "wc-note";
      n.textContent = d.pl.note;
      card.appendChild(n);
    }
    const list = (title, items, render) => {
      if (!items.length) return;
      const t = document.createElement("h4");
      t.textContent = title;
      const ul = document.createElement("ul");
      for (const it of items) { const li = document.createElement("li"); render(li, it); ul.appendChild(li); }
      card.append(t, ul);
    };
    const chipOf = (p) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "wc-sage";
      b.dataset.go = p.id;
      b.style.setProperty("--c", colorOf(p)[0]);
      b.textContent = p.name;
      const g = D.rows.find((r) => r.row === p.row);
      if (g) { const sm = document.createElement("small"); sm.textContent = g.label; b.appendChild(sm); }
      return b;
    };
    list(d.home.length === 1 ? "ישב כאן" : `ישבו כאן (${d.home.length})`, d.home, (li, p) => li.appendChild(chipOf(p)));
    // one entry per sage, with every source that puts him here
    const byP = new Map();
    for (const v of d.visits) { if (!byP.has(v.pid)) byP.set(v.pid, []); byP.get(v.pid).push(v); }
    list(byP.size === 1 ? "ביקור" : `ביקורים ומסעות (${byP.size})`, [...byP.values()], (li, vs) => {
      li.className = "wc-visit";
      li.appendChild(chipOf(vs[0].p));
      for (const v of vs) {
        const n = document.createElement("span");
        n.className = "wc-vnote";
        n.textContent = v.note + " ";
        for (const s of v.src) {
          const a = document.createElement("a");
          a.className = "qt-src";
          a.href = s.url;
          a.target = "_blank";
          a.rel = "noopener";
          a.textContent = s.he;
          n.appendChild(a);
        }
        li.appendChild(n);
      }
    });
    card.hidden = false;
    if (focus) card.querySelector("button, a")?.focus();
  }
  function openWorld(row) {
    buildWorld();
    if (EM && typeof row === "number") { setRow(row); W.setPanel?.("open"); }
    W.ret = document.activeElement;
    $("#world").hidden = false;
    document.body.classList.add("world-on");
    fitWorld(false);
    $("#w-close").focus();
  }
  function closeWorld() {
    $("#world").hidden = true;
    document.body.classList.remove("world-on");
    W.ret?.focus?.();
  }
  $("#world-open").addEventListener("click", () => openWorld());

  function fromHash() {
    const h = decodeURIComponent(location.hash.slice(1));
    if (h.startsWith("story/")) {
      const [, raw, n] = h.split("/");
      const id = raw.replace(/-/g, "_");
      const list = D.stories[id];
      if (byId.has(id) && list) {
        select(id, { centre: true, push: false });
        openPage(byId.get(id), false);
        const i = Math.min(Math.max((+n || 1) - 1, 0), list.length - 1);
        if (svOf !== byId.get(id) || svIdx !== i || sv.hidden) openStory(byId.get(id), i);
      }
      return;
    }
    if (!sv.hidden) closeStory(false);
    if (h.startsWith("quotes/")) {
      const id = h.slice(7).replace(/-/g, "_");
      if (byId.has(id)) {
        select(id, { centre: true, push: false });
        if (qvOf !== byId.get(id) || qv.hidden) openQuotes(byId.get(id), false);
      }
      return;
    }
    if (!qv.hidden) closeQuotes(false);
    if (h.startsWith("page/")) {
      const id = h.slice(5).replace(/-/g, "_");
      if (byId.has(id)) {
        select(id, { centre: true, push: false });
        openPage(byId.get(id), false);
      }
      return;
    }
    if (h === "map") return setView("map");
    if (h === "stories") return setView("stories");
    const id = h.replace(/-/g, "_");
    if (id && byId.has(id)) {
      closePage();
      select(id, { centre: true, push: false });
    }
  }
  window.addEventListener("hashchange", fromHash);

  // ── start ──
  const start = () => {
    layout();
    draw();
    buildLegend();
    applyEdgeFilter();
    buildRail();
    buildEras();
    applyEraMode();
    buildList();
    // open at the top of the chain, at a readable size
    const r = svgSize();
    const k = isPhone() ? 0.72 : 0.9;
    const root = byId.get(ROOT);
    view.k = k;
    view.x = (r.width - colW()) / 2 - root.x * k;
    view.y = 40 - 0 * k;
    apply();
    if (location.hash.length > 1) fromHash();
  };
  (document.fonts && document.fonts.load ? Promise.all([document.fonts.load("600 15px Heebo"), document.fonts.load("400 12px Heebo")]) : Promise.resolve())
    .catch(() => {})
    .then(start);
})();
