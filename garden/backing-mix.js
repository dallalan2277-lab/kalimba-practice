// 원본 MP3의 곡 전체 음량과 주파수 분포를 기준으로 보정한다.
// 순서와 단위: 전체 음량, 저음, 중음, 고음 (dB). 음색 보정 후 목표는 약 -21.6 LUFS.
const backingProfiles = {
  'nabiya':            [ 0.5, -2.0, 2.0,  3.0],
  'airplane':          [ 0.4, -2.0, 2.0,  3.0],
  'twinkle':           [ 0.8, -2.2, 2.2,  3.0],
  'london-bridge':     [ 0.5, -2.0, 2.0,  3.0],
  'old-macdonald':     [ 0.9, -2.4, 2.4,  3.0],
  'ode-to-joy':        [ 0.8, -2.2, 2.2,  3.0],
  'edelweiss':         [ 0.8, -1.8, 1.8,  2.5],
  'grandfather-clock': [ 3.9, -0.6, 0.6,  1.1],
  'canon-in-d':        [ 1.6, -2.8, 2.6,  3.5],
  'greensleeves':      [ 1.1, -2.3, 2.2,  2.7],
  'carousel':          [ 1.5, -1.1, 0.6,  0.7],
  'ocean':             [ 0.9, -0.8, 0.4,  0.5],
  'always':            [ 1.2, -0.7, 1.3,  1.8],
  'dream-adult':       [-1.9, -1.5, 0.6, -0.7],
  'hitorigotsu':       [-1.2, -1.8, 1.6,  2.1],
};

// 한 오디오 요소는 한 번만 연결한다. 안내음과 직접 치는 건반은 별도 경로를 쓴다.
let backingMix = null;
function createBackingMix(context, track) {
  const low = context.createBiquadFilter();
  low.type = 'lowshelf';
  low.frequency.value = 210;
  const mid = context.createBiquadFilter();
  mid.type = 'peaking';
  mid.frequency.value = 850;
  mid.Q.value = 0.85;
  const high = context.createBiquadFilter();
  high.type = 'highshelf';
  high.frequency.value = 1450;
  const trim = context.createGain();
  trim.gain.value = 0;
  low.connect(mid).connect(high).connect(trim);
  context.createMediaElementSource(track).connect(low);
  trim.connect(context.destination);
  return { low, mid, high, trim };
}

function prepareBackingMix(track) {
  if (!audio || !audio.createMediaElementSource) return;
  if (!backingMix) {
    try {
      backingMix = createBackingMix(audio, track);
    } catch {
      // 오디오 요소 연결을 지원하지 않는 브라우저는 기존 음량 조절을 사용한다.
      return;
    }
  }
  // 밤양갱은 안내음 켜짐 여부에 따라 따로 보정한다. 곡 이동 시 이전 설정도 지운다.
  const [level, low, mid, high] = backingProfiles[chart.slug] ?? [0, 0, 0, 0];
  backingMix.low.gain.value = low;
  backingMix.mid.gain.value = mid;
  backingMix.high.gain.value = high;
  backingMix.multiplier = 10 ** (level / 20);
  setBackingVolume(track, 0);
  track.volume = 1;
}

function setBackingVolume(track, volume) {
  // 일부 모바일 브라우저에서는 오디오 요소의 volume 속성이 고정된다.
  if (backingMix) {
    const gain = backingMix.trim.gain;
    const target = backingMix.multiplier * volume;
    if (gain.value !== Math.fround(target)) gain.value = target;
  } else if (Math.abs(track.volume - volume) > 0.0005) {
    track.volume = volume;
  }
}

// Safari는 반주 파일을 다 받은 뒤 재생한다. 기다리는 동안 이전 곡이 나오지 않게 한다.
const backingBlobs = new Map();
function loadBackingTrack(track, id) {
  const url = '/play/sound/' + id;
  if (!/^((?!chrome|crios|fxios|edgios|android).)*safari/i.test(navigator.userAgent)) {
    track.src = url;
    return;
  }
  if (backingBlobs.has(id)) {
    track.src = backingBlobs.get(id);
    return;
  }
  track.removeAttribute('src');
  track.load();
  fetch(url).then(response => {
    if (!response.ok) throw new Error('반주 로드 실패');
    return response.blob();
  }).then(blob => {
    if (track.dataset.track !== id || backingBlobs.has(id)) return;
    const src = URL.createObjectURL(blob);
    backingBlobs.set(id, src);
    track.src = src;
  }).catch(() => {
    if (track.dataset.track === id) track.src = url;
  });
}
