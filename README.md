# Sunset Rush

[Play on GitHub Pages](https://jenschristianschroder.github.io/whatever/)

A one-thumb arcade racer with a pixel-art coastline and an original Web Audio synth score. The road cycles through Sunset Bay, Violet Ridge, Midnight Keys and Daybreak Point.

Save the game to your phone’s home screen for a standalone view. After the first successful load, a service worker stores the game for offline play in browsers that support it.

## Drive

- Tap either half of the screen, swipe sideways, or use the arrow keys or A and D. The car accelerates automatically.
- Collect three lightning bolts for 4.5 seconds of Rush. You can pass through traffic while the blue exhaust is lit.
- Tap the arrows by the parked car to change its paint. Open the trophy to see the best five runs on this device.
- Use the speaker or M to switch sound on or off. Pause with the pause button, P or Escape.

At the end of a run, choose **Challenge a friend**. The link carries a road seed, distance, paint color and a compact record of lane changes in the URL fragment. Everyone on that link races the same traffic. A friend can also watch the replay if it fits within 1,700 characters of steering data. Very long runs still share the road and score. These are friendly challenges, with no server or verified rankings.

## Run locally

Use a static HTTP server that serves JavaScript modules.

```sh
python3 -m http.server 8000 --directory site
```

Open [localhost on port 8000](http://localhost:8000). All paths are relative to the site. There is no build step, external asset host or runtime package install. The car sprites, horizon, scenery and moving roadway are drawn in Canvas 2D. Audio starts after interaction. Scores and preferences stay in local storage.

## Test and deploy

The simulation uses a fixed 60 Hz clock independent of display refresh. Run the deterministic gameplay tests with a recent Node.js release.

```sh
node --test tests/*.test.mjs
```

The browser smoke test needs Chrome and Playwright Core. It serves the site at a project subpath, tests the interface at five sizes, checks an offline reload, and saves screenshots in `test-results/`.

```sh
npm install --no-save --no-package-lock --ignore-scripts playwright-core@1.56.1
node tests/browser.mjs
```

The Pages workflow runs both checks before publishing only `site/` from `main`. It can also be run manually from the Actions tab.

The local subsets of Barlow Condensed and Montserrat are distributed under the SIL Open Font License. Their licenses are included alongside the fonts.
