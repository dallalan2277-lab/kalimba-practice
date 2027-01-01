// 악기 선택은 첫 곡을 열기 전에 복원한다. 연습실 설정에서 바꿔도 같은 값을 쓴다.
const instrumentKey = 'kalimbaGardenInstrument_v1';
function rememberInstrument() {
  try { localStorage.setItem(instrumentKey, $('real').checked ? 'real' : 'virtual'); } catch {}
}
try {
  const saved = localStorage.getItem(instrumentKey);
  if (saved) $('real').checked = saved === 'real';
} catch {}
$('real').addEventListener('change', rememberInstrument);

function openGardenGuide() {
  const current = document.querySelector('#stepBar [aria-checked="true"]');
  $('gardenScores').hidden = !current;
  $('gardenChoices').elements.score.value = current?.dataset.step || '1';
  $('gardenChoices').elements.instrument.value = $('real').checked ? 'real' : 'virtual';
  $('introHelp').showModal();
  $('introHelp').scrollTop = 0;
}
$('gardenChoices').addEventListener('submit', event => {
  event.preventDefault();
  // 기존 악보 선택 버튼에 맡겨 저장값과 연습실의 선택 표시를 일치시킨다.
  const {score, instrument} = event.currentTarget.elements;
  $('real').checked = instrument.value === 'real';
  rememberInstrument();
  $('introHelp').close();
  document.querySelector('#stepBar [data-step="' + score.value + '"]')?.click();
});

function openPracticeGuide() {
  const free = document.body.classList.contains('free');
  const step = SM?.step || 1;
  const option = document.querySelector('#gardenScores input[value="' + step + '"]').parentElement;
  const name = real ? '실물 칼림바' : '가상 칼림바';
  $('helpContext').textContent = free ? '자유 연주' : chart.title + '  ·  ' + name;
  $('helpMode').textContent = free ? '가상 칼림바' : option.querySelector('strong').textContent;
  $('helpPicture').replaceChildren(option.querySelector('svg').cloneNode(true));
  const tips = {
    1: '음표 아래쪽이 빛나는 선에 닿을 때 같은 숫자의 건반을 한 번 튕겨요.',
    2: '음표가 빛나는 세로선에 닿을 때 해당 음을 연주해요.',
    3: '다음 마디를 미리 읽고 반주에 맞춰 연주해요. 악보는 자동으로 넘어가요.'
  };
  $('helpTiming').textContent = free ? '화면 건반을 누르거나 아래에 적힌 글자 키를 눌러 보세요.' : tips[step];
  const starts = {
    bamyanggang: '여섯 박을 세고 마지막 박 끝에서 첫 솔을 쳐요. 마지막 높은 도는 세 박을 울려요.',
    'dream-adult': '기타 전주를 듣고 네 번째 마디에서 시작해요. 첫 도 두 개를 짧게 연주하세요.'
  };
  $('songStart').textContent = starts[chart.slug] || '';
  $('songStart').hidden = !starts[chart.slug];
  $('help').querySelectorAll('details').forEach(item => item.open = false);
  $('help').showModal();
  $('help').scrollTop = 0;
}
