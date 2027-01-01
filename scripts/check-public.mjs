import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs';
import { read, chart, distFiles, elements, executable, headers, policy, sha, site } from './public-lib.mjs';

for (const test of ['standard-kalimba', 'score-converter']) {
  execFileSync(process.execPath, [`tests/${test}.test.js`], { stdio: 'inherit' });
}

const files = new Set(distFiles());
function requireFile(file) {
  assert(files.has(file), `배포 파일 누락 · ${file}`);
}
for (const file of ['index.html', 'play/index.html', 'info/index.html', '404.html', 'licenses.txt',
  'version.txt', '_headers', 'icon.png', 'icon-180.png', 'og.jpg']) requireFile(file);
for (const path of ['functions', '_worker.js', 'dist/functions', 'dist/_worker.js']) {
  assert(!existsSync(path), `정적 사이트에 허용되지 않는 경로 · ${path}`);
}
assert.match(read('dist/version.txt').trim(), /^[a-f\d]{40}$/i);

function reference(from, url) {
  if (!url || /^(?:#|data:|blob:|mailto:|tel:)/i.test(url)) return;
  const target = new URL(url, new URL(from, site.url));
  if (target.origin !== new URL(site.url).origin) return;
  let path = decodeURIComponent(target.pathname).slice(1);
  if (!path || path.endsWith('/')) path += 'index.html';
  assert(files.has(path), `참조 파일 누락 · ${from} → ${path}`);
}
function cssLinks(file, css) {
  for (const m of css.matchAll(/(?:url\(\s*|@import\s+)(?:"([^"]*)"|'([^']*)'|([^'")\s]+))/gi)) {
    reference(file, m[1] ?? m[2] ?? m[3]);
  }
}
function jsLinks(file, js) {
  for (const m of js.matchAll(/(?:\b(?:fetch|import|new URL|new Worker)\s*\(\s*|\b(?:from|import)\s*)['"]([^'"]+)['"]/g)) {
    reference(file, m[1]);
  }
  for (const m of js.matchAll(/['"](\/assets\/[^'"]+)['"]/g)) reference(file, m[1]);
}

const blocked = /학생용\s*QR|학생용\s*주소\s*QR|\bteacher\b|#offline|id=["']offline["']|classroom\.js|dallalan2277-lab\.github\.io|자리\s*비움|학번|현황판|교사용|검수본|C:[\\/]+Users|sourceMappingURL/i;
const pages = {};
const rawHeaders = read('dist/_headers');
const csp = policy(rawHeaders);
const scriptSources = csp.match(/(?:^|;)\s*script-src\s+([^;]+)/i)?.[1].split(/\s+/) ?? [];
const usedHashes = new Set();
let noindex = false;
for (const file of files) {
  const path = 'dist/' + file;
  const stat = lstatSync(path);
  assert(stat.isFile() && stat.size > 0 && stat.size < 25 * 1024 * 1024, `잘못된 파일 또는 용량 초과 · ${file}`);
  assert(!blocked.test(file) && !file.endsWith('.map'), '공개할 수 없는 파일 이름입니다.');
  const data = read(path);
  const scan = file === 'play/index.html' || file === 'index.html'
    ? data.replace(/<script id="songchart"[^>]*>[\s\S]*?<\/script>/, '')
    : data;
  assert(!blocked.test(scan), `학교 전용 문구 또는 내부 경로 발견 · ${file}`);
  if (file.endsWith('.css')) cssLinks(file, data);
  if (file.endsWith('.js')) jsLinks(file, data);
  if (!file.endsWith('.html')) continue;
  pages[file] = data;
  for (const el of elements(data)) {
    const { tag, attrs, text } = el;
    for (const key of ['src', 'href', 'poster']) reference(file, attrs[key]);
    if (attrs.srcset) for (const item of attrs.srcset.split(',')) reference(file, item.trim().split(/\s+/)[0]);
    if (attrs.property === 'og:image') reference(file, attrs.content);
    if (attrs.style) cssLinks(file, attrs.style);
    if (tag === 'style') cssLinks(file, text);
    if (file === '404.html' && tag === 'meta' && attrs.name === 'robots' && /\bnoindex\b/i.test(attrs.content)) noindex = true;
    if (executable(el)) {
      const hash = `'sha256-${sha(text, 'base64')}'`;
      assert(scriptSources.includes(hash), `인라인 스크립트 해시 누락 · ${file}`);
      usedHashes.add(hash);
      jsLinks(file, text);
    }
  }
}
assert(noindex, '404.html에 noindex가 없습니다.');
assert(pages['info/index.html'].includes('방문 집계'), '방문 집계 안내가 없습니다.');
assert.deepEqual(new Set(scriptSources.filter(s => s.startsWith("'sha256-"))), usedHashes);
assert.equal(rawHeaders, headers(pages), '배포 헤더와 현재 소스가 일치하지 않습니다.');
assert(csp.includes('https://static.cloudflareinsights.com/beacon.min.js') && csp.includes('https://cloudflareinsights.com/cdn-cgi/rum'));
assert(/\/assets\/\*\r?\n\s+Cache-Control: public, max-age=31536000, immutable/.test(rawHeaders));
const play = pages['play/index.html'];
assert(pages['index.html'] === play, '첫 화면과 기존 연습실 주소는 같은 곡 목록을 열어야 합니다.');
assert(play.includes('id="gardenChoices"') && play.includes('id="gardenTour"') &&
  play.match(/class="tour-open"/g)?.length === 2, '곡 목록과 연습실의 화면 둘러보기 연결을 확인하세요.');
assert(play.includes('class="wordmark" href="/"') && play.includes('href="/info/">이용 안내</a>') && play.includes('aria-label="공유"') && play.includes('공유 QR 코드'));
assert(play.includes('\\uad50\\uc0ac\\uc6a9\\s*\\uac80\\uc218\\ubcf8'), '공개판 곡 정보 표시에서 교사용 검수본 제거 코드가 누락되었습니다.');
const fontChars = new Set([...read('garden/intro/assets/chars.txt')]);
for (const src of ['garden/info.html', 'garden/404.html', 'garden/site.json']) {
  const missing = [...new Set([...read(src)].filter(ch => /[가-힣]/.test(ch) && !fontChars.has(ch)))];
  assert.equal(missing.length, 0, `웹폰트 서브셋 글자 누락 · ${src} · ${missing.join('')}`);
}
const original = chart(read('index.html'));
const copy = chart(play);
assert.equal(copy.hash, original.hash, '악보 SHA-256 불일치');
assert.equal(copy.blockHash, original.blockHash, 'songchart 태그 포함 SHA-256 불일치');
const audio = new Set(copy.songs.map(song => `play/sound/${song.slug}-mr.mp3`));
assert.equal(audio.size, 16);
assert.deepEqual(new Set([...files].filter(f => /\.mp3$/i.test(f))), audio);
// 할아버지의 낡은 시계도 도전 단계이므로 난이도 대신 교사가 채택한 명단을 대조한다.
const approved = new Set([
  'canon-in-d', 'greensleeves', 'carousel', 'ocean',
  'always', 'bamyanggang', 'dream-adult', 'hitorigotsu'
].map(slug => slug + '-mr.mp3'));
assert.deepEqual(new Set(readdirSync('garden/sound').filter(name => name.endsWith('.mp3'))), approved);
for (const name of approved) assert(audio.has('play/sound/' + name), '악보에 없는 편곡 · ' + name);
assert.match(read('dist/licenses.txt'), /FluidR3 GM/);
for (const dir of ['js', 'css', 'sound']) {
  for (const name of readdirSync(dir)) {
    if (!/\.(?:js|css|mp3)$/.test(name) || name === 'classroom.js') continue;
    const file = `${dir}/${name}`;
    requireFile('play/' + file);
    const source = dir === 'sound' && approved.has(name) ? 'garden/' + file : file;
    assert(readFileSync(source).equals(readFileSync('dist/play/' + file)), `배포 출처와 다른 파일 · ${source}`);
  }
}
console.log(`공개판 검사 통과 · ${files.size}개 파일 · MP3 ${audio.size}개 · 인라인 스크립트 ${usedHashes.size}개`);
console.log('songchart SHA-256 (태그 포함)', copy.blockHash);
