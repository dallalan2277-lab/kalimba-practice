/*!
 * step3-fixed-renderer.js — 칼림바 정원 STEP 3 "고정 악보" 렌더러
 * 전역: window.KalimbaFixedStaff (클래식 스크립트 + IIFE, file:// 더블클릭 호환, import/export·CDN 없음)
 * 설계: interaction-blueprint.md 7.3·9.4·9.5·10절, 검수표 S3-01~S3-09·M-05.
 *
 * 하는 일
 *   - ScoreModel(KalimbaScoreConverter.build 결과)을 높은음자리표·박자표·마디선·끝세로줄이 있는 일반 악보로
 *     줄바꿈하고 쪽으로 나눠, 한 쪽씩 고정해서 보여 준다(움직이는 커서·판정선·다음 음 강조 없음).
 *   - 연주 중(따라가기 켬)에는 지금 쪽의 마지막 타격이 지난 뒤, 다음 쪽 첫 타격 전에 쪽을 넘긴다(turnBeatFor).
 *   - 손으로 넘기면 따라가기를 멈추고 `readMeasure`(보고 있는 쪽 첫 마디)를 기억한다. 재배치·재마운트 때
 *     이 값을 덮어쓰지 않는다.
 *   - 친 음만 조용히 상태 클래스(is-hit / is-good / is-miss)를 단다(outcomes 비교).
 *
 * DOM(컨테이너 = #scoreStage 안)
 *   .sheet3
 *     .pageWrap                       ← 악보 SVG(.sheetSvg, aria-hidden="true")만 들어간다
 *     .pagebar
 *       .pager[role=group][aria-label="쪽 넘기기"]  #prevPage · output#pageInfo[aria-live=polite] · #nextPage
 *       button#backNow.backNow[hidden]            "지금 연주 위치로"
 *       .aids[role=group][aria-label="악보 보조 기능"]
 *         button#optNum.aid[role=switch][aria-label="칼림바 숫자"]  · button#optGuide.aid[role=switch][aria-label="현재 마디 안내"]
 *   모양은 css/score-modes.css(W5)가 정한다(목업 .sheet3/.pageWrap/.pagebar/.pager/.backNow/.aid 규칙,
 *   675px 이하 `.pagebar{flex-wrap:wrap} .backNow{order:3;flex:1 1 100%}`). 이 파일은 CSS가 없어도 무너지지 않게
 *   특이도 0(:where)인 구조 규칙 몇 줄만 <style id="kalimba-fixed-staff-base">로 한 번 넣는다(W5 규칙이 항상 이김).
 *
 * 쪽 넘김 단축키(PageUp/PageDown)는 제어기(score-modes.js)가 받아 goPage(±1)를 부른다(설계서 8절). 여기서는
 * keydown을 듣지 않는다.
 */
(function (root) {
  "use strict";

  const SP_MIN = 6.5;          // 숫자 글자 13px 하한 때문에 이 아래로는 줄이지 않는다(9.4절)
  const SP_FLOOR = 6;          // 한 줄도 안 들어가는 낮은 화면(휴대폰 가로)만 여기까지
  const SP_STEP = 0.25;
  const SP_DENSE_MIN = 8;      // 숫자가 여러 단으로 쌓이는 곡(두 성부 등): 쪽당 2줄을 지키려고 오선이 이보다 작아지면 대신 쪽당 줄 수를 줄인다(오선 높이 32px 이상)
  const MAX_ROWS = 3;          // 한 쪽 최대 줄 수
  const LAST_STRETCH = 1.3;    // 곡 마지막 줄은 자연 폭의 1.3배까지만 늘린다
  const FADE_MS = 150;
  const OUT_CLASS = ["", "is-hit", "is-good", "is-miss"];
  const TURN_LOG_MAX = 400;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const r2 = v => Math.round(v * 100) / 100;
  const winBeats = spb => Math.min(0.43, 0.235 / spb);           // 엔진 windowInBeats()와 같은 식
  const perLineFor = w => (w >= 700 ? 4 : w >= 480 ? 3 : 2);      // ≥1000·700~999 → 4, 480~699 → 3, <480 → 2
  const space = (sp, d) => sp * (1.4 + 1.1 * Math.log2(1 + 4 * d)); // 16분 2.5sp, 8분 3.1, 4분 4.0, 2분 4.9, 온 5.9

  const BASE_CSS =
    ":where(.sheet3){position:absolute;inset:0;display:flex;flex-direction:column}" +
    ":where(.sheet3 .pageWrap){position:relative;flex:1 1 auto;min-height:0;overflow:hidden}" +
    ":where(.sheet3 .pageWrap>svg){position:absolute;left:0;top:0;display:block}" +
    ":where(.sheet3 .pagebar){display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 8px}" +
    ":where(.sheet3 .pager),:where(.sheet3 .aids){display:flex;align-items:center;gap:6px}" +
    ".sheet3 [hidden]{display:none!important}";

  function injectBase(doc) {
    if (!doc || !doc.head || doc.getElementById("kalimba-fixed-staff-base")) return;
    const s = doc.createElement("style");
    s.id = "kalimba-fixed-staff-base";
    s.textContent = BASE_CSS;
    doc.head.insertBefore(s, doc.head.firstChild);
  }

  /* ── 마디 정보(sp와 무관, 곡을 받을 때 한 번) ───────────────────── */
  function accColumns(heads) {
    const cols = [];
    for (const h of heads.slice().sort((a, b) => b.step - a.step)) {
      if (!h.accidental || h.tieFromPrev) continue;
      let c = 0;
      while (cols[c] && cols[c].some(s => Math.abs(s - h.step) < 6)) c++;
      (cols[c] = cols[c] || []).push(h.step);
    }
    return cols.length;
  }
  function prepMeasure(M, G) {
    const vis = M.voices.filter(V => !V.hidden);
    const ticks = new Map();
    const at = t => { let o = ticks.get(t); if (!o) { o = { t, acc: 0, gr: 0, gacc: 0, uni: false, nacc: false, dot: false }; ticks.set(t, o); } return o; };
    for (const V of vis) {
      for (const e of V.events) {
        const o = at(e.offsetTick);
        if (e.kind !== "note") continue;
        const heads = e.heads || [];
        o.acc = Math.max(o.acc, accColumns(heads));
        const gs = e.graces || [];
        o.gr = Math.max(o.gr, gs.length);
        o.gacc = Math.max(o.gacc, gs.filter(g => g.accidental).length);
        if (e.dots) o.dot = true;
        if (heads.some(h => h.alter && !h.tieFromPrev && h.sheetIndex != null)) o.nacc = true;
      }
    }
    if (vis.length === 2) {
      const v1 = new Map();
      for (const e of vis[0].events) if (e.kind === "note") v1.set(e.offsetTick, e);
      for (const e2 of vis[1].events) {
        const e1 = e2.kind === "note" && v1.get(e2.offsetTick);
        if (e1 && e2.heads.some(h2 => e1.heads.some(h1 => h1.step === h2.step))) at(e2.offsetTick).uni = true;
      }
    }
    const list = [...ticks.values()].sort((a, b) => a.t - b.t);
    return { M, list, len: M.lengthTicks, ext: G.measureExtents(M) };
  }

  // 한 sp에서 마디 자연 폭. pos(tick)는 slice x0 기준(늘림 배율을 곱함), pre는 늘리지 않는 앞머리(중간 박자표).
  function widthsAt(info, sp, G, numbers, withTs) {
    const numberStyle = G.numberStyle;
    const f = numberStyle.font, hw = G.metrics(sp).head.w;
    const pos = new Map();
    let x = 1.5 * sp;
    const L = info.list;
    for (let i = 0; i < L.length; i++) {
      const o = L[i];
      if (o.acc) x += o.acc * 1.0 * sp + (o.acc - 1) * 0.25 * sp;
      x += o.gr * (numbers ? Math.max(1.4 * sp, numberStyle.graceGap) : 1.4 * sp) + o.gacc * 0.8 * sp;
      pos.set(o.t, x);
      const nt = i + 1 < L.length ? L[i + 1].t : info.len;
      let adv = space(sp, Math.max(12, nt - o.t) / 48);
      if (o.uni) adv += 1.1 * hw;
      if (o.dot) adv = Math.max(adv, hw + 1.4 * sp);
      if (numbers && i + 1 < L.length) adv = Math.max(adv, f * 1.1 + (L[i + 1].nacc ? 0.4 * f : 0));
      x += adv;
    }
    const w = Math.max(x + 1.0 * sp, 5 * sp);
    const M = info.M;
    const pre = withTs && M.timeSig ? G.timeSigWidth(M.timeSig.num, M.timeSig.den || 4, sp) + 1.0 * sp : 0;
    return { pos, w, pre };
  }

  function mount(container, deps) {
    if (!container) throw new Error("[step3] mount: 컨테이너가 필요합니다");
    deps = deps || {};
    const G = deps.glyphs || root.KalimbaStaffGlyphs;
    const numberStyle = G?.numberStyle;
    const C = deps.converter || root.KalimbaScoreConverter;
    if (!G || typeof G.engrave !== "function") throw new Error("[step3] KalimbaStaffGlyphs가 없습니다");
    const doc = container.ownerDocument || root.document;
    injectBase(doc);

    /* ── DOM ── */
    const box = doc.createElement("div"); box.className = "sheet3";
    const pageWrap = doc.createElement("div"); pageWrap.className = "pageWrap";
    const bar = doc.createElement("div"); bar.className = "pagebar";
    bar.innerHTML =
      '<div class="pager" role="group" aria-label="쪽 넘기기">' +
        '<button type="button" id="prevPage" aria-label="이전 쪽">‹ <span class="lbl">이전 쪽</span></button>' +
        '<output id="pageInfo" aria-live="polite">1 / 1 쪽</output>' +
        '<button type="button" id="nextPage" aria-label="다음 쪽"><span class="lbl">다음 쪽</span> ›</button>' +
      '</div>' +
      '<button type="button" class="backNow" id="backNow" hidden>지금 연주 위치로</button>' +
      '<div class="aids" role="group" aria-label="악보 보조 기능">' +
        '<button type="button" class="aid" role="switch" id="optNum" aria-checked="true" aria-label="칼림바 숫자"><span class="lg">칼림바 </span>숫자<span class="switch"></span></button>' +
        '<button type="button" class="aid" role="switch" id="optGuide" aria-checked="false" aria-label="현재 마디 안내">현재 마디<span class="lg"> 안내</span><span class="switch"></span></button>' +
      '</div>';
    box.appendChild(pageWrap); box.appendChild(bar);
    container.appendChild(box);
    const q = s => bar.querySelector(s);
    const prevBtn = q("#prevPage"), nextBtn = q("#nextPage"), info = q("#pageInfo"), back = q("#backNow");
    const optNum = q("#optNum"), optGuide = q("#optGuide");

    /* ── 상태 ── */
    let model = null, colorOf = null;
    let numbers = true, measureGuide = false;
    let follow = true, readMeasure = null;
    let preps = [];                 // 마디별 prepMeasure
    let L = null;                   // 현재 배치(layout)
    let page = 0;
    let lastB = null, lastStatus = null, lastSpb = 0.5;
    let pendingRestore = false;
    let applied = null, forceApply = true, lastOutcomes = null;
    let lastAppliedVer, lastOutcomesVer, perfMode = "normal";
    let preparedPage = null, idleTask = null;
    let byIndex = new Map(), measRect = new Map(), guideLayer = null, lastGuideKey = "";
    let lastNotified = "";
    const turnLog = [];
    let destroyed = false, rafId = 0;

    const api = {
      onPageChange: null,
      onOptionsChange: null,
      setScore, setPerfMode, resize, render, noteStruck, setOptions, goPage, destroy,
      get page() { return pageInfoObj(); },
      get diag() { return diag(); },
      debug: {
        turnBeatFor: (p, spb) => turnBeatFor(p, spb == null ? lastSpb : spb),
        followPageFor: (b, status, spb) => followPageFor(b, status, spb == null ? lastSpb : spb),
        pageOfMeasure: m => pageOfMeasure(m),
        pageRaw: () => (L ? L.pageRaw.map(o => ({ lo: o.lo, hi: o.hi })) : []),
        firstMeasureOf: p => firstMeasureOf(p),
        relayout: () => relayout(true),
      },
    };

    /* ── 배치 계산 ── */
    function plan(sp, pw, ph, maxPer) {
      const cellH = numberStyle.cellH;
      const fs = Math.max(11, Math.min(14, 0.95 * sp));       // 마디 번호 글자(G.measureText 기본과 같음)
      const labelH = Math.max(1.1 * sp, 0.72 * fs - 0.1 * sp);      // 목업과 같은 1.1sp(아주 작은 sp에서만 조금 늘림). 마디 번호 잉크가 1~2px 위로 나올 수 있으나 그 자리(줄 왼쪽 끝) 위 줄에는 그림이 없다
      const clefW = 3.4 * sp;
      const m0 = model.measures[0];
      const firstTs = m0 && m0.timeSig ? G.timeSigWidth(m0.timeSig.num, m0.timeSig.den || 4, sp) + 0.9 * sp : 0;
      const avail = pw - 2.4 * sp;
      const nat = preps.map((P, i) => Object.assign({ M: P.M, P }, widthsAt(P, sp, G, numbers, i > 0)));
      const raw = [];
      let cur = [], curW = 0;
      for (const N of nat) {
        const head = clefW + (raw.length === 0 ? firstTs : 0);
        const counted = cur.filter(x => !x.M.pickup).length;
        if (cur.length && !N.M.pickup && (counted >= maxPer || head + curW + N.w + N.pre > avail)) { raw.push(cur); cur = []; curW = 0; }
        cur.push(N); curW += N.w + N.pre;
      }
      if (cur.length) raw.push(cur);
      const lines = raw.map((line, i) => {
        let up = 1.2, down = 1.2, stack = 1;
        for (const N of line) { up = Math.max(up, N.P.ext.up); down = Math.max(down, N.P.ext.down); stack = Math.max(stack, N.P.ext.stack || 1); }
        const hUp = up * sp + labelH;
        const below = numbers ? Math.max(2.2, down + 0.7) * sp + stack * cellH + 0.2 * sp : Math.max(1.6, down + 0.5) * sp;
        return { i, line, up, down, stack, hUp, below, h: hUp + 4 * sp + below + 0.4 * sp,
          head: clefW + (i === 0 ? firstTs : 0), first: i === 0, last: i === raw.length - 1 };
      });
      const pages = [];
      let pg = [], hh = 0.4 * sp;
      for (const R of lines) {
        if (pg.length && (pg.length >= MAX_ROWS || hh + R.h > ph)) { pages.push(pg); pg = []; hh = 0.4 * sp; }
        pg.push(R); hh += R.h;
      }
      if (pg.length) pages.push(pg);
      const fits = lines.every(R => R.h + 0.4 * sp <= ph);
      const two = fits && pages.slice(0, -1).every(p => p.length >= 2);
      return { sp, pw, ph, maxPer, clefW, firstTs, labelH, fs, cellH, lines, pages, fits, two };
    }

    function choosePlan(stageW, pw, ph) {
      const maxPer = perLineFor(stageW);
      const sp0 = clamp(stageW / 92, 7.5, 12);
      const tries = [];
      for (let s = sp0; s > SP_MIN + 1e-9; s -= SP_STEP) tries.push(s);
      tries.push(SP_MIN);
      let best = null, how = "best";
      // 다단 숫자 곡은 오선이 너무 작아지기 전에 멈추고, 그 크기에서 들어가는 배치(쪽당 줄 수가 적어도)를 쓴다
      const dense = preps.some(P => (P.ext.stack || 1) >= 2);
      const denseMin = dense ? Math.min(SP_DENSE_MIN, sp0) : 0;
      const fitting = [];
      for (const s of tries) {
        if (s < denseMin - 1e-9 && best) {
          // 쪽 수가 가장 적은 배치보다 한 쪽까지만 늘어나면 더 큰 오선을 고른다(남는 세로 자리를 악보 크기에 쓴다)
          const fewest = best.pages.length;
          best = fitting.find(pl => pl.pages.length <= fewest + 1) || best;
          how = "dense";
          break;
        }
        const pl = plan(s, pw, ph, maxPer);
        if (pl.two) { best = pl; how = "two"; break; }
        if (pl.fits) fitting.push(pl);
        if (pl.fits && (!best || pl.pages.length < best.pages.length)) best = pl;
      }
      if (!best) {
        how = "floor";
        for (let s = SP_MIN - SP_STEP; s >= SP_FLOOR - 1e-9; s -= SP_STEP) { best = plan(s, pw, ph, maxPer); if (best.fits) break; }
      }
      best.how = how; best.sp0 = sp0; best.stageW = stageW;
      return best;
    }

    function finishLayout(pl) {
      const n = model.measures.length;
      const measPage = new Int32Array(n).fill(-1);
      pl.pages.forEach((pg, p) => pg.forEach(R => R.line.forEach(N => { measPage[N.M.index] = p; })));
      // 안전: index가 배열 순서와 다를 경우를 대비해 위치로도 채운다
      model.measures.forEach((M, k) => { if (measPage[k] < 0 && M.index != null && measPage[M.index] >= 0) measPage[k] = measPage[M.index]; });
      const pageRaw = pl.pages.map(() => ({ lo: Infinity, hi: -Infinity }));
      const ni = model.noteIndex || [];
      for (const loc of ni) {
        if (!loc || !isFinite(loc.rawBeat)) continue;
        const p = measPage[loc.measure];
        if (p < 0) continue;
        const o = pageRaw[p];
        if (loc.rawBeat < o.lo) o.lo = loc.rawBeat;
        if (loc.rawBeat > o.hi) o.hi = loc.rawBeat;
      }
      pl.measPage = measPage;
      pl.pageRaw = pageRaw;
      return pl;
    }

    function relayout(force) {
      if (!model || destroyed) return false;
      const stageW = container.clientWidth, pw = pageWrap.clientWidth, ph = pageWrap.clientHeight;
      if (!force && L && L.pw === pw && L.ph === ph && L.stageW === stageW) return false;
      discardNext();
      if (!(stageW > 0 && pw > 0 && ph > 0)) {          // 아직 보이지 않음(display:none) → ResizeObserver가 다시 부른다
        L = null; pageWrap.replaceChildren(); byIndex = new Map();
        guideLayer = null; measRect.clear();
        updatePager();
        return false;
      }
      L = finishLayout(choosePlan(stageW, pw, ph));
      show(restoreTarget(), false);
      return true;
    }

    /* ── 쪽 계산 ── */
    const pageCount = () => (L ? L.pages.length : 0);
    function firstMeasureOf(p) {
      if (!L) return 0;
      const pg = L.pages[clamp(p, 0, L.pages.length - 1)];
      return pg[0].line[0].M.index;
    }
    function pageOfMeasure(mi) {
      if (!L) return 0;
      if (mi == null || !isFinite(mi)) return 0;
      const k = clamp(Math.round(mi), 0, model.measures.length - 1);
      const p = L.measPage[k];
      return p >= 0 ? p : 0;
    }
    function turnBeatFor(p, spb) {
      if (!L) return Infinity;
      const np = p + 1;
      if (np >= L.pages.length) return Infinity;
      if (!(spb > 0)) spb = lastSpb;
      const firstM = model.measures[firstMeasureOf(np)];
      const beats = firstM.beats || model.meter || 4;
      const lead = Math.min(Math.max(1, 0.8 / spb), 0.5 * beats);
      const win = winBeats(spb);
      const cur = L.pageRaw[p], nxt = L.pageRaw[np];
      const after = isFinite(cur.hi)
        ? cur.hi + Math.min(win, isFinite(nxt.lo) ? Math.max(0, (nxt.lo - cur.hi) / 2) : win)
        : -Infinity;
      return Math.max(firstM.rawStart - lead, after);
    }
    function followPageFor(b, status, spb) {
      if (!L || status === "ready" || b == null || !isFinite(b)) return 0;
      let p = 0;
      while (p + 1 < L.pages.length && b >= turnBeatFor(p, spb)) p++;
      return p;
    }
    function restoreTarget() {
      return follow ? followPageFor(lastB, lastStatus, lastSpb) : pageOfMeasure(readMeasure);
    }

    function pageInfoObj() {
      return { index: page, count: pageCount(), follow, readMeasure };
    }
    function notify() {
      const o = pageInfoObj(), key = o.index + "|" + o.count + "|" + o.follow + "|" + o.readMeasure;
      if (key === lastNotified) return;
      lastNotified = key;
      if (typeof api.onPageChange === "function") {
        try { api.onPageChange(o); } catch (err) { if (root.console) root.console.error("[step3] onPageChange", err); }
      }
    }
    function updatePager() {
      const n = pageCount();
      info.textContent = n ? (page + 1) + " / " + n + " 쪽" : "0 / 0 쪽";
      prevBtn.disabled = !n || page <= 0;
      nextBtn.disabled = !n || page >= n - 1;
    }

    /* ── 그리기 ── */
    function reduced() {
      try { return !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; }
    }

    function drawPage(p) {
      const sp = L.sp, pw = L.pw, ph = L.ph, rows = L.pages[p];
      const byIndex = new Map(), measRect = new Map();
      const used = rows.reduce((s, R) => s + R.h, 0);
      const needH = used + 0.4 * sp <= ph + 0.01 ? ph : used + 0.8 * sp;   // 한 줄도 안 들어가는 아주 낮은 무대만 viewBox로 줄여 보인다
      const svg = G.el("svg", {
        class: "sheetSvg", width: pw, height: ph, viewBox: "0 0 " + pw + " " + r2(needH),
        preserveAspectRatio: "xMidYMin meet", "aria-hidden": "true", focusable: "false",
        "data-page": p, "data-rows": rows.length, "data-sp": L.sp,
      });
      G.el("rect", { x: 0, y: 0, width: pw, height: r2(needH), rx: r2(Math.min(14, 1.2 * sp)), class: "paper", fill: "var(--paper, #fbf7ec)" }, svg);
      const guideLayer = G.el("g", { class: "guideLayer" }, svg);
      const gap = rows.length > 1 ? Math.min(2.5 * sp, Math.max(0, (ph - 0.4 * sp - used) / rows.length)) : 0;
      let top = 0.4 * sp + Math.min(gap / 2, sp);
      const nLines = L.lines.length;
      for (const R of rows) {
        const sys = G.el("g", { class: "sys", "data-sys": R.i, "data-first": R.line[0].M.index, "data-count": R.line.length }, svg);
        const yTop = top + R.hUp, yBot = yTop + 4 * sp;
        const laneY = yBot + Math.max(2.2, R.down + 0.7) * sp;
        top += R.h + gap;
        const x0 = 1.2 * sp, xEnd = pw - 1.2 * sp;
        const natW = R.line.reduce((s, N) => s + N.w, 0), preW = R.line.reduce((s, N) => s + N.pre, 0);
        let scale = (xEnd - x0 - R.head - preW) / natW;
        if (R.last) scale = Math.min(scale, LAST_STRETCH);
        const lineEnd = R.last ? x0 + R.head + preW + natW * scale : xEnd;
        R.stretch = scale;
        sys.setAttribute("data-stretch", r2(scale));
        G.staffLines(sys, { x: x0, y: yTop, width: lineEnd - x0, sp });
        G.clef(sys, { x: x0 + 0.5 * sp, y: yTop, sp });
        const m0 = R.line[0].M;
        if (R.first && m0.timeSig) G.timeSig(sys, { x: x0 + L.clefW, y: yTop, num: m0.timeSig.num, den: m0.timeSig.den || 4, sp });
        let x = x0 + R.head;
        const slices = [];
        const gy = yTop - R.up * sp + 0.15 * sp;
        const gBottom = numbers ? laneY + R.stack * L.cellH : yBot + R.down * sp + 0.2 * sp;
        for (const N of R.line) {
          const start = x;
          if (N.pre) G.timeSig(sys, { x: start + 0.5 * sp, y: yTop, num: N.M.timeSig.num, den: N.M.timeSig.den || 4, sp });
          const sx0 = start + N.pre, sx1 = sx0 + N.w * scale, pos = N.pos, len = N.M.lengthTicks || 1;
          const S = { M: N.M, x0: sx0, x1: sx1 };
          S.xOfTick = t => { const v = pos.get(t); return sx0 + (v != null ? v : 1.5 * sp + (t / len) * (N.w - 2.5 * sp)) * scale; };
          slices.push(S);
          measRect.set(N.M.index, { x: start, y: gy, w: sx1 - start, h: gBottom - gy });
          G.barline(sys, { x: sx1, y: yTop, sp, kind: N.M.final ? "final" : "single", align: "right" });
          x = sx1;
        }
        const lab = yTop - R.up * sp - 0.15 * sp;
        if (m0.number > 0) G.measureText(sys, { x: x0 + 0.2 * sp, y: lab, text: String(m0.number), sp });
        if (R.first && model.swing) {
          G.measureText(sys, { x: x0 + R.head, y: lab, text: "스윙 ♪♪ 길게·짧게", sp, cls: "swing" });
        }
        G.engrave(sys, slices, {
          sp, yTop, numbers, numberStyle, numberLaneY: laneY, colorOf: colorOf || undefined, byIndex,
          splitTies: { open: R.i < nLines - 1, close: R.i > 0 },
        });
      }
      return { page: p, layout: L, svg, byIndex, measRect, guideLayer };
    }

    function discardNext() {
      preparedPage = null;
      if (!idleTask) return;
      if (idleTask.idle) root.cancelIdleCallback(idleTask.id);
      else root.clearTimeout(idleTask.id);
      idleTask = null;
    }

    function prepareNext() {
      if (destroyed || !L || page + 1 >= L.pages.length) return;
      const next = page + 1, layout = L;
      const idle = typeof root.requestIdleCallback === "function" && typeof root.cancelIdleCallback === "function";
      const task = idleTask = { idle, id: null };
      const prepare = () => {
        if (idleTask !== task) return;
        idleTask = null;
        if (!destroyed && layout === L && page + 1 === next) preparedPage = drawPage(next);
      };
      task.id = idle ? root.requestIdleCallback(prepare) : root.setTimeout(prepare, 40);
    }

    function show(p, fade) {
      if (!L) { updatePager(); notify(); return; }
      page = clamp(p | 0, 0, L.pages.length - 1);
      const ready = preparedPage && preparedPage.page === page && preparedPage.layout === L ? preparedPage : null;
      discardNext();
      const view = ready || drawPage(page);
      const svg = view.svg;
      byIndex = view.byIndex; measRect = view.measRect; guideLayer = view.guideLayer;
      lastGuideKey = "";
      pageWrap.replaceChildren(svg);
      if (fade && perfMode !== "lite" && !reduced() && typeof svg.animate === "function") {
        try { svg.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: FADE_MS, easing: "ease-out" }); } catch (e) { /* 없음 */ }
      }
      updatePager();
      forceApply = true;
      if (lastOutcomes) applyOutcomes(lastOutcomes, true);
      drawGuide(lastB, lastStatus);
      prepareNext();
      notify();
    }

    /* ── 따라가기 ── */
    // 따라가기를 바꾼다. 복귀 버튼 줄이 생기거나 없어져 악보 칸 크기가 바뀌면 그 자리에서 다시 배치하고 true.
    function setFollow(f) {
      follow = !!f;
      if (follow) readMeasure = null;
      if (back.hidden === follow) return false;
      back.hidden = follow;
      if (L && (pageWrap.clientHeight !== L.ph || pageWrap.clientWidth !== L.pw)) { relayout(true); return true; }
      return false;
    }
    function manual(p) {
      if (!L) return;
      p = clamp(Math.round(p), 0, L.pages.length - 1);
      readMeasure = firstMeasureOf(p);
      follow = false;
      if (back.hidden) {
        back.hidden = false;
        if (pageWrap.clientHeight !== L.ph || pageWrap.clientWidth !== L.pw) { relayout(true); return; }  // readMeasure가 든 쪽
      }
      show(p, true);
    }
    function backToFollow(focus) {
      if (setFollow(true)) { if (focus) prevBtn.focus(); notify(); return; }
      show(followPageFor(lastB, lastStatus, lastSpb), true);
      if (focus) { try { prevBtn.focus(); } catch (e) { /* 없음 */ } }
    }

    /* ── 판정 상태 반영 ── */
    function setCls(g, o) {
      g.classList.remove("is-hit", "is-good", "is-miss");
      if (o > 0 && o < 4) g.classList.add(OUT_CLASS[o]);
    }
    function applyOutcomes(out, fresh = false) {
      if (!out) return;
      const n = out.length;
      if (!applied || applied.length !== n) { applied = new Uint8Array(n); forceApply = true; }
      // 다른 쪽의 값은 그 쪽을 표시할 때 판정 배열에서 다시 읽는다.
      for (const [i, g] of byIndex) {
        if (i >= n) continue;
        const o = out[i];
        if (!forceApply && o === applied[i]) continue;
        applied[i] = o;
        if (!fresh || o) setCls(g, o);  // 새 SVG에는 아직 판정 클래스가 없다.
      }
      forceApply = false;
      lastAppliedVer = lastOutcomesVer;
    }
    function drawGuide(b, status) {
      if (!guideLayer || !L) return;
      let mi = -1;
      if (measureGuide && status && status !== "ready" && b != null && isFinite(b) && C && typeof C.measureAtRaw === "function") {
        mi = C.measureAtRaw(model, b);
      }
      const key = page + ":" + mi;
      if (key === lastGuideKey) return;
      lastGuideKey = key;
      guideLayer.replaceChildren();
      if (mi < 0 || L.measPage[mi] !== page) return;
      const r = measRect.get(model.measures[mi].index);
      if (!r) return;
      G.el("rect", { x: r2(r.x), y: r2(r.y), width: r2(r.w), height: r2(r.h), rx: r2(Math.min(6, 0.6 * L.sp)),
        class: "measGuide", fill: "var(--guide-tint, rgb(137 244 220 / .22))", "data-m": mi }, guideLayer);
    }

    /* ── 공개 메서드 ── */
    function setPerfMode(mode) { perfMode = mode === "lite" ? "lite" : "normal"; }

    function setScore(m, o) {
      discardNext();
      o = o || {};
      setPerfMode(o.perfMode);
      model = m || null;
      colorOf = typeof o.colorOf === "function" ? o.colorOf : null;
      if (o.options) {
        if (o.options.numbers != null) numbers = !!o.options.numbers;
        if (o.options.measureGuide != null) measureGuide = !!o.options.measureGuide;
      }
      const st = o.initialState || {};
      follow = st.follow !== false;
      readMeasure = !follow && st.readMeasure != null && isFinite(st.readMeasure) ? +st.readMeasure : null;
      if (follow) readMeasure = null;
      back.hidden = follow;
      optNum.setAttribute("aria-checked", String(numbers));
      optGuide.setAttribute("aria-checked", String(measureGuide));
      applied = null; forceApply = true; lastOutcomes = null;
      lastAppliedVer = lastOutcomesVer = undefined;
      guideLayer = null; measRect.clear();
      lastStatus = null; pendingRestore = true; page = 0; lastNotified = "";
      turnLog.length = 0;
      L = null;
      preps = model && model.measures ? model.measures.map(M => prepMeasure(M, G)) : [];
      if (!model || !preps.length) { pageWrap.replaceChildren(); byIndex = new Map(); updatePager(); notify(); return; }
      if (!relayout(true)) notify();
    }

    function resize() { if (model) relayout(false); }

    function render(b, outcomes, st) {
      if (destroyed) return;
      st = st || {};
      const status = st.status || "ready";
      if (st.secPerBeat > 0) lastSpb = st.secPerBeat;
      const spb = lastSpb;
      lastB = b;
      if (outcomes) { lastOutcomes = outcomes; lastOutcomesVer = st.outcomesVersion; }
      const prev = lastStatus;
      lastStatus = status;
      if (!L) return;
      if (pendingRestore) {
        pendingRestore = false;
        if (follow) { const t = followPageFor(b, status, spb); if (t !== page) show(t, false); }
      } else if (prev !== null && prev !== status && (status === "playing" || status === "ready")) {
        // 다시 시작(일시정지·준비 → 연주) 또는 처음부터(→ 준비): 따라가기로 돌아간다
        if (setFollow(true)) notify();
        else { const t = followPageFor(b, status, spb); if (t !== page) show(t, false); else notify(); }
      } else if (status === "playing" && follow) {
        let targetPage = page;
        while (targetPage + 1 < L.pages.length) {
          const tb = turnBeatFor(targetPage, spb);
          if (!(b >= tb)) break;
          const from = targetPage, cur = L.pageRaw[from], nxt = L.pageRaw[from + 1];
          turnLog.push({ b, from, to: from + 1, curHi: cur.hi, nxtLo: nxt.lo, turnBeat: tb });
          if (turnLog.length > TURN_LOG_MAX) turnLog.shift();
          targetPage++;
        }
        if (targetPage !== page) show(targetPage, true);
      }
      if (outcomes && (forceApply || st.outcomesVersion == null || st.outcomesVersion !== lastAppliedVer)) applyOutcomes(outcomes);
      drawGuide(b, status);
    }

    function noteStruck(i, outcome) {
      if (i == null) return;
      const g = byIndex.get(i);
      if (g) setCls(g, outcome);
      if (applied && i < applied.length) applied[i] = outcome;
    }

    function setOptions(o) {
      discardNext();
      o = o || {};
      const nNum = o.numbers != null ? !!o.numbers : numbers;
      const nGuide = o.measureGuide != null ? !!o.measureGuide : measureGuide;
      optNum.setAttribute("aria-checked", String(nNum));
      optGuide.setAttribute("aria-checked", String(nGuide));
      const numChanged = nNum !== numbers;
      numbers = nNum;
      if (nGuide !== measureGuide) { measureGuide = nGuide; lastGuideKey = ""; drawGuide(lastB, lastStatus); }
      if (numChanged && model) relayout(true);        // 줄 높이가 바뀌어 쪽 배치를 다시 계산(쪽은 follow/readMeasure로 복원)
      else prepareNext();
    }

    function goPage(arg) {
      if (!L) return pageInfoObj();
      if (typeof arg === "number" && isFinite(arg)) manual(page + Math.round(arg));
      else if (arg && arg.follow) backToFollow(false);
      else if (arg && arg.page != null && isFinite(arg.page)) manual(+arg.page);
      return pageInfoObj();
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      discardNext();
      guideLayer = null; applied = lastOutcomes = null;
      if (ro) { try { ro.disconnect(); } catch (e) { /* 없음 */ } }
      if (rafId && root.cancelAnimationFrame) root.cancelAnimationFrame(rafId);
      if (box.parentNode) box.parentNode.removeChild(box);
      byIndex = new Map(); measRect = new Map(); L = null; model = null; preps = [];
      api.onPageChange = null; api.onOptionsChange = null;
    }

    function diag() {
      if (!L) return { ready: false, rows: [], pages: 0 };
      return {
        ready: true, sp: L.sp, sp0: L.sp0, how: L.how, stageW: L.stageW, pw: L.pw, ph: L.ph, maxPer: L.maxPer,
        rows: L.pages.map(p => p.length),
        pages: L.pages.length,
        lines: L.lines.map(R => ({ first: R.line[0].M.index, n: R.line.length, h: r2(R.h), stretch: R.stretch == null ? null : r2(R.stretch), last: R.last, up: r2(R.up), down: r2(R.down), stack: R.stack })),
        page, follow, readMeasure, numbers, measureGuide,
        turns: turnLog.slice(),
      };
    }

    /* ── 이벤트 ── */
    prevBtn.addEventListener("click", () => manual(page - 1));
    nextBtn.addEventListener("click", () => manual(page + 1));
    back.addEventListener("click", () => backToFollow(true));
    function optionClick(which) {
      const next = which === "numbers" ? { numbers: !numbers } : { measureGuide: !measureGuide };
      setOptions(next);
      if (typeof api.onOptionsChange === "function") {
        try { api.onOptionsChange({ numbers, measureGuide }); } catch (err) { if (root.console) root.console.error("[step3] onOptionsChange", err); }
      }
    }
    optNum.addEventListener("click", () => optionClick("numbers"));
    optGuide.addEventListener("click", () => optionClick("guide"));

    // 창 크기·회전·QR 고정(--side)·복귀 버튼 줄 변화 → 다시 배치(같은 크기면 아무것도 안 함)
    let ro = null;
    if (typeof root.ResizeObserver === "function") {
      ro = new root.ResizeObserver(() => {
        if (destroyed || rafId) return;
        const raf = root.requestAnimationFrame || (fn => root.setTimeout(fn, 16));
        rafId = raf(() => { rafId = 0; if (!destroyed) resize(); });
      });
      ro.observe(container);
      ro.observe(pageWrap);
    }

    return api;
  }

  const api = { VERSION: 1, mount, SP_MIN, SP_FLOOR, MAX_ROWS, LAST_STRETCH };
  root.KalimbaFixedStaff = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
