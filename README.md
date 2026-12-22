# DrawAI

[Open DrawAI](https://kindergrimm.vercel.app/). A grid of characters that glance at each other and at you, in 2D and in 3D. The menu next to the name chooses the model that makes them.

**Astra 6.3**, graphite and felt:

- [2D](https://kindergrimm.vercel.app/#2d). Drawn in graphite and washes over three base silhouettes. Now and then an oddity turns up, like a little planet with its own orbit.
- [3D](https://kindergrimm.vercel.app/#3d). Ten species of cloth dolls in different fabrics and furs.

**Opus 5.6**, ink, wood and clay:

- [2D](https://kindergrimm.vercel.app/#2d/opus-5.6) and [3D](https://kindergrimm.vercel.app/#3d/opus-5.6) are the same cast in the same pose, made twice: printed in a few inks, and as painted toys in a cabinet with the sun on it.
- Everybody is made of something you could touch: wood, clay, glaze, wool or cord. Both dimensions share the same relief, and the light on it follows the sun.
- There are 22 species and each of them has a trick. Only one in every cast has hair, and it takes it off.

## Controls

- Move the pointer or your finger to steer their gaze, and leave it still to let them go back to each other. In Opus the sun follows you too.
- Tap in Astra's 3D to send a wave through the grid. Tap somebody in Opus to see their trick.
- Press and hold in Opus, or drag, to look at the other dimension through a lens.
- **R** deals another cast and **M** changes the model. Phones have a round button in the bottom right corner to deal.
- The button in the top right corner expands the grid so you can record it without the header, and **Escape** brings it back.

Older links with a scene name, such as `#3d/glances`, open Astra's grid of that dimension.

## Development

The site is static and uses ES modules. Run `python3 serve.py` from the root and open [localhost](http://localhost:8137). 2D is drawn with Canvas, and Opus prints its texture on top with WebGL 2, if there is any. 3D uses the local copy of Three.js and needs WebGL 2.

Each model has its own folder in `src` and shares nothing with the others but the random numbers. Its `view.js` exports `open(host)`, which returns `show(dimension)`, `deal()` and `close()`. To add another one, list it in `src/studio.js`.

```sh
npm ci
npx playwright install chromium webkit
npm test
npm run test:webkit
```

The local tests intercept requests and serve the files from disk. To test a deploy, run `DRAWAI_URL=https://kindergrimm.vercel.app/ node tools/studio-check.cjs`.
