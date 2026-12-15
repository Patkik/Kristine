# For Tine, from PJ

Open `index.html` in a modern browser. Tap **Open your gift** to start the story and music. The page works offline, including the personal photos and PJ’s voice. Share it only with the intended recipient.

## Watching the story

- The book opens and writes the dedication. After PJ speaks, use the replay icon to listen again or choose **Close the book** to hear the rest.
- Swipe up or tap the cue. Swipe the five memory cards left or right, use the arrows, or choose **Play all** to advance every 8.6 seconds.
- Choose **Reach for it** to meet PJ. **Yes, please** starts the handoff. Each **No** gives the bunny another bite, up to four.
- Drag the bouquet and tap each of the seven blue lilies for a note. The number keys 1 through 7 also work. Choose **Read my letter** to open the last page, then close it with the cross or Escape.
- Use the corner controls to pause, mute or restart. Browsers without WebGL use pre-rendered camera views and simpler motion.

## Editing and testing

With a recent Node.js LTS, run `npm ci` once if dependencies are missing. Run `npm run build` to regenerate both `index.html` and `dist/index.html`. Each file contains the whole site. Run `npm test` for a walkthrough in an installed copy of Google Chrome. Set the environment variable `FALLBACK` to `1` for the reduced-motion walkthrough without WebGL.

- `story.js` holds the chapter timing, dedication, captions, jokes and lily messages. The recording splits at 8.13 seconds.
- `page.html` includes the book, controls and letter. `chapters.css` and `cinema.css` style the scenes.
- `build.cjs` sets the photo order and embeds the assets, fonts, code and license notices.
- `flowers.js` directs the camera and bouquet. `book.js`, `companion.js` and `pj.js` build the book, rabbit and character. `world.js` and `sky.js` draw the setting. `letter.js` handles the letter assembly and exit.
- After changing the 3D artwork, run `node stills.cjs` to refresh `stills.json` and `portraits.json`, then rebuild.

## After the Last Exam

The original score carries one melody through four arrangements for the book, November memories, bouquet and letter. `lullaby.js` crossfades the cues, lowers the score during narration and handles the sound effects.

The rendered MP3s are included. To edit the music, run `node scripts/fetch-instruments.cjs` from the project root with curl available, then `python scripts/score.py` with NumPy and FFmpeg installed. Rebuild the page afterward. The sample cache under `.work/music` is only needed for composing and rendering.

Instrument recordings come from [Versilian Studios Chamber Orchestra 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) (CC0).
