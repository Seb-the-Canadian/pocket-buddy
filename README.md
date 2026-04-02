# Buddy Companion

A mobile-friendly Tamagotchi interface for your [Claude Code Buddy](https://docs.anthropic.com). Self-hostable, API-powered, open source.

Your Buddy already lives in your terminal. This gives it a second home — on your phone, your tablet, or any browser — with hunger, energy, happiness mechanics and API-powered conversation that stays in character.

```
    >(')____      "...oh great, you opened the app. hi."
     (  _  /
      ||  |
     _/| _|
```

## Why

Claude Code Buddy is a terminal-only feature. You can `/buddy pet` and `/buddy card`, but there's no mobile interaction, no Tamagotchi stat decay, and no way to hang out with your buddy when you're away from the terminal.

This project fills that gap:

- **Tamagotchi mechanics** — hunger, happiness, and energy decay over time. Feed, pet, and play to keep your buddy alive.
- **Personality-driven quips** — idle commentary is weighted by your buddy's actual stats. A high-SNARK buddy roasts differently than a high-WISDOM one.
- **API-powered Talk** — press Talk and have a real conversation. Uses Claude Sonnet with a system prompt built from your buddy's personality, stats, and current mood.
- **All 18 species** — ASCII art for every species (duck, goose, cat, rabbit, owl, penguin, turtle, snail, dragon, octopus, axolotl, ghost, robot, blob, cactus, mushroom, chonk, capybara) with mood variants.
- **Self-hostable** — runs as a static Vite build. Serve it from your homelab, a VPS, or localhost.

## Quick Start

### 1. Clone and install

```bash
git clone https://github.com/Seb-the-Canadian/pocket-buddy.git
cd pocket-buddy
npm install
```

### 2. Configure your buddy

Copy the example config and fill in your buddy's actual stats from `/buddy card`:

```bash
cp buddy.config.example.json buddy.config.json
```

Edit `buddy.config.json`:

```json
{
  "name": "Thorn",
  "species": "duck",
  "rarity": "common",
  "shiny": false,
  "personality": "A loudmouthed duck with the patience of a saint...",
  "stats": {
    "DEBUGGING": 2,
    "PATIENCE": 10,
    "CHAOS": 37,
    "WISDOM": 35,
    "SNARK": 62
  },
  "owner": "Your Name"
}
```

The `personality` field is the text from your `/buddy card` output. The `stats` are the five scores. The `species` must match one of the 18 supported species (lowercase).

### 3. Run

```bash
npm run dev
```

Open `http://localhost:3000` in your browser. To access from your phone or another device on the same network:

```bash
npm run dev -- --host
```

### 4. Build for production

```bash
npm run build
```

The `dist/` folder is a static site. Serve it however you want.

## Self-Hosting on a Homelab

If you're running a homelab with Tailscale (or similar mesh VPN), you can serve this as a static site accessible from your phone:

```bash
npm run build

# With nginx
sudo cp -r dist/* /var/www/buddy/
# Point an nginx server block at /var/www/buddy

# With Caddy (simpler)
caddy file-server --root dist --listen :3000

# With Python (quick and dirty)
cd dist && python3 -m http.server 3000
```

Access it from your phone at `http://YOUR_HOMELAB_IP:3000` over Tailscale.

### Docker (optional)

The included `Dockerfile` runs a multi-stage build and serves via nginx as a non-root user on port 8080:

```bash
npm run build
docker build -t buddy-companion .
docker run -d -p 3000:8080 buddy-companion
```

## Talk Feature (API-Powered Conversation)

The **Talk** button sends messages to the Anthropic API. Your buddy responds in character, informed by its personality and current mood state.

**Important:** The Talk feature requires the Anthropic API to be accessible. In Claude.ai artifacts, this works automatically. For self-hosted deployments, you have two options:

1. **Proxy through your own backend** — add a `/api/chat` endpoint that forwards to the Anthropic API with your API key. Update the fetch URL in `src/App.jsx`.
2. **Disable Talk** — remove or hide the Talk button if you don't need API conversation. Everything else (feed, pet, play, quips) works offline.

The app never stores or transmits your API key client-side. See [Anthropic's API documentation](https://docs.anthropic.com) for key management.

## Architecture

```
buddy-companion/
├── index.html                    # Entry point (PWA-ready meta tags)
├── buddy.config.example.json     # Copy to buddy.config.json
├── vite.config.js
├── package.json
└── src/
    ├── main.jsx                  # React mount
    ├── App.jsx                   # Main component, state, UI
    ├── species.js                # ASCII art for all 18 species × 4 moods
    └── personality.js            # Quip pools, stat-weighted generation,
                                  #   system prompt builder
```

**Config loading:** The app tries to fetch `/buddy.config.json` at startup. If not found, it falls back to the example config. This means you can drop a `buddy.config.json` into `public/` or the build root without modifying source.

**Personality engine:** Idle quips are drawn from stat-weighted pools. A buddy with SNARK 62 draws heavily from the snark pool; one with WISDOM 70 would get more reflective lines. Low DEBUGGING triggers self-deprecating quips about not being able to code. This makes each buddy feel distinct even with the same species.

**Tamagotchi mechanics:** Hunger, happiness, and energy decay on a 10-second tick. Feed restores hunger (+25) and energy (+5). Pet restores happiness (+15). Play restores happiness (+20) but costs energy (-10) and hunger (-8). When any stat drops below 15, the buddy starts complaining — pulling from stat-specific warning pools.

## Contributing

PRs welcome. Some areas that need work:

- **Better ASCII art** — the current species art is functional but basic. If you can draw better ASCII, please do.
- **More quip pools** — add species-specific quips (duck jokes, dragon jokes, etc.)
- **Sound effects** — optional audio feedback for feed/pet/play.
- **PWA support** — service worker for offline use, home screen install.
- **Persistent state** — save tamagotchi vitals to localStorage so they survive page refresh (currently resets on reload).
- **Multi-buddy** — support for switching between multiple buddy configs.
- **Stat evolution** — track interactions over time and grow stats (aligned with the community RPG proposal in GitHub Issue #41684).

### Adding a new species

1. Add an entry to `src/species.js` with `happy`, `neutral`, `sad`, and `love` variants.
2. Test it by setting `"species": "your_species"` in your config.
3. Open a PR.

## Not Affiliated with Anthropic

This is a community project. It is not endorsed by, affiliated with, or supported by Anthropic. Claude Code Buddy is Anthropic's feature; this project builds a companion interface on top of the public information about how Buddy works.

## License

MIT. See [LICENSE](./LICENSE).
