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
    "   const _u='sound/'+id,_s=/^((?!chrome|crios|fxios|edgios|android).)*safari/i.test(navigator.userAgent);if(_s){const _c=window._mrB||(window._mrB=new Map());if(_c.has(id)){track.src=_c.get(id)}else{fetch(_u).then(r=>r.ok?r.blob():Promise.reject()).then(b=>{const u=URL.createObjectURL(b);_c.set(id,u);if(track.dataset.track===id)track.src=u}).catch(()=>{if(track.dataset.track===id)track.src=_u})}}else{track.src=_u}");
  replace("+'<br>'+chart.scope;", "+'<br>'+String(chart.scope||'').replace(/\\s*\\u00b7?\\s*\\uad50\\uc0ac\\uc6a9\\s*\\uac80\\uc218\\ubcf8/g,'');");
  replace('<div class="endline">', '<div class="endline"><a href="/">정원 홈</a>');
  return source;
}
