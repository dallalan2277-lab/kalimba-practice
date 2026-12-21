/* 칼림바 정원 STEP 1·2·3 모드 제어기 (window.KalimbaScoreModes)
   - index.html이 아는 유일한 객체. 엔진과는 init()에서 받은 콜백으로만 대화한다.
   - 네 모듈(변환기·글리프·STEP 2·STEP 3) 중 하나라도 없으면 disabled: STEP 1만 쓰고 UI를 넣지 않는다.
   - 클래식 스크립트(IIFE). type="module"·defer·fetch·외부 주소를 쓰지 않는다(file:// 더블클릭 호환). */
(function (root) {
  "use strict";
  const doc = root.document;
  const STEP_KEY = "kalimba_step_v1", OPT_KEY = "kalimba_step3_v1";
  const NAMES = { 1: "떨어지는 노트", 2: "흐르는 악보", 3: "고정 악보" };
  const SHORT = { 1: "노트", 2: "흐르는 악보", 3: "악보" };
  const DESC = { 1: "리듬 익히기", 2: "오선과 숫자 함께 읽기", 3: "미리 읽고 혼자 연주" };
  const TIPS = {
    2: "음표가 <strong>빛나는 세로선</strong>에 닿을 때 아래 숫자의 건반을 눌러요.",
    3: "악보를 <strong>미리 읽고</strong> 반주에 맞춰 연주해요. 쪽은 저절로 넘어가요."
  };
  const BLOCKED = "이 곡은 아직 악보로 볼 수 없어요";
  const particle = n => (n === 3 ? "으로" : "로"); // 일·이 → 로, 삼 → 으로
  const valid = n => n === 1 || n === 2 || n === 3;

  let E = {}, started = false, disabled = false;
  let pref = 1;                 // 저장된 기본 STEP(곡 목록·연주 화면이 함께 씀)
  let step = 1;                 // 지금 보여 주는 STEP(자유 연주·변환 실패면 1)
  let home = true, free = false, blocked = false;
  let chart = null, model = null, songKey = "";
  let renderer = null;
  let perfMode = "normal";
  let options = { numbers: true, measureGuide: false };
  const pageState = new Map(); // 곡|단계 → { follow, readMeasure } (STEP 3 쪽 복원)
  let lastStatus = null, lastSize = "", resizeTask = 0;
  let stage = null, barGroup = null, switchGroup = null;
  let layoutSwitch = null, lastSwitchSig = null;

  function readStore(k) { try { return root.localStorage.getItem(k); } catch (e) { return null; } }
  function writeStore(k, v) { try { root.localStorage.setItem(k, v); } catch (e) { /* 사생활 보호 모드: 메모리 값만 씀 */ } }

  /* ── 시작 ── */
  function init(engine) {
    if (started) return;
    started = true;
    E = engine || {};
    setPerfMode(typeof E.getPerfMode === "function" ? E.getPerfMode() : "normal");
    const ok = root.KalimbaScoreConverter && root.KalimbaScoreConverter.build &&
      root.KalimbaStaffGlyphs && root.KalimbaStaffGlyphs.engrave &&
      root.KalimbaScrollStaff && root.KalimbaScrollStaff.mount &&
      root.KalimbaFixedStaff && root.KalimbaFixedStaff.mount;
    const runway = doc.querySelector(".runway");
    if (!ok || !runway) {
      console.warn("[score-modes] 모듈이 빠져 STEP 1만 씁니다");
      disabled = true;
      return;
    }
    const saved = Number(readStore(STEP_KEY));
    if (valid(saved)) pref = saved;
    try {
      const o = JSON.parse(readStore(OPT_KEY) || "null");
      if (o && typeof o === "object") {
        if (typeof o.numbers === "boolean") options.numbers = o.numbers;
        if (typeof o.measureGuide === "boolean") options.measureGuide = o.measureGuide;
      }
    } catch (e) { /* 깨진 값은 기본값으로 */ }
    step = pref;
    buildDom(runway);
    doc.addEventListener("keydown", onKey);
    if (typeof root.ResizeObserver === "function") {
      const observer = new root.ResizeObserver(schedule);
      observer.observe(stage);
      // STEP 1에서는 scoreStage가 숨겨져 있어 바깥 무대의 크기도 관찰한다.
      const outer = doc.querySelector(".stage");
      if (outer) observer.observe(outer);
    }
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(() => placeSwitch(true), () => {});   // 글꼴이 늦게 와 폭이 바뀌는 경우
    sync();
  }

  function buildDom(runway) {
    // 곡 목록: '.browse' 바로 앞에 '악보 보기'
    const browse = doc.querySelector("#hall .browse");
    if (browse) {
      const bar = doc.createElement("div");
      bar.id = "stepBar";
      bar.innerHTML = '<div class="head"><strong id="stepBarLabel">악보 보기</strong>' +
        "<span>고른 방식으로 모든 곡이 열려요. 연주 중에도 바꿀 수 있어요.</span></div>";
      barGroup = doc.createElement("div");
      barGroup.setAttribute("role", "radiogroup");
      barGroup.setAttribute("aria-labelledby", "stepBarLabel");
      addRadios(barGroup, "bar");
      bar.appendChild(barGroup);
      browse.parentNode.insertBefore(bar, browse);
    }
    // 연주 화면: '.layoutSwitch' 뒤에 STEP 전환(두 묶음을 한 줄로 감쌈)
    layoutSwitch = doc.querySelector("section.song .layoutSwitch");
    if (layoutSwitch) {
      const row = doc.createElement("div");
      row.className = "switchRow";
      layoutSwitch.parentNode.insertBefore(row, layoutSwitch);
      row.appendChild(layoutSwitch);
      switchGroup = doc.createElement("div");
      switchGroup.className = "layoutSwitch";
      switchGroup.id = "stepSwitch";
      switchGroup.setAttribute("role", "radiogroup");
      switchGroup.setAttribute("aria-label", "악보 보기");
      switchGroup.innerHTML = '<span class="lbl" aria-hidden="true">STEP</span>';
      addRadios(switchGroup, "switch");
      row.appendChild(switchGroup);
    }
    // 악보 무대: .runway 안 #tutorial 앞. aria-hidden은 달지 않는다(안의 SVG에만 렌더러가 단다)
    stage = doc.createElement("div");
    stage.id = "scoreStage";
    const tutorial = doc.getElementById("tutorial");
    if (tutorial && tutorial.parentNode === runway) runway.insertBefore(stage, tutorial);
    else runway.appendChild(stage);
  }

  function addRadios(group, kind) {
    for (const n of [1, 2, 3]) {
      const b = doc.createElement("button");
      b.type = "button";
      b.setAttribute("role", "radio");
      b.dataset.step = n;
      if (kind === "bar") {
        b.innerHTML = '<span class="k">STEP ' + n + '</span><span class="t">' + NAMES[n] +
          '</span><span class="d">' + DESC[n] + "</span>";
      } else {
        b.innerHTML = '<span class="full">' + SHORT[n] + '</span><span class="short"><b>' + n + "</b></span>";
        b.setAttribute("aria-label", "STEP " + n + " " + NAMES[n]);
        b.title = "STEP " + n + " " + NAMES[n];
      }
      b.addEventListener("click", () => pick(n, kind));
      b.addEventListener("keydown", e => arrow(e, n, kind));
      group.appendChild(b);
    }
  }

  /* ── 버튼 상태 맞추기 ── */
  function sync() {
    if (barGroup) for (const b of barGroup.querySelectorAll("[role=radio]")) {
      const on = +b.dataset.step === pref;
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
    }
    if (switchGroup) for (const b of switchGroup.querySelectorAll("[role=radio]")) {
      const n = +b.dataset.step, on = n === step, off = blocked && n !== 1;
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
      if (off) { b.setAttribute("aria-disabled", "true"); b.title = BLOCKED; }
      else { b.removeAttribute("aria-disabled"); b.title = "STEP " + n + " " + NAMES[n]; }
    }
  }

  function applyClasses() {
    lastSwitchSig = null;  // 경로·STEP 변경 뒤 엔진이 배치를 마치면 다시 잰다.
    const cl = doc.body.classList;
    cl.remove("step1", "step2", "step3");
    cl.add("step" + step);
    cl.toggle("score", step !== 1 && !home);
  }

  /* ── 고르기 ── */
  function pick(n, kind) {
    if (disabled) return;
    if (kind === "bar") {
      if (n === pref) return;
      pref = n;
      writeStore(STEP_KEY, String(n));
      if (home) { step = n; applyClasses(); }
      sync();
      return;
    }
    if (blocked && n !== 1) { hint(BLOCKED + ". 떨어지는 노트로 연습해요.", 2200); return; }
    switchTo(n);
  }

  function arrow(e, n, kind) {
    const k = e.key;
    if (!["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home", "End"].includes(k)) return;
    e.preventDefault();
    const usable = [1, 2, 3].filter(s => kind === "bar" || !blocked || s === 1);
    let i = usable.indexOf(n);
    if (i < 0) i = 0;
    const len = usable.length;
    const target = k === "Home" ? usable[0] : k === "End" ? usable[len - 1] :
      usable[(i + (k === "ArrowRight" || k === "ArrowDown" ? 1 : len - 1)) % len];
    pick(target, kind);
    const group = kind === "bar" ? barGroup : switchGroup;
    const btn = group && group.querySelector('[data-step="' + target + '"]');
    if (btn) btn.focus();
  }

  // 연주 화면에서 STEP 바꾸기: 멈춤 → 렌더러 정리 → 몸 클래스 → layout → 새 렌더러 → 저장·주소·QR → 안내
  function switchTo(n) {
    if (n === step || home) return;
    if (status() === "playing" && E.pause) E.pause();
    dropRenderer();
    pref = step = n;
    writeStore(STEP_KEY, String(n));
    applyClasses();
    if (E.layout) E.layout();          // 확대 배치(wantExpanded) 전환과 measure() → draw()
    if (E.relength) E.relength();      // 건반 판 높이가 바뀌므로 .low/.tiny/.mini 다시 계산
    mountRenderer();
    sync();
    commitHash();
    if (E.refreshAddress) E.refreshAddress();   // replaceState는 hashchange를 안 일으키므로 QR을 직접 갱신
    if (blocked) { hint(BLOCKED + ".", 2200); return; }
    const st = status();
    hint("STEP " + n + particle(n) + " 바꿨어요. " +
      (st === "paused" ? "이어서 연주를 눌러요." : st === "done" ? "다시 연주를 눌러요." : "연주 시작을 눌러요."), 2200);
  }

  /* ── 렌더러 수명 ── */
  const colorOf = (n, alter) => (E.color ? E.color(n, alter) : "#89f4dc");

  function setPerfMode(mode) {
    perfMode = mode === "lite" ? "lite" : "normal";
    if (renderer && typeof renderer.setPerfMode === "function") renderer.setPerfMode(perfMode);
  }

  function mountRenderer() {
    if (renderer || step === 1 || !model || !stage || home) return;
    const deps = { glyphs: root.KalimbaStaffGlyphs, converter: root.KalimbaScoreConverter };
    try {
      if (step === 2) {
        renderer = root.KalimbaScrollStaff.mount(stage, deps);
        renderer.setScore(model, { chart, colorOf, perfMode });
      } else {
        const r = renderer = root.KalimbaFixedStaff.mount(stage, deps);
        const key = songKey;
        r.onPageChange = info => {
          if (renderer === r && info) pageState.set(key, { follow: info.follow !== false, readMeasure: info.readMeasure == null ? null : info.readMeasure });
        };
        r.onOptionsChange = o => {
          options = { numbers: !!o.numbers, measureGuide: !!o.measureGuide };
          writeStore(OPT_KEY, JSON.stringify(options));
        };
        r.setScore(model, {
          chart, colorOf, perfMode,
          options: { numbers: options.numbers, measureGuide: options.measureGuide },
          initialState: pageState.get(key) || { follow: true, readMeasure: null }
        });
      }
      lastSize = sizeKey();
      if (E.draw) E.draw();             // draw(current()) → H10 → render(b, outcomes, state)
    } catch (err) {
      console.warn("[score-modes] 악보를 그리지 못해 이 곡은 STEP 1로 보여 줍니다", err);
      block();
    }
  }

  function dropRenderer() {
    if (!renderer) return;
    const r = renderer;
    renderer = null;
    try { r.destroy(); } catch (e) { /* 이미 정리됨 */ }
  }

  // 변환·그리기에 실패한 곡: 그 곡에서만 STEP 1. 저장값은 그대로 둔다.
  function block() {
    blocked = true;
    model = null;
    dropRenderer();
    const was = step;
    step = 1;
    applyClasses();
    sync();
    if (was !== 1) {
      if (E.layout) E.layout();
      if (E.relength) E.relength();
    }
  }

  /* ── 주소 ── */
  function hashSuffix() { return !disabled && !home && !free && step !== 1 ? "&step=" + step : ""; }
  // 주소창에서는 step 값만 고친다(나머지 song·part는 앱이 쓴 그대로 둔다 → STEP 1 주소는 예전과 같다)
  function commitHash() {
    if (home) return;
    const p = new URLSearchParams(root.location.hash.slice(1));
    const want = hashSuffix() ? String(step) : null;
    if (p.getAll("step").length === (want ? 1 : 0) && p.get("step") === want) return;
    if (want) p.set("step", want); else p.delete("step");
    try { root.history.replaceState(root.history.state, "", "#" + p.toString()); } catch (e) { /* 막힌 환경 */ }
  }

  /* ── index.html 훅 ── */
  function applyRoute(o) {
    if (disabled) return;
    o = o || {};
    dropRenderer();
    model = null;
    blocked = false;
    lastStatus = null;
    home = !!o.home;
    free = !home && !!o.free;
    const p = Number(o.stepParam);
    if (!home && !free && o.stepParam != null && valid(p) && p !== pref) {
      pref = p;                         // 주소의 &step=도 같은 저장 키 하나로 기억한다
      writeStore(STEP_KEY, String(p));
    }
    step = free ? 1 : pref;
    applyClasses();
    sync();
  }

  function commitRoute() {
    if (disabled || home) return;
    commitHash();
  }

  function loadSong(c, sheet, allNotes) {
    if (disabled) return;
    dropRenderer();
    chart = c || null;
    model = null;
    blocked = false;
    lastStatus = null;
    songKey = (c && c.slug || "") + "|" + (c && c.partCode || "");
    pageState.set(songKey, { follow: true, readMeasure: null });
    placeSwitch(true);
    if (!c || c.slug === "free" || !sheet || !sheet.length) { sync(); return; }
    try {
      model = root.KalimbaScoreConverter.build(c, sheet, { allNotes });
    } catch (err) {
      console.warn("[score-modes] '" + (c.title || c.slug) + "' 악보 변환 실패 — 이 곡은 STEP 1로 보여 줍니다", err);
      block();
      return;
    }
    sync();
    if (step !== 1) mountRenderer();
  }

  function draw(b, outcomes, st, guide, secPerBeat, ts, outcomesVersion) {
    if (disabled) return;
    if (st !== lastStatus) {
      // 처음부터(R)·다시 연주 → 준비: 쪽 상태를 처음으로. 일시정지 뒤 다시 시작 → 따라가기로
      if (st === "ready" && lastStatus !== null) pageState.set(songKey, { follow: true, readMeasure: null });
      else if (st === "playing" && lastStatus === "paused") pageState.set(songKey, { follow: true, readMeasure: null });
      lastStatus = st;
    }
    if (renderer) renderer.render(b, outcomes, { status: st, guide: !!guide, secPerBeat, ts, outcomesVersion });
  }

  // 엔진의 reset()(R·다시 연주·곡 반복) 끝에서 부른다. 준비 → 준비처럼 상태가 그대로여도
  // STEP 3 쪽을 첫 쪽·자동 따라가기로 돌린다. 화면 크기 변화 같은 일반 갱신과 구분되는 명시적 초기화다.
  function restart() {
    if (disabled || home) return;
    pageState.set(songKey, { follow: true, readMeasure: null });
    if (renderer && step === 3 && typeof renderer.goPage === "function") {
      try { renderer.goPage({ follow: true }); } catch (e) { /* 렌더러 정리 중 */ }
    }
  }

  function noteStruck(j, outcome) {
    if (renderer) renderer.noteStruck(j, outcome);
  }

  function sizeKey() { return stage ? stage.clientWidth + "x" + stage.clientHeight : ""; }

  // STEP 1에서 STEP 전환이 건반 배치 옆에 못 들어가 둘째 줄로 내려가면 줄 흐름에서 빼서 띄운다(.switchRow.float, CSS 참고).
  // 그래야 제목 줄 높이와 낙하 칸이 고치기 전과 같다(R-01·R-02). 같은 작업 안에서 재고 바로 정하므로 깜박임이 없다.
  // 옆에 들어가도 줄 흐름에 넣으면 제목 칸 폭이 넓어져 제목이 가운데로 옮겨 가는 배치가 있어, STEP 1에서는 늘 띄운다:
  // 들어가면 건반 배치 오른쪽(beside), 안 들어가거나 기록 칸과 겹치면 아래(.float만).
  function placeSwitch(force = false) {
    const row = switchGroup && switchGroup.parentNode;
    if (!row || !row.classList || !row.classList.contains("switchRow")) return;
    const ls = layoutSwitch, cl = doc.body.classList;
    const active = !disabled && !home && !free && step === 1;
    const flags = +cl.contains("expanded") | cl.contains("clock") << 1 | cl.contains("allKeys") << 2 |
      cl.contains("pinned") << 3 | cl.contains("real") << 4;
    const width = active ? ls.offsetWidth : 0;
    const prev = lastSwitchSig;
    if (!force && prev && prev.w === root.innerWidth && prev.h === root.innerHeight &&
        prev.step === step && prev.home === home && prev.free === free && prev.blocked === blocked &&
        prev.songKey === songKey && prev.flags === flags && prev.width === width) return;
    lastSwitchSig = { w: root.innerWidth, h: root.innerHeight, step, home, free, blocked, songKey, flags, width };
    row.classList.remove("float", "beside");
    if (!active || !switchGroup.offsetParent || !ls.offsetParent) return;
    const a = ls.getBoundingClientRect(), b = switchGroup.getBoundingClientRect();
    const wrapped = b.top >= a.bottom - 1;
    row.classList.add("float");
    if (wrapped) return;
    row.classList.add("beside");
    const s = switchGroup.getBoundingClientRect(), stats = doc.querySelector(".stage .stats");
    const r = stats && stats.offsetParent ? stats.getBoundingClientRect() : null;
    const hit = r && s.left < r.right && s.right > r.left && s.top < r.bottom && s.bottom > r.top;
    if (hit || s.right > root.innerWidth) row.classList.remove("beside");
  }

  function resize(force = false) {
    if (disabled) return;
    placeSwitch(force);
    if (!renderer) return;
    const k = sizeKey();
    if (k === lastSize) return;          // 같은 크기면 STEP 2 띠를 다시 조판하지 않는다
    lastSize = k;
    renderer.resize();
  }

  function schedule() {
    if (resizeTask) return;
    resizeTask = root.requestAnimationFrame(() => { resizeTask = 0; resize(true); });
  }

  function onKey(e) {
    if (e.key !== "PageUp" && e.key !== "PageDown") return;
    if (disabled || home || step !== 3 || !renderer || e.altKey || e.ctrlKey || e.metaKey) return;
    if (doc.querySelector("dialog[open]")) return;
    const t = e.target;
    if (t && t.closest && t.closest("select,input,textarea,[contenteditable]")) return;
    e.preventDefault();
    renderer.goPage(e.key === "PageUp" ? -1 : 1);
  }

  function status() { return E.getStatus ? E.getStatus() : "ready"; }
  function hint(s, ms) { if (E.hint) E.hint(s, ms); }

  const api = {
    get step() { return disabled ? 1 : step; },
    get measures() { return model?.measures || []; },
    init, applyRoute, commitRoute, loadSong, draw, restart, noteStruck, resize, setPerfMode,
    wantExpanded: () => !disabled && !home && step !== 1,
    cueLights: () => disabled || step !== 3,
    // 낙하 칸(과녁·레인) 효과는 STEP 1에서만. STEP 2·3에서는 그 층이 숨어 있어 강제 레이아웃 비용만 든다
    laneEffects: () => disabled || step === 1,
    hashSuffix,
    tipText: def => (disabled || step === 1 ? def : TIPS[step]),
    label: () => (disabled || step === 1 ? "" : " · STEP " + step + " " + NAMES[step])
  };
  // 시험용(열거되지 않음): 렌더러 진단값·상태 읽기
  Object.defineProperty(api, "debug", {
    enumerable: false,
    value: {
      renderer: () => renderer,
      model: () => model,
      state: () => ({ disabled, pref, step, home, free, blocked, songKey, perfMode,
        options: { numbers: options.numbers, measureGuide: options.measureGuide },
        pageState: Array.from(pageState, ([k, v]) => [k, { follow: v.follow, readMeasure: v.readMeasure }]) })
    }
  });
  root.KalimbaScoreModes = api;
})(window);
