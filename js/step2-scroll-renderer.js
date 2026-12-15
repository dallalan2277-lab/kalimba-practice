(function (root) {
  "use strict";
  const resultClass = ["", "is-hit", "is-good", "is-miss"];
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

  function mount(container, { glyphs: G, converter }) {
    const { el } = G;
    const reduced = root.matchMedia("(prefers-reduced-motion: reduce)");
    // 층 구조(S2-10): 종이(고정 SVG) → 흐르는 띠(합성 레이어 div 안의 SVG, CSS transform만 바꿈) → 고정 덮개(높은음자리표·판정선·원 퍼짐).
    // 띠를 SVG 안의 transform 속성으로 옮기면 매 프레임 SVG 전체를 다시 그려 프레임이 밀린다.
    const strip = document.createElement("div");
    strip.className = "strip";
    strip.style.cssText = "position:absolute;left:0;right:0;pointer-events:none;overflow:hidden";
    container.appendChild(strip);
    let model, colorOf, last, belt, beltLayer, beltOrigin, chunks, notes, previous, meters, active;
    let sp, judgeX, ppb, lookahead, rings, cursor;

    function setScore(score, options = {}) {
      model = score;
      colorOf = options.colorOf;
      belt = notes = null;
      last = null;
      resize();
    }

    function resize() {
      const W = container.clientWidth, H = container.clientHeight;
      if (!model || !W || !H) return;
      const ms = model.measures, ext = G.measureExtents(ms);
      // Reserve a separate row above high ledger lines for bar numbers.
      const top = Math.max(4.5, ext.up + 1.8);
      const lane = top + 4 + Math.max(2.2, ext.down + 0.7);
      const height = s => Math.ceil((lane + 1) * s + ext.stack * G.metrics(s).cellH);
      sp = clamp(Math.min(W / 64, H / 16), 8, 14);
      while (sp > 8 && height(sp) + 1.2 * sp > H) sp = Math.max(8, sp - 0.25);
      // Spend the bottom margin first. Keep the 13px digit floor as long as possible.
      while (sp > 5 && height(sp) > H) sp -= 0.25;
      const SH = height(sp), y = top * sp, P = 6.2 * sp;
      strip.style.bottom = Math.max(0, Math.min(H - SH, 1.2 * sp)) + "px";
      strip.style.height = Math.min(SH, H) + "px";
      strip.style.setProperty("--sp", sp + "px");
      judgeX = Math.round(Math.max(P + 2.5 * sp, W * 0.22));
      const avail = Math.max(1, W - judgeX - sp);
      const target = W >= 900 ? 6 : W >= 600 ? 5 : 4;
      const need = 2 * sp / Math.max(0.15, model.stats.q10SlotIoiRaw || 1);
      ppb = clamp(Math.max(avail / target, need), avail / 8, avail / 3);
      lookahead = (W - judgeX) / ppb;
      const layerCss = "position:absolute;left:0;top:0;display:block;overflow:hidden";
      const svg = el("svg", { class: "sheetSvg scrollStaff", width: W, height: Math.min(SH, H),
        viewBox: "0 0 " + W + " " + SH, preserveAspectRatio: "none", "aria-hidden": "true",
        "data-ppb": ppb, "data-judge-x": judgeX, "data-sp": sp, "data-lookahead": lookahead,
        fill: "var(--paper-ink,#1d2233)", style: layerCss });
      const paper = "var(--paper,#fbf7ec)";
      el("style", {}, svg).textContent = `
        .scrollStaff .kn .xm { display:none; stroke:white; stroke-linecap:round }
        .scrollStaff .kn.is-miss .xm { display:inline }
        .scrollStaff .kn .ring { fill:none; stroke:var(--judge-core,#008f82); opacity:0 }
        .scrollStaff .kn.is-touch .ring { opacity:1 }
        .scrollStaff .kn:is(.is-hit,.is-good) :is(.hd,.dig,.nacc,.odot,.ndot,.acc) { fill:var(--hit,#0e7c6b) }
        .scrollStaff .kn.is-miss :is(.hd,.dig,.nacc,.odot,.ndot,.acc) { fill:var(--miss,#b0435b) }
        .scrollStaff :is(.mnum,.swing) { fill:var(--paper-muted,#5b6178); font-weight:700 }
      `;
      el("rect", { width: W, height: SH, rx: sp, fill: paper }, svg);
      // Extend the moving lines through count-in and accompaniment tails.
      const startX = Math.floor((Math.min(0, ms[0].rawStart) - 32) * ppb - W);
      const endX = Math.ceil(Math.max(ms[ms.length - 1].rawEnd, model.rawAudioEnd || 0) * ppb + 2 * W);
      // 흐르는 띠: 박 좌표(x = 박 × ppb)를 그대로 쓰는 넓은 SVG를 합성 레이어 div에 넣고 div만 옮긴다.
      beltLayer = document.createElement("div");
      beltLayer.className = "beltLayer";
      beltLayer.style.cssText = "position:absolute;left:0;top:0;will-change:transform;transform:translate3d(0,0,0)";
      beltOrigin = startX;
      const beltSvg = el("svg", { class: "sheetSvg scrollStaff beltSvg", width: endX - startX, height: Math.min(SH, H),
        viewBox: startX + " 0 " + (endX - startX) + " " + SH, preserveAspectRatio: "none", "aria-hidden": "true",
        fill: "var(--paper-ink,#1d2233)", style: "display:block;overflow:visible" });
      beltLayer.appendChild(beltSvg);
      belt = el("g", { class: "belt" }, beltSvg);
      G.staffLines(belt, { x: startX, y, width: endX - startX, sp });
      chunks = [];
      notes = new Array(model.noteIndex.length);
      previous = new Uint8Array(notes.length);
      const half = G.metrics(sp).head.w / 2;
      const headX = (h, e) => (h.rawBeat != null ? h.rawBeat : e.slotRaw) * ppb;
      const xOfTick = (_, e) => e.slotRaw * ppb;
      let prior = -Infinity;
      const slices = ms.map(M => {
        let first = Infinity, end = -Infinity, accidental = false;
        for (const v of M.voices) if (!v.hidden) {
          for (const e of v.events) for (const h of e.heads || []) {
            const x = headX(h, e);
            first = Math.min(first, x);
            if (e.offsetTick === 0 && h.accidental) accidental = true;
            end = Math.max(end, x);
          }
        }
        const pad = half + (0.55 + (accidental ? 1.3 : 0)) * sp;
        const x = M.rawStart * ppb - pad;
        const squeezed = prior + half > x && Number.isFinite(first);
        const x0 = squeezed ? (prior + first) / 2 : x;
        prior = end;
        return { M, x0, x1: M.rawEnd * ppb, xOfTick, pad, squeezed };
      });
      for (let i = 0; i < slices.length; i += 8) {
        const line = slices.slice(i, i + 8);
        const g = el("g", { class: "chunk" }, belt);
        chunks.push({ g, start: line[0].M.rawStart, end: line[line.length - 1].M.rawEnd });
        for (const { M, x0, pad, squeezed } of line) {
          const bar = G.barline(g, { x: x0, y, sp, kind: "single" });
          bar.dataset.raw = M.rawStart;
          bar.dataset.pad = pad;
          if (squeezed) bar.dataset.squeezed = "1";
          if (M.number > 0) G.measureText(g, { x: x0, y: Math.max(11, 1.35 * sp), text: M.number, sp });
        }
        if (i + 8 >= slices.length) G.barline(g, { x: line[line.length - 1].x1, y, sp, kind: "final" });
        const { byIndex } = G.engrave(g, line, { sp, yTop: y, numbers: true, numberLaneY: lane * sp,
          colorOf, headX, splitTies: { open: false, close: false }, nextSlices: slices.slice(i + 8, i + 9) });
        byIndex.forEach((node, index) => {
          notes[index] = { node, beat: model.noteIndex[index].rawBeat,
            y: G.yOfStep(+node.dataset.step, y, sp), touch: false, past: false };
        });
      }
      // 고정 덮개: 판정선 왼쪽의 옅은 종이, 왼쪽 높은음자리표·박자표, 판정선, 원 퍼짐
      const top2 = el("svg", { class: "sheetSvg scrollStaff scrollFixed", width: W, height: Math.min(SH, H),
        viewBox: "0 0 " + W + " " + SH, preserveAspectRatio: "none", "aria-hidden": "true",
        fill: "var(--paper-ink,#1d2233)", style: layerCss });
      el("rect", { x: P, width: judgeX - P, height: SH, fill: "rgba(251,247,236,0.55)" }, top2);
      const left = el("g", { class: "fixedStaff" }, top2);
      el("rect", { width: P, height: SH, fill: paper }, left);
      G.staffLines(left, { x: 0.5 * sp, y, width: P - 0.5 * sp, sp });
      G.clef(left, { x: 0.8 * sp, y, sp });
      if (model.swing) G.measureText(left, { x: P / 2, y: y - 2 * sp, text: "스윙", anchor: "middle", cls: "swing", sp });
      const cache = new Map();
      let sig = { num: model.meter, den: 4 };
      active = null;
      meters = ms.map(M => {
        sig = M.timeSig || sig;
        const key = sig.num + "/" + sig.den;
        if (!cache.has(key)) {
          const node = G.timeSig(left, { x: 4 * sp, y, sp, ...sig });
          node.dataset.meter = key;
          node.style.display = "none";
          cache.set(key, node);
        }
        return cache.get(key);
      });
      const judge = el("g", { class: "judge", style: "filter:drop-shadow(0 0 4px var(--judge,#3fe6c8))" }, top2);
      const a = y - 2 * sp, z = SH - sp, r = 0.35 * sp;
      const core = "var(--judge-core,#008f82)";
      el("rect", { x: judgeX - 1.5, y: a, width: 3, height: z - a, rx: 1.5, fill: core }, judge);
      for (const cy of [a, z]) el("rect", { x: judgeX - r, y: cy - r, width: 2*r, height: 2*r,
        rx: 1, transform: "rotate(45 " + judgeX + " " + cy + ")", fill: "#ecffff", stroke: core, "stroke-width": 2 }, judge);
      cursor = 0;
      rings = Array.from({ length: 12 }, () => el("circle", { cx: judgeX, r: sp * 1.1,
        opacity: 0, fill: "none", stroke: "var(--judge,#3fe6c8)", "stroke-width": 3,
        style: "transform-box:fill-box;transform-origin:center;animation:none" }, top2));
      strip.replaceChildren(svg, beltLayer, top2);
      if (last) render(last.b, last.outcomes, last.state);
      else render(0, previous, { status: "ready", secPerBeat: 1 });
    }

    function render(b, outcomes, state) {
      last = { b, outcomes, state };
      if (!belt) return;
      const view = state.status === "ready" ? -Math.min(1.5, lookahead * 0.25) : b;
      // 예전 belt transform과 같은 값(판정선 x − 지금 박 × ppb). 띠 SVG의 원점(beltOrigin)만큼 더해 div를 옮긴다.
      const shift = judgeX - view * ppb;
      beltLayer.style.transform = "translate3d(" + (shift + beltOrigin).toFixed(2) + "px,0,0)";
      beltLayer.dataset.shift = shift.toFixed(2);
      const from = view - judgeX / ppb - 1, to = view + lookahead + 2;
      for (let i = 0; i < chunks.length; i++) {
        const c = chunks[i], next = chunks[i + 1];
        const visible = c.start <= to && (next || c).end >= from;
        if (visible !== c.visible) {
          c.visible = visible;
          c.g.style.display = visible ? "" : "none";
        }
      }
      const meter = meters[Math.max(0, converter.measureAtRaw(model, b))];
      if (active !== meter) {
        if (active) active.style.display = "none";
        if (meter) meter.style.display = "";
        active = meter;
      }
      const win = Math.min(0.43, 0.235 / state.secPerBeat);
      for (let i = 0; i < notes.length; i++) {
        const n = notes[i], value = outcomes[i] || 0;
        if (previous[i] !== value) {
          if (previous[i]) n.node.classList.remove(resultClass[previous[i]]);
          if (value) n.node.classList.add(resultClass[value]);
          previous[i] = value;
        }
        const touch = !value && Math.abs(view - n.beat) <= win, past = view > n.beat;
        if (touch !== n.touch) n.node.classList.toggle("is-touch", n.touch = touch);
        if (past !== n.past) n.node.classList.toggle("is-past", n.past = past);
      }
    }

    function noteStruck(index, outcome) {
      if (!notes || !notes[index] || reduced.matches || (outcome !== 1 && outcome !== 2)) return;
      const ring = rings[cursor++ % rings.length];
      ring.setAttribute("cy", notes[index].y);
      ring.setAttribute("class", "ping2");
      for (const animation of ring.getAnimations()) animation.cancel();
      ring.animate([{ transform: "scale(.3)", opacity: 1 }, { transform: "scale(1.9)", opacity: 0 }],
        { duration: 350, easing: "cubic-bezier(.16,1,.3,1)" });
    }

    function destroy() {
      strip.remove();
      strip.replaceChildren();
      model = last = notes = belt = beltLayer = chunks = meters = active = rings = previous = colorOf = null;
    }
    return { setScore, resize, render, noteStruck, destroy };
  }
  root.KalimbaScrollStaff = { mount };
})(window);
