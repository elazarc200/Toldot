/* סדר הדורות: generations × centres chart. No dependencies. */
(() => {
  "use strict";

  const D = window.DOROT;
  const NS = "http://www.w3.org/2000/svg";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // ── constants ──
  const PILL_H = 32;
  const LINE_H = 42; // pill + vertical gap
  const PILL_GAP = 8;
  const CELL_PAD_X = 14;
  const ROW_PAD = 16;
  const ROW_MIN = 74;
  const GUTTER = 190; // generation labels, at the right edge
  const FONT = "Frank Ruhl Libre";
  const SHORT = { malchut: "מלכות", nasi: "נשיאים", tib: "טבריה", ey: "ארץ ישראל", sura: "סורא", pumb: "פומבדיתא", bavel: "שאר בבל", rg: "ראש גולה" };

  const EDGE_TYPES = [
    { id: "succession", label: "ירושה בנשיאות ובישיבה", on: true, types: ["succession"] },
    { id: "teacher", label: "רב ותלמיד", on: false, types: ["teacher"] },
    { id: "family", label: "משפחה", on: false, types: ["parent", "inlaw", "spouse", "kin"] },
    { id: "peer", label: "חברים ובני פלוגתא", on: false, types: ["peer"] },
  ];
  const SAMPLE = {
    succession: 'stroke="#2f74a3" stroke-width="2.6"',
    teacher: 'stroke="#15201b" stroke-width="1.6"',
    family: 'stroke="#15201b" stroke-width="2" stroke-dasharray="6 4"',
    peer: 'stroke="#15201b" stroke-width="2" stroke-dasharray="1.5 5" stroke-linecap="round"',
  };

  // ── model ──
  const gens = new Map(D.gens.map((g) => [g.id, g]));
  const lanes = D.lanes.map((l, i) => ({ ...l, i, c: `var(--${l.id})`, d: `var(--${l.id}-d)` }));
  const laneById = new Map(lanes.map((l) => [l.id, l]));
  const people = D.people.map((p, i) => {
    const g = gens.get(p.gen);
    return { ...p, idx: i, row: g.row, period: g.period, genLabel: g.label, genYears: g.years, links: [], L: laneById.get(p.lane) };
  });
  const byId = new Map(people.map((p) => [p.id, p]));
  const links = D.links.map((l, i) => ({ ...l, i, a: byId.get(l.from), b: byId.get(l.to) }));
  for (const l of links) {
    l.a.links.push(l);
    l.b.links.push(l);
  }
  const FEMALE = new Set(["shlomtzion", "bruria", "yalta", "bat_chisda", "alexandra", "miriam_h", "shlomit", "rachel", "meyasha"]);
  const MARTYRS = ["yishmael_kg", "rashbag1", "akiva", "chanina_teradyon", "yehuda_bava", "yehuda_dama", "chutzpit", "chananya_chachinai", "yeshevav", "elazar_shamua"];
  const martyrNo = new Map(MARTYRS.filter((id) => byId.has(id)).map((id, i) => [id, i + 1]));
  const maxRow = Math.max(...people.map((p) => p.row));

  const isNasi = (p) => /נשיא/.test(p.role) && !/נשיא המרד/.test(p.role);
  const isRG = (p) => /ריש גלותא/.test(p.role);
  const isHead = (p) => /ראש ישיבה|ראש הישיבה/.test(p.role);
  const isHP = (p) => /כהן גדול/.test(p.role);
  const isCtx = (p) => /אסכולה/.test(p.role);
  const plainName = (n) => n.replace(/\s*\(.*?\)\s*/g, " ").trim();
  const norm = (s) =>
    s
      .replace(/[\u0591-\u05C7]/g, "")
      .replace(/["'״׳`()\-–־,.]/g, " ")
      .replace(/(^|\s)(ר|רבי|רב|רבן|מר)(?=\s|$)/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  const mark = (p) => (isNasi(p) || isRG(p) ? "crown" : isHead(p) ? "head" : isHP(p) ? "hp" : null);

  // ── text measurement ──
  const ctx2d = document.createElement("canvas").getContext("2d");
  const measure = (text, weight, size, family = FONT) => {
    ctx2d.font = `${weight} ${size}px "${family}", serif`;
    return ctx2d.measureText(text).width;
  };

  // ── layout: lanes left↔right, generations top↓bottom ──
  // Inside a generation, whoever learned from (or was the son or successor of) a member of the
  // same generation drops to the next tier, so links run downwards like a family tree.
  const MAX_TIER = 2;
  const TIER_GAP = 22;
  let bounds, rowY = [], rowH = [], tierLines = [];
  function layout() {
    for (const p of people) {
      const extra = 12 + (mark(p) ? 18 : 0) + (martyrNo.has(p.id) ? 22 : 0);
      p.w = Math.ceil(measure(p.name, 600, 16) + 26 + extra);
      p.h = PILL_H;
      p.tier = 0;
    }
    const down = links.filter((l) => l.a.row === l.b.row && (l.type === "teacher" || l.type === "parent" || l.type === "succession" || l.type === "inlaw"));
    for (let it = 0; it < 6; it++) for (const l of down) l.b.tier = Math.max(l.b.tier, Math.min(MAX_TIER, l.a.tier + 1));

    const cell = new Map();
    for (const p of people) {
      const k = p.row + "|" + p.tier + "|" + p.lane;
      if (!cell.has(k)) cell.set(k, []);
      cell.get(k).push(p);
    }
    const cellOf = (r, t, L) => cell.get(r + "|" + t + "|" + L.id) || [];
    // lane widths: wide enough that the busiest cell needs about three lines
    for (const L of lanes) {
      let need = 0, widest = 0;
      for (let r = 0; r <= maxRow; r++)
        for (let t = 0; t <= MAX_TIER; t++) {
          const c = cellOf(r, t, L);
          const sum = c.reduce((s, p) => s + p.w + PILL_GAP, 0);
          need = Math.max(need, sum / 3);
          for (const p of c) widest = Math.max(widest, p.w);
        }
      L.w = Math.ceil(Math.max(200, widest, Math.min(640, need)) + CELL_PAD_X * 2);
    }
    const totalW = GUTTER + lanes.reduce((s, L) => s + L.w, 0);
    let x = totalW - GUTTER;
    for (const L of lanes) {
      L.x2 = x;
      L.x1 = x - L.w;
      x = L.x1;
    }
    // order inside a cell: office holders first, then under the people they learned from
    const anchorX = (p) => {
      let s = 0, n = 0;
      for (const l of p.links) {
        const o = l.a === p ? l.b : l.a;
        const earlier = o.row < p.row || (o.row === p.row && o.tier < p.tier);
        if (!earlier || o.cx == null || l.type === "peer") continue;
        const wt = l.type === "parent" || l.type === "succession" ? 2 : 1;
        s += o.cx * wt;
        n += wt;
      }
      return n ? s / n : null;
    };
    const flow = (c, L) => {
      const inner = L.w - CELL_PAD_X * 2;
      const mid = (L.x1 + L.x2) / 2;
      c.forEach((p) => (p.ax = anchorX(p) ?? mid));
      const rank = (p) => (mark(p) ? 0 : 1);
      c.sort((a, b) => rank(a) - rank(b) || b.ax - a.ax || a.idx - b.idx);
      const lines = [[]];
      let used = 0;
      for (const p of c) {
        if (used && used + p.w > inner) {
          lines.push([]);
          used = 0;
        }
        lines[lines.length - 1].push(p);
        used += p.w + PILL_GAP;
      }
      lines.forEach((ln, li) => {
        const lineW = ln.reduce((s, p) => s + p.w, 0) + PILL_GAP * (ln.length - 1);
        let px = L.x2 - CELL_PAD_X - Math.max(0, (inner - lineW) / 2);
        for (const p of ln) {
          p.cx = px - p.w / 2;
          p.line = li;
          px -= p.w + PILL_GAP;
        }
      });
      return c.length ? lines.length : 0;
    };
    let y = 0;
    for (let r = 0; r <= maxRow; r++) {
      rowY[r] = y;
      tierLines[r] = [];
      let cy = y + ROW_PAD;
      let used = 0;
      for (let t = 0; t <= MAX_TIER; t++) {
        let lines = 0;
        const nLines = new Map();
        for (const L of lanes) {
          const n = flow(cellOf(r, t, L), L);
          nLines.set(L.id, n);
          lines = Math.max(lines, n);
        }
        if (!lines) continue;
        if (used) {
          tierLines[r].push(cy - (LINE_H - PILL_H) + (LINE_H - PILL_H + TIER_GAP) / 2);
          cy += TIER_GAP;
        }
        const block = lines * LINE_H - (LINE_H - PILL_H);
        for (const L of lanes) {
          const n = nLines.get(L.id);
          if (!n) continue;
          const own = n * LINE_H - (LINE_H - PILL_H);
          for (const p of cellOf(r, t, L)) {
            p.x = p.cx;
            p.y = cy + (block - own) / 2 + p.line * LINE_H + PILL_H / 2;
          }
        }
        cy += block + (LINE_H - PILL_H);
        used++;
      }
      const h = Math.max(ROW_MIN, cy - (LINE_H - PILL_H) + ROW_PAD - y);
      // centre the content when the row is taller than its content (empty rows)
      rowH[r] = h;
      y += h;
    }
    bounds = { x: lanes[lanes.length - 1].x1 - 30, y: -10, w: totalW + 30, h: y + 20, right: totalW };
  }

  // ── svg ──
  const svg = $("#svg");
  const vp = $("#viewport");
  const gBands = $("#bands");
  const gEdges = $("#edges");
  const gNodes = $("#nodes");
  const el = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (parent) parent.appendChild(e);
    return e;
  };

  function edgePath(l) {
    const { a, b } = l;
    if (Math.abs(a.y - b.y) < 2) {
      const [p, q] = a.x > b.x ? [a, b] : [b, a];
      const x1 = p.x - p.w / 2, x2 = q.x + q.w / 2;
      if (x1 - x2 < 30) return `M${x1 + 4},${p.y} L${x2 - 4},${q.y}`;
      const yt = p.y - PILL_H / 2;
      const lift = Math.min(30, 12 + (x1 - x2) / 14);
      return `M${p.x},${yt} C${p.x},${yt - lift} ${q.x},${yt - lift} ${q.x},${yt}`;
    }
    const [top, bot] = a.y < b.y ? [a, b] : [b, a];
    const y1 = top.y + PILL_H / 2, y2 = bot.y - PILL_H / 2;
    const my = Math.min(80, (y2 - y1) * 0.5);
    return `M${top.x},${y1} C${top.x},${y1 + my} ${bot.x},${y2 - my} ${bot.x},${y2}`;
  }

  function draw() {
    gBands.textContent = "";
    gEdges.textContent = "";
    gNodes.textContent = "";
    const X1 = bounds.x, X2 = bounds.right;

    // lane tints, as thin columns
    for (const L of lanes) {
      el("rect", { class: "band", x: L.x1, y: 0, width: L.w, height: rowY[maxRow] + rowH[maxRow], fill: L.d, "fill-opacity": 0.045 }, gBands);
    }
    // the divide between Eretz Israel and Babylonia
    const bvFirst = lanes.find((L) => L.region === "BV");
    el("line", { class: "split", x1: bvFirst.x2, x2: bvFirst.x2, y1: 0, y2: rowY[maxRow] + rowH[maxRow] }, gBands);

    // rows
    let lastPeriod = null;
    for (const r of D.rows) {
      const y = rowY[r.row], h = rowH[r.row];
      const per = D.gens.find((g) => g.row === r.row).period;
      const amoraim = per === "ey" || per === "bavel";
      const perKey = amoraim ? "amoraim" : per;
      const strong = perKey !== lastPeriod;
      lastPeriod = perKey;
      el("line", { class: "row-line", x1: X1, x2: X2, y1: y, y2: y, "stroke-opacity": strong ? 0.5 : 0.1, "stroke-width": strong ? 1.5 : 1 }, gBands);
      const ly = tierLines[r.row].length ? y + 34 : y + h / 2 - 2;
      const t = el("text", { class: "row-label", x: X2 - 18, y: ly, "text-anchor": "start" }, gBands);
      t.textContent = r.label;
      const t2 = el("text", { class: "row-years", x: X2 - 18, y: ly + 19, "text-anchor": "start" }, gBands);
      t2.textContent = r.years;
      // tiers inside a generation
      for (const ty of tierLines[r.row]) {
        el("line", { class: "tier-line", x1: X1, x2: lanes[0].x2, y1: ty, y2: ty }, gBands);
        if (ty < ly + 40) continue;
        const tl = el("text", { class: "tier-label", x: X2 - 18, y: ty + 4, "text-anchor": "start" }, gBands);
        tl.textContent = "↓ למדו מבני דורם";
      }
    }

    // edges
    for (const l of links) {
      const cls = `edge ${l.type}${l.uncertain ? " uncertain" : ""}`;
      l.el = el("path", { class: cls, d: edgePath(l) }, gEdges);
      if (l.type === "succession") l.el.style.setProperty("--d", l.b.L.d);
    }

    // nodes
    for (const p of people) {
      const g = el("g", {
        class: `node${isCtx(p) ? " ctx" : ""}`,
        transform: `translate(${p.x},${p.y})`,
        tabindex: "0",
        role: "button",
        "aria-label": `${p.name}, ${p.genLabel}, ${p.L.label}`,
        "data-id": p.id,
      }, gNodes);
      g.style.setProperty("--c", p.L.c);
      g.style.setProperty("--d", p.L.d);
      el("rect", { class: "box", x: -p.w / 2, y: -PILL_H / 2, width: p.w, height: PILL_H, rx: 7 }, g);
      el("rect", { class: "stripe", x: p.w / 2 - 9, y: -PILL_H / 2 + 6, width: 4, height: PILL_H - 12, rx: 2 }, g);
      // RTL: marks go at the right (start) end of the pill
      let rx = p.w / 2 - 25;
      const m = mark(p);
      if (m === "crown") {
        el("path", { class: "crown", d: `M${rx - 6},4 L${rx - 6},-4 L${rx - 3},-1 L${rx},-6 L${rx + 3},-1 L${rx + 6},-4 L${rx + 6},4 Z` }, g);
        rx -= 18;
      } else if (m === "head") {
        el("rect", { class: "head-mark", x: rx - 4, y: -4, width: 8, height: 8, transform: `rotate(45 ${rx} 0)` }, g);
        rx -= 18;
      } else if (m === "hp") {
        el("path", { class: "head-mark", d: `M${rx},-6 L${rx + 5.5},4 L${rx - 5.5},4 Z` }, g);
        rx -= 18;
      }
      const textRight = rx + (m ? 4 : 0);
      if (martyrNo.has(p.id)) {
        const lx = -p.w / 2 + 14;
        el("circle", { class: "fallen", cx: lx, cy: 0, r: 8.5 }, g);
        const n = el("text", { x: lx, y: 4, "text-anchor": "middle", fill: "#fff", "font-size": 11, "font-weight": 600, "font-family": "Plex Hebrew, sans-serif" }, g);
        n.textContent = martyrNo.get(p.id);
      }
      const name = el("text", { class: "name", x: textRight + (m ? 0 : 0), y: 5.5, "text-anchor": m || martyrNo.has(p.id) ? "start" : "middle" }, g);
      if (!m && !martyrNo.has(p.id)) name.setAttribute("x", 4);
      else if (!m) name.setAttribute("x", p.w / 2 - 17);
      name.textContent = p.name;
      p.el = g;
    }
  }

  // ── lane headers (HTML, follow horizontal pan/zoom) ──
  const head = $("#lanes-head");
  function buildLaneHeads() {
    head.textContent = "";
    for (const L of lanes) {
      const d = document.createElement("div");
      d.className = "lane-h";
      d.style.setProperty("--c", L.d);
      d.textContent = L.label;
      d.title = L.label;
      head.appendChild(d);
      L.full = measure(L.label, 600, 14, "Plex Hebrew") + 16;
      L.short = measure(SHORT[L.id], 600, 14, "Plex Hebrew") + 12;
      L.hel = d;
    }
    const g = document.createElement("div");
    g.className = "lane-h gutter";
    g.style.setProperty("--c", "transparent");
    g.innerHTML = '<span class="reg">דור</span>';
    head.appendChild(g);
    head.gutter = g;
  }
  function syncHeads() {
    for (const L of lanes) {
      const x = L.x1 * view.k + view.x, w = L.w * view.k;
      L.hel.style.transform = `translateX(${x}px)`;
      L.hel.style.width = w + "px";
      L.hel.style.left = "0";
      L.hel.textContent = w >= L.full ? L.label : w >= L.short ? SHORT[L.id] : "";
    }
    const gx = (bounds.right - GUTTER) * view.k + view.x;
    head.gutter.style.transform = `translateX(${gx}px)`;
    head.gutter.style.width = GUTTER * view.k + "px";
    head.gutter.style.left = "0";
  }

  // ── pan & zoom ──
  const view = { x: 0, y: 0, k: 1 };
  const K_MIN = 0.1, K_MAX = 2.4;
  const apply = () => {
    vp.setAttribute("transform", `translate(${view.x},${view.y}) scale(${view.k})`);
    syncHeads();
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
  const animateTo = (target, ms = 380) => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      Object.assign(view, target);
      apply();
      return;
    }
    const from = { ...view };
    const t0 = performance.now();
    const step = (t) => {
      const u = Math.min(1, (t - t0) / ms);
      const e = 1 - Math.pow(1 - u, 3);
      view.x = from.x + (target.x - from.x) * e;
      view.y = from.y + (target.y - from.y) * e;
      view.k = from.k + (target.k - from.k) * e;
      apply();
      if (u < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const isPhone = () => matchMedia("(max-width: 720px)").matches;
  const panelOpen = () => !$("#panel").hidden;
  const visibleBox = () => {
    const r = svgSize();
    let W = r.width, H = r.height, ox = 0;
    if (panelOpen()) {
      if (isPhone()) H = Math.max(120, r.height - $("#panel").getBoundingClientRect().height + (r.bottom - innerHeight));
      else W = r.width - $("#panel").getBoundingClientRect().width; // panel covers the left side
      ox = isPhone() ? 0 : r.width - W;
    }
    return { W, H, ox };
  };
  const centreOn = (p, k = Math.max(view.k, isPhone() ? 0.85 : 0.9)) => {
    const { W, H, ox } = visibleBox();
    animateTo({ k, x: ox + W / 2 - p.x * k, y: H / 2 - p.y * k });
  };
  const fitAll = () => {
    const r = svgSize();
    const k = Math.max(K_MIN, Math.min(r.width / bounds.w, r.height / bounds.h));
    animateTo({ k, x: (r.width - bounds.w * k) / 2 - bounds.x * k, y: (r.height - bounds.h * k) / 2 - bounds.y * k });
  };
  const goRow = (row) => {
    const r = svgSize();
    const k = Math.max(view.k, isPhone() ? 0.6 : 0.7);
    let x = r.width / 2 - ((r.width / 2 - view.x) * k) / view.k;
    // if nothing of this row is on screen, bring its first sages in from the right
    const rp = people.filter((p) => p.row === row);
    const minX = Math.min(...rp.map((p) => p.x - p.w / 2)), maxX = Math.max(...rp.map((p) => p.x + p.w / 2));
    if (maxX * k + x < 40 || minX * k + x > r.width - 40) x = r.width - 20 - bounds.right * k;
    animateTo({ k, x, y: 10 - rowY[row] * k });
  };

  let drag = null;
  const pointers = new Map();
  let moved = false;
  svg.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    svg.setPointerCapture(e.pointerId);
    moved = false;
    if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
    else if (pointers.size === 2) {
      const [p1, p2] = [...pointers.values()];
      drag = { pinch: Math.hypot(p1.x - p2.x, p1.y - p2.y), k: view.k };
    }
  });
  svg.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!drag) return;
    const r = svgSize();
    if (pointers.size >= 2 && drag.pinch) {
      const [p1, p2] = [...pointers.values()];
      const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
      zoomAt((drag.k * dist) / drag.pinch, (p1.x + p2.x) / 2 - r.left, (p1.y + p2.y) / 2 - r.top);
      moved = true;
    } else if (pointers.size === 1 && !drag.pinch) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!moved && Math.hypot(dx, dy) < 6) return;
      moved = true;
      svg.classList.add("dragging");
      view.x = drag.vx + dx;
      view.y = drag.vy + dy;
      apply();
      hideHint();
    }
  });
  const endPointer = (e) => {
    pointers.delete(e.pointerId);
    svg.classList.remove("dragging");
    if (pointers.size === 1) {
      const [p] = [...pointers.values()];
      drag = { x: p.x, y: p.y, vx: view.x, vy: view.y };
    } else if (!pointers.size) drag = null;
  };
  svg.addEventListener("pointerup", endPointer);
  svg.addEventListener("pointercancel", endPointer);
  svg.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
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
  svg.addEventListener("dblclick", (e) => {
    if (e.target.closest(".node")) return;
    const r = svgSize();
    zoomAt(view.k * 1.6, e.clientX - r.left, e.clientY - r.top);
  });
  svg.addEventListener("click", (e) => {
    if (moved) return;
    const n = e.target.closest(".node");
    if (n) select(n.dataset.id, { centre: false });
    else if (selected) select(null);
  });
  svg.addEventListener("keydown", (e) => {
    const n = e.target.closest(".node");
    if (n && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      select(n.dataset.id, { centre: true });
    }
  });
  svg.addEventListener("focusin", (e) => {
    const n = e.target.closest(".node");
    if (!n) return;
    const p = byId.get(n.dataset.id);
    const r = svgSize();
    const sx = p.x * view.k + view.x, sy = p.y * view.k + view.y;
    if (sx < 60 || sx > r.width - 60 || sy < 40 || sy > r.height - 60) centreOn(p, view.k);
  });

  $$("[data-zoom]").forEach((b) =>
    b.addEventListener("click", () => {
      const r = svgSize();
      const z = b.dataset.zoom;
      if (z === "fit") return fitAll();
      const k = view.k * (z === "in" ? 1.35 : 1 / 1.35);
      const target = { k: Math.max(K_MIN, Math.min(K_MAX, k)) };
      target.x = r.width / 2 - ((r.width / 2 - view.x) * target.k) / view.k;
      target.y = r.height / 2 - ((r.height / 2 - view.y) * target.k) / view.k;
      animateTo(target, 200);
    }),
  );

  // hover preview (mouse only)
  let hoverId = null;
  gNodes.addEventListener("pointerover", (e) => {
    if (e.pointerType !== "mouse" || drag) return;
    const n = e.target.closest(".node");
    if (!n || n.dataset.id === hoverId) return;
    hoverId = n.dataset.id;
    if (!selected) highlight(byId.get(hoverId));
  });
  gNodes.addEventListener("pointerout", (e) => {
    if (e.pointerType !== "mouse") return;
    const n = e.target.closest(".node");
    if (!n || (e.relatedTarget && n.contains(e.relatedTarget))) return;
    hoverId = null;
    if (!selected) highlight(null);
  });

  // ── edge filters ──
  const edgeOn = new Map();
  for (const t of EDGE_TYPES) for (const ty of t.types) edgeOn.set(ty, t.on);
  function buildToggles() {
    const box = $("#edge-toggles");
    for (const t of EDGE_TYPES) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "toggle";
      b.setAttribute("aria-pressed", String(t.on));
      b.innerHTML = `<svg viewBox="0 0 26 10" aria-hidden="true"><path d="M1 5H25" fill="none" ${SAMPLE[t.id]}/></svg><span></span>`;
      b.lastChild.textContent = t.label;
      b.addEventListener("click", () => {
        const on = b.getAttribute("aria-pressed") !== "true";
        b.setAttribute("aria-pressed", String(on));
        for (const ty of t.types) edgeOn.set(ty, on);
        applyEdgeFilter();
        if (selected) highlight(selected);
      });
      box.appendChild(b);
    }
  }
  function applyEdgeFilter() {
    for (const l of links) l.el.classList.toggle("off", !edgeOn.get(l.type));
  }

  // ── legend ──
  function buildLegend() {
    const box = $("#legend-card");
    const sw = (L) => `<li><span class="sw" style="--c:${L.c};--d:${L.d}"></span><span>${L.label}</span></li>`;
    box.querySelector("#lg-ey").innerHTML = lanes.filter((L) => L.region !== "BV").map(sw).join("");
    box.querySelector("#lg-bv").innerHTML = lanes.filter((L) => L.region === "BV").map(sw).join("");
    const btn = $("#legend-btn");
    const set = (open) => {
      box.hidden = !open;
      btn.setAttribute("aria-expanded", String(open));
      try { localStorage.setItem("dorot-legend", open ? "1" : "0"); } catch (e) {}
    };
    btn.addEventListener("click", () => set(box.hidden));
    box.querySelector("[data-close-legend]").addEventListener("click", () => { set(false); btn.focus(); });
    let saved = null;
    try { saved = localStorage.getItem("dorot-legend"); } catch (e) {}
    set(saved ? saved === "1" : !isPhone() && !location.hash);
    if (!box.hidden) hideHint();
  }

  // ── highlight & selection ──
  let selected = null;
  let mode = null; // null | "chain" | "down"
  function highlight(p, extra) {
    svg.classList.toggle("focus", !!p);
    $$(".hl", gNodes).forEach((n) => n.classList.remove("hl"));
    $$(".hl, .chain", gEdges).forEach((n) => n.classList.remove("hl", "chain"));
    if (!p) return;
    p.el.classList.add("hl");
    if (extra) {
      for (const q of extra.nodes) q.el.classList.add("hl");
      for (const l of extra.links) l.el.classList.add("hl", ...(extra.chain ? ["chain"] : []));
      return;
    }
    // the person in focus shows all of their links, whatever the toggles say
    for (const l of p.links) {
      l.el.classList.add("hl");
      l.a.el.classList.add("hl");
      l.b.el.classList.add("hl");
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
    return path;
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
    if (selected) selected.el.classList.remove("sel");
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
    p.el.classList.add("sel");
    if (!$("#legend-card").hidden) $("#legend-btn").click();
    highlight(p);
    renderPanel(p);
    const card = $(`.card[data-id="${p.id}"]`);
    if (card) card.setAttribute("aria-current", "true");
    if (push) history.replaceState(null, "", "#" + p.id.replace(/_/g, "-"));
    if (currentView === "chart") requestAnimationFrame(() => (centre ? centreOn(p) : keepVisible(p)));
  }
  // on a phone the sheet covers the lower half: lift the chosen sage above it
  function keepVisible(p) {
    const { W, H, ox } = visibleBox();
    const sx = p.x * view.k + view.x, sy = p.y * view.k + view.y;
    if (sx < ox + 30 || sx > ox + W - 30 || sy < 30 || sy > H - 30) centreOn(p, view.k);
  }

  // ── panel ──
  const panel = $("#panel");
  function closePanel() {
    panel.hidden = true;
    panel.classList.remove("expanded");
    document.body.classList.remove("panel-on");
  }
  $("#sheet-toggle").addEventListener("click", () => {
    const ex = panel.classList.toggle("expanded");
    $("#sheet-toggle").setAttribute("aria-expanded", String(ex));
    $("#sheet-toggle").setAttribute("aria-label", ex ? "הקטנת הכרטיס" : "הגדלת הכרטיס");
  });
  function chip(p, note, unsure) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip" + (unsure ? " unsure" : "");
    b.dataset.go = p.id;
    b.innerHTML = `<span class="sw" style="--c:${p.L.d}"></span><span></span>`;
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
        case "teacher": (fromMe ? R.students : R.teachers).push([o, "", u]); break;
        case "parent": (fromMe ? R.children : R.parents).push([o, "", u]); break;
        case "inlaw": R.family.push([o, fromMe ? "חתנו" : "חותנו", u]); break;
        case "spouse": R.family.push([o, FEMALE.has(o.id) ? "אשתו" : "בעלה", u]); break;
        case "kin": R.family.push([o, fromMe ? lTo || "" : lFrom || lTo || "", u]); break;
        case "peer": R.peers.push([o, l.label || "", u]); break;
        case "succession": (fromMe ? R.after : R.before).push([o, l.label || "", u]); break;
      }
    }
    return R;
  }
  function renderPanel(p) {
    panel.style.setProperty("--c", p.L.c);
    $("#p-gen").textContent = `${p.genLabel} · ${p.L.label}`;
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
    if (martyrNo.has(p.id)) fact("", "מעשרה הרוגי מלכות");
    body.appendChild(dl);

    if (p.note) {
      const n = document.createElement("p");
      n.className = "note";
      n.textContent = p.note;
      body.appendChild(n);
    }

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
    sec(FEMALE.has(p.id) ? "אביה" : "אביו", R.parents);
    sec("ילדיו", R.children);
    sec("משפחה", R.family);
    sec("חבריו ובני הפלוגתא שלו", R.peers);
    sec("קודמו בתפקיד", R.before);
    sec("ממשיכו בתפקיד", R.after);

    const act = document.createElement("div");
    act.className = "actions";
    const mk = (text, pressed) => {
      const b = document.createElement("button");
      b.className = "btn";
      b.type = "button";
      if (pressed !== undefined) b.setAttribute("aria-pressed", "false");
      b.textContent = text;
      return b;
    };
    const chain = chainUp(p);
    const down = downstream(p);
    const btnChain = mk("שרשרת הקבלה עד שמעון הצדיק", true);
    const btnDown = mk(`כל תלמידיו וצאצאיו (${down.nodes.length - 1})`, true);
    const btnShow = mk(currentView === "chart" ? "מרכוז בתרשים" : "הצגה בתרשים");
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
        const h = document.createElement("h3");
        h.className = "chain-h";
        h.textContent = `${chain.length - 1} דורות של מסירה משמעון הצדיק עד ${p.name}`;
        const ol = document.createElement("ol");
        ol.className = "chain";
        for (const s of chain) {
          const li = document.createElement("li");
          li.style.setProperty("--c", s.p.L.d);
          const b = document.createElement("button");
          b.type = "button";
          b.dataset.go = s.p.id;
          b.textContent = s.p.name;
          const sm = document.createElement("small");
          sm.textContent = s.p.genLabel;
          li.append(b, sm);
          ol.appendChild(li);
        }
        chainBox.append(h, ol);
      } else if (mode === "down") highlight(p, down);
      else highlight(p);
      if (mode && currentView === "chart") fitNodes(mode === "chain" ? chain.map((s) => s.p) : down.nodes);
    };
    btnChain.addEventListener("click", () => setMode("chain"));
    btnDown.addEventListener("click", () => setMode("down"));
    btnShow.addEventListener("click", () => {
      setView("chart");
      requestAnimationFrame(() => centreOn(p));
    });

    if (!isCtx(p)) {
      const ext = document.createElement("div");
      ext.className = "ext";
      const q = encodeURIComponent(plainName(p.name));
      ext.innerHTML = `<a target="_blank" rel="noopener" href="https://he.wikipedia.org/w/index.php?search=${q}&title=%D7%9E%D7%99%D7%95%D7%97%D7%93:%D7%97%D7%99%D7%A4%D7%95%D7%A9&go=%D7%9C%D7%A2%D7%A8%D7%9A">ויקיפדיה</a><a target="_blank" rel="noopener" href="https://www.sefaria.org.il/search?q=${q}">חיפוש בספריא</a>`;
      body.appendChild(ext);
    }

    panel.hidden = false;
    document.body.classList.add("panel-on");
    body.scrollTop = 0;
  }
  function fitNodes(ns) {
    let x1 = Infinity, x2 = -Infinity, y1 = Infinity, y2 = -Infinity;
    for (const n of ns) {
      x1 = Math.min(x1, n.x - n.w / 2);
      x2 = Math.max(x2, n.x + n.w / 2);
      y1 = Math.min(y1, n.y - PILL_H);
      y2 = Math.max(y2, n.y + PILL_H);
    }
    const { W, H, ox } = visibleBox();
    const k = Math.max(K_MIN, Math.min(1.1, (W - 60) / (x2 - x1), (H - 60) / (y2 - y1)));
    animateTo({ k, x: ox + W / 2 - ((x1 + x2) / 2) * k, y: H / 2 - ((y1 + y2) / 2) * k });
  }

  panel.addEventListener("click", (e) => {
    const b = e.target.closest("[data-go]");
    if (b) {
      select(b.dataset.go, { centre: true });
      if (currentView === "list") $(`.card[data-id="${b.dataset.go}"]`)?.scrollIntoView({ block: "center" });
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
  const index = people.map((p) => ({ p, keys: [p.name, ...p.aliases].map(norm) }));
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
    return scored.sort((a, b) => b[0] - a[0]).slice(0, 12).map((s) => s[1]);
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
      li.textContent = "לא נמצא חכם בשם הזה";
      qList.appendChild(li);
    }
    qItems.forEach((p, i) => {
      const li = document.createElement("li");
      li.id = "qr-" + i;
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", String(i === qSel));
      li.dataset.id = p.id;
      li.innerHTML = `<span class="sw" style="--c:${p.L.d}"></span><span class="r-name"></span><span class="r-gen"></span>`;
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
    select(p.id, { centre: true });
    if (currentView === "list") $(`.card[data-id="${p.id}"]`)?.scrollIntoView({ block: "center" });
  };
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
  qList.addEventListener("pointerdown", (e) => {
    const li = e.target.closest("li[data-id]");
    if (!li) return;
    e.preventDefault();
    choose(byId.get(li.dataset.id));
  });
  qInput.addEventListener("blur", () => setTimeout(() => {
    qList.hidden = true;
    qInput.setAttribute("aria-expanded", "false");
  }, 120));
  qInput.addEventListener("focus", () => { if (qInput.value.trim()) renderResults(); });

  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input, textarea, dialog[open]")) return;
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
      else if (e.target.closest(".node")) return;
      else if (e.key === "ArrowUp") { view.y += step; apply(); }
      else if (e.key === "ArrowDown") { view.y -= step; apply(); }
      else if (e.key === "ArrowLeft") { view.x += step; apply(); }
      else if (e.key === "ArrowRight") { view.x -= step; apply(); }
    }
  });

  // ── rail: a timeline of periods and generations ──
  const railItems = [];
  const periodOfRow = (r) => {
    const per = D.gens.find((g) => g.row === r).period;
    return per === "ey" || per === "bavel" ? "amoraim" : per;
  };
  const PERIODS = {
    early: ["כנסת הגדולה", "כ־300–170 לפנה״ס", "שמעון הצדיק ותלמידו"],
    zugot: ["הזוגות", "כ־170 לפנה״ס עד 10", "חמישה זוגות: נשיא ואב בית דין"],
    tannaim: ["התנאים", "10–220", "מחורבן הבית ועד חתימת המשנה"],
    amoraim: ["האמוראים", "220–500", "התלמוד הירושלמי והבבלי"],
  };
  const KEY = [
    "שמעון הצדיק", "אנטיגנוס איש סוכו", "יוסי בן יועזר, יוסי בן יוחנן", "יהושע בן פרחיה, נתאי הארבלי",
    "שמעון בן שטח, יהודה בן טבאי", "שמעיה ואבטליון", "הלל ושמאי", "רבן יוחנן בן זכאי",
    "רבן גמליאל, רבי אליעזר, רבי יהושע", "רבי עקיבא, רבי ישמעאל", "רבי מאיר, רבי שמעון, רבי יהודה",
    "רבי יהודה הנשיא", "רבי חייא, רבי חנינא", "רב ושמואל, רבי יוחנן", "רב הונא, רב יהודה, ריש לקיש",
    "רבה, רב יוסף, רבי זירא", "אביי ורבא", "רב פפא, רב נחמן בר יצחק", "רב אשי, רבינא",
    "מר בר רב אשי, רב אחא מדפתי", "רבינא בר הונא, סוף ההוראה",
  ];
  function buildRail() {
    const ol = $("#rail");
    let lastPeriod = null, group = null;
    for (const r of D.rows) {
      const per = periodOfRow(r.row);
      if (per !== lastPeriod) {
        const [label, years, note] = PERIODS[per];
        const li = document.createElement("li");
        li.className = "period";
        li.innerHTML = `<div class="per-h"><span class="per-name"></span><span class="per-years"></span></div><p class="per-note"></p><ol class="gens"></ol>`;
        li.querySelector(".per-name").textContent = label;
        li.querySelector(".per-years").textContent = years;
        li.querySelector(".per-note").textContent = note;
        ol.appendChild(li);
        group = li.querySelector(".gens");
        lastPeriod = per;
      }
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      const n = people.filter((p) => p.row === r.row).length;
      b.innerHTML = `<span class="g-top"><span class="r-label"></span><span class="r-years"></span></span><span class="r-key"></span>`;
      b.querySelector(".r-label").textContent = r.label;
      b.querySelector(".r-years").textContent = r.years;
      b.querySelector(".r-key").textContent = KEY[r.row] || "";
      b.setAttribute("aria-label", `${r.label}, ${r.years}, ${n} דמויות`);
      b.addEventListener("click", () => {
        if (currentView === "chart") goRow(r.row);
        else document.getElementById("gen-" + r.row)?.scrollIntoView({ block: "start" });
        setRailCurrent(r.row);
      });
      li.appendChild(b);
      group.appendChild(li);
      railItems[r.row] = b;
    }
  }
  let railRow = -1;
  function setRailCurrent(row) {
    if (row === railRow) return;
    railRow = row;
    railItems.forEach((b, i) => b.setAttribute("aria-current", String(i === row)));
    const b = railItems[row];
    if (b && matchMedia("(max-width: 1100px)").matches) {
      const strip = b.closest(".rail");
      strip.scrollTo({ left: b.offsetLeft - strip.clientWidth / 2 + b.offsetWidth / 2 });
    }
  }
  let railTick = 0;
  function scheduleRail() {
    if (railTick) return;
    railTick = requestAnimationFrame(() => {
      railTick = 0;
      if (currentView !== "chart") return;
      const yWorld = (40 - view.y) / view.k;
      let row = 0;
      for (let r = 0; r <= maxRow; r++) if (rowY[r] <= yWorld) row = r;
      setRailCurrent(row);
    });
  }

  // ── list view ──
  function buildList() {
    const root = $("#list-view");
    const names = (arr) => arr.map((x) => x[0].name + (x[2] ? " (?)" : "")).join(", ");
    const card = (p) => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.className = "card";
      b.dataset.id = p.id;
      b.style.setProperty("--c", p.L.d);
      const n = document.createElement("span");
      n.className = "c-name";
      n.textContent = p.name;
      b.appendChild(n);
      const meta = [p.role, p.place, p.years].filter(Boolean).join(" · ");
      if (meta) {
        const m = document.createElement("span");
        m.className = "c-meta";
        m.textContent = meta;
        b.appendChild(m);
      }
      const R = relations(p);
      for (const [k, arr] of [["רבותיו", R.teachers], ["אביו", R.parents], ["תלמידיו", R.students]]) {
        if (!arr.length) continue;
        const r = document.createElement("span");
        r.className = "c-rel";
        const bb = document.createElement("b");
        bb.textContent = k + ": ";
        r.append(bb, names(arr));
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
      const rowPeople = people.filter((p) => p.row === r.row);
      const h = document.createElement("div");
      h.className = "gen-h";
      const h2 = document.createElement("h2");
      h2.textContent = gs.length > 1 ? `אמוראים, דור ${r.label.split(" ")[1]}` : gs[0].label;
      const y = document.createElement("span");
      y.className = "y";
      y.textContent = gs[0].years + (gs[0].years.includes("לפנה") ? "" : " לספירה");
      const n = document.createElement("span");
      n.className = "n";
      n.textContent = `${rowPeople.length} דמויות`;
      h.append(h2, y, n);
      sec.appendChild(h);
      const grid = document.createElement("div");
      grid.className = "lane-groups";
      for (const L of lanes) {
        const arr = rowPeople.filter((p) => p.lane === L.id).sort((a, b) => (a.line - b.line) || (b.x - a.x));
        if (!arr.length) continue;
        const g = document.createElement("div");
        g.className = "lane-g";
        const h3 = document.createElement("h3");
        h3.innerHTML = `<span class="sw" style="--c:${L.d}"></span><span></span>`;
        h3.lastChild.textContent = L.label;
        const ul = document.createElement("ul");
        ul.className = "cards";
        arr.forEach((p) => ul.appendChild(card(p)));
        g.append(h3, ul);
        grid.appendChild(g);
      }
      sec.appendChild(grid);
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
  function setView(v) {
    currentView = v;
    $$("[data-view]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.view === v)));
    $("#chart-view").hidden = v !== "chart";
    $("#list-view").hidden = v !== "list";
    if (v === "list" && selected) $(`.card[data-id="${selected.id}"]`)?.scrollIntoView({ block: "center" });
    if (v === "chart") {
      syncHeads();
      scheduleRail();
    }
  }
  $$("[data-view]").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));
  $$("[data-view-link]").forEach((a) => a.addEventListener("click", () => setView(a.dataset.viewLink)));
  $("[role=tablist]").addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const next = currentView === "chart" ? "list" : "chart";
    setView(next);
    $(`[data-view="${next}"]`).focus();
  });

  // ── misc ──
  const hint = $("#hint");
  let hintTimer = setTimeout(hideHint, 9000);
  function hideHint() {
    hint.classList.add("gone");
    clearTimeout(hintTimer);
  }
  const about = $("#about");
  $$("[data-open-about]").forEach((b) => b.addEventListener("click", () => about.showModal()));
  $("#tagline").textContent = `${people.length} דמויות, משמעון הצדיק ועד סוף האמוראים`;

  function fromHash() {
    const id = decodeURIComponent(location.hash.slice(1)).replace(/-/g, "_");
    if (id && byId.has(id)) select(id, { centre: true, push: false });
  }
  window.addEventListener("hashchange", fromHash);
  let resizeT = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(syncHeads, 60);
  });

  // ── start ──
  const start = () => {
    layout();
    draw();
    buildLaneHeads();
    buildToggles();
    buildLegend();
    applyEdgeFilter();
    buildRail();
    buildList();
    // open at the top, the right edge (where the story starts) in view
    const r = svgSize();
    const k = isPhone() ? 0.72 : Math.min(1, Math.max(0.8, r.width / 1500));
    view.k = k;
    view.x = r.width - bounds.right * k;
    view.y = 6;
    apply();
    if (isPhone() && !location.hash) setView("list");
    if (location.hash.length > 1) fromHash();
  };
  const fontsReady = document.fonts && document.fonts.load
    ? Promise.all([document.fonts.load(`600 16px "${FONT}"`), document.fonts.load('500 14px "Plex Hebrew"')])
    : Promise.resolve();
  fontsReady.catch(() => {}).then(start);
})();
