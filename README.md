# DrawAI

[Open the studio](https://kindergrimm.vercel.app/). Pick one of the ten species and press **Randomize** or **R** to try another variant. Switching from 2D to 3D keeps the species, the personality and a similar palette. Both views share one undo and redo history for the session. Open **Examples** in the header to choose a scene. Inside a scene, the menu takes its name.

| Mode | Generator | Examples |
| --- | --- | --- |
| 2D | [Drawing](https://kindergrimm.vercel.app/#2d) | [Glances](https://kindergrimm.vercel.app/#2d/glances) · [Crowd](https://kindergrimm.vercel.app/#2d/crowd) |
| 3D | [Modelling](https://kindergrimm.vercel.app/#3d) | [Glances](https://kindergrimm.vercel.app/#3d/glances) · [Fuzzballs](https://kindergrimm.vercel.app/#3d/fuzzballs) · [The Express](https://kindergrimm.vercel.app/#3d/express) · [Seesaw](https://kindergrimm.vercel.app/#3d/seesaw) |

In **2D** the characters are drawn in graphite and washes over three base silhouettes. **Wildcard** mixes them all, and now and then an oddity turns up, like a little planet with its own orbit.

In **3D** the ten species are cloth dolls. Randomizing also changes the fabric and the fur. Tap to make them react, drag to turn them, or run the pointer over the fibres.

In **Glances**, leave the pointer still and the characters look at each other in pairs. Move the pointer or your finger to steer their gaze. Tap a character to open it in the generator. In 3D, press and hold or drag to do the wave. The top right corner expands any scene so you can record it without menus.

## 3D scenes

In [Fuzzballs](https://kindergrimm.vercel.app/#3d/fuzzballs), five creatures follow a firefly. Guide it with the mouse, your finger or the arrow keys. Tap or press space to send a ripple of jumps through them.

In [The Express](https://kindergrimm.vercel.app/#3d/express), the camera rides along with a toy train through snowy pines. Drag or use the arrow keys to choose where to watch from. Tap to puff steam from the chimney and make the passengers wave.

In [Seesaw](https://kindergrimm.vercel.app/#3d/seesaw), each acrobat's landing launches the other. Tap to send the next one into a higher somersault between two bursts of confetti.

All three scenes have a 16-second autoplay. **P** pauses and resumes, **D** returns to the start and **R** changes the cast. The space bar works like a tap.

## Little Bureau

Open **3D → Examples → Little Bureau** or visit [/bureau](http://localhost:8137/bureau) with the development server running. This standalone game has a Spanish interface. Five assignments lead to a final appointment. Process a golden folder in 14 seconds without changing the layout, then keep building in free play. Progress is saved in this browser. The help menu has a reset button.

Run `npm run pack:bureau` to create `renders/Little Bureau.html`. This single file includes the font, game and 3D engine and can be opened offline in a WebGL 2 browser. It saves progress separately from the studio.

Drag to move, scroll or pinch to zoom, and tap a station to inspect or upgrade it. Select **Cinta** and drag between stations. Red folders travel from **Ventanilla** to **Sello**. Stamped folders need a separate route to **Archivo**. **Seguir expediente** follows a folder. Use **1–6** to select tools, **Space** to pause, **H** to centre and **Esc** to leave the current tool. Only close-ups draw fur, on at most three dolls.

## New 2D examples

- [The Shadows](https://kindergrimm.vercel.app/#2d/shadows). Move the lantern to stretch the creatures' shadows. Press and hold to put it out, and let go to light it again.
- [The Umbrella](https://kindergrimm.vercel.app/#2d/umbrella). Guide the group through the rain. Press and hold to whip up the wind.
- [The Rip](https://kindergrimm.vercel.app/#2d/rip). Rip the sheet with your finger or the mouse. A tap opens a short tear. The critters grab both edges and take turns peeking through. Drag a longer stroke and more of them appear. Try getting close to the shy ones.

Each scene plays itself on a 16-second loop and takes mouse, touch, or the arrow keys and space. **P** pauses and resumes, **D** returns to autoplay and **R** changes the cast. With reduced motion on, tap to start. Escape closes the expanded view.

Links to the old Spanish scene names, such as `#2d/miradas`, redirect to the English ones.

## Crowd

The [full-screen scene](https://kindergrimm.vercel.app/crowd) shows 200 characters and a butterfly on paper. The fuzzballs and bipeds make way for the butterfly in short little steps. The balls rock on the ground. In the dark they creep towards the glow of its wings. The shy ones hide behind the others and the grumpy ones shove their way through. Graphite shadows fall on the paper before the characters are drawn, in the order their feet touch the ground.

| Gesture or key | Action |
| --- | --- |
| Move the mouse, drag or use the arrow keys | Guide the butterfly |
| Leave it still | Wait for them to lose interest and fall asleep |
| Click, tap or space | Send a ripple of startles |
| Press and hold, then let go | Turn out the light so they creep closer, and let go to scatter them |
| Z | Zoom the camera in or out |
| D | Return to the 16-second autoplay flight |
| R | Deal another cast |
| P | Pause or resume |
| S | Save the frame with the seed in its name |
| F | Full screen in browsers that support it |
| H | Show the help |

With reduced motion on, tap the scene to start. Add `?seed=7` to the standalone scene's address to repeat the cast in the same framing.

## Development

The site is static and uses ES modules. Run `python3 serve.py` from the root and open [localhost](http://localhost:8137). The 2D engine draws with Canvas. The 3D engine uses the local copy of Three.js and needs WebGL 2. The species thumbnails come from the same engines the page uses.

```sh
npm ci
npx playwright install chromium webkit
npm test
npm run test:webkit
npm run portraits
npm run portraits -- --3d
```

The local tests intercept requests and serve the files from disk. To test a deploy, run `DRAWAI_URL=https://kindergrimm.vercel.app/ node tools/studio-check.cjs`.

## Exporting a scene

Video needs FFmpeg with libx264 and AAC.

```sh
npm run pack
npm run render -- 1080 1350 7 60
npm run sound
npm run render -- 1080 1350 7 60 shadows
npm run render -- 1080 1350 7 60 umbrella
npm run render -- 1080 1350 7 60 rip
npm run render -- 864 1080 7 30 fuzzballs
npm run render -- 1080 1350 7 30 express
npm run render -- 1080 1350 7 30 seesaw
```

A render writes a PNG and a silent MP4 to `renders/`. The arguments are width, height, seed, frames per second and, optionally, the scene name. Without a name it exports Crowd, which also has a standalone HTML from `npm run pack` and a soundtrack from `npm run sound`. The website itself stays silent.
