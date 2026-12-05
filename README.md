# PokéCalc

A calculator where the answer is always a Pokémon. Do some math, and the result is looked up as a
National Pokédex number: `1 + 1` → **#0002 Ivysaur**, `5 × 5` → **#0025 Pikachu**.

- Decimals are rounded, negatives are flipped to positive, and numbers above 1025 wrap around.
- `0` gives you… nothing but tall grass.
- Supports `+ − × ÷ ^`, parentheses, decimals, keyboard input, and a 🎲 random button.

Built as a single Cloudflare Worker with static assets:

| Path | What |
| --- | --- |
| `public/` | Static frontend (HTML/CSS/JS, no build step). `calc.js` holds the safe expression parser. |
| `src/index.js` | Worker: `GET /api/pokemon/:n` fetches [PokéAPI](https://pokeapi.co), trims the response, and caches it at the edge for a week. Everything else is served from `public/`. |
| `test/` | `node --test` unit tests for the calculator and the Worker. |

## Develop

```sh
npm install
npm run dev     # http://localhost:8787
npm test
```

## Deploy

```sh
npx wrangler login
npm run deploy
```

Fan project. Pokémon © Nintendo / Creatures / GAME FREAK. Data and images from PokéAPI.
