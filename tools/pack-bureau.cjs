// Bundle local modules behind an inline import map. Each shared module has
// one identity, including Three.js, even when opened directly from disk.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file));
const data = (mime, contents) => 'data:' + mime + ';base64,' + contents.toString('base64');
const imports = { three: data('text/javascript', read('vendor/three.module.js')) };
function include(file) {
  if (imports[file]) return file;
  const source = read(file)
    .toString()
    .replace('href="./#3d"', 'href="https://kindergrimm.vercel.app/#3d"')
    .replace(/\bfrom (['"])(\.\.?\/[^'"]+)\1/g, (_, quote, spec) => {
      const dependency = path.posix.join(path.posix.dirname(file), spec);
      return 'from ' + quote + include(dependency) + quote;
    });
  imports[file] = data('text/javascript', Buffer.from(source));
  return file;
}
const entry = include('src/bureau/game.js');
const css = read('src/bureau/game.css')
  .toString()
  .replace(/url\(\.\.\/\.\.\/assets\/([a-z0-9-]+)\.(woff2|webp)\)/g, (_, name, ext) => {
    const mime = ext === 'woff2' ? 'font/woff2' : 'image/webp';
    return 'url(' + data(mime, read('assets/' + name + '.' + ext)) + ')';
  });
if (css.includes('../../assets/')) throw new Error('Unbundled stylesheet asset');
const html = read('bureau.html')
  .toString()
  .replace('<link rel="icon" href="assets/mark.svg" />', '')
  .replace(/<link rel="preload"[^>]+>/, '')
  .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + css + '</style>')
  .replace(
    /<script type="importmap">[\s\S]*?<\/script>/,
    () => '<script type="importmap">' + JSON.stringify({ imports }) + '</script>',
  )
  .replace('<script src="src/life.js"></script>', () => '<script>' + read('src/life.js') + '</script>')
  .replace(
    '<script type="module" src="' + entry + '"></script>',
    '<script type="module">import "' + entry + '";</script>',
  )
  .replace('href="./#3d"', 'href="https://kindergrimm.vercel.app/#3d"')
  .replace('</body>', () => '<!--\n' + read('assets/dm-sans-LICENSE.txt') + '\n-->\n</body>');
if (html.includes('<script src=') || html.includes('href="assets/')) throw new Error('Unbundled reference');
const output = process.argv.includes('--out')
  ? process.argv[process.argv.indexOf('--out') + 1]
  : path.join(root, 'renders');
fs.mkdirSync(output, { recursive: true });
fs.writeFileSync(path.join(output, 'Little Bureau.html'), html);
