# DrawAI

[Open DrawAI](https://kindergrimm.vercel.app/). A grid of characters that glance at each other in pairs, in two media:

- [2D](https://kindergrimm.vercel.app/#2d). Drawn in graphite and washes over three base silhouettes. Now and then an oddity turns up, like a little planet with its own orbit.
- [3D](https://kindergrimm.vercel.app/#3d). Ten species of cloth dolls in different fabrics and furs.

Move the pointer or your finger to steer their gaze, and leave it still to let them go back to each other. In 3D, tap to send a wave through the grid. **R** deals another cast. The button in the top right corner expands the grid so you can record it without the header, and **Escape** brings it back.

Older links with a scene name, such as `#3d/glances`, open the grid of that dimension.

## Development

The site is static and uses ES modules. Run `python3 serve.py` from the root and open [localhost](http://localhost:8137). The 2D engine draws with Canvas. The 3D engine uses the local copy of Three.js and needs WebGL 2.

```sh
npm ci
npx playwright install chromium webkit
npm test
npm run test:webkit
```

The local tests intercept requests and serve the files from disk. To test a deploy, run `DRAWAI_URL=https://kindergrimm.vercel.app/ node tools/studio-check.cjs`.
