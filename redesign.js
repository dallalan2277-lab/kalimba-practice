/* ==========================================================================
   칼림바 연습실 — Play-Along 17-Key Redesign Behavior (v1)
   Non-destructive enhancement layer loaded right after app.js
   ========================================================================== */
(function () {
  "use strict";

  const THEME_KEY = "kalimba_theme_v1";
  const TINE_KEYS_MAP = [
    "q", "w", "e", "a", "s", "d", "f", "g",
    "h",
    "j", "k", "l", ";", "u", "i", "o", "p"
  ];
  // Scale degrees corresponding to standard 17-key C-major kalimba layout (index 0..16)
  // D6 B5 G5 E5 C5 A4 F4 D4 C4 E4 G4 B4 D5 F5 A5 C6 E6
  const TINE_SOLFEGE_NUM = [
    "2", "7", "5", "3", "1", "6", "4", "2",
    "1",
    "3", "5", "7", "2", "4", "6", "1", "3"
  ];
  const TINE_OCTAVE = [
    2, 1, 1, 1, 1, 0, 0, 0,
    0,
    0, 0, 0, 1, 1, 1, 2, 2
  ];

  let kbdPlayMode = false;

  function applyTheme(theme) {
    const t = theme === "studio" ? "studio" : "editorial";
    document.documentElement.setAttribute("data-theme", t);
    try {
      localStorage.setItem(THEME_KEY, t);
    } catch (e) {}
    const btn = document.getElementById("btnThemeToggle");
    if (btn) {
      btn.textContent = t === "studio" ? "☀ 웜 에디토리얼" : "☾ 스튜디오 다크";
      btn.setAttribute("aria-pressed", t === "studio" ? "true" : "false");
    }
  }

  function setupThemeToggle() {
    const actions = document.querySelector(".topbar-actions");
    if (!actions || document.getElementById("btnThemeToggle")) return;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "btnThemeToggle";
    btn.className = "btn-tool";
    btn.title = "웜 에디토리얼 / 스튜디오 다크 테마 전환";
    actions.insertBefore(btn, actions.firstChild);

    let saved = "editorial";
    try {
      saved = localStorage.getItem(THEME_KEY) || "editorial";
    } catch (e) {}
    applyTheme(saved);

    btn.addEventListener("click", function () {
      const curr = document.documentElement.getAttribute("data-theme");
      applyTheme(curr === "studio" ? "editorial" : "studio");
    });
  }

  function highlightActiveSongRange() {
    const rangeEl = document.getElementById("stageKeyRange");
    const board = document.getElementById("tine-board");
    if (!rangeEl || !board) return;

    const text = rangeEl.textContent || "";
    const tines = board.querySelectorAll(".tine-key");
    if (!tines.length) return;

    // Parse simple range like "1(도) ~ 5(솔)" or "1(도) ~ 6(라)"
    const match = text.match(/([1-7])(?:\([^)]*\))?\s*[~–-]\s*([1-7])(['·˙]?)/);
    let minRank = 1;
    let maxRank = 5;
    if (match) {
      minRank = parseInt(match[1], 10);
      maxRank = parseInt(match[2], 10) + (match[3] ? 7 : 0);
    } else {
      minRank = 1;
      maxRank = 7;
    }

    tines.forEach(function (tine, idx) {
      const num = parseInt(TINE_SOLFEGE_NUM[idx] || "0", 10);
      const oct = TINE_OCTAVE[idx] || 0;
      const rank = num + oct * 7;
      const inRange = rank >= minRank && rank <= maxRank;
      tine.classList.toggle("is-in-range", inRange);
    });
  }

  function setupInlineKalimba() {
    const panel = document.getElementById("kalimba-panel");
    const stageCard = document.querySelector(".stage-card");
    const transportBar = stageCard ? stageCard.querySelector(".transport-bar") : null;
    const toggleBtn = document.getElementById("btnToggleKalimba");
    const board = document.getElementById("tine-board");

    if (!panel || !stageCard || !board) return;

    // 1. Mount #kalimba-panel inline directly below transport-bar inside .stage-card
    panel.classList.add("is-inline-deck");
    if (transportBar && transportBar.parentNode === stageCard) {
      transportBar.insertAdjacentElement("afterend", panel);
    } else {
      stageCard.appendChild(panel);
    }

    // Open by default so Video + 17-Key Kalimba are immediately playable together!
    panel.hidden = false;
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-expanded", "true");
      toggleBtn.classList.add("is-active");
    }

    // Add title badge
    const titleEl = panel.querySelector(".kalimba-panel-title");
    if (titleEl && !titleEl.querySelector(".kalimba-play-badge")) {
      const badge = document.createElement("span");
      badge.className = "kalimba-play-badge";
      badge.textContent = "터치·클릭 즉시 연주";
      titleEl.appendChild(badge);
    }

    // 2. Add Left / Center / Right thumb guide & wooden bridge above #tine-board
    if (!panel.querySelector(".kalimba-thumb-guide")) {
      const guide = document.createElement("div");
      guide.className = "kalimba-thumb-guide";
      guide.innerHTML =
        '<span>◀ 왼손 엄지 (L)</span>' +
        '<span class="kalimba-thumb-center">중앙 1(도)</span>' +
        '<span>오른손 엄지 (R) ▶</span>';
      const bridge = document.createElement("div");
      bridge.className = "kalimba-bridge-bar";
      board.parentNode.insertBefore(guide, board);
      board.parentNode.insertBefore(bridge, board);
    }

    // 3. Add PC Keyboard Play Mode toggle in .kalimba-panel-controls
    const controls = panel.querySelector(".kalimba-panel-controls");
    if (controls && !document.getElementById("btnKbdPlayMode")) {
      const kbdBtn = document.createElement("button");
      kbdBtn.type = "button";
      kbdBtn.id = "btnKbdPlayMode";
      kbdBtn.textContent = "⌨ 키보드 연주 끔";
      kbdBtn.title = "PC 키보드(A~L, Q~P)로 17키 칼림바를 연주합니다";
      controls.insertBefore(kbdBtn, controls.firstChild);

      kbdBtn.addEventListener("click", function () {
        kbdPlayMode = !kbdPlayMode;
        panel.classList.toggle("is-kbd-mode", kbdPlayMode);
        kbdBtn.classList.toggle("is-active", kbdPlayMode);
        kbdBtn.textContent = kbdPlayMode ? "⌨ 키보드 연주 켜짐" : "⌨ 키보드 연주 끔";
      });
    }

    // 4. Attach keycap hints onto the 17 tines
    function decorateTines() {
      const tines = board.querySelectorAll(".tine-key");
      tines.forEach(function (tine, idx) {
        if (!tine.querySelector(".tine-kbd-cap") && TINE_KEYS_MAP[idx]) {
          const cap = document.createElement("span");
          cap.className = "tine-kbd-cap";
          cap.textContent = TINE_KEYS_MAP[idx];
          tine.insertBefore(cap, tine.firstChild);
        }
        if (idx === 8) tine.classList.add("is-center");
      });
      highlightActiveSongRange();
    }
    decorateTines();

    // 5. Upgrade tines to zero-latency multi-touch pointerdown (prevents duplicate native click)
    board.addEventListener("pointerdown", function (e) {
      const tine = e.target.closest(".tine-key");
      if (!tine) return;
      e.preventDefault();
      tine.dataset.pdTs = String(Date.now());
      tine.click();
    });

    board.addEventListener(
      "click",
      function (e) {
        if (!e.isTrusted) return;
        const tine = e.target.closest(".tine-key");
        if (!tine) return;
        const ts = Number(tine.dataset.pdTs || 0);
        if (Date.now() - ts < 420) {
          e.stopImmediatePropagation();
          e.preventDefault();
        }
      },
      true
    );

    // 6. PC Keyboard play-along handler (capture phase so keys play kalimba when enabled)
    window.addEventListener(
      "keydown",
      function (e) {
        if (!kbdPlayMode || e.repeat) return;
        // Ctrl·Alt·Win 조합(캡처 Ctrl+Shift+S, 새로고침 Ctrl+R 등)은 브라우저에 그대로 넘긴다
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const tag = e.target && e.target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        const key = (e.key || "").toLowerCase();
        const idx = TINE_KEYS_MAP.indexOf(key);
        if (idx !== -1) {
          const tines = board.querySelectorAll(".tine-key");
          if (tines[idx]) {
            e.preventDefault();
            e.stopImmediatePropagation();
            tines[idx].click();
          }
        }
      },
      true
    );

    // 7. Observe #stageKeyRange changes when user switches songs
    const rangeEl = document.getElementById("stageKeyRange");
    if (rangeEl) {
      const obs = new MutationObserver(highlightActiveSongRange);
      obs.observe(rangeEl, { childList: true, characterData: true, subtree: true });
    }
  }

  function setupProgressRing() {
    const progressEl = document.getElementById("progressText");
    if (!progressEl || document.getElementById("kalimbaProgressRing")) return;

    const wrap = document.createElement("div");
    wrap.className = "kalimba-ring-wrap";
    wrap.id = "kalimbaProgressRing";

    const r = 18;
    const circ = (2 * Math.PI * r).toFixed(2);
    wrap.innerHTML =
      '<svg class="kalimba-ring-svg" viewBox="0 0 44 44" aria-hidden="true">' +
      '<circle class="kalimba-ring-track" cx="22" cy="22" r="' + r + '"></circle>' +
      '<circle class="kalimba-ring-fill" id="kalimbaRingFill" cx="22" cy="22" r="' + r + '" stroke-dasharray="' + circ + '" stroke-dashoffset="' + circ + '"></circle>' +
      "</svg>";

    progressEl.parentNode.insertBefore(wrap, progressEl);
    wrap.appendChild(progressEl);

    const pctEl = document.createElement("span");
    pctEl.className = "kalimba-ring-pct";
    pctEl.id = "kalimbaRingPct";
    pctEl.textContent = "0%";
    wrap.appendChild(pctEl);

    function syncRing() {
      const txt = progressEl.textContent || "";
      const m = txt.match(/(\d+)\s*\/\s*(\d+)/);
      const done = m ? parseInt(m[1], 10) : 0;
      const total = m ? parseInt(m[2], 10) : 0;
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      const offset = Number(circ) - (Number(circ) * pct) / 100;
      const fill = document.getElementById("kalimbaRingFill");
      if (fill) fill.setAttribute("stroke-dashoffset", offset.toFixed(2));
      pctEl.textContent = pct + "%";
    }

    syncRing();
    const obs = new MutationObserver(syncRing);
    obs.observe(progressEl, { childList: true, characterData: true, subtree: true });
  }

  const LIB_KEY = "kalimba_library_collapsed_v1";

  function setupLibraryToggle() {
    const row = document.querySelector("#libraryPanel .library-progress-row");
    if (!row || document.getElementById("btnLibraryCollapse")) return;

    // 목록 머리줄 오른쪽 끝: 접기 버튼
    const collapseBtn = document.createElement("button");
    collapseBtn.type = "button";
    collapseBtn.id = "btnLibraryCollapse";
    collapseBtn.className = "library-collapse-btn";
    collapseBtn.textContent = "접기 ▸";
    collapseBtn.title = "연습곡 목록을 접고 영상을 크게 봅니다";
    collapseBtn.setAttribute("aria-controls", "libraryPanel");
    row.appendChild(collapseBtn);

    // 접었을 때 화면 오른쪽 끝에 남는 세로 손잡이
    const tab = document.createElement("button");
    tab.type = "button";
    tab.id = "btnLibraryTab";
    tab.className = "library-reopen-tab";
    tab.innerHTML = '<span class="library-reopen-text">연습곡 목록</span><span aria-hidden="true">◂</span>';
    tab.title = "연습곡 목록 펼치기";
    tab.setAttribute("aria-controls", "libraryPanel");
    document.body.appendChild(tab);

    function apply(collapsed) {
      document.body.classList.toggle("library-collapsed", collapsed);
      collapseBtn.setAttribute("aria-expanded", collapsed ? "false" : "true");
      tab.setAttribute("aria-expanded", collapsed ? "false" : "true");
      try { localStorage.setItem(LIB_KEY, collapsed ? "1" : "0"); } catch (e) {}
    }
    let saved = false;
    try { saved = localStorage.getItem(LIB_KEY) === "1"; } catch (e) {}
    apply(saved);
    collapseBtn.addEventListener("click", function () { apply(true); tab.focus(); });
    tab.addEventListener("click", function () { apply(false); collapseBtn.focus(); });
  }

  function boot() {
    setupThemeToggle();
    setupLibraryToggle();
    setupInlineKalimba();
    setupProgressRing();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
