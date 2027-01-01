import { build } from 'vite';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const { output } = await build({
  configFile: false,
  publicDir: false,
  build: {
    assetsDir: 'static',
    modulePreload: false,
    cssCodeSplit: false,
    reportCompressedSize: false,
    // 부팅에 필요한 모든 모듈을 한 파일로 유지한다.
    chunkSizeWarningLimit: 1000,
    rolldownOptions: {
      input: { game: 'build/game.js' },
      preserveEntrySignatures: 'strict',
      output: {
        entryFileNames: 'static/[name]-[hash].js',
        assetFileNames: 'static/[name]-[hash][extname]',
      },
    },
  },
  logLevel: 'warn',
});

const chunks = output.filter((o) => o.type === 'chunk');
const styles = output.filter((o) => o.fileName.endsWith('.css'));
assert.equal(chunks.length, 1);
assert.equal(styles.length, 1);
const [game] = chunks;
assert.ok(game.exports.includes('start'));
assert.deepEqual([...game.imports, ...game.dynamicImports], []);
const js = '/' + game.fileName;
const css = '/' + styles[0].fileName;
for (const url of [js, css]) assert.match(url, /^\/static\/[\w.-]+-[\w-]{8}\.(js|css)$/);

// 문자열로 참조하는 테이프 표지와 공유 이미지의 기존 경로도 보존한다.
for (const file of ['assets', 'favicon.svg', 'og.jpg']) cpSync(file, 'dist/' + file, { recursive: true });
for (const pkg of ['three', '@fontsource/vt323', '@fontsource/oswald', '@fontsource/nanum-pen-script']) {
  cpSync('node_modules/' + pkg + '/LICENSE', 'dist/licenses/' + pkg.split('/').pop() + '.txt');
}

const read = (path) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
const boot = read('build/boot.js');
const html = read('index.html').replace(/<!-- source:head -->[^]*?<!-- \/source:head -->/, () =>
  '<style>' + read('build/boot.css') + '</style>');
const version = createHash('sha256').update(JSON.stringify({ html, boot, js, css })).digest('hex').slice(0, 12);
const config = JSON.stringify({ version, js, css });
const launcher = boot + '\nlaunch(' + config + ');\n';
const index = html.replace(/<!-- source:boot -->[^]*?<!-- \/source:boot -->/, () =>
  '<script>\n' + launcher + '    </script>');
assert.ok(index.includes('launch(' + config + ')'));
assert.doesNotMatch(index, /source:head|source:boot|node_modules|cdn\.jsdelivr|fonts\.google|src\/main\.js/);
writeFileSync('dist/index.html', index);
writeFileSync('dist/version.json', config + '\n');
// 최초 전환 시 이전 HTML이 남아 있어도 기존 진입 주소에서 새 번들을 로드한다.
mkdirSync('dist/src', { recursive: true });
writeFileSync('dist/src/main.js', launcher);
console.log('NOCLIP', version, js, css);
