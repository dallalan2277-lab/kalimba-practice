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
  replace("   track.src='sound/'+id;",
    "   const _u='/play/sound/'+id,_s=/^((?!chrome|crios|fxios|edgios|android).)*safari/i.test(navigator.userAgent);if(_s){const _c=window._mrB||(window._mrB=new Map());if(_c.has(id)){track.src=_c.get(id)}else{fetch(_u).then(r=>r.ok?r.blob():Promise.reject()).then(b=>{const u=URL.createObjectURL(b);_c.set(id,u);if(track.dataset.track===id)track.src=u}).catch(()=>{if(track.dataset.track===id)track.src=_u})}}else{track.src=_u}");
  replace("+'<br>'+chart.scope;", "+'<br>'+String(chart.scope||'').replace(/\\s*\\u00b7?\\s*\\uad50\\uc0ac\\uc6a9\\s*\\uac80\\uc218\\ubcf8/g,'');");
  replace('곡을 고르고, 내려오는 음표에 맞춰 건반을 튕겨 보세요.', '악보를 고르고 원하는 곡을 연주해 보세요.');
  // /와 기존 /play/ 링크 모두 연습실 자산 한 벌을 사용한다.
  replace(/(href|src)="(css|js)\//g, '$1="/play/$2/');
  replace(/<div class="wordmark">([^\n]*?칼림바 정원)<\/div>/,
    '<a class="wordmark" href="/" aria-label="칼림바 정원 처음으로">$1</a>');
  replace('<div class="endline">', '<div class="endline"><a href="/info/">이용 안내</a>');
  replace('채점하지 않고 마이크도 쓰지 않아요.', '실물 연주에서는 점수를 매기지 않아요.');
  replace(/<dialog id="introHelp"[\s\S]*?<\/dialog>/, () => read('garden/welcome.html') + read('garden/tour.html'));
  replace('</head>', () => '<style>\n' + read('garden/welcome.css') + read('garden/tour.css') + '</style>\n</head>');
  replace("if(home)$('introHelp').showModal()", 'if(home)openGardenGuide()');
  replace(/^route\(\);$/m, () => [read('garden/welcome.js'), 'route();', read('garden/tour.js')].join('\n'));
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
