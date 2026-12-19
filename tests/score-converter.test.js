"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const api = require("../js/score-converter.js");
// 이전 반음 악보의 기보 시험은 보존된 판으로 별도 실행한다. 앱에서는 읽지 않는다.
const legacy = process.argv.includes("--legacy");
const html = legacy ? require("node:child_process").execFileSync("git",
  ["show", "bacb313b7018b713b67d514416d876c8efc6370d:index.html"],
  {cwd:path.join(__dirname,".."), encoding:"utf8",maxBuffer:4*1024*1024}) : fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const songs = JSON.parse(html.match(/<script\b[^>]*\bid="songchart"[^>]*>([\s\S]*?)<\/script>/)[1]);
assert.equal(api.VERSION, 1);
assert.equal(api.TICKS_PER_BEAT, 48);
assert.equal(api.CHORD_TOL, 0.12);
assert.equal(globalThis.KalimbaScoreConverter, api);

// C-06, C-06b, C-12b. 전체 마디 수와 새 타격이 있는 마디 수는 따로 센다.
// [격자, 첫 tick, 전체, 타격 있음, 닫는 raw, 타격 없는 마디 시작 박]
const cases = {
  nabiya: [0.5, 0, 16, 16, 64],
  airplane: [0.5, 0, 8, 8, 32],
  twinkle: [0.5, 0, 12, 12, 48],
  "london-bridge": [0.5, 0, 8, 8, 32],
  "old-macdonald": [0.5, 0, 8, 8, 32],
  "ode-to-joy": [0.5, 0, 16, 16, 64],
  edelweiss: [0.5, 0, 32, 32, 96],
  "grandfather-clock": [0.5, -48, 49, 49, 193],
  "canon-in-d": [0.25, 0, 81, 81, 324],
  greensleeves: [0.5, -48, 33, 33, 97],
  carousel: [0.5, 0, 128, 127, 402.23, [72]],
  ocean: [0.25, 0, 70, 70, 280],
  always: [0.5, 0, 91, 88, 272, [111, 165, 218]],
  bamyanggang: [0.5, -24, 137, 131, 408.394875, [96, 117, 120, 240, 261, 264]],
  "dream-adult": [0.25, -24, 30, 30, 116.497207]
};

function freeze(obj) {
  if (obj && typeof obj === "object" && !Object.isFrozen(obj)) {
    Object.freeze(obj);
    Object.values(obj).forEach(freeze);
  }
  return obj;
}

function near(a, b) {
  assert.ok(Math.abs(a - b) < 1e-9, a + " ≠ " + b);
}

// C-02. 원본 pulseBeat와 isDownbeat의 식을 변환기와 독립적으로 대조한다.
function pulseBeat(c, index) {
  const grid = c.introPulses;
  if (!grid || index < 0) return index + (c.barOffset || 0);
  const last = grid.length - 1;
  return index <= last ? grid[index] : grid[last] + (index - last);
}

function clocks(c) {
  for (let t = -1600; t <= c.beats * 100; t++) {
    const raw = t / 100;
    near(api.toRaw(c, api.toMusical(c, raw)), raw);
    if (t % 100 === 0) {
      assert.equal(api.toRaw(c, raw), pulseBeat(c, raw));
      const s = c.meterRestartBeat;
      assert.equal(api.isDownbeatPulse(c, raw), (raw - (s != null && raw >= s ? s : 0)) % c.meter === 0);
    }
  }
}

function eventAt(m, i) {
  const l = m.noteIndex[i];
  return m.measures[l.measure].voices[l.voice - 1].events[l.event];
}

function ticks(m) {
  return m.noteIndex.map((l, i) => m.measures[l.measure].startTick + eventAt(m, i).offsetTick);
}

function allEvents(m) {
  return m.measures.flatMap(b => b.voices.flatMap(v => v.events));
}

function invariants(c, allNotes) {
  const sheet = c.notes;
  freeze(c);
  freeze(allNotes);
  clocks(c);
  const build = () => api.build(c, sheet, { allNotes });
  const m = build(), encoded = JSON.stringify(m);
  assert.equal(JSON.stringify(build()), encoded, "C-05 재호출");
  api.clearCache();
  assert.equal(JSON.stringify(build()), encoded, "C-05 캐시 삭제 뒤");
  assert.equal(m.key, [c.slug, c.partCode || "", sheet.length].join("|"));
  assert.equal(m.noteIndex.length, sheet.length);
  assert.equal(m.voices, sheet.some(n => n.main === false) ? 2 : 1);
  assert.ok(m.rawStarts instanceof Float64Array);
  assert.equal(m.rawStarts.length, m.measures.length);
  assert.equal(api.measureAtRaw(m, m.rawStarts[0] - 1), -1);
  assert.equal(api.measureAtRaw(m, Infinity), m.measures.length - 1);
  assert.equal(m.rawAudioEnd, Math.max(...allNotes.map(n => n.beat + n.length)));
  const seen = new Set(), activeTies = new Map();
  let lastEnd = -Infinity;
  for (const [k, b] of m.measures.entries()) {
    assert.equal(b.index, k);
    assert.equal(b.number, k + (c.firstMeasure ?? (m.measures[0].pickup ? 0 : 1)));
    assert.equal(b.final, k === m.measures.length - 1);
    assert.equal(b.voices.length, m.voices);
    assert.equal(m.rawStarts[k], b.rawStart);
    assert.equal(api.measureAtRaw(m, b.rawStart), k);
    assert.ok(b.rawEnd > b.rawStart);
    const prev = m.measures[k - 1];
    if (prev) {
      assert.equal(prev.rawEnd, b.rawStart);
      assert.equal(prev.startTick + prev.lengthTicks, b.startTick);
    }
    const start = b.startTick / 48;
    if (!b.pickup) assert.ok(api.isDownbeatPulse(c, start));
    assert.deepEqual(b.timeSig, prev?.beats === b.beats ? null : { num: b.beats, den: 4 });
    const adjusted = m.diagnostics.warnings.includes("rawStart 순서 보정 (index=" + k + ")");
    if (!adjusted) assert.equal(b.rawStart, b.pickup ? (sheet[0].scoreBeat != null ? 0 : api.toRaw(c, start)) : pulseBeat(c, start), "C-05c");
    else {
      const hits = bar => bar.voices.flatMap(v => v.events.flatMap(e =>
        [...e.graces, ...e.heads].filter(h => h.sheetIndex != null).map(h => h.rawBeat)));
      const left = Math.max(...hits(prev)), right = Math.min(...hits(b));
      assert.ok(left >= pulseBeat(c, start) || right < pulseBeat(c, start));
      if (Number.isFinite(left)) assert.equal(b.rawStart, (left + right) / 2);
      else {
        assert.ok(prev.rawStart < b.rawStart && b.rawStart < right);
        assert.ok(right - b.rawStart <= 1 / 48 + 1e-10);
      }
    }
    for (const v of b.voices) {
      if (v.hidden) {
        assert.equal(v.voice, 2);
        assert.deepEqual(v.events, []);
        continue;
      }
      assert.equal(v.events[0].offsetTick, 0, "C-05d");
      let offset = 0;
      const two = b.voices[1] && !b.voices[1].hidden;
      for (const [event, e] of v.events.entries()) {
        assert.equal(e.offsetTick, offset);
        assert.ok(Number.isInteger(e.actualTicks) && e.actualTicks > 0);
        assert.ok(Number.isFinite(e.slotRaw));
        assert.equal(typeof e.measureRest, "boolean");
        if (e.kind === "rest") {
          assert.equal(e.heads.length + e.graces.length, 0);
          assert.equal(e.dots, 0);
          assert.equal(e.measureRest, e.actualTicks === b.lengthTicks);
          if (e.measureRest) assert.equal(e.type, "whole");
          else if (e.type === "half") {
            assert.equal(b.beats, 4);
            assert.equal((offset + b.beats * 48 - b.lengthTicks) % 96, 0);
          } else assert.ok((offset + b.beats * 48 - b.lengthTicks) % 48 + e.actualTicks <= 48);
        } else {
          assert.ok(e.heads.length);
          const continued = e.heads.filter(h => h.tieFromPrev).map(h => [h.number, h.alter]);
          assert.deepEqual(continued, activeTies.get(v.voice) || []);
          activeTies.set(v.voice, e.heads.filter(h => h.tieToNext).map(h => [h.number, h.alter]));
          lastEnd = Math.max(lastEnd, b.startTick + offset + e.actualTicks);
        }
        if (e.kind === "rest" || e.type === "whole") assert.equal(e.stem, null);
        else if (two) assert.equal(e.stem, v.voice === 1 ? "up" : "down");
        else {
          const beam = v.beams.find(group => group.id === e.beamId);
          const group = beam ? beam.events.map(i => v.events[i]) : [e];
          const steps = group.flatMap(x => x.heads.map(h => h.step));
          assert.equal(e.stem, Math.max(...steps) + Math.min(...steps) >= 12 ? "down" : "up");
        }
        const hits = e.heads.filter(h => h.sheetIndex != null);
        assert.equal(e.rawBeat, hits.length ? Math.min(...hits.map(h => h.rawBeat)) : null);
        if (hits.length) assert.equal(e.slotRaw, e.rawBeat);
        function check(h, head, grace) {
          const i = h.sheetIndex;
          assert.equal(h.step, h.number - 1, "C-04");
          assert.equal(h.digit, ((h.number - 1) % 7 + 7) % 7 + 1);
          assert.equal(h.octave, Math.floor((h.number - 1) / 7));
          if (head >= 0) {
            assert.equal(h.tieFromPrev, i === null);
            assert.equal(h.main, v.voice === 1);
            if (head) assert.ok(e.heads[head - 1].number <= h.number);
          }
          if (i === null) {
            assert.equal(h.rawBeat, null);
            assert.equal(h.accidental, null);
            return;
          }
          assert.ok(!seen.has(i) && sheet[i], "C-01");
          seen.add(i);
          const n = sheet[i];
          assert.equal(v.voice, n.main === false ? 2 : 1);
          assert.equal(h.number, n.number);
          assert.equal(h.alter, n.alter || 0);
          assert.equal(h.rawBeat, n.beat);
          assert.deepEqual(m.noteIndex[i], { measure: k, voice: v.voice, event, head, grace, rawBeat: n.beat });
          assert.ok(b.rawStart <= n.beat + 0.12 && n.beat < b.rawEnd, "C-05b");
          assert.equal(api.measureAtRaw(m, n.beat), k, "C-05b 타격 시각의 마디 " + c.slug + " i=" + i);
        }
        e.heads.forEach((h, i) => check(h, i, -1));
        e.graces.forEach((g, i) => check(g, -1, i));
        offset += e.actualTicks;
      }
      assert.equal(offset, b.lengthTicks, "C-03");
      for (const beam of v.beams) {
        const group = beam.events.map(i => v.events[i]);
        assert.ok(group.length > 1);
        assert.ok(group.every(e => e.beamId === beam.id && e.stem === group[0].stem && e.kind === "note"));
        assert.deepEqual(beam.levels, group.slice(1).map((e, i) =>
          e.type === "16th" && group[i].type === "16th" ? 2 : 1));
      }
    }
  }
  assert.equal(seen.size, sheet.length);
  for (const tied of activeTies.values()) assert.deepEqual(tied, []);
  const last = m.measures.at(-1);
  let close = Math.ceil(lastEnd / 48);
  while (!api.isDownbeatPulse(c, close)) close++;
  assert.equal(last.startTick + last.lengthTicks, close * 48);
  assert.equal(last.rawEnd, pulseBeat(c, close));
  assert.equal(last.lengthTicks, c.meter * 48);
  assert.equal(m.stats.hasAccidentals, sheet.some(n => n.alter));
  assert.ok(m.stats.minSlotIoiRaw > 0 && m.stats.q10SlotIoiRaw >= m.stats.minSlotIoiRaw);
  return m;
}

function checkSong(c, m) {
  const slug = c.slug, d = m.diagnostics, first = m.measures[0], last = m.measures.at(-1);
  const [grid, start, total, withHits, rawEnd, empty = []] = cases[slug];
  if (slug === "greensleeves") assert.equal(c.barOffset, 1, "index.html의 greensleeves는 1박 못갖춘마디로 시작");
  assert.equal(m.grid, grid, slug);
  assert.equal(m.swing, legacy && slug === "bamyanggang");
  assert.equal(first.startTick, start);
  assert.equal(first.pickup, start < 0);
  if (first.pickup) {
    assert.equal(first.lengthTicks, -start);
    assert.equal(eventAt(m, 0).offsetTick, 0);
  }
  assert.equal(m.measures.length, total);
  const silent = m.measures.filter(b => !b.voices.some(v => v.events.some(e => e.rawBeat !== null)));
  assert.equal(total - silent.length, withHits);
  assert.deepEqual(silent.map(b => b.startTick / 48), empty);
  for (const b of silent) {
    assert.equal(b.rawStart, pulseBeat(c, b.startTick / 48));
    if (slug === "bamyanggang" || slug === "hitorigotsu") assert.ok(b.voices[0].events[0].measureRest);
    else assert.ok(b.voices[0].events[0].heads.every(h => h.tieFromPrev));
  }
  near(last.rawEnd, rawEnd);
  if (["airplane", "london-bridge", "old-macdonald", "canon-in-d", "carousel", "greensleeves",
    ...(legacy ? ["bamyanggang"] : []), "dream-adult"].includes(slug)) assert.equal(last.voices[0].events.at(-1).kind, "rest");
  assert.equal(d.collisionsResolved, 0);
  assert.equal(d.lowConfidence, false, "C-12 " + slug);
  assert.ok(d.maxQuantErr <= 0.45 * grid);
  assert.equal(m.stats.maxChordStack, slug === "grandfather-clock" && !c.melodyOnly ? 3 : 1);

  // C-08. 셋잇단마다 한 박을 차지하며 3개 모두 같은 빔에 속한다.
  const starts = [];
  for (const b of m.measures) for (const v of b.voices) for (const t of v.tuplets) {
    const group = t.events.map(i => v.events[i]);
    assert.deepEqual([t.num, t.den, group.length], [3, 2, 3]);
    const base = group[0].heads[0].sheetIndex;
    starts.push(base);
    assert.deepEqual(v.beams.find(beam => beam.id === group[0].beamId).events, t.events);
    group.forEach((e, i) => {
      assert.equal(e.heads[0].sheetIndex, base + i);
      assert.equal(e.tupletId, t.id);
      assert.equal(e.type, "eighth");
      assert.equal(e.actualTicks, 16);
      assert.equal(e.offsetTick, group[0].offsetTick + i * 16);
    });
  }
  assert.deepEqual(starts, slug === "carousel" ? [309, 314, 319] : slug === "ocean" ? [193, 196] : []);
  assert.equal(d.tupletCount, starts.length);
  const grace = m.noteIndex.flatMap((l, i) => l.grace === -1 ? [] : [[i, eventAt(m, i).heads[0].sheetIndex]]);
  assert.deepEqual(grace, slug === "carousel" ?
    [[62, 63], [69, 70], [73, 74], [80, 82], [81, 82], [84, 86], [85, 86], [207, 208]] : [], "C-09");
  assert.equal(d.graceCount, grace.length);

  const times = ticks(m);
  const bar = number => m.measures.find(b => b.number === number);
  const eventsIn = number => bar(number).voices[0].events;
  const rests = allEvents(m).filter(e => e.kind === "rest");
  const pitches = allEvents(m).flatMap(e => [...e.graces, ...e.heads]).filter(h => h.sheetIndex != null);
  assert.equal(pitches.filter(h => h.alter).length, legacy && ({ greensleeves: 10, carousel: 20, bamyanggang: 26 })[slug] || 0);
  assert.equal(pitches.filter(h => h.accidental).length, legacy && ({ greensleeves: 8, carousel: 22, bamyanggang: 17 })[slug] || 0);
  if (slug === "carousel" || slug === "always") {
    const [number, i] = slug === "carousel" ? [26, 92] : [75, 260];
    const b = bar(number), raw = c.notes[i].beat;
    assert.ok(b.rawStart < raw && raw < pulseBeat(c, b.startTick / 48));
    assert.equal(bar(number - 1).rawEnd, b.rawStart);
    assert.equal(api.measureAtRaw(m, raw), b.index);
  }
  if (slug === "edelweiss") {
    assert.deepEqual(times.slice(0, 16).map(t => t / 48),
      [0, 2, 3, 6, 8, 9, 12, 14, 15, 16, 17, 18, 21, 24, 26, 27], "C-07");
    assert.ok(times.every(t => t % 24 === 0));
    for (const number of [31, 32]) {
      const events = eventsIn(number);
      assert.equal(events.length, 1);
      const [e] = events, [h] = e.heads;
      assert.deepEqual([e.type, e.dots, e.actualTicks, h.number, h.tieFromPrev, h.tieToNext],
        ["half", 1, 144, 8, false, false]);
    }
    assert.deepEqual(times.slice(-2), [90 * 48, 93 * 48]);
    assert.deepEqual(m.noteIndex.slice(-2).map(l => l.rawBeat), [90.384, 93.772]);
  }
  if (slug === "grandfather-clock") {
    assert.equal(m.rawAudioEnd, 193.0645);
    assert.equal(m.noteIndex.length, c.melodyOnly ? 231 : 434);
    if (!c.melodyOnly) {
      const counts = new Map();
      for (const t of times) counts.set(t, (counts.get(t) || 0) + 1);
      assert.equal(counts.size, 343);
      assert.equal([...counts.values()].filter(x => x === 2).length, 85);
      assert.equal([...counts.values()].filter(x => x === 3).length, 3);
      assert.equal(times[110], times[112]);
      near(m.noteIndex[112].rawBeat - m.noteIndex[110].rawBeat, 0.1199);
      const pairs = [...counts].filter(([, n]) => n === 2).map(([tick]) =>
        m.noteIndex.filter((_, j) => times[j] === tick).map(l => l.rawBeat));
      assert.equal(pairs.filter(([a, b]) => a === b).length, 64);
      assert.equal(pairs.filter(([a, b]) => a !== b).length, 21);
      for (const [number, i] of [[12, 110], [28, 258], [44, 396]]) {
        const chord = eventAt(m, i), next = eventAt(m, i + 3);
        assert.equal(m.measures[m.noteIndex[i].measure].number, number);
        assert.deepEqual(chord.heads.map(h => [h.number, h.tieToNext]), [[2, true], [5, false], [7, true]]);
        assert.equal(chord.actualTicks, 48);
        assert.equal(times[i] + chord.actualTicks, times[i + 3]);
        assert.equal(next.heads[0].number, 5);
        const held = bar(number).voices[1].events.at(-1);
        assert.equal(held.offsetTick, next.offsetTick);
        assert.equal(held.actualTicks, 48);
        assert.deepEqual(held.heads.map(h => [h.number, h.tieFromPrev]), [[2, true], [7, true]]);
      }
    }
  }
  if (slug === "carousel") {
    assert.equal(d.maxQuantErr.toFixed(4), "0.1252");
    assert.equal(c.notes.filter(n => n.alter).length, legacy ? 20 : 0);
  }
  if (slug === "greensleeves") {
    assert.deepEqual([first.number, first.pickup, first.lengthTicks, first.rawEnd], [0, true, 48, 1]);
    assert.ok(m.measures.every(b => b.voices[0].events[0].heads.every(h => !h.tieFromPrev)));
    const altered = allEvents(m).flatMap(e => e.heads).filter(h => h.alter && h.sheetIndex !== null);
    assert.deepEqual(altered.map(h => h.rawBeat), legacy ? [5.5, 17.5, 21, 29.5, 40, 42, 65.5, 69, 88, 90] : []);
    for (const h of altered) assert.equal(h.alter, h.number === 14 ? -1 : 1);
  }
  if (slug === "hitorigotsu") {
    assert.equal(c.notes.length, 139);
    assert.deepEqual(times, c.notes.map(n => n.scoreBeat * 48));
    assert.deepEqual(eventsIn(9).map(e => e.heads[0]?.number ?? 0), [8, 8, 8, 10, 0]);
    assert.deepEqual(eventsIn(12).slice(-2).map(e => e.actualTicks), [12, 12]);
    assert.deepEqual(eventsIn(25).slice(1).map(e => [e.heads[0].digit, e.heads[0].octave]),
      [[1, 2], [1, 2], [2, 2], [3, 2]]);
    assert.equal(eventsIn(33)[0].measureRest, true);
    assert.equal(eventsIn(36)[0].actualTicks, 192);
    near(c.trackLead + c.barOffset * 60 / c.sourceBpm, 4 * 60 / 97);
    for (const n of c.notes) assert.ok(Math.abs(n.beat - n.scoreBeat - c.barOffset) * 60 / c.sourceBpm < .05);
  }
  if (slug === "bamyanggang" && !legacy) {
    assert.equal(c.notes.length,171);
    assert.deepEqual(times,c.notes.map(n=>n.scoreBeat*48));
    assert.deepEqual(eventsIn(2).map(e=>e.actualTicks),[48,48,36,12]);
    assert.ok(eventsIn(2)[2].heads[0].tieFromPrev);
    assert.deepEqual(c.notes.slice(-6).map(n=>n.number),[12,12,12,8,9,8]);
    near(c.trackLead+c.barOffset*60/c.sourceBpm,2.25+1105/24000);
    assert.deepEqual(eventsIn(37).map(e=>[e.kind,e.actualTicks]),[["note",24],["rest",24],["note",48],["note",48]]);
  }
  if (!legacy && ["bamyanggang", "hitorigotsu"].includes(slug)) {
    const lengths=Array(c.notes.length).fill(0);
    let idx;
    for (const e of allEvents(m)) {
      if (!e.heads.length) continue;
      idx=e.heads[0].sheetIndex ?? idx;
      lengths[idx]+=e.actualTicks;
    }
    assert.deepEqual(lengths,c.notes.map(n=>n.length*48));
  }
  if (slug === "bamyanggang" && legacy) {
    assert.deepEqual(times.slice(0, 5), [-24, 0, 48, 120, 144]);
    assert.equal(c.notes.filter(n => n.alter).length, 26);
    assert.equal(c.notes.length, 383);
    // C-10. 원곡의 12박 전주 중 마지막 반 박은 이미 못갖춘마디로 보인다.
    assert.equal(c.countIn / c.meter + m.measures.filter(b => !b.pickup).length, 140);
    near(c.trackLead + (c.barOffset - c.countIn) * 60 / c.sourceBpm, 0.16);
  }
  if (slug === "always") {
    const k = m.measures.findIndex(b => b.startTick === 165 * 48);
    assert.deepEqual(m.measures.slice(k - 1, k + 2).map(b => b.beats), [3, 2, 3], "C-11");
    assert.deepEqual(m.measures[k].timeSig, { num: 2, den: 4 });
    assert.equal(m.measures[k + 1].startTick, 167 * 48);
    assert.deepEqual(m.measures[k + 1].timeSig, { num: 3, den: 4 });
    for (const number of [37, 38, 56, 91]) {
      const events = eventsIn(number);
      assert.equal(events.length, 1);
      const [e] = events;
      assert.deepEqual([e.type, e.dots, e.actualTicks], number === 56 ? ["half", 0, 96] : ["half", 1, 144]);
    }
    const held = eventsIn(56)[0].heads[0];
    assert.ok(held.tieFromPrev && held.tieToNext);
    assert.deepEqual(eventsIn(57).map(e => [e.kind, e.actualTicks]),
      [["note", 48], ["rest", 48], ["note", 24], ["note", 24]]);
    assert.deepEqual(rests.map(e => e.actualTicks), Array(7).fill(48));
  }
  if (slug === "canon-in-d") {
    assert.equal(m.stats.maxLedgerAbove, 2);
    assert.ok(allEvents(m).some(e => e.type === "16th"));
    for (const number of [41, 44, 57, 58, 59, 61]) {
      assert.ok(eventsIn(number).every(e => e.kind === "note" && e.actualTicks % 48 === 0));
    }
    assert.deepEqual(rests.map(e => e.actualTicks), [48, 96]);
    assert.equal(eventsIn(64).at(-1).kind, "rest");
  }
  if (slug === "ocean") {
    assert.deepEqual(eventsIn(1).map(e => e.actualTicks), Array(8).fill(24));
    assert.deepEqual(eventsIn(1).slice(0, 3).map(e => e.heads[0].number), [3, 10, 9]);
    assert.equal(eventAt(m, 172).actualTicks, 48);
  }
  const restCounts = { ocean: [0, 11, 7, 0, 0], bamyanggang: legacy ? [0, 58, 38, 0, 6] : [1, 3, 10, 0, 3], "dream-adult": [6, 8, 8, 2, 0] };
  if (restCounts[slug]) {
    assert.deepEqual([12, 24, 48, 96, 144].map(t => rests.filter(e => e.actualTicks === t).length), restCounts[slug]);
  }
  if (slug === "ocean" || slug === "dream-adult") assert.equal(m.stats.maxLedgerAbove, 3);
  if (["airplane", "london-bridge", "ode-to-joy"].includes(slug)) {
    const events = allEvents(m);
    const pairs = events.filter((e, i) => e.type === "quarter" && e.dots && events[i + 1]?.type === "eighth");
    if (slug === "airplane") assert.equal(pairs.length, 2);
    else assert.ok(pairs.length);
  }
  if (slug === "nabiya") {
    assert.ok(d.maxQuantErr <= 0.001);
    assert.equal(m.meter, 4);
    for (const k of [0, 1]) {
      const b = m.measures[k], v = b.voices[0];
      assert.deepEqual([b.index, b.number, b.startTick, b.lengthTicks, v.voice], [k, k + 1, k * 192, 192, 1]);
      assert.equal(v.events.length, 3);
      v.events.forEach((e, j) => {
        const i = k * 3 + j, n = [5, 3, 3, 4, 2, 2][i];
        assert.deepEqual([e.kind, e.offsetTick, e.actualTicks, e.type, e.dots, e.stem, e.heads.length],
          ["note", j * 48, j === 2 ? 96 : 48, j === 2 ? "half" : "quarter", 0, "up", 1], "C-13");
        const h = e.heads[0];
        assert.deepEqual([h.number, h.alter, h.step, h.digit, h.octave, h.accidental, h.sheetIndex],
          [n, 0, n - 1, n, 0, null, i]);
      });
    }
  }
}

if (!legacy) {
  cases.hitorigotsu = [0.25, -48, 36, 35, 141, [124]];
  cases.bamyanggang = [0.25, -12, 65, 62, 192+0.35333333333333333, [96,117,120]];
  for (const song of songs) assert.deepEqual(require("../js/standard-kalimba.js").validate(song), [], song.title);
}
freeze(songs);
let stages = 0;
const clockTicks = {};
for (const slug of Object.keys(cases)) {
  const original = songs.find(c => c.slug === slug);
  assert.ok(original, slug);
  for (const [i, part] of original.modes.entries()) {
    const notes = part.melodyOnly ? original.notes.filter(n => n.main !== false) : original.notes;
    const chart = { ...original, notes, partCode: part.code, melodyOnly: !!part.melodyOnly, bpm: part.bpm };
    const m = invariants(chart, original.notes);
    checkSong(chart, m);
    if (slug === "grandfather-clock") {
      clockTicks[part.code] = ticks(m).filter((_, j) => notes[j].main !== false);
    }
    stages++;
    if (!i || slug === "grandfather-clock") {
      console.log(slug, part.code, "measures", m.measures.length, "maxQuantErr", m.diagnostics.maxQuantErr.toFixed(6));
    }
  }
}
assert.equal(clockTicks.melody.length, 231);
assert.deepEqual(clockTicks.full, clockTicks.melody, "가락 단계에서도 원곡의 기보 위치 보존");

// O-03. 별도 지식 없이 변환하는 새 곡. 화음, 임시표, 16분 묶음, 마디를 넘는 붙임줄.
function note(beat, number, length, alter = 0, main = true) {
  return { beat, number, length, alter, main };
}
const extra = { slug: "new-piece", meter: 4, barOffset: 0.5, beats: 9, notes: [
  note(0, 1, 0.5), note(0.5, 8, 0.25, 1), note(0.5, 3, 0.25),
  note(0.75, 8, 0.25, 1), note(1, 8, 0.25), note(1.25, 9, 0.25),
  note(1.5, 6, 0.5), note(2, 7, 0.5), note(2.5, 8, 0.5), note(3, 9, 0.5),
  note(3.5, 10, 2, -1), note(5.5, 10, 1, -1), note(6.5, 10, 1)
] };
const extraModel = invariants(extra, extra.notes);
assert.equal(extraModel.grid, 0.25);
assert.equal(extraModel.stats.maxChordStack, 2);
assert.deepEqual(extraModel.measures[1].voices[0].beams[0].levels, [2, 2, 2]);
// i=11은 마디를 넘은 붙임줄 뒤의 독립 타격이므로 ♭을 다시 쓴다.
assert.deepEqual([1, 3, 4, 10, 11, 12].map(i => {
  const l = extraModel.noteIndex[i];
  return eventAt(extraModel, i).heads[l.head].accidental;
}), ["sharp", null, "natural", "flat", "flat", "natural"]);
assert.ok(eventAt(extraModel, 10).heads[0].tieToNext);
assert.ok(extraModel.measures[2].voices[0].events[0].heads[0].tieFromPrev);

// 앞 마디의 임시표를 붙임줄 머리로 새 마디에 전파하지 않는다.
for (const alter of [1, -1]) {
  for (const repeat of [0, alter]) {
    const notes = [note(0, 3, 3), note(3, 4, 2, alter), note(5, 4, 1, repeat), note(6, 4, 1)];
    const m = invariants({ slug: "tie-accidental", meter: 4, beats: 8, notes }, notes);
    const first = m.measures[1].voices[0].events[0].heads[0];
    assert.ok(first.tieFromPrev && first.accidental === null);
    assert.equal(eventAt(m, 2).heads[0].accidental, repeat === 0 ? null : alter > 0 ? "sharp" : "flat");
    assert.equal(eventAt(m, 3).heads[0].accidental, repeat === 0 ? null : "natural");
  }
}

// 같은 음 재타격이 없어도 음가 차가 큰 화음은 짧은 음만 먼저 끝낸다.
{
  const notes = [note(0, 3, 1), note(0.06, 5, 2), note(2, 7, 2)];
  const m = invariants({ slug: "short-chord-tone", meter: 4, beats: 4, notes }, notes);
  assert.deepEqual(eventAt(m, 0).heads.map(h => h.tieToNext), [false, true]);
  assert.deepEqual(m.measures[0].voices[0].events[1].heads.map(h => h.number), [5]);
}

// 마지막 두 음이 같은 높이여도 정확히 반 박 늦게 쓴 리듬은 당기지 않는다.
{
  const notes = [note(0, 8, 3.5), note(3.5, 8, 2.5)];
  const m = invariants({ slug: "written-offbeat", meter: 3, beats: 6, notes }, notes);
  assert.equal(eventAt(m, 1).offsetTick, 24);
  assert.ok(m.measures[1].voices[0].events[0].heads[0].tieFromPrev);
}

// 정박의 4분음표 흐름 밖에 있는 반 박 쉼, 엇박 앞의 쉼은 유지한다.
{
  const notes = [note(0, 3, 0.5), note(1, 5, 0.5), note(1.5, 6, 0.5), note(2.5, 7, 1.5)];
  const m = invariants({ slug: "phrase-rests", meter: 4, beats: 4, notes }, notes);
  assert.deepEqual(allEvents(m).filter(e => e.kind === "rest").map(e => [e.offsetTick, e.actualTicks]),
    [[24, 24], [96, 24]]);
}

for (const meter of [3, 4]) {
  const notes = [1, 7, 8, 14].map((n, i) => note(i / 2, n, 0.5));
  notes.push(note(meter * 2, 3, 1));
  const m = invariants({ slug: "beam-test", meter, beats: meter * 3, notes }, notes);
  const v = m.measures[0].voices[0];
  assert.equal(v.beams.length, meter === 4 ? 1 : 2);
  assert.equal(v.events[0].stem, meter === 4 ? "down" : "up");
  assert.equal(m.measures[1].voices[0].events[0].measureRest, true);
}
for (let n = -7; n <= 17; n++) {
  const p = api.pitchInfo(n, -1);
  assert.equal(p.step, n - 1);
  assert.equal(p.digit, ((n - 1) % 7 + 7) % 7 + 1);
  assert.equal(p.octave, Math.floor((n - 1) / 7));
  assert.equal(p.letter, "CDEFGAB"[p.digit - 1]);
  assert.equal(p.dots, Math.abs(p.octave));
  assert.equal(p.dotsAbove, p.octave > 0);
  assert.equal(p.accidental, "♭");
}
assert.equal(api.pitchInfo(1).ledgerBelow, 1);
assert.equal(api.pitchInfo(2).ledgerBelow, 0);
assert.equal(api.pitchInfo(17).ledgerAbove, 3);

// 같은 키로 곡을 고쳐도 이전 캐시를 쓰지 않는다. 지나치게 촘촘한 반복음은 경고한다.
const dense = { slug: "collision", meter: 4, beats: 4, notes: [
  note(0, 1, 0.25), note(0.14, 1, 0.25), note(0.28, 1, 0.25)
] };
const denseModel = invariants(dense, dense.notes);
assert.equal(denseModel.diagnostics.collisionsResolved, 1);
assert.ok(denseModel.diagnostics.lowConfidence && denseModel.diagnostics.warnings.length);
assert.deepEqual(ticks(denseModel), [0, 12, 24]);
const edited = [note(0, 2, 1), note(1, 3, 1), note(2, 4, 1)];
const updated = api.build({ ...dense, notes: edited }, edited);
assert.deepEqual(ticks(updated), [0, 48, 96]);
console.log("PASS C-01…C-13 + O-03 |", Object.keys(cases).length, "songs,", stages, "stages + synthetic scores");
