# PokéCalc

A calculator where the answer is always a Pokémon. Do some math, and the result is looked up as a
National Pokédex number: `1 + 1` → **#0002 Ivysaur**, `5 × 5` → **#0025 Pikachu**.

If the answer isn't a whole number from 1 to 1025, it's read as a string of digits and split into
chunks that are each a Pokémon, shown in quotes:

| Answer | Chunks |
| --- | --- |
| `5138` | `"5"` Charmeleon, `"138"` Omanyte |
| `3.14` | `"3"` Venusaur `.` `"14"` Kakuna (each side of the point is split separately) |
| `0.05` | `"05"` Charmeleon (a leading `0.` is skipped; leading zeros are allowed when needed) |
| `2000` | `"2"` Ivysaur, `"000"` MissingNo. |

The split uses as few empty (all-zero) chunks as possible, then as few leading-zero chunks, then as
few chunks overall; ties keep the later chunks longest. The minus sign is ignored. Tap a chunk to see
that Pokémon's details.

- Anything that resolves to zero with no other Pokémon possible (`0`, `5-5`, the zeros in `2000`)
  falls back to **MissingNo.**, with a glitch sprite generated from the digits.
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
