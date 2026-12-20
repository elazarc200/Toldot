/* סדר הדורות: interactive generations chart. No dependencies. */
(() => {
  "use strict";

  const D = window.DOROT;
  const NS = "http://www.w3.org/2000/svg";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // ── constants ──
  const ROW_H = 160; // tall rows leave room for the links between generations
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
  const gens = new Map(D.gens.map((g) => [g.id, g]));
  const ALL = D.people.map((p, i) => {
    const g = gens.get(p.gen);
    return { ...p, idx: i, row: g.row, period: g.period, genLabel: g.label, genYears: g.years, links: [] };
  });
  const byId = new Map(ALL.map((p) => [p.id, p]));
  const ALL_LINKS = D.links.map((l, i) => ({ ...l, i, a: byId.get(l.from), b: byId.get(l.to) }));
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
      p.y = p.row * ROW_H + ROW_H / 2;
    }
    const rows = [];
    for (let r = 0; r <= maxRow; r++) rows.push(people.filter((p) => p.row === r));

    const neighbours = (p, dir) => {
      const out = [];
      for (const l of p.links) {
        if (l.type === "peer" || l.type === "spouse") continue;
        const o = l.a === p ? l.b : l.a;
        if (!!o.ctx !== !!p.ctx) continue;
        if (o.row === p.row) continue;
        if (dir < 0 && o.row > p.row) continue;
        if (dir > 0 && o.row < p.row) continue;
        // keep the long nesiim succession chain from dragging everything sideways
        const wgt = l.type === "parent" ? 2 : l.type === "succession" ? 0.6 : 1;
        out.push([o, wgt]);
      }
      return out;
    };

    const place = (row, desired) => {
      // groups: whole row, or EY (right) and Babylonia (left) after the split
      const split = row.length && row[0].row >= SPLIT_ROW;
      const groups = split
        ? [row.filter((p) => p.region !== "BV"), row.filter((p) => p.region === "BV")]
        : [row];
      groups.forEach((g, gi) => {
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
        for (const [o, k] of nb) {
          const dist = Math.abs(o.row - p.row);
          const kk = k / dist;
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
      minX = Math.min(minX, p.x - p.w / 2);
      maxX = Math.max(maxX, p.x + p.w / 2);
    }
    const pad = 220;
    bounds = { x: minX - pad, y: -20, w: maxX - minX + pad * 2, h: (maxRow + 1) * ROW_H + 60 };
  }

  let bounds;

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

  function draw() {
    for (const p of ALL) p.el = null;
    for (const l of ALL_LINKS) l.el = null;
    svg.classList.toggle("royal", SET === "royal");
    gBands.textContent = "";
    gEdges.textContent = "";
    gNodes.textContent = "";

    // row bands with labels on both sides
    bandEls.length = 0;
    for (const r of D.rows) {
      const y = r.row * ROW_H;
      bandEls[r.row] = el("rect", { class: "band" + (r.row % 2 ? " alt" : ""), x: bounds.x - 4000, y, width: bounds.w + 8000, height: ROW_H }, gBands);
      // the svg is right-to-left: "start" is the right edge of the text
      for (const [side, anchor] of [[bounds.x + 16, "end"]]) {
        const t = el("text", { class: "band-label", x: side, y: y + ROW_H / 2 - 2, "text-anchor": anchor }, gBands);
        t.textContent = r.label;
        const t2 = el("text", { class: "band-years", x: side, y: y + ROW_H / 2 + 15, "text-anchor": anchor }, gBands);
        t2.textContent = r.years;
      }
    }
    // the divider between Eretz Israel and Babylonia
    const yS = SPLIT_ROW * ROW_H;
    el("line", { class: "divider", x1: 0, x2: 0, y1: yS - 34, y2: (maxRow + 1) * ROW_H }, gBands);
    const t1 = el("text", { class: "region-title", x: MID_GAP / 2 + 6, y: yS - 12, "text-anchor": "end", fill: "var(--ey)" }, gBands);
    t1.textContent = "ארץ ישראל";
    const t2 = el("text", { class: "region-title", x: -MID_GAP / 2 - 6, y: yS - 12, "text-anchor": "start", fill: "var(--bavel)" }, gBands);
    t2.textContent = "בבל";

    // edges
    for (const l of links) {
      const { a, b } = l;
      let d;
      if (a.row === b.row) {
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
      const cls = `edge ${l.type}${l.uncertain ? " uncertain" : ""}`;
      l.el = el("path", { class: cls, d }, gEdges);
    }

    // nodes
    for (const p of people) {
      const g = el("g", {
        class: `node p-${p.period}${isNasi(p) ? " nasi" : ""}${isRG(p) ? " rg" : ""}${isCtx(p) ? " ctx" : ""}`,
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
  const apply = () => {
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
  // the period column covers the right edge of the chart
  // the reading line: the current generation is the row under it (higher when the phone sheet is open)
  const readLine = () => (isPhone() && panelOpen() ? 0.22 : 0.4);
  const colW = () => $("#eras-col").offsetWidth || 0;
  const visibleCentre = () => {
    const r = svgSize();
    const cw = colW();
    let cx = (r.width - cw) / 2, cy = r.height / 2;
    if (panelOpen()) {
      if (isPhone()) cy = (r.height - $("#panel").getBoundingClientRect().height) / 2;
      else cx = (r.width - cw + $("#panel").getBoundingClientRect().width) / 2; // panel covers the left side
    }
    return { cx, cy };
  };
  const centreOn = (p, k = Math.max(view.k, isPhone() ? 0.8 : 0.95)) => {
    const { cx, cy } = visibleCentre();
    animateTo({ k, x: cx - p.x * k, y: cy - p.y * k });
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
    animateTo({ k, x, y: r.height * readLine() - (row + 0.5) * ROW_H * k });
  };

  let drag = null;
  const pointers = new Map();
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
  svg.addEventListener("pointerdown", (e) => {
    stopGlide();
    samples = [];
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
      if (!moved && Math.hypot(dx, dy) < 5) return;
      moved = true;
      svg.classList.add("dragging");
      view.x = drag.vx + dx;
      view.y = drag.vy + dy;
      samples.push({ x: e.clientX, y: e.clientY, t: performance.now() });
      if (samples.length > 8) samples.shift();
      apply();
    }
  });
  const endPointer = (e) => {
    const wasSingleDrag = pointers.size === 1 && drag && !drag.pinch && moved;
    pointers.delete(e.pointerId);
    svg.classList.remove("dragging");
    if (wasSingleDrag && e.type === "pointerup") startGlide();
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
      stopGlide();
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
  // keep keyboard focus on screen
  svg.addEventListener("focusin", (e) => {
    const n = e.target.closest(".node");
    if (!n) return;
    const p = byId.get(n.dataset.id);
    const r = svgSize();
    const sx = p.x * view.k + view.x, sy = p.y * view.k + view.y;
    if (sx < 60 || sx > r.width - 60 || sy < 60 || sy > r.height - 60) centreOn(p, view.k);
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
  const edgeOn = new Map(EDGE_TYPES.flatMap((t) => [[t.id, t.on], ...(t.also || []).map((a) => [a, t.on])]));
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
    if (!!p.ctx !== (SET === "royal")) useSet(p.ctx ? "royal" : "main");
    if (currentView === "list" && p.ctx) setView("chart");
    p.el.classList.add("sel");
    highlight(p);
    renderPanel(p);
    const card = $(`.card[data-id="${p.id}"]`);
    if (card) card.setAttribute("aria-current", "true");
    if (push) history.replaceState(null, "", "#" + p.id.replace(/_/g, "-"));
    if (centre && currentView === "chart") requestAnimationFrame(() => centreOn(p));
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
    return R;
  }
  // ── stories: a simple retelling, or the original text, with its source ──
  let storyMode = localStorage.getItem("dorot-story-mode") === "src" ? "src" : "easy";
  function renderStories(p, body) {
    const list = D.stories[p.id];
    if (!list || !list.length) return;
    const s = document.createElement("section");
    s.className = "stories";
    const head = document.createElement("div");
    head.className = "stories-head";
    const h = document.createElement("h3");
    h.textContent = list.length === 1 ? "סיפור" : `${list.length} סיפורים`;
    const sw = document.createElement("div");
    sw.className = "seg";
    sw.setAttribute("role", "group");
    sw.setAttribute("aria-label", "שפת הסיפורים");
    const opts = [["easy", "בשפה פשוטה"], ["src", "לשון המקור"]];
    const btns = opts.map(([m, label]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.dataset.mode = m;
      b.setAttribute("aria-pressed", String(storyMode === m));
      b.addEventListener("click", () => {
        storyMode = m;
        localStorage.setItem("dorot-story-mode", m);
        btns.forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.mode === m)));
        s.classList.toggle("src", m === "src");
      });
      sw.appendChild(b);
      return b;
    });
    head.append(h, sw);
    s.appendChild(head);
    s.classList.toggle("src", storyMode === "src");
    list.forEach((st, i) => {
      const d = document.createElement("details");
      d.className = "story";
      if (i === 0) d.open = true;
      const sum = document.createElement("summary");
      sum.textContent = st.title;
      const easy = document.createElement("div");
      easy.className = "story-easy";
      for (const line of st.text) {
        const para = document.createElement("p");
        para.textContent = line;
        easy.appendChild(para);
      }
      const orig = document.createElement("div");
      orig.className = "story-src";
      orig.lang = "he";
      for (const src of st.src) {
        const q = document.createElement("blockquote");
        q.textContent = src.text;
        orig.appendChild(q);
      }
      const foot = document.createElement("p");
      foot.className = "story-ref";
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
      d.append(sum, easy, orig, foot);
      s.appendChild(d);
    });
    body.appendChild(s);
  }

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
    sec("בני דורו, חבריו ובני הפלוגתא שלו", R.peers);
    sec("קודמו בתפקיד", R.before);
    sec("ממשיכו בתפקיד", R.after);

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
  function syncEras() {
    if (!eraBlocks.length) return;
    const H = ROW_H * view.k;
    for (let r = 0; r <= maxRow; r++) {
      const b = eraBlocks[r];
      const top = r * H + view.y;
      b.style.transform = `translateY(${top}px)`;
      b.style.height = H + "px";
      b.classList.toggle("tiny", H < 70);
      b.classList.toggle("small", H < 120);
    }
  }
  // the full story of a generation, with the rulers and high priests of the royal tree
  const eraDlg = $("#era-dlg");
  function openEra(row) {
    const r = D.rows[row];
    const e = eraByRow.get(row);
    $("#era-title").textContent = `${r.label} · ${r.years}`;
    const body = $("#era-body");
    body.textContent = "";
    if (e) {
      const add = (k, v) => {
        const p = document.createElement("p");
        const b = document.createElement("b");
        b.textContent = k + ": ";
        p.append(b, v);
        body.appendChild(p);
      };
      add("גדולי הדור", e.leaders);
      add("השלטון", e.rulers);
      const h = document.createElement("h3");
      h.textContent = "מה קרה";
      const ul = document.createElement("ul");
      for (const ev of e.events) {
        const li = document.createElement("li");
        li.textContent = ev;
        ul.appendChild(li);
      }
      body.append(h, ul);
    }
    const royals = SETS.royal.people.filter((p) => p.row === row);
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
    eraDlg.showModal();
  }
  eraDlg.addEventListener("click", (e) => {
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
    if (b && matchMedia("(max-width: 1100px)").matches) b.scrollIntoView({ inline: "center", block: "nearest" });
  }
  let railTick = 0;
  function scheduleRail() {
    if (railTick) return;
    railTick = requestAnimationFrame(() => {
      railTick = 0;
      if (currentView !== "chart") return;
      const r = svgSize();
      // the rows on screen are marked in the rail; the one at the reading line is the current one
      const first = Math.floor(-view.y / view.k / ROW_H), last = Math.floor((r.height - view.y) / view.k / ROW_H);
      railItems.forEach((b, i) => b.classList.toggle("in-view", i >= first && i <= last));
      const yWorld = (r.height * readLine() - view.y) / view.k;
      setRailCurrent(Math.max(0, Math.min(maxRow, Math.floor(yWorld / ROW_H))));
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
    highlight(null);
    // keep the same generation in view, centre the new tree horizontally
    const k = view.k;
    const cx = bounds.x + bounds.w / 2;
    Object.assign(view, { x: (r.width - colW()) / 2 - cx * k, y: r.height * 0.4 - midRowY * k });
    apply();
    markTabs();
  }
  function markTabs() {
    const cur = currentView === "list" ? "list" : SET === "royal" ? "royal" : "chart";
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
    if (v === "list" && selected) $(`.card[data-id="${selected.id}"]`)?.scrollIntoView({ block: "center" });
    if (currentView === "chart") scheduleRail();
  }
  $$("[data-view]").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));
  $$("[data-view-link]").forEach((a) => a.addEventListener("click", () => setView(a.dataset.viewLink)));
  $("[role=tablist]").addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const order = ["chart", "royal", "list"];
    const cur = currentView === "list" ? "list" : SET === "royal" ? "royal" : "chart";
    const next = order[(order.indexOf(cur) + (e.key === "ArrowLeft" ? 1 : 2)) % 3];
    setView(next);
    $(`[data-view="${next}"]`).focus();
  });

  // ── misc ──
  const hint = $("#hint");
  let hintTimer = setTimeout(hideHint, 7000);
  function hideHint() {
    hint.classList.add("gone");
    clearTimeout(hintTimer);
  }
  const about = $("#about");
  $$("[data-open-about]").forEach((b) => b.addEventListener("click", () => about.showModal()));

  function fromHash() {
    const id = decodeURIComponent(location.hash.slice(1)).replace(/-/g, "_");
    if (id && byId.has(id)) select(id, { centre: true, push: false });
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
