# Tideknot

[Play Tideknot](https://jenschristianschroder.github.io/whatever/)

You are a golden koi hunting three sea gods. Each one guards a different kind of pearl. The entire hunt takes place under one finger.

## In the water

1. Touch the water to start the clock. Draw a loop around a gold pearl and cross your own wake to close it. Lifting your finger cuts the thread. The koi remains vulnerable.
2. Avoid red projectiles and clear them by enclosing them in a loop. Leave the striped zones before the dragon dives or the current strikes.
3. Catch two pearls at once for a stronger hit and a clear screen. The Veiled Bell requires both in one loop. The Drowned Sun pairs gold with a red pearl that costs a life if enclosed.
4. Pick a gift between fights. Lives carry over. Catch again within 3.4 seconds to build a chain. Time left on the clock and the number of shots you clear both affect your score.

Tap the arrows on the title screen to choose a difficulty.

| Difficulty | Lives | Attack speed | Score multiplier |
| --- | ---: | ---: | ---: |
| Fierce | 3 | 1× | 1× |
| Brutal | 2 | 1.21× | 1.6× |
| One life | 1 | 1.36× | 2.4× |

**How to play → Practice** opens an untimed pool with no incoming attacks. Use a finger, a mouse or arrow keys / WASD. Pause with the button, P or Escape. Sound starts after a gesture.

**Challenge a friend** shares the difficulty, seed and target score as a URL fragment. The seed determines pearl placement and gift offers. Attacks react to your movement. Scores are kept on the device, with no account or verified leaderboard. The previous [Sunset Rush game](https://jenschristianschroder.github.io/whatever/rush.html) still reads its own saved runs. Old race challenge links open that game automatically.

## Development

The game runs as a static site. The simulation, Canvas 2D renderer and Web Audio score use browser APIs. All assets are served locally, with an offline cache after the first successful install on supported browsers.

```sh
python3 -m http.server 8000 --directory site
```

Open [localhost on port 8000](http://localhost:8000). To run the simulation tests and the end-to-end tests with a recent Node release and Chrome installed, use the following commands.

```sh
node --test tests/*.test.mjs
npm install --no-save --no-package-lock --ignore-scripts playwright-core@1.56.1
node tests/browser.mjs
```

Pushing to main triggers the GitHub Pages workflow for site or test changes. It checks the simulation, versions the module graph, verifies touch and mouse gestures at five viewport sizes, saves screenshots and publishes the tested site directory.

Cormorant Garamond and Manrope are distributed under the SIL Open Font License. The archive uses Barlow Condensed and Montserrat. Each font's license is included with the files.
