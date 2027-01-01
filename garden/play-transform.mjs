import { read } from '../scripts/public-lib.mjs';

// Keep source line endings, including the embedded chart. Never serialize the practice DOM.
export function publicPlay(source) {
  const replace = (pattern, value = '') => {
    const next = source.replace(pattern, value);
    if (next === source) throw new Error(`연습실 원본을 확인하세요. 변환 위치가 달라졌습니다. ${pattern}`);
    source = next;
  };

  replace(/^#offline [^\n]*\n/gm);
  replace(/<dialog id="offline"[\s\S]*?<\/dialog>/);
  replace(/^const isLocal=.*\r?\n/m);
  replace(/ if\(isLocal\)\$\('offline'\)\.showModal\(\);\s*else window\.QrDock\.toggle\(\)/, ' window.QrDock.toggle()');
  replace(/^ if\(!isLocal&&new URLSearchParams\(location\.search\)\.has\('teacher'\)\)window\.QrDock\.open\(\);\r?\n/m);
  replace(/&&!isLocal|if\(!isLocal\)/g);
  replace(/\/\*\r?\n \* qr-dock\.js[\s\S]*?\*\//);
  replace(/      loc\.searchParams\.delete\('교사'\);\s*loc\.searchParams\.delete\('teacher'\);/, "      loc.search = '';");
  replace(/schoolAddress/g, 'shareAddress');
  replace(/class-qr/g, 'share-qr');
  replace(/학생용 QR 코드|학생용 주소 QR 코드|학생 접속용 QR 코드/g, '공유 QR 코드');
  replace(/학생용 QR/g, '공유');
  replace('학생 기기로 스캔하세요', '다른 기기로 스캔하세요');
  replace('function alignTrack(b,force=false){',
    original => read('garden/backing-mix.js') + '\n' + original);
  replace('activateAudio();state("playing");scheduleFrom(baseBeat);',
    `activateAudio();
 prepareBackingMix($('lessonTrack'));
 state("playing");scheduleFrom(baseBeat);`);

  // 공개판 밤양갱은 반주가 다른 곡보다 약 5 dB 크다. 안내를 끄면 원래 반주로 돌아간다.
  replace('const guideLevel=secondary=>', `const isBamGuide = () => chart.slug === 'bamyanggang' && guide && levels.melody > 0;
const guideLevel=secondary=>(isBamGuide() ? 1.5 : 1)*`);
  replace('levels.backing*.01*fade', 'levels.backing*.01*fade*(isBamGuide() ? .55 : 1)');
  // 화면 건반도 실물 연주와 마찬가지로 여섯 예비박을 들려준다.
  replace('chart.trackLead&&!real&&chart.slug!=="greensleeves"',
    'chart.trackLead&&!real&&!isBamGuide()&&chart.slug!=="greensleeves"');

  // 첫 마디 진입 때 화면이 잠시 멎어도 두 타격은 오디오 시계에서 제때 울리도록 한다.
  replace('  while(nextSound<sheet.length&&sheet[nextSound].beat<=ahead){',
    `  const guideAhead = isBamGuide() && !segment && b < 0 ? b + .55/secPerBeat() : ahead;
  while(nextSound<sheet.length&&sheet[nextSound].beat<=guideAhead){`);
  replace('   pluck(item.number,at+Math.max(0,(item.beat-b)*secPerBeat()),guideLevel(secondary),guideBus,secondary);',
    `   const when = at + Math.max(0, (item.beat - b) * secPerBeat());
   let output = guideBus;
   // 첫 두 음은 같은 건반이다. 다음 타격 직전에 첫 음의 잔향만 부드럽게 줄인다.
   if (isBamGuide() && item === sheet[0] && sheet[1]?.number === item.number) {
     const repeat = at + (sheet[1].beat - b) * secPerBeat();
     output = audio.createGain();
     output.connect(guideBus);
     output.gain.setValueAtTime(1, Math.max(when, repeat - .035));
     output.gain.linearRampToValueAtTime(0, Math.max(when + .005, repeat - .005));
   }
   pluck(item.number, when, guideLevel(secondary), output, secondary);`);

  replace('if(Math.abs(deck.volume-volume)>.0005)deck.volume=volume;', 'setBackingVolume(deck, volume);');
  replace('el.volume=0;el.preservesPitch=true;', 'setBackingVolume(el, 0);el.preservesPitch=true;');
  replace('if(!sound)silence();', "if(!sound){silence();setBackingVolume($('lessonTrack'), 0)}");
  replace(" const target=$('lessonTrack');", " const target=$('lessonTrack');\n if(!target.hasAttribute('src'))return;");
  replace("   track.src='sound/'+id;", '   loadBackingTrack(track, id);');
  replace("+'<br>'+chart.scope;", "+'<br>'+String(chart.scope||'').replace(/\\s*\\u00b7?\\s*\\uad50\\uc0ac\\uc6a9\\s*\\uac80\\uc218\\ubcf8/g,'');");
  replace('곡을 고르고, 내려오는 음표에 맞춰 건반을 튕겨 보세요.', '악보를 고르고 원하는 곡을 연주해 보세요.');
  // /와 기존 /play/ 링크 모두 연습실 자산 한 벌을 사용한다.
  replace(/(href|src)="(css|js)\//g, '$1="/play/$2/');
  replace(/<div class="wordmark">([^\n]*?칼림바 정원)<\/div>/,
    '<a class="wordmark" href="/" aria-label="칼림바 정원 처음으로">$1</a>');
  replace('<div class="endline">', '<div class="endline"><a href="/info/">이용 안내</a>');
  replace('채점하지 않고 마이크도 쓰지 않아요.', '실물 연주에서는 점수를 매기지 않아요.');
  // 공개판은 곡을 열 때마다 장치와 실제 연주 음을 기준으로 배치를 정한다.
  replace(/^  fullKeys=true;\r?\n(?=  SM\?\.applyRoute)/m);
  replace('active=new Set(chart.slug==="free"?tines:sheet.map(n=>n.number));', old =>
    old+'\n fullKeys=defaultFullKeys();');
  replace('if(real){fullKeys=true;layout()}', 'fullKeys=defaultFullKeys();layout()');
  replace('(chart.yVideo?active.size:chart.keys)', 'active.size');
  replace('!!chart.yVideo&&active.size===17', 'active.size===tines.length');
  replace('chart.yVideo?active.has(n):n<=chart.keys||active.has(n)', 'active.has(n)');
  replace('function layout(){', `function phoneLayout(){
 return matchMedia('(max-width: 599px), (max-height: 540px) and (max-width: 1000px) and (orientation: landscape)').matches;
}
function defaultFullKeys(){
 return real||chart.slug==='free'||active.size===tines.length||!phoneLayout();
}
function layout(){`);
  replace('<label><input type="checkbox" id="sectionLoop">', '<label id="keyChoice"><input type="checkbox" id="showAllKeys">17음 전체 보기</label>\n $&');
  replace('document.body.classList.toggle("allKeys",fullKeys);', old => old+`
 $("keyChoice").hidden=real||active.size===tines.length;
 $("showAllKeys").checked=fullKeys;`);
  // 시연은 표시할 박자만 바꾼다. 재생·채점·오디오 시계는 시작하지 않는다.
  // 단계 전환 직후 크기를 다시 잴 때 대기 중인 첫 박자로 덮어쓰지 않는다.
  replace('SM?.resize();draw(current());', 'SM?.resize();if(!(SM?.step===2 && document.body.classList.contains("showingDemo")))draw(current());');
  replace('function draw(b,ts){', 'function draw(b,ts,previewSpb=0){');
  replace('const tick=status==="ready"?', 'const tick=!previewSpb&&status==="ready"?');
  replace('b,outcomes,status,guide,secPerBeat(),ts,outcomesVer)', 'b,outcomes,previewSpb?"playing":status,!!previewSpb||guide,previewSpb||secPerBeat(),ts,outcomesVer)');
  replace(/<dialog id="introHelp"[\s\S]*?<\/dialog>/, () => read('garden/welcome.html') + read('garden/tour.html'));
  replace('</head>', () => '<style>\n' + read('garden/welcome.css') + read('garden/tour.css') + '</style>\n</head>');
  replace("if(home)$('introHelp').showModal()", 'if(home)openGardenGuide()');
  replace(/^route\(\);$/m, () => [
    "if(phoneLayout()) $('real').checked=false;",
    read('garden/welcome.js'),
    "$('showAllKeys').onchange=()=>{fullKeys=$('showAllKeys').checked;layout()};",
    'route();', read('garden/tour.js')
  ].join('\n'));
  replace(/<dialog id="help"[\s\S]*?<\/dialog>/, old => {
    const feedback = old.match(/<div class="feedbackRow">.*?<\/div>/);
    if (!feedback) throw new Error('연주 방법의 의견 보내기 링크를 확인하세요.');
    return read('garden/practice-help.html').replace('<!-- feedback -->', () => feedback[0]);
  });
  replace(/  document\.querySelector\('#help h2\+p'\)\.textContent=[^\n]+/);
  replace(/\$\('clockGuide'\)\.textContent='상단에서 '[^\n]+\+p\.text;/, "$('clockGuide').textContent=p.text;");
  replace("else $('help').showModal()", "else openPracticeGuide()");
  return source;
}
