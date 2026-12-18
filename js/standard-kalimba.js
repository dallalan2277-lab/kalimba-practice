// 학생 건반의 위치와 실음은 모든 곡, 모든 단계에서 같다.
(function(root){
  "use strict";
  const tines = Object.freeze([16,14,12,10,8,6,4,2,1,3,5,7,9,11,13,15,17]);
  const midi = Object.freeze([60,62,64,65,67,69,71,72,74,76,77,79,81,83,84,86,88]);
  const valid = n => Number.isInteger(n) && n >= 1 && n <= midi.length;
  function hz(n) {
    if (!valid(n)) throw new RangeError("C조 17키 음역 밖의 건반");
    return 440 * 2 ** ((midi[n-1] - 69) / 12);
  }
  function validate(song) {
    const errors = [];
    if (!Array.isArray(song.notes) || !song.notes.length) return ["음표 없음"];
    if (song.tuning && (!Array.isArray(song.tuning) || song.tuning.length !== midi.length ||
        midi.some((value,i) => value !== song.tuning[i]))) errors.push("표준 C조 조율과 다름");
    song.notes.forEach((note,i) => {
      const at = (i+1) + "번째 음";
      if (!note || !valid(note.number)) errors.push(at + " 건반 번호 오류");
      if (note && "alter" in note && note.alter !== 0) errors.push(at + " 반음 지정");
      if (!Number.isFinite(note?.beat) || note.beat < 0 || note.beat >= song.beats ||
          note.beat < song.notes[i-1]?.beat || !Number.isFinite(note.length) || note.length <= 0)
        errors.push(at + " 시각 또는 길이 오류");
    });
    return errors;
  }
  const api = Object.freeze({tines, midi, hz, validate});
  if (typeof module !== "undefined") module.exports = api;
  else root.StandardKalimba = api;
})(globalThis);
