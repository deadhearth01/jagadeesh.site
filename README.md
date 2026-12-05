# Jagadeesh Potupureddy — portfolio

The footer links four versions.

- **Selected Work** at `/selected-work/` features Mitosis, CHITTI and The Beer Cartel.
- **Story**, the homepage at `/`, follows the work in eleven illustrated chapters.
- **Game** at `/#play` opens the drivable island. The game bundle loads on entry.
- **Classic** at `/classic/` preserves the original animated BOX page.

The **For agents** footer link opens `/portfolio.md`, a single Markdown document covering all four editions. Agents can also start at `/llms.txt` and follow its links to individual editions. Astro generates the Markdown from the portfolio data at build time.

## Run

Astro 7 needs Node 22.23.4 or newer. On this Mac the Homebrew Node works:

```sh
export PATH=/opt/homebrew/bin:$PATH
npm install
npm run dev        # http://localhost:4321  (add #play to open straight into the game)
npm run build      # static site in dist/
```

## Deploy to Cloudflare

The build is fully static. `wrangler.jsonc` serves `dist/` as Workers static assets.

```sh
npm run deploy     # astro build && wrangler deploy
```

Or connect the repo in the Cloudflare dashboard: build command `npm run build`, output `dist`. `.node-version` pins Node 24 for the build.
Set the real domain in `astro.config.mjs` (`site`).

## Where things live

| What | File |
| --- | --- |
| Story and game copy, dates, links, projects | `src/data/journey.ts` |
| Homepage and Selected Work | `src/pages/index.astro`, `src/pages/selected-work.astro` |
| Story | `src/pages/story.astro`, `src/styles/global.css`, `src/scripts/page.ts`, `src/scripts/toys.ts` |
| The game | `src/scripts/game.ts`, `src/scripts/world/*`, `src/styles/game.css` |
| Sounds and haptics (all synthesised, no audio files) | `src/scripts/audio.ts` |
| Screenshots of live sites | `public/shots/` (regenerate with `node scripts/shots.mjs && node scripts/assets.mjs`) |
| Paper-craft art (generated for this site) | `public/art/` |

Game keys: WASD or arrows drive, Space handbrake, N next place, Enter open the note, C camera, M map, V or 1-4 change vehicle, H horn, R reset.

## Checks

```sh
node scripts/drive-test.mjs 0     # be driven to all 13 places with the rover (1 = hatchback); reports stuck recoveries
node scripts/chapters.mjs         # screenshots of every chapter into .raw/ and any page errors (add --mobile)
node scripts/clip.mjs             # re-record the gameplay loops used on the page
```

Assets: chapter scenes in `public/story/` and models in `public/art/` were generated with the Codex CLI (briefs in `.raw/*-brief.md`). Logos in `public/logos/` and screens in `public/real/` are the real files from each project.
