// 칼림바 정원 — 연주 시각(raw)은 보존하고 기보용 위치만 정수 tick으로 바꾼다.
(function (root) {
  "use strict";

  const VERSION = 1, B = 48, CHORD_TOL = 0.12;
  const MAX_CACHE = 16, cache = new Map();

  function atOrBefore(starts, x) {
    let lo = 0, hi = starts.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (starts[mid] <= x) lo = mid + 1;
      else hi = mid;
    }
    return lo - 1;
  }

  function toMusical(chart, raw) {
    const g = chart.introPulses;
    if (!g || raw < 0) return raw - (chart.barOffset || 0);
    const last = g.length - 1;
    if (raw >= g[last]) return last + (raw - g[last]);
    const k = atOrBefore(g, raw);
    return k + (raw - g[k]) / (g[k + 1] - g[k]);
  }

  function toRaw(chart, m) {
    const g = chart.introPulses;
    if (!g || m < 0) return m + (chart.barOffset || 0);
    const last = g.length - 1;
    if (m >= last) return g[last] + (m - last);
    const k = Math.floor(m);
    return g[k] + (m - k) * (g[k + 1] - g[k]);
  }

  function isDownbeatPulse(chart, i) {
    const s = chart.meterRestartBeat;
    return (i - (s != null && i >= s ? s : 0)) % chart.meter === 0;
  }

  function pitchInfo(number, alter = 0) {
    const step = number - 1, ix = (step % 7 + 7) % 7, octave = Math.floor(step / 7);
    return {
      step, digit: ix + 1, octave, dots: Math.abs(octave), dotsAbove: octave > 0,
      accidental: alter > 0 ? "♯" : alter < 0 ? "♭" : "", letter: "CDEFGAB"[ix],
      ledgerAbove: Math.max(0, Math.floor((step - 10) / 2)),
      ledgerBelow: Math.max(0, Math.floor((2 - step) / 2))
    };
  }

  function samePitch(a, b) {
    return a.number === b.number && a.alter === b.alter;
  }

  // 꾸밈음을 먼저 떼어야 짧은 앞꾸밈음이 굴림 화음으로 합쳐지지 않는다.
  function groupNotes(notes) {
    const next = [null, null];
    for (let i = notes.length - 1; i >= 0; --i) {
      const a = notes[i], b = next[a.v];
      a.grace = !!b && a.mLen < 0.2 && b.m - a.m < 0.2 && !samePitch(a, b);
      next[a.v] = a;
    }
    const groups = [], pending = [[], []];
    for (const a of notes) {
      if (a.grace) {
        pending[a.v].push(a);
        continue;
      }
      let group = groups[groups.length - 1];
      if (!group || a.raw - group.raw > CHORD_TOL + 1e-12) {
        group = { raw: a.raw, m: a.m, parts: [null, null] };
        groups.push(group);
      }
      const part = group.parts[a.v] ||= { notes: [], graces: [] };
      part.notes.push(a);
      part.graces.push(...pending[a.v]);
      pending[a.v] = [];
    }
    return groups;
  }

  function hasSwing(notes) {
    const f = notes.map(n => n.m - Math.floor(n.m)).filter(x => x > 0.2 && x < 0.85);
    if (f.length < 8) return false;
    f.sort((a, b) => a - b);
    const med = (f[(f.length - 1) >> 1] + f[f.length >> 1]) / 2;
    return med >= 0.58 && med <= 0.72;
  }

  function swingSlot(x) {
    const b = Math.floor(x), f = x - b;
    return b + (f < 0.25 ? 0 : f < 0.85 ? 0.5 : 1);
  }

  function triplet(a, b, c, x) {
    return c && Math.abs(x - Math.round(x)) <= 0.1 &&
      Math.abs(b.m - a.m - 1 / 3) <= 0.07 && Math.abs(c.m - b.m - 1 / 3) <= 0.07 &&
      a.parts.some((p, v) => p && b.parts[v] && c.parts[v]);
  }

  // 두 격자 시험은 서로 독립적이다. 밀린 위치는 다음 박의 흐름에 반영하지 않는다.
  function quantize(groups, grid, swing) {
    const tracks = [[], []], warnings = [];
    let drift = 0, maxQuantErr = 0, collisionsResolved = 0, tripletId = 0;
    function add(part, v, tick, tupletId) {
      if (!part) return;
      const track = tracks[v], prev = track[track.length - 1];
      let graces = part.graces;
      if (prev && tick <= prev.tick) {
        const n = prev.notes[0];
        if (prev.notes.length === 1 && n.mLen < 0.2 && !samePitch(n, part.notes[0])) {
          graces = [...prev.graces, n, ...graces];
          track.pop();
        } else {
          tick = prev.tick + grid * B;
          collisionsResolved++;
          warnings.push("같은 자리의 음 이동 (성부 " + (v + 1) + ", raw " + part.notes[0].raw + ")");
        }
      }
      track.push({ tick, tupletId, notes: part.notes, graces });
    }
    for (let i = 0; i < groups.length;) {
      const a = groups[i], b = groups[i + 1], c = groups[i + 2], x = a.m - drift;
      const tri = triplet(a, b, c, x);
      const slot = tri ? Math.round(x) : swing ? swingSlot(x) : Math.round(x / grid) * grid;
      const error = x - slot;
      if (Number.isInteger(slot)) drift = Math.max(-1, Math.min(1, drift + 0.5 * error));
      if (!tri) maxQuantErr = Math.max(maxQuantErr, Math.abs(error));
      for (let v = 0; v < 2; v++) {
        if (tri && a.parts[v] && b.parts[v] && c.parts[v]) {
          tripletId++;
          for (let j = 0; j < 3; j++) add(groups[i + j].parts[v], v, slot * B + j * 16, tripletId);
        } else {
          // 다른 성부는 같은 박에 일반 음표를 놓을 수 있다.
          for (let j = 0; j < (tri ? 3 : 1); j++) {
            const offset = Math.round(j / 3 / grid) * grid;
            add(groups[i + j].parts[v], v, (slot + offset) * B, null);
          }
        }
      }
      i += tri ? 3 : 1;
    }
    const lowConfidence = collisionsResolved > 0 || maxQuantErr > 0.45 * grid;
    return { tracks, grid, swing, diagnostics: { maxQuantErr, driftEnd: drift, graceCount: 0,
      tupletCount: 0, collisionsResolved, lowConfidence, warnings } };
  }

  function writtenLength(n, clean) {
    return Math.max(1, Math.round((clean ? n.length : n.mLen) * 4)) * 12;
  }

  // 정박의 4분음표 흐름 속에서만 짧은 음 뒤의 빈칸을 메운다.
  // 엇박 쉼, 고립된 8분음표, 프레이즈 사이의 공백은 그대로 둔다.
  function inQuarterRun(track, i, lenQ, ioi) {
    if (track[i].tick % B || ioi !== B || (lenQ !== 24 && lenQ !== 36)) return false;
    const prev = track[i - 1], next = track[i + 1];
    const fullBeat = e => e.notes.some(n => writtenLength(n, true) === B);
    return (prev && prev.tick + B === track[i].tick && fullBeat(prev)) ||
      (track[i + 2]?.tick === next.tick + B && (lenQ === 36 || fullBeat(next)));
  }

  function setDurations(track, tracks, clean, written) {
    track.forEach((e, i) => {
      const next = track[i + 1];
      const ioi = next ? next.tick - e.tick : Infinity;
      let lenQ = Math.max(...e.notes.map(n => writtenLength(n, clean)));
      // 영상에서 길게 울린 음의 끝이 16분음표만큼 모자랄 때, 뒤의 온박 쉼은 남긴다.
      if (!clean && e.tick % B === 0 && lenQ >= 3 * B - 12 && lenQ % B === 36 &&
          ioi - lenQ >= B + 12) lenQ += 12;
      // 영상 도트 사이의 시각적 간격(연속 8분음표 등)은 실제 쉼이 아니다.
      const fillGap = !written && (clean ? inQuarterRun(track, i, lenQ, ioi) : ioi - lenQ < B && lenQ >= ioi / 2);
      e.duration = e.tupletId != null ? 16 : fillGap ? ioi : Math.min(ioi, lenQ);
      e.notes.sort((a, b) => a.number - b.number);
      if (e.notes.length < 2 || e.tupletId != null) return;
      // 같은 성부의 긴 화음만 이어 붙인다. 다른 성부에서 같은 음을 다시 치면
      // 짧은 음은 그 자리에서 끝나야 한다.
      for (const n of e.notes) {
        const d = writtenLength(n, clean);
        if (d >= Math.min(lenQ, e.duration)) continue;
        if (d * 1.8 <= lenQ || tracks.some(t => t.some(a =>
          a.tick === e.tick + d && a.notes.some(h => samePitch(n, h))))) n.holdTicks = d;
      }
    });
  }

  // 느려지는 종지에서 같은 음 두 개가 연달아 온마디를 채우는 경우.
  // 첫 음의 실제 끝과 다음 타격, 곡의 끝이 모두 맞을 때만 기보 경계를 바로잡는다.
  function alignCadence(chart, track) {
    const a = track[track.length - 2], b = track[track.length - 1];
    if (!a || a.notes.length !== 1 || b.notes.length !== 1 || a.tupletId || b.tupletId ||
        b.graces.length || a.tick % B || !isDownbeatPulse(chart, a.tick / B)) return;
    const x = a.notes[0], y = b.notes[0], bar = chart.meter;
    const boundary = a.tick / B + bar, delay = y.m - boundary;
    if (!samePitch(x, y) || bar < 3 || !isDownbeatPulse(chart, boundary) ||
        !isDownbeatPulse(chart, boundary + bar) || b.tick !== boundary * B + B / 2 ||
        delay <= 0.5 || delay >= 1 || x.mLen <= bar || x.mLen >= bar + 1 ||
        Math.abs(x.m + x.mLen - y.m) > 0.125 || Math.abs(y.m + y.mLen - boundary - bar) > 0.125) return;
    b.tick = boundary * B;
    a.duration = b.duration = bar * B;
  }

  function makeMeasures(chart, tracks) {
    const active = tracks.filter(t => t.length);
    const first = Math.min(...active.map(t => t[0].tick));
    const end = Math.max(...active.map(t => {
      const last = t[t.length - 1];
      return last.tick + last.duration;
    }));
    // 처음과 끝은 악보의 박 경계로 정한다. 재생 막대의 chart.beats는 쓰지 않는다.
    let left = Math.floor(first / B);
    while (!isDownbeatPulse(chart, left)) left--;
    const measures = [];
    let number = chart.firstMeasure ?? (left * B < first ? 0 : 1), prevBeats;
    while (left * B < end) {
      let right = left + 1;
      while (!isDownbeatPulse(chart, right)) right++;
      const beats = right - left, startTick = Math.max(left * B, first);
      measures.push({
        index: measures.length, number: number++, startTick, lengthTicks: right * B - startTick,
        beats, pickup: startTick > left * B,
        timeSig: prevBeats === beats ? null : { num: beats, den: 4 },
        rawStart: toRaw(chart, startTick / B), rawEnd: toRaw(chart, right),
        voices: [], final: right * B >= end
      });
      prevBeats = beats;
      left = right;
    }
    return measures;
  }

  const types = { 12: "16th", 16: "eighth", 24: "eighth", 36: "eighth",
    48: "quarter", 72: "quarter", 96: "half", 144: "half", 192: "whole" };
  const values = [192, 144, 96, 72, 48, 36, 24, 12];

  function fits(o, d, beats, rest) {
    const phase = o % B;
    if (rest) {
      if (d === 96) return beats === 4 && o % 96 === 0;
      return (d === 12 || d === 24 || d === 48) && phase + d <= B;
    }
    if (d < B) return phase + d <= B;
    if (d === B) return !phase || (phase === 24 && !(beats === 4 && o < 96 && o + d > 96));
    if (d === 72) return !phase || (o + d) % B === 0;
    if (d === 96) return !phase && (beats === 4 || beats === 3 || beats === 2);
    if (d === 144) return o === 0 || o === B;
    return d === 192 && o === 0 && beats === 4;
  }

  // 표기할 첫 조각의 길이. 못갖춘마디의 o는 정격 마디 시작 기준이다.
  function split(o, d, beats, rest) {
    // 한 박과 점8분음표를 붙인 1¾박은 마지막 박의 경계를 보인다.
    if (!rest && o % B === 0 && d === 84) return B;
    if (!rest && types[d] && fits(o, d, beats, false)) return d;
    const limit = o % B ? Math.min(d, B - o % B) : d;
    const size = values.find(v => v <= limit && fits(o, v, beats, rest));
    if (!size) throw new Error("표기할 수 없는 음 길이: " + d);
    return size;
  }

  function pitch(n, tied = false) {
    const { step, digit, octave } = pitchInfo(n.number);
    return { number: n.number, alter: n.alter, step, digit, octave, accidental: null,
      sheetIndex: tied ? null : n.index, rawBeat: tied ? null : n.raw };
  }

  function addPieces(measure, slice, source, tick, end) {
    const rest = !source, measureRest = rest && end - tick === measure.lengthTicks;
    const tupletId = source ? source.tupletId : null;
    while (tick < end) {
      const offsetTick = tick - measure.startTick;
      const phase = offsetTick + measure.beats * B - measure.lengthTicks;
      const elapsed = rest ? 0 : tick - source.tick;
      const notes = rest ? [] : source.notes.filter(n => (n.holdTicks ?? source.duration) > elapsed);
      const stop = notes.reduce((to, n) => n.holdTicks == null ? to : Math.min(to, source.tick + n.holdTicks), end);
      const d = measureRest || tupletId != null ? stop - tick : split(phase, stop - tick, measure.beats, rest);
      const tied = !rest && tick > source.tick;
      const heads = notes.map(n => ({
        ...pitch(n, tied), tieFromPrev: tied, tieToNext: elapsed + d < (n.holdTicks ?? source.duration),
        main: n.v === 0
      }));
      const rawBeat = rest || tied ? null : Math.min(...heads.map(h => h.rawBeat));
      slice.events.push({
        kind: rest ? "rest" : "note", offsetTick, measureRest, actualTicks: d,
        type: measureRest ? "whole" : types[d], dots: !measureRest && [36, 72, 144].includes(d) ? 1 : 0,
        stem: null, heads, graces: rest || tied ? [] : source.graces.map(n => pitch(n)),
        tupletId, beamId: null, rawBeat, slotRaw: rawBeat
      });
      tick += d;
    }
  }

  function writeTrack(measures, track, voice) {
    let i = 0;
    for (const m of measures) {
      let tick = m.startTick;
      const end = tick + m.lengthTicks;
      const empty = i === track.length || track[i].tick >= end;
      const slice = { voice, hidden: voice === 2 && empty, events: [], beams: [], tuplets: [] };
      m.voices.push(slice);
      if (slice.hidden) continue;
      while (tick < end) {
        const e = track[i];
        if (!e || tick < e.tick) {
          const stop = e ? Math.min(e.tick, end) : end;
          addPieces(m, slice, null, tick, stop);
          tick = stop;
        } else {
          const stop = Math.min(e.tick + e.duration, end);
          addPieces(m, slice, e, tick, stop);
          if (stop === e.tick + e.duration) i++;
          tick = stop;
        }
      }
    }
  }

  // 마디 사이에서만 조정한다. 타격이 없는 마디에는 펄스 위치를 유지한다.
  function setRawPositions(measures, warnings) {
    let previous = null;
    for (const m of measures) {
      const hits = m.voices.flatMap(v => v.events.flatMap(e =>
        [...e.graces, ...e.heads].filter(h => h.rawBeat != null).map(h => h.rawBeat)));
      const first = hits.length ? Math.min(...hits) : null;
      const prev = measures[m.index - 1];
      if (prev && first != null && (first < m.rawStart || (previous != null && previous >= m.rawStart))) {
        // 직전 마디 전체가 붙임줄이면 첫 타격 한 tick 앞까지만 당긴다.
        m.rawStart = previous == null ? Math.max((prev.rawStart + first) / 2, first - 1 / B)
          : (previous + first) / 2;
        prev.rawEnd = m.rawStart;
        warnings.push("rawStart 순서 보정 (index=" + m.index + ")");
      }
      previous = hits.length ? Math.max(...hits) : null;
    }
    for (const m of measures) {
      const events = m.voices.flatMap(v => v.events);
      const anchors = new Map([[m.lengthTicks, m.rawEnd]]);
      for (const e of events) {
        if (e.rawBeat != null) anchors.set(e.offsetTick, Math.min(anchors.get(e.offsetTick) ?? Infinity, e.rawBeat));
      }
      if (!anchors.has(0)) anchors.set(0, m.rawStart);
      const ticks = [...anchors.keys()].sort((a, b) => a - b);
      for (const e of events) {
        if (e.rawBeat != null) continue;
        const i = atOrBefore(ticks, e.offsetTick), a = ticks[i], b = ticks[i + 1];
        e.slotRaw = anchors.get(a) + (anchors.get(b) - anchors.get(a)) * (e.offsetTick - a) / (b - a);
      }
    }
  }

  function stemFor(events, fixed) {
    if (fixed) return fixed;
    const steps = events.flatMap(e => e.heads.map(h => h.step));
    return 6 - Math.min(...steps) > Math.max(...steps) - 6 ? "up" : "down";
  }

  function tails(e) {
    return e.kind === "rest" ? 0 : e.type === "16th" ? 2 : e.type === "eighth" ? 1 : 0;
  }

  function beamAndStem(m, slice, ids) {
    const events = slice.events;
    const fixed = m.voices[1] && !m.voices[1].hidden ? (slice.voice === 1 ? "up" : "down") : null;
    const phase = e => e.offsetTick + m.beats * B - m.lengthTicks;
    for (let i = 0; i < events.length;) {
      const e = events[i];
      if (!tails(e)) {
        if (e.kind === "note" && e.type !== "whole") e.stem = stemFor([e], fixed);
        i++;
        continue;
      }
      const o = phase(e);
      const four = m.beats === 4 && o % 96 === 0 && i + 4 <= events.length &&
        events.slice(i, i + 4).every(x => x.kind === "note" && x.actualTicks === 24);
      const limit = four ? o + 96 : o + B - o % B;
      let end = i + 1;
      while (end < events.length && phase(events[end]) < limit && tails(events[end]) &&
             events[end].tupletId === e.tupletId) end++;
      const group = events.slice(i, end), stem = stemFor(group, fixed);
      const indices = group.map((_, j) => i + j);
      const id = group.length > 1 ? ++ids.beam : null;
      for (const event of group) {
        event.stem = stem;
        event.beamId = id;
      }
      if (id != null) {
        const levels = group.slice(1).map((x, j) => Math.min(tails(x), tails(group[j])));
        slice.beams.push({ id, events: indices, levels });
      }
      if (e.tupletId != null) slice.tuplets.push({ id: e.tupletId, num: 3, den: 2, events: indices });
      i = end;
    }
  }

  function markAccidentals(m) {
    const state = new Map(), at = new Map();
    for (const v of m.voices) {
      for (const e of v.events) {
        if (!at.has(e.offsetTick)) at.set(e.offsetTick, { graces: [], heads: [] });
        const slot = at.get(e.offsetTick);
        slot.graces.push(...e.graces);
        slot.heads.push(...e.heads);
      }
    }
    for (const tick of [...at.keys()].sort((a, b) => a - b)) {
      const { graces, heads } = at.get(tick);
      graces.sort((a, b) => a.rawBeat - b.rawBeat || a.step - b.step);
      heads.sort((a, b) => a.step - b.step);
      for (const h of [...graces, ...heads]) {
        if (h.tieFromPrev) continue;
        if (h.alter !== (state.get(h.step) ?? 0)) {
          h.accidental = h.alter > 0 ? "sharp" : h.alter < 0 ? "flat" : "natural";
        }
        state.set(h.step, h.alter);
      }
    }
  }

  function indexScore(measures, count, diagnostics) {
    const noteIndex = new Array(count), slots = new Map(), ids = { beam: 0 };
    let maxLedgerAbove = 0, maxLedgerBelow = 0, hasAccidentals = false, maxChordStack = 0;
    for (const m of measures) {
      markAccidentals(m);
      for (const v of m.voices) {
        beamAndStem(m, v, ids);
        diagnostics.tupletCount += v.tuplets.length;
        v.events.forEach((e, event) => {
          function record(h, head, grace) {
            if (h.sheetIndex == null) return;
            const info = pitchInfo(h.number);
            maxLedgerAbove = Math.max(maxLedgerAbove, info.ledgerAbove);
            maxLedgerBelow = Math.max(maxLedgerBelow, info.ledgerBelow);
            hasAccidentals ||= h.alter !== 0;
            noteIndex[h.sheetIndex] = { measure: m.index, voice: v.voice, event, head, grace, rawBeat: h.rawBeat };
          }
          e.graces.forEach((g, i) => record(g, -1, i));
          e.heads.forEach((h, i) => record(h, i, -1));
          diagnostics.graceCount += e.graces.length;
          if (e.rawBeat != null) {
            const tick = m.startTick + e.offsetTick;
            const slot = slots.get(tick) || { raw: e.rawBeat, count: 0 };
            slot.raw = Math.min(slot.raw, e.rawBeat);
            slot.count += e.heads.length;
            maxChordStack = Math.max(maxChordStack, slot.count);
            slots.set(tick, slot);
          }
        });
      }
    }
    const raw = [...slots.values()].map(s => s.raw).sort((a, b) => a - b);
    const intervals = raw.slice(1).map((x, i) => x - raw[i]).filter(x => x > 0).sort((a, b) => a - b);
    const stats = { minSlotIoiRaw: intervals[0] ?? 1,
      q10SlotIoiRaw: intervals[Math.floor(intervals.length / 10)] ?? 1,
      maxChordStack, maxLedgerAbove, maxLedgerBelow, hasAccidentals };
    return { noteIndex, stats };
  }

  // 변환에 쓰는 원본 값과 sheet 위치를 그대로 대조한다. 같은 객체의 제자리 수정도 감지한다.
  function matches(saved, chart, sheet, src) {
    const pulses = chart.introPulses, old = saved.introPulses;
    if (saved.model.meter !== chart.meter || saved.firstMeasure !== chart.firstMeasure ||
        saved.barOffset !== chart.barOffset || saved.meterRestartBeat !== chart.meterRestartBeat ||
        saved.inputs.length !== src.length || pulses?.length !== old?.length) return false;
    if (pulses) for (let i = 0; i < pulses.length; i++) if (pulses[i] !== old[i]) return false;
    for (let j = 0; j < src.length; j++) {
      const n = src[j], prev = saved.inputs[j];
      // 원본 객체가 교체되면 중복·누락을 포함한 소속 검사를 아래 build에서 다시 한다.
      if (prev.ref !== n || prev.beat !== n.beat || prev.length !== n.length ||
          prev.number !== n.number || prev.alter !== n.alter || prev.main !== n.main ||
          prev.scoreBeat !== n.scoreBeat || (prev.index != null && sheet[prev.index] !== n)) return false;
    }
    return true;
  }

  function build(chart, sheet, opts) {
    const src = opts?.allNotes ?? sheet;
    if (!sheet.length || !Number.isInteger(chart.meter) || chart.meter < 1) {
      throw new Error("빈 악보이거나 박자 정보가 없습니다.");
    }
    // 최대 16개 중 곡·단계·음 수가 같은 항목만 검사해 적중 시 키 문자열도 만들지 않는다.
    for (const saved of cache.values()) {
      const m = saved.model;
      if (m.slug !== chart.slug || m.partCode !== (chart.partCode || null) || m.noteIndex.length !== sheet.length) continue;
      if (!matches(saved, chart, sheet, src)) break;
      cache.delete(m.key);
      cache.set(m.key, saved);
      return m;
    }
    const key = [chart.slug, chart.partCode || "", sheet.length].join("|");
    const indices = new Map();
    for (let i = 0; i < sheet.length; i++) indices.set(sheet[i], i);
    const inputs = new Array(src.length);
    let found = 0;
    const notes = src.map((n, j) => {
      // 인쇄된 악보의 박과 손으로 튕긴 실제 시각을 분리해 엇박과 쉼을 지킨다.
      const m = n.scoreBeat ?? toMusical(chart, n.beat);
      const mLen = n.scoreBeat == null ? toMusical(chart, n.beat + n.length) - m : n.length;
      if (!Number.isFinite(n.beat) || !Number.isFinite(n.length) || n.length <= 0 ||
          !Number.isFinite(m) || !Number.isFinite(mLen) || !Number.isInteger(n.number) || n.number < 1 || n.number > 17) {
        throw new Error("음의 위치, 길이 또는 번호가 잘못되었습니다.");
      }
      const index = indices.get(n);
      if (index === -1) throw new Error("sheet의 음을 원곡에서 한 번씩 찾을 수 없습니다.");
      if (index != null) { indices.set(n, -1); found++; }
      inputs[j] = { ref: n, beat: n.beat, length: n.length, number: n.number,
        alter: n.alter, main: n.main, scoreBeat: n.scoreBeat, index };
      return { raw: n.beat, length: n.length, m, mLen, number: n.number, alter: n.alter || 0,
        v: n.main === false ? 1 : 0, index };
    });
    if (found !== sheet.length) {
      throw new Error("sheet의 음을 원곡에서 한 번씩 찾을 수 없습니다.");
    }
    const written = src.every(n => n.scoreBeat != null);

    notes.sort((a, b) => a.raw - b.raw);
    const clean = notes.filter(n => Math.abs(n.length - Math.round(n.length * 4) / 4) <= 0.02).length >= 0.9 * notes.length;
    const groups = groupNotes(notes);
    let result = written ? quantize(groups, 0.25, false) : quantize(groups, 0.5, hasSwing(notes));
    if (result.diagnostics.lowConfidence) result = quantize(groups, 0.25, false);
    const { grid, swing, diagnostics } = result;
    const voices = sheet.some(n => n.main === false) ? 2 : 1;
    const tracks = result.tracks.slice(0, voices).map(track => {
      for (const e of track) {
        e.notes = e.notes.filter(n => n.index != null);
        e.graces = e.graces.filter(n => n.index != null);
      }
      return track.filter(e => e.notes.length);
    });
    for (const track of tracks) setDurations(track, tracks, clean, written);
    if (!clean && voices === 1) alignCadence(chart, tracks[0]);
    const measures = makeMeasures(chart, tracks);
    if (sheet[0].scoreBeat != null && measures[0].pickup)
      measures[0].rawStart = Math.min(measures[0].rawStart, sheet[0].beat);
    tracks.forEach((track, v) => writeTrack(measures, track, v + 1));
    setRawPositions(measures, diagnostics.warnings);
    const { noteIndex, stats } = indexScore(measures, sheet.length, diagnostics);
    if (noteIndex.includes(undefined)) throw new Error("악보에 배치하지 못한 음이 있습니다.");
    const model = {
      version: VERSION, key, slug: chart.slug, partCode: chart.partCode || null, meter: chart.meter,
      ticksPerBeat: B, grid, swing, voices, measures, noteIndex, stats, diagnostics,
      rawStarts: Float64Array.from(measures, m => m.rawStart),
      // 가락만 보여 주는 단계에서도 반주는 원곡 전체 길이로 재생된다.
      rawAudioEnd: src.reduce((end, n) => Math.max(end, n.beat + n.length), -Infinity)
    };
    cache.delete(key);
    cache.set(key, { model, inputs, firstMeasure: chart.firstMeasure, barOffset: chart.barOffset,
      meterRestartBeat: chart.meterRestartBeat, introPulses: chart.introPulses?.slice() });
    if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value);
    return model;
  }

  const api = {
    VERSION, TICKS_PER_BEAT: B, CHORD_TOL, build, toMusical, toRaw, isDownbeatPulse, pitchInfo,
    measureAtRaw: (model, raw) => atOrBefore(model.rawStarts, raw),
    clearCache: () => cache.clear()
  };
  root.KalimbaScoreConverter = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
