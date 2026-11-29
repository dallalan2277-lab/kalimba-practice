/* ==========================================================================
   칼림바 연습실 — 두 연습 모드 + 한 줄 조작줄 + 터치 제스처 (v5)
   app.js · redesign.js 다음에 불러온다. 기존 요소를 지우지 않고 옮겨서 쓴다.
   - 실제 칼림바와 연습하기: 영상 크게 + 이 곡에서 쓰는 음 안내
   - 가상 칼림바로 연습하기: 영상 + 화면 17건반
   ========================================================================== */
(function () {
  "use strict";

  const MODE_KEY = "kalimba_mode_v2"; /* v2: 가상 모드를 기본으로 바꾸며 새로 시작 */
  const KBD_KEY = "kalimba_kbd_play_v1";
  const MODES = {
    virtual: { label: "가상 칼림바로 연습하기", short: "가상 칼림바로", sub: "화면 건반을 눌러 연주" },
    real: { label: "실제 칼림바와 연습하기", short: "실제 칼림바와", sub: "영상 크게 · 손에 든 칼림바로" }
  };
  const touchMQ = window.matchMedia("(hover: none) and (pointer: coarse)");
  const $ = (id) => document.getElementById(id);

  let mode = "virtual";
  let kbdSyncing = false;

  function make(tag, cls, html) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  function makeBtn(cls, html, title) {
    const b = make("button", "pa-btn " + (cls || ""), html);
    b.type = "button";
    if (title) {
      b.title = title;
      b.setAttribute("aria-label", title);
    }
    return b;
  }

  function isTouch() {
    return touchMQ.matches;
  }

  function applyTouch() {
    document.body.classList.toggle("pa-touch", isTouch());
  }

  /* ---------- 현재 상태 읽기 (app.js가 그리는 버튼에서) ---------- */
  function loopMode() {
    const a = document.querySelector('.btn-seg[data-loop].active');
    return a ? a.dataset.loop : "off";
  }
  function clickLoop(m) {
    const b = document.querySelector('.btn-seg[data-loop="' + m + '"]');
    if (b) b.click();
  }
  function rateValue() {
    const a = document.querySelector(".btn-seg[data-rate].active");
    return a ? Number(a.dataset.rate) : 1;
  }
  function isPlaying() {
    const b = $("btnPlayPause");
    return !!b && b.textContent.indexOf("⏸") !== -1;
  }

  /* ---------- 1. 모드 전환 ---------- */
  function setMode(next, save) {
    mode = next === "virtual" ? "virtual" : "real";
    document.body.dataset.paMode = mode;
    document.querySelectorAll(".pa-mode-btn").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.mode === mode ? "true" : "false");
    });
    if (save) {
      try { localStorage.setItem(MODE_KEY, mode); } catch (e) {}
    }
    syncKbdForMode();
    syncMenuSections();
  }

  function buildModeSwitch(header) {
    const wrap = make("div", "pa-modes");
    wrap.setAttribute("role", "group");
    wrap.setAttribute("aria-label", "연습 방법 고르기");
    Object.keys(MODES).forEach((key) => {
      const m = MODES[key];
      const b = make(
        "button",
        "pa-mode-btn",
        '<span class="pa-mode-dot" aria-hidden="true"></span>' +
          '<span class="pa-mode-text"><span class="pa-mode-label">' + m.label + "</span>" +
          '<span class="pa-mode-short">' + m.short + "</span>" +
          '<span class="pa-mode-sub">' + m.sub + "</span></span>"
      );
      b.type = "button";
      b.dataset.mode = key;
      b.setAttribute("aria-label", m.label);
      b.addEventListener("click", () => setMode(key, true));
      wrap.appendChild(b);
    });
    header.appendChild(wrap);
  }

  /* 가상 모드에서는 PC 키보드 연주를 기본으로 켠다 (사용자가 끄면 기억) */
  function kbdPref() {
    try { return localStorage.getItem(KBD_KEY) !== "0"; } catch (e) { return true; }
  }
  function syncKbdForMode() {
    const kb = $("btnKbdPlayMode");
    if (!kb) return;
    const on = kb.classList.contains("is-active");
    const want = mode === "virtual" && !isTouch() && kbdPref();
    if (on !== want) {
      kbdSyncing = true;
      kb.click();
      kbdSyncing = false;
    }
  }

  /* ---------- 2. 영상 + 한 줄 조작줄 ---------- */
  function buildPlayer(card) {
    const frame = $("videoFrame");
    const player = make("div", "pa-player");
    player.id = "paPlayer";
    frame.parentNode.insertBefore(player, frame);
    player.appendChild(frame);

    const dock = make("div", "pa-dock");
    dock.id = "paDock";
    dock.setAttribute("role", "toolbar");
    dock.setAttribute("aria-label", "재생 조작");
    player.appendChild(dock);

    const play = $("btnPlayPause");
    const restart = $("btnRestart");
    const back = $("btnBack5");
    const fwd = $("btnFwd5");
    [play, restart, back, fwd].forEach((b) => b.classList.add("pa-btn"));
    play.classList.add("pa-primary");
    restart.innerHTML = '<span aria-hidden="true">⏮</span><span class="pa-lbl">처음</span>';
    restart.setAttribute("aria-label", "처음부터 (R)");
    back.textContent = "−5";
    back.setAttribute("aria-label", "5초 뒤로 (←)");
    fwd.textContent = "+5";
    fwd.setAttribute("aria-label", "5초 앞으로 (→)");
    back.classList.add("pa-step");
    fwd.classList.add("pa-step");

    const tl = make("div", "pa-tl");
    tl.id = "paTimeline";
    tl.setAttribute("role", "group");
    tl.setAttribute("aria-label", "연습 구간 (누르면 이동, 한 번 더 누르면 구간 반복)");

    const time = make("span", "pa-time tabular");
    const cur = $("timeCurrent");
    const end = $("timeEnd");
    time.appendChild(cur);
    time.appendChild(make("span", "pa-time-sep", "/"));
    time.appendChild(end);

    const loopBtn = makeBtn("pa-cycle", "", "반복 바꾸기 (L)");
    loopBtn.id = "paLoop";
    loopBtn.addEventListener("click", () => {
      const order = ["off", "section", "song"];
      clickLoop(order[(order.indexOf(loopMode()) + 1) % order.length]);
    });

    const rateBtn = makeBtn("pa-cycle pa-rate", "", "재생 속도 바꾸기");
    rateBtn.id = "paRate";
    rateBtn.addEventListener("click", () => {
      const btns = Array.from(document.querySelectorAll(".btn-seg[data-rate]"));
      const idx = btns.findIndex((b) => b.classList.contains("active"));
      const next = btns[(idx + 1) % btns.length];
      if (next) next.click();
    });

    const wideBtn = makeBtn("pa-wide-btn", '<span aria-hidden="true">↔</span><span class="pa-wlbl">넓게</span>', "영상 가로로 꽉 채우기 (W)");
    wideBtn.id = "paWide";
    const WIDE_KEY = "kalimba_wide_v1";
    function setWide(on) {
      document.body.classList.toggle("pa-wide", on);
      wideBtn.setAttribute("aria-pressed", on ? "true" : "false");
      const wl = wideBtn.querySelector(".pa-wlbl");
      if (wl) wl.textContent = on ? "맞춤" : "넓게";
      try { localStorage.setItem(WIDE_KEY, on ? "1" : "0"); } catch (e) {}
      queueFit();
    }
    /* 넓게: 영상 높이는 '한 화면 맞춤' 높이로 두고, 가로만 화면 폭까지 늘린다.
       유튜브는 틀이 넓어지면 양옆에 검은 띠를 넣으므로, 16:9 크기의 영상을 scaleX로 늘린다. */
    function fitWide() {
      const frame = $("videoFrame");
      if (!frame) return;
      const yt = frame.querySelector("#yt-player, iframe");
      const clear = () => {
        frame.style.removeProperty("height");
        if (yt) ["width", "height", "transform", "transform-origin"].forEach((k) => yt.style.removeProperty(k));
      };
      if (!document.body.classList.contains("pa-wide")) { clear(); return; }
      const W = frame.clientWidth;
      if (!W) return;
      const chrome = parseFloat(getComputedStyle(document.body).getPropertyValue("--pa-chrome")) || 300;
      const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      const H = Math.round(Math.min(W * 9 / 16, Math.max(120, vh - chrome)));
      frame.style.setProperty("height", H + "px", "important");
      if (!yt) return;
      const natW = H * 16 / 9;
      const sx = W / natW;
      if (sx <= 1.01) {
        ["width", "transform", "transform-origin"].forEach((k) => yt.style.removeProperty(k));
        yt.style.setProperty("height", "100%", "important");
        return;
      }
      yt.style.setProperty("width", natW + "px", "important");
      yt.style.setProperty("height", H + "px", "important");
      yt.style.setProperty("transform-origin", "0 0");
      yt.style.setProperty("transform", "scaleX(" + sx.toFixed(4) + ")");
    }
    let fitTimer = 0;
    function queueFit() { clearTimeout(fitTimer); fitTimer = setTimeout(fitWide, 30); }
    if (window.ResizeObserver) new ResizeObserver(queueFit).observe(player);
    window.addEventListener("resize", queueFit);
    if (window.visualViewport) window.visualViewport.addEventListener("resize", queueFit);
    new MutationObserver(queueFit).observe(document.body, { attributes: true, attributeFilter: ["class", "data-pa-mode"] });
    new MutationObserver(queueFit).observe($("videoFrame"), { childList: true, subtree: true });
    let wideSaved = false;
    try { wideSaved = localStorage.getItem(WIDE_KEY) === "1"; } catch (e) {}
    setWide(wideSaved);
    wideBtn.addEventListener("click", () => setWide(!document.body.classList.contains("pa-wide")));

    const moreWrap = make("div", "pa-more");
    const moreBtn = makeBtn("pa-gear", '<span aria-hidden="true">⚙</span>', "더 보기 설정");
    moreBtn.id = "paMoreBtn";
    moreBtn.setAttribute("aria-expanded", "false");
    moreBtn.setAttribute("aria-controls", "paMenu");
    const menu = buildMenu();
    moreWrap.appendChild(moreBtn);
    moreWrap.appendChild(menu);

    dock.append(play, restart, back, fwd, tl, time, loopBtn, rateBtn, wideBtn, moreWrap);

    moreBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = menu.hidden;
      menu.hidden = !open;
      if (open) placeMenu(menu, moreBtn);
      moreBtn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    document.addEventListener("click", (e) => {
      if (!menu.hidden && !menu.contains(e.target) && !moreBtn.contains(e.target)) {
        menu.hidden = true;
        moreBtn.setAttribute("aria-expanded", "false");
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !menu.hidden) {
        menu.hidden = true;
        moreBtn.setAttribute("aria-expanded", "false");
        moreBtn.focus();
      }
    });

    return player;
  }

  function placeMenu(menu, btn) {
    menu.classList.remove("pa-menu-down");
    menu.style.maxHeight = "";
    const r = btn.getBoundingClientRect();
    const above = r.top - 16;
    const below = window.innerHeight - r.bottom - 16;
    const need = Math.min(menu.scrollHeight, 560);
    const down = above < need && below > above;
    menu.classList.toggle("pa-menu-down", down);
    menu.style.maxHeight = Math.max(200, Math.min(560, down ? below : above)) + "px";
  }

  function buildMenu() {
    const menu = make("div", "pa-menu");
    menu.id = "paMenu";
    menu.hidden = true;
    menu.setAttribute("role", "dialog");
    menu.setAttribute("aria-label", "재생 설정");

    function section(title, cls) {
      const s = make("div", "pa-menu-sec " + (cls || ""));
      s.appendChild(make("h4", "pa-menu-h", title));
      menu.appendChild(s);
      return s;
    }

    const loopGroup = document.querySelector('.seg-group[aria-label="반복 모드"]');
    const rateGroup = document.querySelector('.seg-group[aria-label="재생 속도"]');
    const startGroup = document.querySelector(".transport-group.start-group");
    if (loopGroup) section("반복").appendChild(loopGroup);
    if (rateGroup) section("재생 속도").appendChild(rateGroup);
    if (startGroup) section("시작 설정").appendChild(startGroup);

    const vSec = section("가상 칼림바", "pa-only-virtual");
    const vRow = make("div", "pa-menu-row");
    const kb = $("btnKbdPlayMode");
    const scale = $("btnPlayScale");
    if (kb) {
      vRow.appendChild(kb);
      kb.addEventListener("click", () => {
        if (kbdSyncing) return;
        const on = kb.classList.contains("is-active");
        try { localStorage.setItem(KBD_KEY, on ? "1" : "0"); } catch (e) {}
      });
    }
    if (scale) {
      scale.textContent = "도레미 음계 듣기";
      vRow.appendChild(scale);
    }
    vSec.appendChild(vRow);

    const yt = $("btnOpenYoutube");
    if (yt) {
      const s = section("영상");
      yt.textContent = "유튜브에서 열기 ↗";
      s.appendChild(yt);
    }

    const g = section("키보드 · 터치 안내", "pa-menu-guide");
    g.insertAdjacentHTML(
      "beforeend",
      '<div class="pa-guide-grid">' +
        '<span class="th">하는 일</span><span class="th">키보드</span><span class="th">터치</span>' +
        "<b>재생 · 멈춤</b><span><kbd>Space</kbd></span><span>영상 가운데 톡</span>" +
        "<b>5초 이동</b><span><kbd>←</kbd> <kbd>→</kbd></span><span>영상 양옆 두 번 톡</span>" +
        "<b>처음부터</b><span><kbd>R</kbd></span><span>⏮ 버튼</span>" +
        "<b>구간 이동</b><span><kbd>1</kbd>~<kbd>9</kbd></span><span>구간 칸 톡</span>" +
        "<b>구간 반복</b><span><kbd>L</kbd>*</span><span>지금 칸 한 번 더 톡</span>" +
        "<b>모드 바꾸기</b><span><kbd>M</kbd></span><span>위쪽 모드 버튼</span>" +
        "</div>" +
        '<p class="pa-menu-note">* 가상 칼림바 키보드 연주를 켜면 L은 건반 소리가 납니다. 반복은 ⟲ 버튼으로 바꿔 주세요.</p>'
    );
    return menu;
  }

  function syncMenuSections() {
    document.querySelectorAll(".pa-only-virtual").forEach((n) => {
      n.hidden = mode !== "virtual";
    });
  }

  /* ---------- 구간 칸 = 타임라인 ---------- */
  function segWidths() {
    return Array.from(document.querySelectorAll("#timelineSegments .timeline-seg")).map(
      (s) => parseFloat(s.style.width) || 0
    );
  }

  function shortLabel(text) {
    return text.replace(/^\s*\d+\s*[.)]\s*/, "").trim() || text;
  }

  function buildSegments() {
    const tl = $("paTimeline");
    if (!tl) return;
    const pills = Array.from(document.querySelectorAll("#sectionPills .btn-section"));
    const widths = segWidths();
    tl.innerHTML = "";
    pills.forEach((pill, i) => {
      const labelEl = pill.querySelector("span");
      const label = labelEl ? labelEl.textContent : "구간 " + (i + 1);
      const timeEl = pill.querySelector(".sec-time");
      const seg = make(
        "button",
        "pa-seg",
        '<span class="pa-seg-fill" aria-hidden="true"></span>' +
          '<span class="pa-seg-num">' + (i + 1) + "</span>" +
          '<span class="pa-seg-label">' + shortLabel(label) + "</span>"
      );
      seg.type = "button";
      seg.style.flexGrow = String(Math.max(widths[i] || 1, 6));
      seg.title = label + (timeEl ? " (" + timeEl.textContent + ")" : "") + " — 한 번 더 누르면 구간 반복";
      seg.setAttribute("aria-label", label);
      seg.addEventListener("click", () => {
        const isCur = pill.classList.contains("active");
        if (isCur) {
          clickLoop(loopMode() === "section" ? "off" : "section");
        } else {
          pill.click();
        }
      });
      tl.appendChild(seg);
    });
    syncSegments();
    syncProgress();
  }

  function syncSegments() {
    const pills = Array.from(document.querySelectorAll("#sectionPills .btn-section"));
    const segs = document.querySelectorAll("#paTimeline .pa-seg");
    if (segs.length !== pills.length) {
      buildSegments();
      return;
    }
    const lm = loopMode();
    segs.forEach((seg, i) => {
      const cur = pills[i].classList.contains("active");
      seg.classList.toggle("is-current", cur);
      seg.classList.toggle("is-looping", cur && lm === "section");
      seg.setAttribute("aria-pressed", cur ? "true" : "false");
    });
    document.querySelectorAll("#paTimeline").forEach((t) => t.classList.toggle("is-song-loop", lm === "song"));
  }

  function syncProgress() {
    const head = $("timelinePlayhead");
    const segs = document.querySelectorAll("#paTimeline .pa-seg");
    if (!head || !segs.length) return;
    const m = (head.style.left || "").match(/(-?[\d.]+)%/);
    const pct = m ? parseFloat(m[1]) : 0;
    const widths = segWidths();
    let acc = 0;
    segs.forEach((seg, i) => {
      const w = widths[i] || 0;
      const f = w > 0 ? Math.max(0, Math.min(1, (pct - acc) / w)) : 0;
      seg.style.setProperty("--fill", (f * 100).toFixed(1) + "%");
      seg.classList.toggle("is-playing-here", f > 0 && f < 1);
      acc += w;
    });
  }

  function syncCyclers() {
    const lm = loopMode();
    const loopBtn = $("paLoop");
    if (loopBtn) {
      const txt = { off: "반복", section: "구간", song: "곡" }[lm];
      loopBtn.innerHTML = '<span aria-hidden="true">⟲</span><span class="pa-lbl">' + txt + "</span>";
      loopBtn.setAttribute("aria-pressed", lm === "off" ? "false" : "true");
      loopBtn.title = "반복: " + (lm === "off" ? "끔" : lm === "section" ? "지금 구간" : "곡 전체") + " (눌러서 바꾸기)";
    }
    const rate = rateValue();
    const rateBtn = $("paRate");
    if (rateBtn) {
      rateBtn.textContent = (rate === 1 ? "1" : String(rate)) + "×";
      rateBtn.setAttribute("aria-pressed", rate === 1 ? "false" : "true");
    }
    document.querySelectorAll(".pa-thumb-loop").forEach((b) => {
      b.setAttribute("aria-pressed", lm === "off" ? "false" : "true");
    });
    syncSegments();
  }

  /* ---------- 3. 영상 위 탭 제스처 ---------- */
  function buildGestures() {
    const frame = $("videoFrame");
    const gest = make(
      "div",
      "pa-gest",
      '<div class="pa-zone" data-zone="left"><span class="pa-ripple">« 5초</span></div>' +
        '<div class="pa-zone" data-zone="center"><span class="pa-ripple pa-ripple-c"></span></div>' +
        '<div class="pa-zone" data-zone="right"><span class="pa-ripple">5초 »</span></div>'
    );
    gest.setAttribute("aria-hidden", "true");
    frame.appendChild(gest);

    let lastSide = null;
    let lastTime = 0;
    let pending = null;

    function flash(zone, text) {
      const r = gest.querySelector('[data-zone="' + zone + '"] .pa-ripple');
      if (!r) return;
      if (text) r.textContent = text;
      r.classList.remove("show");
      void r.offsetWidth;
      r.classList.add("show");
      clearTimeout(r._t);
      r._t = setTimeout(() => r.classList.remove("show"), 520);
    }
    function togglePlay() {
      const willPlay = !isPlaying();
      $("btnPlayPause").click();
      flash("center", willPlay ? "▶" : "⏸");
    }

    gest.addEventListener("click", (e) => {
      const zoneEl = e.target.closest(".pa-zone");
      if (!zoneEl) return;
      const zone = zoneEl.dataset.zone;
      const now = Date.now();
      if (zone === "center") {
        clearTimeout(pending);
        lastSide = null;
        togglePlay();
        return;
      }
      if (lastSide === zone && now - lastTime < 420) {
        clearTimeout(pending);
        pending = null;
        (zone === "left" ? $("btnBack5") : $("btnFwd5")).click();
        flash(zone);
        lastTime = now;
        return;
      }
      lastSide = zone;
      lastTime = now;
      clearTimeout(pending);
      pending = setTimeout(() => {
        pending = null;
        lastSide = null;
        togglePlay();
      }, 300);
    });

    // 첫 재생 전에는 유튜브 화면을 직접 누를 수 있게 둔다 (iOS 첫 재생 조건)
    const play = $("btnPlayPause");
    new MutationObserver(() => {
      if (isPlaying()) document.body.classList.add("pa-started");
    }).observe(play, { childList: true, characterData: true, subtree: true });
  }

  /* ---------- 4. 가상 칼림바: 엄지 버튼 ---------- */
  function buildThumbs() {
    const panel = $("kalimba-panel");
    const inner = panel && panel.querySelector(".kalimba-panel-inner");
    if (!inner) return;
    panel.classList.add("pa-deck");

    function thumb(html, title, onClick, cls) {
      const b = makeBtn("pa-thumb " + (cls || ""), html, title);
      b.addEventListener("click", onClick);
      return b;
    }
    const left = make("div", "pa-thumbs pa-thumbs-left");
    left.append(
      thumb("⏮", "처음부터", () => $("btnRestart").click()),
      thumb("«", "5초 뒤로", () => $("btnBack5").click())
    );
    const right = make("div", "pa-thumbs pa-thumbs-right");
    const playThumb = thumb("▶", "재생 / 멈춤", () => $("btnPlayPause").click(), "pa-thumb-play");
    right.append(
      playThumb,
      thumb("⟲", "반복 바꾸기", () => $("paLoop").click(), "pa-thumb-loop")
    );
    panel.insertBefore(left, inner);
    panel.appendChild(right);

    new MutationObserver(() => {
      playThumb.textContent = isPlaying() ? "⏸" : "▶";
    }).observe($("btnPlayPause"), { childList: true, characterData: true, subtree: true });

    // 손 안내 글자 다듬기
    const guide = panel.querySelector(".kalimba-thumb-guide");
    if (guide) {
      guide.innerHTML =
        '<span class="pa-hand pa-hand-l">◀ 왼손 엄지</span>' +
        '<span class="kalimba-thumb-center">1(도) 가운데</span>' +
        '<span class="pa-hand pa-hand-r">오른손 엄지 ▶</span>';
    }
  }

  /* ---------- 5. 실제 칼림바 안내 띠 ---------- */
  const NOTE_ORDER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function pitchValue(p) {
    const m = /^([A-G])(\d)$/.exec(p || "");
    return m ? Number(m[2]) * 12 + NOTE_ORDER[m[1]] : 0;
  }

  function buildGuide(player) {
    const guide = make("div", "pa-guide");
    guide.id = "paGuide";
    guide.innerHTML =
      '<div class="pa-guide-notes">' +
      '<span class="pa-guide-kicker">이 곡에서 쓰는 음</span>' +
      '<div class="pa-notes" id="paNotes"></div>' +
      "</div>" +
      '<div class="pa-guide-tip"></div>' +
      '<div class="pa-guide-side"></div>';
    player.insertAdjacentElement("afterend", guide);

    const tip = $("stageTip");
    if (tip) guide.querySelector(".pa-guide-tip").appendChild(tip);

    const countBtn = makeBtn("pa-count", '<span aria-hidden="true">③</span> 3초 준비', "3초 세고 시작");
    countBtn.addEventListener("click", () => $("btnCountIn").click());
    guide.querySelector(".pa-guide-side").appendChild(countBtn);
    const syncCount = () => {
      const on = $("btnCountIn").getAttribute("aria-pressed") === "true";
      countBtn.setAttribute("aria-pressed", on ? "true" : "false");
    };
    new MutationObserver(syncCount).observe($("btnCountIn"), { attributes: true, attributeFilter: ["aria-pressed"] });
    syncCount();

    renderNotes();
    const range = $("stageKeyRange");
    if (range) {
      new MutationObserver(() => setTimeout(renderNotes, 0)).observe(range, {
        childList: true, characterData: true, subtree: true
      });
    }
  }

  function renderNotes() {
    const box = $("paNotes");
    if (!box) return;
    const tines = Array.from(document.querySelectorAll("#tine-board .tine-key"));
    const used = tines
      .map((t, idx) => ({ t, idx }))
      .filter((o) => o.t.classList.contains("is-in-range"))
      .sort((a, b) => pitchValue(a.t.dataset.pitch) - pitchValue(b.t.dataset.pitch));
    box.innerHTML = "";
    used.forEach(({ t, idx }) => {
      const numEl = t.querySelector(".tine-num");
      const dots = t.querySelectorAll(".tine-dot").length;
      const num = numEl ? numEl.textContent.trim() : "";
      const sol = t.querySelector(".tine-solfege");
      const hand = idx < 8 ? "left" : idx === 8 ? "center" : "right";
      const chip = make(
        "button",
        "pa-note pa-hand-" + hand,
        '<span class="pa-note-dots" aria-hidden="true">' + "•".repeat(dots) + "</span>" +
          '<span class="pa-note-num">' + num + "</span>" +
          '<span class="pa-note-sol">' + (sol ? sol.textContent : "") + "</span>"
      );
      chip.type = "button";
      chip.title = (sol ? sol.textContent : "") + " 소리 듣기 · " + (hand === "left" ? "왼손" : hand === "right" ? "오른손" : "가운데");
      chip.addEventListener("click", () => t.click());
      box.appendChild(chip);
    });
    if (!used.length) box.innerHTML = '<span class="pa-notes-empty">영상의 숫자 악보를 따라 연주해요</span>';
  }

  /* ---------- 6. 키보드: M = 모드 바꾸기 ---------- */
  function bindKeys() {
    document.addEventListener("keydown", (e) => {
      const tag = document.activeElement ? document.activeElement.tagName : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const addModal = $("add-modal");
      const shareModal = $("share-modal");
      if ((addModal && !addModal.hidden) || (shareModal && !shareModal.hidden)) return;
      if (e.key === "m" || e.key === "M") {
        e.preventDefault();
        setMode(mode === "real" ? "virtual" : "real", true);
      } else if (e.key === "w" || e.key === "W") {
        const wb = $("paWide");
        if (wb) { e.preventDefault(); wb.click(); }
      }
    });
  }

  /* ---------- 시작 ---------- */
  function boot() {
    const card = document.querySelector(".stage-card");
    const header = card && card.querySelector(".stage-header");
    if (!card || !header || !$("videoFrame") || $("paDock")) return;

    document.body.classList.add("pa-v5");
    applyTouch();
    if (touchMQ.addEventListener) touchMQ.addEventListener("change", () => { applyTouch(); syncKbdForMode(); });

    buildModeSwitch(header);
    const player = buildPlayer(card);
    buildGestures();
    buildThumbs();
    buildGuide(player);
    bindKeys();

    // 쓰지 않게 된 옛 줄은 숨긴다 (app.js가 계속 값을 써 넣으므로 지우지 않음)
    ["timeline-wrap", "section-pills", "transport-bar", "stage-shortcuts"].forEach((c) => {
      const n = card.querySelector("." + c);
      if (n) n.classList.add("pa-retired");
    });
    const toggleKalimba = $("btnToggleKalimba");
    if (toggleKalimba) toggleKalimba.classList.add("pa-retired");

    // app.js가 바꾸는 것들을 지켜보고 새 조작줄을 맞춘다
    new MutationObserver(syncSegments).observe($("sectionPills"), {
      childList: true, subtree: true, attributes: true, attributeFilter: ["class"]
    });
    new MutationObserver(() => buildSegments()).observe($("timelineSegments"), { childList: true });
    new MutationObserver(syncProgress).observe($("timelinePlayhead"), { attributes: true, attributeFilter: ["style"] });
    document.querySelectorAll(".btn-seg[data-loop], .btn-seg[data-rate]").forEach((b) => {
      new MutationObserver(syncCyclers).observe(b, { attributes: true, attributeFilter: ["class"] });
    });

    buildSegments();
    syncCyclers();

    let saved = "virtual";
    try { saved = localStorage.getItem(MODE_KEY) || "virtual"; } catch (e) {}
    setMode(saved, false);
    buildFocus();
  }

  /* ---------- 연주 집중 모드: 영상 + 조작줄 + 칼림바만, 전체 화면 ---------- */
  function buildFocus() {
    const btn = $("btnFocusMode");
    if (!btn) return;
    const root = document.documentElement;
    const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
    let weEnteredFs = false;

    const exit = make("button", "pa-focus-exit", '<span aria-hidden="true">✕</span><span class="pa-focus-exit-text">집중 끝내기</span>');
    exit.type = "button";
    exit.title = "연주 집중 모드 끝내기 (F 또는 Esc)";
    exit.setAttribute("aria-label", "연주 집중 모드 끝내기");
    exit.addEventListener("click", () => btn.click());
    document.body.appendChild(exit);

    /* app.js가 body.focus-mode를 바꾼 다음에 실행된다 (같은 클릭, 뒤에 등록) */
    btn.addEventListener("click", () => {
      const on = document.body.classList.contains("focus-mode");
      if (on && !fsEl()) {
        const req = root.requestFullscreen || root.webkitRequestFullscreen;
        if (req) {
          try {
            const r = req.call(root);
            weEnteredFs = true;
            if (r && r.catch) r.catch(() => { weEnteredFs = false; });
          } catch (e) { weEnteredFs = false; }
        }
      } else if (!on && fsEl() && weEnteredFs) {
        weEnteredFs = false;
        const ex = document.exitFullscreen || document.webkitExitFullscreen;
        if (ex) { try { const r = ex.call(document); if (r && r.catch) r.catch(() => {}); } catch (e) {} }
      }
    });

    /* Esc로 전체 화면을 빠져나오면 집중 모드도 함께 끝낸다 */
    const onFsChange = () => {
      if (!fsEl() && weEnteredFs) {
        weEnteredFs = false;
        if (document.body.classList.contains("focus-mode")) btn.click();
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
