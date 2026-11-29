(function () {
  "use strict";

  const STORAGE_KEYS = {
    done: "kalimba_done_v1",
    offsets: "kalimba_offsets_v1",
    custom: "kalimba_custom_songs_v1"
  };

  const CATEGORY_LABELS = {
    basic: "1단계 기초",
    ost: "OST · 명곡",
    extra: "추천 확장곡",
    guide: "기초 강좌"
  };

  const CATEGORY_GROUP_TITLES = {
    basic: "1단계 기초 연습곡",
    ost: "OST · 명곡",
    extra: "추천 확장곡 · 하강 폴링노트",
    guide: "첫걸음 · 기초 강좌"
  };

  const KALIMBA_TINES = [
    { num: "2", dots: 2, solfege: "레", pitch: "D6", freq: 1174.66, hand: "left", h: 88 },
    { num: "7", dots: 1, solfege: "시", pitch: "B5", freq: 987.77, hand: "left", h: 94 },
    { num: "5", dots: 1, solfege: "솔", pitch: "G5", freq: 783.99, hand: "left", h: 100 },
    { num: "3", dots: 1, solfege: "미", pitch: "E5", freq: 659.25, hand: "left", h: 108 },
    { num: "1", dots: 1, solfege: "도", pitch: "C5", freq: 523.25, hand: "left", h: 116 },
    { num: "6", dots: 0, solfege: "라", pitch: "A4", freq: 440.0, hand: "left", h: 124 },
    { num: "4", dots: 0, solfege: "파", pitch: "F4", freq: 349.23, hand: "left", h: 134 },
    { num: "2", dots: 0, solfege: "레", pitch: "D4", freq: 293.66, hand: "left", h: 144 },
    { num: "1", dots: 0, solfege: "도", pitch: "C4", freq: 261.63, hand: "center", h: 156 },
    { num: "3", dots: 0, solfege: "미", pitch: "E4", freq: 329.63, hand: "right", h: 144 },
    { num: "5", dots: 0, solfege: "솔", pitch: "G4", freq: 392.0, hand: "right", h: 134 },
    { num: "7", dots: 0, solfege: "시", pitch: "B4", freq: 493.88, hand: "right", h: 124 },
    { num: "2", dots: 1, solfege: "레", pitch: "D5", freq: 587.33, hand: "right", h: 116 },
    { num: "4", dots: 1, solfege: "파", pitch: "F5", freq: 698.46, hand: "right", h: 108 },
    { num: "6", dots: 1, solfege: "라", pitch: "A5", freq: 880.0, hand: "right", h: 100 },
    { num: "1", dots: 2, solfege: "도", pitch: "C6", freq: 1046.5, hand: "right", h: 94 },
    { num: "3", dots: 2, solfege: "미", pitch: "E6", freq: 1318.51, hand: "right", h: 88 }
  ];

  const state = {
    songs: [],
    currentSlug: "nabiya",
    activeSectionIndex: 0,
    lockedSectionIndex: 0,
    loopMode: "off", // 'off' | 'section' | 'song'
    playbackRate: 1,
    skipIntro: true,
    countIn: false,
    focusMode: false,
    category: "all",
    sortBy: "recommended", // 'recommended' | 'recent'
    search: "",
    doneMap: {},
    offsets: {},
    customSongs: [],
    player: null,
    playerReady: false,
    isPlaying: false,
    currentTime: 0,
    tickTimer: null,
    countInTimer: null,
    scaleTimers: [],
    audioCtx: null,
    songLoadedAt: 0,
    lastIntroGuardAt: 0,
    lastLoopSeekAt: 0
  };

  const els = {};

  function cacheDom() {
    els.btnToggleKalimba = document.getElementById("btnToggleKalimba");
    els.btnCloseKalimba = document.getElementById("btnCloseKalimba");
    els.kalimbaPanel = document.getElementById("kalimba-panel");
    els.tineBoard = document.getElementById("tine-board");
    els.btnPlayScale = document.getElementById("btnPlayScale");
    els.btnOpenAddModal = document.getElementById("btnOpenAddModal");
    els.btnOpenShareModal = document.getElementById("btnOpenShareModal");
    els.btnFocusMode = document.getElementById("btnFocusMode");

    els.stageCategoryBadge = document.getElementById("stageCategoryBadge");
    els.stageKeyRange = document.getElementById("stageKeyRange");
    els.stageTitle = document.getElementById("stageTitle");
    els.stageTip = document.getElementById("stageTip");
    els.btnOpenYoutube = document.getElementById("btnOpenYoutube");

    els.countinOverlay = document.getElementById("countin-overlay");
    els.countinNum = document.getElementById("countin-num");
    els.completeBanner = document.getElementById("complete-banner");
    els.btnReplaySong = document.getElementById("btnReplaySong");
    els.btnMarkDoneBanner = document.getElementById("btnMarkDoneBanner");
    els.btnNextSong = document.getElementById("btnNextSong");
    els.fileNotice = document.getElementById("file-protocol-notice");
    els.btnFileFallbackYt = document.getElementById("btnFileFallbackYt");

    els.timelineBar = document.getElementById("timelineBar");
    els.timelineSegments = document.getElementById("timelineSegments");
    els.timelineLoopRange = document.getElementById("timelineLoopRange");
    els.timelinePlayhead = document.getElementById("timelinePlayhead");
    els.timeCurrent = document.getElementById("timeCurrent");
    els.timeEnd = document.getElementById("timeEnd");
    els.timelineLoopLabel = document.getElementById("timelineLoopLabel");

    els.sectionPills = document.getElementById("sectionPills");

    els.btnPlayPause = document.getElementById("btnPlayPause");
    els.btnRestart = document.getElementById("btnRestart");
    els.btnBack5 = document.getElementById("btnBack5");
    els.btnFwd5 = document.getElementById("btnFwd5");
    els.loopButtons = Array.from(document.querySelectorAll("[data-loop]"));
    els.rateButtons = Array.from(document.querySelectorAll("[data-rate]"));
    els.btnSkipIntro = document.getElementById("btnSkipIntro");
    els.btnStartOffsetMenu = document.getElementById("btnStartOffsetMenu");
    els.startOffsetPopover = document.getElementById("startOffsetPopover");
    els.offsetCurrentText = document.getElementById("offsetCurrentText");
    els.btnOffsetMinus = document.getElementById("btnOffsetMinus");
    els.btnOffsetPlus = document.getElementById("btnOffsetPlus");
    els.btnOffsetSetHere = document.getElementById("btnOffsetSetHere");
    els.btnOffsetReset = document.getElementById("btnOffsetReset");
    els.btnCountIn = document.getElementById("btnCountIn");

    els.progressText = document.getElementById("progressText");
    els.btnJumpFirstStep = document.getElementById("btnJumpFirstStep");
    els.categoryTabs = document.getElementById("categoryTabs");
    els.searchInput = document.getElementById("searchInput");
    els.btnSortToggle = document.getElementById("btnSortToggle");
    els.songList = document.getElementById("songList");

    els.addModal = document.getElementById("add-modal");
    els.addSongForm = document.getElementById("addSongForm");
    els.addUrlInput = document.getElementById("addUrlInput");
    els.addTitleInput = document.getElementById("addTitleInput");
    els.addIntroInput = document.getElementById("addIntroInput");
    els.addCategoryInput = document.getElementById("addCategoryInput");
    els.addSubtitleInput = document.getElementById("addSubtitleInput");
    els.addSectionsInput = document.getElementById("addSectionsInput");
    els.addFormError = document.getElementById("addFormError");

    els.shareModal = document.getElementById("share-modal");
    els.shareSongInfo = document.getElementById("shareSongInfo");
    els.qrImage = document.getElementById("qrImage");
    els.qrFallback = document.getElementById("qrFallback");
    els.shareLocalNote = document.getElementById("shareLocalNote");
    els.shareUrlInput = document.getElementById("shareUrlInput");
    els.btnCopyShareUrl = document.getElementById("btnCopyShareUrl");
    els.copyStatus = document.getElementById("copyStatus");
  }

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // ignore quota/private mode errors
    }
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const min = Math.floor(s / 60);
    const rem = s % 60;
    return min + ":" + String(rem).padStart(2, "0");
  }

  function parseYoutubeId(raw) {
    const val = (raw || "").trim();
    if (!val) return "";
    if (/^[A-Za-z0-9_-]{11}$/.test(val)) return val;
    try {
      const url = new URL(val);
      if (url.hostname.includes("youtu.be")) {
        const seg = url.pathname.replace(/^\/+/, "").split("/")[0];
        if (/^[A-Za-z0-9_-]{11}$/.test(seg)) return seg;
      }
      const vParam = url.searchParams.get("v");
      if (vParam && /^[A-Za-z0-9_-]{11}$/.test(vParam)) return vParam;
      const parts = url.pathname.split("/").filter(Boolean);
      for (const prefix of ["shorts", "embed", "live"]) {
        const idx = parts.indexOf(prefix);
        if (idx >= 0 && parts[idx + 1] && /^[A-Za-z0-9_-]{11}$/.test(parts[idx + 1])) {
          return parts[idx + 1];
        }
      }
    } catch {
      // fall through to regex
    }
    const m = val.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : "";
  }

  function getSongBySlug(slug) {
    return state.songs.find((s) => s.slug === slug) || state.songs[0];
  }

  function getIntroStart(song) {
    if (!song) return 0;
    const custom = state.offsets[song.slug];
    if (typeof custom === "number" && !Number.isNaN(custom)) {
      return Math.max(0, Math.min(custom, Math.max(0, (song.endSec || song.durationSec || 600) - 2)));
    }
    return song.introEndSec || 0;
  }

  function getEffectiveStart(song) {
    if (!song) return 0;
    return state.skipIntro ? getIntroStart(song) : 0;
  }

  function getEffectiveEnd(song) {
    if (!song) return 60;
    return song.endSec || song.durationSec || 300;
  }

  function getSectionStart(song, idx) {
    const sec = song.sections[idx];
    if (!sec) return getEffectiveStart(song);
    if (idx === 0) return getEffectiveStart(song);
    return sec.startSec;
  }

  function getSectionEnd(song, idx) {
    const sec = song.sections[idx];
    if (!sec) return getEffectiveEnd(song);
    return sec.endSec || getEffectiveEnd(song);
  }

  function mergeAllSongs() {
    const base = Array.isArray(window.KALIMBA_SONGS) ? window.KALIMBA_SONGS.slice() : [];
    state.songs = base.concat(state.customSongs);
  }

  function parseInitialHash() {
    const hash = window.location.hash.replace(/^#/, "");
    if (!hash) return;
    const params = new URLSearchParams(hash);
    const ytParam = params.get("yt");
    if (ytParam) {
      const vid = parseYoutubeId(ytParam);
      if (vid) {
        const existing = state.songs.find((s) => s.id === vid);
        if (existing) {
          state.currentSlug = existing.slug;
        } else {
          const introSec = Math.max(0, Number(params.get("t") || 8) || 8);
          const customTitle = (params.get("title") || "공유된 칼림바 연습곡").trim();
          const slug = "shared-" + vid;
          const sharedSong = {
            slug,
            id: vid,
            title: customTitle,
            category: "basic",
            order: 900,
            uploadRank: 0,
            durationSec: 600,
            introEndSec: introSec,
            endSec: 590,
            subtitle: "공유 링크로 열린 곡",
            keyRange: "17음 칼림바",
            tip: "필요에 따라 시작점 조정 버튼으로 인트로 끝나는 초를 미세 조정할 수 있습니다.",
            sections: [{ label: "본 연주", startSec: introSec, endSec: 590, kind: "normal" }],
            isCustom: true
          };
          state.customSongs.push(sharedSong);
          saveJson(STORAGE_KEYS.custom, state.customSongs);
          mergeAllSongs();
          state.currentSlug = slug;
        }
      }
      return;
    }

    const songSlug = params.get("song");
    if (songSlug && state.songs.some((s) => s.slug === songSlug)) {
      state.currentSlug = songSlug;
    }
    const secIdx = Number(params.get("sec"));
    const current = getSongBySlug(state.currentSlug);
    if (!Number.isNaN(secIdx) && secIdx >= 0 && secIdx < current.sections.length) {
      state.activeSectionIndex = secIdx;
      state.lockedSectionIndex = secIdx;
    }
  }

  function syncUrlHash() {
    const song = getSongBySlug(state.currentSlug);
    if (!song) return;
    const nextHash = "#song=" + encodeURIComponent(song.slug) + "&sec=" + state.activeSectionIndex;
    if (window.location.hash !== nextHash) {
      history.replaceState(null, "", nextHash);
    }
  }

  /* Audio Synth for 17-key Kalimba & Count-in */
  function ensureAudioCtx() {
    if (!state.audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) state.audioCtx = new Ctx();
    }
    if (state.audioCtx && state.audioCtx.state === "suspended") {
      state.audioCtx.resume().catch(() => {});
    }
    return state.audioCtx;
  }

  function playKalimbaNote(freq, tineEl) {
    const ctx = ensureAudioCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.exponentialRampToValueAtTime(0.32, now + 0.008);
    master.gain.exponentialRampToValueAtTime(0.0008, now + 1.45);
    master.connect(ctx.destination);

    const osc1 = ctx.createOscillator();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(freq, now);
    osc1.connect(master);

    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.14, now);
    overGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.28);
    overGain.connect(ctx.destination);

    const osc2 = ctx.createOscillator();
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(freq * 2, now);
    osc2.connect(overGain);

    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.08, now);
    clickGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.035);
    clickGain.connect(ctx.destination);

    const osc3 = ctx.createOscillator();
    osc3.type = "sine";
    osc3.frequency.setValueAtTime(freq * 3.02, now);
    osc3.connect(clickGain);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    osc1.stop(now + 1.5);
    osc2.stop(now + 0.3);
    osc3.stop(now + 0.04);

    if (tineEl) {
      tineEl.classList.add("is-playing");
      window.setTimeout(() => tineEl.classList.remove("is-playing"), 260);
    }
  }

  function playWoodblockTick(isFinal) {
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(isFinal ? 1050 : 780, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.18, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  function renderTineBoard() {
    els.tineBoard.innerHTML = "";
    KALIMBA_TINES.forEach((tine) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tine-key" + (tine.hand === "center" ? " is-center" : "");
      btn.style.height = tine.h + "px";
      btn.dataset.pitch = tine.pitch;
      btn.setAttribute("aria-label", tine.solfege + " " + tine.pitch);

      const numSpan = document.createElement("span");
      numSpan.className = "tine-num";
      if (tine.dots > 0) {
        const dotsWrap = document.createElement("span");
        dotsWrap.className = "tine-dots";
        for (let i = 0; i < tine.dots; i += 1) {
          const dot = document.createElement("span");
          dot.className = "tine-dot";
          dotsWrap.appendChild(dot);
        }
        numSpan.appendChild(dotsWrap);
      }
      numSpan.appendChild(document.createTextNode(tine.num));

      const solfege = document.createElement("span");
      solfege.className = "tine-solfege";
      solfege.textContent = tine.solfege;

      const pitch = document.createElement("span");
      pitch.className = "tine-pitch";
      pitch.textContent = tine.pitch;

      btn.appendChild(numSpan);
      btn.appendChild(solfege);
      btn.appendChild(pitch);
      btn.addEventListener("click", () => playKalimbaNote(tine.freq, btn));
      els.tineBoard.appendChild(btn);
    });
  }

  function clearScaleTimers() {
    state.scaleTimers.forEach((id) => clearTimeout(id));
    state.scaleTimers = [];
  }

  function playMajorScale() {
    clearScaleTimers();
    const scalePitches = ["C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5"];
    scalePitches.forEach((pitch, idx) => {
      const timerId = window.setTimeout(() => {
        const tine = KALIMBA_TINES.find((t) => t.pitch === pitch);
        const btn = els.tineBoard.querySelector('[data-pitch="' + pitch + '"]');
        if (tine) playKalimbaNote(tine.freq, btn);
      }, idx * 420);
      state.scaleTimers.push(timerId);
    });
  }

  /* Rendering UI */
  function renderCategoryTabs() {
    const categories = window.KALIMBA_CATEGORIES || [];
    els.categoryTabs.innerHTML = "";
    categories.forEach((cat) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tab-btn" + (state.category === cat.key ? " active" : "");
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", state.category === cat.key ? "true" : "false");
      btn.textContent = cat.label;
      btn.addEventListener("click", () => {
        state.category = cat.key;
        renderCategoryTabs();
        renderSongList();
      });
      els.categoryTabs.appendChild(btn);
    });
  }

  function updateProgressCount() {
    const total = state.songs.length;
    const doneCount = state.songs.filter((s) => Boolean(state.doneMap[s.slug])).length;
    els.progressText.textContent = "연습 완료 " + doneCount + " / " + total + "곡";
  }

  function createSongCardElement(song) {
    const card = document.createElement("div");
    card.className = "song-card" + (song.slug === state.currentSlug ? " active" : "");
    card.setAttribute("role", "listitem");
    card.tabIndex = 0;

    const thumbWrap = document.createElement("div");
    thumbWrap.className = "song-thumb-wrap";

    const img = document.createElement("img");
    img.className = "song-thumb";
    img.src = "https://i.ytimg.com/vi/" + song.id + "/mqdefault.jpg";
    img.alt = song.title + " 영상 미리보기";
    img.loading = "lazy";
    img.addEventListener("error", () => {
      img.style.display = "none";
    });

    const startBadge = document.createElement("span");
    startBadge.className = "thumb-start-badge";
    startBadge.textContent = formatTime(getIntroStart(song)) + " 시작";

    const durBadge = document.createElement("span");
    durBadge.className = "thumb-dur-badge";
    durBadge.textContent = formatTime(song.durationSec || 0);

    thumbWrap.appendChild(img);
    thumbWrap.appendChild(startBadge);
    if (song.durationSec) thumbWrap.appendChild(durBadge);

    const info = document.createElement("div");
    info.className = "song-info";

    const title = document.createElement("h3");
    title.className = "song-card-title";
    title.textContent = song.title;

    const sub = document.createElement("p");
    sub.className = "song-card-sub";
    sub.textContent = song.subtitle;

    const meta = document.createElement("span");
    meta.className = "song-card-meta";
    const stepText = song.sections.length + "구간";
    meta.textContent = (song.channel || CATEGORY_LABELS[song.category] || "연습곡") + " · " + stepText;

    info.appendChild(title);
    info.appendChild(sub);
    info.appendChild(meta);

    const actionsWrap = document.createElement("div");
    actionsWrap.className = "song-card-actions";

    if (song.isCustom) {
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn-del-custom";
      delBtn.textContent = "삭제";
      delBtn.title = "추가한 곡 삭제";
      delBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        deleteCustomSong(song.slug);
      });
      actionsWrap.appendChild(delBtn);
    }

    const doneBtn = document.createElement("button");
    doneBtn.type = "button";
    const isDone = Boolean(state.doneMap[song.slug]);
    doneBtn.className = "btn-done-toggle" + (isDone ? " done" : "");
    doneBtn.textContent = isDone ? "✓ 완료" : "완료";
    doneBtn.setAttribute("aria-pressed", isDone ? "true" : "false");
    doneBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleSongDone(song.slug);
    });
    actionsWrap.appendChild(doneBtn);

    card.appendChild(thumbWrap);
    card.appendChild(info);
    card.appendChild(actionsWrap);

    const openSong = () => selectSong(song.slug, 0, true);
    card.addEventListener("click", openSong);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openSong();
      }
    });

    return card;
  }

  function renderSongList() {
    const q = state.search.trim().toLowerCase();
    let list = state.songs.filter((song) => {
      if (state.category === "todo" && state.doneMap[song.slug]) return false;
      if (state.category !== "all" && state.category !== "todo" && song.category !== state.category) {
        return false;
      }
      if (!q) return true;
      return (
        song.title.toLowerCase().includes(q) ||
        (song.channel || "").toLowerCase().includes(q) ||
        (song.subtitle || "").toLowerCase().includes(q) ||
        (song.keyRange || "").toLowerCase().includes(q)
      );
    });

    if (state.sortBy === "recent") {
      list.sort((a, b) => (a.uploadRank ?? 999) - (b.uploadRank ?? 999));
    } else {
      list.sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    }

    els.songList.innerHTML = "";
    if (!list.length) {
      const empty = document.createElement("p");
      empty.className = "empty-list-msg";
      empty.textContent = "조건에 맞는 연습곡이 없습니다.";
      els.songList.appendChild(empty);
      return;
    }

    if (state.category === "all" && state.sortBy === "recommended" && !q) {
      const groupOrder = ["basic", "ost", "extra", "guide"];
      groupOrder.forEach((catKey) => {
        const items = list.filter((s) => s.category === catKey);
        if (!items.length) return;
        const heading = document.createElement("div");
        heading.className = "list-group-heading";
        heading.textContent = CATEGORY_GROUP_TITLES[catKey] + " (" + items.length + ")";
        els.songList.appendChild(heading);
        items.forEach((song) => els.songList.appendChild(createSongCardElement(song)));
      });
      const extra = list.filter((s) => !groupOrder.includes(s.category));
      extra.forEach((song) => els.songList.appendChild(createSongCardElement(song)));
    } else {
      list.forEach((song) => els.songList.appendChild(createSongCardElement(song)));
    }
  }

  function renderStageMeta() {
    const song = getSongBySlug(state.currentSlug);
    if (!song) return;
    const effectiveStart = getEffectiveStart(song);
    const effectiveEnd = getEffectiveEnd(song);

    els.stageCategoryBadge.textContent = CATEGORY_LABELS[song.category] || "연습곡";
    els.stageKeyRange.textContent = (song.channel ? song.channel + " · " : "") + (song.keyRange || "");
    els.stageTitle.textContent = song.title;
    els.stageTip.textContent = song.tip || song.subtitle || "";

    const ytUrl = "https://www.youtube.com/watch?v=" + song.id + "&t=" + Math.floor(effectiveStart) + "s";
    els.btnOpenYoutube.href = ytUrl;
    els.btnFileFallbackYt.href = ytUrl;
    els.btnFileFallbackYt.textContent = "유튜브에서 " + formatTime(effectiveStart) + "부터 바로 열기 ↗";

    const introText = formatTime(getIntroStart(song));
    els.btnSkipIntro.textContent = state.skipIntro ? "인트로 생략 " + introText + "~" : "인트로 포함 0:00~";
    els.btnSkipIntro.classList.toggle("active", state.skipIntro);
    els.btnSkipIntro.setAttribute("aria-pressed", state.skipIntro ? "true" : "false");
    els.offsetCurrentText.textContent = introText;
    els.btnOffsetReset.textContent = "기본값(" + formatTime(song.introEndSec || 0) + ") 복원";

    els.timeEnd.textContent = formatTime(effectiveEnd);
    const doneBtnText = state.doneMap[song.slug] ? "✓ 연습 완료됨" : "✓ 연습 완료 표시";
    els.btnMarkDoneBanner.textContent = doneBtnText;
  }

  function renderSectionPills() {
    const song = getSongBySlug(state.currentSlug);
    if (!song) return;
    els.sectionPills.innerHTML = "";
    song.sections.forEach((sec, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn-section" + (idx === state.activeSectionIndex ? " active" : "");
      btn.dataset.sectionIndex = String(idx);

      const labelSpan = document.createElement("span");
      labelSpan.textContent = sec.label;

      const timeSpan = document.createElement("span");
      timeSpan.className = "sec-time";
      timeSpan.textContent = formatTime(getSectionStart(song, idx));

      btn.appendChild(labelSpan);
      btn.appendChild(timeSpan);
      btn.addEventListener("click", () => jumpToSection(idx));
      els.sectionPills.appendChild(btn);
    });
  }

  function renderTimelineSegments() {
    const song = getSongBySlug(state.currentSlug);
    if (!song) return;
    const start = getEffectiveStart(song);
    const end = getEffectiveEnd(song);
    const span = Math.max(1, end - start);

    els.timelineSegments.innerHTML = "";
    song.sections.forEach((sec, idx) => {
      const segStart = Math.max(start, getSectionStart(song, idx));
      const segEnd = Math.min(end, getSectionEnd(song, idx));
      const pct = Math.max(0, ((segEnd - segStart) / span) * 100);
      const seg = document.createElement("div");
      seg.className = "timeline-seg" + (idx === state.activeSectionIndex ? " active" : "");
      seg.style.width = pct + "%";
      seg.title = sec.label + " (" + formatTime(segStart) + ")";
      els.timelineSegments.appendChild(seg);
    });

    updateTimelineLoopHighlight();
    updateTimelinePosition(state.currentTime || start);
  }

  function updateTimelineLoopHighlight() {
    const song = getSongBySlug(state.currentSlug);
    if (!song) return;
    const start = getEffectiveStart(song);
    const end = getEffectiveEnd(song);
    const span = Math.max(1, end - start);

    if (state.loopMode === "section") {
      const idx = Math.min(state.lockedSectionIndex, song.sections.length - 1);
      const sec = song.sections[idx];
      const sStart = Math.max(start, getSectionStart(song, idx));
      const sEnd = Math.min(end, getSectionEnd(song, idx));
      const leftPct = Math.max(0, Math.min(100, ((sStart - start) / span) * 100));
      const widthPct = Math.max(2, Math.min(100 - leftPct, ((sEnd - sStart) / span) * 100));
      els.timelineLoopRange.hidden = false;
      els.timelineLoopRange.style.left = leftPct + "%";
      els.timelineLoopRange.style.width = widthPct + "%";
      els.timelineLoopLabel.textContent = sec ? "구간 반복: " + sec.label : "구간 반복 중";
    } else if (state.loopMode === "song") {
      els.timelineLoopRange.hidden = false;
      els.timelineLoopRange.style.left = "0%";
      els.timelineLoopRange.style.width = "100%";
      els.timelineLoopLabel.textContent = "곡 반복 중";
    } else {
      els.timelineLoopRange.hidden = true;
      els.timelineLoopLabel.textContent = "";
    }
  }

  function updateTimelinePosition(sec) {
    const song = getSongBySlug(state.currentSlug);
    if (!song) return;
    const start = getEffectiveStart(song);
    const end = getEffectiveEnd(song);
    const span = Math.max(1, end - start);
    const clamped = Math.max(start, Math.min(end, sec));
    const pct = Math.max(0, Math.min(100, ((clamped - start) / span) * 100));

    els.timelinePlayhead.style.left = "calc(" + pct + "% - 2px)";
    els.timeCurrent.textContent = formatTime(sec);
    els.timelineBar.setAttribute("aria-valuenow", String(Math.round(pct)));
  }

  function updateActiveSectionHighlight(idx) {
    if (state.activeSectionIndex === idx) return;
    state.activeSectionIndex = idx;
    const pillButtons = els.sectionPills.querySelectorAll(".btn-section");
    pillButtons.forEach((btn, i) => btn.classList.toggle("active", i === idx));
    const segs = els.timelineSegments.querySelectorAll(".timeline-seg");
    segs.forEach((seg, i) => seg.classList.toggle("active", i === idx));
    syncUrlHash();
  }

  function updatePlayButtonUI() {
    els.btnPlayPause.textContent = state.isPlaying ? "⏸ 일시정지" : "▶ 재생";
  }

  /* Playback & Count-In */
  function cancelCountIn() {
    if (state.countInTimer) {
      clearInterval(state.countInTimer);
      state.countInTimer = null;
    }
    els.countinOverlay.hidden = true;
  }

  function runWithOptionalCountIn(action) {
    cancelCountIn();
    if (!state.countIn) {
      action();
      return;
    }
    let remaining = 3;
    els.countinNum.textContent = String(remaining);
    els.countinOverlay.hidden = false;
    playWoodblockTick(false);

    state.countInTimer = window.setInterval(() => {
      remaining -= 1;
      if (remaining > 0) {
        els.countinNum.textContent = String(remaining);
        playWoodblockTick(false);
      } else {
        cancelCountIn();
        playWoodblockTick(true);
        action();
      }
    }, 900);
  }

  function loadCurrentVideo(startSec, autoplay) {
    const song = getSongBySlug(state.currentSlug);
    if (!song) return;
    els.completeBanner.hidden = true;
    state.currentTime = startSec;
    state.songLoadedAt = Date.now();
    updateTimelinePosition(startSec);

    if (!state.playerReady || !state.player) return;

    if (autoplay) {
      state.player.loadVideoById({ videoId: song.id, startSeconds: startSec });
    } else {
      state.player.cueVideoById({ videoId: song.id, startSeconds: startSec });
    }
  }

  function selectSong(slug, sectionIdx = 0, autoplay = true) {
    const song = getSongBySlug(slug);
    if (!song) return;
    cancelCountIn();
    stopTickLoop();
    state.isPlaying = false;
    updatePlayButtonUI();
    state.currentSlug = song.slug;
    const targetIdx = Math.max(0, Math.min(sectionIdx, song.sections.length - 1));
    state.activeSectionIndex = targetIdx;
    state.lockedSectionIndex = targetIdx;

    renderStageMeta();
    renderSectionPills();
    renderTimelineSegments();
    renderSongList();
    syncUrlHash();

    const startSec = getSectionStart(song, targetIdx);
    if (autoplay) {
      runWithOptionalCountIn(() => loadCurrentVideo(startSec, true));
    } else {
      loadCurrentVideo(startSec, false);
    }
  }

  function jumpToSection(idx) {
    const song = getSongBySlug(state.currentSlug);
    if (!song || idx < 0 || idx >= song.sections.length) return;
    els.completeBanner.hidden = true;
    state.lockedSectionIndex = idx;
    updateActiveSectionHighlight(idx);
    updateTimelineLoopHighlight();

    const startSec = getSectionStart(song, idx);
    runWithOptionalCountIn(() => {
      state.currentTime = startSec;
      state.songLoadedAt = Date.now();
      updateTimelinePosition(startSec);
      if (state.playerReady && state.player) {
        state.player.seekTo(startSec, true);
        state.player.playVideo();
      }
    });
  }

  function togglePlayPause() {
    if (!state.playerReady || !state.player) return;
    if (state.isPlaying) {
      cancelCountIn();
      state.player.pauseVideo();
    } else {
      els.completeBanner.hidden = true;
      const song = getSongBySlug(state.currentSlug);
      const start = getEffectiveStart(song);
      const end = getEffectiveEnd(song);
      const cur = state.player.getCurrentTime ? state.player.getCurrentTime() : state.currentTime;
      const needResetToStart = cur >= end - 0.5 || (state.skipIntro && cur < start - 0.8);
      runWithOptionalCountIn(() => {
        if (needResetToStart) {
          state.songLoadedAt = Date.now();
          state.player.seekTo(start, true);
        }
        state.player.playVideo();
      });
    }
  }

  function restartCurrentScope() {
    const song = getSongBySlug(state.currentSlug);
    if (!song) return;
    els.completeBanner.hidden = true;
    const targetSec =
      state.loopMode === "section"
        ? getSectionStart(song, state.lockedSectionIndex)
        : getEffectiveStart(song);

    runWithOptionalCountIn(() => {
      state.currentTime = targetSec;
      state.songLoadedAt = Date.now();
      updateTimelinePosition(targetSec);
      if (state.playerReady && state.player) {
        state.player.seekTo(targetSec, true);
        state.player.playVideo();
      }
    });
  }

  function stepSeconds(delta) {
    if (!state.playerReady || !state.player) return;
    const song = getSongBySlug(state.currentSlug);
    const minSec = getEffectiveStart(song);
    const maxSec = getEffectiveEnd(song);
    const cur = state.player.getCurrentTime ? state.player.getCurrentTime() : state.currentTime;
    const next = Math.max(minSec, Math.min(maxSec - 0.5, cur + delta));
    state.currentTime = next;
    updateTimelinePosition(next);
    state.player.seekTo(next, true);
  }

  function setLoopMode(mode) {
    state.loopMode = mode;
    if (mode === "section") {
      state.lockedSectionIndex = state.activeSectionIndex;
    }
    els.loopButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.loop === mode);
    });
    updateTimelineLoopHighlight();
  }

  function cycleLoopMode() {
    const order = ["off", "section", "song"];
    const next = order[(order.indexOf(state.loopMode) + 1) % order.length];
    setLoopMode(next);
  }

  function setPlaybackRate(rate) {
    state.playbackRate = rate;
    els.rateButtons.forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.rate) === rate);
    });
    if (state.playerReady && state.player && typeof state.player.setPlaybackRate === "function") {
      state.player.setPlaybackRate(rate);
    }
  }

  function deleteCustomSong(slug) {
    state.customSongs = state.customSongs.filter((s) => s.slug !== slug);
    saveJson(STORAGE_KEYS.custom, state.customSongs);
    delete state.doneMap[slug];
    saveJson(STORAGE_KEYS.done, state.doneMap);
    mergeAllSongs();
    updateProgressCount();
    if (state.currentSlug === slug) {
      selectSong("nabiya", 0, false);
    } else {
      renderSongList();
    }
  }

  function toggleSongDone(slug) {
    if (state.doneMap[slug]) {
      delete state.doneMap[slug];
    } else {
      state.doneMap[slug] = true;
    }
    saveJson(STORAGE_KEYS.done, state.doneMap);
    updateProgressCount();
    renderStageMeta();
    renderSongList();
  }

  function updateOffsetForCurrent(newSec) {
    const song = getSongBySlug(state.currentSlug);
    if (!song) return;
    const maxAllowed = Math.max(0, getEffectiveEnd(song) - 3);
    const clamped = Math.max(0, Math.min(maxAllowed, Math.round(newSec)));
    state.offsets[song.slug] = clamped;
    saveJson(STORAGE_KEYS.offsets, state.offsets);
    state.skipIntro = true;
    renderStageMeta();
    renderSectionPills();
    renderTimelineSegments();
    renderSongList();
    if (state.playerReady && state.player) {
      state.currentTime = clamped;
      state.songLoadedAt = Date.now();
      state.player.seekTo(clamped, true);
    }
  }

  /* Tick loop (200ms) */
  function startTickLoop() {
    stopTickLoop();
    state.tickTimer = window.setInterval(tickPlayhead, 200);
  }

  function stopTickLoop() {
    if (state.tickTimer) {
      clearInterval(state.tickTimer);
      state.tickTimer = null;
    }
  }

  function findSectionIndexAtTime(song, sec) {
    for (let i = song.sections.length - 1; i >= 0; i -= 1) {
      if (sec >= getSectionStart(song, i) - 0.35) {
        return i;
      }
    }
    return 0;
  }

  function tickPlayhead() {
    if (!state.playerReady || !state.player || !state.isPlaying) return;
    const song = getSongBySlug(state.currentSlug);
    if (!song) return;

    const cur = state.player.getCurrentTime();
    const now = Date.now();
    const effectiveStart = getEffectiveStart(song);
    const effectiveEnd = getEffectiveEnd(song);

    if (
      state.skipIntro &&
      now - state.songLoadedAt < 5000 &&
      cur < effectiveStart - 0.8 &&
      now - state.lastIntroGuardAt > 1200
    ) {
      state.lastIntroGuardAt = now;
      state.player.seekTo(effectiveStart, true);
      return;
    }

    state.currentTime = cur;
    updateTimelinePosition(cur);

    const detectedIdx = findSectionIndexAtTime(song, cur);
    if (state.loopMode !== "section") {
      updateActiveSectionHighlight(detectedIdx);
    }

    if (state.loopMode === "section") {
      const idx = Math.min(state.lockedSectionIndex, song.sections.length - 1);
      const secStart = getSectionStart(song, idx);
      const secEnd = getSectionEnd(song, idx);
      if (cur >= secEnd - 0.25 && now - state.lastLoopSeekAt > 1200) {
        state.lastLoopSeekAt = now;
        state.player.seekTo(secStart, true);
      }
    } else if (state.loopMode === "song") {
      if (cur >= effectiveEnd - 0.3 && now - state.lastLoopSeekAt > 1200) {
        state.lastLoopSeekAt = now;
        state.songLoadedAt = now;
        state.player.seekTo(effectiveStart, true);
      }
    } else if (cur >= effectiveEnd - 0.25) {
      state.player.pauseVideo();
      els.completeBanner.hidden = false;
    }
  }

  /* YouTube API Setup */
  function setupYouTubeIframeApi() {
    if (window.location.protocol === "file:") {
      els.fileNotice.hidden = false;
    }

    window.onYouTubeIframeAPIReady = function () {
      const song = getSongBySlug(state.currentSlug);
      const startSec = getSectionStart(song, state.activeSectionIndex);
      const playerVars = {
        start: Math.floor(startSec),
        rel: 0,
        modestbranding: 1,
        playsinline: 1,
        iv_load_policy: 3,
        controls: 0,
        disablekb: 1
      };
      if (window.location.protocol.startsWith("http")) {
        playerVars.origin = window.location.origin;
      }

      state.player = new window.YT.Player("yt-player", {
        videoId: song.id,
        playerVars,
        events: {
          onReady: () => {
            state.playerReady = true;
            state.songLoadedAt = Date.now();
            state.player.cueVideoById({ videoId: song.id, startSeconds: Math.floor(startSec) });
          },
          onStateChange: (e) => {
            const YTState = window.YT.PlayerState;
            if (e.data === YTState.PLAYING) {
              state.isPlaying = true;
              els.completeBanner.hidden = true;
              if (typeof state.player.setPlaybackRate === "function") {
                state.player.setPlaybackRate(state.playbackRate);
              }
              const activeSong = getSongBySlug(state.currentSlug);
              if (activeSong && activeSong.isCustom && (!activeSong.durationSec || activeSong.durationSec === 600)) {
                const realDur = state.player.getDuration();
                if (realDur > 20) {
                  activeSong.durationSec = Math.round(realDur);
                  activeSong.endSec = Math.max(getEffectiveStart(activeSong) + 10, Math.round(realDur) - 10);
                  if (activeSong.sections.length === 1) {
                    activeSong.sections[0].endSec = activeSong.endSec;
                  }
                  renderStageMeta();
                  renderTimelineSegments();
                }
              }
              updatePlayButtonUI();
              startTickLoop();
            } else if (e.data === YTState.PAUSED) {
              state.isPlaying = false;
              updatePlayButtonUI();
              stopTickLoop();
            } else if (e.data === YTState.ENDED) {
              state.isPlaying = false;
              updatePlayButtonUI();
              stopTickLoop();
              const activeSong = getSongBySlug(state.currentSlug);
              if (state.loopMode === "song" && activeSong) {
                state.player.seekTo(getEffectiveStart(activeSong), true);
                state.player.playVideo();
              } else if (state.loopMode === "section" && activeSong) {
                state.player.seekTo(getSectionStart(activeSong, state.lockedSectionIndex), true);
                state.player.playVideo();
              } else {
                els.completeBanner.hidden = false;
              }
            }
          }
        }
      });
    };

    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(tag);
  }

  /* Modals & Popovers */
  function openModal(el) {
    el.hidden = false;
  }

  function closeModal(el) {
    el.hidden = true;
  }

  function openShareModal() {
    const song = getSongBySlug(state.currentSlug);
    const shareUrl = new URL(window.location.href);
    shareUrl.hash = "#song=" + encodeURIComponent(song.slug) + "&sec=" + state.activeSectionIndex;
    const urlStr = shareUrl.toString();

    els.shareSongInfo.textContent =
      song.title + " (" + (song.sections[state.activeSectionIndex]?.label || "본 연주") + ")";
    els.shareUrlInput.value = urlStr;
    els.copyStatus.textContent = "";

    const isLocal =
      window.location.protocol === "file:" ||
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";
    els.shareLocalNote.hidden = !isLocal;

    els.qrFallback.hidden = true;
    els.qrImage.hidden = false;
    els.qrImage.onerror = () => {
      els.qrImage.hidden = true;
      els.qrFallback.hidden = false;
    };
    els.qrImage.src =
      "https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=" + encodeURIComponent(urlStr);

    openModal(els.shareModal);
  }

  function parseCustomSections(rawText, introSec, fallbackEnd) {
    const text = (rawText || "").trim();
    if (!text) {
      return [{ label: "본 연주", startSec: introSec, endSec: fallbackEnd, kind: "normal" }];
    }
    const items = text
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const eqIdx = part.lastIndexOf("=");
        if (eqIdx < 1) return null;
        const label = part.slice(0, eqIdx).trim();
        const rawSec = part.slice(eqIdx + 1).trim();
        let sec = 0;
        if (rawSec.includes(":")) {
          const [m, s] = rawSec.split(":").map(Number);
          sec = (m || 0) * 60 + (s || 0);
        } else {
          sec = Number(rawSec);
        }
        if (!label || Number.isNaN(sec) || sec < 0) return null;
        return { label, startSec: Math.floor(sec), endSec: fallbackEnd, kind: "normal" };
      })
      .filter(Boolean)
      .sort((a, b) => a.startSec - b.startSec);

    if (!items.length) {
      return [{ label: "본 연주", startSec: introSec, endSec: fallbackEnd, kind: "normal" }];
    }

    for (let i = 0; i < items.length - 1; i += 1) {
      items[i].endSec = Math.max(items[i].startSec + 5, items[i + 1].startSec);
    }
    items[items.length - 1].endSec = Math.max(items[items.length - 1].startSec + 10, fallbackEnd);
    return items;
  }

  function handleAddSongSubmit(e) {
    e.preventDefault();
    els.addFormError.hidden = true;

    const vid = parseYoutubeId(els.addUrlInput.value);
    const title = els.addTitleInput.value.trim();
    const introSec = Math.max(0, Number(els.addIntroInput.value || 8) || 0);
    const category = els.addCategoryInput.value || "basic";
    const subtitle = els.addSubtitleInput.value.trim() || "직접 추가한 칼림바 연습곡";

    if (!vid) {
      els.addFormError.textContent = "올바른 유튜브 주소 또는 11자리 영상 ID를 입력해 주세요.";
      els.addFormError.hidden = false;
      return;
    }
    if (!title) {
      els.addFormError.textContent = "곡 제목을 입력해 주세요.";
      els.addFormError.hidden = false;
      return;
    }

    const fallbackEnd = Math.max(introSec + 180, 600);
    const sections = parseCustomSections(els.addSectionsInput.value, introSec, fallbackEnd);
    const slug = "custom-" + vid + "-" + Date.now().toString(36);
    const newSong = {
      slug,
      id: vid,
      title,
      category,
      order: 950 + state.customSongs.length,
      uploadRank: 0,
      durationSec: 600,
      introEndSec: introSec,
      endSec: fallbackEnd,
      subtitle,
      keyRange: "사용자 추가 곡",
      tip: "시작점 조정 버튼으로 인트로가 끝나는 정확한 초를 언제든 다시 맞출 수 있습니다.",
      sections,
      isCustom: true
    };

    state.customSongs.unshift(newSong);
    saveJson(STORAGE_KEYS.custom, state.customSongs);
    mergeAllSongs();
    updateProgressCount();

    els.addSongForm.reset();
    els.addIntroInput.value = "8";
    closeModal(els.addModal);
    state.category = "all";
    renderCategoryTabs();
    selectSong(slug, 0, true);
  }

  /* Event Bindings */
  function bindEvents() {
    els.btnToggleKalimba.addEventListener("click", () => {
      const willOpen = els.kalimbaPanel.hidden;
      els.kalimbaPanel.hidden = !willOpen;
      els.btnToggleKalimba.setAttribute("aria-expanded", willOpen ? "true" : "false");
    });

    els.btnCloseKalimba.addEventListener("click", () => {
      els.kalimbaPanel.hidden = true;
      els.btnToggleKalimba.setAttribute("aria-expanded", "false");
    });

    els.btnPlayScale.addEventListener("click", playMajorScale);

    els.btnFocusMode.addEventListener("click", () => {
      state.focusMode = !state.focusMode;
      document.body.classList.toggle("focus-mode", state.focusMode);
      els.btnFocusMode.setAttribute("aria-pressed", state.focusMode ? "true" : "false");
      els.btnFocusMode.textContent = state.focusMode ? "목록 다시 보기" : "연주 집중 모드";
    });

    els.btnPlayPause.addEventListener("click", togglePlayPause);
    els.btnRestart.addEventListener("click", restartCurrentScope);
    els.btnBack5.addEventListener("click", () => stepSeconds(-5));
    els.btnFwd5.addEventListener("click", () => stepSeconds(5));

    els.loopButtons.forEach((btn) => {
      btn.addEventListener("click", () => setLoopMode(btn.dataset.loop));
    });

    els.rateButtons.forEach((btn) => {
      btn.addEventListener("click", () => setPlaybackRate(Number(btn.dataset.rate)));
    });

    els.btnSkipIntro.addEventListener("click", () => {
      state.skipIntro = !state.skipIntro;
      renderStageMeta();
      renderSectionPills();
      renderTimelineSegments();
      if (state.skipIntro && state.playerReady && state.player && state.player.getCurrentTime) {
        const song = getSongBySlug(state.currentSlug);
        const start = getEffectiveStart(song);
        if (state.player.getCurrentTime() < start - 0.5) {
          state.songLoadedAt = Date.now();
          state.player.seekTo(start, true);
        }
      }
    });

    els.btnStartOffsetMenu.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = els.startOffsetPopover.hidden;
      els.startOffsetPopover.hidden = !willOpen;
      els.btnStartOffsetMenu.setAttribute("aria-expanded", willOpen ? "true" : "false");
    });

    document.addEventListener("click", (e) => {
      if (
        !els.startOffsetPopover.hidden &&
        !els.startOffsetPopover.contains(e.target) &&
        e.target !== els.btnStartOffsetMenu
      ) {
        els.startOffsetPopover.hidden = true;
        els.btnStartOffsetMenu.setAttribute("aria-expanded", "false");
      }
    });

    els.btnOffsetMinus.addEventListener("click", () => {
      const song = getSongBySlug(state.currentSlug);
      updateOffsetForCurrent(getIntroStart(song) - 1);
    });

    els.btnOffsetPlus.addEventListener("click", () => {
      const song = getSongBySlug(state.currentSlug);
      updateOffsetForCurrent(getIntroStart(song) + 1);
    });

    els.btnOffsetSetHere.addEventListener("click", () => {
      const cur =
        state.playerReady && state.player && state.player.getCurrentTime
          ? state.player.getCurrentTime()
          : state.currentTime;
      updateOffsetForCurrent(cur);
    });

    els.btnOffsetReset.addEventListener("click", () => {
      const song = getSongBySlug(state.currentSlug);
      if (!song) return;
      delete state.offsets[song.slug];
      saveJson(STORAGE_KEYS.offsets, state.offsets);
      state.skipIntro = true;
      renderStageMeta();
      renderSectionPills();
      renderTimelineSegments();
      renderSongList();
    });

    els.btnCountIn.addEventListener("click", () => {
      state.countIn = !state.countIn;
      els.btnCountIn.classList.toggle("active", state.countIn);
      els.btnCountIn.setAttribute("aria-pressed", state.countIn ? "true" : "false");
    });

    els.timelineBar.addEventListener("click", (e) => {
      const rect = els.timelineBar.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const song = getSongBySlug(state.currentSlug);
      const start = getEffectiveStart(song);
      const end = getEffectiveEnd(song);
      const target = start + ratio * (end - start);
      state.currentTime = target;
      updateTimelinePosition(target);
      if (state.playerReady && state.player) {
        state.player.seekTo(target, true);
      }
    });

    els.btnReplaySong.addEventListener("click", restartCurrentScope);
    els.btnMarkDoneBanner.addEventListener("click", () => toggleSongDone(state.currentSlug));
    els.btnNextSong.addEventListener("click", () => {
      const ordered = state.songs.slice().sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
      const idx = ordered.findIndex((s) => s.slug === state.currentSlug);
      const next = ordered[(idx + 1) % ordered.length];
      if (next) selectSong(next.slug, 0, true);
    });

    els.btnJumpFirstStep.addEventListener("click", () => {
      selectSong("first-step", 0, true);
    });

    els.searchInput.addEventListener("input", () => {
      state.search = els.searchInput.value;
      renderSongList();
    });

    els.btnSortToggle.addEventListener("click", () => {
      state.sortBy = state.sortBy === "recommended" ? "recent" : "recommended";
      const isRecent = state.sortBy === "recent";
      els.btnSortToggle.setAttribute("aria-pressed", isRecent ? "true" : "false");
      els.btnSortToggle.textContent = isRecent ? "최신 등록순" : "추천 진도순";
      renderSongList();
    });

    els.btnOpenAddModal.addEventListener("click", () => {
      els.addFormError.hidden = true;
      openModal(els.addModal);
      els.addUrlInput.focus();
    });

    els.btnOpenShareModal.addEventListener("click", openShareModal);
    els.addSongForm.addEventListener("submit", handleAddSongSubmit);

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = document.getElementById(btn.dataset.closeModal);
        if (target) closeModal(target);
      });
    });

    [els.addModal, els.shareModal].forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeModal(backdrop);
      });
    });

    els.btnCopyShareUrl.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(els.shareUrlInput.value);
        els.copyStatus.textContent = "주소를 클립보드에 복사했습니다.";
      } catch {
        els.shareUrlInput.select();
        document.execCommand("copy");
        els.copyStatus.textContent = "주소를 선택해 복사했습니다.";
      }
    });

    document.addEventListener("keydown", (e) => {
      const tag = document.activeElement ? document.activeElement.tagName : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (!els.addModal.hidden || !els.shareModal.hidden) {
        if (e.key === "Escape") {
          closeModal(els.addModal);
          closeModal(els.shareModal);
        }
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        togglePlayPause();
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        restartCurrentScope();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepSeconds(-5);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        stepSeconds(5);
      } else if (e.key === "l" || e.key === "L") {
        e.preventDefault();
        cycleLoopMode();
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        els.btnFocusMode.click();
      } else if (/^[1-9]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        const song = getSongBySlug(state.currentSlug);
        if (song && idx < song.sections.length) {
          e.preventDefault();
          jumpToSection(idx);
        }
      }
    });
  }

  function init() {
    cacheDom();
    state.doneMap = loadJson(STORAGE_KEYS.done, {});
    state.offsets = loadJson(STORAGE_KEYS.offsets, {});
    state.customSongs = loadJson(STORAGE_KEYS.custom, []);
    mergeAllSongs();
    parseInitialHash();

    renderTineBoard();
    renderCategoryTabs();
    updateProgressCount();
    renderStageMeta();
    renderSectionPills();
    renderTimelineSegments();
    renderSongList();
    bindEvents();
    setupYouTubeIframeApi();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
