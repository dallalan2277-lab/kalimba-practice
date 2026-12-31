import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { distFiles, policy, read, sha } from './public-lib.mjs';

const [url, revision] = process.argv.slice(2);
if (!url) throw new Error('사용법 · npm run check:live -- <url> [sha]');
const base = new URL(url);
assert(/^https?:$/.test(base.protocol) && !base.username && !base.password &&
  base.pathname === '/' && !base.search && !base.hash, '사이트의 루트 주소를 입력하세요.');
const version = read('dist/version.txt').trim();
assert.match(version, /^[a-f\d]{40}$/i);
if (revision) {
  assert.match(revision, /^[a-f\d]{7,40}$/i);
  assert(version.startsWith(revision.toLowerCase()), '로컬 빌드와 요청한 커밋이 다릅니다.');
}
const expectedPolicy = policy(read('dist/_headers'));

async function get(path, status, headers = {}) {
  const response = await fetch(new URL(path, base), {
    headers, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(30000),
  });
  assert.equal(response.status, status, `HTTP 상태 오류 · ${path} · ${response.status}`);
  return response;
}

// Only remove the analytics loader Cloudflare inserts immediately before </body>.
// All other markup (including additional scripts) must still match the local page.
function withoutBeacon(html) {
  return html.replace(/(?:<!-- Cloudflare (?:Pages|Web) Analytics -->\s*)?<script\b(?=[^>]*\ssrc=["']https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js(?:\/[^"']*)?["'])[^>]*>\s*<\/script>(?:\s*<!-- (?:End )?Cloudflare (?:Pages|Web) Analytics -->)?\s*(?=<\/body>)/i, '');
}

let analyticsSeen = false;
async function compare(file) {
  const missing = file === '404.html';
  const path = missing ? '/__kalimba_missing_' + version : '/' + file.replace(/(^|\/)index\.html$/, '$1');
  const response = await get(path, missing ? 404 : 200);
  const local = readFileSync('dist/' + file);
  const remote = Buffer.from(await response.arrayBuffer());
  if (file.endsWith('.html')) {
    assert.equal(response.headers.get('content-security-policy'), expectedPolicy, `배포 CSP 불일치 · ${path}`);
  }
  if (file.startsWith('assets/')) {
    const cache = response.headers.get('cache-control') ?? '';
    assert(/\bimmutable\b/i.test(cache) && /\bmax-age=31536000\b/i.test(cache), `캐시 설정 불일치 · ${path}`);
  }
  if (remote.equals(local)) return;
  // Cloudflare checks out LF on Linux while Git for Windows can check out CRLF.
  if (/\.(?:html|css|js|txt|svg|json)$/.test(file)) {
    const normalize = bytes => bytes.toString('utf8').replaceAll('\r\n', '\n');
    const normRemote = normalize(remote);
    const body = file.endsWith('.html') ? withoutBeacon(normRemote) : normRemote;
    if (file === 'index.html' && body !== normRemote) analyticsSeen = true;
    assert.equal(sha(body), sha(normalize(local)), `배포 내용 불일치 · ${path}`);
  } else {
    assert.fail(`배포 파일 불일치 · ${path}`);
  }
}

await compare('version.txt');
const files = distFiles().filter(file => !['_headers', 'version.txt'].includes(file));
for (const required of ['index.html', 'play/index.html', 'info/index.html', '404.html']) assert(files.includes(required));
for (let i = 0; i < files.length; i += 4) await Promise.all(files.slice(i, i + 4).map(compare));
const mp3 = files.find(file => file.endsWith('.mp3'));
assert(mp3, '구간 요청을 검사할 반주가 없습니다.');
const track = readFileSync('dist/' + mp3);
const part = await fetch(new URL('/' + mp3, base), {
  headers: { Range: 'bytes=128-383', 'Accept-Encoding': 'identity' },
  redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(30000),
});
const partBuf = Buffer.from(await part.arrayBuffer());
if (part.status === 206) {
  assert.equal(part.headers.get('content-range'), `bytes 128-383/${track.length}`);
  assert(partBuf.equals(track.subarray(128, 384)), '반주 구간 응답이 원본과 다릅니다.');
} else {
  // Cloudflare Pages serves static files with 200 OK instead of 206; Safari uses blob URL loading in play-transform.mjs.
  assert.equal(part.status, 200, `반주 HTTP 상태 오류 · ${mp3} · ${part.status}`);
  assert(partBuf.equals(track), '반주 전체 응답이 원본과 다릅니다.');
}
console.log(`배포 검사 통과 · ${version} · ${files.length + 1}개 파일 · CSP · 404 · MP3 ${part.status} · 방문 집계 ${analyticsSeen ? '켜짐' : '미삽입'}`);
