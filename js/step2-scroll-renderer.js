(function (root) {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const CHUNK_BARS = 4;
  const NORMAL = { dpr: 2, width: 2048, budget: 14 * 1024 * 1024, ahead: 2, parallel: 2 };
  const LITE = { dpr: 1.5, width: 1536, budget: 7 * 1024 * 1024, ahead: 1, parallel: 1 };
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const pathCache = new Map();
  const hasPath2D = typeof root.Path2D === "function";

  function cachedPath(d) {
    if (!hasPath2D || !d) return null;
    let p = pathCache.get(d);
    if (!p) { p = new root.Path2D(d); pathCache.set(d, p); }
    return p;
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
    // 한 화면 크기의 캔버스에서 보이는 마디만 비트맵으로 복사한다.
    const strip = document.createElement("div");
    strip.className = "strip";
    strip.style.cssText = "position:absolute;left:0;right:0;pointer-events:none;overflow:hidden;contain:layout style paint";
    container.appendChild(strip);

    let model, colorOf, last, canvas, ctx, dpr = 1, W = 0, SH = 0, viewH = 0;
    let sp, yTop, P, judgeX, ppb, lookahead, firstBeat = 0, lastShift = 0;
    let diamonds = true, diamondH = 0, judgeA = 0, judgeZ = 0, diamondR = 0;
    let chunks = [], notes = [], meterKeys = [];
    const meters = new Map(), resident = new Set(), serializer = new root.XMLSerializer();
    let rings = [], gen = 0, mode = NORMAL, pendingResize = false;
    let first = 0, limit = 0, queue = [], inFlight = 0, bytes = 0, repaint = 0;
    let painted = null, meter = null;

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
      if (repaint) root.cancelAnimationFrame(repaint);
      repaint = 0;
      for (const c of resident) disposeBitmap(c.bm);
      resident.clear();
      meters.clear();
      bytes = first = limit = 0;
      queue.length = 0;
      painted = meter = null;
    }

    function trimCache() {
      // 현재 화면과 바로 다음 타일은 남기고, 멀리 있는 것부터 회수한다.
      while (bytes > mode.budget) {
        let victim = null, far = -1;
        for (const c of resident) {
          if (c === meter || (c.index >= first && c.index <= limit)) continue;
          const distance = c.key ? Infinity : Math.abs(c.x0 + c.w / 2 + lastShift - judgeX);
          if (distance > far) { victim = c; far = distance; }
        }
        if (!victim) break;
        resident.delete(victim);
        bytes -= victim.residentBytes;
        disposeBitmap(victim.bm);
        victim.bm = null;
        victim.state = 0;
      }
    }

    function schedulePaint() {
      if (!last || last.state.status === "playing" || repaint) return;
      repaint = root.requestAnimationFrame(() => {
        repaint = 0;
        if (last && last.state.status !== "playing") paintFrame(last.b, last.outcomes, last.state);
      });
    }

    function requestChunk(c) {
      const myGen = gen, requestBytes = c.bytes;
      c.state = 1;
      inFlight++;
      // 한 마디를 나눈 조각, 재시도, 되감기는 같은 직렬화 결과를 공유한다.
      const group = c.group;
      if (!group.body) {
        const g = c.key ? buildMeter(group) : buildChunkSvg(group);
        group.body = new root.Blob([serializer.serializeToString(g)]);
      }
      const start = '<svg xmlns="' + NS + '" width="' + c.pw + '" height="' + c.ph +
        '" viewBox="' + c.x0 + ' 0 ' + c.w + ' ' + SH + '" preserveAspectRatio="none" fill="#1d2233"><style>';
      const blob = new root.Blob([start, svgStyleText(), "</style>", group.body, "</svg>"],
        { type: "image/svg+xml;charset=utf-8" });
      const url = root.URL.createObjectURL(blob);
      const img = new root.Image();
      const finish = bm => {
        root.URL.revokeObjectURL(url);
        inFlight--;
        if (myGen !== gen) {
          disposeBitmap(bm);
        } else if (!bm) {
          c.state = 0;
          if (++c.errors <= 2 && (c === meter || (c.index >= first && c.index < limit + mode.ahead))) {
            queue.push(c);
          }
        } else {
          c.bm = bm;
          c.state = 2;
          c.errors = 0;
          resident.add(c);
          c.residentBytes = requestBytes;
          bytes += requestBytes;
          trimCache();
          if (c === meter || (c.index >= first && c.index < limit)) {
            painted = null;
            schedulePaint();
          }
        }
        pump();
      };
      img.onload = () => {
        if (myGen !== gen) return finish(null);
        if (typeof root.createImageBitmap !== "function") return finish(img);
        try { root.createImageBitmap(img).then(finish, () => finish(img)); }
        catch (e) { finish(img); }
      };
      img.onerror = () => finish(null);
      img.src = url;
    }

    function pump() {
      while (queue.length && inFlight < mode.parallel) {
        const c = queue.shift();
        if (!c.state && c.errors <= 2) requestChunk(c);
      }
    }

    function updateQueue() {
      queue.length = 0;
      let required = 0, nearest = -1;
      for (const m of meters.values()) required += m.bytes;
      for (let i = first; i < limit; i++) {
        if (!chunks[i].state && (nearest < 0 || chunks[i].x0 + lastShift <= judgeX)) nearest = i;
      }
      if (nearest >= 0) queue.push(chunks[nearest]);
      if (meter && !meter.state) queue.push(meter);
      for (let i = first; i < Math.min(chunks.length, limit + mode.ahead); i++) {
        const c = chunks[i];
        required += c.bytes;
        if (i > limit && required > mode.budget) break;
        if (i !== nearest && !c.state) queue.push(c);
      }
      // 박자 변경 시 왼쪽 고정 박자표가 한 프레임 비지 않도록 미리 준비한다.
      for (const m of meters.values()) if (m !== meter && !m.state) queue.push(m);
      trimCache();
      pump();
    }

    function buildChunkSvg(c) {
      const g = el("g", { class: "chunk" });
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
        headX: c.headX, splitTies: { open: false, close: false }, nextSlices: c.nextSlices,
        metaOut(i, geo) {
          const path = cachedPath(geo.hd.d);
          if (path) geo.hd.path = path;
          else geo.hd = null;
          geo.beat = notes[i].beat;
          notes[i] = geo;
        }
      });
      return g;
    }

    function buildMeter({ num, den }) {
      const g = el("g", { class: "fixedStaff" });
      G.clef(g, { x: 0.8 * sp, y: yTop, sp });
      if (model.swing) G.measureText(g, { x: P / 2, y: yTop - 2 * sp, text: "스윙", anchor: "middle", cls: "swing", sp });
      G.timeSig(g, { x: 4 * sp, y: yTop, sp, num, den });
      return g;
    }

    function tile(group, x0, w, index) {
      const pw = Math.ceil(w * dpr), ph = Math.ceil(SH * dpr);
      return { group, x0, w, index, pw, ph, bytes: pw * ph * 4, state: 0, errors: 0, bm: null };
    }

    // 매우 넓은 화면에서 가시 타일과 선행 1장의 합만으로 예산을 넘을 때에만
    // 타일의 내부 해상도를 낮춘다. 캔버스의 배율과 오선·음표의 좌표는 그대로다.
    function fitTileBudget() {
      const available = mode.budget - meters.size * Math.ceil(P * dpr) * Math.ceil(SH * dpr) * 4;
      let peak = 0, total = 0, j = 0;
      for (const c of chunks) {
        const edge = c.x0 + c.w + W - P + 4;
        while (j < chunks.length && chunks[j].x0 <= edge) total += chunks[j++].bytes;
        peak = Math.max(peak, total + (chunks[j]?.bytes || 0));
        total -= c.bytes;
      }
      if (peak <= available) return;
      const factor = Math.sqrt(available / peak);
      for (const c of chunks) {
        c.pw = Math.max(1, Math.floor(c.pw * factor));
        c.ph = Math.max(1, Math.floor(c.ph * factor));
        c.bytes = c.pw * c.ph * 4;
      }
    }

    function setPerfMode(value) {
      const next = value === "lite" ? LITE : NORMAL;
      if (next === mode) return;
      mode = next;
      if (mode === LITE) rings.length = 0;
      if (!model) return;
      pendingResize = true;
      if (last?.state.status !== "playing") return resize();
      // 재생 중에는 보이는 비트맵을 교체하지 않고 새 요청부터 예산을 줄인다.
      if (mode === LITE) {
        const ratio = Math.min(dpr, mode.dpr);
        for (const c of chunks) {
          c.pw = Math.min(c.pw, mode.width, Math.ceil(c.w * ratio));
          c.ph = Math.min(c.ph, Math.ceil(SH * ratio));
          c.bytes = c.pw * c.ph * 4;
        }
        fitTileBudget();
      }
      updateQueue();
    }

    function setScore(score, options = {}) {
      model = score;
      colorOf = options.colorOf;
      mode = options.perfMode === "lite" ? LITE : NORMAL;
      last = vis = null;
      rings = [];
      resize();
    }

    function resize() {
      const cw = container.clientWidth, ch = container.clientHeight;
      if (!model || !cw || !ch) return;
      pendingResize = false;
      gen++;
      clearBitmaps();
      W = cw;
      dpr = Math.min(mode.dpr, Math.max(1, root.devicePixelRatio || 1));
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
      const metrics = G.metrics(sp), half = metrics.head.w / 2;
      const headX = (h, e) => (h.rawBeat != null ? h.rawBeat : e.slotRaw) * ppb;
      const xOfTick = (_, e) => e.slotRaw * ppb;
      let prior = -Infinity, sigKey = model.meter + "/4";
      const slices = ms.map((M, idx) => {
        let ts = null;
        if (M.timeSig) {
          const key = M.timeSig.num + "/" + (M.timeSig.den || 4);
          if (idx > 0 && key !== sigKey) ts = { num: M.timeSig.num, den: M.timeSig.den || 4 };
          sigKey = key;
        }
        const tsW = ts ? G.timeSigWidth(ts.num, ts.den, sp) : 0;
        let first = Infinity, end = -Infinity, accidental = false, tieToNext = false;
        for (const v of M.voices) if (!v.hidden) {
          for (const e of v.events) for (const h of e.heads || []) {
            const x = headX(h, e);
            first = Math.min(first, x);
            if (e.offsetTick === 0 && h.accidental) accidental = true;
            if (h.tieToNext) tieToNext = true;
            end = Math.max(end, x);
          }
        }
        const pad = half + (0.55 + (accidental ? 1.3 : 0)) * sp + (ts ? tsW + 0.9 * sp : 0);
        const x = M.rawStart * ppb - pad;
        const squeezed = prior + half > x && Number.isFinite(first);
        let x0 = squeezed ? (prior + first) / 2 : x;
        if (squeezed && ts) x0 = Math.min(x0, Math.max(prior + half + 0.35 * sp, first - pad));
        prior = end;
        return { M, x0, x1: M.rawEnd * ppb, xOfTick, pad, squeezed, ts, tsW, first, end, tieToNext,
          pickup: idx === 0 && M.number === 0, indices: [], left: x0 - 3 * sp, right: M.rawEnd * ppb + 3.5 * sp };
      });

      // 조판 전에 필요한 박과 타건 위치만 수치로 구한다. 꾸밈음도 마디 여백에 포함한다.
      firstBeat = Infinity;
      notes = model.noteIndex.map(({ measure, voice, event, head, grace, rawBeat: beat }, i) => {
        const slice = slices[measure];
        const e = slice.M.voices.find(v => v.voice === voice).events[event];
        const h = grace < 0 ? e.heads[head] : e.graces[grace];
        const cx = beat * ppb, scale = grace < 0 ? 1 : metrics.graceScale;
        slice.indices.push(i);
        slice.left = Math.min(slice.left, cx - 4 * sp);
        slice.right = Math.max(slice.right, cx + 4 * sp);
        firstBeat = Math.min(firstBeat, beat);
        return { beat, cx, cy: G.yOfStep(h.step, yTop, sp), rx: half * 1.56 * scale,
          ry: sp * 0.78 * scale, rw: Math.max(1.6, sp * 0.16 * scale) };
      });
      if (!isFinite(firstBeat)) firstBeat = 0;

      // 다음 마디의 첫 머리까지 이어지는 붙임줄은 시작한 쪽에서만 그린다.
      for (let i = 1; i < slices.length; i++) {
        if (!slices[i - 1].tieToNext) continue;
        const next = slices[i];
        const edge = Number.isFinite(next.first) ? Math.max(next.x0, next.first) : next.x0;
        slices[i - 1].right = Math.max(slices[i - 1].right, edge + 3.5 * sp);
      }
      chunks = [];
      // 화면 너비 외에 양쪽 경계, 여백, 선행 1장에 쓸 픽셀을 나눠 둔다.
      const budgetWidth = mode.budget / (4 * Math.ceil(SH * dpr) * dpr);
      const maxW = Math.floor(Math.min(mode.width / dpr, Math.max(480, (budgetWidth - W) / 4)));
      for (let i = 0; i < slices.length;) {
        let end = i + 1, left = Math.floor(slices[i].left), right = Math.ceil(slices[i].right);
        while (end < slices.length && end - i < CHUNK_BARS) {
          const x0 = Math.min(left, Math.floor(slices[end].left));
          const x1 = Math.max(right, Math.ceil(slices[end].right));
          if (x1 - x0 > maxW) break;
          left = x0;
          right = x1;
          end++;
        }
        const line = slices.slice(i, end);
        const group = { line, nextSlices: slices.slice(end, end + 1), isLast: end === slices.length,
          lane, numY, headX, noteIndices: line.flatMap(s => s.indices) };
        // 긴 단일 마디는 같은 좌표계에서 나눈다. 경계 양쪽에 2px씩 더 그려 보간에 쓴다.
        const span = right - left;
        const count = span <= maxW ? 1 : Math.ceil(span / (maxW - 4));
        for (let k = 0; k < count; k++) {
          const a = left + Math.floor(span * k / count), b = left + Math.floor(span * (k + 1) / count);
          const x0 = k ? a - 2 : a, x1 = k + 1 < count ? b + 2 : b;
          const c = tile(group, x0, x1 - x0, chunks.length);
          c.noteIndices = group.noteIndices;
          if (count > 1) { c.clipLeft = a; c.clipRight = b; }
          chunks.push(c);
        }
        i = end;
      }

      let sig = { num: model.meter, den: 4 };
      meterKeys = ms.map(M => {
        sig = M.timeSig || sig;
        const key = sig.num + "/" + (sig.den || 4);
        if (!meters.has(key)) {
          const c = tile({ num: sig.num, den: sig.den || 4 }, 0, P);
          c.key = key;
          meters.set(key, c);
        }
        return key;
      });
      fitTileBudget();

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

      // 첫 요청 위치는 호출자가 넘긴 실제 시작 박을 따른다.
      if (last) paintFrame(last.b, last.outcomes, last.state);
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
      // 고해상도 화면에서는 물리 픽셀에 맞춰 옮긴다. 타일을 보간 없이 복사해 그리기 비용이 절반이 된다.
      // 1배 화면은 한 픽셀이 커서 움직임이 거칠어질 수 있으므로 원래 소수 위치를 쓴다.
      const exact = judgeX - view * ppb, shift = dpr >= 1.5 ? Math.round(exact * dpr) / dpr : exact;
      lastShift = shift;
      const scaleY = viewH < SH ? viewH / SH : 1;

      const mIdx = clamp(converter.measureAtRaw(model, view), 0, meterKeys.length - 1);
      const current = meters.get(meterKeys[mIdx]);
      const idle = state.status === "ready" || state.status === "paused";
      if (idle && painted && state.outcomesVersion != null && !rings.length &&
          painted.shift === shift && painted.version === state.outcomesVersion &&
          painted.spb === state.secPerBeat && current === meter) return;

      // 타일 범위가 바뀔 때만 대기열을 교체한다. 점프하면 이전 위치의 대기 요청은 사라진다.
      let lo = first;
      while (lo > 0 && chunks[lo - 1].x0 + chunks[lo - 1].w + shift >= P - 2) lo--;
      while (lo < chunks.length && chunks[lo].x0 + chunks[lo].w + shift < P - 2) lo++;
      let hi = lo;
      while (hi < chunks.length && chunks[hi].x0 + shift <= W + 2) hi++;
      if (first !== lo || limit !== hi || meter !== current) {
        first = lo;
        limit = hi;
        meter = current;
        updateQueue();
      }
      painted = idle && !rings.length && state.outcomesVersion != null
        ? { shift, version: state.outcomesVersion, spb: state.secPerBeat } : null;

      // 1. 종이 바탕 + 연속 오선
      ctx.setTransform(dpr, 0, 0, dpr * scaleY, 0, 0);
      ctx.fillStyle = "#fbf7ec";
      ctx.fillRect(0, 0, W, SH);
      drawStaffLines(P, W);

      // 2. 보이는 악보 청크 비트맵 복사 (단일 GPU 텍스처 블릿)
      for (let i = first; i < limit; i++) {
        const c = chunks[i];
        if (!c.bm) continue;
        if (c.clipLeft != null) {
          // 동일한 물리 픽셀 경계에서 자르므로 반투명 음표·붙임줄을 두 번 칠하지 않는다.
          const left = Math.round((shift + c.clipLeft) * dpr) / dpr;
          const right = Math.round((shift + c.clipRight) * dpr) / dpr;
          ctx.save();
          ctx.beginPath();
          ctx.rect(left, 0, right - left, SH);
          ctx.clip();
        }
        ctx.drawImage(c.bm, shift + c.x0, 0, c.w, SH);
        if (c.clipLeft != null) ctx.restore();
      }

      // 3. 보이는 음표 상태(판정선 링·맞힘/좋아요·놓침 X) 오버레이
      const win = Math.min(0.43, 0.235 / state.secPerBeat);
      const touchWin = Math.min(win, 0.12 / state.secPerBeat);
      const visMinX = P - 2 * sp, visMaxX = W + 2 * sp;
      for (let k = first; k < limit; k++) {
        const c = chunks[k];
        if (k > first && chunks[k - 1].group === c.group) continue;
        for (const i of c.noteIndices) {
          const n = notes[i], sx = shift + n.cx;
          if (sx < visMinX || sx > visMaxX) continue;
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
      }

      // 4. 판정선 왼쪽 옅은 종이 덮개
      ctx.fillStyle = "rgba(251,247,236,0.55)";
      ctx.fillRect(P, 0, Math.max(0, judgeX - P), SH);

      // 5. 왼쪽 고정 높은음자리표 + 현재 박자표
      ctx.fillStyle = "#fbf7ec";
      ctx.fillRect(0, 0, P, SH);
      drawStaffLines(0.5 * sp, P);
      if (meter?.bm) ctx.drawImage(meter.bm, 0, 0, P, SH);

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
      if (pendingResize && state.status !== "playing") resize();
      else paintFrame(b, outcomes, state);
    }

    function noteStruck(index, outcome) {
      if (mode === LITE || !notes || !notes[index] || reduced.matches || (outcome !== 1 && outcome !== 2)) return;
      rings.push({ y: notes[index].cy, t0: root.performance.now() });
      if (rings.length > 12) rings.shift();
    }

    function destroy() {
      gen++;
      clearBitmaps();
      strip.remove();
      strip.replaceChildren();
      model = last = vis = canvas = ctx = chunks = notes = meterKeys = colorOf = null;
      rings = [];
    }

    return { setScore, setPerfMode, resize, render, noteStruck, destroy, getShift: () => lastShift };
  }
  root.KalimbaScrollStaff = { mount };
})(window);
