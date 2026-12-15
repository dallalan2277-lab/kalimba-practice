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
    let sp, judgeX, ppb, lookahead, rings, cursor, firstBeat = 0;
    // 화면용 박(visualBeat): 반주 시계(deck.currentTime)는 프레임마다 고르게 늘지 않아 띠가 멈칫-점프한다.
    // 채점·소리는 엔진 박 b를 그대로 쓰고, 띠만 performance.now() 경과로 일정하게 밀면서 b와의 차이를 조금씩 끌어당긴다.
    let vis = null;
    const SNAP_SEC = 0.06, PULL = 0.14, STEP_SEC = 0.0015;          // 60ms 넘게 벌어지면 바로 맞춤, 그 안에서는 한 프레임 ±1.5ms까지만 보정
    const LEAD_SNAP_SEC = 0.25, LEAD_STEP_SEC = 0.003;               // 첫 음 전(카운트인): 반주가 막 시작할 때 시계가 잠깐 서도 띠는 서지 않게 넉넉히
    function visualBeat(b, state) {
      const t = root.performance.now(), spb = state.secPerBeat > 0 ? state.secPerBeat : 1, prev = vis;
      if (state.status !== "playing" || !prev || prev.status !== "playing" || prev.spb !== spb || !(t - prev.t < 250) || !isFinite(b)) {
        vis = { beat: b, t, status: state.status, spb };
        return b;
      }
      let v = prev.beat + Math.max(0, t - prev.t) / 1000 / spb;
      const lead = b < firstBeat - 0.5;
      // 첫 음 전 반주가 막 켜질 때 시계가 잠깐 서면 띠가 앞서 나간다. 뒤로 튀지 않게 앞선 만큼만 잠깐 기다린다
      if (lead && v - b > LEAD_SNAP_SEC / spb) v = Math.max(prev.beat, b + LEAD_SNAP_SEC / spb);
      const err = b - v;
      if (Math.abs(err) * spb > (lead ? LEAD_SNAP_SEC : SNAP_SEC) + 1e-6) v = b;
      else {
        const lim = (lead ? LEAD_STEP_SEC : STEP_SEC) / spb;
        v += clamp(err * PULL, -lim, lim);
        if (lead) v = Math.max(v, prev.beat);                      // 카운트인 동안은 멈출 수는 있어도 뒤로 가지 않는다
      }
      vis = { beat: v, t, status: "playing", spb };
      return v;
    }

    function setScore(score, options = {}) {
      model = score;
      colorOf = options.colorOf;
      belt = notes = null;
      last = vis = null;
      resize();
    }

    function resize() {
      const W = container.clientWidth, H = container.clientHeight;
      if (!model || !W || !H) return;
      const ms = model.measures, ext = G.measureExtents(ms);
      // Reserve a separate row above high ledger lines for bar numbers.
      // 판정선 마름모 자리: 위 마름모는 마디 번호 줄 위, 아래 마름모는 숫자·밑줄 아래. 마름모가 마디 번호·숫자를 가리지 않게
      // 크기마다 꼭 필요한 만큼만 여백을 더한다(높은 덧줄이 없는 곡은 원래 있던 오선 위 빈자리에 들어가 오선 크기가 그대로다).
      // 그래도 오선이 8 아래로 작아질 만큼 낮은 화면(휴대폰 가로 등)에서는 예전 배치를 지키고 마름모 없이 판정선만 그린다.
      const fit = withDiamonds => {
        const geo = s => {
          const B0 = Math.max(11, 1.35 * s);                     // 예전 마디 번호 글자 바닥선
          if (!withDiamonds) {
            const top = Math.max(4.5, ext.up + 1.8), lane = top + 4 + Math.max(2.2, ext.down + 0.7);
            return { top, lane, numY: B0, SH: Math.ceil((lane + 1) * s + ext.stack * G.metrics(s).cellH) };
          }
          const h = 0.35 * s * Math.SQRT2, fs = Math.max(11, Math.min(14, 0.95 * s)), f = G.metrics(s).numFont;
          const numY = Math.max(B0, 2 * h + 5 + 0.95 * fs);           // 위 마름모(맨 위 1px부터) 아래로 2px 띄운 마디 번호
          const top = Math.max(4.5, ext.up + 1.8 + (numY - B0) / s), lane = top + 4 + Math.max(2.2, ext.down + 0.7);
          const digits = lane * s + ext.stack * G.metrics(s).cellH;   // 숫자 칸 바닥(밑줄은 여기서 0.02f+2px 아래까지)
          return { top, lane, numY, h, SH: Math.ceil(digits + Math.max(s, 0.02 * f + 6 + 2 * h)) };
        };
        const height = s => geo(s).SH;
        // 아래 여백(1.2sp)은 예전 띠 높이로 따지고, 마름모 자리는 그 여백에서 먼저 쓴다(오선을 줄이기 전에)
        const base = withDiamonds ? fit(false).height : height;
        let s = clamp(Math.min(W / 64, H / 16), 8, 14);
        while (s > 8 && base(s) + 1.2 * s > H) s = Math.max(8, s - 0.25);
        // Spend the bottom margin first. Keep the 13px digit floor as long as possible.
        while (s > 5 && height(s) > H) s -= 0.25;
        return Object.assign({ s, height }, geo(s));
      };
      let F = fit(true);
      const plain = fit(false), diamonds = F.s >= plain.s - 1e-9 || F.s >= 8;
      if (!diamonds) F = plain;
      sp = F.s;
      const { top, lane, numY } = F;
      const SH = F.SH, y = top * sp, P = 6.2 * sp;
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
      let prior = -Infinity, sigKey = model.meter + "/4";
      const slices = ms.map((M, idx) => {
        // 곡 중간 박자표 변경: 마디선 오른쪽에 새 박자표를 그리고 그만큼 마디선을 앞(왼쪽)으로 당긴다
        let ts = null;
        if (M.timeSig) {
          const key = M.timeSig.num + "/" + (M.timeSig.den || 4);
          if (idx > 0 && key !== sigKey) ts = { num: M.timeSig.num, den: M.timeSig.den || 4 };
          sigKey = key;
        }
        const tsW = ts ? G.timeSigWidth(ts.num, ts.den, sp) : 0;
        let first = Infinity, end = -Infinity, accidental = false;
        for (const v of M.voices) if (!v.hidden) {
          for (const e of v.events) for (const h of e.heads || []) {
            const x = headX(h, e);
            first = Math.min(first, x);
            if (e.offsetTick === 0 && h.accidental) accidental = true;
            end = Math.max(end, x);
          }
        }
        const pad = half + (0.55 + (accidental ? 1.3 : 0)) * sp + (ts ? tsW + 0.9 * sp : 0);
        const x = M.rawStart * ppb - pad;
        const squeezed = prior + half > x && Number.isFinite(first);
        let x0 = squeezed ? (prior + first) / 2 : x;
        // 박자표가 바뀌는 마디가 좁으면 마디선을 앞 음 바로 뒤로 붙여 박자표 자리를 최대한 만든다
        if (squeezed && ts) x0 = Math.min(x0, Math.max(prior + half + 0.35 * sp, first - pad));
        prior = end;
        return { M, x0, x1: M.rawEnd * ppb, xOfTick, pad, squeezed, ts, tsW, pickup: idx === 0 && M.number === 0 };
      });
      for (let i = 0; i < slices.length; i += 8) {
        const line = slices.slice(i, i + 8);
        const g = el("g", { class: "chunk" }, belt);
        chunks.push({ g, start: line[0].M.rawStart, end: line[line.length - 1].M.rawEnd });
        for (const { M, x0, pad, squeezed, ts, pickup } of line) {
          // 못갖춘마디(0마디) 앞에는 마디선을 긋지 않는다(고정 높은음자리표 바로 뒤라 군더더기 세로선이 된다)
          if (!pickup) {
            const bar = G.barline(g, { x: x0, y, sp, kind: "single" });
            bar.dataset.raw = M.rawStart;
            bar.dataset.pad = pad;
            if (squeezed) bar.dataset.squeezed = "1";
          }
          if (ts) {
            const node = G.timeSig(g, { x: x0 + 0.5 * sp, y, sp, num: ts.num, den: ts.den });
            node.dataset.meter = ts.num + "/" + ts.den;
            node.dataset.raw = M.rawStart;
            node.classList.add("tsChange");
          }
          if (M.number > 0) G.measureText(g, { x: x0, y: numY, text: M.number, sp });
        }
        if (i + 8 >= slices.length) G.barline(g, { x: line[line.length - 1].x1, y, sp, kind: "final" });
        const { byIndex } = G.engrave(g, line, { sp, yTop: y, numbers: true, numberLaneY: lane * sp,
          colorOf, headX, splitTies: { open: false, close: false }, nextSlices: slices.slice(i + 8, i + 9) });
        byIndex.forEach((node, index) => {
          notes[index] = { node, beat: model.noteIndex[index].rawBeat,
            y: G.yOfStep(+node.dataset.step, y, sp), touch: false };
        });
      }
      firstBeat = Infinity;
      for (const n of notes) if (n && n.beat < firstBeat) firstBeat = n.beat;
      if (!isFinite(firstBeat)) firstBeat = 0;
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
      // 위 마름모는 마디 번호 줄 위, 아래 마름모는 숫자·밑줄 아래 여백에 둔다(여백이 없으면 마름모 없이 판정선만)
      const a = diamonds ? F.h + 2 : y - 2 * sp, z = diamonds ? SH - F.h - 2 : SH - sp, r = 0.35 * sp;
      const core = "var(--judge-core,#008f82)";
      el("rect", { x: judgeX - 1.5, y: a, width: 3, height: z - a, rx: 1.5, fill: core }, judge);
      if (diamonds) for (const cy of [a, z]) el("rect", { x: judgeX - r, y: cy - r, width: 2*r, height: 2*r,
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
      // 준비 화면도 엔진 박(카운트인 시작)에 맞춰 두어 '연주 시작' 순간 띠가 튀지 않게 한다.
      // 화면이 좁아 그 자리에서 첫 음이 안 보이면 첫 음이 판정선 오른쪽 안쪽에 보이는 곳까지만 당긴다.
      const view = state.status === "ready" ? Math.max(b, firstBeat - lookahead * 0.8) : visualBeat(b, state);
      if (state.status === "ready") vis = null;
      // 예전 belt transform과 같은 값(판정선 x − 지금 박 × ppb). 띠 SVG의 원점(beltOrigin)만큼 더해 div를 옮긴다.
      const shift = judgeX - view * ppb;
      beltLayer.style.transform = "translate3d(" + (shift + beltOrigin).toFixed(2) + "px,0,0)";
      beltLayer.dataset.shift = shift.toFixed(2);
      // 8마디 덩어리를 화면 밖에서 넉넉히 미리 켜 둔다(들어오는 순간 새로 그리는 비용이 판정선 근처와 겹치지 않게)
      const from = view - judgeX / ppb - 1, to = view + lookahead + 6;
      for (let i = 0; i < chunks.length; i++) {
        const c = chunks[i], next = chunks[i + 1];
        const visible = c.start <= to && (next || c).end >= from;
        if (visible !== c.visible) {
          c.visible = visible;
          c.g.style.display = visible ? "" : "none";
        }
      }
      const meter = meters[Math.max(0, converter.measureAtRaw(model, view))];
      if (active !== meter) {
        if (active) active.style.display = "none";
        if (meter) meter.style.display = "";
        active = meter;
      }
      const win = Math.min(0.43, 0.235 / state.secPerBeat);
      // 링은 판정선에 닿는 짧은 순간(±120ms)에만: 너무 일찍 켜지면 '도착했는데 멈칫'처럼 보인다
      const touchWin = Math.min(win, 0.12 / state.secPerBeat);
      for (let i = 0; i < notes.length; i++) {
        const n = notes[i], value = outcomes[i] || 0;
        if (previous[i] !== value) {
          if (previous[i]) n.node.classList.remove(resultClass[previous[i]]);
          if (value) n.node.classList.add(resultClass[value]);
          previous[i] = value;
        }
        const touch = !value && Math.abs(view - n.beat) <= touchWin;
        if (touch !== n.touch) n.node.classList.toggle("is-touch", n.touch = touch);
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
      model = last = vis = notes = belt = beltLayer = chunks = meters = active = rings = previous = colorOf = null;
    }
    return { setScore, resize, render, noteStruck, destroy };
  }
  root.KalimbaScrollStaff = { mount };
})(window);
