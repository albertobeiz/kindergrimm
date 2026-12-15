// Inline the exact local scripts in document order. The standalone file
// needs no web server and is also convenient for sharing the demo offline.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const page = read('crowd.html').replace(
  /<script src="(src\/[a-z]+\.js)"><\/script>/g,
  (_, file) => '<script>\n' + read(file) + '\n</script>',
);
if (page.includes('<script src=')) throw new Error('Unbundled script');
fs.mkdirSync(path.join(root, 'renders'), { recursive: true });
fs.writeFileSync(path.join(root, 'renders', 'drawai.html'), page);
