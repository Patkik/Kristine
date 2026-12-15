# For Tine, from PJ

Open index.html in a modern browser and wait for the loading screen to finish. Tap Open your gift to allow sound. Everything is embedded in the page, including private photos and PJ’s voice. Share only with the intended recipient. There are no remote asset requests or accounts.

## Watching the story

- The book opens and writes the dedication automatically. The recording waits for Close the book and then finishes under the sky.
- Swipe up or tap the cue. Swipe the five cards left or right, use the arrows, or choose Play all for an 8.6-second shot per memory. At this pace the whole story runs a little over two minutes plus the time spent at prompts.
- Choose Reach it to meet PJ. Yes, please starts the handoff at any time during the question. The bunny takes a bite for each No, finishing on the fourth.
- Drag the bouquet and tap the seven lilies for messages. On a keyboard, use 1 through 7 for the messages. Read my letter opens the ending.
- The controls include pause, sound and restart. On devices without WebGL the story uses pre-rendered camera views with simpler motion.

## Editing

Use a recent Node.js LTS and run `npm ci`, then `npm run build` to regenerate index.html. The built page stands alone. Open it directly in Chrome to test. Run `npm test` for a full walkthrough in an installed Google Chrome browser. The walkthrough takes a couple of minutes.

- story.js contains chapter timing, letter cues in seconds, captions, jokes, interactions and lily messages. The audio cut is at 8.13 seconds. Update the timings if the voice track changes.
- page.html contains the book, bunny, controls and closing letter. chapters.css handles the scene layouts and transitions.
- memories holds the audio, pictures and illustrations. build.cjs sets the photo order and bundles all assets, fonts, code and license notices.
- flowers.js builds the bouquet and camera shots in Three.js. pj.js builds the stylized character. sky.js draws the moving sky. lullaby.js contains the music, narration playback and sound effects.
- stills.json and portraits.json are precomputed images for devices without WebGL. To refresh the character shots after editing PJ, create a .work directory, run `node stills.cjs`, then rebuild. The supplied bouquet stills are stored separately in stills.json.
