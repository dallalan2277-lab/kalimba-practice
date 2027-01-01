// 설명할 때는 대상 자체를 복제하지 않고 실제 버튼을 투명한 영역으로 보여 준다.
const tourKey = 'kalimbaGardenTour_v1';
let tourState = '';
try { tourState = localStorage.getItem(tourKey) || ''; } catch {}
function saveTourState(state) {
  tourState = state;
  try { localStorage.setItem(tourKey, state); } catch {}
}

// 실제 연습 화면으로 같은 구절을 세 번 보여 준다. 배경음과 기록은 건드리지 않는다.
function previewSteps() {
  const button = n => document.querySelector('#stepSwitch [data-step="'+n+'"]');
  if (!SM || !button(3) || button(3).getAttribute('aria-disabled')==='true' ||
      status!=='ready' || segment || !sheet.length) return false;
  const original = SM.step, url = location.href;
  // 곡 목록의 선택은 다음 곡의 기본값이고, 연습실의 선택은 지금 보이는 악보다.
  const remember = n => document.querySelector('#stepBar [data-step="'+n+'"]')?.click();
  const originalFull = fullKeys;
  const keyTime = active.size<tines.length ? 4800 : 0;
  const total = keyTime+16000;
  function setKeys(full) {
    if (fullKeys!==full) $(full?'all':'five').click();
  }
  const demo = $('stepDemo'), exit = $('demoExit');
  document.querySelector('footer').append(demo);
  const stages = [
    [4000,'숫자가 내려와요','선에 닿을 때 같은 숫자의 건반을 눌러요.'],
    [7000,'음표와 숫자를 함께 읽어요','세로선에 닿는 음표와 아래 숫자를 짝지어 봐요.'],
    [5000,'악보를 미리 읽어요','건반 불빛 없이 다음 음을 찾아 연주해요.']
  ];
  const start = sheet[0].beat - .85;
  const span = Math.min(chart.beats-start, Math.max(3, 4/secPerBeat()));
  const events = new AbortController(), opts = {capture:true,signal:events.signal};
  let stage=-1, frameId, last=-Infinity, nextNote, began=performance.now();
  function finish(continueTour=false, keep=false) {
    if (events.signal.aborted) return;
    events.abort();
    cancelAnimationFrame(frameId);
    demo.hidden=true;
    document.body.classList.remove('showingDemo','showingKeys');
    if (home || chart!==song) return;
    if (!keep || real) setKeys(originalFull);
    if (location.href===url) {
      if (keep) {
        remember(SM.step);
        SM.commitRoute();
      } else {
        button(original).click();
        if (location.href!==url) history.replaceState(history.state,'',url);
      }
    }
    for (const {btn} of keyMap.values()) btn.classList.remove('cue');
    draw(baseBeat);
    if (keep) $('tutorial').hidden=true;
    hint(SM.tipText(tip));
    if (continueTour) startGardenTour(true);
  }
  const song=chart;
  function frame(now) {
    if (location.href!==url) return finish();
    // 흐르는 악보는 화면 주기마다 그린다. 나머지 안내는 기존 갱신 빈도를 유지한다.
    if (stage!==1 && now-last<32) { frameId=requestAnimationFrame(frame); return; }
    last=now;
    const elapsed=now-began, ms=elapsed-keyTime;
    if (elapsed>=total) return finish(true);
    $('demoProgress').style.transform='scaleX('+(elapsed/total)+')';
    if (ms<0) {
      const full=elapsed<keyTime/2 ? originalFull : !originalFull;
      const phase=full?-2:-3;
      if (stage!==phase) {
        stage=phase;
        document.body.classList.add('showingKeys');
        setKeys(full);
        $('demoStep').textContent='가상 건반 · '+$(full?'all':'five').textContent;
        $('demoText').textContent=full?'실물과 같은 17개 건반을 모두 볼 수 있어요.':
          '이 곡에 쓰는 '+active.size+'개 건반만 크게 보여요.';
      }
      frameId=requestAnimationFrame(frame);
      return;
    }
    if (stage<0) {
      document.body.classList.remove('showingKeys');
      setKeys(originalFull);
    }
    const i=ms<4000?0:ms<11000?1:2;
    const [duration,title,text]=stages[i];
    if (stage!==i) {
      stage=i;
      nextNote=0;
      button(i+1).click();
      // 자동 전환은 다음 곡의 악보와 공유 주소를 바꾸지 않는다.
      remember(original);
      if (location.href!==url) history.replaceState(history.state,'',url);
      $('demoStep').textContent='STEP '+(i+1)+' / 3 · '+title;
      $('demoText').textContent=text;
    }
    const progress=(ms-[0,4000,11000][i])/duration;
    const beat=start+progress*span;
    // 화면의 등속 이동과 시연의 박자 계산에 같은 초/박 값을 쓴다.
    draw(beat,now,duration/(1000*span));
    while (i<2 && nextNote<sheet.length && sheet[nextNote].beat<=beat)
      light(sheet[nextNote++].number,false,230);
    frameId=requestAnimationFrame(frame);
  }
  function takeOver(e) {
    const keyboard=e.type==='keydown';
    if (exit.contains(e.target) && (!keyboard || ['Enter',' '].includes(e.key))) return;
    if (keyboard && (e.altKey || e.ctrlKey || e.metaKey ||
        ['Tab','Shift','Alt','Control','Meta'].includes(e.key))) return;
    // 곡 목록·설정·도움말로 이동할 때는 시연 중인 단계를 사용자의 선택으로 저장하지 않는다.
    const playKey=keyboard && (codes.includes(e.code) || /^(Digit|Numpad)[1-7]$/.test(e.code));
    const control=e.target.closest?.('#keys, #grip, .layoutSwitch, #start');
    finish(false,e.key!=='Escape' && (playKey || !!control));
  }
  for (const type of ['pointerdown','keydown']) window.addEventListener(type,takeOver,opts);
  exit.addEventListener('click',()=>finish(false,true),opts);
  for (const type of ['pagehide','hashchange']) window.addEventListener(type,()=>finish(),opts);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)finish()},opts);
  document.body.classList.add('showingDemo');
  demo.hidden=false;
  exit.focus({preventScroll:true});
  frame(began);
  return true;
}

// 첫 곡 목록에서 시작한다. 공유 링크를 열거나 연습 단계를 바꿀 때는 끼어들지 않는다.
function startGardenTour(afterDemo=false) {
  if (!afterDemo && !home && !document.body.classList.contains('free') &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches && previewSteps()) return;
  const tour = $('gardenTour');
  const spot = tour.querySelector('.tour-spot');
  const panel = tour.querySelector('.tour-panel');
  const progress = tour.querySelector('progress');
  const next = $('tourNext');
  const previous = $('tourBack');
  const free = document.body.classList.contains('free');
  const script = home ? [
    ['#jam', '악보 없이 연주해 볼까요?', '자유 연주에서는 17개 건반을 마음껏 튕길 수 있어요. 안내를 다시 보려면 ‘연주 방법’을 누르세요.'],
    ['#stepBar', '숫자에서 오선악보까지', '곡을 고르면 같은 부분을 세 가지 악보로 보여 드려요. STEP 2에서는 음표와 숫자를 함께 읽어 보세요.'],
    ['.filters', '난이도를 골라요', '첫걸음을 누르면 쉬운 곡만 보여요. 전체를 누르면 모든 곡을 다시 볼 수 있어요.'],
    ['#collection .entry:not([hidden])', '마음에 드는 곡을 눌러 보세요', '곡을 열면 악보와 건반이 나와요. 연습을 마친 곡은 오른쪽 동그라미에 표시할 수 있어요.']
  ] : free ? [
    ['#keys', '가운데 긴 건반부터 눌러 보세요', '화면에서 건반을 누르거나 건반에 적힌 글자 키로 연주해요.'],
    ['#grip', '건반 길이를 조절해요', '손잡이를 위아래로 끌어 보세요. 두 번 누르면 원래 길이로 돌아와요.'],
    ['#backHall', '다른 곡을 고를까요?', '곡 목록으로 돌아가면 악보를 보며 연습할 곡을 고를 수 있어요.']
  ] : [
    ['#stepSwitch', '어떤 악보로 연습할까요?', '1은 떨어지는 숫자, 2는 음표와 숫자가 함께 흐르는 악보, 3은 미리 읽고 혼자 연주하는 악보예요.'],
    ['#mixBtn', '어떤 악기로 연주할까요?', '내 악기가 있다면 ‘실물 칼림바로 연주’를 켜세요. 화면 건반이나 키보드로 연습하려면 꺼 주세요.'],
    ['.speed', '빠르면 천천히 연습해요', '−를 누르면 느려지고 +를 누르면 빨라져요. 숫자가 작을수록 더 천천히 연주해요.'],
    ['#guide', '안내음을 들어 보세요', '켜면 연주할 음을 들려줘요. 익숙해지면 끄고 반주에 맞춰 연주해 보세요.'],
    ['#start', '준비되면 연주를 시작해요', '재생 버튼을 누르면 시작해요. 한 번 더 누르면 잠시 멈출 수 있어요.']
  ];
  if (!home && !free && active.size<tines.length) {
    const direct=$('five').getBoundingClientRect().width>0;
    const how=direct?'곡 제목 옆에서 두 버튼을 눌러 바꿔 보세요.':
      (real?'연주 설정에서 ‘실물 칼림바로 연주’를 끄면 건반을 확대할 수 있어요.':
        '연주 설정에서 ‘17음 전체 보기’를 켜거나 꺼 보세요.');
    script.unshift([direct?'[aria-label="건반 배치"]':'#mixBtn',
      $('five').textContent+' 또는 17음 전체',how]);
  }
  const steps = script.map(([selector,title,text]) => ({target:document.querySelector(selector),title,text}))
    .filter(item => item.target?.getBoundingClientRect().width);
  if (!steps.length) return;
  let index = 0;
  const fromHall = home;
  const startY = window.scrollY;
  function position() {
    if (!tour.open) return;
    const target = steps[index].target;
    const w = tour.clientWidth, h = tour.clientHeight;
    panel.style.maxHeight = 'none';
    if (fromHall) {
      // 가로 화면에서도 고정 머리글과 안내창 사이에 실제 버튼이 보이게 한다.
      const rect = target.getBoundingClientRect();
      const header = document.querySelector('header').offsetHeight;
      const top = Math.max(header+10, Math.min((h-rect.height)/2, h-panel.offsetHeight-rect.height-32));
      window.scrollBy({top:rect.top-top,behavior:'instant'});
    }
    const r = target.getBoundingClientRect();
    const x = Math.max(2,r.left-5), y = Math.max(2,r.top-5);
    const right = Math.min(w-2,r.right+5), bottom = Math.min(h-2,r.bottom+5);
    Object.assign(spot.style,{left:x+'px',top:y+'px',width:(right-x)+'px',height:(bottom-y)+'px'});
    const above = y > h-bottom && h-bottom < panel.offsetHeight+24;
    const space = above ? y : h-bottom;
    panel.style.maxHeight = Math.max(80,space-24)+'px';
    const left = Math.max(12,Math.min(w-panel.offsetWidth-12,(x+right-panel.offsetWidth)/2));
    panel.style.left = left+'px';
    panel.style.top = (above ? y-12-panel.offsetHeight : bottom+12)+'px';
  }
  function show(n) {
    index = n;
    const {title,text} = steps[index];
    progress.max = steps.length;
    progress.value = index+1;
    $('tourCount').textContent = (index+1)+' / '+steps.length;
    $('tourTitle').textContent = title;
    $('tourText').textContent = text;
    previous.hidden = !index;
    next.textContent = index === steps.length-1 ? '완료' : '다음';
    panel.scrollTop = 0;
    position();
    if (!index) next.focus({preventScroll:true});
  }
  previous.onclick = () => show(index-1);
  next.onclick = () => index+1 === steps.length ? tour.close() : show(index+1);
  $('tourSkip').onclick = () => {
    saveTourState('done');
    tour.close();
  };
  tour.oncancel = () => saveTourState('done');
  tour.onkeydown = event => {
    if (event.key === 'ArrowRight') next.click();
    else if (event.key === 'ArrowLeft' && index) previous.click();
  };
  const observer = new ResizeObserver(position);
  tour.onclose = () => {
    observer.disconnect();
    if (fromHall && home) window.scrollTo(0,startY);
  };
  tour.showModal();
  show(0);
  observer.observe(tour);
  for (const {target} of steps) observer.observe(target);
}


// 수동 재생은 자동 안내 이력과 관계없이 가능하다.
document.querySelectorAll('.tour-open').forEach(button => {
  button.onclick = () => {
    button.closest('dialog').close();
    startGardenTour();
  };
});
let wasHall = home;
function autoTour() {
  const list = home && !tourState;
  const practice = !home && wasHall && tourState === 'hall' && !document.body.classList.contains('free');
  wasHall = home;
  if (!list && !practice) return;
  requestAnimationFrame(() => {
    if (home !== list || document.querySelector('dialog[open]')) return;
    saveTourState(list ? 'hall' : 'done');
    startGardenTour();
  });
}
window.addEventListener('hashchange', autoTour);
autoTour();
