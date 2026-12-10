# The Last Strawberry

A tiny, cheerful 3D tower defense with an isometric floating-garden diorama. Snails, wasps and beetles are marching on the last strawberry in a floating paper-craft garden. Plant pea shooters, melon catapults and frost flowers, then hold the line for ten waves.

Built with **plain HTML, CSS and JavaScript**, hand-rolled low-poly models, and a local copy of **three.js r128**. No build step, no bundler, no CDN.

![Main menu](docs/menu.webp)
![The garden under attack](docs/game.webp)

## Play

The game is a static site. Host the repository folder on any static host (GitHub Pages, Netlify, itch.io, a Raspberry Pi) and open the URL.

- **Play online:** <https://krix.github.io/td/> (GitHub Pages, deployed from `main` / root).
- The game uses relative paths, so it also works from another subfolder such as `https://example.com/games/strawberry/`.
- All assets are local. The page requires no network access after the first visit.

### Run locally

Service workers (and therefore offline play) need `http://localhost` or HTTPS. Opening `index.html` from the file system will still render the game, but install/offline support stays off.

```powershell
# from the repository root
python -m http.server 8123 --bind 127.0.0.1
# then open http://127.0.0.1:8123/
```

Any equivalent static server works (`npx serve .`, `php -S localhost:8123`, etc.).

### Install on a phone

1. Open the hosted URL in Chrome (Android) or Safari (iOS).
2. Use **Add to Home Screen** / **Install app**.
3. Launch it from the home screen — it opens standalone, in portrait, and works offline.

## How to play

1. Pick a plant in the bottom tray, then tap a grassy plot. The path and the strawberry tile cannot be built on.
2. Press **Next wave** when you are ready. You earn coins for every pest defeated.
3. Tap a planted tower to open its panel. Each tower can be upgraded twice or dug up for part of its cost.
4. Keep the strawberry alive for all ten waves. The Queen Wasp arrives with wave 10.

| Plant | Role |
| --- | --- |
| Pea Shooter | Cheap, fast single shots |
| Melon Catapult | Slow lobbed shots with splash damage |
| Frost Flower | Slows every pest in range |

**Controls:** mouse or touch. Top bar shows coins, strawberry lives and the current wave. Pause and 2× speed sit top-right. The game auto-pauses when the tab or app goes to the background, and progress is saved between waves; the menu offers **Continue run** after a reload.

## Project layout

```text
index.html               DOM shell, HUD, menus, script order
manifest.webmanifest     PWA metadata
sw.js                    versioned offline cache + manual update
css/style.css            visual system, portrait/notch layout
js/config.js             EVERY gameplay stat: grid, path, towers, enemies, waves, economy
js/models.js             low-poly three.js models from primitives
js/assets.js             texture loading and cache
js/game.js               engine: world, combat, waves, UI, save, audio, debug API
js/three.min.js          local three.js r128
js/pwa.js                service worker registration, update + install prompts
assets/                  textures, generated menu art, fonts, favicon
icons/                   PWA icons (192, 512, maskable, Apple touch)
tools/gen_assets.py      deterministic PIL asset generator
docs/                    README screenshots
```

## Tuning the game

All balance lives in `js/config.js`:

- `economy` — starting coins, lives, sell rate, first and last wave.
- `towers` — three levels per tower with damage, range, cooldown, projectile speed, splash/slow, upgrade cost.
- `enemies` — HP, speed, reward, lives lost on a leak, visual scale.
- `waves` — spawn groups (`type`, `count`, `gap`, `delay`), plus per-wave HP/speed multipliers and an optional boss HP override.

The map is derived from a single `PATH` list; `pathTiles` is rasterised automatically, so moving the path only requires editing those corner points. Movement uses a fixed 1/60 s simulation step and is frame-rate independent.

After changing shipped files, bump `CACHE_VERSION` in `sw.js` (for example `tls-v1.0.1`). Existing players will then see an **Update available** button; nothing reloads until they tap it.

## Development notes

- **Assets:** the menu key art (`assets/art/menu-key.webp`) was generated with the Cloudflare Workers AI image model (FLUX.1 schnell) during the 1.1 update. Textures, particle sprites and icons are drawn deterministically by `tools/gen_assets.py` with Pillow. Run `python tools/gen_assets.py` to regenerate the raster set.
- **Debug API:** `window.__TLS` exposes `state()`, `startNewRun()`, `place()`, `upgrade()`, `sell()`, `nextWave()`, `advance(seconds)`, `pause()`, `resume()`, `setSpeed(1|2)` and `autoPlay()`. `autoPlay()` runs a scripted bot through all ten waves synchronously and returns a summary; it is used for balance regression checks.
- **Offline:** the service worker precaches the app shell, three.js, fonts, textures and icons. Navigations fall back to the cached `index.html`. The install handler never calls `skipWaiting`, so updates stay under the player's control.
- **Save data:** `tls.save.v1` (run progress), `tls.best.v1` (best wave), `tls.sound.v1` (sound preference).

## Credits

- Design, code and code-drawn art: this project.
- [three.js](https://threejs.org/) r128, MIT License.
- Baloo 2 and Nunito, SIL Open Font License, served locally as woff2.
