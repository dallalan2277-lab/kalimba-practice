import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';
import { build } from 'esbuild';
import { publicPlay } from '../garden/play-transform.mjs';
import { read, site, chart, headers } from './public-lib.mjs';

const version = process.env.CF_PAGES_COMMIT_SHA || execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
assert.match(version, /^[a-f\d]{40}$/i);
const original = read('index.html');
const play = publicPlay(original);
assert.equal(chart(play).blockHash, chart(original).blockHash, '악보가 변경되었습니다.');

rmSync('dist', { recursive: true, force: true });
function write(file, data) {
  mkdirSync(dirname(`dist/${file}`), { recursive: true });
  writeFileSync(`dist/${file}`, data);
}
const { metafile } = await build({
  entryPoints: ['garden/intro/main.js', 'garden/intro/style.css', 'garden/guide.css'],
  bundle: true, minify: true, format: 'esm', target: 'es2020', metafile: true,
  outdir: 'dist/assets', publicPath: '/assets/', entryNames: '[name]-[hash]', assetNames: '[name]-[hash]',
  loader: Object.fromEntries(['.png','.jpg','.webp','.avif','.svg','.glb','.woff2','.ktx2'].map(ext => [ext, 'file'])),
});
const assets = {};
const introAssets = {};
for (const [path, output] of Object.entries(metafile.outputs)) {
  const url = '/' + path.replaceAll('\\', '/').slice(5);
  if (output.entryPoint) assets[basename(output.entryPoint)] = url;
  else {
    const inputs = Object.keys(output.inputs || {});
    if (inputs.length === 1) {
      const norm = inputs[0].replaceAll('\\', '/');
      if (norm.startsWith('garden/intro/assets/')) {
        introAssets['./' + norm.slice('garden/intro/'.length)] = url;
      }
    }
  }
}

function page(html, path, meta, style = 'style.css') {
  const links = [
    '<link rel="icon" href="/icon.png">',
    '<link rel="apple-touch-icon" href="/icon-180.png">',
  ];
  if (meta) links.push(
    `<link rel="canonical" href="${site.url}${path}">`,
    `<meta name="description" content="${meta.description}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:url" content="${site.url}${path}">`,
    `<meta property="og:title" content="${meta.title}">`,
    `<meta property="og:description" content="${meta.description}">`,
    `<meta property="og:image" content="${site.url}og.jpg">`,
    `<meta name="twitter:card" content="summary_large_image">`,
  );
  let out = html.replace('<title>칼림바 정원</title>', `<title>${meta?.title ?? site.name}</title>`)
    .replace('</head>', () => links.join('\n') + '\n</head>')
    .replace('href="./style.css"', `href="${assets[style]}"`)
    .replace('src="./main.js"', `src="${assets['main.js']}"`);
  for (const [rel, url] of Object.entries(introAssets)) {
    out = out.replaceAll(`src="${rel}"`, `src="${url}"`);
  }
  return out;
}
const pages = {
  'index.html': page(read('garden/intro/index.html'), '', site.home),
  'play/index.html': page(play, 'play/', site.play),
  'info/index.html': page(read('garden/info.html'), 'info/', null, 'guide.css'),
  '404.html': page(read('garden/404.html'), '', null, 'guide.css'),
};
for (const [file, html] of Object.entries(pages)) write(file, html);
for (const [dir, ext] of [['js', '.js'], ['css', '.css'], ['sound', '.mp3']]) {
  mkdirSync(`dist/play/${dir}`, { recursive: true });
  for (const name of readdirSync(dir)) {
    if (name.endsWith(ext) && name !== 'classroom.js') copyFileSync(`${dir}/${name}`, `dist/play/${dir}/${name}`);
  }
}
for (const name of ['icon.png','icon-180.png','og.jpg']) copyFileSync(`garden/pic/${name}`, `dist/${name}`);
const ofl = read('js/staff-glyphs.js').match(/Bravura: Copyright[\s\S]*?SOFTWARE\./);
assert(ofl, 'Bravura 라이선스가 없습니다.');
write('licenses.txt', read('garden/licenses.txt') + '\n' + ofl[0].replace(/^ \* ?/gm, '') + '\n');
write('version.txt', version + '\n');
write('_headers', headers(pages));
console.log(`공개판 생성 완료 · dist/ · ${version}`);
