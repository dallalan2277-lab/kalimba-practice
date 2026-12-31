import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'parse5';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
export const read = path => readFileSync(path, 'utf8');
export const site = JSON.parse(read('garden/site.json'));
export const sha = (data, encoding = 'hex') => createHash('sha256').update(data).digest(encoding);
export const distFiles = () => readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter(f => !f.isDirectory()).map(f => `${f.parentPath}/${f.name}`.replaceAll('\\', '/').slice(5)).sort();

// The browser normalizes CRLF before checking CSP. The chart comparison must not.
export function chart(html) {
  const blocks = html.match(/<script id="songchart"[^>]*>[\s\S]*?<\/script>/g);
  assert.equal(blocks?.length, 1, 'songchart가 하나여야 합니다.');
  const block = blocks[0];
  const json = block.slice(block.indexOf('>') + 1, -'</script>'.length);
  return { songs: JSON.parse(json), hash: sha(json), blockHash: sha(block) };
}

export function* elements(node) {
  if (typeof node === 'string') node = parse(node);
  if (node.tagName) {
    const attrs = Object.fromEntries(node.attrs.map(a => [a.name, a.value]));
    yield { tag: node.tagName, attrs, text: node.childNodes[0]?.value ?? '' };
  }
  for (const child of node.childNodes ?? []) yield* elements(child);
}

export function executable({ tag, attrs }) {
  return tag === 'script' && !('src' in attrs) &&
    !/^(?:application\/(?:json|ld\+json)|text\/plain)$/i.test(attrs.type?.trim());
}

const hashList = values => [...new Set(values.map(v => `'sha256-${sha(v, 'base64')}'`))].join(' ');

// These three existing renderers build <style> text from literal lines.
// Collect those lines without executing application code during the build.
function literalStyle(js, boundaries) {
  const source = js.match(boundaries)?.[1];
  assert(source, `스타일 정의를 찾지 못했습니다. ${boundaries}`);
  const lines = source.split(/\r?\n/).map(line => line.trim()).filter(line => line && !line.startsWith('/*'));
  return lines.map(line => {
    const literal = line.match(/^(['"])(.*)\1\s*[+,;]?$/);
    assert(literal && !literal[2].includes('\\'), '스타일 문자열의 형식이 변경되었습니다.');
    return literal[2];
  }).join('');
}

export function headers(pages) {
  const scripts = [], styles = [], attrs = [];
  for (const html of Object.values(pages)) {
    for (const el of elements(html)) {
      if (executable(el)) scripts.push(el.text);
      if (el.tag === 'style') styles.push(el.text);
      if (el.attrs.style) attrs.push(el.attrs.style);
    }
  }
  const play = pages['play/index.html'];
  styles.push(
    literalStyle(play, /var CSS = ([\s\S]*?;)\s*var styleInjected/),
    literalStyle(read('js/step3-fixed-renderer.js'), /const BASE_CSS =([\s\S]*?;)\s*function injectBase/),
    literalStyle(read('js/step2-scroll-renderer.js'), /function svgStyleText\(\)\s*\{\s*return \[([\s\S]*?)\]\.join/),
  );
  const tones = JSON.parse(play.match(/const tones=(\[[^\]]+\])/)[1]);
  const special = play.match(/const color=n=>[^\n]+/)[0].match(/#[\da-f]{6}/gi);
  for (const tone of [...tones, ...special]) attrs.push('--tone:' + tone);
  const result = read('garden/_headers').replace('{SCRIPTS}', hashList(scripts))
    .replace('{STYLES}', hashList(styles)).replace('{ATTRS}', hashList(attrs));
  assert(result.split(/\r?\n/).every(line => line.length < 2000), '_headers 한 줄이 너무 깁니다.');
  return result;
}

export function policy(raw) {
  const matches = [...raw.matchAll(/^\s*Content-Security-Policy:\s*(.+)$/gim)];
  assert.equal(matches.length, 1, 'CSP 헤더가 하나여야 합니다.');
  const value = matches[0][1].trim();
  assert(!/unsafe-inline|unsafe-eval|\*/i.test(value), 'CSP에 무제한 허용이 있습니다.');
  return value;
}
