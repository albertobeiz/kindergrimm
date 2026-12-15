// Render one complete orbit of the live simulation at a fixed timestep.
// Usage: npm run render -- 1080 1350 7 60 [shadows|umbrella|rip|fuzzballs|express|seesaw]
const { chromium, webkit } = require('playwright');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { mkdirSync, writeFileSync, renameSync, rmSync } = require('node:fs');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const [width = 1080, height = 1350, seed = 7, fps = 60] = process.argv.slice(2).map(Number);
if (
  ![width, height].every((x) => Number.isInteger(x) && x >= 240 && x <= 4096 && x % 2 === 0) ||
  !Number.isInteger(seed) ||
  seed < 0 ||
  seed > 0xffffffff ||
  ![24, 30, 60].includes(fps)
) {
  throw new Error('Use even dimensions from 240 to 4096, an unsigned 32-bit seed and 24, 30 or 60 fps.');
}
const story = process.argv[6];
const is3D = ['fuzzballs', 'express', 'seesaw'].includes(story);
if (story && !is3D && !['shadows', 'umbrella', 'rip'].includes(story)) throw new Error('Unknown story');
const out = path.join(root, 'renders');
mkdirSync(out, { recursive: true });
const base = path.join(out, (story || 'drawai') + '-' + seed + '-' + width + 'x' + height + '-' + fps);
async function render() {
  const browser = await (process.argv.includes('--webkit') ? webkit : chromium).launch();
  const temp = base + '.part-' + process.pid + '.mp4';
  let encoder;
  try {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', (error) => console.error(error));
    if (story) {
      await require('./local.cjs').routeStudio(page);
      await page.goto('http://drawai.invalid/?capture&seed=' + seed + (is3D ? '#3d/' : '#2d/') + story);
      await page.waitForFunction(() => window.drawai?.scene);
      await page.click('#expand');
      await page.waitForFunction(
        ([w, h]) => drawai.canvas.width === w && drawai.canvas.height === h,
        [width, height],
      );
    } else await page.goto(pathToFileURL(path.join(root, 'crowd.html')).href + '?capture&seed=' + seed);
    const duration = await page.evaluate(() => {
      // Pre-roll lets the springs settle on the periodic path.
      const period = drawai.period ?? Flock.PERIOD;
      drawai.advance(2 * period);
      drawai.paint();
      return period;
    });
    const still = await page.evaluate(() => drawai.canvas.toDataURL('image/png').split(',')[1]);
    writeFileSync(base + '.png', Buffer.from(still, 'base64'));
    encoder = spawn(
      'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-f',
        'image2pipe',
        '-framerate',
        String(fps),
        '-vcodec',
        'mjpeg',
        '-i',
        'pipe:0',
        '-an',
        '-vf',
        'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
        '-colorspace',
        'bt709',
        '-color_primaries',
        'bt709',
        '-color_trc',
        'bt709',
        '-c:v',
        'libx264',
        '-preset',
        'fast',
        '-crf',
        '18',
        '-maxrate',
        '18M',
        '-bufsize',
        '24M',
        '-movflags',
        '+faststart',
        temp,
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    );
    let failure = null;
    const finished = once(encoder, 'close').catch((error) => {
      failure = error;
      return [-1];
    });
    encoder.stdin.on('error', (error) => {
      failure = error;
    });
    for (let i = 0; i < fps * duration; i++) {
      const data = await page.evaluate(
        (step) => {
          if (step) {
            drawai.advance(step);
            drawai.paint();
          }
          return drawai.canvas.toDataURL('image/jpeg', 0.98).split(',')[1];
        },
        i ? 1 / fps : 0,
      );
      if (failure) throw failure;
      if (encoder.exitCode !== null) throw new Error('FFmpeg stopped early');
      if (!encoder.stdin.write(Buffer.from(data, 'base64'))) await once(encoder.stdin, 'drain');
      if (i % (2 * fps) === 0) console.log(i / fps + ' / ' + duration + ' s');
    }
    encoder.stdin.end();
    const [code] = await finished;
    if (failure || code !== 0) throw failure || new Error('FFmpeg exited with code ' + code);
    renameSync(temp, base + '.mp4');
    console.log(base + '.mp4');
  } finally {
    if (encoder?.exitCode === null) encoder.kill();
    await browser.close();
    rmSync(temp, { force: true });
  }
}
render().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
