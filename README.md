# PokéCalc

A calculator where the answer is always a Pokémon. Do some math, and the result is looked up as a
National Pokédex number: `1 + 1` → **#0002 Ivysaur**, `5 × 5` → **#0025 Pikachu**.

The answer isn't shown as a number: it's shown as Pokémon sprites. Tap a sprite for its details.

If the answer isn't a whole number from 1 to 1025, it's read as a string of digits and split into
chunks that are each a Pokémon. The answer is then shown in quotes, and any `−` sign or decimal `.`
stays as a symbol between the sprites:

| Answer | Shown as |
| --- | --- |
| `25` | Pikachu |
| `5138` | “ Pansear (`513`) Wartortle (`8`) ” |
| `2000` | “ Misdreavus (`200`) MissingNo. (`0`) ” |
| `-3.14` | “ − Venusaur (`3`) . Kakuna (`14`) ” |
| `0.05` | “ . Charmeleon (`05`) ” (a leading `0.` is skipped) |

Splitting is greedy from the left: each chunk is the largest number that is a real Pokédex entry
(leading zeros allowed when needed), then the rest is split the same way.

- Anything that resolves to zero with no other Pokémon possible (`0`, `5-5`, the last zero of `2000`)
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

The social preview (`public/og.png`) is generated from the running app: start `npm run dev`, then
run `node scripts/og-image.cjs`.

## Deploy

```sh
npx wrangler login
npm run deploy
```

The Worker is served only at **https://pokecalc.nonth.dev** (a Workers Custom Domain set in
`wrangler.jsonc`; the `*.workers.dev` address is turned off). The `nonth.dev` zone has to be on the same
Cloudflare account; Cloudflare creates the DNS record and certificate on the first deploy.

Fan project. Pokémon © Nintendo / Creatures / GAME FREAK. Data and images from PokéAPI.
