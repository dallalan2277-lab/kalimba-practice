(function (root) {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const CHUNK_BARS = 4; // 4마디 단위 타일: 1.5~2x 배율에서도 단일 4096px GPU 텍스처 안에 들어간다
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const pathCache = new Map();
  const hasPath2D = typeof root.Path2D === "function";

  function cachedPath(d) {
    if (!hasPath2D || !d) return null;
    let p = pathCache.get(d);
    if (!p) { p = new root.Path2D(d); pathCache.set(d, p); }
    return p;
  }

  function parseTransform(t) {
    if (!t) return null;
    const tr = /translate\(\s*([-\d.]+)[,\s]+([-\d.]+)\s*\)/.exec(t);
    const sc = /scale\(\s*([-\d.]+)(?:[,\s]+([-\d.]+))?\s*\)/.exec(t);
    if (!tr || !sc) return null;
    return { x: +tr[1], y: +tr[2], sx: +sc[1], sy: sc[2] != null ? +sc[2] : +sc[1] };
  }

  function svgStyleText() {
    return [
      ".staff line,.ledger{stroke:#3a4058}",
      ".ink,.barline,.stemline,.dig,.odot{fill:#1d2233}",
      '.mnum{fill:#5b6178;font:700 12px "Segoe UI",Arial,sans-serif}',
      '.swing{fill:#5b6178;font:800 12px "Malgun Gothic","Apple SD Gothic Neo","Segoe UI",sans-serif;letter-spacing:-.02em}',
      '.dig{font-family:"Segoe UI",Arial,"Malgun Gothic",sans-serif;font-weight:800}',
      ".uline{opacity:.95}",
      ".kn .xm{display:none}",
      ".kn .ring{opacity:0}"
    ].join("");
  }

  function mount(container, { glyphs: G, converter }) {
    const numberStyle = G.numberStyle;
    const { el } = G;
    const reduced = root.matchMedia("(prefers-reduced-motion: reduce)");
    // 단일 뷰포트 <canvas> + 4마디 비동기 사전 래스터화 타일(ImageBitmap):
    // 70,000px짜리 대형 벡터 SVG를 실시간 타일 래스터화할 때 생기는 GPU 멈춤(30~42ms)과
    // 매 프레임 레이어 재계산을 없애 60Hz/120Hz에서 일정한 속도로 흐르게 한다.
    const strip = document.createElement("div");
    strip.className = "strip";
    strip.style.cssText = "position:absolute;left:0;right:0;pointer-events:none;overflow:hidden;contain:layout style paint";
    container.appendChild(strip);

    let model, colorOf, last, canvas, ctx, dpr = 1, W = 0, SH = 0, viewH = 0;
    let sp, yTop, P, judgeX, ppb, lookahead, firstBeat = 0, lastShift = 0;
    let diamonds = true, diamondH = 0, judgeA = 0, judgeZ = 0, diamondR = 0;
    let slices = [], chunks = [], notes = [], meterKeys = [], meterBitmaps = new Map();
    let rings = [], gen = 0, serializer = new root.XMLSerializer();

    // 화면용 박(visualBeat): rAF VSync 시각(state.ts)으로 등속 전진시키되,
    // ±12ms 불감대 안에서는 보정하지 않아 반주 시계 계단 노이즈에 따른 속도 떨림을 없애고
    // 불감대를 넘을 때만 프레임 시간 비례 최대 ±3.5% 속도로 부드럽게 맞춘다(60Hz·120Hz 동일).
    let vis = null;
    const SNAP_SEC = 0.06, DEADBAND_SEC = 0.012, MAX_RATE = 0.035;
    const LEAD_SNAP_SEC = 0.18, LEAD_RATE = 0.05;
    function visualBeat(b, state) {
      const ts = typeof state.ts === "number" ? state.ts : null;
      const spb = state.secPerBeat > 0 ? state.secPerBeat : 1, prev = vis;
      if (state.status !== "playing" || !prev || prev.status !== "playing" || prev.spb !== spb ||
          ts === null || prev.t === null || !(ts - prev.t < 250) || !isFinite(b)) {
        vis = { beat: b, t: ts, status: state.status, spb };
        return b;
      }
      const dtSec = Math.max(0, ts - prev.t) / 1000;
      let v = prev.beat + dtSec / spb;
      const lead = b < firstBeat - 0.5;
      if (lead && v - b > LEAD_SNAP_SEC / spb) v = Math.max(prev.beat, b + LEAD_SNAP_SEC / spb);
      const errSec = (b - v) * spb;
      if (Math.abs(errSec) > (lead ? LEAD_SNAP_SEC : SNAP_SEC) + 1e-6) v = b;
      else if (Math.abs(errSec) > DEADBAND_SEC) {
        const excess = errSec - Math.sign(errSec) * DEADBAND_SEC;
        const lim = dtSec * (lead ? LEAD_RATE : MAX_RATE);
        v += clamp(excess * 0.12, -lim, lim) / spb;
        if (lead) v = Math.max(v, prev.beat);
      }
      vis = { beat: v, t: ts, status: "playing", spb };
      return v;
    }

    function disposeBitmap(bm) {
      if (bm && typeof bm.close === "function") {
        try { bm.close(); } catch (e) { /* 이미 해제됨 */ }
      }
    }

    function clearBitmaps() {
      for (const c of chunks) { disposeBitmap(c.bm); c.bm = null; c.state = 0; }
      for (const bm of meterBitmaps.values()) disposeBitmap(bm);
      meterBitmaps.clear();
    }

    function rasterizeSvg(svgEl, wCss, hCss, myGen, onReady) {
      const pw = Math.max(1, Math.round(wCss * dpr));
      const ph = Math.max(1, Math.round(hCss * dpr));
      svgEl.setAttribute("xmlns", NS);
      svgEl.setAttribute("width", pw);
      svgEl.setAttribute("height", ph);
      const str = serializer.serializeToString(svgEl);
      const url = root.URL.createObjectURL(new root.Blob([str], { type: "image/svg+xml;charset=utf-8" }));
      const img = new root.Image();
      const finish = bm => {
        root.URL.revokeObjectURL(url);
        if (myGen !== gen) { disposeBitmap(bm); return; }
        onReady(bm);
        // 준비·일시정지 상태에서는 다음 rAF가 없으므로 타일이 완성되는 즉시 화면에 그려 넣는다.
        if (last && last.state.status !== "playing") paintFrame(last.b, last.outcomes, last.state);
      };
      img.onload = () => {
        if (myGen !== gen) { root.URL.revokeObjectURL(url); return; }
        if (typeof root.createImageBitmap === "function") {
          root.createImageBitmap(img).then(finish, () => finish(img));
        } else {
          finish(img);
        }
      };
      img.onerror = () => { root.URL.revokeObjectURL(url); };
      img.src = url;
    }

    function requestChunk(c) {
      if (c.state !== 0 || !c.svgStrReady) return;
      c.state = 1; // 로딩 중
      const myGen = gen;
      const svgEl = buildChunkSvg(c);
      rasterizeSvg(svgEl, c.w, SH, myGen, bm => {
        c.bm = bm;
        c.state = 2; // 준비 완료
      });
    }

    function buildChunkSvg(c) {
      const svg = el("svg", { viewBox: c.x0 + " 0 " + c.w + " " + SH, preserveAspectRatio: "none", fill: "#1d2233" });
      el("style", {}, svg).textContent = svgStyleText();
      const g = el("g", { class: "chunk" }, svg);
      for (const { M, x0, pad, squeezed, ts, pickup } of c.line) {
        if (!pickup) {
          const bar = G.barline(g, { x: x0, y: yTop, sp, kind: "single" });
          bar.dataset.raw = M.rawStart;
          bar.dataset.pad = pad;
          if (squeezed) bar.dataset.squeezed = "1";
        }
        if (ts) {
          const node = G.timeSig(g, { x: x0 + 0.5 * sp, y: yTop, sp, num: ts.num, den: ts.den });
          node.dataset.meter = ts.num + "/" + ts.den;
          node.dataset.raw = M.rawStart;
          node.classList.add("tsChange");
        }
        if (M.number > 0) G.measureText(g, { x: x0, y: c.numY, text: M.number, sp });
      }
      if (c.isLast) G.barline(g, { x: c.line[c.line.length - 1].x1, y: yTop, sp, kind: "final" });
      G.engrave(g, c.line, {
        sp, yTop, numbers: true, numberStyle, numberLaneY: c.lane * sp, colorOf,
        headX: c.headX, splitTies: { open: false, close: false }, nextSlices: c.nextSlices
      });
      return svg;
    }

    function buildMeterBitmap(key, num, den, myGen) {
      const svg = el("svg", { viewBox: "0 0 " + P + " " + SH, preserveAspectRatio: "none", fill: "#1d2233" });
      el("style", {}, svg).textContent = svgStyleText();
      const g = el("g", { class: "fixedStaff" }, svg);
      G.clef(g, { x: 0.8 * sp, y: yTop, sp });
      if (model.swing) G.measureText(g, { x: P / 2, y: yTop - 2 * sp, text: "스윙", anchor: "middle", cls: "swing", sp });
      G.timeSig(g, { x: 4 * sp, y: yTop, sp, num, den });
      rasterizeSvg(svg, P, SH, myGen, bm => { meterBitmaps.set(key, bm); });
    }

    function setScore(score, options = {}) {
      model = score;
      colorOf = options.colorOf;
      last = vis = null;
      rings = [];
      resize();
    }

    function resize() {
      const cw = container.clientWidth, ch = container.clientHeight;
      if (!model || !cw || !ch) return;
      gen++;
      clearBitmaps();
      W = cw;
      dpr = Math.min(2.5, Math.max(1, root.devicePixelRatio || 1));
      const ms = model.measures, ext = G.measureExtents(ms);
      const fit = withDiamonds => {
        const geo = s => {
          const B0 = Math.max(11, 1.35 * s);
          if (!withDiamonds) {
            const top = Math.max(4.5, ext.up + 1.8), lane = top + 4 + Math.max(2.2, ext.down + 0.7);
            return { top, lane, numY: B0, SH: Math.ceil((lane + 1) * s + ext.stack * numberStyle.cellH) };
          }
          const h = 0.35 * s * Math.SQRT2, fs = Math.max(11, Math.min(14, 0.95 * s)), f = numberStyle.font;
          const numY = Math.max(B0, 2 * h + 5 + 0.95 * fs);
          const top = Math.max(4.5, ext.up + 1.8 + (numY - B0) / s), lane = top + 4 + Math.max(2.2, ext.down + 0.7);
          const digits = lane * s + ext.stack * numberStyle.cellH;
          return { top, lane, numY, h, SH: Math.ceil(digits + Math.max(s, 0.02 * f + 6 + 2 * h)) };
        };
        const height = s => geo(s).SH;
        const base = withDiamonds ? fit(false).height : height;
        let s = clamp(Math.min(W / 64, ch / 16), 8, 14);
        while (s > 8 && base(s) + 1.2 * s > ch) s = Math.max(8, s - 0.25);
        while (s > 5 && height(s) > ch) s -= 0.25;
        return Object.assign({ s, height }, geo(s));
      };
      let F = fit(true);
      const plain = fit(false);
      diamonds = F.s >= plain.s - 1e-9 || F.s >= 8;
      if (!diamonds) F = plain;
      sp = F.s;
      const { top, lane, numY } = F;
      SH = F.SH;
      viewH = Math.min(SH, ch);
      yTop = top * sp;
      P = 6.2 * sp;
      diamondH = diamonds ? F.h : 0;
      judgeA = diamonds ? F.h + 2 : yTop - 2 * sp;
      judgeZ = diamonds ? SH - F.h - 2 : SH - sp;
      diamondR = 0.35 * sp;

      strip.style.bottom = Math.max(0, Math.min(ch - SH, 1.2 * sp)) + "px";
      strip.style.height = viewH + "px";
      strip.style.borderRadius = sp + "px";
      strip.style.setProperty("--sp", sp + "px");

      judgeX = Math.round(Math.max(P + 2.5 * sp, W * 0.22));
      const avail = Math.max(1, W - judgeX - sp);
      const target = W >= 900 ? 6 : W >= 600 ? 5 : 4;
      const need = 2 * sp / Math.max(0.15, model.stats.q10SlotIoiRaw || 1);
      // 짧은 음이 연달아 나와도 숫자 밑줄 사이에 여백을 둔다.
      const digitNeed = numberStyle.font * 0.85 / Math.max(0.15, model.stats.minSlotIoiRaw || 1);
      ppb = Math.max(digitNeed, clamp(Math.max(avail / target, need), avail / 8, avail / 3));
      // 꾸밈음은 일반 음표 간격 통계에서 빠지므로 실제 연주 시각으로 따로 계산한다.
      for (let i = 1; i < model.noteIndex.length; i++) {
        const prev = model.noteIndex[i - 1], next = model.noteIndex[i];
        if (!prev || !next || (prev.grace < 0 && next.grace < 0)) continue;
        const beats = next.rawBeat - prev.rawBeat;
        if (beats > 0) ppb = Math.max(ppb, numberStyle.graceGap / Math.max(0.1, beats));
      }
      lookahead = (W - judgeX) / ppb;

      // 마디별 배치 계산
      const half = G.metrics(sp).head.w / 2;
      const headX = (h, e) => (h.rawBeat != null ? h.rawBeat : e.slotRaw) * ppb;
      const xOfTick = (_, e) => e.slotRaw * ppb;
      let prior = -Infinity, sigKey = model.meter + "/4";
      slices = ms.map((M, idx) => {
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
        if (squeezed && ts) x0 = Math.min(x0, Math.max(prior + half + 0.35 * sp, first - pad));
        prior = end;
        return { M, x0, x1: M.rawEnd * ppb, xOfTick, pad, squeezed, ts, tsW, first, end, pickup: idx === 0 && M.number === 0 };
      });

      // 4마디 청크 + 음표 기하 정보 추출(오버레이용: 링·맞힘/놓침 색·X표시)
      chunks = [];
      notes = new Array(model.noteIndex.length);
      for (let i = 0; i < slices.length; i += CHUNK_BARS) {
        const line = slices.slice(i, i + CHUNK_BARS);
        const nextSlices = slices.slice(i + CHUNK_BARS, i + CHUNK_BARS + 1);
        const isLast = i + CHUNK_BARS >= slices.length;
        // 임시 오프스크린 SVG에서 음표 좌표/글리프만 1회 추출한다(DOM에 붙이지 않음 → 리플로우 0)
        const probe = el("g", {});
        const { byIndex } = G.engrave(probe, line, {
          sp, yTop, numbers: true, numberStyle, numberLaneY: lane * sp, colorOf,
          headX, splitTies: { open: false, close: false }, nextSlices
        });
        let minX = line[0].x0 - 3 * sp;
        let maxX = (nextSlices[0] ? Math.max(line[line.length - 1].x1, nextSlices[0].x0, Number.isFinite(nextSlices[0].first) ? nextSlices[0].first : -Infinity) : line[line.length - 1].x1) + 3.5 * sp;
        byIndex.forEach((node, index) => {
          const ringEl = node.querySelector(".ring");
          const xmEl = node.querySelector(".xm");
          const hdEl = node.querySelector(".hd");
          const digEl = node.querySelector(".dig");
          const cx = ringEl ? +ringEl.getAttribute("cx") : model.noteIndex[index].rawBeat * ppb;
          const cy = ringEl ? +ringEl.getAttribute("cy") : G.yOfStep(+node.dataset.step, yTop, sp);
          const rx = ringEl ? +ringEl.getAttribute("rx") : half * 1.56;
          const ry = ringEl ? +ringEl.getAttribute("ry") : sp * 0.78;
          const rw = ringEl ? +ringEl.getAttribute("stroke-width") : Math.max(1.6, sp * 0.16);
          const xm = xmEl ? {
            x1: +xmEl.getAttribute("x1"), x2: +xmEl.getAttribute("x2"),
            y: +xmEl.getAttribute("y1"), w: +xmEl.getAttribute("stroke-width")
          } : null;
          const hdTr = hdEl ? parseTransform(hdEl.getAttribute("transform")) : null;
          const hdPath = hdEl ? cachedPath(hdEl.getAttribute("d")) : null;
          const dig = digEl ? { x: +digEl.getAttribute("x"), y: +digEl.getAttribute("y"), font: +digEl.getAttribute("font-size") } : null;
          if (cx - 4 * sp < minX) minX = cx - 4 * sp;
          if (cx + 4 * sp > maxX) maxX = cx + 4 * sp;
          notes[index] = {
            beat: model.noteIndex[index].rawBeat,
            cx, cy, rx, ry, rw, xm,
            hd: hdTr && hdPath ? { path: hdPath, x: hdTr.x, y: hdTr.y, sx: hdTr.sx, sy: hdTr.sy } : null,
            dig
          };
        });
        const x0 = Math.floor(minX);
        const w = Math.max(64, Math.ceil(maxX - x0));
        chunks.push({
          x0, w,
          start: line[0].M.rawStart,
          end: line[line.length - 1].M.rawEnd,
          line, nextSlices, isLast, lane, numY, headX,
          svgStrReady: true, state: 0, bm: null
        });
      }

      firstBeat = Infinity;
      for (const n of notes) if (n && n.beat < firstBeat) firstBeat = n.beat;
      if (!isFinite(firstBeat)) firstBeat = 0;

      // 왼쪽 고정 높은음자리표 + 박자표 비트맵 준비
      const seenMeters = new Set();
      let sig = { num: model.meter, den: 4 };
      const myGen = gen;
      meterKeys = ms.map(M => {
        sig = M.timeSig || sig;
        const key = sig.num + "/" + (sig.den || 4);
        if (!seenMeters.has(key)) {
          seenMeters.add(key);
          buildMeterBitmap(key, sig.num, sig.den || 4, myGen);
        }
        return key;
      });

      // 단일 뷰포트 캔버스 생성
      canvas = document.createElement("canvas");
      canvas.className = "scrollStaff";
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(viewH * dpr));
      canvas.setAttribute("aria-hidden", "true");
      canvas.dataset.ppb = String(ppb);
      canvas.dataset.judgeX = String(judgeX);
      canvas.dataset.sp = String(sp);
      canvas.dataset.lookahead = String(lookahead);
      canvas.style.cssText = "position:absolute;left:0;top:0;width:" + W + "px;height:" + viewH + "px;display:block";
      ctx = canvas.getContext("2d", { alpha: false });
      strip.replaceChildren(canvas);

      // 앞쪽 3개 청크를 미리 래스터화 시작(곡 열자마자 즉시 표시)
      for (let i = 0; i < Math.min(3, chunks.length); i++) requestChunk(chunks[i]);

      if (last) render(last.b, last.outcomes, last.state);
      else render(0, new Uint8Array(notes.length), { status: "ready", secPerBeat: 1 });
    }

    function drawStaffLines(x0, x1) {
      ctx.strokeStyle = "#3a4058";
      ctx.lineWidth = Math.max(1, sp * 0.095);
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const ly = Math.round((yTop + i * sp) * dpr) / dpr;
        ctx.moveTo(x0, ly);
        ctx.lineTo(x1, ly);
      }
      ctx.stroke();
    }

    function drawDiamond(cx, cy, r) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = "#ecffff";
      ctx.strokeStyle = "#0f9f86";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.rect(-r, -r, 2 * r, 2 * r);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    function paintFrame(b, outcomes, state) {
      if (!ctx) return;
      const view = state.status === "ready" ? Math.max(b, firstBeat - lookahead * 0.8) : visualBeat(b, state);
      if (state.status === "ready") vis = null;
      const shift = judgeX - view * ppb;
      lastShift = shift;
      const scaleY = viewH < SH ? viewH / SH : 1;

      // 슬라이딩 윈도우: 현재 화면 기준 앞쪽 3청크 미리 래스터화, 지나간 먼 청크는 VRAM 해제
      const fromBeat = view - judgeX / ppb - 2, toBeat = view + lookahead + 16;
      let activeIdx = -1;
      for (let i = 0; i < chunks.length; i++) {
        const c = chunks[i];
        const near = c.start <= toBeat && c.end >= fromBeat;
        if (near) {
          if (activeIdx < 0) activeIdx = i;
          if (c.state === 0) requestChunk(c);
        } else if (c.state === 2 && (activeIdx >= 0 ? i < activeIdx - 2 || i > activeIdx + 4 : c.end < fromBeat - 24)) {
          disposeBitmap(c.bm);
          c.bm = null;
          c.state = 0;
        }
      }
      if (activeIdx >= 0) {
        for (let k = activeIdx; k <= Math.min(chunks.length - 1, activeIdx + 3); k++) {
          if (chunks[k].state === 0) requestChunk(chunks[k]);
        }
      }

      // 1. 종이 바탕 + 연속 오선
      ctx.setTransform(dpr, 0, 0, dpr * scaleY, 0, 0);
      ctx.fillStyle = "#fbf7ec";
      ctx.fillRect(0, 0, W, SH);
      drawStaffLines(P, W);

      // 2. 보이는 악보 청크 비트맵 복사 (단일 GPU 텍스처 블릿)
      for (let i = 0; i < chunks.length; i++) {
        const c = chunks[i];
        if (!c.bm) continue;
        const dx = shift + c.x0;
        if (dx + c.w < P - 2 || dx > W + 2) continue;
        ctx.drawImage(c.bm, dx, 0, c.w, SH);
      }

      // 3. 보이는 음표 상태(판정선 링·맞힘/좋아요·놓침 X) 오버레이
      const win = Math.min(0.43, 0.235 / state.secPerBeat);
      const touchWin = Math.min(win, 0.12 / state.secPerBeat);
      const visMinX = P - 2 * sp, visMaxX = W + 2 * sp;
      for (let i = 0; i < notes.length; i++) {
        const n = notes[i];
        if (!n) continue;
        const sx = shift + n.cx;
        if (sx < visMinX) continue;
        if (sx > visMaxX) break;
        const val = outcomes[i] || 0;
        if (val === 1 || val === 2) {
          if (n.hd) {
            ctx.save();
            ctx.translate(shift + n.hd.x, n.hd.y);
            ctx.scale(n.hd.sx, n.hd.sy);
            ctx.fillStyle = "#0e7c6b";
            ctx.fill(n.hd.path);
            ctx.restore();
          }
          if (n.dig) {
            ctx.fillStyle = "rgba(14,124,107,0.18)";
            ctx.beginPath();
            ctx.arc(shift + n.dig.x, n.dig.y - n.dig.font * 0.36, n.dig.font * 0.52, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (val === 3) {
          if (n.hd) {
            ctx.save();
            ctx.translate(shift + n.hd.x, n.hd.y);
            ctx.scale(n.hd.sx, n.hd.sy);
            ctx.fillStyle = "#b0435b";
            ctx.fill(n.hd.path);
            ctx.restore();
          }
          if (n.xm) {
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = n.xm.w;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(shift + n.xm.x1, n.xm.y);
            ctx.lineTo(shift + n.xm.x2, n.xm.y);
            ctx.stroke();
          }
        } else if (Math.abs(view - n.beat) <= touchWin) {
          ctx.strokeStyle = "#008f82";
          ctx.lineWidth = n.rw;
          ctx.beginPath();
          ctx.ellipse(sx, n.cy, n.rx, n.ry, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // 4. 판정선 왼쪽 옅은 종이 덮개
      ctx.fillStyle = "rgba(251,247,236,0.55)";
      ctx.fillRect(P, 0, Math.max(0, judgeX - P), SH);

      // 5. 왼쪽 고정 높은음자리표 + 현재 박자표
      ctx.fillStyle = "#fbf7ec";
      ctx.fillRect(0, 0, P, SH);
      drawStaffLines(0.5 * sp, P);
      const mIdx = Math.max(0, Math.min(meterKeys.length - 1, converter.measureAtRaw(model, view)));
      const mBm = meterBitmaps.get(meterKeys[mIdx]);
      if (mBm) ctx.drawImage(mBm, 0, 0, P, SH);

      // 6. 고정 판정선 + 정적 후광 + 위/아래 마름모
      ctx.fillStyle = "rgba(63,230,200,0.26)";
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(judgeX - 4.5, judgeA, 9, judgeZ - judgeA, 4.5);
      else ctx.rect(judgeX - 4.5, judgeA, 9, judgeZ - judgeA);
      ctx.fill();
      ctx.fillStyle = "#0f9f86";
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(judgeX - 1.5, judgeA, 3, judgeZ - judgeA, 1.5);
      else ctx.rect(judgeX - 1.5, judgeA, 3, judgeZ - judgeA);
      ctx.fill();
      if (diamonds) {
        drawDiamond(judgeX, judgeA, diamondR);
        drawDiamond(judgeX, judgeZ, diamondR);
      }

      // 7. 타건 성공 퍼짐 원 애니메이션
      if (rings.length) {
        const nowT = typeof state.ts === "number" ? state.ts : root.performance.now();
        let write = 0;
        for (let i = 0; i < rings.length; i++) {
          const rg = rings[i];
          const p = (nowT - rg.t0) / 350;
          if (p >= 1) continue;
          const ease = 1 - Math.pow(1 - Math.max(0, p), 3);
          const rad = sp * 1.1 * (0.3 + 1.6 * ease);
          ctx.save();
          ctx.globalAlpha = 1 - ease;
          ctx.strokeStyle = "#3fe6c8";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(judgeX, rg.y, rad, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          rings[write++] = rg;
        }
        rings.length = write;
      }
    }

    function render(b, outcomes, state) {
      last = { b, outcomes, state };
      paintFrame(b, outcomes, state);
    }

    function noteStruck(index, outcome) {
      if (!notes || !notes[index] || reduced.matches || (outcome !== 1 && outcome !== 2)) return;
      rings.push({ y: notes[index].cy, t0: root.performance.now() });
      if (rings.length > 12) rings.shift();
    }

    function destroy() {
      gen++;
      clearBitmaps();
      strip.remove();
      strip.replaceChildren();
      model = last = vis = canvas = ctx = slices = chunks = notes = meterKeys = colorOf = null;
      rings = [];
    }

    return { setScore, resize, render, noteStruck, destroy, getShift: () => lastShift };
  }
  root.KalimbaScrollStaff = { mount };
})(window);
