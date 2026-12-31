import { mountKalimba, NOTE_ORDER } from './engine.js';
import angleImgURL from './assets/kalimba-angle.webp';
import macroImgURL from './assets/kalimba-macro.webp';

const $ = id => document.getElementById(id);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const names = ['도','레','미','파','솔','라','시'];
const shortcut = 'QWEASDFGHJKL;UIOP';
const mark = n => (n - 1) % 7 + 1;
const dots = n => '•'.repeat(Math.floor((n - 1) / 7));
const written = n => mark(n) + dots(n);
const label = n => names[(n - 1) % 7] + (n > 14 ? ' 두 옥타브 위' : n > 7 ? ' 한 옥타브 위' : '');
const make = (tag,cls,txt) => { const el=document.createElement(tag); if(cls) el.className=cls; if(txt!==undefined) el.textContent=txt; return el; };
// This 14-note span was supplied by the project owner. No track is fetched or auto-played.
const guide = Object.freeze([1,1,5,5,6,6,5,4,4,3,3,2,2,1]);
const exercise = Object.freeze([1,3,2,1]); // original note-reading exercise; all three views use the same pitches.
let guidePos=0, guided=true, bloomCount=0, step=1, stepPos=0, instrument;
let invoking = null; // marks non-stage input during the synchronous engine callback
const pickTimers=new WeakMap();
function flash(el) {
  if (!el) return;
  el.classList.add('is-playing');
  clearTimeout(pickTimers.get(el));
  pickTimers.set(el,setTimeout(()=>el.classList.remove('is-playing'),260));
}
const firstBuds = new Map(), pitchBlooms = Array(18).fill(0);
function seed(n,row) {
  const span=make('span','seed');span.dataset.bloom='';span.dataset.pitch=String(n);
  span.style.gridColumnStart=String(NOTE_ORDER.indexOf(n)+1);span.style.gridRowStart=String(row);return span;
}
function bloom(n,inView) {
  const garden=$('garden-trace');
  bloomCount++; garden.dataset.total=String(bloomCount);
  const row=++pitchBlooms[n];
  const flower=row===1?firstBuds.get(n):seed(n,row);
  if(row!==1)garden.append(flower);
  flower.classList.add('is-open');
  $('bloom-counter').textContent=bloomCount+'송이 피었어요';
  // Equal columns use the real tine positions. The tray scrolls internally without moving the document.
  // Repeated pitches grow another flower in the same column; no input overwrites an old flower.
  if(inView && garden.scrollHeight>garden.clientHeight) {
    const t=garden.getBoundingClientRect(), r=flower.getBoundingClientRect();
    if(r.bottom>t.bottom)garden.scrollTop+=r.bottom-t.bottom;
    else if(r.top<t.top)garden.scrollTop-=t.top-r.top;
  }
}
function buildRibbon() {
  const nodes=[]; guide.forEach((n,i)=>{
    if (i===7) {const sep=make('span','phrase-break','—'); sep.setAttribute('aria-hidden','true'); nodes.push(sep);}
    const el=make('span','ribbon-note',written(n)); el.dataset.index=String(i);el.dataset.pitch=String(n); nodes.push(el);
  });
  $('ribbon').replaceChildren(...nodes);
}
function syncGuide() {
  const done=guidePos===guide.length, active=guided&&!done;
  $('guide-counter').textContent=guidePos+' / '+guide.length;
  $('first').dataset.guided=String(guided);
  $('ribbon').dataset.progress=String(guidePos);
  all('.ribbon-note',$('ribbon')).forEach((el,i)=>{
    el.classList.toggle('is-played',i<guidePos); el.classList.toggle('is-current',active&&i===guidePos);
    if(active&&i===guidePos) el.setAttribute('aria-current','step'); else el.removeAttribute('aria-current');
  });
  $('first').classList.toggle('is-complete',done);
  $('guide-result').hidden=!done;
  $('guide-toggle').textContent=guided?'음 안내 켜짐':'음 안내 꺼짐';
  $('guide-toggle').setAttribute('aria-pressed',String(guided));
  $('guide-hint').textContent=done?'열네 음이 이어져 정원이 피었어요. 이제 반주에 맞춰 한 곡을 완성해 보세요.':active?'다음은 '+written(guide[guidePos])+' '+label(guide[guidePos])+'. 금빛 건반을 튕겨 보세요.':'자유롭게 튕겨 보세요. 음 안내를 다시 켜면 멈춘 자리에서 이어요.';
  instrument?.setTarget(active?guide[guidePos]:null);
}
function onNote(n,detail={}) {
  if (!Number.isInteger(n)||n<1||n>17) return;
  const source=invoking?.act||'first';
  $('note-readout').dataset.lastNote=String(n);
  $('note-readout').textContent=written(n)+' '+label(n);
  bloom(n,source==='first');
  if(source==='first' && guided && guidePos<guide.length) {
    if (n===guide[guidePos]) {
      guidePos++; syncGuide();
      if(guidePos===guide.length) $('announcer').textContent='작은 별 열네 음을 완주했어요. 이어서 연습할 수 있어요.';
    }
  } else if(source==='steps') {
    if(stepPos===exercise.length) stepPos=0;
    if(n===exercise[stepPos]) stepPos++;
    paintStep();
    $('step-feedback').textContent=stepPos===exercise.length?'도·미·레·도, 네 음을 다 연주했어요.':written(n)+' '+label(n)+' · '+stepPos+' / 4';
  }
  if(source!=='first') flash(document.querySelector('[data-bed="'+source+'"] [data-pitch="'+n+'"]'));
}
function play(n,act) {
  if(!instrument) { $('announcer').textContent='악기를 준비하지 못했어요. 연습실 링크를 이용해 주세요.'; return; }
  invoking={act};
  try { instrument.play(n); } finally { invoking=null; }
}

const parts={
  tines:{copy:'건반 끝을 튕기면 금속이 떨려요. 가운데 긴 건반은 낮은 도, 가장자리의 짧은 건반은 높은 음을 내요.',caption:'스프링강 건반 확대',demo:[1,15]},
  bridge:{copy:'은빛 받침대가 금속 건반을 받쳐요. 건반의 떨림이 이곳을 지나 나무 몸통에 전해져요.',caption:'은빛 받침대와 고정 나사',demo:[5]},
  hole:{copy:'나무 몸통 속 공기도 함께 떨려요. 몸통 앞의 둥근 울림구멍을 통해 그 울림이 밖으로 퍼져요.',caption:'원목 몸통과 원형 울림구멍',demo:[1,3,5]}
};
if($('anatomy-angle')) $('anatomy-angle').src=angleImgURL;
if($('anatomy-macro')) $('anatomy-macro').src=macroImgURL;
function selectPart(id,audition=false){
  const p=parts[id];if(!p)return;
  all('button[data-part]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.part===id)));
  document.querySelector('.anatomy-plate').dataset.part=id;
  $('part-copy').textContent=p.copy;
  if($('part-caption')) $('part-caption').textContent=p.caption;
  if(audition) p.demo.forEach((n,i)=>setTimeout(()=>play(n,'inside'),i*110));
}
all('button[data-part]').forEach(button=>button.addEventListener('click',()=>selectPart(button.dataset.part,true)));
all('button[data-part-pin]').forEach(pin=>pin.addEventListener('click',()=>selectPart(pin.dataset.partPin,true)));

const stepText={
  1:'아래로 내려오는 숫자와 같은 건반을 튕겨 보세요. 한 음을 맞추면 다음 음이 내려와요.',
  2:'세로선에 닿은 음표와 그 아래 숫자를 함께 읽어 보세요. 연주하면 악보가 한 음씩 흘러요.',
  3:'악보를 먼저 눈으로 끝까지 읽고 건반을 튕겨 보세요. 지금 칠 건반은 표시되지 않아요.'
};
function notation(stepNumber,pos) {
  if(stepNumber===1){
    const playable=pos<exercise.length;
    const remaining=exercise.slice(pos);
    // 17 equal horizontal columns match the physical key rail below. Row nearest the keys plays first.
    const col=n=>NOTE_ORDER.indexOf(n)*30+15;
    const lines=Array.from({length:18},(_,i)=>'<path d="M'+(i*30)+' 0v101"/>').join('');
    const notes=remaining.slice(0,4).map((n,i)=>{
      const x=col(n), y=94-i*24;
      return '<g class="fall-note degree-'+mark(n)+(i===0?' active':'')+'"><rect x="'+(x-12)+'" y="'+(y-16)+'" height="20" width="24" rx="6"/><text x="'+x+'" y="'+y+'" text-anchor="middle">'+written(n)+'</text></g>';
    }).join('');
    return '<svg class="lane-preview step-lanes" viewBox="0 0 510 107" preserveAspectRatio="none" width="100%" height="105"><g stroke="currentColor" opacity=".17">'+lines+'</g><path d="M0 102h510" stroke="currentColor" opacity=".46"/>'+notes+(playable?'':'<text x="255" y="56" text-anchor="middle" fill="currentColor">네 음을 모두 연주했어요</text>')+'</svg>';
  }
  // In the treble staff E4 is on the bottom line; middle C4 has its own ledger line.
  const fixed=stepNumber===3;
  let staff=''; [27,36,45,54,63].forEach(y=>staff+='<line x1="12" y1="'+y+'" x2="438" y2="'+y+'" stroke="#817b77" stroke-width="1"/>');
  const clef='<g fill="none" stroke="#363242" stroke-linecap="round" stroke-linejoin="round"><path d="M35 71c0 6-6 9-10 6-4-3-2-9 3-9 4 0 6 4 4 7" stroke-width="2.1"/><path d="M35 71V18c0-6 6-7 7-2 2 6-14 17-14 31 0 11 10 16 18 11 7-4 8-14 2-18-6-4-14 0-14 7 0 5 4 8 8 7" stroke-width="2.3"/></g>';
  const cursor=fixed?'':'<path d="M132 14v65" stroke="#28786d" stroke-width="2"/>';
  let music=''; exercise.forEach((n,i)=>{
    const x=(fixed?112:132)+(fixed?i:(i-Math.min(pos,3)))*74, y=72-(n-1)*4.5;
    if(x<62||x>428)return;
    music+='<g fill="#282937" stroke="#282937">'+(n===1?'<path d="M'+(x-12)+' 72h24"/>':'')+'<ellipse cx="'+x+'" cy="'+y+'" rx="7.4" ry="4.8" transform="rotate(-16 '+x+' '+y+')"/><path d="M'+(x+6.8)+' '+(y-1)+'v-30" stroke-width="1.8"/></g><text x="'+x+'" y="95" text-anchor="middle" fill="#383340" font-size="14" font-weight="700">'+written(n)+'</text>';
  });
  return '<svg class="staff-preview" viewBox="0 0 450 104" preserveAspectRatio="xMidYMid meet" width="100%" height="108"><rect x="0" y="0" width="450" height="104" rx="8" fill="#f4efe5"/>'+staff+clef+cursor+music+'</svg>';
}
function paintStep(){
  $('step-preview').dataset.step=String(step);
  $('step-preview').dataset.progress=String(stepPos);
  $('step-copy').textContent=stepText[step];
  $('notation').innerHTML=notation(step,stepPos);
  const key=step===1 && stepPos<exercise.length?exercise[stepPos]:null;
  all('[data-bed="steps"] .mini-tine').forEach(b=>b.classList.toggle('is-target',Number(b.dataset.pitch)===key));
  $('step-entry').href='/play/#song=twinkle'+(step===1?'':'&step='+step);
}
all('[data-step-target]').forEach(button=>button.addEventListener('click',()=>{
  step=Number(button.dataset.stepTarget);stepPos=0;
  all('[data-step-target]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  $('step-feedback').textContent='0 / 4';paintStep();
}));

all('[data-level-filter]').forEach(button=>button.addEventListener('click',()=>{
  const wanted=button.dataset.levelFilter;let total=0;
  all('[data-level-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  all('li[data-level]',$('songs-list')).forEach(li=>{li.hidden=wanted!=='0'&&li.dataset.level!==wanted; if(!li.hidden)total++;});
  $('catalog-count').textContent=total+'곡';
}));
function buildKeybed(bed){
  const act=bed.dataset.bed;
  const controls=NOTE_ORDER.map((n,i)=>{
    const b=make('button','mini-tine degree-'+mark(n));b.type='button';b.dataset.pitch=String(n);
    b.dataset[act==='inside'?'registerKey':act==='steps'?'stepPlay':'audition']=String(n);
    b.setAttribute('aria-label',written(n)+' '+label(n)+' 연주, '+shortcut[i]+' 키');
    b.title=label(n)+' · '+shortcut[i];
    b.append(make('span','octave',dots(n)||'\u00a0'), make('b','digit',String(mark(n))), make('small','note-name',names[(n-1)%7]));
    // One tab stop per keyboard; arrows move the active physical key.
    b.tabIndex=i===8?0:-1;return b;
  });
  bed.replaceChildren(...controls);
  const setRoving=b=>{controls.forEach(x=>x.tabIndex=x===b?0:-1);};
  const ptrKey=(x,y)=>document.elementFromPoint(x,y)?.closest('.mini-tine');
  let ptr=null,last=null,x0=0,y0=0,passed=false;
  const press=b=>{ if(!b||b.parentElement!==bed||last===b)return;last=b;setRoving(b);play(Number(b.dataset.pitch),act); };
  bed.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    const b=e.target.closest('.mini-tine');if(!b)return;
    ptr=e.pointerId;last=null;passed=false;x0=e.clientX;y0=e.clientY;
    // Only a horizontal movement becomes a glissando on touch. A vertical gesture remains native scroll.
    if(e.pointerType!=='touch') press(b);
  });
  bed.addEventListener('pointermove',e=>{
    if(e.pointerId!==ptr || (!e.buttons&&e.pointerType==='mouse')) return;
    if(e.pointerType==='touch'&&!passed){
      const dx=Math.abs(e.clientX-x0),dy=Math.abs(e.clientY-y0);
      if(dx<5||dx<=dy)return;
      passed=true;press(ptrKey(x0,y0));
    }
    press(ptrKey(e.clientX,e.clientY));
  });
  bed.addEventListener('pointerup',e=>{
    if(e.pointerId!==ptr)return;
    if(e.pointerType==='touch'&&!passed&&Math.hypot(e.clientX-x0,e.clientY-y0)<10) press(ptrKey(e.clientX,e.clientY));
    ptr=null;last=null;
  });
  bed.addEventListener('pointercancel',()=>{ptr=null;last=null;});
  bed.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){ptr=null;last=null;}});
  bed.addEventListener('click',e=>{ // assistive technology / keyboard activation
    if(e.detail!==0)return;const b=e.target.closest('.mini-tine');if(b){setRoving(b);play(Number(b.dataset.pitch),act);}
  });
  bed.addEventListener('keydown',e=>{
    const b=e.target.closest('.mini-tine');if(!b)return;const i=controls.indexOf(b);
    const dest=({ArrowLeft:Math.max(0,i-1),ArrowRight:Math.min(16,i+1),Home:0,End:16})[e.key];
    if(dest===undefined)return;e.preventDefault();setRoving(controls[dest]);controls[dest].focus();
  });
}
all('[data-bed]').forEach(buildKeybed);
function keyNote(e){
  if(/^Digit[1-7]$/.test(e.code))return Number(e.code.slice(-1));
  const c=e.code==='Semicolon'?';':/^Key[A-Z]$/.test(e.code)?e.code.slice(3):e.key.toUpperCase();
  const i=shortcut.indexOf(c);return c.length===1&&i>=0?NOTE_ORDER[i]:null;
}
document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||
    e.target.closest?.('#instrument, input,textarea,select, [contenteditable=true], [role=textbox], dialog[open]')||
    (e.target.closest?.('button,a,summary')&&!e.target.closest?.('.mini-tine'))) return;
  const n=keyNote(e);if(n===null)return;
  const focusedAct=e.target.closest?.('section.act');
  const near=all('section.act').find(s=>{const r=s.getBoundingClientRect();return r.top<=innerHeight*.45&&r.bottom>innerHeight*.45;});
  const act=(focusedAct||near)?.id;if(!act)return;
  e.preventDefault();play(n,act);
});
buildRibbon();
NOTE_ORDER.forEach(n=>{const bud=seed(n,1);firstBuds.set(n,bud);$('garden-trace').append(bud);});
$('step-feedback').textContent='0 / 4';paintStep();
$('guide-toggle').addEventListener('click',()=>{guided=!guided;syncGuide();});
$('reset-guide').addEventListener('click',()=>{
  guidePos=0;guided=true;syncGuide();
  $('announcer').textContent='선율을 처음부터 다시 시작해요. 이미 핀 꽃은 남아 있어요.';
});
try{
  instrument=mountKalimba($('instrument'),{onNote,onMode:mode=>{
    document.documentElement.dataset.renderMode=mode;
    document.body.classList.toggle('perf-lite',mode!=='full');
  }});
  $('perf').value=instrument.getState?.().preference||'auto';
  $('perf').addEventListener('change',()=>instrument.setMode($('perf').value));
  syncGuide();
}catch{
  $('guide-hint').textContent='악기를 불러오지 못했어요. 연습실 들어가기를 눌러 계속할 수 있어요.';
  $('perf').disabled=true;
}
